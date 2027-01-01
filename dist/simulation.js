'use strict';
// Shared movement, navigation, tag and scoring rules. No browser dependencies.
// Pathfinding is a weighted 32px navigation grid. Walls, water and directional currents have different costs.
const GRID=32;let NX,NY,NN,nav,navWet,navWX,navWY;
function setupGrid(){NX=Math.ceil(W/GRID);NY=Math.ceil(H/GRID);NN=NX*NY;nav=new Uint8Array(NN);navWet=new Uint8Array(NN);navWX=new Float32Array(NN);navWY=new Float32Array(NN);for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){let k=j*NX+i,x=(i+.5)*GRID,y=(j+.5)*GRID;nav[k]=!solid(x,y,0)?1:0;if(nav[k]){navWet[k]=water(x,y)?1:0;let w=windAt(x,y);if(w){navWX[k]=w.x;navWY[k]=w.y}}}}
function pos(n){return {x:(n%NX+.5)*GRID,y:(Math.floor(n/NX)+.5)*GRID}}
function nearNode(x,y){let i=clamp(Math.floor(x/GRID),0,NX-1),j=clamp(Math.floor(y/GRID),0,NY-1),n=j*NX+i;if(nav[n])return n;for(let r=1;r<=12;r++){let best=-1,m=Infinity;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;let a=i+dx,b=j+dy,k=b*NX+a;if(a<0||a>=NX||b<0||b>=NY||!nav[k])continue;let p=pos(k),d=dist(x,y,p.x,p.y);if(d<m){m=d;best=k}}if(best>=0)return best}return -1}
function findPath(x,y,tx,ty){let start=nearNode(x,y),goal=nearNode(tx,ty);if(start<0||goal<0)return [];if(start===goal)return [pos(goal)];let cost=new Float32Array(NN);cost.fill(Infinity);cost[start]=0;let came=new Int32Array(NN);came.fill(-1);let visited=new Uint8Array(NN),heap=[],gx=goal%NX,gy=Math.floor(goal/NX);
 const h=k=>Math.hypot(k%NX-gx,Math.floor(k/NX)-gy)*.7;
 function push(k,f){let i=heap.length;heap.push([k,f]);while(i>0){let p=(i-1)>>1;if(heap[p][1]<=f)break;heap[i]=heap[p];i=p;heap[i]=[k,f]}}
 function pop(){let root=heap[0],last=heap.pop();if(heap.length){let i=0;heap[0]=last;while(true){let l=i*2+1,r=l+1;if(l>=heap.length)break;let j=r<heap.length&&heap[r][1]<heap[l][1]?r:l;if(heap[i][1]<=heap[j][1])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j}}return root[0]}
 push(start,h(start));let directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 for(let iter=0;heap.length&&iter<10000;iter++){let n=pop();if(visited[n])continue;visited[n]=1;if(n===goal){let out=[];while(n!==start&&n>=0){out.push(pos(n));n=came[n]}return out.reverse()}let i=n%NX,j=Math.floor(n/NX);
 for(let [dx,dy] of directions){let a=i+dx,b=j+dy,k=b*NX+a;if(a<0||a>=NX||b<0||b>=NY||!nav[k]||visited[k])continue;if(dx&&dy&&(!nav[j*NX+a]||!nav[b*NX+i]))continue;let l=Math.hypot(dx,dy),w=(navWX[k]*dx+navWY[k]*dy)/l,coef=(navWet[k]?7.8:1)*(w>.4?.74:w<-.4?1.9:1),nc=cost[n]+l*coef;if(nc<cost[k]){cost[k]=nc;came[k]=n;push(k,nc+h(k))}}}return []}
function nearestOpen(x,y){if(!solid(x,y,0))return {x,y};let n=nearNode(x,y);return n>=0?pos(n):{x:rooms[Math.floor(rooms.length/2)].x,y:rooms[Math.floor(rooms.length/2)].y}}
function drySpawn(x,y){if(!solid(x,y,0)&&!water(x,y))return{x,y};for(let rad=16;rad<205;rad+=12)for(let i=0;i<20;i++){let a=i*Math.PI/10,xx=x+Math.cos(a)*rad,yy=y+Math.sin(a)*rad;if(!solid(xx,yy,0)&&!water(xx,yy))return{x:xx,y:yy}}return nearestOpen(x,y)}
function player(id,x,y,c){return {id,name:id===0?'You':c.name,bot:id!==0,x,y,c,vx:0,vy:0,z:0,vz:0,dirx:1,diry:0,stamina:100,dive:0,stun:0,cd:0,boost:0,immune:0,tagLock:0,infected:false,chase:0,crown:0,survival:0,tags:0,near:0,dives:0,points:0,risk:0,targetId:-1,walk:0,step:0,groundX:x,groundY:y,aiWait:0,aiPath:[],goal:null,seenThreat:null,seenAt:-999,huntId:null,nearCd:0,trail:0,roomLast:-1,goalAge:0}}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function spawnGroup(count,last=-1){
 let anchor=pick(Math.random,rooms.filter(r=>r.id!==last)),used=new Set(),chosen=[];
 // Dry, distinct chambers. Maximin sampling gives each player room to react.
 let samples=rooms.map(r=>{let candidates=[];for(let n=0;n<90;n++){let a=Math.random()*Math.PI*2,rad=Math.sqrt(Math.random())*Math.min(r.rx,r.ry)*.57,x=r.x+Math.cos(a)*rad,y=r.y+Math.sin(a)*rad;if(!solid(x,y,0)&&!water(x,y)&&inside(x+18,y)&&inside(x-18,y)&&inside(x,y+18)&&inside(x,y-18))candidates.push({x,y,room:r.id})}return candidates.length?candidates:[{...drySpawn(r.x,r.y),room:r.id}]});
 let first=pick(Math.random,samples[anchor.id]);chosen.push(first);used.add(first.room);
 let range=mapSize==='large'?(count<=2?1150:count<=4?1550:2300):mapSize==='medium'?(count<=2?980:count<=4?1250:1800):(count<=2?760:1100);
 for(let i=1;i<count;i++){let best=null,bestScore=-Infinity;for(let r of rooms){if(used.has(r.id))continue;let roomDistance=dist(anchor.x,anchor.y,r.x,r.y),penalty=Math.max(0,roomDistance-range)*1.55;for(let q of samples[r.id]){let d=Math.min(...chosen.map(p=>dist(q.x,q.y,p.x,p.y))),score=d-penalty+Math.random()*22;if(score>bestScore){bestScore=score;best=q}}}
  if(!best)best={...drySpawn(rooms[i%rooms.length].x,rooms[i%rooms.length].y),room:i%rooms.length};chosen.push(best);used.add(best.room);}
 return {positions:shuffle(chosen),anchor:anchor.id};
}

class MatchRules {
 assignTargets(){let ids=this.players.map(p=>p.id),cycle=shuffle(ids),old=this.players.map(p=>p.targetId);
  if(ids.length>2&&old.every(v=>v>=0)){for(let tries=0;tries<45;tries++){cycle=shuffle(ids);if(cycle.every((id,i)=>old[id]!==cycle[(i+1)%cycle.length]))break;}
   if(!cycle.every((id,i)=>old[id]!==cycle[(i+1)%cycle.length])){cycle=[0];while(cycle.length<ids.length){let next=ids.find(id=>old[id]===cycle[cycle.length-1]&&!cycle.includes(id));if(next===undefined){cycle=shuffle(ids);break}cycle.push(next);}}}
  for(let i=0;i<cycle.length;i++)this.players[cycle[i]].targetId=cycle[(i+1)%cycle.length];
 }
 isHunter(p){if(!p)return false;let mode=this.config.mode;return mode==='hunt'?true:mode==='infection'?p.infected:mode==='crown'?p.id!==this.crown:mode==='classic'?this.chasers.has(p.id):p.id===this.it}
 isTarget(p){return p&&!this.isHunter(p)}
 targetsFor(p){if(!p)return [];if(this.config.mode==='hunt')return this.players.filter(q=>q.id===p.targetId);if(!this.isHunter(p))return [];return this.players.filter(q=>q!==p&&this.isTarget(q))}
 huntersFor(p){if(this.config.mode==='hunt')return this.players.filter(q=>q.targetId===p.id);if(this.isHunter(p))return [];return this.players.filter(q=>q!==p&&this.isHunter(q))}
 canTag(a,b){return !!a&&!!b&&a!==b&&(this.config.mode==='hunt'?a.targetId===b.id:this.isHunter(a)&&this.isTarget(b))}
 visible(p,o){let hw=VW/ZOOM/2,hh=VH/ZOOM/2,cx=clamp(p.x,hw,W-hw),cy=clamp(p.y,hh,H-hh);return Math.abs(o.x-cx)<=hw+10&&Math.abs(o.y-cy)<=hh+10}
 chooseGoal(p,target){let q=nearestOpen(target.x,target.y);p.goal=q;p.goalAge=0;p.aiPath=direct(p.x,p.y,q.x,q.y,0)?[]:findPath(p.x,p.y,q.x,q.y)}
 wanderGoal(p){
  let candidates=rooms.filter(r=>r.id!==p.roomLast&&dist(p.x,p.y,r.x,r.y)>160&&dist(p.x,p.y,r.x,r.y)<900);if(!candidates.length)candidates=rooms;
  let r=pick(Math.random,candidates),x=r.x+(Math.random()-.5)*r.rx*.5,y=r.y+(Math.random()-.5)*r.ry*.5;p.roomLast=r.id;this.chooseGoal(p,{x,y});
 }
 escapeGoal(p,threat){
  // Only observed chasers (or the last observed position) influence this decision.
  let best=-Infinity,chosen=null,td=dist(p.x,p.y,threat.x,threat.y),len=td<170?180:300;
  let cand=[];for(let i=0;i<18;i++){let a=i*Math.PI/9;for(let rr of [len*.55,len,420])cand.push({x:p.x+Math.cos(a)*rr,y:p.y+Math.sin(a)*rr})}
  for(let r of rooms)if(dist(p.x,p.y,r.x,r.y)<780)cand.push({x:r.x,y:r.y});
  for(let q of cand){if(solid(q.x,q.y,0)||water(q.x,q.y))continue;let d=dist(p.x,p.y,q.x,q.y),dd=dist(threat.x,threat.y,q.x,q.y),directPath=direct(p.x,p.y,q.x,q.y);if(td<180&&!directPath)continue;
   let angle=((q.x-p.x)*(p.x-threat.x)+(q.y-p.y)*(p.y-threat.y))/(Math.max(d,1)*Math.max(td,1));let score=dd-d*.34+angle*75+(directPath?30:0)+Math.random()*16;
   // Prefer paths that keep distance from the last seen threat, not paths through it.
   if(directPath&&segment(threat.x,threat.y,[p.x,p.y],[q.x,q.y])<80)score-=100;
   if(score>best){best=score;chosen=q}
  }
  if(chosen)this.chooseGoal(p,chosen);else this.wanderGoal(p);
 }
 brain(p,dt){
  let diff=this.config.difficulty,react={easy:.59,normal:.33,hard:.19}[diff];p.aiWait-=dt;p.goalAge+=dt;
  let visibleHunters=this.huntersFor(p).filter(o=>this.visible(p,o));visibleHunters.sort((a,b)=>dist(p.x,p.y,a.x,a.y)-dist(p.x,p.y,b.x,b.y));let threat=null;
  if(visibleHunters.length){let q=visibleHunters[0];p.seenThreat={id:q.id,x:q.x,y:q.y,vx:q.vx,vy:q.vy};p.seenAt=this.matchClock;threat=p.seenThreat}
  else if(this.matchClock-p.seenAt<2.3&&p.seenThreat&&this.canTag(this.players[p.seenThreat.id],p))threat=p.seenThreat;
  let targets=this.targetsFor(p),danger=threat?dist(p.x,p.y,threat.x,threat.y):Infinity;
  // Hunt players balance pursuit and evasion. The hunter's hidden location is never used.
  let hunt=targets.length>0&&!(this.config.mode==='hunt'&&danger<158),target=null;
  if(hunt){let visible=targets.filter(o=>this.visible(p,o)&&o.immune<.55);visible.sort((a,b)=>dist(p.x,p.y,a.x,a.y)-dist(p.x,p.y,b.x,b.y));target=visible[0]??null;
   if(!target){let known=targets.slice();known.sort((a,b)=>dist(p.x,p.y,a.x,a.y)-dist(p.x,p.y,b.x,b.y));target=known[0]??null;} // chasers have these target positions on their minimap
  }
  if(p.aiWait<=0||!p.goal){p.aiWait=react*(.82+Math.random()*.36);
   if(hunt&&target){let lead=this.visible(p,target)?diff==='hard'?.20:diff==='normal'?.10:.02:0;this.chooseGoal(p,{x:target.x+target.vx*lead,y:target.y+target.vy*lead});p.huntId=target.id;}
   else if(threat){
    if(this.config.mode==='classic'&&danger>145&&danger<285&&this.matchClock-p.seenAt<.3){let best=-Infinity,chosen=null,ideal=diff==='hard'?150:diff==='normal'?185:215;for(let i=0;i<14;i++){let a=i*Math.PI/7,x=p.x+Math.cos(a)*105,y=p.y+Math.sin(a)*105;if(solid(x,y,0)||water(x,y)||!direct(p.x,p.y,x,y))continue;let d=dist(x,y,threat.x,threat.y);if(d<115)continue;let score=-Math.abs(d-ideal)+(Math.random()*15);if(score>best){best=score;chosen={x,y}}}if(chosen)this.chooseGoal(p,chosen);else this.escapeGoal(p,threat)}
    else this.escapeGoal(p,threat)
   }
   else if(!p.goal||dist(p.x,p.y,p.goal.x,p.goal.y)<70||p.goalAge>5.5||Math.random()<.12)this.wanderGoal(p);
  }
  while(p.aiPath.length&&dist(p.x,p.y,p.aiPath[0].x,p.aiPath[0].y)<20)p.aiPath.shift();
  if(p.aiPath.length>1&&direct(p.x,p.y,p.aiPath[1].x,p.aiPath[1].y))p.aiPath.shift();
  let q=p.aiPath[0]??p.goal??{x:p.x,y:p.y},dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;
  if(solid(p.x+dx*25,p.y+dy*25,p.z)){let best=-Infinity,ux=dx,uy=dy;for(let a=0;a<16;a++){let x=Math.cos(a*Math.PI/8),y=Math.sin(a*Math.PI/8);if(solid(p.x+x*28,p.y+y*28,p.z))continue;let score=x*dx+y*dy;if(threat&&danger<190)score+=(dist(p.x+x*65,p.y+y*65,threat.x,threat.y)-danger)/100;if(score>best){best=score;ux=x;uy=y}}if(best>-Infinity){dx=ux;dy=uy}}
  let wetAhead=water(p.x+dx*57,p.y+dy*57)||water(p.x,p.y),lowAhead=solid(p.x+dx*20,p.y+dy*20,0)&&!solid(p.x+dx*20,p.y+dy*20,20),jump=p.z===0&&p.stamina>=18&&(lowAhead||wetAhead&&direct(p.x,p.y,p.x+dx*125,p.y+dy*125,22));
  let td=target?dist(p.x,p.y,target.x,target.y):Infinity,dive=p.cd<=0&&p.stamina>=35&&p.z===0&&direct(p.x,p.y,p.x+dx*154,p.y+dy*154,18)&&(hunt?td>45&&td<125:danger<120)&&Math.random()<dt*({easy:1.6,normal:4.1,hard:7}[diff]);
  return {x:dx,y:dy,jump,dive}
 }
 move(p,input,dt){let wasStun=p.stun>0;p.cd=Math.max(0,p.cd-dt);p.stun=Math.max(0,p.stun-dt);p.boost=Math.max(0,p.boost-dt);p.immune=Math.max(0,p.immune-dt);p.tagLock=Math.max(0,p.tagLock-dt);p.nearCd=Math.max(0,p.nearCd-dt);p.trail-=dt;
  let mx=input.x,my=input.y,mag=Math.hypot(mx,my);if(mag>1){mx/=mag;my/=mag}if(mag>.06&&p.dive<=0&&p.stun<=0){p.dirx=mx;p.diry=my}
  let wet=water(p.x,p.y)&&p.z<=0;
  if(input.jump&&p.z<=0&&p.stun<=0&&p.dive<=0&&p.stamina>=15){p.stamina-=15;p.vz=355;p.z=.1;this.emit(p.x,p.y,wet?'water':'land',wet?19:9);this.motionEvent(p,'jump')}
  if(input.dive&&p.cd<=0&&p.stun<=0&&p.dive<=0&&p.stamina>=32){p.stamina-=32;p.dives++;p.dive=.31;p.cd=1.5;p.vz=190;p.z=Math.max(p.z,1);p.vx=p.dirx*585;p.vy=p.diry*585;this.emit(p.x,p.y,'dive',24,1.4,p.c.light);this.motionEvent(p,'dive')}
  if(p.dive>0){p.dive-=dt;p.vx=p.dirx*580;p.vy=p.diry*580;if(p.dive<=0){p.stun=.37;p.vx*=.20;p.vy*=.20;this.emit(p.x,p.y,wet?'water':'land',12)}}
  else{
   let speed=wet?34:260;
   if(p.bot)speed*=({easy:.82,normal:.94,hard:1.04}[this.config.difficulty]);if(!wet&&this.isHunter(p)&&this.config.mode!=='hunt')speed*=1.10;if(!wet&&p.boost>0)speed*=1.43;
   let wind=windAt(p.x,p.y);if(wind&&!wet&&p.z<22){let dot=mx*wind.x+my*wind.y;speed*=dot>.15?1+dot*.48:dot<-.15?1+dot*.53:1;}
   if(p.stun>0)speed=0;
   let rate=p.stun>0?26:wet?20:mag>0?13:20;
   // Momentum gives short sharp turns a small cost without making movement mushy.
   p.vx=lerp(p.vx,mx*speed,1-Math.exp(-rate*dt));p.vy=lerp(p.vy,my*speed,1-Math.exp(-rate*dt));
  }
  if(p.dive<=0&&p.stun<=0&&p.z===0)p.stamina=Math.min(100,p.stamina+dt*(mag>0?17:25));
  if(p.z>0||p.vz>0){p.z+=p.vz*dt;p.vz-=1150*dt;if(p.z<=0){p.z=0;p.vz=0;if(solid(p.x,p.y,0)){let found=null;for(let n=5;n<=28;n+=5){let x=p.x+p.dirx*n,y=p.y+p.diry*n;if(!solid(x,y,0)){found={x,y};break}}if(found){p.x=found.x;p.y=found.y}else{p.x=p.groundX;p.y=p.groundY;p.vx=0;p.vy=0}}
    this.emit(p.x,p.y,water(p.x,p.y)?'water':'land',p.dive>0?18:10);this.motionEvent(p,water(p.x,p.y)?'splash':'land');
  }}
  // Substeps + axis sliding + tangent assistance. The sprite can overlap the lip of a wall.
  let n=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vy)*dt/5)),h=dt/n;for(let i=0;i<n;i++){let dx=p.vx*h,dy=p.vy*h,nx=p.x+dx,ny=p.y+dy;if(!solid(nx,ny,p.z)){p.x=nx;p.y=ny;continue}
   let moved=false;if(!solid(nx,p.y,p.z)){p.x=nx;moved=true}if(!solid(p.x,ny,p.z)){p.y=ny;moved=true}
   if(!moved&&Math.hypot(dx,dy)>.1){let a=Math.atan2(dy,dx),m=Math.hypot(dx,dy);for(let s of [1,-1,2,-2,3,-3]){let t=a+s*Math.PI/8,x=p.x+Math.cos(t)*m*.82,y=p.y+Math.sin(t)*m*.82;if(!solid(x,y,p.z)){p.x=x;p.y=y;moved=true;break}}}
   if(!moved){p.vx*=.68;p.vy*=.68;if(p.dive>0){p.dive=0;p.stun=.27;this.emit(p.x,p.y,'dust',10)}}
  }
  if(!solid(p.x,p.y,0)){p.groundX=p.x;p.groundY=p.y}
  let sp=Math.hypot(p.vx,p.vy),nowWet=water(p.x,p.y)&&p.z===0;p.walk+=sp*dt*.105;p.step-=dt;if(nowWet&&!p.wasWet){this.emit(p.x,p.y,'water',18,1.15);this.motionEvent(p,'splash')}p.wasWet=nowWet;if(p.step<=0&&sp>(nowWet?8:45)&&p.z===0){p.step=nowWet?.22:.13;this.emit(p.x,p.y,nowWet?'water':'dust',nowWet?9:2);if(nowWet)this.motionEvent(p,'splash')}
  if((p.dive>0||p.boost>0)&&p.trail<=0){p.trail=.035;this.trail(p)}
 }
 tag(hunter,target){
  if(!this.canTag(hunter,target)||target.immune>0||hunter.tagLock>0||this.huntReset>0)return false;
  let mode=this.config.mode;hunter.tags++;hunter.boost=Math.max(hunter.boost,1.15);hunter.immune=Math.max(hunter.immune,1.15);hunter.stamina=Math.min(100,hunter.stamina+14);target.tagLock=.35;target.aiWait=0;target.goal=null;target.aiPath=[];hunter.aiWait=0;hunter.goal=null;hunter.aiPath=[];
  if(mode==='hunt'){hunter.points++;this.huntReset=1.05;if(hunter.points>=this.config.pointGoal)this.huntWinner=hunter.id;}
  else if(mode==='classic'){target.points=Math.max(0,target.points-2);this.chasers.delete(hunter.id);this.chasers.add(target.id);target.risk=0;}
  else if(mode==='infection')target.infected=true;
  else if(mode==='crown'){this.crown=hunter.id;hunter.crown+=.01}
  else this.it=target.id;
  let x=(hunter.x+target.x)/2,y=(hunter.y+target.y)/2;this.emit(x,y,'tag',48,1.15,hunter.c.light);this.emit(x,y,'tag',27,1.0,target.c.light);this.emit(x,y,'tag',17,1.5,0xefe1bb);this.pairs.clear();
  this.tagEvent(hunter,target);
  if(mode==='infection'&&this.players.every(p=>p.infected))this.remaining=0;
  return true;
 }
 processTags(){
  let contacts=[];
  for(let h of this.players)for(let r of this.targetsFor(h)){if(!this.canTag(h,r))continue;let d=dist(h.x,h.y,r.x,r.y),dz=Math.abs(h.z-r.z);
   if(d<23&&dz<18&&r.immune<=0&&h.tagLock<=0&&direct(h.x,h.y,r.x,r.y,Math.min(h.z,r.z))){
    let dx=(r.x-h.x)/Math.max(d,1),dy=(r.y-h.y)/Math.max(d,1),closing=h.vx*dx+h.vy*dy;contacts.push({h,r,score:closing+(h.dive>0?55:0)-d*.25+Math.random()*10});continue;
   }
   let key=h.id+':'+r.id,old=this.pairs.get(key);if(r.immune>0||h.tagLock>0){this.pairs.delete(key);continue}
   if(d<48&&d>17&&r.nearCd<=0)this.pairs.set(key,{min:Math.min(d,old?.min??Infinity),time:this.matchClock});
   else if(old&&(d>=57||this.matchClock-old.time>1.25)){if(d>=57&&this.matchClock-old.time<1.25&&old.min<45&&r.nearCd<=0){r.nearCd=2.0;r.near++;r.stamina=Math.min(100,r.stamina+20);r.boost=Math.max(r.boost,1.4);this.emit(r.x,r.y,'near',24,1.3,r.c.light);this.emit(r.x,r.y,'boost',12,1.2,r.c.light);this.nearEvent(r)}this.pairs.delete(key)}
  }
  if(contacts.length){contacts.sort((a,b)=>b.score-a.score);this.tag(contacts[0].h,contacts[0].r)}
 }
 scoreProximity(dt){
  if(this.config.mode!=='classic')return;this.riskClock-=dt;
  if(this.riskClock<=0){this.riskClock=.14;for(let p of this.players){p.risk=0;if(this.isHunter(p))continue;let d=Infinity;for(let h of this.huntersFor(p)){let dd=dist(p.x,p.y,h.x,h.y);if(dd<260&&dd>23&&dd<d&&direct(p.x,p.y,h.x,h.y,20))d=dd;}if(d<260)p.risk=d<115?2.4:1.25;}}
  for(let p of this.players)if(!this.isHunter(p)&&p.risk>0)p.points+=p.risk*dt;
 }
}
