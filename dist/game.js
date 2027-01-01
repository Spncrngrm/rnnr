'use strict';
const PALETTES=ROSTER;
const SETTINGS={mode:'hunt',count:4,difficulty:'easy',duration:150,pointGoal:5,color:0,starting:'random',map:'medium'};
const MODES={
 hunt:{name:'Hunt',goal:'Tag your assigned target',score:'Hunt points',summary:'3–8 players. Each player has one target and one hunter. Tag your target for one point, then everyone respawns with new targets. First to the chosen score wins; there is no time limit.'},
 classic:{name:'Classic',goal:'Stay close, dodge and tag',score:'Points',summary:'Earn points only by staying within 260 units of a chaser while running. Being tagged costs 2 points; tagging awards no points. Most points at the buzzer wins. With 5+ players there are two chasers.'},
 infection:{name:'Infection',goal:'Avoid infection',score:'Survival',summary:'The first hunter infects everyone they tag. Infected players join the chase. Survive until the clock runs out, or everyone is infected.'},
 crown:{name:'Crown',goal:'Hold the crown',score:'Crown time',summary:'Tag the crown holder to steal it. Spend the most time wearing the crown before the round ends.'},
 hot:{name:'Hot potato',goal:'Never be it at zero',score:'Current role',summary:'Tag another runner to pass the chase to them. The player who is it when the time expires loses.'}
};
const minimumPlayers=mode=>mode==='hunt'?3:2;
const arenaFor=count=>count<=3?'small':count<=5?'medium':'large';
const pointOptions=[3,5,7,10],durationOptions=[90,150,240],difficultyOptions=['easy','normal','hard'],roleOptions=['random','runner','chaser'];
const formatDuration=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
let state='menu',sceneRef=null,settings={...SETTINGS},soundOn=true,shakeOn=true,toastTimer=0,floatTimer=0,feedTimer=0;
function applySetting(el,key,value){settings[key]=value;for(let b of el.querySelectorAll('button'))b.classList.toggle('active',String(value)===b.dataset.value||value===b.dataset.mode);if(key==='mode')updateModeSummary()}
function updateModeSummary(){$('mode-summary-title').textContent=MODES[settings.mode].name;$('mode-summary').textContent=MODES[settings.mode].summary;$('start-role-setting').classList.toggle('hidden',settings.mode==='hunt');setCount(settings.count);renderMatchControls()}
function renderMatchControls(){$('difficulty-value').textContent=cap(settings.difficulty);$('duration-label').textContent=settings.mode==='hunt'?'Win target':'Round duration';$('duration-value').textContent=settings.mode==='hunt'?settings.pointGoal+' tags':formatDuration(settings.duration);$('starting-value').textContent=settings.starting==='random'?'Random':settings.mode==='crown'?(settings.starting==='runner'?'Crown holder':'Crown hunter'):settings.mode==='infection'?(settings.starting==='runner'?'Survivor':'Infected'):settings.starting==='chaser'?'IT':'Runner'}
function cycleValue(items,current,step){let i=items.indexOf(current);return items[(Math.max(0,i)+step+items.length)%items.length]}
function bindCycle(id,handler){for(let b of $(id).querySelectorAll('button'))b.onclick=()=>handler(Number(b.dataset.step))}
updateModeSummary();
for(let b of $('modes').querySelectorAll('button'))b.onclick=()=>{applySetting($('modes'),'mode',b.dataset.mode);screen('setup')};
bindCycle('difficulty',step=>{settings.difficulty=cycleValue(difficultyOptions,settings.difficulty,step);renderMatchControls()});
bindCycle('duration',step=>{if(settings.mode==='hunt')settings.pointGoal=cycleValue(pointOptions,settings.pointGoal,step);else settings.duration=cycleValue(durationOptions,settings.duration,step);renderMatchControls()});
bindCycle('starting',step=>{settings.starting=cycleValue(roleOptions,settings.starting,step);renderMatchControls()});
function setCount(n){settings.count=clamp(n,minimumPlayers(settings.mode),8);settings.map=arenaFor(settings.count);$('count').textContent=settings.count;$('opp-label').textContent=(settings.count-1)+' CPU opponent'+(settings.count===2?'':'s');$('minus').disabled=settings.count<=minimumPlayers(settings.mode);$('plus').disabled=settings.count>=8;let l=layouts[settings.map];$('arena-name').textContent=l.name;$('arena-details').textContent=cap(settings.map)+' · '+l.rooms.length+' chambers';for(let c of document.querySelectorAll('canvas[data-preview]'))c.classList.toggle('hidden',c.dataset.preview!==settings.map)}
$('minus').onclick=()=>setCount(settings.count-1);$('plus').onclick=()=>setCount(settings.count+1);setCount(settings.count);
function toggleSkins(open){$('skin-picker').classList.toggle('hidden',!open);$('skin-trigger').setAttribute('aria-expanded',String(open))}
function setSkin(i){settings.color=i;let c=ROSTER[i];$('skin-name').textContent=c.name;renderPortrait($('skin-current'),c);for(let [j,a] of [...$('skin-options').children].entries()){a.classList.toggle('active',j===i);a.setAttribute('aria-pressed',String(j===i))}if(sceneRef&&state==='menu')sceneRef.demoReset();}
for(let c of ROSTER){let b=document.createElement('button');b.className='skin-option';b.title=c.style;b.setAttribute('aria-label',c.name+' — '+c.style);let cv=document.createElement('canvas');cv.width=96;cv.height=112;renderPortrait(cv,c);let name=document.createElement('span');name.textContent=c.name;b.append(cv,name);b.onclick=()=>{setSkin(c.index);toggleSkins(false);$('skin-trigger').focus()};$('skin-options').append(b)}
setSkin(0);$('skin-trigger').onclick=()=>toggleSkins($('skin-picker').classList.contains('hidden'));$('close-skins').onclick=()=>toggleSkins(false);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.skin-setting'))toggleSkins(false)});
let activeScreen='home';
function screen(name){toggleSkins(false);activeScreen=name;for(let p of document.querySelectorAll('[data-screen]'))p.classList.toggle('hidden',p.dataset.screen!==name);}
for(let b of document.querySelectorAll('[data-back]'))b.onclick=()=>screen(b.dataset.back);
$('solo').onclick=()=>screen('modes');$('online').onclick=()=>screen('online');$('home-settings').onclick=()=>screen('settings');$('settings-done').onclick=()=>screen('home');
function paintPreview(canvas){let c=canvas.getContext('2d'),pad=6,scale=Math.min((canvas.width-pad*2)/W,(canvas.height-pad*2)/H);c.fillStyle='#12191b';c.fillRect(0,0,canvas.width,canvas.height);c.save();c.translate((canvas.width-W*scale)/2,(canvas.height-H*scale)/2);c.scale(scale,scale);let fp=mapPath();c.fillStyle='#768075';c.fill(fp,'evenodd');c.strokeStyle='#a0a798';c.lineWidth=5;c.stroke(fp);c.clip(fp,'evenodd');for(let r of creeks)line(c,r.p,'#578e94',r.w*2);for(let b of bridges)line(c,[b.a,b.b],'#b2a17c',b.w*1.7);c.restore();}
for(let c of document.querySelectorAll('canvas[data-preview]')){configureMap(c.dataset.preview);paintPreview(c);}
configureMap(settings.map);
// Online menus share the existing mode/count controls.
let net={mode:'hunt',map:'medium',count:4,duration:150,pointGoal:5,difficulty:'easy',bots:true},netAction='create';
function renderNet(){net.count=clamp(net.count,minimumPlayers(net.mode),8);net.map=arenaFor(net.count);$('net-count-value').textContent=net.count;$('net-duration-label').textContent=net.mode==='hunt'?'Win target':'Round duration';$('net-duration-value').textContent=net.mode==='hunt'?net.pointGoal+' tags':formatDuration(net.duration);$('net-arena').textContent=layouts[net.map].name+' · '+cap(net.map);$('net-mode-summary').textContent=MODES[net.mode].summary;$('net-bots').checked=net.bots;$('net-diff').textContent=cap(net.difficulty);$('net-bot-fields').classList.toggle('hidden',netAction==='quick');for(let b of $('net-modes').querySelectorAll('button'))b.classList.toggle('active',b.dataset.value===net.mode);$('net-skin').value=String(settings.color)}
for(let b of $('net-modes').querySelectorAll('button'))b.onclick=()=>{net.mode=b.dataset.value;renderNet()};
bindCycle('net-count',step=>{net.count=cycleValue(Array.from({length:9-minimumPlayers(net.mode)},(_,i)=>i+minimumPlayers(net.mode)),net.count,step);renderNet()});
bindCycle('net-duration',step=>{if(net.mode==='hunt')net.pointGoal=cycleValue(pointOptions,net.pointGoal,step);else net.duration=cycleValue(durationOptions,net.duration,step);renderNet()});
bindCycle('net-difficulty',step=>{net.difficulty=cycleValue(difficultyOptions,net.difficulty,step);renderNet()});
$('net-bots').onchange=()=>{net.bots=$('net-bots').checked;renderNet()};
ROSTER.forEach(c=>{let o=document.createElement('option');o.value=c.index;o.textContent=c.name;$('net-skin').append(o)});
$('net-skin').onchange=()=>{setSkin(Number($('net-skin').value));renderNet()};
renderNet();
function onlineSetup(action){netAction=action;$('online-title').textContent=action==='create'?'Create room':action==='edit'?'Room settings':'Quick play';$('net-next').textContent=action==='create'?'Create room':action==='edit'?'Save settings':'Find match';screen('online-setup');$('net-setup-back').dataset.back=action==='edit'?'room':'online';renderNet();Online.status('','net-status')}
for(let b of $('sound-choice').querySelectorAll('button'))b.onclick=()=>{if(soundOn!==(b.dataset.value==='on'))toggleSound();};
for(let b of $('shake-choice').querySelectorAll('button'))b.onclick=()=>{shakeOn=b.dataset.value==='on';for(let el of $('shake-choice').querySelectorAll('button'))el.classList.toggle('active',el===b)};
const keys=new Set(),press=new Set(),touch=new Set();
window.addEventListener('keydown',e=>{if(state!=='menu'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter','ShiftRight','ShiftLeft','Escape'].includes(e.code))e.preventDefault();if(!keys.has(e.code))press.add(e.code);keys.add(e.code);if(e.code==='Escape'&&!e.repeat){if(state==='play')pauseGame();else if(state==='paused')resumeGame();else if(state==='help')closeHelp();else if(state==='menu'&&activeScreen!=='home'){if(!$('skin-picker').classList.contains('hidden')){toggleSkins(false);return}let back=document.querySelector('[data-screen="'+activeScreen+'"] [data-back]');screen(back?.dataset.back??'home');}}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();press.clear();touch.clear();if(state==='play')pauseGame()});
document.querySelectorAll('[data-key]').forEach(b=>{let k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.add(k);press.add('touch:'+k)});for(let e of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(e,()=>touch.delete(k));});
AudioMix.init();soundOn=AudioMix.enabled;
function audioStart(){if(soundOn)AudioMix.start()}
function fx(type,volume=1,pan=0){if(soundOn)AudioMix.play(type,volume,pan)}
function refreshSound(){ $('soundmenu').textContent='Sound: '+(soundOn?'on':'off');$('mute').textContent=soundOn?'♫':'×';for(let b of $('sound-choice').querySelectorAll('button'))b.classList.toggle('active',(b.dataset.value==='on')===soundOn)}
function toggleSound(){soundOn=!soundOn;AudioMix.toggle(soundOn);refreshSound()}
refreshSound();$('mute').onclick=toggleSound;$('soundmenu').onclick=toggleSound;
window.addEventListener('pointerdown',audioStart,{passive:true});window.addEventListener('keydown',audioStart,{passive:true});
function showToast(t,detail='',ms=1550){$('toast').classList.remove('counting');$('toast-main').textContent=t;$('toast-detail').textContent=detail;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),ms)}
function floatInfo(t){$('floatinfo').textContent=t;$('floatinfo').classList.add('show');clearTimeout(floatTimer);floatTimer=setTimeout(()=>$('floatinfo').classList.remove('show'),1200)}
function feed(t){$('eventfeed').textContent=t;$('eventfeed').classList.add('show');clearTimeout(feedTimer);feedTimer=setTimeout(()=>$('eventfeed').classList.remove('show'),2600)}
function showModal(html){$('dialog').innerHTML=html;$('modal').classList.remove('hidden')}
function hideModal(){$('modal').classList.add('hidden')}
function clearInput(){keys.clear();press.clear();touch.clear()}
function showMenu(){if(Online.inMatch){Online.leave();return}state='menu';hideModal();$('menu').classList.remove('hidden');$('playui').classList.add('hidden');clearInput();screen('setup');$('toast').classList.remove('show','counting');$('water-vignette').classList.remove('active');sceneRef?.demoReset()}
function startGame(){if(!sceneRef)return;if(Online.room){Online.leave(false)}setCount(settings.count);audioStart();fx('click');hideModal();$('menu').classList.add('hidden');$('playui').classList.remove('hidden');clearInput();state='play';let cfg={...settings,map:arenaFor(settings.count)};if(mapSize!==cfg.map){$('loading').classList.remove('hidden');sceneRef.scene.restart({match:cfg})}else sceneRef.reset(cfg)}
$('start').onclick=startGame;$('pause').onclick=pauseGame;
function pauseGame(){if(state!=='play')return;if(Online.inMatch){state='paused';clearInput();showModal('<div class="series">Online match</div><h2>Take a breath.</h2><p>The match continues while this menu is open.</p><button class="launch" id="resume">Resume match</button><button class="smallbtn" id="home">Leave room</button>');$('resume').onclick=resumeGame;$('home').onclick=()=>Online.leave();return;}state='paused';clearInput();showModal('<div class="series">Round paused</div><h2>Take a breath.</h2><p>The cavern is waiting.</p><button class="launch" id="resume">Resume match</button><button class="smallbtn" id="restart">Restart match</button><button class="smallbtn" id="home">Match setup</button>');$('resume').onclick=resumeGame;$('restart').onclick=startGame;$('home').onclick=showMenu}
function resumeGame(){state='play';clearInput();hideModal();audioStart()}
let helpFrom='menu';
function showHelp(){
 helpFrom=state;state='help';clearInput();
 let how=helpFrom==='play'&&sceneRef?'<div class="guide"><div style="grid-column:1/-1"><b>'+MODES[sceneRef.config.mode].name+' · '+sceneRef.roleInfo().title+'</b>'+MODES[sceneRef.config.mode].summary+'<br><br>'+sceneRef.roleInfo().action+'</div></div>':'';
 showModal('<div class="series">Field guide</div><h2>How to play</h2>'+(helpFrom==='play'&&Online.inMatch?'<p>The online match continues while this guide is open.</p>':'')+how+'<div class="guide"><div><b>WASD / arrows · Move</b>Move around the cave. Walk into an eligible target to tag automatically.</div><div><b>Space · Jump</b>Jump over low stones and water. Costs 15 stamina.</div><div><b>Shift · Dive</b>Burst forward in your movement direction. Costs 32 stamina; brief recovery afterward.</div><div><b>Follow the markers</b>The small gold arrow points to your nearest eligible target. Gold dots on the minimap show all targets. Red IT labels identify chasers. Your own label always says YOU.</div><div><b>Classic</b>As a runner, stay near a chaser to earn points. Getting tagged costs 2 points. While IT, tag a runner to pass it; you earn no proximity points as IT.</div><div><b>Hunt</b>Follow your gold target marker. Tag your assigned target to score and reshuffle. Someone else is hunting you; their identity is hidden.</div><div><b>Infection</b>Survive until the timer ends. If infected, join the chasers and turn the remaining survivors.</div><div><b>Crown &amp; Hot potato</b>In Crown, steal the crown by tagging its holder, then keep it. In Hot potato, pass IT before the timer hits zero.</div><div><b>Water &amp; wind</b>Water slows you dramatically; use jump or a bridge. Move with wind currents to speed up.</div><div><b>Near misses &amp; immunity</b>Dodging a tag at close range briefly boosts speed and restores stamina. After a successful tag, the tagger is briefly immune.</div></div><button class="launch" id="closehelp">'+(helpFrom==='play'?'Resume match':'Back')+'</button>');$('closehelp').onclick=closeHelp;
}
function closeHelp(){state=helpFrom;clearInput();hideModal()}
$('help').onclick=showHelp;$('gamehelp').onclick=()=>{if(state==='play')showHelp()};
function finish(scene){state='ended';let p=scene.players,mode=scene.config.mode,rows=p.slice(),title='',caption='',scoreLabel='Points',score=q=>q.points.toFixed(1);
 if(mode==='classic'){rows.sort((a,b)=>b.points-a.points||a.chase-b.chase);title=rows[0].id===0?'You win.':rows[0].name+' wins.';caption='Only time spent near a chaser earns points.'}
 if(mode==='hunt'){rows.sort((a,b)=>b.points-a.points);title=rows[0].id===0?'You win the hunt.':rows[0].name+' wins the hunt.';caption='First to '+scene.config.pointGoal+' assigned tags wins.';score=q=>String(q.points)}
 if(mode==='crown'){rows.sort((a,b)=>b.crown-a.crown);title=rows[0].id===0?'The crown is yours.':rows[0].name+' wins.';caption='Most time holding the crown wins.';scoreLabel='Crown';score=q=>q.crown.toFixed(1)+'s'}
 if(mode==='infection'){rows.sort((a,b)=>b.survival-a.survival);title=!p[0].infected?'You survived.':p.every(x=>x.infected)?'The cavern is infected.':'You were infected.';caption=p.filter(x=>!x.infected).length+' survivors · '+p.filter(x=>x.infected).length+' infected';scoreLabel='Survived';score=q=>q.survival.toFixed(1)+'s'}
 if(mode==='hot'){rows.sort((a,b)=>(a.id===scene.it?1:0)-(b.id===scene.it?1:0)||a.chase-b.chase);title=scene.it===0?'Caught at the buzzer.':'You escaped the buzzer.';caption=p[scene.it].name+' was it when the timer expired.';scoreLabel='Chase time';score=q=>q.chase.toFixed(1)+'s'}
 let html=rows.map((q,i)=>'<tr class="'+(i===0?'winner':'')+'"><td style="color:'+q.c.hex+'">'+q.name+'</td><td>'+score(q)+'</td><td>'+q.tags+'</td><td>'+q.near+'</td><td>'+q.dives+'</td></tr>').join('');
 showModal('<div class="series">Match complete</div><h2>'+title+'</h2><p>'+caption+'</p><table class="stats"><thead><tr><th>Player</th><th>'+scoreLabel+'</th><th>Tags</th><th>Dodges</th><th>Dives</th></tr></thead><tbody>'+html+'</tbody></table><button class="launch" id="again">Rematch</button><button class="smallbtn" id="endhome">Match setup</button>');if(Online.inMatch){$('again').textContent=Online.isHost()?'Rematch':'Waiting for host';$('again').disabled=!Online.isHost();$('again').onclick=()=>Online.rematch();$('endhome').textContent='Leave room';$('endhome').onclick=()=>Online.leave()}else{$('again').onclick=startGame;$('endhome').onclick=showMenu}fx('near');
}
let mapBase=null;
function setupMinimap(){
 const canvas=$('minimap');mapBase=document.createElement('canvas');mapBase.width=canvas.width;mapBase.height=canvas.height;let c=mapBase.getContext('2d');c.fillStyle='#151e21';c.fillRect(0,0,mapBase.width,mapBase.height);c.save();let scale=Math.min(mapBase.width/W,mapBase.height/H);c.translate((mapBase.width-W*scale)/2,(mapBase.height-H*scale)/2);c.scale(scale,scale);let fp=mapPath();c.fillStyle='#56645e';c.fill(fp,'evenodd');c.strokeStyle='#85948b';c.lineWidth=9;c.stroke(fp);c.clip(fp,'evenodd');for(let river of creeks)line(c,river.p,'#718d9b',river.w*1.4);for(let b of bridges)line(c,[b.a,b.b],'#a0a598',b.w*1.2);c.restore();
}
const ROLE_COLORS={it:0xff7774,runner:0x70e6d0,hunt:0xffd477,crown:0xffd477,target:0xffd477};
function drawMinimap(scene){
 const canvas=$('minimap'),c=canvas.getContext('2d');if(!mapBase)return;c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(mapBase,0,0);let you=scene.players[0],targets=scene.onlineActive?scene.players.filter(p=>p.netMarker==='target'):scene.targetsFor(you),mode=scene.config.mode,allies=scene.onlineActive?scene.players.filter(p=>p.netMarker==='ally'):mode==='infection'&&you.infected?scene.players.filter(p=>p!==you&&p.infected):[];
 let scale=Math.min(canvas.width/W,canvas.height/H),point=p=>({x:p.x*scale+(canvas.width-W*scale)/2,y:p.y*scale+(canvas.height-H*scale)/2});
 // Only the assigned prey is shown in Hunt; never reveal the player hunting you.
 if((mode==='classic'||mode==='crown')&&scene.isHunter(you)){for(let p of scene.players.filter(p=>scene.onlineActive?p.netMarker==='teammate':p!==you&&scene.isHunter(p))){let q=point(p);c.fillStyle='#acb4ad';c.beginPath();c.arc(q.x,q.y,1.8,0,Math.PI*2);c.fill()}}
 for(let p of allies){let q=point(p);c.fillStyle=p.c.hex;c.beginPath();c.arc(q.x,q.y,1.5,0,Math.PI*2);c.fill()}
 for(let p of targets){let q=point(p);c.strokeStyle='#182322';c.lineWidth=4;c.beginPath();c.arc(q.x,q.y,4.0,0,Math.PI*2);c.stroke();c.strokeStyle='#ffd477';c.lineWidth=2;c.beginPath();c.arc(q.x,q.y,4.0,0,Math.PI*2);c.stroke()}
 let q=point(you);c.fillStyle='#182322';c.beginPath();c.arc(q.x,q.y,6.7,0,Math.PI*2);c.fill();c.fillStyle='#70e6d0';c.beginPath();c.arc(q.x,q.y,4.8,0,Math.PI*2);c.fill();c.strokeStyle='#f0eee2';c.lineWidth=1.5;c.stroke();
 $('map-state').textContent=mode==='hunt'?'Your target':targets.length?'Gold = chase':'Your location';$('targetlegend').classList.toggle('hidden',!targets.length);$('allylegend').classList.toggle('hidden',!allies.length);
}
class Cave extends Phaser.Scene{
 constructor(){super('cave')}
 create(data={}){
  sceneRef=this;this.onlineActive=false;let requested=data.online?.config??data.match;if(requested&&mapSize!==requested.map)configureMap(requested.map);for(let k of this.textures.getTextureKeys())if(k==='terrain'||k==='soft'||/^prop\d+$/.test(k))this.textures.remove(k);buildMap(this);makeTextures(this);makeCharacterTextures(this);setupGrid();setupMinimap();this.add.image(0,0,'terrain').setOrigin(0);makeProps(this);
  this.flow=this.add.graphics().setDepth(1);this.ambient=this.add.graphics().setDepth(2);this.shadows=this.add.graphics().setDepth(8);this.markers=this.add.graphics().setDepth(4900);this.effects=this.add.graphics().setDepth(4800);
  this.cam=this.cameras.main;this.cam.setBounds(0,0,W,H);this.anchor=this.add.zone(0,0,1,1);this.clock=0;this.matchClock=0;this.fx=[];this.pairs=new Map();this.players=[];this.hitstop=0;this.hudAt=0;this.huntReset=0;this.huntRound=1;this.lastAnchor=-1;this.chasers=new Set();
  let r=random(221);this.dots=Array.from({length:240},()=>({x:r()*W,y:r()*H,s:r()*1.1+.4,p:r()*6.28,v:r()*7+2})).filter(d=>inside(d.x,d.y));
  this.waves=[];for(let c of creeks)for(let n=0;n<23;n++)this.waves.push({c,t:r(),k:r(),phase:r()*6.28});
  this.wisps=[];for(let t of tunnels)if(t.wind)for(let n=0;n<10;n++)this.wisps.push({path:t.p,t:r(),k:r(),wind:t.wind,w:t.w});
  if(data.online)Online.attachScene(this,data.online);else if(Online.startWaiting){let pending=Online.startWaiting;Online.startWaiting=null;this.scene.restart({online:pending});return;}else if(data.match)this.reset(data.match);else this.demoReset();$('loading').classList.add('hidden');
 }
 clearPlayers(){for(let p of this.players){p.g?.destroy();p.sprite?.destroy();p.label?.destroy()}this.players=[]}
 createPlayer(id,x,y,palette){let q=drySpawn(x,y),p=player(id,q.x,q.y,palette);p.g=this.add.graphics();p.sprite=this.add.sprite(q.x,q.y,'runner-'+palette.index,'right-idle').setOrigin(.5,SKIN_ORIGIN).setScale(.46);p.label=this.add.text(q.x,q.y,'',{fontFamily:'Arial',fontSize:'9px',fontStyle:'bold',color:'#e5e4d8',backgroundColor:'#111b20b0',padding:{left:3,right:3,top:1,bottom:1}}).setOrigin(.5,1).setDepth(5000);return p}
 demoReset(){this.onlineActive=false;this.clearPlayers();this.fx=[];this.pairs.clear();this.config={...settings};this.it=1;this.chasers=new Set([1]);this.crown=0;this.countdown=0;let r=rooms[creeks[0]?.room??0]??rooms[0];this.demoRoom=r;this.players=[this.createPlayer(0,r.x-70,r.y+40,PALETTES[settings.color]),this.createPlayer(1,r.x+70,r.y-35,PALETTES[(settings.color+1)%8])];this.anchor.setPosition(r.x-100,r.y);this.cam.stopFollow();this.cam.setZoom(1.38);this.cam.centerOn(r.x-100,r.y);this.cam.startFollow(this.anchor,true,.06,.06);}
 beginCountdown(){clearTimeout(toastTimer);this.countdown=3;this.countShown=3;$('toast').classList.add('counting','show');$('toast-main').textContent='3';let r=this.roleInfo();$('toast-detail').textContent=r.title+' — '+r.action;fx('count');clearInput();}
 reset(cfg){
  this.onlineActive=false;cfg={...cfg,count:clamp(cfg.count,minimumPlayers(cfg.mode),8)};this.config=cfg;this.remaining=cfg.mode==='hunt'?Infinity:cfg.duration;this.huntWinner=null;this.matchClock=0;this.huntRound=1;this.huntReset=0;this.lastAnchor=-1;this.riskClock=0;
  let cpu=1+Math.floor(Math.random()*(cfg.count-1)),initial=cfg.starting==='chaser'?0:cfg.starting==='runner'?cpu:Math.floor(Math.random()*cfg.count);
  this.it=initial;this.chasers=new Set([initial]);if(cfg.mode==='classic'&&cfg.count>=5){let available=Array.from({length:cfg.count},(_,i)=>i).filter(i=>i!==initial&&(cfg.starting!=='runner'||i!==0));this.chasers.add(pick(Math.random,available));}
  this.crown=cfg.starting==='chaser'?cpu:cfg.starting==='runner'?0:Math.floor(Math.random()*cfg.count);this.hitstop=0;this.hudAt=0;this.fx=[];this.pairs.clear();this.clearPlayers();
  let {positions,anchor}=spawnGroup(cfg.count);this.lastAnchor=anchor;let colorIds=[cfg.color,...shuffle(PALETTES.map((_,i)=>i).filter(i=>i!==cfg.color))];
  for(let i=0;i<cfg.count;i++){let q=positions[i],p=this.createPlayer(i,q.x,q.y,PALETTES[colorIds[i]]);p.immune=.6;p.tagLock=.6;p.dirx=i===0?1:-1;if(cfg.mode==='infection'&&i===initial)p.infected=true;this.players.push(p)}
  if(cfg.mode==='hunt')this.assignTargets();
  let p=this.players[0];this.anchor.setPosition(p.x,p.y);this.cam.stopFollow();this.cam.setZoom(ZOOM);this.cam.centerOn(p.x,p.y);this.cam.startFollow(this.anchor,true,.15,.15);this.cam.resetFX();
  $('hudmode').textContent=MODES[cfg.mode].name.toUpperCase();$('objective').textContent=MODES[cfg.mode].goal;$('scoretitle').textContent=MODES[cfg.mode].score;this.hud();this.beginCountdown();
 }
 resetHuntRound(){
  let {positions,anchor}=spawnGroup(this.players.length,this.lastAnchor);this.lastAnchor=anchor;this.huntRound++;this.assignTargets();this.fx=[];this.pairs.clear();
  for(let p of this.players){let q=positions[p.id];Object.assign(p,{x:q.x,y:q.y,groundX:q.x,groundY:q.y,vx:0,vy:0,z:0,vz:0,stamina:100,dive:0,stun:0,cd:0,boost:0,immune:.75,tagLock:.75,aiWait:0,aiPath:[],goal:null,seenThreat:null,seenAt:-999,huntId:null,nearCd:0,goalAge:0,roomLast:-1});this.emit(p.x,p.y,'land',7,.7,p.c.light)}
  let p=this.players[0];this.anchor.setPosition(p.x,p.y);this.cam.stopFollow();this.cam.centerOn(p.x,p.y);this.cam.startFollow(this.anchor,true,.15,.15);this.huntReset=0;feed('New target: '+this.players[p.targetId].name);this.hud();this.beginCountdown();
 }
 emit(x,y,kind,count=8,mul=1,col=null){if(this.replaying)return;
  let colors={water:0xa4b9c0,tag:0xe4cfac,dive:0xd0d4bf,land:0xc5c6b6,dust:0xb2b6a6,near:0xc4d4c4,boost:0xe0d0b2};let color=col??colors[kind]??0xffffff;
  for(let i=0;i<count;i++){if(this.fx.length>2200)break;let a=Math.random()*6.28,s=(kind==='tag'?55+Math.random()*185:kind==='near'?40+Math.random()*135:20+Math.random()*95)*mul;let t=(kind==='tag'?.45:.22)+Math.random()*(kind==='tag'?.65:.40);
   this.fx.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,z:Math.random()*8,vz:20+Math.random()*65,t,max:t,col:color,size:(kind==='tag'?1.3+Math.random()*3.1:.7+Math.random()*1.8),spark:kind==='tag'&&Math.random()<.55})}
  if(['tag','water','land','near','boost'].includes(kind)){let n=kind==='tag'?3:kind==='near'?2:1;for(let i=0;i<n;i++)this.fx.push({x,y,t:.45+i*.11,max:.45+i*.11,ring:true,col:color,size:kind==='tag'?6+i*8:3,growth:kind==='tag'?58:kind==='near'?35:20})}
 }
 trail(p){if(this.replaying)return;for(let i=0;i<4;i++){let x=p.x-p.dirx*(6+i*4)+(Math.random()-.5)*9,y=p.y-p.diry*(6+i*4)+(Math.random()-.5)*9;this.fx.push({x,y,vx:-p.dirx*40,vy:-p.diry*40,z:p.z+3,vz:4,t:.19+Math.random()*.16,max:.35,col:p.c.light,size:1.4+Math.random()*2.3})}}
 human(){let a=(keys.has('KeyD')||keys.has('ArrowRight')||touch.has('right')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')||touch.has('left')?1:0),b=(keys.has('KeyS')||keys.has('ArrowDown')||touch.has('down')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')||touch.has('up')?1:0);return{x:a,y:b,jump:press.has('Space')||press.has('touch:jump'),dive:press.has('ShiftLeft')||press.has('ShiftRight')||press.has('touch:dive')}}
 motionEvent(p,kind){if(this.replaying)return;if(p.id===0){fx(kind);if(kind==='dive'&&shakeOn)this.cam.shake(90,.0011)}else AudioMix.nearby(kind,p,this.players[0])}
 tagEvent(hunter,target){
  let mode=this.config.mode;
  if(mode==='hunt'){
   let won=this.huntWinner!==null;
   showToast(won?(hunter.id===0?'YOU WIN!':hunter.name+' wins!'):(hunter.id===0?'TARGET TAGGED!':target.id===0?'YOU WERE TAGGED':hunter.name+' scored'),won?'First to '+this.config.pointGoal+' tags':hunter.id===0?'+1 point · New target incoming':'New targets incoming',1200);
   feed(won?'First to '+this.config.pointGoal+' tags':'Reshuffling the hunt…');
  }else feed(hunter.name+' tagged '+target.name);
  if(hunter.id===0||target.id===0){
   if(shakeOn)this.cam.shake(140,.004);fx('tag');
   if(mode==='crown')showToast(hunter.id===0?'CROWN CLAIMED':'CROWN STOLEN',hunter.id===0?'Run from the hunters!':'Tag the new crown holder to reclaim it.');
   else if(mode==='infection')showToast(hunter.id===0?'SURVIVOR INFECTED':'YOU’RE INFECTED',hunter.id===0?'Keep hunting survivors.':'Join the chase. Tag every survivor.');
   else if(mode!=='hunt')showToast(hunter.id===0?'TAGGED! RUN!':'YOU’RE IT!',hunter.id===0?(mode==='classic'?'Earn points near IT. Don’t get caught.':'Stay away from the new chaser.'):'Touch a runner to pass IT.');
  }else AudioMix.nearby('tag',hunter,this.players[0]);
  this.hud();
 }
 nearEvent(p){if(p.id===0){floatInfo('Near miss · Speed boost');fx('near')}}
 roleInfo(){
  let p=this.players[0],mode=this.config.mode,hunt=this.isHunter(p),target=this.players[p.targetId],points=p.points.toFixed(1);
  if(mode==='hunt')return {kind:'hunt',title:'HUNT',action:'Tag '+(target?.name??'your target'),detail:'Hunt '+this.huntRound+' · Someone is hunting you',objective:'Follow the gold arrow. Dodge other players.'};
  if(mode==='classic')return hunt?{kind:'it',title:'YOU’RE IT!',action:'Touch a runner to pass IT',detail:points+' points · No points while IT',objective:'Follow gold targets to tag a runner.'}:{kind:'runner',title:'RUNNER',action:'Stay near IT and dodge',detail:points+' points'+(p.risk>0?' · +'+p.risk.toFixed(1)+' / sec':' · No points while far away'),objective:p.risk>0?'Scoring! Keep dodging.':'Get close to a chaser to score.'};
  if(mode==='infection'){let left=this.players.filter(q=>!q.infected).length;return hunt?{kind:'it',title:'INFECTED',action:'Tag the remaining survivors',detail:left+' survivor'+(left===1?'':'s')+' left',objective:'Follow the gold targets to infect.'}:{kind:'runner',title:'SURVIVOR',action:'Stay away from the infected',detail:left+' survivor'+(left===1?'':'s')+' left',objective:'Survive until the timer ends.'};}
  if(mode==='crown')return hunt?{kind:'it',title:'CROWN HUNTER',action:'Tag '+this.players[this.crown].name+' to steal the crown',detail:p.crown.toFixed(1)+'s with crown',objective:'Follow the gold crown marker.'}:{kind:'crown',title:'CROWN HOLDER',action:'Run! Keep the crown',detail:p.crown.toFixed(1)+'s with crown',objective:'Hold the crown to earn time.'};
  return hunt?{kind:'it',title:'YOU’RE IT!',action:'Touch a runner to pass IT',detail:'You lose if you are IT at zero',objective:'Pass IT before the buzzer.'}:{kind:'runner',title:'RUNNER',action:'Stay away from IT',detail:'Don’t be IT when time runs out',objective:'Keep escaping until the buzzer.'};
 }
 hud(){
  let p=this.players[0],mode=this.config.mode,r=this.roleInfo(),targets=this.onlineActive?this.players.filter(q=>q.netMarker==='target'):this.targetsFor(p),nearest=targets.slice().sort((a,b)=>dist(p.x,p.y,a.x,a.y)-dist(p.x,p.y,b.x,b.y))[0];
  let visibleThreat=mode!=='hunt'&&this.huntersFor(p).some(q=>(!this.onlineActive||q.netVisible)&&this.visible(p,q)&&dist(p.x,p.y,q.x,q.y)<135&&direct(p.x,p.y,q.x,q.y,20));
  $('playui').dataset.role=r.kind;$('playui').dataset.danger=String(visibleThreat);
  if($('role').textContent!==r.title)$('role').textContent=r.title;
  $('role-action').textContent=r.action;$('role-detail').textContent=r.detail;$('objective').textContent=r.objective;
  $('stamina').style.width=p.stamina+'%';$('stamnum').textContent=Math.floor(p.stamina);$('stamtrack').classList.toggle('low',p.stamina<32);
  let diveReady=p.cd<=0&&p.stun<=0&&p.dive<=0&&p.stamina>=32;
  $('divebar').style.width=(100*(1-clamp(p.cd/1.5,0,1)))+'%';$('divetrack').classList.toggle('low',!diveReady&&p.stamina<32);
  $('divenum').textContent=p.dive>0?'Diving':p.stun>0?'Recover':p.cd>.05?p.cd.toFixed(1)+'s':p.stamina<32?'Low stam':diveReady?'Ready':'Wait';
  let jumpReady=p.z<=0&&p.stun<=0&&p.dive<=0&&p.stamina>=15;$('jumpstate').dataset.ready=String(jumpReady);$('jumpstate').textContent=jumpReady?'Ready':p.stamina<15?'Low stamina':p.stun>0?'Recover':'Airborne';
  let wet=water(p.x,p.y)&&p.z===0,near=nearest&&dist(p.x,p.y,nearest.x,nearest.y)<95;
  $('buff').classList.toggle('wet',wet);$('water-vignette').classList.toggle('active',wet);$('buff').dataset.alert=String(!wet&&visibleThreat);
  $('buff').textContent=wet?'In water — jump or find a bridge':p.stun>0?'Recovering from dive':p.immune>0?'Tag shield · '+p.immune.toFixed(1)+'s':p.tagLock>0?'Tag unlocks in '+p.tagLock.toFixed(1)+'s':visibleThreat?'Chaser close — dodge!':near&&nearest.immune>0?'Target shielded — wait':near?'Target close — touch to tag':p.boost>0?'Speed boost · '+p.boost.toFixed(1)+'s':windAt(p.x,p.y)?'Wind current':p.risk>0?'Scoring proximity points':'';
  if(mode==='hunt'){$('time').textContent=p.points+'/'+this.config.pointGoal;$('time-label').textContent='YOUR TAGS';}else{let n=Math.max(0,Math.ceil(this.remaining));$('time').textContent=formatDuration(n);$('time-label').textContent='TIME LEFT'}
  $('timer').classList.toggle('urgent',mode!=='hunt'&&this.remaining<=15);
  let sorted=this.players.slice();if(mode==='classic'||mode==='hunt')sorted.sort((a,b)=>b.points-a.points);if(mode==='crown')sorted.sort((a,b)=>b.crown-a.crown);if(mode==='infection')sorted.sort((a,b)=>(a.infected?1:0)-(b.infected?1:0)||b.survival-a.survival);
  $('scores').innerHTML=sorted.map(q=>{
   let badge=mode==='hunt'&&q.id===p.targetId?'<span class="score-role target">TARGET</span>':mode==='crown'&&q.id===this.crown?'<span class="score-role crown">CROWN</span>':mode!=='crown'&&mode!=='hunt'&&this.isHunter(q)?'<span class="score-role">'+(mode==='infection'?'INFECTED':'IT')+'</span>':'';
   let stat=mode==='infection'?(q.infected?'':'Alive'):mode==='hot'?(this.isHunter(q)?'':'Safe'):mode==='crown'?q.crown.toFixed(1)+'s':mode==='hunt'?q.points+'/'+this.config.pointGoal:q.points.toFixed(1);
   return '<div class="leader-row '+(q.id===0?'you':'')+'"><i class="dot" style="background:'+q.c.hex+'"></i><span class="name">'+(q.id===0?'You':q.name)+'</span>'+badge+'<span class="stat">'+stat+'</span></div>';
  }).join('');
  drawMinimap(this);
 }
 drawPlayer(p){if(this.onlineActive&&!p.netVisible){p.g.clear();p.sprite.setVisible(false);p.label.setVisible(false);return}p.sprite.setVisible(true);let g=p.g,s=this.shadows,c=p.c,x=p.x+(p.renderDx||0),y=p.y+(p.renderDy||0),z=p.z,py=y-z,vel=Math.hypot(p.vx,p.vy);g.clear();g.setDepth(102+y+(z>13?25:0));s.fillStyle(0x182122,.36-Math.min(z/240,.19));s.fillEllipse(x+2,y+2,27+z*.1,10+z*.045);
  let dir=Math.abs(p.dirx)>=Math.abs(p.diry)*.72?(p.dirx<0?'left':'right'):(p.diry<0?'up':'down'),pose=p.dive>0?'dive':p.stun>0?'recover':z>0?'jump':vel>21?'run'+Math.floor(p.walk/Math.PI*2%4):'idle';
  p.sprite.setFrame(dir+'-'+pose).setPosition(x,py).setDepth(100+y+(z>13?25:0));
  if(p.stun>0){for(let i=0;i<3;i++){let a=this.clock*7+i*2.094;g.fillStyle(0xe8d3a8,.9);g.fillCircle(x+Math.cos(a)*15,py-18+Math.sin(a)*3,1.4)}}
  if(z===0&&water(x,y)){g.fillStyle(0x548e95,.59);g.fillEllipse(x,py+1.5,28,9);g.lineStyle(1.2,0xb8e3df,.8);g.strokeEllipse(x,py+2,25+Math.sin(this.clock*7)*3,8);g.lineStyle(.7,0xd6e6d9,.44);g.strokeEllipse(x,py+2,34+Math.sin(this.clock*5)*3,12);}
  if(p.immune>0){g.fillStyle(0xe8dcc0,.6+.25*Math.sin(this.clock*20));g.fillCircle(x+12,py-25,1.9);g.fillCircle(x-11,py-8,1.4)}
  if(p.boost>0){g.fillStyle(0xe5d3ae,.85);g.fillCircle(x-p.dirx*10,py-10,1.9)}
  let mode=this.config.mode,you=this.players[0],text=p.id===0?'YOU':p.name,color='#e8efe8',tag='',playing=state!=='menu'&&!(state==='help'&&helpFrom==='menu');
  if(p.id===0&&playing){let r=this.roleInfo();color='#'+ROLE_COLORS[r.kind].toString(16).padStart(6,'0');tag=mode==='hunt'?'HUNT':mode==='crown'?(r.kind==='crown'?'CROWN':'HUNTER'):r.kind==='it'?(mode==='infection'?'INFECTED':'IT'):'RUN';}
  else if(mode==='crown'&&p.id===this.crown){color='#ffd477';tag='CROWN'}
  else if(mode==='crown'&&you.id===this.crown){color='#ff9790';tag='HUNTER'}
  else if(mode!=='hunt'&&mode!=='crown'&&this.isHunter(p)){color='#ff9790';tag=mode==='infection'?'INFECTED':'IT'}
  else if(this.onlineActive?p.netMarker==='target':this.canTag(you,p)){color='#ffd477';tag='TARGET'}
  if(playing){p.label.setText(tag?text+' · '+tag:text).setPosition(x,py-43);if(p.labelColor!==color){p.label.setColor(color);p.labelColor=color}}
  p.label.setVisible(playing);
 }
 drawIndicators(){
  this.markers.clear();if(state==='menu'||state==='help')return;let p=this.players[0];if(!p)return;
  let targets=this.onlineActive?this.players.filter(q=>q.netMarker==='target'):this.targetsFor(p);
  // A single small arrow is enough to guide pursuit; the minimap shows the other targets.
  let q=targets.slice().sort((a,b)=>dist(p.x,p.y,a.x,a.y)-dist(p.x,p.y,b.x,b.y))[0];
  if(!q||dist(p.x,p.y,q.x,q.y)<48)return;
  let a=Math.atan2(q.y-p.y,q.x-p.x),dx=Math.cos(a),dy=Math.sin(a),x=p.x+(p.renderDx||0),y=p.y+(p.renderDy||0),r=28,ox=x+dx*r,oy=y+dy*r,px=-dy,py=dx;
  let pts=[{x:ox+dx*7,y:oy+dy*7},{x:ox-dx*5+px*4.3,y:oy-dy*5+py*4.3},{x:ox-dx*2,y:oy-dy*2},{x:ox-dx*5-px*4.3,y:oy-dy*5-py*4.3}];
  this.markers.lineStyle(1.8,0x172124,.95);this.markers.strokePoints(pts,true);this.markers.fillStyle(ROLE_COLORS.target,.95);this.markers.fillPoints(pts,true);
 }
 isInCamera(x,y,pad=120){let v=this.cam.worldView;return x>=v.x-pad&&x<=v.right+pad&&y>=v.y-pad&&y<=v.bottom+pad}
 drawWorld(dt){
  this.flow.clear();for(let q of this.waves){let c=q.c;q.t=(q.t+dt*(.021+q.k*.023))%1;let f=q.t*(c.p.length-1),i=Math.min(c.p.length-2,Math.floor(f)),a=c.p[i],b=c.p[i+1],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,x=lerp(a[0],b[0],f-i)+dy/d*(q.k-.5)*c.w*1.5,y=lerp(a[1],b[1],f-i)-dx/d*(q.k-.5)*c.w*1.5;if(!this.isInCamera(x,y)||!inside(x,y)||!water(x,y))continue;this.flow.lineStyle(1.4,0xc2dcda,.26+.11*Math.sin(this.clock*2+q.phase));this.flow.lineBetween(x,y,x+dx/d*(8+q.k*14),y+dy/d*(8+q.k*14))}
  for(let q of this.wisps){q.t=(q.t+dt*.10*q.wind+1)%1;let f=q.t*(q.path.length-1),i=Math.min(q.path.length-2,Math.floor(f)),a=q.path[i],b=q.path[i+1],x=lerp(a[0],b[0],f-i),y=lerp(a[1],b[1],f-i),dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;x-=dy/d*(q.k-.5)*q.w;y+=dx/d*(q.k-.5)*q.w;if(!this.isInCamera(x,y)||!inside(x,y)||!windAt(x,y))continue;this.flow.lineStyle(.9,0xbecabd,.22);this.flow.lineBetween(x,y,x+dx/d*13*q.wind,y+dy/d*13*q.wind)}
  this.ambient.clear();for(let d of this.dots){d.x+=dt*(Math.sin(d.p+this.clock*.31)*4+d.v*.18);d.y-=dt*d.v*.24;if(d.x>W)d.x=0;if(d.y<0)d.y=H;if(!this.isInCamera(d.x,d.y)||!inside(d.x,d.y))continue;this.ambient.fillStyle(0xd2d0ba,.09+.19*(.5+.5*Math.sin(this.clock*1.3+d.p)));this.ambient.fillCircle(d.x,d.y,d.s)}
  this.effects.clear();for(let i=this.fx.length-1;i>=0;i--){let p=this.fx[i];p.t-=dt;if(p.t<=0){this.fx.splice(i,1);continue}let alpha=clamp(p.t/p.max,0,1);if(p.ring){if(this.isInCamera(p.x,p.y)){let q=p.size+(1-alpha)*p.growth;this.effects.lineStyle(alpha*2.2+.4,p.col,alpha*.75);this.effects.strokeEllipse(p.x,p.y,q*2,q*.8)}}else{p.x+=p.vx*dt;p.y+=p.vy*dt;p.z=Math.max(0,p.z+p.vz*dt);p.vz-=240*dt;p.vx*=Math.pow(.38,dt);p.vy*=Math.pow(.38,dt);if(!this.isInCamera(p.x,p.y))continue;this.effects.fillStyle(p.col,alpha*.9);if(p.spark){let x=p.x,y=p.y-p.z;this.effects.fillPoints([{x:x-1,y:y-3*alpha},{x:x+1.6,y},{x:x,y:y+3.2*alpha},{x:x-1.6,y}],true)}else this.effects.fillCircle(p.x,p.y-p.z,p.size*alpha+.45)}}
  this.shadows.clear();for(let p of this.players)this.drawPlayer(p);
  // Props in the foreground fade rather than hide the local player.
  let you=this.players[0];if(you)for(let {sprite,o,kind} of this.props){let wide=o.rx,high=o.ry+10;let overlap=you.y<o.y+o.ry*.55&&Math.abs(you.x-o.x)<wide+11&&you.y-you.z>o.y-high-5&&you.y-you.z-33<o.y+12;sprite.alpha=lerp(sprite.alpha,overlap?.29:1,1-Math.exp(-14*dt));}
  this.drawIndicators();
 }
 update(time,delta){let dt=Math.min(delta/1000,.09);this.clock+=dt;
  if(this.onlineActive&&Online.inMatch){Online.frame(this,dt);press.clear();return}
  if(state==='play'){
   if(this.countdown>0){this.countdown=Math.max(0,this.countdown-dt);let n=Math.ceil(this.countdown);if(n!==this.countShown){this.countShown=n;if(n>0){$('toast-main').textContent=String(n);fx('count')}else{$('toast').classList.remove('counting');showToast('GO!',this.roleInfo().action,1100);fx('go')}}this.drawWorld(dt);press.clear();return;}
   if(this.huntReset>0){this.huntReset-=dt;this.drawWorld(dt);if(this.huntReset<=0){if(this.huntWinner!==null&&this.huntWinner!==undefined){this.hud();finish(this)}else this.resetHuntRound();}press.clear();return}
   if(this.hitstop>0){this.hitstop-=dt;this.drawWorld(dt*.1);press.clear();return}
   if(this.config.mode!=='hunt')this.remaining=Math.max(0,this.remaining-dt);this.matchClock+=dt;
   for(let p of this.players){if(this.isHunter(p)&&this.config.mode!=='hunt')p.chase+=dt;if(this.config.mode==='infection'&&!p.infected)p.survival+=dt;if(this.config.mode==='crown'&&p.id===this.crown)p.crown+=dt;let input=p.id===0?this.human():this.brain(p,dt);this.move(p,input,dt)}
   this.processTags();this.scoreProximity(dt);let p=this.players[0];this.anchor.setPosition(p.x,p.y);this.hudAt-=dt;if(this.hudAt<=0){this.hudAt=.11;this.hud()}if(this.config.mode!=='hunt'&&this.remaining<=0){this.hud();finish(this)}
  }else if(state==='menu'||(state==='help'&&helpFrom==='menu')){let r=this.demoRoom??rooms[0];this.anchor.setPosition(r.x-120+Math.sin(this.clock*.15)*65,r.y+Math.cos(this.clock*.12)*52);for(let p of this.players){let a=this.clock*.4+p.id*2,dx=Math.cos(a),dy=Math.sin(a);if(!solid(p.x+dx*20,p.y+dy*20,0)){p.x+=dx*dt*14;p.y+=dy*dt*14;p.dirx=dx;p.diry=dy;p.walk+=dt*1.5}}}
  if(state!=='paused'&&state!=='ended'&&!(state==='help'&&helpFrom==='play'))this.drawWorld(dt);press.clear();
 }
}
for(let name of Object.getOwnPropertyNames(MatchRules.prototype)){if(name!=='constructor')Object.defineProperty(Cave.prototype,name,Object.getOwnPropertyDescriptor(MatchRules.prototype,name));}
Online.init();
new Phaser.Game({type:Phaser.AUTO,parent:'game',width:VW,height:VH,backgroundColor:'#0a171b',render:{antialias:true,pixelArt:false},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:Cave,fps:{target:60}});
