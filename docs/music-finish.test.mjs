import test from 'node:test';
import assert from 'node:assert/strict';
import {AudioPlayer} from '../js/player.js';

test('track selection starts playback before waveform fetch completes; ordinary initialization stays stopped',async()=>{
 const oldFetch=globalThis.fetch;let finish;globalThis.fetch=()=>new Promise(resolve=>{finish=()=>resolve(Response.json({peaks:[.1],duration:12,sampleRate:48000,channels:2}))});
 const node={hidden:false,disabled:false},audio={pause(){},load(){},removeAttribute(){}};
 const player=Object.assign(Object.create(AudioPlayer.prototype),{tracks:[{id:1,src:'song.m4a',waveformSrc:'wave.json'}],audio,requestId:0,autoAdvanceToken:0,container:{querySelectorAll(){return[]}},waveformCache:new Map(),waveform:{setAudio(){}},seekInput:{},text(){},setState(){},setPlaybackEnabled(){},$(){return node},updateDuration(){},updateTime(){},play(){this.calls=(this.calls||0)+1;return Promise.resolve()}});
 try{
  let pending=player.selectTrack(0,{autoplay:true});assert.equal(player.calls,1);assert.equal(player.autoAdvanceToken,1);finish();await pending;
  player.waveformCache.clear();pending=player.selectTrack(0);assert.equal(player.calls,1);finish();await pending;
 }finally{globalThis.fetch=oldFetch}
});

test('interrupted music context recovers without restarting paused or ended audio or replacing the analyser',async()=>{
 const previous=globalThis.AudioContext;const listeners={},docListeners={};let resumes=0,contexts=0;
 globalThis.AudioContext=class {constructor(){contexts++;this.state='running';this.destination={}}createAnalyser(){return{connect(){}}}createMediaElementSource(){return{connect(){}}}addEventListener(n,f){listeners[n]=f}resume(){resumes++;return Promise.resolve()}};
 const player={audio:{paused:false,ended:false},container:{ownerDocument:{addEventListener(n,f){docListeners[n]=f}}},waveform:{setAnalyser(){}}};
 try{
  AudioPlayer.prototype.ensureAudioGraph.call(player);const analyser=player.analyser;player.audioContext.state='interrupted';listeners.statechange();assert.equal(resumes,1);
  player.audio.paused=true;docListeners.visibilitychange();assert.equal(resumes,1);
  player.audio.paused=false;player.audio.ended=true;listeners.statechange();assert.equal(resumes,1);
  player.audio.ended=false;docListeners.visibilitychange();assert.equal(resumes,2);assert.equal(contexts,1);assert.equal(player.analyser,analyser);
 }finally{globalThis.AudioContext=previous}
});

test('a superseded play rejection cannot pause or mark a newly selected track as failed',async()=>{
 let reject,pauses=0;const player={tracks:[{src:'song'}],index:0,requestId:1,ensureAudioGraph(){},audioContext:{resume(){return Promise.resolve()}},audio:{play(){return new Promise((a,b)=>{reject=b})},pause(){pauses++}},setState(){throw Error('stale error')},text(){throw Error('stale message')}};
 const pending=AudioPlayer.prototype.play.call(player);player.requestId++;reject(Error('old source interrupted'));await pending;assert.equal(pauses,0);
});
