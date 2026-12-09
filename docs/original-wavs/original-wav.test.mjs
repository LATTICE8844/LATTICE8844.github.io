import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createOriginalWavSource} from '../../js/original-wav-source.js';
import {TRACKS} from '../../js/tracks.js';
await import('../../original-wav-runtime.js');
const {parseRange,validateTrack,rangePieces,audioResponse}=globalThis.LatticeOriginalWav;
const bytes=Uint8Array.from({length:33},(_,i)=>i),track={bytes:33,sha256:'0'.repeat(64),chunks:[0,11,22].map((start,i)=>({file:`tracks/TEST/part-00${i}.bin`,start,size:11}))};
function sourceLog({truncate=false,incorrect=false}={}){
 const calls=[];return {calls,async fetch(url,options){const i=Number(String(url).match(/part-(\d+)/)[1]),r=parseRange(options.headers.Range,11);calls.push({i,...r});const start=i*11+r.start,end=i*11+r.end+1;return new Response(bytes.slice(start,truncate?end-1:end),{status:206,headers:{'Content-Range':incorrect?'bytes 1-2/11':`bytes ${r.start}-${r.end}/11`}})}};
}
const request=(range,method='GET')=>new Request('https://lattice.test/original-wav/TEST.wav',{method,headers:range?{Range:range}:{}});
test('Safari two-byte probes, open ranges, suffixes and clipped endings use exact HTTP range semantics',()=>{
 for(const [header,start,end]of[['bytes=0-1',0,1],['bytes=11-',11,32],['bytes=-4',29,32],['bytes=30-999',30,32]]){const r=parseRange(header,33);assert.equal(r.start,start);assert.equal(r.end,end);}
 for(const h of ['bytes=33-','bytes=10-2','bytes=-0','bytes=0-1,4-5','items=0-1','bytes=9007199254740992-'])assert.equal(parseRange(h,33),null);
});
test('piece plan spans boundaries without gaps, overlaps or sequential whole-song reconstruction',()=>{
 const parts=rangePieces(track,{start:9,end:24});assert.deepEqual(parts.map(p=>[p.part.start,p.start,p.end]),[[0,9,10],[11,0,10],[22,0,2]]);
 assert.throws(()=>validateTrack({...track,bytes:34}));assert.throws(()=>validateTrack({...track,chunks:[{file:'../x',start:0,size:33}]}));
});
test('small probes and cross-piece ranges return exact original bytes with truthful status and length',async()=>{
 for(const [h,start,end]of[['bytes=0-1',0,1],['bytes=9-24',9,24],['bytes=-4',29,32],['bytes=11-',11,32]]){
  const log=sourceLog(),r=await audioResponse(request(h),track,'https://lattice.test/audio/',log.fetch);assert.equal(r.status,206);assert.equal(r.headers.get('Content-Range'),`bytes ${start}-${end}/33`);assert.equal(Number(r.headers.get('Content-Length')),end-start+1);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),bytes.slice(start,end+1));
  assert.ok(log.calls.every(p=>p.end-p.start+1<=11));
 }
});
test('full stream matches every original byte while HEAD and invalid ranges never fetch audio',async()=>{
 const log=sourceLog();let r=await audioResponse(request(),track,'https://lattice.test/audio/',log.fetch);assert.equal(r.status,200);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),bytes);assert.equal(log.calls.length,3);
 const next=sourceLog();r=await audioResponse(request('bytes=0-1','HEAD'),track,'https://lattice.test/audio/',next.fetch);assert.equal(r.status,206);assert.equal((await r.arrayBuffer()).byteLength,0);r=await audioResponse(request('bytes=33-'),track,'https://lattice.test/audio/',next.fetch);assert.equal(r.status,416);assert.equal(r.headers.get('Content-Range'),'bytes */33');assert.equal(next.calls.length,0);
});
test('seeking/closing cancellation aborts the active request and prevents downloading later pieces',async()=>{
 const log=sourceLog(),r=await audioResponse(request(),track,'https://lattice.test/audio/',log.fetch);const reader=r.body.getReader();await reader.read();await reader.cancel();await new Promise(r=>setImmediate(r));assert.equal(log.calls.length,1);
});
test('truncated payloads and incorrect remote ranges fail instead of silently corrupting original samples',async()=>{
 for(const options of [{truncate:true},{incorrect:true}]){const log=sourceLog(options),r=await audioResponse(request('bytes=0-1'),track,'https://lattice.test/audio/',log.fetch);await assert.rejects(r.arrayBuffer());}
});
function blobBrowser(chromium=false) {
 const urls=new Map(),revoked=[],calls=[];let serial=0;
 const names=['TEAR_OUT_THE_LIGHT','OTHER','THIRD'];const original=Uint8Array.from({length:33},(_,i)=>i);
 const data={assetBase:'/audio/',tracks:Object.fromEntries(names.map(name=>[name,{bytes:33,chunks:[0,11,22].map((start,i)=>({file:`tracks/${name}/part-00${i}.bin`,size:11,start}))}]))};
 const workers={controller:null,ready:Promise.resolve(),addEventListener(){},removeEventListener(){},register(url){this.controller={scriptURL:url};return Promise.resolve()}};
 const view={isSecureContext:true,AbortController,Blob,location:{href:'https://lattice.test/home.html'},navigator:{storage:{getDirectory:async()=>({})},serviceWorker:workers,userAgentData:{brands:chromium?[{brand:'Chromium'}]:[]}},URL:{createObjectURL(blob){const u='blob:test/'+(++serial);urls.set(u,blob);return u},revokeObjectURL(u){revoked.push(u);urls.delete(u)}},fetch:async url=>{calls.push(String(url));if(String(url).endsWith('original-wavs.json'))return Response.json(data);const i=Number(String(url).match(/part-(\d+)/)[1]);return new Response(original.slice(i*11,i*11+11))}};
 view.Worker=class {
  postMessage(data){if(data.type!=='load')return;Promise.all(data.track.chunks.map(async part=>new Uint8Array(await(await view.fetch(new URL(part.file,data.base))).arrayBuffer()))).then(parts=>this.onmessage({data:{id:data.id,file:new Blob(parts)}}));}
  terminate(){}
 };
 return {view,urls,revoked,calls,original,tracks:names.map(name=>({src:'./assets/'+name+'.m4a',originalSrc:'./original-wav/'+name+'.wav'}))};
}
test('native file delivery preserves every byte and cached source selection stays synchronous',async()=>{
 const b=blobBrowser(),source=createOriginalWavSource(b.view);const url=await source(b.tracks[0]);source.activate(b.tracks[0]);assert.deepEqual(new Uint8Array(await b.urls.get(url).arrayBuffer()),b.original);assert.equal(source(b.tracks[0]),url);assert.equal(b.calls.length,4);
});
test('next-song preparation deduplicates, survives Pause and keeps first/current/next storage bounded',async()=>{
 const b=blobBrowser(),source=createOriginalWavSource(b.view);const first=await source(b.tracks[0]);source.activate(b.tracks[0]);source.warm(b.tracks[1]);source.cancelWarm();const second=await source(b.tracks[1]);source.activate(b.tracks[1]);assert.ok(second.startsWith('blob:'));assert.equal(b.calls.filter(s=>s.includes('/OTHER/')).length,3);const third=await source(b.tracks[2]);source.activate(b.tracks[2]);assert.ok(b.revoked.includes(second));assert.ok(b.urls.has(first));assert.ok(b.urls.has(third));assert.ok(b.urls.size<=3);
});
test('Chromium prepares range transport once and later track selection does not await a download',async()=>{
 const b=blobBrowser(true),source=createOriginalWavSource(b.view);assert.equal(await source(b.tracks[0]),b.tracks[0].originalSrc);assert.equal(source(b.tracks[1]),b.tracks[1].originalSrc);assert.equal(b.calls.length,0);
});
test('unsupported environments and empty bonus sources preserve the existing source',()=>{
 const source=createOriginalWavSource({isSecureContext:false});assert.equal(source({src:'song.m4a',originalSrc:'song.wav'}),'song.m4a');assert.equal(source({src:null}),null);
 assert.equal(source({src:'song.m4a',originalSrc:'song.wav',originalStreamSrc:'/audio/song.wav'}),'song.m4a');
});
test('native published WAV selection is synchronous on first and arbitrary later tracks without whole-file caching',()=>{
 const b=blobBrowser(),source=createOriginalWavSource(b.view);
 for(const index of [0,1,3,6,1,0]){
  const track={...b.tracks[index%3],originalStreamSrc:`/lattice-wav-streams/v1/TRACK_${index}.wav`};
  assert.equal(source(track),track.originalStreamSrc);source.activate(track);source.warm(track);source.cancelWarm();
 }
 assert.equal(b.calls.length,0);assert.equal(b.urls.size,0);assert.equal(b.revoked.length,0);
});
test('native WAV selection does not require service workers, storage APIs, or a Blob URL',()=>{
 const source=createOriginalWavSource({isSecureContext:true});
 assert.equal(source({src:'song.m4a',originalStreamSrc:'/audio/song.wav'}),'/audio/song.wav');
});
test('all seven slots point to the matching native original without replacing compressed rollback sources or waveform data',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../../original-wavs.json',import.meta.url)));
 assert.equal(TRACKS.length,7);
 for(const track of TRACKS){
  const name=track.originalSrc.split('/').pop().replace(/\.wav$/,'');
  assert.ok(manifest.tracks[name]);assert.equal(track.originalStreamSrc,`/lattice-wav-streams/v1/${name}.wav`);
  assert.ok(/\.(m4a|mp3)$/.test(track.src));assert.equal(track.originalWaveformSrc,`./assets/${name}.original-waveform.json`);
 }
});
