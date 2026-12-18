import * as T from "three";
import { PI, TAU, batches, joint, mat, put, shapes, tube, windClock } from "./visual.mjs";
import { curvedTileRoof } from "./garden-pavilion.mjs";
import { forgeWorkshopSurface, furnaceFire } from "./forge-materials.mjs";
import { fishingSkiff, pierPlanks } from "./pier-court.mjs";
import { clay } from "./region-scenery.mjs";
import { gorgeStone } from "./river-gorge.mjs";

const stone={finish:"stone"},wood={finish:"wood"},metal={finish:"metal"},glow={finish:"glow",shadow:false};
const brass="#d2a970",ink="#353c49",cedar="#81584b";
const tileBlue=["#517682","#233e4e","#84a49e"],tileClay=["#855556","#392f47","#ad8171"],tileJade=["#5f8076","#2f464d","#a1a894"];
const trim=["#755647","#c38b63","#413239"];

function shelter(parent,x,y,z,{roof=tileBlue,scale=1,turn=0,closed=false}={}){
  const house=joint(parent,x,y,z);
  house.rotation.y=turn;house.scale.setScalar(scale);
  const {add,flush}=batches(house);
  add("box",0,.10,0,6.75,.22,3.36,"#a29786",stone);
  add("box",0,.31,0,6.24,.23,3.06,"#937663",wood);
  for(const dx of [-2.75,0,2.75])for(const dz of [-1.37,1.37]){
    add("box",dx,.37,dz,.48,.24,.43,"#aa9985",stone);
    add("trunk",dx,1.63,dz,.28,2.58,.30,cedar,wood);
    add("box",dx,2.77,dz,.54,.22,.50,"#5d7e75",wood);
    add("box",dx,2.95,dz,.76,.15,.65,"#b18369",wood);
  }
  for(const side of [-1,1]){
    add("box",0,2.87,side*1.39,6.33,.25,.35,ink,wood);
    add("box",0,3.026,side*1.45,6.85,.10,.44,cedar,wood);
    for(let i=0;i<21;i++){
      add("box",(i-10)*.30,2.93,side*1.68,.19,.13,.51,i%3?"#577a71":"#ad805d",wood);
      add("jewel",(i-10)*.30,2.91,side*1.97,.072,.092,.038,brass,{shadow:false});
    }
  }
  if(closed){
    add("box",0,1.44,-1.39,5.82,2.2,.17,"#826e62",wood);
    for(const side of [-1,1]){
      add("box",side*1.39,1.47,1.281,2.63,1.78,.215,"#70534e",wood);
      add("box",side*1.39,1.52,1.404,2.36,1.24,.045,"#d8ab79",glow);
      for(let j=0;j<10;j++)add("box",side*1.39+(j-4.5)*.225,1.52,1.446,.034,1.24,.05,"#6b4d46",wood);
      for(const dy of [-.42,0,.42])add("box",side*1.39,1.52+dy,1.458,2.38,.043,.069,"#7c5751",wood);
    }
  }
  flush();
  curvedTileRoof(house,roof,trim,true);
  return house;
}

function wheel(root,x,y,z,r,angle){
  const anchor=joint(root,x,y,z);anchor.rotation.y=angle;
  const rotor=joint(anchor);
  const {add,flush}=batches(rotor);
  for(const dz of [-.205,.205]){
    add("ring",0,0,dz,r*2,r*2,1.55,"#7b5847",wood);
    add("ring",0,0,dz+(dz<0?-.062:.062),r*2.04,r*2.04,1.02,"#b28460",wood);
  }
  for(let i=0;i<14;i++){
    const a=TAU*i/14,s=Math.sin(a),c=Math.cos(a);
    add("box",s*r*.52,c*r*.52,0,r*.076,r*.91,.37,cedar,{...wood,tilt:-a});
    add("box",s*r,c*r,0,.45,r*.12,.79,i%2?"#ad7d58":"#795946",{...wood,tilt:-a});
    for(const side of [-1,1])add("jewel",s*r*.94,c*r*.94,side*.25,.058,.06,.05,brass,{shadow:false});
  }
  add("trunk",0,0,0,.32,.98,.32,ink,{...metal,pitch:PI*.5});
  flush();
  return rotor;
}

function hearth(root,x,y,z,width,deep,turn=0){
  const body=joint(root,x,y,z);
  body.rotation.y=turn;
  const brick="emberBrick",kiln=new T.Group();body.add(kiln);
  const {add,flush}=batches(kiln,finish=>finish===brick?forgeWorkshopSurface(brick):mat("#ffffff",finish));
  const shades=["#875e53","#745250","#9d705f","#634948"];
  const arch=.48*width;
  add("box",0,.13,-.18,width+.64,.33,deep+.79,"#746157",stone);
  add("box",0,.61,-deep*.51,width+.42,1.21,deep+.20,shades[1],{finish:brick});
  for(let layer=0;layer<3;layer++){
    for(let j=0;j<=10;j++){
      const a=j*PI/10;
      add("box",Math.cos(a)*arch,.66+Math.sin(a)*arch,-layer*deep*.27,.46,.47,deep*.34,shades[(j+layer)%4],{finish:brick,tilt:a-PI*.5});
    }
  }
  for(const side of [-1,1])for(let row=0;row<3;row++){
    add("box",side*arch,.21+row*.22,-.043,.47,.24,.54,shades[(row+side+4)%4],{finish:brick});
  }
  const fire=furnaceFire(windClock,{value:.82});
  fire.scale.set(width*.69,arch+.57,1);fire.position.set(0,.245,deep*.16);
  body.add(fire);
  for(let i=0;i<4;i++)add("box",width*.26,arch+.51+i*.41,-deep*.53,.61+i*.017,.43,.61,shades[i],{finish:brick});
  add("box",width*.26,arch+2.02,-deep*.53,.77,.177,.74,ink,stone);
  flush();
  return body;
}

function forge(root,add,height,rand,art){
  const x=-24.25,z=-21.45,y=height(x,z);
  shelter(root,x,y,z,{roof:tileClay,scale:.90,turn:.45,closed:true});
  hearth(root,-21.3,height(-21.3,-19.4),-19.4,2.43,2.15,.20);
  const r=1.72,rotor=wheel(root,-25.1,1.67,-19.05,r,1.49);
  for(const [px,pz] of [[-26.65,-19.88],[-24.02,-18.86]]){
    const by=height(px,pz);
    add("box",px,by+.66,pz,.48,1.64,.56,"#594d50",wood);
    add("box",px,by+.38,pz,.81,.32,.82,"#7a7472",stone);
  }
  for(let i=0;i<18;i++){
    const px=-29.5+(i%3)*.56,pz=-14.65+Math.floor(i/3)*.40,by=height(px,pz);
    add("rock",px,by+.095,pz,.28+rand()*.33,.21+rand()*.34,.51,"#604f52",stone);
    if(i%4===0)add("jewel",px,by+.26,pz,.146,.104,.166,"#e08c59",glow);
  }
  for(const [px,pz] of [[-30.8,-14.8],[-29.5,-20.3],[-24.8,-23.05],[-22.1,-17.4]])art.lantern(add,px,height(px,pz),pz,"#f4bd8b");
  const rocks=Array.from({length:10},(_,i)=>{
    const px=-37.2+(i%3)*1.31,pz=-13.3-i*1.62;
    return [px,height(px,pz)+1.15,pz,1.98+rand()*1.7,2.6+rand()*2.35,1.4+rand()*1.8,rand()*TAU,.22,(rand()-.5)*.3,i%2?"#a48487":"#8c7e80"];
  });
  gorgeStone(root,rocks);
  const light=new T.PointLight("#f3a06c",29,10.3,1.85);
  light.position.set(-25.2,2.2,-19.94);root.add(light);
  return time=>{rotor.rotation.z=time*.40;light.intensity=29+Math.sin(time*3.6)*2.8;};
}

function pier(root,add,height,rand,art,field){
  const {x,z,width,depth,level}=field.outlook.deck;
  const near=z+depth*.5,far=z-depth*.5,right=x+width*.5,left=x-width*.5;
  pierPlanks(root,{left,right,near,far,top:level});
  for(const side of [-1,1]){
    const px=x+side*(width*.5-.08);
    add("box",px,level-.10,z,.22,.28,depth+.14,"#604c44",wood);
    for(let i=0;i<6;i++){
      const pz=near-.57-i*1.85;
      add("trunk",px,level-.72,pz,.31,2.98,.31,"#7c6b59",wood);
      add("disk",px,level+.766,pz,.41,.12,.41,"#afa083",stone);
      add("ring",px,level+.584,pz,.335,.335,.35,"#bca682",{...metal,pitch:PI/2});
      if(i<5){
        tube(root,[px,level+.56,pz],[px,level+.412,pz-.94],.025,"#b7a084","fabric");
        tube(root,[px,level+.412,pz-.94],[px,level+.56,pz-1.85],.025,"#b7a084","fabric");
      }
    }
  }
  const lx=x+2.60,lz=far-1.92,base=-.04;
  add("rock",lx,-.34,lz,4.63,1.53,4.96,"#8b9492",stone);
  add("disk",lx,base+.03,lz,2.83,.46,2.83,"#898e88",stone);
  add("trunk",lx,base+1.38,lz,1.51,2.77,1.50,"#cec6ab",stone);
  for(const y of [.31,1.04,1.89,2.64])add("disk",lx,base+y,lz,1.57,.102,1.57,"#819196",stone);
  for(let i=0;i<8;i++){
    const a=TAU*i/8,s=Math.sin(a),c=Math.cos(a);
    add("box",lx+s*.735,base+1.58,lz+c*.735,.166,.55,.08,"#769b9a",{...wood,turn:a});
    add("trunk",lx+s*.54,base+3.02,lz+c*.54,.084,.73,.084,ink,metal);
  }
  add("disk",lx,base+2.86,lz,1.91,.18,1.93,"#b09c7f",stone);
  add("orb",lx,base+3.14,lz,.91,.67,.92,"#ffca89",glow);
  add("roof",lx,base+3.61,lz,1.82,.58,1.82,"#596f7d",{...stone,turn:PI/4});
  add("jewel",lx,base+4.01,lz,.204,.34,.205,"#bc9665",metal);
  const skiffs=[fishingSkiff(root,x-3.1,far+1.85,-.35,windClock,0),fishingSkiff(root,x+4.95,far-2.4,.72,windClock,1)];
  for(const [px,pz] of [[left-.15,near+.55],[right+.19,near+.58],[x-1.0,far+.26]])art.lantern(add,px,pz<near&&pz>far?level:height(px,pz),pz,"#f4cf98",true);
  return (time,light,frame)=>{
    for(const [i,boat] of skiffs.entries()){
      boat.position.y=(frame.lowTide?-.20:.21)+Math.sin(time*1.25+i*1.8)*.08;
      boat.rotation.z=Math.sin(time*1.59+i)*.035;
    }
  };
}

function silkLanterns(root,lanterns){
  const groups=new Map(),sections=[];
  function piece(lantern,shape,x,y,z,w,h,d,color,finish="paint"){
    const key=shape+":"+color+":"+finish;
    if(!groups.has(key))groups.set(key,{shape,color,finish,parts:[]});
    const local=new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
    groups.get(key).parts.push({lantern,local});
  }
  lanterns.forEach(({shade},i)=>{
    piece(i,"rail",0,.23,0,.026,.46,.023,cedar);
    piece(i,"orb",0,-.04,0,.36,.48,.36,shade,"glow");
    for(let j=0;j<9;j++){
      const angle=TAU*j/9;
      piece(i,"rail",Math.sin(angle)*.167,-.038,Math.cos(angle)*.167,.014,.328,.015,"#9d715f","wood");
    }
    for(const h of [-.247,.167])piece(i,"disk",0,h,0,.23,.042,.23,"#6f5049","wood");
    piece(i,"jewel",0,-.325,0,.065,.14,.063,brass,"metal");
  });
  for(const {shape,color,finish,parts} of groups.values()){
    const mesh=new T.InstancedMesh(shapes[shape],mat(color,finish),parts.length);
    mesh.matrixAutoUpdate=false;
    mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);sections.push({mesh,parts});
  }
  const pivots=lanterns.map(()=>new T.Matrix4()),worldMatrix=new T.Matrix4();
  let lastTime;
  function update(time){
    if(time===lastTime)return;
    lastTime=time;
    lanterns.forEach(({x,y,z},i)=>{
      pivots[i].makeRotationZ(Math.sin(time*1.93+i*.57)*.078).setPosition(x,y,z);
    });
    for(const {mesh,parts} of sections){
      parts.forEach(({lantern,local},i)=>mesh.setMatrixAt(i,worldMatrix.multiplyMatrices(pivots[lantern],local)));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update(0);
  for(const {mesh} of sections){mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.09;}
  return update;
}

function market(root,add,height,rand,art){
  const shops=[[27.2,-14.9,.70,.88],[34.6,-17.15,.69,-.47],[27.0,-19.8,.65,1.13],[34.1,-11.0,.61,-.76]];
  shops.forEach(([x,z,s,a],i)=>{
    shelter(root,x,height(x,z),z,{roof:i%2?tileJade:tileClay,scale:s,turn:a,closed:true});
    for(let pot=0;pot<4;pot++){
      const px=x+(pot-1.5)*.37,pz=z+1.66*s;
      clay(root,px,height(px,pz),pz,.32+rand()*.28,["#c38362","#8a5061","#a1757c"][pot%3],pot,true);
    }
  });
  const lanterns=[];
  for(const [x,z,w] of [[25.05,-9.1,4.20],[29.70,-11.7,5.9],[31.25,-15.8,5.45],[31.05,-19.0,5.4]]){
    const left=x-w*.5,right=x+w*.5,base=Math.max(height(left,z),height(right,z));
    for(const px of [left,right]){
      const ground=height(px,z),tall=base+3.85-ground;
      add("trunk",px,ground+tall*.5,z,.149,tall,.155,cedar,wood);
      add("jewel",px,base+3.88,z,.11,.23,.112,brass,metal);
      add("disk",px,ground+.13,z,.52,.20,.49,"#8d7c78",stone);
    }
    let prior;
    for(let i=0;i<=6;i++){
      const t=i/6,px=left+w*t,py=base+3.64-Math.sin(t*PI)*.43;
      if(prior)tube(root,prior,[px,py,z],.025,"#554653","fabric");
      if(i>0&&i<6)lanterns.push({x:px,y:py-.45,z,shade:["#ffb981","#e8958c","#e3c58e","#d495af"][(i+lanterns.length)%4]});
      prior=[px,py,z];
    }
  }
  for(let row=0;row<18;row++)for(let col=0;col<6;col++){
    const px=30.86+(col-2.5)*.59+Math.sin(row*.31)*.74,pz=-10.20-row*.53;
    add("box",px,height(px,pz)-.018,pz,.562,.106,.507,["#ae8c88","#9a7884","#8a7889","#b89284"][(row+col*3)%4],{...stone,turn:row*.024,shadow:false});
  }
  const light=new T.PointLight("#ffc68f",29,8.0,1.75);
  light.position.set(31.2,height(31.2,-15.6)+2.64,-15.6);root.add(light);
  const sway=silkLanterns(root,lanterns);
  return (time)=>{
    sway(time);
    light.intensity=29+Math.sin(time*3.16)*2.15;
  };
}

function stonePortal(root,x,y,z,width,height,turn,tint){
  const frame=joint(root,x,y,z);frame.rotation.y=turn;
  const {add,flush}=batches(frame);
  for(const s of [-1,1]){
    for(let i=0;i<5;i++)add("box",s*width*.50,.23+i*height*.123,0,.57+i*.024,height*.127,.72,tint,stone);
    add("box",s*width*.50,.10,0,.92,.24,.92,"#817a73",stone);
  }
  for(let i=0;i<=12;i++){
    const a=i*PI/12,r=width*.5;
    add("box",Math.cos(a)*r,height*.66+Math.sin(a)*r,0,.48,.55,.76,i%3===0?"#b5a292":tint,{...stone,tilt:a-PI/2});
  }
  flush();
  return frame;
}

function ridge(root,add,height,rand,art){
  const rocks=[];
  for(let i=0;i<16;i++){
    const x=31.1+(i%5)*2.77,z=-23.45-Math.floor(i/5)*2.35-rand()*1.21;
    rocks.push([x,height(x,z)+.54,z,1.29+rand()*1.8,2.0+rand()*3.40,1.2+rand()*1.6,rand()*TAU,.1,(rand()-.5)*.28,i%2?"#a38a70":"#8e8e82"]);
  }
  gorgeStone(root,rocks);
  const x=33.02,z=-19.10,y=height(x,z);
  const gate=stonePortal(root,x,y,z,4.00,2.96,.19,"#aaa391");
  const bell=joint(gate,0,2.98,.11);
  put(bell,"bowl",0,-.29,0,.67,.73,.68,"#b68c62",{finish:"metal",pitch:PI});
  put(bell,"disk",0,-.62,0,.72,.08,.73,brass,{finish:"metal"});
  put(bell,"rail",0,-.69,0,.071,.28,.071,ink,{finish:"metal"});
  const flags=[];
  for(let i=0;i<11;i++){
    const px=x+(i-5)*.348,py=y+3.18-Math.cos(i*.53)*.15;
    const flag=joint(root,px,py,z+.49);
    put(flag,"box",0,-.245,0,.27,.47,.043,["#be6859","#dfad64","#81a7aa","#d8c29e"][i%4],{finish:"fabric",cast:false});
    flags.push(flag);
  }
  for(const [px,pz] of [[30.7,-12.5],[32.1,-15.2],[35.0,-18.5],[32.6,-21.1]])art.lantern(add,px,height(px,pz),pz,"#fde0a4");
  for(let i=0;i<240;i++){
    const px=x+(rand()-.5)*12.7,pz=-14.8+(rand()-.5)*10.4;
    if(Math.abs(px-x+(pz+16)*.23)<1.65)continue;
    const by=height(px,pz),h=.39+rand()*1.17;
    const a=rand()*TAU;
    add("dart",px,by,pz,.36,h,.31,["#b08c58","#bfa77c","#ad955f"][i%3],{finish:"herb",shadow:false,turn:a});
    if(i%3===0)add("orb",px,by+h*.76,pz,.057,.157,.062,"#ddc093",{shadow:false,tilt:.19});
  }
  return (time)=>{
    bell.rotation.z=Math.sin(time*1.69)*.126;
    flags.forEach((flag,i)=>{flag.rotation.x=.35+Math.sin(time*2.13+i*.58)*.41;});
  };
}

function jangyard(root,add,height,rand,art){
  hearth(root,-32.98,height(-32.98,-21.5),-21.5,3.03,2.26,.29);
  hearth(root,-29.05,height(-29.05,-22.5),-22.5,2.40,2.12,-.15);
  shelter(root,-27.4,height(-27.4,-20.5),-20.5,{roof:tileClay,scale:.71,turn:-.140});
  const dark=["#7d554b","#826071","#ad7757","#684e60","#8a6753"];
  for(let i=0;i<24;i++){
    const x=-35.15+(i%8)*.84,z=-11.95-Math.floor(i/8)*2.68-.27*(i%3);
    if(Math.hypot(x+33.8,(z+14.8)*.59)<1.15)continue;
    const y=height(x,z),s=.46+rand()*.53;
    clay(root,x,y,z,s,dark[i%5],rand()*TAU,i%3!==0);
    if(i%3===0)add("disk",x,y-.044,z,s*.90,.073,s*.90,"#b29a88",stone);
  }
  for(const [x,z] of [[-34.55,-15.4],[-35.7,-19.1],[-31.35,-22],[-29.4,-24.6]])art.lantern(add,x,height(x,z),z,"#f3b992",true);
  const light=new T.PointLight("#ff9b5c",36,11,1.9);
  light.position.set(-32.4,height(-32.4,-20.15)+1.10,-20.15);root.add(light);
  return time=>{light.intensity=36+Math.sin(time*7.15)*4.1+Math.sin(time*11.9)*2.8;};
}

function glassScreen(add,x,z,r){
  const face=z+.21;
  add("window",x,2.74,face,r*2.18,r*2.18,1,"#a4916b",metal);
  add("window",x,2.74,face+.016,r*2.06,r*2.06,1,"#425465");
  for(let i=0;i<12;i++){
    const a=i*TAU/12,cx=x+Math.sin(a)*r*.60,cy=2.74+Math.cos(a)*r*.60;
    add("window",cx,cy,face+.031,r*.46,r*.46,1,["#87aba7","#c78c80","#a5a3c3"][i%3],glow);
    add("box",x+Math.sin(a)*r*.81,2.74+Math.cos(a)*r*.81,face+.055,.051,r*.35,.029,brass,{...metal,tilt:-a});
  }
  add("window",x,2.74,face+.060,r*1.12,r*1.12,1,"#3b5464");
  add("window",x,2.74,face+.078,r*.75,r*.75,1,"#ebd8a3",glow);
  add("window",x+r*.148,2.74+r*.10,face+.098,r*.62,r*.62,1,"#3b5464");
}

function castle(root,add,height,rand,art){
  const z=-6.51;
  add("box",21.56,2.63,z,11.24,5.23,.52,"#4d636d",stone);
  add("box",21.56,.27,z+.32,11.24,.52,.28,"#8d9d92",stone);
  add("box",21.56,4.87,z+.33,11.41,.24,.53,"#baa580",stone);
  for(const [x,r] of [[18.0,.94],[21.5,1.58],[25.0,.94]])glassScreen(add,x,z,r);
  for(const x of [16.27,19.56,23.46,26.85]){
    add("trunk",x,2.43,z+.28,.56,4.72,.60,"#a4aea0",stone);
    for(const y of [.27,.51,4.53,4.71])add("box",x,y,z+.28,.81,.15,.84,y>4?"#c2a77c":"#7d8983",stone);
  }
  const eaves=joint(root,21.55,2.9,z-.09);
  eaves.scale.set(1.54,.82,.61);
  curvedTileRoof(eaves,tileBlue,trim,true);
  for(const x of [16.31,26.69])for(const pz of [-4.51,1.65,4.65]){
    add("box",x,.145,pz,.81,.29,.83,"#8f9c93",stone);
    add("trunk",x,1.53,pz,.45,2.67,.47,"#a8b1a1",stone);
    add("box",x,2.83,pz,.60,.24,.62,"#a99473",stone);
  }
  for(const x of [16.20,26.84]){
    for(let i=0;i<13;i++)add("box",x,.029,-5.63+i*.83,.216,.023,.704,i%3?"#748f8d":"#c0a97c",{...stone,shadow:false});
  }
  for(const [x,d] of [[24.3,1.93],[22.7,1.65]]){
    add("disk",x,.037,d,2.04,.013,2.04,"#829f9b",{...stone,shadow:false});
    add("ring",x,.057,d,1.96,1.96,.22,"#beab79",{...metal,pitch:-PI/2,shadow:false});
    for(let i=0;i<8;i++){
      const angle=i*TAU/8;
      add("jewel",x+Math.cos(angle)*.71,.062,d+Math.sin(angle)*.71,.103,.033,.103,"#cbbd9a",{...metal,shadow:false});
    }
  }
  for(const [x,pz] of [[18,-5.13],[25.96,-5.12],[16.53,-.95],[25.65,3.73],[14.15,2.87]])art.lantern(add,x,0,pz,"#b4d9e3");
  const px=19.66,pz=-1.40;
  add("disk",px,.072,pz,2.08,.136,2.08,"#717f85",stone);
  add("disk",px,.155,pz,1.83,.107,1.83,"#376d78",glow);
  add("ring",px,.194,pz,2.02,2.02,.48,brass,{...metal,pitch:-PI/2});
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    add("jewel",px+Math.sin(a)*.79,.229,pz+Math.cos(a)*.79,.100,.053,.085,"#cccc9f",metal);
  }
  const light=new T.PointLight("#bbe2ef",41,13,1.65);
  light.position.set(21.5,3.46,-3.62);root.add(light);
  return time=>{light.intensity=40+Math.sin(time*1.6)*3;};
}

function village(root,add,height,rand,art){
  const x=25.2,z=-9.5,y=height(x,z);
  shelter(root,x,y,z,{roof:tileJade,scale:.69,turn:.20,closed:true});
  const rotor=wheel(root,24.35,1.62,-7.74,1.58,0.18);
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const px=13.6+i*.87,pz=1.6+side*2.12;
    const y=height(px,pz);
    add("rock",px,y+.17,pz,.94,.48,.56,i%2?"#a29b84":"#8a9381",{...stone,turn:rand()*.39});
    add("rock",px+.08,y+.40,pz,.83,.25,.54,"#acaa90",{...stone,turn:rand()*.35});
  }
  for(const [px,pz,r] of [[20.7,-2.65,1.52],[21.8,-9.9,1.97],[27.2,-10.9,2.13],[31.7,-2.4,1.89],[31.4,-8.7,2.09],[21.7,2.2,1.67]]){
    const ground=height(px,pz);
    add("trunk",px,ground+r*.66,pz,.28,r*1.43,.36,"#70563e",{...wood,tilt:.06});
    for(let i=0;i<13;i++){
      const a=i*2.399,dx=Math.sin(a)*r*.58,dz=Math.cos(a)*r*.55;
      const h=ground+r*(1.43+rand()*.67)-Math.hypot(dx,dz)*.38;
      add("rock",px+dx,h,pz+dz,r*(.57+rand()*.41),r*.57,r*.69,["#5d8056","#759463","#89a06f","#96a673"][i%4],{turn:a,tilt:.39,shadow:i%4===0});
      if(i%2===0)add("orb",px+dx,h-r*.25,pz+dz+.16,.15,.146,.151,i%4?"#d9985a":"#c58753",{shadow:false});
    }
  }
  for(let row=0;row<9;row++)for(let i=0;i<11;i++){
    const px=20.1+i*.58,pz=4.2+row*.37+.20*Math.sin(i*.50),by=height(px,pz);
    add("rock",px,by-.03,pz,.71,.12,.49,row%2?"#8d7d65":"#a18a6b",{...stone,shadow:false});
    add("dart",px,by,pz,.39,.19+rand()*.23,.42,["#708e69","#829b56","#8ea169"][(row+i)%3],{finish:"herb",shadow:false,turn:rand()*TAU});
  }
  for(const [px,pz] of [[23.3,-.6],[28.2,-2.9],[30.4,-6.9],[26.3,-9.0]])art.lantern(add,px,height(px,pz),pz,"#f5c389",true);
  return time=>{rotor.rotation.z=-time*.33;};
}

export const outlookLandmarks={forge,pier,market,ridge,jangyard,castle,village};
