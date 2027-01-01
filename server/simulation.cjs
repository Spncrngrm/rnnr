'use strict';
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const sources = ['world.js','characters.js','simulation.js'].map(f=>fs.readFileSync(path.join(__dirname,'../dist',f),'utf8').replace(f==='world.js'?/\nconfigureMap\(\);\s*$/:/$^/,'')).join('\n');
const contexts = new Map();
const TICK = 1/30;
const neutral = () => ({x:0,y:0,jump:false,dive:false});
function contextFor(map){
  if(contexts.has(map)) return contexts.get(map);
  // Each map has its own immutable collision and navigation data.
  const c = vm.createContext({console});
  vm.runInContext(sources + '\nconfigureMap('+JSON.stringify(map)+');setupGrid();globalThis.api={MatchRules,player,spawnGroup,shuffle,ROSTER,clamp,dist,solid,water,VW,VH,ZOOM,get W(){return W},get H(){return H}};',c);
  contexts.set(map,c.api);
  return c.api;
}
const MODES = ['hunt','classic','infection','crown','hot'];
const minimumPlayers = mode => mode==='hunt'?3:2;
const arenaFor = n => n<=3?'small':n<=5?'medium':'large';
function configFor(raw={}){
  const mode=MODES.includes(raw.mode)?raw.mode:'hunt';
  const count=Math.max(minimumPlayers(mode),Math.min(8,Number.isInteger(raw.count)?raw.count:4));
  return {mode,count,map:arenaFor(count),duration:[90,150,240].includes(raw.duration)?raw.duration:150,pointGoal:[3,5,7,10].includes(raw.pointGoal)?raw.pointGoal:5,difficulty:['easy','normal','hard'].includes(raw.difficulty)?raw.difficulty:'easy',bots:raw.bots!==false,starting:'random'};
}
function createMatch(cfg, members, id){
  const a=contextFor(cfg.map), s=new a.MatchRules();
  Object.assign(s,{id,config:cfg,players:[],remaining:cfg.mode==='hunt'?null:cfg.duration,matchClock:0,huntRound:1,huntReset:0,huntWinner:null,riskClock:0,pairs:new Map(),events:[],eventSeq:0,countdown:3,ended:false,tick:0,lastAnchor:-1});
  s.emit=()=>{};s.trail=()=>{};s.motionEvent=()=>{};
  s.tagEvent=(h,t)=>s.events.push({seq:++s.eventSeq,tick:s.tick,type:'tag',h:h.id,t:t.id,x:(h.x+t.x)/2,y:(h.y+t.y)/2,won:s.huntWinner!==null});
  s.nearEvent=p=>s.events.push({seq:++s.eventSeq,tick:s.tick,type:'near',p:p.id,x:p.x,y:p.y});
  const sp=a.spawnGroup(cfg.count);s.lastAnchor=sp.anchor;
  const free=new Set(a.ROSTER.map(c=>c.index));
  for(let i=0;i<cfg.count;i++){
    let m=members[i], requested=m?.skin;
    let skin=free.has(requested)?requested:[...free][Math.floor(Math.random()*free.size)];
    free.delete(skin);
    let p=a.player(i,sp.positions[i].x,sp.positions[i].y,a.ROSTER[skin]);
    p.name=p.c.name; p.bot=!m; p.originalBot=!m; p.member=m?.token??null; p.immune=.6;p.tagLock=.6;p.ack=0;
    s.players.push(p);
  }
  let initial=Math.floor(Math.random()*cfg.count);
  s.it=initial;s.crown=Math.floor(Math.random()*cfg.count);s.chasers=new Set([initial]);
  if(cfg.mode==='classic'&&cfg.count>=5)s.chasers.add(a.shuffle(s.players.filter(p=>p.id!==initial))[0].id);
  if(cfg.mode==='infection')s.players[initial].infected=true;
  if(cfg.mode==='hunt')s.assignTargets();
  s.resetRound=()=>{
    let sp=a.spawnGroup(s.players.length,s.lastAnchor);s.lastAnchor=sp.anchor;s.huntRound++;s.assignTargets();s.pairs.clear();s.huntReset=0;s.countdown=3;
    for(let p of s.players){let q=sp.positions[p.id];Object.assign(p,{x:q.x,y:q.y,groundX:q.x,groundY:q.y,vx:0,vy:0,z:0,vz:0,stamina:100,dive:0,stun:0,cd:0,boost:0,immune:.75,tagLock:.75,aiWait:0,aiPath:[],goal:null,seenThreat:null,seenAt:-999,huntId:null,nearCd:0,goalAge:0,roomLast:-1});}
  };
  s.step=(inputFor)=>{
    if(s.ended)return;s.tick++;
    if(s.countdown>0){s.countdown=Math.max(0,s.countdown-TICK);return}
    if(s.huntReset>0){s.huntReset=Math.max(0,s.huntReset-TICK);if(!s.huntReset){if(s.huntWinner!==null)s.ended=true;else s.resetRound()}return}
    if(cfg.mode!=='hunt')s.remaining=Math.max(0,s.remaining-TICK);s.matchClock+=TICK;
    for(let p of s.players){
      if(s.isHunter(p)&&cfg.mode!=='hunt')p.chase+=TICK;
      if(cfg.mode==='infection'&&!p.infected)p.survival+=TICK;
      if(cfg.mode==='crown'&&p.id===s.crown)p.crown+=TICK;
      s.move(p,p.bot?s.brain(p,TICK):inputFor(p)||neutral(),TICK);
    }
    s.processTags();s.scoreProximity(TICK);
    if(cfg.mode!=='hunt'&&s.remaining<=0)s.ended=true;
    if(s.events.length>80)s.events.splice(0,s.events.length-80);
  };
  const positionKeys=['x','y','vx','vy','z','vz','dirx','diry','stamina','dive','stun','cd','boost','immune','tagLock','nearCd','walk','step','groundX','groundY','trail','wasWet'];
  s.snapshot=(localId)=>{
    const you=s.players[localId],order=[you,...s.players.filter(p=>p!==you)],ids=new Map(order.map((p,i)=>[p.id,i]));
    const targets=new Set(s.targetsFor(you).map(p=>p.id));
    const hw=a.VW/a.ZOOM/2,hh=a.VH/a.ZOOM/2,cx=a.clamp(you.x,hw,a.W-hw),cy=a.clamp(you.y,hh,a.H-hh);
    const visible=(x,y)=>Math.abs(x-cx)<=hw+85&&Math.abs(y-cy)<=hh+85;
    const players=order.map((p,i)=>{
      const marker=p===you?'self':targets.has(p.id)?'target':cfg.mode==='infection'&&you.infected&&p.infected?'ally':(cfg.mode==='classic'||cfg.mode==='crown')&&s.isHunter(you)&&s.isHunter(p)?'teammate':null;
      const inView=p===you||visible(p.x,p.y),out={id:i,name:p===you?'You':p.name,skin:p.c.index,bot:p.bot,infected:p.infected,points:p.points,chase:p.chase,crown:p.crown,survival:p.survival,tags:p.tags,near:p.near,dives:p.dives,risk:p.risk,targetId:p===you&&ids.has(p.targetId)?ids.get(p.targetId):-1,visible:inView,marker};
      if(inView||marker){for(const k of positionKeys){if(p[k]!==undefined)out[k]=typeof p[k]==='number'?Math.round(p[k]*100)/100:p[k]}}
      return out;
    });
    const events=s.events.filter(e=>s.tick-e.tick<=75&&(e.type==='tag'||e.p===localId||visible(e.x,e.y))).map(e=>{let out={seq:e.seq,type:e.type,won:e.won};if(e.type==='tag'){out.h=ids.get(e.h);out.t=ids.get(e.t)}else out.p=ids.get(e.p);if(visible(e.x,e.y)||e.h===localId||e.t===localId||e.p===localId){out.x=e.x;out.y=e.y}return out});
    return {matchId:s.id,tick:s.tick,round:s.huntRound,remaining:s.remaining,countdown:s.countdown,huntReset:s.huntReset,huntWinner:s.huntWinner===null?null:ids.get(s.huntWinner),it:ids.get(s.it),crown:ids.get(s.crown),chasers:[...s.chasers].map(i=>ids.get(i)),ack:you.ack,eventSeq:s.eventSeq,players,events,ended:s.ended};
  };
  return s;
}
module.exports={createMatch,configFor,minimumPlayers,arenaFor,neutral,TICK,contextFor};
