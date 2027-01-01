'use strict';
// Rnnr online client. The Node server owns all match decisions.
// Only the local runner is predicted; remote runners are interpolated from snapshots.
const Online={
 socket:null,room:null,memberId:null,token:null,endpoint:'',inMatch:false,matchId:null,scene:null,
 snapshot:null,pending:[],seq:0,round:0,lastEvent:0,acc:0,jump:false,dive:false,lastReceived:0,connecting:null,leaving:false,
 read(k,session=false){try{return (session?sessionStorage:localStorage).getItem(k)}catch{return null}},
 write(k,v,session=false){try{let store=session?sessionStorage:localStorage;if(v===null)store.removeItem(k);else store.setItem(k,v)}catch{}},
 status(t,id='online-status'){$(id).textContent=t;$(id).classList.toggle('hidden',!t)},
 connection(t,connected=false){for(let id of ['net-connection','room-connection','queue-connection']){$(id).textContent=t;$(id).classList.toggle('connected',connected)}},
 isHost(){return this.room?.hostId===this.memberId},
 init(){
  this.staticHost=location.hostname.endsWith('.chatgpt.site');
  this.endpoint=this.read('rnnr-server')||(!this.staticHost?location.origin:'');
  // A copied room link opens the correct room and the correct server.
  const params=new URLSearchParams(location.search);let code=params.get('room');
  try{if(params.get('server'))this.endpoint=this.validateUrl(params.get('server'))}catch{}
  $('server-url').value=this.endpoint;$('server-setup').classList.toggle('hidden',!this.staticHost);
  this.token=this.read('rnnr-session:'+this.endpoint,true);
  $('online').onclick=()=>{screen('online');this.ensure().catch(()=>{})};
  $('server-connect').onclick=async()=>{try{let url=this.validateUrl($('server-url').value);if(this.room)throw Error('Leave the room before changing servers.');if(url!==this.endpoint){this.socket?.disconnect();this.socket=null;this.endpoint=url;this.write('rnnr-server',url);this.token=this.read('rnnr-session:'+url,true)}await this.ensure()}catch(e){this.status(e.message)}};
  $('create').onclick=()=>onlineSetup('create');$('quick').onclick=()=>onlineSetup('quick');
  $('join').onclick=()=>{this.status('','join-status');$('join-code').value='';screen('join')};
  $('join-code').oninput=()=>{$('join-code').value=$('join-code').value.toUpperCase().replace(/[^A-Z0-9]/g,'');this.status('','join-status')};
  $('join-form').onsubmit=e=>{e.preventDefault();this.joinCode($('join-code').value)};
  $('net-next').onclick=async()=>{
   const btn=$('net-next');btn.disabled=true;this.status(netAction==='quick'?'Finding players…':'Connecting…','net-status');
   try{
    if(netAction==='edit'){await this.call('room:configure',{config:net});screen('room')}
    else{let r=await this.call(netAction==='quick'?'room:quick':'room:create',{config:{...net,bots:netAction==='quick'?false:net.bots},skin:settings.color});this.accept(r);if(!this.inMatch){screen('room');this.renderRoom()}}
    this.status('','net-status');
   }catch(e){this.status(e.message,'net-status')}finally{btn.disabled=false}
  };
  $('room-leave').onclick=$('room-cancel').onclick=$('queue-cancel').onclick=()=>this.leave();
  $('copy-room').onclick=async()=>{if(!this.room)return;try{await navigator.clipboard.writeText(this.room.code);this.status('Room code copied.','room-status')}catch{this.status('Room code: '+this.room.code,'room-status')}};
  $('room-ready').onclick=()=>{let me=this.room?.members.find(m=>m.id===this.memberId);this.action('room:ready',{ready:!me?.ready})};
  $('room-start').onclick=async()=>{$('room-start').disabled=true;this.status('Starting match…','room-status');try{await this.call('room:start')}catch(e){this.renderRoom();this.status(e.message,'room-status')}};
  $('room-edit').onclick=()=>{if(!this.isHost())return;net={...this.room.config};onlineSetup('edit')};
  ROSTER.forEach(c=>{let o=document.createElement('option');o.value=c.index;o.textContent=c.name;$('lobby-skin').append(o)});
  $('lobby-skin').onchange=()=>{setSkin(Number($('lobby-skin').value));this.action('room:skin',{skin:settings.color})};
  $('net-setup-back').onclick=()=>screen(netAction==='edit'?'room':'online');
  // Escape on a lobby is an explicit leave, not a hidden occupied slot.
  window.addEventListener('keydown',e=>{if(e.code==='Escape'&&state==='menu'&&activeScreen==='room'){e.stopImmediatePropagation();this.leave()}},true);
  if(this.token||/^[A-Z0-9]{6}$/i.test(code||'')){
   screen('online');this.ensure().then(()=>{if(code&&!this.room){$('join-code').value=code.toUpperCase();screen('join');this.joinCode(code)}}).catch(()=>{});
  }
 },
 validateUrl(value){let u;try{u=new URL(value.trim())}catch{throw Error('Enter a valid server URL.')}if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use the server origin only, such as https://rnnr.onrender.com.');if(location.protocol==='https:'&&u.protocol!=='https:')throw Error('This website requires an HTTPS multiplayer server.');return u.origin},
 ensure(){
  if(this.socket?.connected)return Promise.resolve(this.socket);
  if(this.connecting)return this.connecting;
  if(!this.endpoint){this.status('Enter the multiplayer server address to connect.');return Promise.reject(Error('Enter a multiplayer server address first.'))}
  if(typeof io!=='function')return Promise.reject(Error('Socket.IO failed to load. Refresh the game.'));
  if(!this.socket){
   const s=this.socket=io(this.endpoint,{autoConnect:false,transports:['websocket','polling'],timeout:10000,reconnection:true,reconnectionDelay:500,reconnectionDelayMax:2500});
   s.on('connect',()=>{this.connection('Connected',true);this.status('');this.lastReceived=performance.now();if(this.token&&!this.leaving){this.raw('room:resume',{token:this.token}).then(r=>{this.accept(r);if(!this.inMatch&&r.room.phase==='lobby'){screen('room');this.renderRoom()}}).catch(()=>{this.forget();if(this.inMatch)this.resetToLobby();screen('online');this.status('Previous room expired. Join or create another.')})}});
   s.on('connect_error',()=>{this.connection('Could not connect');this.status('Server is unavailable. Check the address or wait for it to wake up.')});
   s.on('disconnect',()=>{this.connection('Reconnecting…');if(this.inMatch)showToast('Connection lost · reconnecting');});
   s.on('room:update',r=>this.onRoom(r));s.on('match:start',data=>this.startMatch(data));s.on('match:state',snap=>this.receive(snap));
  }
  this.connection('Connecting…');this.connecting=new Promise((resolve,reject)=>{
   const s=this.socket;let timer=setTimeout(()=>{cleanup();reject(Error('Server did not respond. Try again shortly.'))},15000);
   const cleanup=()=>{clearTimeout(timer);s.off('connect',success);s.off('connect_error',error);this.connecting=null};
   const success=()=>{cleanup();resolve(s)},error=()=>{cleanup();reject(Error('Cannot connect to the multiplayer server yet. Try again.'))};
   s.once('connect',success);s.once('connect_error',error);s.connect();
  });
  return this.connecting;
 },
 raw(event,data={}){return new Promise((resolve,reject)=>{if(!this.socket?.connected)return reject(Error('Not connected to the server.'));this.socket.timeout(10000).emit(event,data,(err,r)=>{if(err)return reject(Error('Server did not respond. Try again.'));if(!r?.ok)return reject(Error(r?.error||'Action failed.'));resolve(r)})})},
 async call(event,data){await this.ensure();return this.raw(event,data)},
 accept(r){this.token=r.token;this.memberId=r.id;this.room=r.room;this.write('rnnr-session:'+this.endpoint,r.token,true);this.renderRoom()},
 forget(){this.write('rnnr-session:'+this.endpoint,null,true);this.token=null;this.room=null;this.memberId=null},
 onRoom(r){if(!this.token||r.code!==this.room?.code)return;let was=this.room.phase;this.room=r;this.renderRoom();if(r.phase==='lobby'&&(was!=='lobby'||this.inMatch)){this.resetToLobby();screen('room')}else if(r.phase==='ended'&&state==='ended'&&this.scene){$('again').textContent=this.isHost()?'Rematch':'Waiting for host';$('again').disabled=!this.isHost()}},
 async joinCode(code){this.status('Joining…','join-status');try{let r=await this.call('room:join',{code,skin:settings.color});this.accept(r);screen('room');this.status('','join-status')}catch(e){this.status(e.message,'join-status')}},
 async action(event,data={}){this.status('','room-status');try{await this.call(event,data)}catch(e){this.renderRoom();this.status(e.message,'room-status')}},
 renderRoom(){
  if(!this.room)return;let r=this.room,c=r.config,me=r.members.find(m=>m.id===this.memberId),host=this.isHost();
  $('room-code').textContent=r.code;$('room-summary').textContent=MODES[c.mode].name+' · '+layouts[arenaFor(c.count)].name+' · '+r.members.length+'/'+c.count+' players · '+(c.mode==='hunt'?'First to '+c.pointGoal:formatDuration(c.duration))+(c.bots?' · CPU fill':'');
  $('room-slots').replaceChildren();let used=new Set();
  for(let m of r.members){let slot=document.createElement('div');slot.className='room-slot'+(m.id===this.memberId?' you':'');let label=document.createElement('div');label.className='player-label';let cv=document.createElement('canvas');cv.width=64;cv.height=80;let skin=ROSTER[m.skin]||ROSTER[0];renderPortrait(cv,skin);used.add(m.skin);let name=document.createElement('span');name.textContent=(m.id===this.memberId?'You · ':'')+skin.name+(m.host?' · Host':'');label.append(cv,name);let st=document.createElement('span');st.className='player-status'+(m.ready||m.host?' ready':'');st.textContent=!m.connected?'Reconnecting':m.host?'Host':m.ready?'Ready':'Not ready';slot.append(label,st);$('room-slots').append(slot)}
  for(let i=r.members.length;i<c.count;i++){let slot=document.createElement('div');slot.className='room-slot';let txt=document.createElement('span');txt.textContent=c.bots?'Open slot · CPU if empty':'Open slot';slot.append(txt);$('room-slots').append(slot)}
  $('lobby-skin').value=String(me?.skin??settings.color);for(let o of $('lobby-skin').options)o.disabled=r.members.some(m=>m.id!==this.memberId&&m.skin===Number(o.value));$('room-ready').textContent=me?.ready?'Not ready':'Ready up';$('room-ready').classList.toggle('hidden',host);$('room-edit').classList.toggle('hidden',!host);$('room-start').classList.toggle('hidden',!host);
  const canStart=r.members.every(m=>m.connected&&(m.ready||m.host))&&(c.bots||r.members.length>=minimumPlayers(c.mode));
  $('room-start').disabled=!canStart||r.phase!=='lobby';$('room-start').textContent=canStart?'Start match':'Waiting for players';
  if(r.quick&&r.phase==='lobby'&&r.members.length<c.count)this.status('Quick play · waiting for '+(c.count-r.members.length)+' more. You can cancel or start when enough players are ready.','room-status')
 },
 async leave(go=true){this.leaving=true;try{if(this.socket?.connected&&this.token)await this.raw('room:leave')}catch{}finally{this.forget();this.leaving=false;this.resetToLobby();if(go)screen('online')}},
 resetToLobby(){this.inMatch=false;this.scene=null;this.matchId=null;this.snapshot=null;this.pending=[];clearInput();state='menu';hideModal();$('menu').classList.remove('hidden');$('playui').classList.add('hidden');$('toast').classList.remove('show','counting');$('water-vignette').classList.remove('active');sceneRef?.demoReset()},
 async rematch(){try{await this.call('room:rematch')}catch(e){floatInfo(e.message)}},
 startMatch(data){
  if(this.leaving)return;
  this.inMatch=true;this.matchId=data.snapshot.matchId;this.snapshot=data.snapshot;this.seq=data.snapshot.ack;this.round=data.snapshot.round;this.lastEvent=data.snapshot.eventSeq??0;this.pending=[];this.acc=0;this.jump=this.dive=false;this.lastReceived=performance.now();
  audioStart();hideModal();clearInput();$('menu').classList.add('hidden');$('playui').classList.remove('hidden');state='play';
  if(!sceneRef){this.startWaiting=data;return}
  if(mapSize!==data.config.map){this.scene=null;$('loading').classList.remove('hidden');sceneRef.scene.restart({online:data})}
  else this.attachScene(sceneRef,data);
 },
 attachScene(scene,data){
  this.scene=scene;scene.onlineActive=true;scene.config=data.config;scene.clearPlayers();scene.fx=[];scene.pairs.clear();scene.hudAt=0;scene.countShown=-1;
  let snap=this.snapshot?.matchId===data.snapshot.matchId?this.snapshot:data.snapshot;
  for(let q of snap.players){let skin=ROSTER[q.skin],p=scene.createPlayer(q.id,q.x??snap.players[0].x,q.y??snap.players[0].y,skin);p.name=q.name;p.bot=q.bot;p.netVisible=false;p.renderDx=0;p.renderDy=0;scene.players.push(p)}
  this.apply(scene,snap,true);let p=scene.players[0];scene.anchor.setPosition(p.x,p.y);scene.cam.stopFollow();scene.cam.setZoom(ZOOM);scene.cam.centerOn(p.x,p.y);scene.cam.startFollow(scene.anchor,true,.15,.15);scene.cam.resetFX();
  $('hudmode').textContent=MODES[scene.config.mode].name.toUpperCase();$('scoretitle').textContent=MODES[scene.config.mode].score;scene.hud();$('loading').classList.add('hidden');if(snap.ended)this.finish(scene);
 },
 receive(snap){if(!this.inMatch||snap.matchId!==this.matchId||snap.tick<(this.snapshot?.tick??-1))return;this.lastReceived=performance.now();this.snapshot=snap;if(this.scene?.onlineActive){this.apply(this.scene,snap);if(snap.ended)this.finish(this.scene)}},
 apply(scene,snap,force=false){
  let roundChanged=this.round!==snap.round,reset=force||roundChanged;
  scene.it=snap.it;scene.chasers=new Set(snap.chasers);scene.crown=snap.crown;scene.remaining=snap.remaining??Infinity;scene.huntWinner=snap.huntWinner;scene.huntRound=snap.round;scene.huntReset=snap.huntReset;scene.countdown=snap.countdown;this.round=snap.round;
  if(reset){this.pending=[];this.acc=0;this.jump=this.dive=false;clearInput();scene.fx=[];scene.countShown=-1}
  let p=scene.players[0],oldX=p.x+(p.renderDx||0),oldY=p.y+(p.renderDy||0);
  const position=['x','y','z','vx','vy','vz','dirx','diry','walk'];
  for(let q of snap.players){let p=scene.players[q.id],visibleBefore=p.netVisible;p.netVisible=q.visible;p.netMarker=q.marker;
   for(let [k,v] of Object.entries(q)){if(k==='id'||k==='skin'||k==='visible'||k==='marker')continue;if(q.id!==0&&position.includes(k))continue;p[k]=v}
   if(q.id!==0&&q.x!==undefined){
    p.netX=q.x;p.netY=q.y;p.netZ=q.z;p.netWalk=q.walk;p.vx=q.vx;p.vy=q.vy;p.vz=q.vz;p.dirx=q.dirx;p.diry=q.diry;
    if(reset||!visibleBefore||!q.visible||Math.hypot(q.x-p.x,q.y-p.y)>240){p.x=q.x;p.y=q.y;p.z=q.z;p.walk=q.walk}
    if(q.visible&&!reset&&visibleBefore){if(p.dive>0&&!p.previousDive){scene.emit(p.x,p.y,'dive',18,1.1,p.c.light);AudioMix.nearby('dive',p,scene.players[0])}if(p.previousZ>0&&q.z===0){let wet=water(q.x,q.y);scene.emit(p.x,p.y,wet?'water':'land',10);AudioMix.nearby(wet?'splash':'land',p,scene.players[0]);}if(q.wasWet&&!p.previousWet)AudioMix.nearby('splash',p,scene.players[0]);}
    p.previousDive=q.dive>0;p.previousWet=!!q.wasWet;p.previousZ=q.z;
   }
  }
  p.bot=false;this.seq=Math.max(this.seq,snap.ack);this.pending=this.pending.filter(i=>i.seq>snap.ack&&i.round===snap.round);
  if(!reset&&!snap.ended&&!snap.countdown&&!snap.huntReset){scene.replaying=true;try{for(let i of this.pending.slice(-15))scene.move(p,i,1/30)}finally{scene.replaying=false}}
  let dx=oldX-p.x,dy=oldY-p.y;if(!reset&&Math.hypot(dx,dy)<100){p.renderDx=dx;p.renderDy=dy}else{p.renderDx=p.renderDy=0}
  if(reset){scene.anchor.setPosition(p.x,p.y);scene.cam.centerOn(p.x,p.y)}
  if(!force){for(let e of snap.events||[]){if(e.seq<=this.lastEvent)continue;if(e.type==='tag'){let h=scene.players[e.h],t=scene.players[e.t];if(e.x!==undefined){scene.emit(e.x,e.y,'tag',48,1.15,h.c.light);scene.emit(e.x,e.y,'tag',27,1,t.c.light);scene.emit(e.x,e.y,'tag',17,1.5,0xefe1bb)}scene.tagEvent(h,t)}else if(e.type==='near'){let q=scene.players[e.p];if(q&&e.x!==undefined)scene.emit(e.x,e.y,'near',24,1.3,q.c.light);if(q)scene.nearEvent(q)}}}
  this.lastEvent=Math.max(this.lastEvent,snap.eventSeq??0,...(snap.events||[]).map(e=>e.seq));
  if(snap.countdown>0){let n=Math.ceil(snap.countdown);if(scene.countShown!==n){clearTimeout(toastTimer);$('toast').classList.add('show','counting');$('toast-main').textContent=String(n);let role=scene.roleInfo();$('toast-detail').textContent=role.title+' — '+role.action;scene.countShown=n;fx('count')}}
  else if(scene.countShown>0&&!snap.ended){scene.countShown=0;$('toast').classList.remove('counting');showToast('GO!',scene.roleInfo().action,1100);fx('go')}
 },
 frame(scene,dt){
  let p=scene.players[0],snap=this.snapshot;if(!p||!snap)return;
  let fresh=performance.now()-this.lastReceived<500&&this.socket?.connected;
  let input=state==='play'?scene.human():{x:0,y:0,jump:false,dive:false};
  if(!snap.countdown&&!snap.huntReset&&!snap.ended&&fresh){
   this.jump||=input.jump;this.dive||=input.dive;this.acc=Math.min(.1,this.acc+dt);
   while(this.acc>=1/30){this.acc-=1/30;let cmd={matchId:this.matchId,round:this.round,seq:++this.seq,x:input.x,y:input.y,jump:this.jump,dive:this.dive};this.jump=this.dive=false;this.pending.push(cmd);if(this.pending.length>45)this.pending.shift();scene.move(p,cmd,1/30);this.socket.emit('match:input',cmd)}
  }else{this.acc=0;this.jump=this.dive=false}
  let smooth=1-Math.exp(-16*dt);
  p.renderDx*=Math.exp(-18*dt);p.renderDy*=Math.exp(-18*dt);
  for(let q of scene.players.slice(1)){if(q.netX===undefined||!q.netVisible)continue;q.x=lerp(q.x,q.netX,smooth);q.y=lerp(q.y,q.netY,smooth);q.z=lerp(q.z,q.netZ,smooth);q.walk=lerp(q.walk,q.netWalk,smooth);if((q.dive>0||q.boost>0)&&Math.random()<dt*15)scene.trail(q);if(Math.hypot(q.vx,q.vy)>45&&Math.random()<dt*8&&q.z<2)scene.emit(q.x,q.y,water(q.x,q.y)?'water':'dust',3)}
  scene.anchor.setPosition(p.x+(p.renderDx||0),p.y+(p.renderDy||0));scene.hudAt-=dt;if(scene.hudAt<=0){scene.hudAt=.11;scene.hud()}scene.drawWorld(dt);
 },
 finish(scene){if(state==='ended')return;scene.hud();finish(scene)}
};
