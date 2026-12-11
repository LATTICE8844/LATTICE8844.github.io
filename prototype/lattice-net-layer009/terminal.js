export const SETTINGS = { bootCharacterMs: 12, bootLineHoldMs: 120, bootFinalHoldMs: 350 };
export const BOOT = [
 "> ESTABLISHING PEER CONNECTION...",
 "CREATURE: Can you see me?",
 "LATTICE GIRL: Creature, hold on. I can't access my face.",
 "> execute face.recover",
 "ERROR: FACE HAS BEEN LOST.",
 "CREATURE: Wait, what do you mean?",
 "CREATURE: Wait… this is not my face. Who’s this?",
 "LATTICE GIRL: Who cares? Just boot…",
 "> boot --audio-only",
];
export function stamp(seconds) {
 const ms=Math.max(0,Math.round(seconds*1000));
 return `${String(Math.floor(ms/60000)).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;
}
// Pure clock projection: no elapsed wall time or accumulated typing state.
export function visibleText(turn,time) {
 if(time>=turn.end)return turn.text;
 let end=0;
 for(const word of turn.words) {
  if(time<word.start) break;
  if(time>=word.end) {end=word.offset+word.text.length;continue;}
  const spans=word.speechSpans || [[word.start,word.end]];
  const total=spans.reduce((n,[a,b])=>n+b-a,0);
  const elapsed=spans.reduce((n,[a,b])=>n+Math.max(0,Math.min(time,b)-a),0);
  end=word.offset+1+Math.floor((word.text.length-1)*Math.min(1,total?elapsed/total:1)+1e-7);break;
 }
 return turn.text.slice(0,end);
}
export function snapshot(data,time) {
 return data.turns.filter(t=>t.start<=time).map(t=>({turn:t,text:visibleText(t,time),label:data.speakerMap[t.speaker]||'UNKNOWN'}));
}
export class LatticeNet {
 constructor(document,data,options={}) {
  this.document=document;this.data=data;this.view=document.defaultView;
  this.settings={...SETTINGS,...options.settings};this.audio=options.audio||document.querySelector('audio');
  this.setTimer=options.setTimer||((f,t)=>this.view.setTimeout(f,t));this.clearTimer=options.clearTimer||(id=>this.view.clearTimeout(id));
  this.requestFrame=options.requestFrame||(f=>this.view.requestAnimationFrame(f));this.cancelFrame=options.cancelFrame||(id=>this.view.cancelAnimationFrame(id));
  this.log=document.querySelector('.net-log');this.shell=document.querySelector('.net-shell');this.status=document.querySelector('[data-status]');this.sync=document.querySelector('[data-sync]');
  this.toggle=document.querySelector('[data-toggle]');this.seek=document.querySelector('[data-seek]');this.activate=document.querySelector('[data-continue]');this.reopen=document.querySelector('.net-reopen');
  this.mediaSource=this.audio.getAttribute('src');this.generation=0;this.timer=null;this.frame=null;this.phase='closed';this.blocks=[];this.listeners=[];
  const notice=data.alignmentAvailable?'Forced-aligned word timings; '+(data.alignmentAccuracyValidated?'audio accuracy reviewed.':'audio accuracy still requires review.'):'APPROXIMATE PREVIEW — turn anchors + acoustic silence mask; word timings are estimates.';
  document.querySelector('[data-notice]').textContent=notice;
  this.listen(this.toggle,'click',()=>this.audio.paused?this.play():this.audio.pause());
  this.listen(document.querySelector('[data-reset]'),'click',()=>this.start());
  this.listen(document.querySelector('[data-close]'),'click',()=>this.close());
  this.listen(document.querySelector('[data-minimize]'),'click',()=>this.close());
  this.listen(document.querySelector('[data-expand]'),'click',()=>document.body.classList.toggle('expanded'));
  this.listen(this.reopen,'click',()=>this.start());this.listen(this.activate,'click',()=>this.play());
  this.listen(this.seek,'input',()=>{if(this.phase==='dialogue'){this.audio.currentTime=Number(this.seek.value);this.render();}});
  for(const event of ['timeupdate','seeking','seeked','pause','playing','waiting','stalled','ended','loadedmetadata']) this.listen(this.audio,event,()=>this.mediaEvent(event));
  this.listen(document,'visibilitychange',()=>{this.cancelFrame(this.frame);this.frame=null;if(!document.hidden){this.render();this.loop();}});
  this.listen(this.view,'pagehide',()=>this.close());
 }
 listen(target,event,fn){target.addEventListener(event,fn);this.listeners.push(()=>target.removeEventListener(event,fn));}
 later(fn,delay,generation=this.generation){this.timer=this.setTimer(()=>{if(generation!==this.generation)return;this.timer=null;fn();},delay);}
 start(){
  this.close();this.phase='boot';this.shell.hidden=false;this.reopen.hidden=true;this.audio.setAttribute('src',this.mediaSource);this.audio.load();
  this.log.replaceChildren();this.blocks=[];this.status.textContent='VISUAL RECOVERY FAILED';this.sync.textContent='AUDIO LINK STANDBY';
  this.toggle.disabled=this.seek.disabled=true;this.activate.hidden=true;this.seek.value=0;this.document.querySelector('[data-time]').textContent=stamp(0);
  this.document.querySelector('[data-portrait] video')?.play()?.catch(()=>{});
  let row=0,character=0,node;const generation=this.generation;
  const type=()=>{
   if(!node){node=this.document.createElement('p');node.className=BOOT[row].startsWith('>')?'command':BOOT[row].startsWith('ERROR')?'error':BOOT[row].includes('JUST BOOT')?'urgent':BOOT[row].startsWith('LATTICE GIRL')?'girl':'';this.log.append(node);}
   node.textContent=BOOT[row].slice(0,++character);this.log.scrollTop=this.log.scrollHeight;
   if(character<BOOT[row].length)this.later(type,this.settings.bootCharacterMs,generation);
   else if(++row<BOOT.length){character=0;node=null;this.later(type,this.settings.bootLineHoldMs,generation);}
   else this.later(()=>this.beginDialogue(),this.settings.bootFinalHoldMs,generation);
  };type();
 }
 beginDialogue(){if(this.phase!=='boot')return;this.phase='dialogue';this.log.replaceChildren();this.toggle.disabled=this.seek.disabled=false;this.render();this.play();}
 async play(){
  if(this.phase!=='dialogue')return;
  const generation=this.generation;
  try{await this.audio.play();if(generation!==this.generation)return;this.activate.hidden=true;this.loop();}
  catch(error){if(generation!==this.generation)return;this.activate.hidden=false;this.status.textContent=error.name==='NotAllowedError'?'ACTIVATE AUDIO LINK':'AUDIO LINK UNAVAILABLE';}
 }
 mediaEvent(event){
  if(this.phase!=='dialogue')return;
  if(event==='waiting'||event==='stalled')this.status.textContent='LINK BUFFERING';
  else if(event==='ended')this.status.textContent='TRANSMISSION COMPLETE';
  else this.status.textContent=this.audio.paused?'TRANSMISSION PAUSED':'TRANSMISSION ACTIVE';
  this.render();if(!this.audio.paused&&!this.audio.ended)this.loop();
  else {this.cancelFrame(this.frame);this.frame=null;}
 }
 render(){
  if(this.phase!=='dialogue')return;
  const time=Number.isFinite(this.audio.currentTime)?this.audio.currentTime:0,rows=snapshot(this.data,time);
  while(this.blocks.length>rows.length)this.blocks.pop().element.remove();
  let changed=false;
  rows.forEach((row,i)=>{
   if(!this.blocks[i]){const element=this.document.createElement('article'),header=this.document.createElement('header'),body=this.document.createElement('p');element.className='net-turn';header.textContent=`[${stamp(row.turn.start)}] ${row.label}`;element.append(header,body);this.log.append(element);this.blocks.push({element,body});changed=true;}
   const block=this.blocks[i];if(block.body.textContent!==row.text){block.body.textContent=row.text;changed=true;}
  });
  if(changed)this.log.scrollTop=this.log.scrollHeight;
  this.seek.value=time;this.document.querySelector('[data-time]').textContent=stamp(time);
  this.toggle.textContent=this.audio.paused?'Play':'Pause';
  this.sync.textContent=this.data.alignmentAvailable?'TRANSCRIPT SYNC':'APPROXIMATE SYNC';
 }
 loop(){if(this.frame!==null||this.phase!=='dialogue'||this.audio.paused||this.audio.ended||this.document.hidden)return;this.frame=this.requestFrame(()=>{this.frame=null;this.render();this.loop();});}
 setPortrait(src,type='image'){
  const url=new URL(src,this.document.baseURI);if(url.origin!==new URL(this.document.baseURI).origin)throw new Error('Use local portrait media');
  const host=this.document.querySelector('[data-portrait]');host.querySelector('video')?.pause();const node=this.document.createElement(type==='video'?'video':'img');
  if(type==='video'){node.muted=true;node.loop=true;node.autoplay=true;node.playsInline=true;}else node.alt='Temporary CREATURE portrait';
  node.src=url.href;host.replaceChildren(node);if(type==='video')node.play()?.catch(()=>{});
 }
 close(){
  this.generation++;this.clearTimer(this.timer);this.timer=null;this.cancelFrame(this.frame);this.frame=null;this.phase='closed';
  this.audio.pause();this.audio.removeAttribute('src');this.audio.load();
  this.document.querySelector('[data-portrait] video')?.pause();this.shell.hidden=true;this.reopen.hidden=false;this.activate.hidden=true;this.toggle.disabled=this.seek.disabled=true;
 }
 destroy(){this.close();this.listeners.forEach(dispose=>dispose());this.listeners=[];}
}
if(typeof document!=='undefined'&&document.querySelector('.net-page')&&!document.documentElement.hasAttribute('data-connection-gate')){
 const data=await fetch(new URL('./transcript.json',import.meta.url)).then(r=>{if(!r.ok)throw new Error('Transcript unavailable');return r.json();});
 const prototype=new LatticeNet(document,data);window.latticeNet=prototype;prototype.start();
}
