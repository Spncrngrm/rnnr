'use strict';
// Audio starts on a user gesture; one looping soundtrack and short decoded effects.
const AudioMix={
 ctx:null,master:null,musicGain:null,sfxGain:null,source:null,buffers:new Map(),loading:null,enabled:true,
 musicVolume:.36,sfxVolume:.75,last:new Map(),
 loadSetting(k,fallback){try{let v=localStorage.getItem(k);if(v===null)return fallback;return Math.max(0,Math.min(1,Number(v)||0))}catch{return fallback}},
 saveSetting(k,v){try{localStorage.setItem(k,String(v))}catch{}},
 init(){
  this.musicVolume=this.loadSetting('rnnr-music',.36);this.sfxVolume=this.loadSetting('rnnr-sfx',.75);
  const setup=(id,label,key,setting)=>{let el=document.getElementById(id),n=document.getElementById(label);el.value=Math.round(this[key]*100);n.textContent=el.value+'%';el.oninput=()=>{this[key]=Number(el.value)/100;n.textContent=el.value+'%';this.saveSetting(setting,this[key]);this.volumes()}};
  setup('music-volume','music-readout','musicVolume','rnnr-music');setup('effects-volume','effects-readout','sfxVolume','rnnr-sfx');
  this.enabled=this.loadSetting('rnnr-audio-on',1)!==0;
 },
 start(){
  if(!this.enabled)return;
  try{
   if(!this.ctx){let AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();this.master=this.ctx.createGain();this.musicGain=this.ctx.createGain();this.sfxGain=this.ctx.createGain();this.musicGain.connect(this.master);this.sfxGain.connect(this.master);this.master.connect(this.ctx.destination);this.master.gain.value=1;this.musicGain.gain.value=this.musicVolume;this.sfxGain.gain.value=this.sfxVolume}
   if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
   if(!this.loading){
    const names=['music','dive','splash','jump','tag','near','land'];
    this.loading=Promise.allSettled(names.map(async name=>{let res=await fetch('audio/'+name+'.mp3');if(!res.ok)throw Error('Audio unavailable');let buf=await this.ctx.decodeAudioData(await res.arrayBuffer());this.buffers.set(name,buf);if(name==='music')this.startMusic()}));
   }else if(!this.source&&this.buffers.has('music'))this.startMusic()
  }catch{}
 },
 startMusic(){if(!this.enabled||this.source||!this.ctx||!this.buffers.has('music'))return;try{let s=this.ctx.createBufferSource();s.buffer=this.buffers.get('music');s.loop=true;s.connect(this.musicGain);this.musicGain.gain.setValueAtTime(0,this.ctx.currentTime);this.musicGain.gain.setTargetAtTime(this.musicVolume,this.ctx.currentTime,.35);s.start();this.source=s}catch{}},
 volumes(){if(!this.ctx)return;let t=this.ctx.currentTime;this.master.gain.setTargetAtTime(this.enabled?1:0,t,.04);this.musicGain.gain.setTargetAtTime(this.musicVolume,t,.09);this.sfxGain.gain.setTargetAtTime(this.sfxVolume,t,.04)},
 toggle(enabled){this.enabled=enabled;this.saveSetting('rnnr-audio-on',enabled?1:0);if(enabled)this.start();this.volumes()},
 play(type,volume=1,pan=0){
  if(!this.enabled||!this.ctx||this.ctx.state!=='running')return;
  let now=this.ctx.currentTime;const minGap={splash:.12,tag:.1,dive:.12,land:.07,near:.15}[type]??.04;if(now-(this.last.get(type)??-1)<minGap)return;this.last.set(type,now);
  // Generated, short one-shots; small playback variation avoids repetitive splashes.
  if(this.buffers.has(type)){try{let source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=this.buffers.get(type);source.playbackRate.value=type==='splash'||type==='land'?.93+Math.random()*.14:1;gain.gain.value=Math.max(0,Math.min(1,volume))*({dive:.85,splash:.72,jump:.75,tag:1,near:.8,land:.65}[type]??1);source.connect(gain);if(this.ctx.createStereoPanner){let p=this.ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));gain.connect(p);p.connect(this.sfxGain)}else gain.connect(this.sfxGain);source.start();return}catch{}}
  // UI and countdown tones, also used until a requested sample is decoded.
  const f={jump:[280,490,.13,'sine'],land:[110,45,.1,'triangle'],dive:[270,67,.26,'triangle'],tag:[640,126,.23,'triangle'],near:[440,740,.16,'sine'],click:[250,350,.09,'sine'],splash:[120,75,.1,'sine'],count:[360,320,.12,'sine'],go:[550,820,.22,'triangle']}[type];if(!f)return;
  try{let o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=f[3];o.frequency.setValueAtTime(f[0],now);o.frequency.exponentialRampToValueAtTime(f[1],now+f[2]);g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(Math.max(.0011,.055*volume),now+.012);g.gain.exponentialRampToValueAtTime(.001,now+f[2]);o.connect(g);g.connect(this.sfxGain);o.start(now);o.stop(now+f[2]+.015)}catch{}
 },
 nearby(type,player,local){if(!player||!local)return;let d=Math.hypot(player.x-local.x,player.y-local.y);if(d>260)return;this.play(type,.65*Math.max(.12,1-d/290),(player.x-local.x)/260)}
};
