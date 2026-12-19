
'use strict';
const LEVELS=[{taps:4,hold:.8,width:.4,speed:.60},{taps:5,hold:1,width:.3,speed:.70},{taps:6,hold:1.2,width:.25,speed:.82},{taps:8,hold:1.5,width:.15,speed:.95}];
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
class ZundaGame {
 constructor(settings={}){this.config={time:90,goal:20,mood:1,...settings};this.reset();}
 level(){return {...LEVELS[Math.min(3,Math.floor(this.eaten/5))]};}
 reset(){this.time=this.config.time;this.eaten=0;this.stock=2;this.moodZ=100;this.moodA=100;this.made=0;this.failZ=0;this.failA=0;this.elapsed=0;this.status='ready';this.reason='';this.events=[];this.keys=new Set();this.z={stage:'crush',count:0,hold:0,phase:0,lock:0,level:this.level()};this.a={stage:'take',count:0,phase:0,lock:0,level:this.level()};}
 start(){this.status='playing';this.keys.clear();}
 pause(){if(this.status==='playing'){this.status='paused';this.keys.clear();}}
 resume(){if(this.status==='paused'){this.status='playing';this.keys.clear();}}
 emit(type){this.events.push(type);}
 finish(reason){this.status='ended';this.reason=reason;this.keys.clear();this.emit('end');}
 position(actor){const p=actor.phase%2;return p<=1?p:2-p;}
 hit(actor){return Math.abs(this.position(actor)-.5)<=actor.level.width/2+1e-9;}
 release(key){this.keys.delete(key);}
 press(key){
  if(this.status!=='playing'||this.keys.has(key))return;
  this.keys.add(key);
  const z=this.z,a=this.a;
  if(key==='a'&&z.stage==='crush'&&z.lock<=0){z.count++;this.emit('crush');if(z.count>=z.level.taps)z.stage='mix';}
  if(key==='d'&&z.stage==='plate'&&z.lock<=0&&this.stock<5){
   if(this.hit(z)){this.stock++;this.made++;this.emit('made');this.z={stage:'crush',count:0,hold:0,phase:0,lock:0,level:this.level()};}
   else{this.failZ++;this.emit('spill');this.z={stage:'spill',count:0,hold:0,phase:0,lock:.8,level:this.level()};}
  }
  if(key==='j'&&a.stage==='take'&&a.lock<=0&&this.stock>0){this.stock--;a.stage='chew';a.count=0;a.level=this.level();this.emit('take');}
  if(key==='k'&&a.stage==='chew'&&a.lock<=0){a.count++;this.emit('chew');if(a.count>=a.level.taps){a.stage='swallow';a.phase=0;}}
  if(key==='l'&&a.stage==='swallow'&&a.lock<=0){
   if(this.hit(a)){this.eaten++;this.emit('eaten');this.a={stage:'take',count:0,phase:0,lock:0,level:this.level()};if(this.eaten>=this.config.goal)this.finish('clear');}
   else{this.failA++;a.stage='cough';a.lock=3;this.emit('cough');}
  }
 }
 update(dt){
  if(this.status!=='playing'||!Number.isFinite(dt)||dt<=0)return;
  // Small internal steps keep lock expiry, mood and timeout deterministic.
  let remaining=dt;
  while(remaining>1e-9&&this.status==='playing'){
   const step=Math.min(remaining,1/120,this.time);remaining-=step;this.time=Math.max(0,this.time-step);this.elapsed+=step;
   const z=this.z,a=this.a;
   if(z.lock>0){z.lock=Math.max(0,z.lock-step);if(z.lock<1e-9){z.lock=0;z.stage='crush';z.level=this.level();}}
   else if(z.stage==='mix'&&this.keys.has('s')){z.hold=Math.min(z.level.hold,z.hold+step);if(z.hold>=z.level.hold-1e-9){z.stage='plate';z.phase=0;this.emit('mixed');}}
   else if(z.stage==='plate'&&this.stock<5)z.phase=(z.phase+step*z.level.speed)%2;
   if(a.lock>0){a.lock=Math.max(0,a.lock-step);if(a.lock<1e-9){a.lock=0;a.stage='swallow';a.phase=0;this.emit('recovered');}}
   else if(a.stage==='swallow')a.phase=(a.phase+step*a.level.speed)%2;
   const rates=[[3,-14],[3,-3],[7,7],[-3,3],[-7,3],[-14,3]][this.stock];
   this.moodZ=clamp(this.moodZ+rates[0]*step*this.config.mood,0,100);this.moodA=clamp(this.moodA+rates[1]*step*this.config.mood,0,100);
   if(this.moodZ<1e-8)this.finish('zangry');else if(this.moodA<1e-8)this.finish('aangry');else if(this.time<=1e-8){this.time=0;this.finish('timeout');}
  }
 }
}
globalThis.ZundaGame=ZundaGame;
