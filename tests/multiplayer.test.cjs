'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {io}=require('socket.io-client');
const {makeServer}=require('../server/index.cjs');
const {createMatch,configFor,contextFor}=require('../server/simulation.cjs');
const neutral=()=>({x:0,y:0,jump:false,dive:false});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function event(socket,e,filter=()=>true,timeout=10000){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{socket.off(e,cb);reject(Error('Timed out: '+e))},timeout);const cb=d=>{if(!filter(d))return;clearTimeout(timer);socket.off(e,cb);resolve(d)};socket.on(e,cb)})}
function request(s,e,data={}){return new Promise((resolve,reject)=>{s.timeout(5000).emit(e,data,(err,r)=>err?reject(err):resolve(r))})}
const members=n=>Array.from({length:n},(_,i)=>({skin:i,token:'u'+i}));
function pair(match,h,t){const {x,y}=h; t.x=x+8;t.y=y;t.z=h.z=0;t.immune=h.tagLock=0;match.huntReset=0}
test('server mode rules: Classic tags cannot be farmed; Hunt retargets and wins; other modes transfer roles',()=>{
 for(let mode of ['classic','hunt','infection','crown','hot']){
  let cfg=configFor({mode,count:mode==='hunt'?3:5,pointGoal:3}),m=createMatch(cfg,members(cfg.count),'test');
  let h=m.players.find(p=>m.isHunter(p)),t=m.targetsFor(h)[0];assert.ok(t);pair(m,h,t);h.points=8;t.points=10;
  if(mode==='hunt')h.points=0;
  assert.equal(m.tag(h,t),true);assert.ok(h.immune>0&&h.boost>0);
  if(mode==='classic'){assert.equal(h.points,8);assert.equal(t.points,8);assert.equal(m.isHunter(h),false);assert.equal(m.isHunter(t),true)}
  if(mode==='infection')assert.equal(t.infected,true);
  if(mode==='crown')assert.equal(m.crown,h.id);
  if(mode==='hot')assert.equal(m.it,t.id);
  if(mode==='hunt'){assert.equal(h.points,1);let old=m.players.map(p=>p.targetId);m.resetRound();assert.equal(m.huntRound,2);assert.equal(m.countdown,3);assert.ok(m.players.every((p,i)=>p.targetId!==old[i]));assert.equal(h.points,1);m.countdown=0;m.huntReset=0;h.points=2;t=m.targetsFor(h)[0];pair(m,h,t);assert.ok(m.tag(h,t));for(let i=0;i<35;i++)m.step(neutral);assert.equal(m.ended,true);assert.equal(m.huntWinner,h.id)}
 }
});
test('snapshot hides offscreen players and shows only legal map targets',()=>{
 let m=createMatch(configFor({mode:'hunt',count:4}),members(4),'test');let p=m.players[0],snap=m.snapshot(0),target=snap.players.find(q=>q.marker==='target');assert.equal(snap.players.filter(q=>q.marker==='target').length,1);assert.equal(target.id,snap.players[0].targetId);assert.ok(Number.isFinite(target.x));for(let q of snap.players.filter(q=>!q.visible&&!q.marker))assert.equal(q.x,undefined);
 let c=createMatch(configFor({mode:'classic',count:3}),members(3),'test'),runner=c.players.find(p=>!c.isHunter(p));let s=c.snapshot(runner.id);assert.equal(s.players.filter(q=>q.marker).length,1);
 let inf=createMatch(configFor({mode:'infection',count:4}),members(4),'test');inf.players[0].infected=true;inf.players[1].infected=true;assert.equal(inf.snapshot(0).players[1].marker,'ally');
});
test('Socket.IO lifecycle: real room, ready, movement, host migration, reconnect, rematch', {timeout:25000}, async()=>{
 const app=makeServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.server.address().port;const clients=[];
 const connect=async()=>{let s=io(url,{transports:['websocket'],forceNew:true,reconnection:false});clients.push(s);if(!s.connected)await event(s,'connect');return s};
 try{
  assert.equal((await fetch(url+'/health')).status,200);
  assert.equal((await fetch(url+'/')).status,200);
  let a=await connect(),b=await connect();
  let ar=await request(a,'room:create',{config:{mode:'classic',count:2,bots:false},skin:0});assert.equal(ar.ok,true);assert.match(ar.room.code,/^[A-Z0-9]{6}$/);let br=await request(b,'room:join',{code:ar.room.code,skin:1});assert.equal(br.ok,true);assert.equal(br.room.members.length,2);
  assert.equal((await request(b,'room:start')).ok,false);
  assert.equal((await request(a,'room:start')).ok,false);
  await request(b,'room:ready',{ready:true});let startA=event(a,'match:start'),startB=event(b,'match:start');assert.equal((await request(a,'room:start')).ok,true);
  let sa=await startA,sb=await startB;assert.equal(sa.config.mode,'classic');assert.equal(sa.snapshot.matchId,sb.snapshot.matchId);assert.equal(sa.snapshot.players[0].skin,0);assert.equal(sb.snapshot.players[0].skin,1);
  let first=await event(a,'match:state',s=>s.countdown===0,7000),x=first.players[0].x,y=first.players[0].y;
  let m=app.rooms.get(ar.room.code).match,world=contextFor(m.config.map),p=m.players[0];
  let dir=[[1,0],[-1,0],[0,1],[0,-1]].find(([dx,dy])=>!world.solid(x+dx*60,y+dy*60,0));assert.ok(dir);
  for(let i=1;i<=15;i++){a.emit('match:input',{matchId:first.matchId,round:first.round,seq:i,x:dir[0],y:dir[1],jump:i===1,dive:false});await wait(34)}
  let moved=await event(a,'match:state',s=>s.ack>=15);assert.ok(Math.hypot(moved.players[0].x-x,moved.players[0].y-y)>20);assert.ok(p.stamina<100);
  let disconnected=event(b,'room:update',r=>r.hostId===br.id);a.disconnect();await disconnected;
  let a2=await connect(),rejoinedStart=event(a2,'match:start');let resume=await request(a2,'room:resume',{token:ar.token});assert.equal(resume.ok,true);let resumed=await rejoinedStart;assert.equal(resumed.snapshot.players[0].skin,0);assert.equal(resumed.snapshot.matchId,first.matchId);
  m.remaining=0.001;let ending=await event(b,'match:state',s=>s.ended);assert.equal(ending.ended,true);
  let lobby=event(a2,'room:update',r=>r.phase==='lobby');assert.equal((await request(b,'room:rematch')).ok,true);await lobby;
  assert.equal((await request(a2,'room:leave')).ok,true);assert.equal((await request(b,'room:leave')).ok,true);assert.equal(app.rooms.size,0);
 }finally{clients.forEach(s=>s.disconnect());await app.close()}
});
test('quick play matches compatible players; minimum Hunt player count is three', {timeout:12000},async()=>{
 const app=makeServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.server.address().port;const clients=[];
 const connect=async()=>{let s=io(url,{transports:['websocket'],forceNew:true});clients.push(s);if(!s.connected)await event(s,'connect');return s};
 try{let a=await connect(),b=await connect(),c=await connect();let cfg={mode:'hunt',count:2,pointGoal:3};let ar=await request(a,'room:quick',{config:cfg,skin:0}),br=await request(b,'room:quick',{config:cfg,skin:1});assert.equal(ar.room.config.count,3);assert.equal(ar.room.code,br.room.code);let start=event(a,'match:start');let cr=await request(c,'room:quick',{config:cfg,skin:2});assert.equal(cr.room.code,ar.room.code);let result=await start;assert.equal(result.config.count,3);assert.equal(result.snapshot.players.length,3)}finally{clients.forEach(s=>s.disconnect());await app.close()}
});
