import { LatticeNet } from "./terminal.js";

// Static hosting may ignore Range requests. Prepare the unchanged recording
// before readiness so the original audio element can seek anywhere locally.
export async function prepareRecording(audio, {fetchRecording=fetch, urls=URL}={}) {
 const response=await fetchRecording(audio.getAttribute('src'));
 if(!response.ok)throw new Error('Recording unavailable');
 const source=urls.createObjectURL(new Blob([await response.blob()],{type:'audio/mp4'}));
 audio.setAttribute('src',source);
 return ()=>urls.revokeObjectURL(source);
}

export class ConnectedLatticeNet extends LatticeNet {
 constructor(document,data,options={}) {
  super(document,data,options);
  this.gate=document.createElement('section');
  this.gate.className='net-connect';this.gate.hidden=true;
  this.gate.setAttribute('aria-label','LATTICE NET connection');
  this.gate.innerHTML='<div>LATTICE NET // AWAITING CONNECTION</div><div class="net-connect-track"><span class="net-connect-label" aria-hidden="true">DRAG TO CONNECT &gt;&gt;&gt;</span><span class="net-connect-destination" aria-hidden="true"></span><div class="net-connect-heart" role="slider" tabindex="0" aria-label="Connect audio; drag right or press Enter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 4h3V2h5v2h4V2h5v2h3v8h-2v3h-3v3h-3v3h-4v-3H7v-3H4v-3H2Z"/></svg></div></div>';
  this.shell.append(this.gate);
  this.handle=this.gate.querySelector('[role=slider]');this.track=this.gate.querySelector('.net-connect-track');
  this.listen(this.handle,'pointerdown',event=>{
   if(this.phase!=='connection'||event.button!==0)return;
   event.preventDefault();this.drag={id:event.pointerId,x:event.clientX,touch:event.pointerType==='touch'};this.handle.setPointerCapture(event.pointerId);
  });
  this.listen(this.handle,'pointermove',event=>{
   if(this.drag?.id!==event.pointerId)return;
   const distance=this.track.clientWidth-this.handle.offsetWidth;
   this.position(distance>0?(event.clientX-this.drag.x)/distance:0);
  });
  this.listen(this.handle,'pointerup',event=>{
   if(this.drag?.id!==event.pointerId)return;
   const touch=this.drag.touch;this.drag=null;
   if(touch){this.touchPending=this.progress>=.92;if(!this.touchPending)this.position(0);return;}
   if(this.progress>=.92)this.connect();else this.position(0);
  });
  // Complete a finger drag in Safari's native media-activation event.
  this.listen(this.handle,'touchend',()=>{
   const complete=this.touchPending||(this.drag?.touch&&this.progress>=.92);
   this.drag=null;this.touchPending=false;
   if(complete)this.connect();else if(this.phase==='connection')this.position(0);
  });
  for(const event of ['pointercancel','touchcancel'])this.listen(this.handle,event,()=>{this.drag=null;this.touchPending=false;if(this.phase==='connection')this.position(0);});
  this.listen(this.handle,'lostpointercapture',()=>{this.drag=null;if(!this.touchPending&&this.phase==='connection')this.position(0);});
  this.listen(this.handle,'keydown',event=>{
   if(this.phase!=='connection')return;
   if(['Enter',' ','End'].includes(event.key)){event.preventDefault();this.connect();}
   else if(['ArrowRight','ArrowLeft','Home'].includes(event.key)){
    event.preventDefault();this.position(event.key==='Home'?0:(this.progress||0)+(event.key==='ArrowRight'?.1:-.1));
    if(this.progress>=.99)this.connect();
   }
  });
 }
 position(value){
  this.progress=Math.max(0,Math.min(1,value));
  this.handle.style.transform=`translateX(${this.progress*Math.max(0,this.track.clientWidth-this.handle.offsetWidth)}px)`;
  this.handle.setAttribute('aria-valuenow',String(Math.round(this.progress*100)));
 }
 start(){
  super.start();
  const portrait=this.document.querySelector('[data-portrait]');
  portrait.classList.add('net-missing');
  portrait.replaceChildren(...this.document.querySelector('.net-missing:not([data-portrait])').cloneNode(true).childNodes);
  this.position(0);
 }
 beginDialogue(){
  if(this.phase!=='boot')return;
  this.phase='connection';this.gate.hidden=false;this.position(0);this.status.textContent='AWAITING CONNECTION';
 }
 connect(){
  if(this.phase!=='connection')return;
  this.phase='connecting';this.handle.setAttribute('aria-disabled','true');
  const generation=this.generation;
  const rejected=()=>{
   if(generation!==this.generation)return;
   this.phase='connection';this.position(0);this.handle.removeAttribute('aria-disabled');this.status.textContent='CONNECTION FAILED // RETRY';
  };
  let request;
  try{request=this.audio.play();}catch{rejected();return;}
  Promise.resolve(request).then(()=>{
   if(generation!==this.generation)return;
   this.phase='dialogue';this.gate.hidden=true;this.handle.removeAttribute('aria-disabled');
   this.log.replaceChildren();this.toggle.disabled=this.seek.disabled=false;this.activate.hidden=true;
   this.status.textContent='TRANSMISSION ACTIVE';this.render();this.loop();
   this.setPortrait('./media/creature-loop.gif','image');
   this.document.querySelector('[data-portrait]').classList.remove('net-missing');
  },rejected);
 }
 play(){if(this.phase==='connection')return this.connect();return super.play();}
 close(){super.close();this.drag=null;this.touchPending=false;if(this.gate)this.gate.hidden=true;this.handle?.removeAttribute('aria-disabled');}
}

if(typeof document!=='undefined'&&document.documentElement.hasAttribute('data-connection-gate')){
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./connection.css',import.meta.url).href;document.head.append(css);
 if(new URLSearchParams(location.search).has('managed'))document.body.classList.add('net-managed');
 const data=await fetch(new URL('./transcript.json',import.meta.url)).then(r=>{if(!r.ok)throw new Error('Transcript unavailable');return r.json();});
 const releaseRecording=await prepareRecording(document.querySelector('audio'));
 window.addEventListener('pagehide',event=>{if(!event.persisted)releaseRecording();});
 const terminal=new ConnectedLatticeNet(document,data);window.latticeNet=terminal;
 if(new URLSearchParams(location.search).has('standby'))window.frameElement?.dispatchEvent(new CustomEvent('lattice-net-ready',{detail:document}));
 else terminal.start();
}
