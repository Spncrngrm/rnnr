'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {Server}=require('socket.io');
const {createMatch,configFor,minimumPlayers,arenaFor,neutral,contextFor}=require('./simulation.cjs');
const ROOT=path.resolve(__dirname,'../dist');
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOMS=100, RECONNECT_MS=90000;
const TYPES={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.txt':'text/plain; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
function makeServer(){
 const rooms=new Map(),sessions=new Map();
 const request=(req,res)=>{
   let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);return res.end()}
   if(pathname==='/health'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({ok:true,service:'rnnr',rooms:rooms.size}))}
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
   let file=path.resolve(ROOT,'.'+(pathname==='/'?'/index.html':pathname));
   if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end()}
   // Hosted and local copies use the exact same Phaser version.
   if(pathname==='/phaser.min.js'&&!fs.existsSync(file))file=require.resolve('phaser/dist/phaser.min.js');
   fs.stat(file,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404);return res.end('Not found')}
     res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':pathname==='/'||pathname.endsWith('.html')?'no-store':'public, max-age=300','X-Content-Type-Options':'nosniff'});
     if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res);
   });
 };
 const server=http.createServer(request);
 const allowed=new Set((process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean));
 const io=new Server(server,{maxHttpBufferSize:8192,pingInterval:10000,pingTimeout:7000,cors:{origin:(origin,cb)=>cb(null,!origin||allowed.has(origin)||/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)),methods:['GET','POST']},allowRequest:(req,cb)=>{const origin=req.headers.origin;let same=false;try{same=new URL(origin).host===req.headers.host}catch{}cb(null,!origin||same||allowed.has(origin)||/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))}});
 const code=()=>{let c;do{c=Array.from({length:6},()=>ALPHABET[crypto.randomInt(ALPHABET.length)]).join('')}while(rooms.has(c));return c};
 const newToken=()=>crypto.randomBytes(24).toString('hex');
 const fail=(reply,msg)=>typeof reply==='function'&&reply({ok:false,error:msg});
 const ok=(reply,data={})=>typeof reply==='function'&&reply({ok:true,...data});
 const connected=m=>!!m.socketId;
 function lobby(room){
  const members=room.members.map(m=>({id:m.id,skin:m.skin,ready:m.ready,connected:connected(m),host:m.id===room.hostId}));
  return {code:room.code,config:room.config,phase:room.phase,quick:room.quick,members,hostId:room.hostId};
 }
 function publish(room){io.to(room.code).emit('room:update',lobby(room))}
 function promote(room){if(!room.members.some(m=>m.id===room.hostId&&connected(m)))room.hostId=(room.members.find(connected)||room.members[0])?.id??null}
 function deleteRoom(room){rooms.delete(room.code);for(const m of room.members)sessions.delete(m.token);}
 function detach(socket,explicit){
  let token=socket.data.token,m=sessions.get(token),room=m&&rooms.get(m.roomCode);
  if(!m||m.socketId!==socket.id||!room)return;
  m.socketId=null;m.ready=false;m.input=neutral();m.queue=[];m.lastInput=0;m.disconnectedAt=Date.now();
  socket.leave(room.code);socket.data.token=null;
  if(room.phase==='lobby'&&explicit){room.members=room.members.filter(q=>q!==m);sessions.delete(token)}
  if(room.phase==='playing'&&explicit){let p=room.match.players.find(p=>p.member===token);if(p){p.bot=true;p.member=null;}room.members=room.members.filter(q=>q!==m);sessions.delete(token)}
  if(room.phase==='ended'&&explicit){room.members=room.members.filter(q=>q!==m);sessions.delete(token)}
  promote(room);if(!room.members.length)deleteRoom(room);else publish(room);
 }
 function join(socket,room,raw,reply){
  if(room.phase!=='lobby')return fail(reply,'This match has already started.');
  if(room.members.length>=room.config.count)return fail(reply,'The room is full.');
  if(socket.data.token)detach(socket,true);
  let skin=Number.isInteger(raw.skin)&&raw.skin>=0&&raw.skin<8?raw.skin:0;const taken=new Set(room.members.map(m=>m.skin));if(taken.has(skin))skin=Array.from({length:8},(_,i)=>i).find(i=>!taken.has(i));
  const m={id:crypto.randomBytes(6).toString('hex'),token:newToken(),roomCode:room.code,skin,ready:room.quick,socketId:socket.id,input:neutral(),queue:[],lastInput:0,seq:0,disconnectedAt:0};
  room.members.push(m);sessions.set(m.token,m);if(!room.hostId)room.hostId=m.id;socket.data.token=m.token;socket.join(room.code);
  ok(reply,{token:m.token,id:m.id,room:lobby(room)});publish(room);autoStart(room);
 }
 function newRoom(config,quick){if(rooms.size>=MAX_ROOMS)return null;let room={code:code(),config,quick,members:[],hostId:null,phase:'lobby',match:null,created:Date.now()};rooms.set(room.code,room);return room}
 function canStart(room){let n=room.members.filter(connected).length;return n>0&&room.members.every(m=>connected(m)&&(m.ready||m.id===room.hostId))&&(room.config.bots||n>=minimumPlayers(room.config.mode));}
 function start(room){
  if(room.phase!=='lobby'||!canStart(room))return false;
  let cfg=configFor({...room.config,count:room.config.bots?room.config.count:room.members.length});
  room.phase='playing';room.match=createMatch(cfg,room.members,crypto.randomBytes(9).toString('hex'));room.lastEnd=0;
  for(const m of room.members){m.queue=[];m.seq=0;m.input=neutral();m.lastInput=0;}
  for(const m of room.members){if(!m.socketId)continue;let p=room.match.players.find(p=>p.member===m.token);io.to(m.socketId).emit('match:start',{config:cfg,snapshot:room.match.snapshot(p.id)})}
  publish(room);return true;
 }
 function autoStart(room){if(room.quick&&room.members.length===room.config.count&&canStart(room))start(room)}
 function member(socket){let m=sessions.get(socket.data.token);return m&&m.socketId===socket.id?m:null}
 function wrap(socket,event,fn){socket.on(event,(raw,reply)=>{if(typeof raw==='function'){reply=raw;raw={}};raw=raw&&typeof raw==='object'?raw:{};try{fn(raw,reply)}catch(e){console.error(event,e.message);fail(reply,'Server could not complete that action.')}})}
 io.on('connection',socket=>{
  wrap(socket,'room:create',(raw,reply)=>{if(member(socket))return fail(reply,'Leave your current room first.');let room=newRoom(configFor(raw.config),false);if(!room)return fail(reply,'Server rooms are full. Try later.');join(socket,room,raw,reply)});
  wrap(socket,'room:quick',(raw,reply)=>{if(member(socket))return fail(reply,'Leave your current room first.');let cfg=configFor({...raw.config,bots:false});let room=[...rooms.values()].find(r=>r.quick&&r.phase==='lobby'&&r.members.length<r.config.count&&['mode','count','duration','pointGoal'].every(k=>r.config[k]===cfg[k]));if(!room)room=newRoom(cfg,true);if(!room)return fail(reply,'Server rooms are full. Try later.');join(socket,room,raw,reply)});
  wrap(socket,'room:join',(raw,reply)=>{let room=rooms.get(String(raw.code||'').trim().toUpperCase());if(!room)return fail(reply,'Room not found. Check the six-character code.');if(member(socket))return fail(reply,'Leave your current room first.');join(socket,room,raw,reply)});
  wrap(socket,'room:resume',(raw,reply)=>{
   let m=sessions.get(typeof raw.token==='string'?raw.token:'');let room=m&&rooms.get(m.roomCode);
   if(!room||!m||(!m.socketId&&Date.now()-m.disconnectedAt>RECONNECT_MS))return fail(reply,'Your room has expired.');
   if(member(socket)&&member(socket)!==m)return fail(reply,'Leave your current room first.');
   if(m.socketId&&m.socketId!==socket.id){let previous=io.sockets.sockets.get(m.socketId);if(previous){previous.data.token=null;previous.leave(room.code);previous.disconnect(true)}}
   m.socketId=socket.id;m.disconnectedAt=0;socket.data.token=m.token;socket.join(room.code);promote(room);
   ok(reply,{token:m.token,id:m.id,room:lobby(room)});publish(room);
   if(room.match&&room.phase!=='lobby'){let p=room.match.players.find(p=>p.member===m.token);if(p){p.bot=false;m.seq=p.ack;m.queue=[];m.input=neutral();io.to(socket.id).emit('match:start',{config:room.match.config,snapshot:room.match.snapshot(p.id)})}}
  });
  wrap(socket,'room:leave',(_,reply)=>{detach(socket,true);ok(reply)});
  wrap(socket,'room:ready',(raw,reply)=>{let m=member(socket),r=m&&rooms.get(m.roomCode);if(!r||r.phase!=='lobby')return fail(reply,'Not in a lobby.');m.ready=!!raw.ready;ok(reply);publish(r);autoStart(r)});
  wrap(socket,'room:configure',(raw,reply)=>{let m=member(socket),r=m&&rooms.get(m.roomCode);if(!r||r.phase!=='lobby'||r.hostId!==m.id)return fail(reply,'Only the host can change settings.');let cfg=configFor(raw.config);if(cfg.count<r.members.length)return fail(reply,'Capacity cannot be below the number of players.');r.config=cfg;r.quick=false;for(const q of r.members)q.ready=false;ok(reply);publish(r)});
  wrap(socket,'room:skin',(raw,reply)=>{let m=member(socket),r=m&&rooms.get(m.roomCode);if(!r||r.phase!=='lobby')return fail(reply,'Not in a lobby.');if(Number.isInteger(raw.skin)&&raw.skin>=0&&raw.skin<8){if(r.members.some(q=>q!==m&&q.skin===raw.skin))return fail(reply,'That runner is already taken.');m.skin=raw.skin;}ok(reply);publish(r)});
  wrap(socket,'room:start',(_,reply)=>{let m=member(socket),r=m&&rooms.get(m.roomCode);if(!r||r.hostId!==m.id)return fail(reply,'Only the host can start.');if(!start(r))return fail(reply,'Wait for players to ready up or enable CPU fill.');ok(reply)});
  wrap(socket,'room:rematch',(_,reply)=>{let m=member(socket),r=m&&rooms.get(m.roomCode);if(!r||r.phase!=='ended'||r.hostId!==m.id)return fail(reply,'Only the host can open a rematch.');r.phase='lobby';r.match=null;for(let q of r.members)q.ready=r.quick;ok(reply);publish(r);autoStart(r)});
  // Clients send input only. Positions, roles, scores and contact are never trusted.
  socket.on('match:input',raw=>{
   let m=member(socket),r=m&&rooms.get(m.roomCode);if(!r||r.phase!=='playing'||!raw||typeof raw!=='object'||raw.matchId!==r.match.id)return;
   if(raw.round!==r.match.huntRound||!Number.isSafeInteger(raw.seq)||raw.seq<=m.seq||raw.seq-m.seq>180)return;
   if(r.match.countdown>0||r.match.huntReset>0)return;
   m.seq=raw.seq;m.lastInput=Date.now();
   let num=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
   m.queue.push({seq:raw.seq,x:num(raw.x),y:num(raw.y),jump:raw.jump===true,dive:raw.dive===true});
   if(m.queue.length>4){let old=m.queue.shift();m.queue[0].jump||=old.jump;m.queue[0].dive||=old.dive}
  });
  socket.on('disconnect',()=>detach(socket,false));
 });
 function simTick(){
  let now=Date.now();
  for(const r of rooms.values()){
   for(const m of [...r.members])if(!connected(m)&&now-m.disconnectedAt>RECONNECT_MS){let p=r.match?.players.find(p=>p.member===m.token);if(p){p.member=null;p.bot=true;}r.members=r.members.filter(q=>q!==m);sessions.delete(m.token);promote(r);publish(r);}
   if(!r.members.length){deleteRoom(r);continue}
   if(r.phase!=='playing')continue;
   const s=r.match;
   for(const p of s.players){if(p.originalBot||!p.member)continue;let m=sessions.get(p.member);p.bot=!m||!m.socketId&&now-m.disconnectedAt>2500;}
   let round=s.huntRound;
   s.step(p=>{
    let m=sessions.get(p.member);if(!m||!m.socketId)return neutral();
    if(m.queue.length){let q=m.queue.shift();m.input={x:q.x,y:q.y,jump:false,dive:false};p.ack=q.seq;return q}
    if(now-m.lastInput>250)m.input=neutral();return m.input;
   });
   if(round!==s.huntRound){for(let m of r.members){m.queue=[];m.input=neutral();m.lastInput=0;let p=s.players.find(p=>p.member===m.token);if(p)p.ack=m.seq}}
   if(s.ended){r.phase='ended';for(let m of r.members){let p=s.players.find(p=>p.member===m.token);if(p&&m.socketId)io.to(m.socketId).emit('match:state',s.snapshot(p.id))}publish(r);}
  }
 }
 const sim=setInterval(simTick,1000/30);
 const broadcast=setInterval(()=>{for(let r of rooms.values())if(r.phase==='playing'){let s=r.match;for(let m of r.members){let p=s.players.find(p=>p.member===m.token);if(p&&m.socketId)io.to(m.socketId).volatile.emit('match:state',s.snapshot(p.id))}}},50);
 server.on('close',()=>{clearInterval(sim);clearInterval(broadcast)});
 return {server,io,rooms,sessions,close:()=>new Promise(resolve=>{clearInterval(sim);clearInterval(broadcast);io.close(()=>resolve())})};
}
if(require.main===module){for(const map of ['small','medium','large'])contextFor(map);const app=makeServer();const port=Number(process.env.PORT)||3000;app.server.listen(port,'0.0.0.0',()=>console.log('Rnnr running on port '+port));process.on('SIGTERM',()=>app.close().then(()=>process.exit(0)))}
module.exports={makeServer};
