'use strict';
// Eight original, two-tone vector characters. One proportion rig, unique heads and outfits.
const ROSTER=[
 {name:'Bat',style:'Black bomber · violet wings',hex:'#b9a3e8',fur:'#6d5a95',shade:'#493d70',light:'#cfb9f2',coat:'#282936',coatShade:'#1e202b',accent:'#9672d1',trouser:'#30303c',shoe:'#151a21'},
 {name:'Axolotl',style:'Cream hoodie · rose gills',hex:'#f0a9c2',fur:'#f5c2d2',shade:'#d68da9',light:'#ffe1e9',coat:'#e9e3cb',coatShade:'#c4bda7',accent:'#d47b9f',trouser:'#535867',shoe:'#313741'},
 {name:'Wolf',style:'Varsity jacket · dark shades',hex:'#d9797b',fur:'#b5bdc2',shade:'#77848e',light:'#e2e5de',coat:'#9d414d',coatShade:'#702b39',accent:'#f1dfc2',trouser:'#303943',shoe:'#192229'},
 {name:'Gecko',style:'Retro tracksuit · headband',hex:'#a8d36e',fur:'#97bf5f',shade:'#62964a',light:'#d6e6a2',coat:'#3c855a',coatShade:'#2d6048',accent:'#efe8ce',trouser:'#37644d',shoe:'#263f37'},
 {name:'Rat',style:'Denim jacket · knit beanie',hex:'#81acd8',fur:'#a3a3aa',shade:'#71727c',light:'#e2d9d9',coat:'#527eab',coatShade:'#365a84',accent:'#e4c5a9',trouser:'#3f4450',shoe:'#252a32'},
 {name:'Raven',style:'Trench coat · gold frames',hex:'#e5cf77',fur:'#42474f',shade:'#252c35',light:'#7c858f',coat:'#494b50',coatShade:'#2c3038',accent:'#dfbf63',trouser:'#333840',shoe:'#181e24'},
 {name:'Armadillo',style:'Copper work jacket · rolled cuffs',hex:'#e59a54',fur:'#ca9465',shade:'#98613d',light:'#efc99e',coat:'#ab643b',coatShade:'#7e402a',accent:'#e6c3a0',trouser:'#4e4942',shoe:'#282a2b'},
 {name:'Mole',style:'Aviator jacket · amber goggles',hex:'#78cec5',fur:'#84736a',shade:'#514a48',light:'#c7bca9',coat:'#79543e',coatShade:'#523a2b',accent:'#7bcec1',trouser:'#45464a',shoe:'#272d30'}
].map((c,index)=>({...c,index,main:parseInt(c.hex.slice(1),16),light:parseInt(c.hex.slice(1),16),dark:parseInt(c.shade.slice(1),16)}));
const SKIN_W=96,SKIN_H=112,SKIN_ORIGIN=90/112;
const POSES=['idle','run0','run1','run2','run3','jump','dive','recover'];
const DIRECTIONS=['right','left','down','up'];
function renderCharacter(ctx,c,{direction='right',pose='idle',phase=0}={}){
 const back=direction==='up',front=direction==='down',side=!front&&!back,flip=direction==='left';
 const f=pose.startsWith('run')?+pose.at(-1):0,walk=pose.startsWith('run')?[0,5,0,-5][f]:0,jump=pose==='jump',dive=pose==='dive'||pose==='recover',crouch=pose==='recover';
 ctx.save();
 if(flip){ctx.translate(96,0);ctx.scale(-1,1)}
 if(dive){ctx.translate(48,76);ctx.rotate(side?(crouch?1.10:1.35):back?-.32:.32);ctx.scale(.82,crouch?.78:.84);ctx.translate(-48,-55)}
 else{ctx.translate(0,-(pose.startsWith('run')?Math.abs(walk)*.37:0)-(jump?2:0))}
 const poly=(pts,fill)=>{ctx.fillStyle=fill;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()};
 const rect=(x,y,w,h,r,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,Math.max(0,Math.min(r,w/2,h/2)));ctx.fill()};
 const ell=(x,y,rx,ry,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()};
 const curve=(pts,fill,width)=>{ctx.strokeStyle=fill;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]);ctx.stroke()};
 const faceX=side?4:0;
 // Species silhouettes behind the common rig.
 switch(c.index){
  case 0: // paired folded bat wings
    poly([[33,47],[15,51],[11,67],[23,61],[27,73],[38,66]],'#383147');
    poly([[62,47],[80,52],[85,66],[74,62],[68,72],[59,64]],'#383147');
    poly([[17,54],[28,56],[24,63]],'#766197');poly([[77,54],[68,56],[73,63]],'#766197');break;
  case 3: curve([[36,72],[27,79],[16,76],[12,67],[17,63]],c.shade,8);curve([[36,71],[26,76],[19,74],[15,67]],c.fur,5);break;
  case 4: curve([[36,75],[24,80],[13,77],[9,69],[15,64]],'#d8a6ad',5);curve([[35,74],[24,78],[14,76],[10,68]],'#f0bec7',2);break;
  case 5: poly([[39,62],[24,70],[19,83],[39,77]],'#252b34');poly([[56,63],[65,76],[77,83],[65,65]],'#252b34');break;
  case 6: ell(48,60,24,23,'#795139');ell(48,58,23,21,'#b77e4e');for(let y=41;y<78;y+=9){curve([[30,y],[42,y-3],[55,y-3],[67,y]],'#815036',2.8)}break;
 }
 // The animated arms and legs are consistent in size; no gameplay collision differences.
 const legL=walk,jleg=jump?4:0;
 const shoe=(x,dy)=>{rect(x-1,77+dy-jleg,11,11,3,c.trouser);rect(x-2,85+dy-jleg,13,5,2,c.shoe);rect(x-1,88+dy-jleg,12,2,1,'#151e22')};
 shoe(34,legL*.65);shoe(51,-legL*.65);
 // Arms, cuffs, hands.
 let sleeve=c.index===2?'#e0d5bd':c.coatShade;
 rect(25,51+walk*.6,13,23,6,sleeve);rect(61,51-walk*.6,12,23,6,sleeve);
 rect(27,68+walk*.6,10,7,3,c.fur);rect(61,68-walk*.6,10,7,3,c.fur);
 rect(26,64+walk*.6,11,5,2,c.index===6?'#c79b74':c.coatShade);rect(61,64-walk*.6,11,5,2,c.index===6?'#c79b74':c.coatShade);
 // Jacket and torso, asymmetric blocks for a screen-readable two-tone silhouette.
 if(c.index===5){poly([[34,47],[62,47],[70,80],[55,81],[48,74],[39,82],[27,80]],c.coatShade);poly([[34,46],[56,46],[60,72],[48,76],[33,75]],c.coat)}
 else{poly([[32,49],[41,46],[56,46],[66,51],[64,77],[33,77]],c.coatShade);poly([[32,49],[41,46],[55,46],[60,52],[58,75],[33,75]],c.coat)}
 if(back){
   if(c.index===0)poly([[39,58],[48,53],[57,58],[54,65],[42,65]],c.accent);
   if(c.index===1){ell(48,51,15,6,'#d5cdb4');poly([[39,49],[57,49],[52,57],[44,57]],'#b7b29f')}
   if(c.index===2)rect(37,54,22,5,c.index===2?1:2,'#e2d4bb');
   if(c.index===3){rect(35,51,4,23,1,c.accent);rect(56,51,4,23,1,c.accent)}
   if(c.index===6){ell(48,61,19,18,'#b67f50');for(let y=48;y<77;y+=7)curve([[32,y],[48,y-3],[64,y]],'#805132',2)}
   if(c.index===7)rect(41,57,14,6,1,c.accent);
 }else{
   if(c.index===1){poly([[38,52],[58,52],[48,62]],'#ccc2a8');rect(39,65,18,6,3,'#cfc5ac');rect(44,54,2,6,1,'#877f73');rect(51,54,2,7,1,'#877f73')}
   else if(c.index===3){rect(36,52,5,23,1,'#ebead4');rect(55,52,3,23,1,'#d4e2b7');rect(47,50,2,25,1,'#bdc9b4')}
   else{poly([[35,49],[43,52],[48,59],[48,50]],c.accent);poly([[61,49],[54,52],[48,59],[48,50]],c.accent);rect(47,58,2,17,1,c.accent);rect(36,64,8,2,1,c.coatShade);rect(53,64,8,2,1,c.coatShade)}
   if(c.index===2)rect(53,55,6,5,1,'#e1d4ba');
   if(c.index===4){rect(35,57,8,5,1,'#365a84');rect(54,57,7,5,1,'#365a84');rect(47,62,2,2,1,'#e9c198')}
   if(c.index===5){poly([[33,49],[43,54],[48,65],[37,61]],'#5c5e62');poly([[63,49],[54,54],[48,65],[58,61]],'#343a42');rect(43,50,11,4,2,'#d9b655')}
   if(c.index===7){poly([[30,49],[40,47],[48,54],[38,59]],'#d4c8ac');poly([[66,49],[57,47],[48,54],[59,59]],'#bfb093')}
 }
 // HEADS: intentionally separate silhouette construction and details, no shared face stamp.
 switch(c.index){
  case 0: { // angular bat, big ears and a bomber
    poly([[30,29],[21,5],[37,14],[43,26]],c.shade);poly([[56,25],[70,5],[75,29],[63,31]],c.shade);
    poly([[29,23],[25,12],[35,17],[39,26]],'#b49ac9');poly([[62,23],[69,12],[71,24]],'#b49ac9');
    poly([[26,29],[37,19],[59,19],[71,30],[68,43],[58,49],[37,48],[28,41]],c.shade);
    poly([[26,29],[37,19],[56,19],[65,28],[63,42],[55,46],[36,46],[28,41]],c.fur);
    if(!back){rect(36+faceX,33,8,5,2,'#f0e6c7');rect(52+faceX,33,8,5,2,'#f0e6c7');rect(40+faceX,34,3,4,1,'#20252d');rect(56+faceX,34,3,4,1,'#20252d');poly([[47+faceX,39],[53+faceX,39],[50+faceX,43]],'#342d47');rect(43+faceX,45,3,3,1,'#f4eee5');rect(53+faceX,45,3,3,1,'#f4eee5')}
    ell(68,27,2,3,'#e6d9bb');break;
  }
  case 1: { // frilled axolotl
    for(let j=0;j<3;j++){let y=23+j*9;poly([[32,y],[18,y-7],[11,y-5],[16,y+3],[30,y+6]],'#d485a7');poly([[64,y],[78,y-7],[85,y-5],[80,y+3],[66,y+6]],'#d485a7');poly([[29,y+1],[15,y-4],[18,y+2]],'#f2a8c5');poly([[67,y+1],[81,y-4],[78,y+2]],'#f2a8c5')}
    rect(27,18,43,31,14,c.shade);rect(27,17,39,29,13,c.fur);
    if(!back){ell(37+faceX,32,3.8,4.2,'#3a3542');ell(55+faceX,32,3.8,4.2,'#3a3542');rect(43+faceX,39,7,2,1,'#a86286');ell(31+faceX,38,4,2,'#e79db7');ell(64+faceX,38,4,2,'#d98ead')}
    break;
  }
  case 2: { // wolf, swept silhouette and varsity sunglasses
    poly([[28,30],[25,7],[42,22]],'#818e97');poly([[56,22],[71,8],[71,31]],'#707d89');
    poly([[30,23],[31,13],[39,23]],'#d3c3bf');poly([[62,24],[67,14],[68,26]],'#d3c3bf');
    poly([[26,28],[36,20],[58,19],[71,28],[76,39],[61,49],[38,48],[25,39]],c.shade);
    poly([[26,28],[36,20],[55,19],[65,27],[62,39],[57,46],[36,46],[25,39]],c.fur);
    if(!back){poly([[40+faceX,37],[58+faceX,36],[70+faceX,42],[60+faceX,49],[43+faceX,45]],'#e0ddd4');poly([[64+faceX,38],[71+faceX,39],[69+faceX,43],[65+faceX,43]],'#30363e');rect(31+faceX,28,36,9,2,'#283339');rect(35+faceX,29,10,2,1,'#747a7a');rect(54+faceX,29,9,2,1,'#747a7a')}
    else poly([[40,23],[54,23],[60,42],[48,47],[36,42]],'#9aa4aa');break;
  }
  case 3: { // gecko
    ell(34,23,11,11,c.shade);ell(62,23,11,11,c.shade);ell(34,23,10,10,c.fur);ell(62,23,10,10,c.fur);
    rect(25,24,48,26,11,c.shade);rect(25,23,44,24,11,c.fur);
    rect(26,18,44,6,2,'#e5ead7');poly([[67,18],[76,14],[74,22],[70,24]],'#e5ead7');
    if(!back){ell(34+faceX,26,4.3,5.8,'#efe5be');ell(59+faceX,26,4.3,5.8,'#efe5be');rect(35+faceX,23,2,6,1,'#284139');rect(60+faceX,23,2,6,1,'#284139');poly([[39+faceX,38],[66+faceX,37],[68+faceX,44],[45+faceX,46],[36+faceX,43]],'#b8d68a');rect(58+faceX,40,2,2,1,'#4f7543');rect(65+faceX,40,2,2,1,'#4f7543');}
    else for(let k=0;k<3;k++)ell(40+k*8,34+k%2*6,3,2,'#78a153');break;
  }
  case 4: { // rat, round ears + cuffed beanie
    ell(29,22,12,12,c.shade);ell(66,22,12,12,c.shade);ell(29,21,8,8,'#d5a2ae');ell(66,21,8,8,'#d5a2ae');
    poly([[28,28],[37,19],[62,21],[72,33],[75,41],[61,49],[37,47],[28,39]],c.shade);
    poly([[28,28],[37,19],[58,21],[64,32],[59,43],[38,47],[28,39]],c.fur);
    if(!back){poly([[47+faceX,35],[61+faceX,34],[73+faceX,41],[59+faceX,47],[43+faceX,43]],'#c8c4c3');ell(72+faceX,40,4,3,'#534c55');ell(39+faceX,33,3,4,'#282c34');ell(57+faceX,33,3,4,'#282c34');rect(43+faceX,44,3,4,1,'#e3dfd7')}
    rect(27,10,43,18,9,'#323641');rect(27,21,43,7,2,'#20262e');rect(33,14,3,7,1,'#454a53');rect(40,12,3,9,1,'#454a53');rect(48,12,3,9,1,'#454a53');rect(58,14,3,7,1,'#454a53');break;
  }
  case 5: { // raven, asymmetric feathered crown and yellow-gold glasses
    poly([[29,32],[25,20],[36,18],[39,8],[46,17],[54,10],[56,19],[66,17],[71,27],[69,44],[58,48],[38,48],[28,40]],c.shade);
    poly([[29,32],[25,20],[36,18],[39,8],[46,17],[54,10],[56,19],[64,19],[65,30],[61,42],[51,47],[38,48],[28,40]],c.fur);
    if(!back){poly([[43+faceX,36],[62+faceX,31],[78+faceX,40],[64+faceX,47],[48+faceX,44]],'#bda050');poly([[43+faceX,36],[62+faceX,31],[77+faceX,40],[56+faceX,40]],'#e2c365');for(let xx of [37+faceX,57+faceX]){ell(xx,30,8,8,'#d4b860');ell(xx,30,6,6,'#293139');ell(xx+1,29,2,2,'#e7ddc0')}rect(45+faceX,28,5,2,1,'#d4b860')}
    else poly([[31,22],[42,19],[54,19],[62,23],[49,29]],'#59616b');break;
  }
  case 6: { // armadillo, long striped ears and shell
    poly([[29,28],[27,7],[37,9],[43,26]],c.shade);poly([[55,24],[64,7],[73,11],[70,30]],c.shade);
    poly([[33,23],[31,13],[36,14],[39,26]],'#e2b7a1');poly([[62,24],[66,13],[70,15],[67,26]],'#e2b7a1');
    poly([[26,28],[38,20],[58,21],[69,28],[79,40],[64,48],[39,49],[26,41]],c.shade);
    poly([[26,28],[38,20],[54,21],[62,28],[64,42],[39,47],[26,41]],c.fur);
    for(let j=0;j<3;j++)curve([[34,23+j*5],[44,25+j*4],[57,25+j*4]],'#a36f46',1.8);
    if(!back){poly([[44+faceX,35],[61+faceX,33],[79+faceX,40],[61+faceX,47],[43+faceX,43]],'#e8ba91');ell(76+faceX,39,3.6,3,'#523d36');ell(38+faceX,33,3,4,'#382c2c');ell(58+faceX,33,3,4,'#382c2c')}
    break;
  }
  case 7: { // mole, broad muzzle, aviator cap and orange goggles
    rect(27,18,42,32,14,c.shade);rect(27,18,38,29,13,c.fur);rect(26,19,43,10,4,'#543b31');rect(24,24,8,16,4,'#563e32');rect(65,24,8,16,4,'#563e32');
    if(!back){ell(49+faceX,41,13,8,'#c7af96');ell(50+faceX,38,6,4,'#b77c70');rect(30+faceX,25,35,12,5,'#be7838');rect(32+faceX,27,14,8,3,'#e8a85e');rect(49+faceX,27,14,8,3,'#bd7a39');rect(35+faceX,28,7,2,1,'#f8d3a0');rect(51+faceX,28,7,2,1,'#eec48b')}
    else rect(26,25,43,5,2,'#bc803e');break;
  }
 }
 ctx.restore();
}
function renderPortrait(canvas,c){let ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save();let s=Math.min(canvas.width/SKIN_W,canvas.height/SKIN_H);ctx.translate((canvas.width-SKIN_W*s)/2,(canvas.height-SKIN_H*s)/2);ctx.scale(s,s);renderCharacter(ctx,c,{direction:'right'});ctx.restore()}
function makeCharacterTextures(scene){for(let c of ROSTER){let key='runner-'+c.index;if(scene.textures.exists(key))continue;let t=scene.textures.createCanvas(key,SKIN_W*POSES.length,SKIN_H*DIRECTIONS.length),ctx=t.getContext();for(let [row,direction] of DIRECTIONS.entries())for(let [col,pose] of POSES.entries()){ctx.save();ctx.translate(col*SKIN_W,row*SKIN_H);ctx.beginPath();ctx.rect(0,0,SKIN_W,SKIN_H);ctx.clip();renderCharacter(ctx,c,{direction,pose});ctx.restore();t.add(direction+'-'+pose,0,col*SKIN_W,row*SKIN_H,SKIN_W,SKIN_H)}t.refresh()}}
