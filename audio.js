'use strict';
// Audio elements support both unpacked file:// games and self-contained data URLs.
class ZundaAudio {
 constructor(resolve=src=>src){
  this.unlocked=false;this.bgmEnabled=true;this.seEnabled=true;this.bgmVolume=.32;this.seVolume=.7;
  this.track='';this.blocked=false;this.suspended=false;this.active=[];this.mix=null;this.lastHit=new Map();this.errors=new Set();
  this.root=document.createElement('div');this.root.hidden=true;this.root.id='audio-assets';document.body.append(this.root);
  const make=(path,id)=>{const a=document.createElement('audio');a.src=resolve('assets/audio/'+path);a.preload='auto';a.id=id;a.setAttribute('playsinline','');a.addEventListener('error',()=>this.errors.add(path));this.root.append(a);return a;};
  this.bgm={};for(const key of ['title','intro','play']){const a=make(key+'.mp3','bgm-'+key);a.loop=true;a.volume=this.bgmVolume;a.preservesPitch=true;a.mozPreservesPitch=true;a.webkitPreservesPitch=true;this.bgm[key]=a;}
  this.se={};for(const [key,file] of Object.entries({crush:'01_crush',mix:'02_mix',plate:'03_plate',take:'04_take',chew:'05_chew',swallow:'06_swallow',spill:'07_spill',water:'08_water',empty:'09_empty_plate',success:'10_success'}))this.se[key]=[make(file+'.wav','se-'+key+'-1'),make(file+'.wav','se-'+key+'-2')];
 }
 unlock(){this.unlocked=true;this.applyMusic();}
 attempt(a){if(a._starting)return;a._starting=true;try{const p=a.play();Promise.resolve(p).catch(()=>{}).finally(()=>{a._starting=false;});}catch{a._starting=false;}}
 applyMusic(){
  const current=this.bgm[this.track];
  for(const a of Object.values(this.bgm)){a.volume=this.bgmVolume;if(a!==current||!this.unlocked||!this.bgmEnabled||this.suspended)a.pause();}
  if(current&&this.unlocked&&this.bgmEnabled&&!this.suspended&&current.paused)this.attempt(current);
 }
 setTrack(name){if(name===this.track)return;for(const a of Object.values(this.bgm)){a.pause();a.currentTime=0;a.playbackRate=1;}this.track=name;this.stopSE();this.applyMusic();}
 play(key,gain=1){
  if(!this.unlocked||!this.seEnabled||this.suspended||!this.se[key])return;
  const now=performance.now();if(now-(this.lastHit.get(key)??-Infinity)<35)return;
  this.lastHit.set(key,now);this.active=this.active.filter(a=>!a.paused&&!a.ended);
  const pool=this.se[key];const a=pool.find(x=>x.paused||x.ended)||pool[0];
  if(this.active.length>=6){const oldest=this.active.shift();oldest.pause();oldest.currentTime=0;}
  a.pause();a.currentTime=0;a.loop=false;a.playbackRate=1;a.volume=Math.min(1,this.seVolume*gain);this.attempt(a);this.active=this.active.filter(x=>x!==a);this.active.push(a);
 }
 stopMix(){if(this.mix){this.mix.pause();this.mix.currentTime=0;this.mix=null;}}
 stopSE(){this.stopMix();for(const pool of Object.values(this.se))for(const a of pool){a.pause();a.currentTime=0;}this.active=[];}
 setMix(on){
  if(!on||!this.unlocked||!this.seEnabled||this.suspended){this.stopMix();return;}
  if(!this.mix){this.mix=this.se.mix[0];this.mix.currentTime=0;this.mix.loop=true;}
  this.mix.volume=this.seVolume*.45;if(this.mix.paused)this.attempt(this.mix);
 }
 setLevels(bgm,se){this.bgmVolume=Math.max(0,Math.min(1,bgm));this.seVolume=Math.max(0,Math.min(1,se));this.applyMusic();if(this.mix)this.mix.volume=this.seVolume*.45;}
 setEnabled(bgm,se){this.bgmEnabled=bgm;this.seEnabled=se;if(!se)this.stopSE();this.applyMusic();}
 sync({screen,paused,eaten,goal,mixing,dt=0}){
  const track=screen==='result'?'':screen;
  this.setTrack(track in this.bgm?track:'');
  if(paused!==this.suspended){this.suspended=paused;if(paused)this.stopSE();this.applyMusic();}
  if(this.track==='play'){
   const target=1+.30*Math.min(1,Math.max(0,eaten/Math.max(1,goal-1)));
   const a=this.bgm.play;a.playbackRate+=(target-a.playbackRate)*Math.min(1,Math.max(0,dt)*2);
  }
  this.setMix(mixing&&!paused);
 }
}
globalThis.ZundaAudio=ZundaAudio;
