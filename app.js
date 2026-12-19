'use strict';
const $=id=>document.getElementById(id);
const game=new ZundaGame();
const sounds=new ZundaAudio(src=>typeof AUDIO_ASSET_DATA!=='undefined'?(AUDIO_ASSET_DATA[src]||src):src);
let sfxQueue=[],waterForFailure=-1,lastAudioRefresh=0;
function syncAudio(dt=0){const paused=document.hidden||(screen==='play'&&!$('modal').hidden);sounds.sync({screen,paused,eaten:game.eaten,goal:game.config.goal,mixing:screen==='play'&&count===0&&game.status==='playing'&&game.z.stage==='mix'&&game.keys.has('s'),dt});if(screen==='play'&&!paused&&count===0&&game.status==='playing'){if(game.a.stage==='cough'&&game.a.lock<=1.5&&waterForFailure!==game.failA){waterForFailure=game.failA;sounds.play('water');}for(const q of sfxQueue.filter(q=>q.at<=game.elapsed))sounds.play(q.key,q.gain);sfxQueue=sfxQueue.filter(q=>q.at>game.elapsed);}if(performance.now()-lastAudioRefresh>500){lastAudioRefresh=performance.now();sounds.applyMusic();$('musicstart').hidden=sounds.unlocked&&(!sounds.bgmEnabled||!sounds.track||!sounds.bgm[sounds.track]?.paused);$('audiohint').hidden=sounds.unlocked;$('audiowarning').hidden=!sounds.errors.size;}}
const actions={zunko:['idle','crush','mix','plate','serve','spill','panic','glare','shout','rage','exhausted'],akari:['idle','take','chew','swallow','happy','cough','pat','drink','glare','shout','rage','full']};
const scenes=['title','intro1','intro2','intro3','kitchen','zangry','aangry','timeout','clear'];
const assets=[...scenes.map(x=>`assets/${x}.webp`),...Object.entries(actions).flatMap(([who,list])=>list.flatMap(action=>[1,2,3,4].map(i=>`assets/${who}_${action}_${i}.webp`)))];
const imageCache=new Map();
let screen='title',last=performance.now(),count=0,countRemaining=0,countReturn=false,introIndex=0,typeTime=0,modalReturn='title',endedShown=false,stockSeen=-1,eatenSeen=-1;
let zOverride=null,aOverride=null,zMotion=0,aMotion=0,savedBest=null,audio=null;
const held=new Map(),keys=new Set(['a','s','d','j','k','l']);
const dialogue=[
 [1,'ずん子','ただいまー！　見て見て、お餅がこんなに安かったの！'],
 [1,'きりたん','ずんねえさま。安かった理由より、この量になった理由を聞きたいんですが。'],
 [1,'ずん子','だって、全部ずんだ餅にできるんだよ？'],
 [1,'きりたん','説明になってません。'],
 [1,'イタコ','ずんちゃん……さすがに、わたくしたち三人では食べきれませんわ。'],
 [1,'ずん子','大丈夫！　朝も昼も夜も、ずんだ餅にすれば！'],
 [1,'きりたん','大丈夫じゃない予定が立ちましたね。'],
 [1,'イタコ','どなたか、たくさん召し上がってくださる方がいれば……。'],
 [2,'？？？','そのお話……詳しく聞かせてもらえますか？'],
 [2,'きりたん','うわっ。ふすまは普通に開けてください。'],
 [2,'ずん子','あれ？　あかりちゃん？'],
 [3,'あかり','お餅がたくさんあると聞いて、来ました！']
];
try{savedBest=JSON.parse(localStorage.getItem('zunda-mochi-best-v02')||'null');}catch{}
function fit(){const scale=Math.min(innerWidth/1280,innerHeight/720);$('game').style.transform=`scale(${scale})`;}
addEventListener('resize',fit);fit();
function show(name){screen=name;for(const id of ['title','intro','play','result'])$(id).hidden=id!==name;$('pause').hidden=name!=='play';clearInput();syncAudio();}
function clearInput(){held.clear();game.keys.clear();sounds.stopMix();}
function initAudio(){sounds.unlock();if(!$('sound').checked)return;try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
function tone(f=500,d=.055,type='sine',gain=.035){if(!$('sound').checked||!audio||audio.state!=='running')return;const t=audio.currentTime,o=audio.createOscillator(),v=audio.createGain();o.type=type;o.frequency.setValueAtTime(f,t);v.gain.setValueAtTime(gain,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v).connect(audio.destination);o.start(t);o.stop(t+d);}
function imageSrc(id,src){const el=$(id);if(el.getAttribute('src')!==src)el.setAttribute('src',src);}
function intro(){initAudio();game.reset();sfxQueue=[];waterForFailure=-1;endedShown=false;introIndex=0;show('intro');setLine();}
function setLine(){const [scene,speaker]=dialogue[introIndex];imageSrc('introimage',`assets/intro${scene}.webp`);$('introimage').alt=scene===1?'買いすぎたお餅と東北三姉妹':scene===2?'ふすまを開けて登場するあかり':'目を輝かせるあかりのアップ';$('speaker').textContent=speaker;$('line').textContent='';$('next').textContent=introIndex===dialogue.length-1?'ゲームへ':'次へ';typeTime=0;if(scene===2&&introIndex===8){tone(140,.18,'sawtooth',.04);}}
function advance(){if(screen!=='intro')return;const line=dialogue[introIndex][2];if(typeTime<line.length){typeTime=line.length;return;}if(++introIndex>=dialogue.length){instructions('intro');return;}tone(620,.025);setLine();}
function hideModal(){$('modal').hidden=true;clearInput();last=performance.now();syncAudio();}
function modal(title,body,buttons){clearInput();$('modaltitle').textContent=title;$('modalbody').innerHTML=body;$('modalactions').replaceChildren();for(const [name,fn,gold] of buttons){const b=document.createElement('button');b.textContent=name;if(gold)b.className='gold';b.onclick=fn;$('modalactions').append(b);}$('modal').hidden=false;$('modalactions').firstElementChild?.focus();syncAudio();}
function instructions(from='title'){
 modalReturn=from;
 modal('作って、食べて、ペースをそろえよう！',`<div class="rules"><div class="rule"><b>左手：ずん子</b><br>A 連打で枝豆をつぶす<br>S 長押しで混ぜる<br>D 色付き範囲で盛り付け</div><div class="rule orange"><b>右手：あかり</b><br>J 1回で皿を取る<br>K 連打でもぐもぐ<br>L 色付き範囲で飲み込む</div></div><p><b>${game.config.time}秒以内に${game.config.goal}皿完食</b>でクリア！ 在庫は<b>2皿</b>が理想です。<br>0皿が続くとあかり、作りすぎるとずん子の機嫌が低下。<br><b>どちらかの機嫌が0%になると終了します。</b></p><p class="fine">D失敗：0.8秒後にAからやり直し。L失敗：3秒の回復演出後にLから再挑戦。<br>スマートフォンは横向きにして、左右のボタンを同時タッチ。Sは途中で離しても進捗が残ります。<br>最大5皿で盛り付け待機。Jで皿を取ると再開します。</p>`,from==='intro'?[[ 'ゲームを始める',()=>{hideModal();newGame();},true]]:[[ 'タイトルへ戻る',()=>{hideModal();show('title');},true],[ '調整・設定',settings,false]]);
}
function settings(){modal('試作の数値調整',`<p>次のゲームから反映します。</p><div class="settings"><label>制限時間 <input id="cfgtime" type="number" min="10" max="600" value="${game.config.time}"> 秒</label><label>目標 <input id="cfggoal" type="number" min="1" max="100" value="${game.config.goal}"> 皿</label><label>機嫌変化 <input id="cfgmood" type="number" min="0.1" max="3" step="0.1" value="${game.config.mood}"> 倍</label></div><p class="fine">基本設定：90秒 / 20皿 / 機嫌変化1倍。記録は設定別に保持します。<br>BGM・SEは画面右上で個別に切り替え・音量調整できます。<br>プレイBGMは完食数に応じて最大1.30倍速。キャラクターボイスは未追加。</p><p id="cfgerror" class="dangertext"></p>`,[['戻る',()=>instructions('title')],['設定を反映',()=>{const time=Number($('cfgtime').value),goal=Number($('cfggoal').value),mood=Number($('cfgmood').value);if(!Number.isFinite(time)||time<10||time>600||!Number.isInteger(goal)||goal<1||goal>100||!Number.isFinite(mood)||mood<.1||mood>3){$('cfgerror').textContent='時間10〜600秒、目標1〜100皿の整数、機嫌0.1〜3倍で入力してください。';return;}game.config={time,goal,mood};instructions('title');},true]]);}
function newGame(){initAudio();hideModal();game.reset();sfxQueue=[];waterForFailure=-1;sounds.setTrack('');zOverride=null;aOverride=null;stockSeen=-1;eatenSeen=-1;endedShown=false;zMotion=0;aMotion=0;show('play');count=3;countRemaining=1;countReturn=false;$('countdown').hidden=false;$('countdown').textContent=3;last=performance.now();render();tone(450,.12);}
function pause(){if(screen!=='play'||!$('modal').hidden)return;clearInput();if(game.status==='playing')game.pause();countReturn=count>0;modal('一時停止',`<p>時間・機嫌・アニメーションを停止しています。<br>再開後、長押しキーは押し直してください。</p>`,[['つづける',()=>{hideModal();if(!countReturn)game.resume();},true],['最初から',newGame],['タイトルへ',()=>{hideModal();game.reset();count=0;$('countdown').hidden=true;show('title');}]]);}
function push(key,source){if(screen!=='play'||!$('modal').hidden||count>0||game.status!=='playing')return;let sources=held.get(key);if(!sources)held.set(key,sources=new Set());if(sources.has(source))return;const first=!sources.size;sources.add(source);if(first)game.press(key);}
function release(key,source){const sources=held.get(key);if(!sources)return;sources.delete(source);if(!sources.size){held.delete(key);game.release(key);}}
for(const b of document.querySelectorAll('[data-key]')){
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(e.pointerType==='mouse'&&e.button!==0)return;b.setPointerCapture(e.pointerId);push(b.dataset.key,'p'+e.pointerId);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>release(b.dataset.key,'p'+e.pointerId));
 b.addEventListener('contextmenu',e=>e.preventDefault());
 b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!e.repeat)push(b.dataset.key,'button');}});
 b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();release(b.dataset.key,'button');}});
 b.addEventListener('blur',()=>release(b.dataset.key,'button'));
}
addEventListener('keydown',e=>{
 if(e.target instanceof HTMLInputElement)return;
 if(e.key==='Escape'){e.preventDefault();if(!e.repeat&&screen==='play'){if($('modal').hidden)pause();}return;}
 if(screen==='intro'&&$('modal').hidden&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!e.repeat)advance();return;}
 const key=e.key.toLowerCase();if(!keys.has(key))return;e.preventDefault();if(!e.repeat)push(key,'keyboard');
});
addEventListener('keyup',e=>{const key=e.key.toLowerCase();if(keys.has(key))release(key,'keyboard');});
addEventListener('blur',()=>{pause();clearInput();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();clearInput();}});
$('modal').addEventListener('keydown',e=>{if(e.key!=='Tab')return;const bs=[...$('modal').querySelectorAll('input,button')];const first=bs[0],end=bs.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();end.focus();}else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus();}});
$('start').onclick=intro;$('next').onclick=advance;$('skip').onclick=()=>instructions('intro');$('howto').onclick=()=>instructions('title');$('pause').onclick=pause;$('retry').onclick=newGame;$('totitle').onclick=()=>{game.reset();show('title');};
function enableSound(){sounds.setEnabled($('bgmenabled').checked,$('sound').checked);initAudio();}
$('sound').onchange=enableSound;$('bgmenabled').onchange=enableSound;
$('musicstart').onclick=()=>{initAudio();syncAudio();};
for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>{if(!sounds.unlocked)initAudio();},{capture:true});
$('audiooptions').onclick=()=>{modal('音量・BGM',`<div class="audioconfig"><label>BGM音量 <input id="bgmlevel" type="range" min="0" max="1" step="0.01" value="${sounds.bgmVolume}"></label><label>SE音量 <input id="selevel" type="range" min="0" max="1" step="0.01" value="${sounds.seVolume}"></label></div><p class="fine">タイトル：美味しい！和食／Fukagawa<br>導入：ショートコント／Tenkichi<br>プレイ：なかよしクッキング／蒲鉾さちこ<br>配布元：OpenTracks（旧DOVA-SYNDROME）<br>プレイ中は完食数に合わせ1.00〜1.30倍へ加速。音程維持はブラウザの対応範囲で有効です。<br>SE：このゲーム用に制作した合成音 v0.2</p>`,[['戻る',()=>{hideModal();if(game.status==='paused')game.resume();},true]]);if(screen==='play'&&game.status==='playing')game.pause();for(const id of ['bgmlevel','selevel'])$(id).oninput=()=>sounds.setLevels(Number($('bgmlevel').value),Number($('selevel').value));};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('fullscreen').textContent='全画面未対応';}};
function setMood(id,label,value){const el=$(id);el.firstElementChild.style.width=value+'%';el.classList.toggle('danger',value<30);el.setAttribute('aria-valuenow',Math.round(value));$(label).textContent=Math.ceil(value)+'%';}
function override(who,action,duration,offset=0){const data={action,start:game.elapsed,duration,offset};if(who==='z')zOverride=data;else aOverride=data;}
function sprite(id,who,action,frame){imageSrc(id,`assets/${who}_${action}_${Math.max(1,Math.min(4,frame))}.webp`);}
function animation(o){return o&&game.elapsed-o.start<o.duration;}
function transient(id,who,o){const elapsed=Math.max(0,game.elapsed-o.start);const frame=(Math.floor(elapsed/(o.duration/4))+o.offset)%4+1;sprite(id,who,o.action,frame);}
function renderSprites(){
 const t=game.elapsed,z=game.z,a=game.a;
 if(z.stage==='spill'){const e=.8-z.lock;sprite('zsprite','zunko',e<.42?'spill':'panic',Math.min(4,1+Math.floor((e<.42?e:e-.42)/.105)));}
 else if(animation(zOverride))transient('zsprite','zunko',zOverride);
 else if(z.stage==='mix')sprite('zsprite','zunko','mix',game.keys.has('s')?Math.floor(z.hold/.12)%4+1:1);
 else if(z.stage==='plate')sprite('zsprite','zunko','plate',1);
 else{const mood=game.moodZ;sprite('zsprite','zunko',mood<30?'shout':mood<60?'glare':'idle',Math.floor(t/(mood<30?.16:.4))%4+1);}
 if(a.stage==='cough'){const e=3-a.lock;let action,phase;if(e<.75){action='cough';phase=e/.1875;}else if(e<1.5){action='pat';phase=(e-.75)/.1875;}else{action='drink';phase=(e-1.5)/.375;}sprite('asprite','akari',action,Math.min(4,Math.floor(phase)+1));}
 else if(animation(aOverride))transient('asprite','akari',aOverride);
 else if(a.stage==='chew')sprite('asprite','akari','chew',Math.floor(t/.22)%4+1);
 else if(a.stage==='swallow')sprite('asprite','akari','swallow',1);
 else{const mood=game.moodA;sprite('asprite','akari',mood<30?'shout':mood<60?'glare':'idle',Math.floor(t/(mood<30?.16:.4))%4+1);}
 $('glass').style.visibility=a.stage==='cough'&&a.lock<=1.5?'hidden':'visible';
}
function progress(id,actor,isZ){
 const el=$(id),stage=actor.stage,timing=stage===(isZ?'plate':'swallow');el.classList.toggle('timing',timing);
 el.querySelector('.target').style.left=((1-actor.level.width)*50)+'%';el.querySelector('.target').style.width=actor.level.width*100+'%';el.querySelector('.cursor').style.left=`calc(${game.position(actor)*100}% - 2px)`;
 let value=0,label='';if(stage==='crush'||stage==='chew'){value=actor.count/actor.level.taps;label=`${actor.count} / ${actor.level.taps} 回`;}else if(stage==='mix'){value=actor.hold/actor.level.hold;label=`${actor.hold.toFixed(1)} / ${actor.level.hold.toFixed(1)} 秒`;}else if(stage==='spill'||stage==='cough'){value=1-actor.lock/(isZ?.8:3);label=`${isZ?'やり直し':'ひと休み'} あと${actor.lock.toFixed(1)}秒`;}else if(timing)label=isZ&&game.stock===5?'満杯：盛り付け待機':'色付き範囲で '+(isZ?'D':'L');else label=game.stock?'Jで1皿取る':'在庫待ち…';
 el.querySelector('.fill').style.width=value*100+'%';el.querySelector('span').textContent=label;
}
function render(){
 $('timer').textContent=game.time.toFixed(1);$('timer').classList.toggle('dangertext',game.time<15);$('eaten').textContent=game.eaten;$('goal').textContent='/ '+game.config.goal+'皿';setMood('zmood','zmoodlabel',game.moodZ);setMood('amood','amoodlabel',game.moodA);
 if(stockSeen!==game.stock){stockSeen=game.stock;$('stock').textContent=game.stock;$('plates').innerHTML=[0,1,2,3,4].map(i=>`<div class="food ${i>=game.stock?'empty':''}"><i></i><i></i><i></i></div>`).join('');}
 if(eatenSeen!==game.eaten){eatenSeen=game.eaten;$('platepile').innerHTML=Array.from({length:Math.min(15,game.eaten)},()=>'<div class="emptyplate"></div>').join('');$('emptycount').textContent='空皿 '+game.eaten;}
 $('stockhint').textContent=['在庫なし！ ずん子、急いで！','あと1皿。次も作ろう','理想の2皿！ 機嫌が回復','作りすぎ注意。あかり、食べて！','4皿！ ずん子が不満です','満杯！ Jで取ると調理再開'][game.stock];
 const z=game.z,a=game.a;$('zstage').textContent={crush:'A：つぶす',mix:'S：混ぜる',plate:'D：盛り付け',spill:'こぼした！'}[z.stage];$('astage').textContent={take:'J：口に運ぶ',chew:'K：噛む',swallow:'L：飲み込む',cough:'むせた！'}[a.stage];progress('zprogress',z,true);progress('aprogress',a,false);
 $('zinstruction').textContent=z.stage==='crush'?`Aを${z.level.taps}回。押しっぱなしでは進みません`:z.stage==='mix'?'Sを長押ししながら、右手で食事も進めよう':z.stage==='plate'?(game.stock===5?'5皿で待機中。あかりが取ると再開します':'動く線を色の範囲に合わせてD！'):'あわわ…！ Aから作り直し';
 $('ainstruction').textContent=a.stage==='take'?'Jを1回押すと、中央在庫から1皿取ります':a.stage==='chew'?`Kを${a.level.taps}回。左手の調理も忘れずに`:a.stage==='swallow'?'動く線を色の範囲に合わせてL！':a.lock>2.25?'けほっ…':a.lock>1.5?'とんとん…':a.lock>.5?'お水をごくごく…':'落ち着いたらLから再挑戦';
 const active=[{crush:'a',mix:'s',plate:'d'}[z.stage],{take:'j',chew:'k',swallow:'l'}[a.stage]];
 for(const b of document.querySelectorAll('[data-key]')){b.classList.toggle('active',active.includes(b.dataset.key));b.classList.toggle('pressed',game.keys.has(b.dataset.key));b.setAttribute('aria-pressed',String(game.keys.has(b.dataset.key)));}
 $('zspeech').textContent=z.stage==='spill'?'あわわっ、こぼしちゃった！':game.moodZ<30?'食べろぉぉぉ！！':game.moodZ<60?'……あかりちゃん、まだ？':game.eaten>=15?'あと少し！ 作るよー！':'いっぱい作るから、遠慮しないでね！';
 $('aspeech').textContent=a.stage==='cough'?(a.lock>1.5?'けほっ、お水……！':'……ふぅ、落ち着きました！'):game.moodA<30?'作れぇぇぇ！！':game.moodA<60?'……ずん子さん、次はまだですか？':game.eaten>=15?'まだまだ食べられます！':'いただきます！';
 renderSprites();
}
function events(){for(const e of game.events.splice(0)){
 if(e==='crush'){override('z','crush',.27,zMotion++%4);sounds.play('crush');}
 if(e==='chew'){override('a','chew',.27,aMotion++%4);sounds.play('chew',.8);}
 if(e==='take'){override('a','take',.4);sounds.play('take',.65);}
 if(e==='made'){override('z','serve',.5);sounds.play('plate');const f=document.createElement('div');f.className='food flying';f.innerHTML='<i></i><i></i><i></i>';$('flylayer').append(f);setTimeout(()=>f.remove(),500);}
 if(e==='eaten'){override('a','swallow',.38);sounds.play('swallow',.85);sfxQueue.push({at:game.elapsed+.25,key:'empty',gain:.55});}
 if(e==='spill')sounds.play('spill');
 if(e==='end')result();
}}
function result(){if(endedShown)return;endedShown=true;clearInput();imageSrc('resultimage',`assets/${game.reason}.webp`);$('resultimage').alt={clear:'満腹のあかりと疲れながら笑うずん子',zangry:'激怒したずん子と壁際で慌てるあかり',aangry:'餅の山へ突進するあかりと泣いて止めるずん子',timeout:'時間切れで無言で睨む2人'}[game.reason];
 $('resultcaption').textContent={clear:'ごちそうさまでした！ ずんだ餅パーティー、大成功！',zangry:'ずん子「私のずんだ餅が食べられないっていうの！？」',aangry:'あかり「もう待てませぇぇぇん！！」',timeout:'……2人の視線が、あなたに向けられています。'}[game.reason];
 $('stats').textContent=`完食 ${game.eaten} / ${game.config.goal}皿　｜　${game.reason==='clear'?'クリア':'経過'} ${game.elapsed.toFixed(1)}秒　｜　失敗 ${game.failZ+game.failA}回`;
 const settingKey=[game.config.time,game.config.goal,game.config.mood].join('/');let record=savedBest&&typeof savedBest==='object'?savedBest:{};
 if(game.reason==='clear'&&(!record[settingKey]||game.elapsed<record[settingKey])){record[settingKey]=game.elapsed;savedBest=record;try{localStorage.setItem('zunda-mochi-best-v02',JSON.stringify(record));}catch{}}
 $('best').textContent=record[settingKey]?`この設定の最速クリア：${Number(record[settingKey]).toFixed(1)}秒`:'在庫2皿を意識して、調理と食事のペースをそろえよう。';show('result');sfxQueue=[];if(game.reason==='clear')sounds.play('success',.75);else tone(110,.25,'triangle',.025);$('retry').focus();}
function frame(now){const dt=Math.max(0,(now-last)/1000);last=now;
 if(screen==='intro'&&$('modal').hidden){typeTime+=dt*38;$('line').textContent=dialogue[introIndex][2].slice(0,Math.floor(typeTime));}
 if(screen==='play'&&$('modal').hidden){if(count>0){countRemaining-=dt;if(countRemaining<=0){count--;countRemaining=1;if(count>0){$('countdown').textContent=count;tone(450,.12);}else{$('countdown').hidden=true;game.start();tone(900,.18);}}}else{game.update(dt);events();}render();}
 syncAudio(dt);requestAnimationFrame(frame);
}
async function preload(){let done=0,failed=[];$('loadprogress').max=assets.length;await Promise.all(assets.map(src=>new Promise(resolve=>{const img=new Image();img.onload=()=>{imageCache.set(src,img);done++;$('loadprogress').value=done;$('loadmessage').textContent=`${done} / ${assets.length}`;resolve();};img.onerror=()=>{failed.push(src);done++;$('loadprogress').value=done;resolve();};img.src=src;})));if(failed.length){$('loadmessage').textContent=`画像${failed.length}件を読み込めませんでした。ZIP版は全ファイルを展開してください。`;$('reload').hidden=false;$('reload').onclick=()=>location.reload();console.error('Missing assets',failed);return;}$('loading').hidden=true;show('title');$('start').focus();}
show('title');preload();requestAnimationFrame(frame);
