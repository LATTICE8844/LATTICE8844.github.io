import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TRACKS } from '../js/tracks.js';
import { REACTIVE_STYLES, maxLightsFor } from '../js/wireframe-lights.js';
import { profileKey, validateProfiles, sampleProfile, LiveBandAccents, SongLightProfiles, profileVisual } from '../js/song-light-profiles.js';
const data = JSON.parse(await readFile(new URL('../assets/music-light-profiles.json', import.meta.url)));
const manifest = JSON.parse(await readFile(new URL('../original-wavs.json', import.meta.url)));
const zero = () => ({sub:0,bass:0,percussion:0,high:0});
const fixture = () => ({ duration: 2, step: 1, source:{verified:true,sha256:'a'.repeat(64)}, frames:[[0,0,0,0,0],[500,500,500,0,0],[1000,1000,1000,0,0]],events:[[.5,2,1000]] });
const mockPlayer = () => ({tracks:[TRACKS[0],TRACKS[1]],index:0,audio:{currentTime:1,paused:false,ended:false,volume:1,muted:false,duration:2},audioContext:{state:'running',sampleRate:48000},analyser:{fftSize:2048}});

test('all seven actual original recordings have distinct, full-duration, hash-matched profiles',()=>{
 assert.equal(validateProfiles(data),data);assert.equal(Object.keys(data.tracks).length,7);
 const maps=new Set();
 for(const track of TRACKS){
  const key=profileKey(track),profile=data.tracks[key];assert.ok(profile,key);assert.equal(profile.trackId,track.id);
  assert.equal(profile.source.sha256,manifest.tracks[key].sha256);assert.equal(profile.source.bytes,manifest.tracks[key].bytes);assert.equal(profile.source.verified,true);
  assert.ok(profile.duration>200);assert.ok(profile.frames.some(f=>f[0]>900));assert.ok(profile.frames.some(f=>f[0]<200));
  for(let kind=0;kind<4;kind++)assert.ok(profile.events.some(e=>e[1]===kind),key+' accent '+kind);
  assert.equal(profile.sections[0].start,0);assert.equal(profile.sections.at(-1).end,profile.duration);
  assert.ok(profile.sections.some(s=>s.kind==='build'));assert.ok(profile.sections.some(s=>s.kind==='drop'));
  maps.add(JSON.stringify(profile.frames));
 }
 assert.equal(maps.size,7);
});

test('profile time interpolates, and jumps never replay missed or future percussion hits',()=>{
 const p=fixture();assert.equal(sampleProfile(p,.5).intensity,.25);assert.equal(sampleProfile(p,.49).cues.percussion,0);
 assert.equal(sampleProfile(p,.5).cues.percussion,1);assert.ok(sampleProfile(p,.6).cues.percussion<1);
 assert.equal(sampleProfile(p,1.3).cues.percussion,0);assert.equal(sampleProfile(p,.1).cues.percussion,0);
 assert.equal(sampleProfile(p,-1).intensity,0);assert.equal(sampleProfile(p,3).intensity,0);
});

test('each live frequency range reacts independently, including sub-bass and snare-like changes',()=>{
 const size=2048,rate=48000;
 const make=(lo,hi)=>{const a=new Uint8Array(1024).fill(40);for(let i=Math.floor(lo/(rate/size));i<Math.ceil(hi/(rate/size));i++)a[i]=180;return a};
 for(const [lo,hi,key] of [[20,60,'sub'],[60,250,'bass'],[150,6000,'percussion'],[6000,11000,'high']]){
  const reader=new LiveBandAccents();reader.update(new Uint8Array(1024).fill(40),rate,size,.08);
  const cues=reader.update(make(lo,hi),rate,size,.08);assert.ok(cues[key]>.5,key);assert.ok(Object.values(cues).every(v=>v>=0&&v<=1));
 }
});

test('profiles load once lazily without touching native playback or waiting for the network',async()=>{
 let resolve,calls=0;const player=mockPlayer();player.audio.play=()=>{throw Error('must not play')};
 const reader=new SongLightProfiles({fetch:()=>{calls++;return new Promise(r=>resolve=r)}});
 assert.equal(calls,0);assert.equal(reader.sample(player),null);assert.equal(reader.sample(player),null);
 await Promise.resolve();assert.equal(calls,1);
 resolve({ok:true,json:async()=>({version:1,tracks:{[profileKey(TRACKS[0])]:fixture()}})});await reader.pending;
 assert.equal(reader.sample(player).intensity,.5);assert.equal(calls,1);reader.destroy();
});

test('pause, mute, end, seek, track changes and reset use only the selected native media clock',()=>{
 const reader=new SongLightProfiles({fetch:null}),player=mockPlayer();reader.data={tracks:{[profileKey(TRACKS[0])]:fixture(),[profileKey(TRACKS[1])]:{...fixture(),frames:[[1000,0,0,0,0],[1000,0,0,0,0],[1000,0,0,0,0]]}}};
 assert.equal(reader.sample(player).intensity,.5);player.audio.currentTime=.1;assert.equal(reader.sample(player).cues.percussion,0);
 player.index=1;assert.equal(reader.sample(player).key,profileKey(TRACKS[1]));assert.equal(reader.sample(player).intensity,1);
 for(const key of ['paused','muted','ended']){player.audio[key]=true;assert.equal(reader.sample(player).intensity,0);player.audio[key]=false}
 player.audio.volume=0;assert.equal(reader.sample(player).intensity,0);player.audio.volume=1;
 player.audio.seeking=true;assert.equal(reader.sample(player).intensity,0);player.audio.seeking=false;
 player.audio.readyState=1;assert.equal(reader.sample(player).intensity,0);player.audio.readyState=4;assert.ok(reader.sample(player).intensity>0);
 reader.reset();assert.equal(reader.current,null);assert.equal(reader.live.mean,null);reader.destroy();
});

test('unknown tracks, wrong recordings and missing/malformed data preserve the legacy fallback',async()=>{
 const p=mockPlayer(),reader=new SongLightProfiles({fetch:async()=>{throw Error('offline')}});
 assert.equal(reader.sample(p),null);await reader.pending;assert.equal(reader.sample(p),null);assert.equal(reader.error,'offline');
 p.tracks=[{src:'bonus.m4a'}];assert.equal(reader.sample(p),null);
 assert.throws(()=>validateProfiles({version:2,tracks:{}}));assert.throws(()=>validateProfiles({version:1,tracks:{x:{...fixture(),events:[[.5,5,1000]]}}}));
 reader.data={tracks:{[profileKey(TRACKS[0])]:fixture()}};p.tracks=TRACKS;p.audio.duration=999;assert.equal(reader.sample(p),null);reader.destroy();
});

test('bounded band accents affect different visual properties while quiet and peak caps are preserved',()=>{
 assert.deepEqual(profileVisual({intensity:0,cues:zero()},REACTIVE_STYLES),REACTIVE_STYLES[0]);
 const normal=profileVisual({intensity:.4,cues:zero()},REACTIVE_STYLES);
 const bass=profileVisual({intensity:.4,cues:{...zero(),sub:1}},REACTIVE_STYLES);
 const snare=profileVisual({intensity:.4,cues:{...zero(),percussion:1}},REACTIVE_STYLES);
 const high=profileVisual({intensity:.4,cues:{...zero(),high:1}},REACTIVE_STYLES);
 assert.ok(bass.radius>normal.radius);assert.ok(bass.halo>normal.halo);assert.ok(snare.width>normal.width);assert.ok(high.trail>normal.trail);
 const unaccentedPeak=profileVisual({intensity:1,cues:zero()},REACTIVE_STYLES);
 const peak=profileVisual({intensity:1,cues:{sub:1,bass:1,percussion:1,high:1}},REACTIVE_STYLES);
 assert.ok(peak.width>unaccentedPeak.width);assert.ok(peak.trail>unaccentedPeak.trail);assert.ok(peak.radius>unaccentedPeak.radius);
 for(const name of Object.keys(peak))assert.ok(peak[name]<=REACTIVE_STYLES[2][name]);
 assert.equal(maxLightsFor('AppleWebKit/605.1 Safari/605.1'),2);
});
