'use strict';
let W=3264,H=2304; const VW=1280,VH=800,ZOOM=1.88;
const $=id=>document.getElementById(id),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*t,dist=(a,b,c,d)=>Math.hypot(a-c,b-d),pick=(r,a)=>a[Math.floor(r()*a.length)];
function random(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}}
const largeRooms=[
 [300,285,203,157],[920,280,190,129],[1545,310,235,168],[2190,265,195,144],[2920,315,202,161],
 [360,845,235,170],[1015,880,206,165],[1600,840,220,157],[2220,875,218,163],[2875,865,245,169],
 [285,1440,196,171],[905,1460,235,160],[1575,1430,211,181],[2235,1450,248,167],[2920,1430,197,162],
 [340,2010,214,158],[975,1980,220,161],[1625,2010,237,173],[2260,2020,190,142],[2900,2000,220,155]
];
const largeLinks=[
 [0,1,62,[[548,211],[673,281]]],[1,2,57,[[1180,348],[1280,305]]],[2,3,60,[[1835,228],[1950,240]]],[3,4,62,[[2445,335],[2610,357]],-1],
 [5,6,64,[[681,765],[790,825]],1],[6,7,53,[[1250,959],[1370,939]]],[7,8,64,[[1840,750],[1964,839]]],[8,9,62,[[2500,967],[2630,965]]],
 [10,11,58,[[544,1474],[647,1414]],1],[11,12,61,[[1188,1375],[1320,1480]]],[12,13,66,[[1860,1480],[1980,1390]]],[13,14,62,[[2526,1536],[2680,1448]]],
 [15,16,62,[[585,1941],[736,2013]]],[16,17,62,[[1253,2091],[1400,2045]],1],[17,18,57,[[1900,1927],[2042,1935]]],[18,19,63,[[2510,2098],[2650,2028]]],
 [0,5,70,[[207,507],[265,643]]],[1,6,58,[[990,474],[957,649]]],[2,7,66,[[1635,517],[1642,665]]],[3,8,60,[[2100,486],[2106,640]]],[4,9,59,[[3020,525],[2974,675]]],
 [5,10,61,[[242,1077],[239,1238]]],[6,11,67,[[1113,1105],[1010,1243]]],[7,12,65,[[1504,1070],[1520,1250]]],[8,13,64,[[2320,1086],[2340,1247]],1],[9,14,60,[[2797,1094],[2851,1253]]],
 [10,15,66,[[386,1662],[403,1808]]],[11,16,61,[[849,1682],[908,1845]]],[12,17,59,[[1652,1655],[1640,1838]]],[13,18,66,[[2140,1668],[2200,1840]]],[14,19,63,[[3000,1640],[2974,1808]]],
 [0,6,49,[[479,484],[632,586],[820,707]]],[5,11,53,[[601,1055],[758,1206]]],
 [7,13,51,[[1887,1042],[2000,1195]]],[12,18,52,[[1830,1690],[2020,1846]]],[14,18,52,[[2655,1650],[2460,1820]]],
 [11,17,51,[[1180,1670],[1410,1860]]]
];
// Independent layouts keep room/tunnel scale consistent rather than scaling players.
const layouts={
 large:{w:3264,h:2304,name:'The Deep',rooms:largeRooms,links:largeLinks,rivers:[[2,58,-1],[6,45,1],[12,49,-1],[18,43,1]]},
 medium:{w:2392,h:1704,name:'The Hollow',rooms:[
 [280,350,197,170],[840,250,211,153],[1450,350,238,175],[2080,260,200,150],
 [380,860,235,188],[1000,760,205,160],[1590,910,233,174],[2110,810,188,179],
 [270,1390,169,160],[835,1320,219,169],[1470,1400,218,169],[2085,1370,208,156]
 ],links:[
 [0,1,63,[[520,270],[665,250]]],[1,2,75,[[1100,280]]],[2,3,64,[[1770,318]]],
 [0,4,60,[[250,586]]],[1,5,67,[[923,495]],1],[2,6,73,[[1510,629]]],[3,7,59,[[2140,533]]],
 [4,5,76,[[690,845]]],[5,6,64,[[1260,840]],1],[6,7,63,[[1826,870]]],
 [4,8,58,[[315,1120]]],[5,9,68,[[866,1044]]],[6,10,69,[[1522,1150]]],[7,11,65,[[2160,1080]]],
 [8,9,65,[[530,1350]]],[9,10,63,[[1160,1373]]],[10,11,70,[[1810,1419]]],
 [0,5,50,[[560,560],[770,680]]],[6,11,59,[[1880,1115]]],[4,9,53,[[610,1090]]]
 ],rivers:[[2,49,-1],[9,45,1],[6,48,-1]]},
 small:{w:1664,h:1200,name:'The Grotto',rooms:[
 [260,270,172,142],[810,230,201,145],[1390,280,175,147],
 [245,880,176,154],[845,965,190,155],[1390,890,186,151],
 [565,570,160,140],[1100,575,174,145]
 ],links:[
 [0,1,65,[[510,206]]],[1,2,65,[[1100,225]]],[0,3,70,[[205,550]],1],[2,5,68,[[1480,580]]],
 [3,4,65,[[540,946]]],[4,5,69,[[1110,955]]],[0,6,63,[[411,416]]],[1,6,69,[[730,405]]],
 [1,7,58,[[975,410]]],[2,7,63,[[1260,427]]],[3,6,64,[[385,710]]],[4,6,66,[[710,770]]],
 [4,7,64,[[965,790]],-1],[5,7,66,[[1260,718]]],[6,7,78,[[835,570]]]
 ],rivers:[[1,43,-1],[4,46,1]]}
};
let mapSize='large',rooms=[],tunnels=[],creeks=[],bridges=[],MW,MH,mask,contours=[];
function smoothPoints(p){let a=[];for(let i=0;i<p.length-1;i++){let p0=p[Math.max(0,i-1)],p1=p[i],p2=p[i+1],p3=p[Math.min(p.length-1,i+2)];let steps=Math.max(3,Math.ceil(dist(...p1,...p2)/15));for(let j=0;j<steps;j++){let t=j/steps,k=t*t,h=k*t;a.push([0,1].map(d=>.5*((2*p1[d])+(-p0[d]+p2[d])*t+(2*p0[d]-5*p1[d]+4*p2[d]-p3[d])*k+(-p0[d]+3*p1[d]-3*p2[d]+p3[d])*h)))}}a.push(p.at(-1));return a}
function bridgeFor(c,coordinate,width=29){
 let i=1;while(i<c.p.length-1&&c.p[i][1]<coordinate)i++;
 let a=c.p[i-1],b=c.p[i],t=clamp((coordinate-a[1])/(b[1]-a[1]||1),0,1),x=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,span=c.w+23;
 let nx=-dy/l,ny=dx/l;return {a:[x-nx*span,y-ny*span],b:[x+nx*span,y+ny*span],w:width};
}
function configureMap(size='large'){
 mapSize=layouts[size]?size:'large';let layout=layouts[mapSize];W=layout.w;H=layout.h;
 rooms=layout.rooms.map(([x,y,rx,ry],id)=>({x,y,rx,ry,id}));
 tunnels=layout.links.map(([a,b,w,via,wind=0])=>({a,b,w:w+4,wind,p:smoothPoints([[rooms[a].x,rooms[a].y],...via,[rooms[b].x,rooms[b].y]])}));
 // Rivers occupy transverse cuts in large chambers; avoid long flooded tunnels.
 creeks=layout.rivers.map(([id,w,side])=>{let o=rooms[id],x=o.x+side*o.rx*.30,y=o.y,ry=o.ry+60;return {p:smoothPoints([[x+side*26,y-ry],[x-side*29,y-ry*.54],[x+side*6,y-ry*.04],[x-side*27,y+ry*.47],[x+side*32,y+ry]]),w,room:id}});
 for(let c of creeks){c.minX=Math.min(...c.p.map(p=>p[0]))-c.w;c.maxX=Math.max(...c.p.map(p=>p[0]))+c.w;c.minY=c.p[0][1]-c.w;c.maxY=c.p.at(-1)[1]+c.w;}
 bridges=creeks.map(c=>bridgeFor(c,rooms[c.room].y,27));
 MW=Math.ceil(W/CELL);MH=Math.ceil(H/CELL);mask=new Uint8Array(MW*MH);
 for(const o of rooms)stamp(o.x-o.rx-19,o.y-o.ry-19,o.x+o.rx+19,o.y+o.ry+19,(x,y)=>(1-Math.hypot((x-o.x)/o.rx,(y-o.y)/o.ry))*Math.min(o.rx,o.ry));
 for(const t of tunnels)for(let i=1;i<t.p.length;i++){let a=t.p[i-1],b=t.p[i],m=t.w+19;stamp(Math.min(a[0],b[0])-m,Math.min(a[1],b[1])-m,Math.max(a[0],b[0])+m,Math.max(a[1],b[1])+m,(x,y)=>t.w-segment(x,y,a,b));}
 rebuildObstacles();
 contours=floorContours();
}
function segment(x,y,a,b){let dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);return dist(x,y,a[0]+dx*t,a[1]+dy*t)}
const CELL=6;
function rag(x,y){return Math.sin(x*.045+y*.026)*5+Math.cos(x*.021-y*.043)*5.6+Math.sin(x*.108+y*.069)*2.3}
function stamp(x0,y0,x1,y1,field){
 for(let j=clamp(Math.floor(y0/CELL),0,MH-1);j<=clamp(Math.ceil(y1/CELL),0,MH-1);j++)for(let i=clamp(Math.floor(x0/CELL),0,MW-1);i<=clamp(Math.ceil(x1/CELL),0,MW-1);i++){
  let k=j*MW+i;if(mask[k])continue;let x=(i+.5)*CELL,y=(j+.5)*CELL;if(field(x,y)+rag(x,y)>0)mask[k]=1;
 }
}
function cell(i,j){return i>=0&&i<MW&&j>=0&&j<MH&&mask[j*MW+i]===1}
function inside(x,y){return cell(Math.floor(x/CELL),Math.floor(y/CELL))}
function onBridge(x,y){return bridges.some(b=>segment(x,y,b.a,b.b)<b.w)}
function riverDistance(x,y,c){let best=Infinity;for(let i=1;i<c.p.length;i++){let a=c.p[i-1],b=c.p[i];if(Math.abs(y-(a[1]+b[1])/2)>c.w+22||Math.abs(x-(a[0]+b[0])/2)>c.w+36)continue;best=Math.min(best,segment(x,y,a,b))}return best}
function water(x,y){for(let c of creeks){if(x<c.minX||x>c.maxX||y<c.minY||y>c.maxY)continue;if(riverDistance(x,y,c)<c.w&&!onBridge(x,y))return true}return false}
function windAt(x,y){for(let t of tunnels){if(!t.wind)continue;if(dist(x,y,rooms[t.a].x,rooms[t.a].y)<105||dist(x,y,rooms[t.b].x,rooms[t.b].y)<105)continue;for(let i=1;i<t.p.length;i++){let a=t.p[i-1],b=t.p[i];if(i===1&&dist(x,y,...a)<90||i===t.p.length-1&&dist(x,y,...b)<90)continue;if(segment(x,y,a,b)<t.w*.74){let dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);return {x:dx/d*t.wind,y:dy/d*t.wind}}}}return null}
const rocks=[],ridges=[],steppers=[];
function rebuildObstacles(){
 rocks.length=ridges.length=steppers.length=0;obstacleMap.clear();
 const roomRng=random(39217);
 for(let o of rooms){if(o.id%3===0){let a=roomRng()*2.7+.1,x=o.x+Math.cos(a)*o.rx*.64,y=o.y+Math.sin(a)*o.ry*.56;if(inside(x,y)&&!water(x,y))rocks.push({x,y,rx:25+roomRng()*11,ry:16+roomRng()*7});}}
 // Stepping stones are low obstacles, located away from bridges.
 for(let c of creeks){let o=rooms[c.room];for(let sign of [-1,1]){let y=o.y+sign*o.ry*.60,point=c.p.reduce((a,b)=>Math.abs(a[1]-y)<Math.abs(b[1]-y)?a:b);let x=point[0];if(inside(x,y)&&water(x,y))steppers.push({x,y,rx:15+roomRng()*4,ry:9+roomRng()*3});}}
 for(const o of [...rocks,...ridges,...steppers]){o.poly=rockPoly(o);o.low=!rocks.includes(o);o.kind='rock';let rad=Math.max(o.rx,o.ry)+18;for(let j=Math.floor((o.y-rad)/BIN);j<=Math.floor((o.y+rad)/BIN);j++)for(let i=Math.floor((o.x-rad)/BIN);i<=Math.floor((o.x+rad)/BIN);i++){let k=i+','+j;if(!obstacleMap.has(k))obstacleMap.set(k,[]);obstacleMap.get(k).push(o)}}
}
function ell(x,y,o,pad=0){return ((x-o.x)/(o.rx+pad))**2+((y-o.y)/(o.ry+pad))**2<1}
function rockPoly(o){const r=random(Math.round(o.x*139+o.y*17)),pts=[];for(let i=0;i<9;i++){let a=i*2*Math.PI/9,j=.90+r()*.16;pts.push([o.x+Math.cos(a)*o.rx*j,o.y+Math.sin(a)*o.ry*j]);}return pts}
const obstacleMap=new Map(),BIN=128;
function bins(x,y){return Math.floor(x/BIN)+','+Math.floor(y/BIN)}
function polyHit(x,y,o,pad=0){if(!ell(x,y,o,pad+6))return false;let pts=o.poly,n=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){let [a,b]=pts[i],[c,d]=pts[j];if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)n=!n;if(pad>0&&segment(x,y,pts[i],pts[j])<pad)return true;}return n}
function solid(x,y,z=0){
 // The foot is the collider, not the sprite silhouette. Allow minor decorative edge overlap.
 if(!inside(x,y))return true;let misses=0;for(let i=0;i<8;i++){let a=i*Math.PI/4;if(!inside(x+Math.cos(a)*4.2,y+Math.sin(a)*4.2))misses++;}if(misses>=4)return true;
 for(let o of obstacleMap.get(bins(x,y))||[]){if((!o.low||z<10)&&polyHit(x,y,o,2.1))return true;}
 return false;
}
function direct(x,y,tx,ty,z=0){let d=dist(x,y,tx,ty);for(let n=0;n<d;n+=12)if(solid(lerp(x,tx,n/d),lerp(y,ty,n/d),z))return false;return !solid(tx,ty,z)}
function floorContours(){const edges=new Map(),key=(x,y)=>y*(MW+1)+x,xy=k=>[k%(MW+1),Math.floor(k/(MW+1))];function edge(x1,y1,x2,y2){let a=key(x1,y1),b=key(x2,y2);if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b)}
 for(let j=0;j<MH;j++)for(let i=0;i<MW;i++)if(cell(i,j)){if(!cell(i,j-1))edge(i,j,i+1,j);if(!cell(i+1,j))edge(i+1,j,i+1,j+1);if(!cell(i,j+1))edge(i+1,j+1,i,j+1);if(!cell(i-1,j))edge(i,j+1,i,j)}
 let loops=[];while(edges.size){let first=edges.keys().next().value,cur=first,pts=[];for(let n=0;n<150000;n++){pts.push(xy(cur).map(v=>v*CELL));let list=edges.get(cur);if(!list?.length)break;let next=list.pop();if(!list.length)edges.delete(cur);cur=next;if(cur===first)break}if(pts.length>3&&cur===first)loops.push(pts)}return loops}

function mapPath(){let p=new Path2D();for(let pts of contours){let n=pts.length;let a=pts[n-1],b=pts[0];p.moveTo((a[0]+b[0])/2,(a[1]+b[1])/2);for(let i=0;i<n;i++){let a=pts[i],b=pts[(i+1)%n];p.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2)}p.closePath()}return p}
function path(ctx,pts,close=true){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(close)ctx.closePath()}
function ellipse(ctx,x,y,rx,ry,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function line(ctx,pts,color,width=1){path(ctx,pts,false);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
function gradient(ctx,x,y,r,c){let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c.replace(/,[^,]+\)$/ ,',0)'));ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function rockDraw(ctx,o,r,low=false){
 const {x,y,rx,ry}=o,foot=o.poly||rockPoly(o),h=low?3.5:6.5,upper=foot.map(([a,b])=>[a,b-h]);
 ellipse(ctx,x+3,y+5,rx+1,ry+1,'rgba(16,21,22,.24)');
 path(ctx,foot);ctx.fillStyle=low?'#4a514f':'#454b4b';ctx.fill();
 for(let i=0;i<foot.length;i++){let j=(i+1)%foot.length;path(ctx,[upper[i],upper[j],foot[j],foot[i]]);ctx.fillStyle=i<4?'#535c58':'#414948';ctx.fill();}
 path(ctx,upper);ctx.fillStyle=low?'#7a8177':'#69736e';ctx.fill();ctx.strokeStyle='#4c5652';ctx.lineWidth=1.2;ctx.stroke();
 line(ctx,upper.slice(4,8),low?'#969b8e':'#8a9387',1.3);
 let px=x-rx*.25,py=y-h-ry*.15;line(ctx,[[px,py],[px+rx*.38,py-ry*.2],[px+rx*.67,py+ry*.11]],'#515d5759',1);
}
function bridgeDraw(ctx,b){
 let dx=b.b[0]-b.a[0],dy=b.b[1]-b.a[1],l=Math.hypot(dx,dy),a=Math.atan2(dy,dx);ctx.save();ctx.translate(...b.a);ctx.rotate(a);
 ctx.fillStyle='#303a3d';ctx.fillRect(-5,-b.w-4,l+10,b.w*2+8);
 ctx.fillStyle='#797361';ctx.fillRect(-4,-b.w,l+8,b.w*2);
 for(let x=-2;x<l;x+=11){ctx.fillStyle=x%22===-2?'#958b75':'#88816e';ctx.fillRect(x,-b.w+1,9,b.w*2-2)}
 line(ctx,[[-4,-b.w],[l+4,-b.w]],'#b0a38a',1.5);line(ctx,[[-4,b.w],[l+4,b.w]],'#605a4d',1.5);ctx.restore();
}
function drawWind(ctx,t){
 if(!t.wind)return;let travelled=0,last=-100;for(let i=1;i<t.p.length;i++){let a=t.p[i-1],b=t.p[i],d=dist(...a,...b);travelled+=d;if(travelled-last<82)continue;let x=b[0],y=b[1],dx=(b[0]-a[0])/d*t.wind,dy=(b[1]-a[1])/d*t.wind;if(!inside(x,y)||water(x,y)||dist(x,y,rooms[t.a].x,rooms[t.a].y)<100||dist(x,y,rooms[t.b].x,rooms[t.b].y)<100)continue;last=travelled;line(ctx,[[x-dx*8-dy*8,y-dy*8+dx*8],[x+dx*7,y+dy*7],[x-dx*8+dy*8,y-dy*8-dx*8]],'#c5c5ad65',2.3);}
}
function paintRiver(ctx,c,r){
 // A soft wet bank and a dark channel, with subtle teal shoals; avoid stripes.
 line(ctx,c.p,'#43544d',(c.w+8)*2);
 line(ctx,c.p,'#6f9690',(c.w+2)*2);
 line(ctx,c.p,'#46777d',c.w*2);
 line(ctx,c.p,'#3c6a74',(c.w-10)*2);
 line(ctx,c.p,'#3a6570',(c.w-22)*2);
 // Contour-aligned shore foam and broken, flow-oriented ripple lines.
 for(let sign of [-1,1]){let pts=[];for(let i=0;i<c.p.length;i++){let p=c.p[i],a=c.p[Math.max(0,i-1)],b=c.p[Math.min(c.p.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,w=c.w-2+Math.sin(i*.8)*1.4;pts.push([p[0]-dy/d*w*sign,p[1]+dx/d*w*sign]);}line(ctx,pts,'#bed4c273',1.5);}
 for(let i=2;i<c.p.length-2;i+=2){let p=c.p[i],a=c.p[i-1],b=c.p[i+1],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;for(let n=0;n<3;n++){let o=(r()-.5)*(c.w-9)*2,x=p[0]-dy/d*o,y=p[1]+dx/d*o,l=5+r()*12;line(ctx,[[x-dx/d*l,y-dy/d*l],[x,y],[x+dx/d*l*.55,y+dy/d*l*.55]],pick(r,['#accccb38','#162f4243','#aac0b924']),.8+r()*.6)}}
}
function buildMap(scene){
 const t=scene.textures.createCanvas('terrain',W,H),ctx=t.getContext(),r=random(8832);
 ctx.fillStyle='#232b2e';ctx.fillRect(0,0,W,H);
 // Broad, restrained geological layers give the void a coherent silhouette without boulder clutter.
 // Low-contrast rock strata in the solid mass; irregular angular planes rather than repeated circles.
 for(let i=0;i<650;i++){let x=r()*W,y=r()*H;if(inside(x,y))continue;let rx=30+r()*90,ry=14+r()*44,n=5+Math.floor(r()*3),pts=[];for(let j=0;j<n;j++){let a=j*Math.PI*2/n,k=.68+r()*.32;pts.push([x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k])}path(ctx,pts);ctx.fillStyle=pick(r,['#273134','#253033','#20292c','#293335']);ctx.fill();}
 const fp=mapPath();ctx.lineJoin='round';ctx.lineCap='round';
 ctx.strokeStyle='#171f22';ctx.lineWidth=32;ctx.stroke(fp);
 ctx.strokeStyle='#374244';ctx.lineWidth=21;ctx.stroke(fp);
 ctx.strokeStyle='#495453';ctx.lineWidth=8;ctx.stroke(fp);
 ctx.save();ctx.clip(fp,'evenodd');
 ctx.fillStyle='#545f59';ctx.fillRect(0,0,W,H);
 for(let o of rooms){let palette=['rgba(151,151,123,0.16)','rgba(127,149,154,0.13)','rgba(151,125,105,0.11)','rgba(131,149,131,0.15)'];gradient(ctx,o.x,o.y,Math.max(o.rx,o.ry)*1.55,palette[o.id%4]);}
 // Very low contrast ground texture: visual clarity comes from shape and lighting, not decoration.
 for(let i=0;i<6900;i++){let x=r()*W,y=r()*H;if(!inside(x,y))continue;let sz=4+r()*16;ellipse(ctx,x,y,sz,sz*.42,pick(r,['#79857824','#424f4c28','#a2a69019','#3f4b4728']));}
 for(let i=0;i<15500;i++){let x=r()*W,y=r()*H;if(!inside(x,y))continue;ctx.fillStyle=pick(r,['#aab1a01f','#303f3d38','#75847630']);ctx.fillRect(Math.round(x),Math.round(y),1+r()*2.5,1+r()*1.8);}
 // Tunnels and chambers are readable at a glance. Streams are a desaturated blue-grey.
 for(let c of creeks)paintRiver(ctx,c,r);
 for(let b of bridges)bridgeDraw(ctx,b);for(let tu of tunnels)drawWind(ctx,tu);
 // Sparse floor scratches and pebbles are decoration only.
 for(let i=0;i<650;i++){let x=r()*W,y=r()*H;if(!inside(x,y)||water(x,y)||solid(x,y,0))continue;let a=r()*Math.PI*2,l=3+r()*9;line(ctx,[[x,y],[x+Math.cos(a)*l,y+Math.sin(a)*l*.6]],'#34454044',1);}
 for(let i=0;i<260;i++){let x=r()*W,y=r()*H;if(!inside(x,y)||water(x,y)||solid(x,y,0))continue;let sz=2+r()*4;ellipse(ctx,x,y+1,sz,1.5,'#3b4946');ellipse(ctx,x-1,y,sz*.8,1.2,'#78847c');}
 // An inner rim matches the actual traversable mask; no misleading protruding props.
 ctx.strokeStyle='#2c373653';ctx.lineWidth=12;ctx.stroke(fp);ctx.strokeStyle='#b7c0a535';ctx.lineWidth=2;ctx.stroke(fp);
 ctx.restore();t.refresh();
}
function makeProps(scene){
 scene.props=[];let props=[...rocks.map(o=>({o,kind:'rock'})),...ridges.map(o=>({o,kind:'low'})),...steppers.map(o=>({o,kind:'low'}))];
 props.forEach(({o,kind},i)=>{let extent=Math.ceil(o.rx+14),height=Math.ceil(o.ry+18),t=scene.textures.createCanvas('prop'+i,extent*2,height*2),ctx=t.getContext(),r=random(247+i*891);ctx.save();ctx.translate(extent-o.x,height-o.y);rockDraw(ctx,o,r,kind==='low');ctx.restore();t.refresh();let sprite=scene.add.image(o.x,o.y,'prop'+i).setDepth(100+o.y+o.ry*.55);scene.props.push({sprite,o,kind});});
}
function makeTextures(scene){
 const g=scene.textures.createCanvas('soft',64,64),c=g.getContext(),a=c.createRadialGradient(32,32,0,32,32,32);a.addColorStop(0,'rgba(242,232,204,.11)');a.addColorStop(1,'rgba(242,232,204,0)');c.fillStyle=a;c.fillRect(0,0,64,64);g.refresh();
}

configureMap();
