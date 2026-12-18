import { coveredView, platformHeight } from "./field-camera.mjs";
import * as T from "three";
import { PI, TAU, batches, joint, mat, put, seeded, smooth } from "./visual.mjs";
import { courtPines, courtTiles } from "./court-craft.mjs";

export const COURT_Z = -24;
export const COURT_FLOOR = 1.86;
const stairStart=8.55,stairRun=.355,stairCount=9,stairHalfWidth=3.34;
const treadHeight=step=>.037-step*.199;
const pavilionX=2.64,pavilionZ=-9.73;

export function courtSurface(x,z){
  const local=z-COURT_Z;
  if(local>=7.4&&local<stairStart&&Math.abs(x)<8.62)return COURT_FLOOR+.023;
  const step=Math.floor((local-stairStart)/stairRun);
  if(Math.abs(x)<stairHalfWidth&&step>=0&&step<stairCount)return COURT_FLOOR+treadHeight(step);
  return null;
}

const brass = "#c5a060";
const gold = "#ffce7e";
const slate = ["#59657c","#5f6b82","#64788b","#537082","#698092","#566981"];
const navy = "#203846";
const timber = "#7d4538";
const jade = "#39695e";

export function courtBlend(x,z) {
  const front = 1-smooth(-16.2,-13.9,z);
  return front*smooth(-33.1,-30.4,z)*(1-smooth(8.8,10.8,Math.abs(x)));
}

function stonework(add) {
  add("box",0,-.27,.88,18.04,.52,16.1,"#293f53",{finish:"stone",shadow:false});
  for(const side of [-1,1]) {
    const x=side*8.63;
    add("box",x,.152,.55,.30,.29,15.1,"#718b8a",{finish:"stone"});
    for(let i=0;i<9;i++) {
      const z=7.50-i*1.65;
      add("box",x,.58,z,.30,.98,.30,"#587179",{finish:"stone"});
      add("box",x,1.06,z,.38,.13,.38,"#8ca4a1",{finish:"stone"});
      if(i<8) {
        add("box",x,.67,z-.825,.12,.16,1.57,"#728c89",{finish:"stone"});
        add("box",x,.36,z-.825,.11,.13,1.57,"#577578",{finish:"stone"});
      }
      if(i<4) add("box",side*5.37,.032,5.7-i*3.33,.056,.013,2.8,brass,{finish:"metal",shadow:false});
    }
    for(const z of [-4.43,1.29,6.72]) {
      add("box",side*6.72,.036,z,.47,.017,.47,"#8c8265",{turn:PI/4,finish:"metal",shadow:false});
      add("box",side*6.72,.051,z,.30,.016,.30,"#3d5361",{turn:PI/4,finish:"stone",shadow:false});
      add("jewel",side*6.72,.063,z,.18,.028,.18,brass,{finish:"metal",shadow:false});
    }
    for(const z of [6.86,3.54,.22,-3.10,-6.42]){
      floorLine(add,side*7.49,z,side*7.49,z-2.73,"#9e8a66",.022);
      floorLine(add,side*7.63,z-.34,side*7.63,z-2.48,"#76684c",.018);
    }
  }
  for(let step=0;step<6;step++) {
    const h=(step+1)*.228;
    add("box",2.64,h*.5,-5.48-step*.445,4.06,h,.48,slate[(step+2)%slate.length],{finish:"stone"});
    add("box",2.64,h+.012,-5.33-step*.445,4.14,.05,.14,"#86918a",{finish:"stone"});
  }
  for(let i=0;i<stairCount;i++) {
    const z=stairStart+(i+.5)*stairRun;
    const y=treadHeight(i);
    add("box",0,y-.32,z,stairHalfWidth*2,.64,stairRun+.028,slate[(i+3)%slate.length],{finish:"stone",shadow:false});
    add("box",0,y-.025,z+stairRun*.41,stairHalfWidth*2+.04,.055,.092,"#91a0a3",{finish:"stone",shadow:false});
    for(const side of [-1,1]){
      add("box",side*3.46,y-.12,z,.32,.94,.48,"#617988",{finish:"stone"});
      add("box",side*3.46,y+.375,z,.41,.145,.49,"#7d939b",{finish:"stone"});
    }
  }
}

function floorLine(add,ax,az,bx,bz,color,width=.027) {
  const dx=bx-ax,dz=bz-az;
  add("box",(ax+bx)*.5,.038,(az+bz)*.5,width,.011,Math.hypot(dx,dz),color,
    {finish:"metal",turn:Math.atan2(dx,dz),shadow:false});
}

const constellation = [[-.76,.27],[-.34,-.27],[.07,.02],[.41,-.52],[.76,-.20],[.50,.32],[-.12,.52]];
function starChart(add,x,z,r,rotation) {
  add("disk",x,.024,z,r*2,.016,r*2,"#29334e",{finish:"stone",shadow:false});
  add("ring",x,.031,z,r*2,r*2,.24,"#a78056",{pitch:-PI/2,finish:"metal",shadow:false});
  add("ring",x,.034,z,r*1.90,r*1.90,.21,"#daba84",{pitch:-PI/2,finish:"metal",shadow:false});
  add("ring",x,.035,z,r*1.54,r*1.54,.13,"#665d65",{pitch:-PI/2,finish:"metal",shadow:false});
  for(let i=0;i<24;i++) {
    const angle=i*TAU/24;
    const distance=r*.856;
    add("box",x+Math.sin(angle)*distance,.039,z+Math.cos(angle)*distance,i%6===0?.05:.025,.016,i%6===0?.19:.105,
      i%6===0?gold:brass,{turn:angle,finish:"metal",shadow:false});
  }
  const points=constellation.map(([px,pz])=>[
    x+(Math.cos(rotation)*px-Math.sin(rotation)*pz)*r,
    z+(Math.sin(rotation)*px+Math.cos(rotation)*pz)*r
  ]);
  points.forEach(([px,pz],i)=>{
    add("jewel",px,.066,pz,.13,.037,.13,i%2?"#ead58e":"#fee8ad",{turn:PI/4,finish:"glow",shadow:false});
    if(i) floorLine(add,...points[i-1],px,pz,brass);
  });
}

function roofPoint(u,v,x,y,z) {
  const distance=Math.abs(v);
  const width=4.68+distance*1.08;
  const curl=Math.abs(u)**7*(.23+distance*.48)+distance**7*.20;
  return [x+u*width,y+2.0*(1-distance)**2.28+curl,z+v*3.36];
}

function pavilionRoof(root,add,x,y,z) {
  const positions=[], colors=[], indices=[];
  const cols=34,rows=20;
  const rand=seeded(73823);
  const blue=new T.Color("#234c61"), rim=new T.Color("#52737a");
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<=cols;i++) {
      const u=2*i/cols-1,v=2*j/rows-1;
      positions.push(...roofPoint(u,v,x,y,z));
      const c=blue.clone().lerp(rim,.20+rand()*.23+Math.abs(u)**8*.36);
      colors.push(c.r,c.g,c.b);
      if(i===cols||j===rows)continue;
      const k=j*(cols+1)+i;
      indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);
    }
  }
  const roof=new T.BufferGeometry();
  roof.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  roof.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  roof.setIndex(indices);
  roof.computeVertexNormals();
  const paint=mat("#ffffff","stone").clone();
  paint.map=null; paint.vertexColors=true;
  const shell=new T.Mesh(roof,paint);
  shell.castShadow=true; shell.receiveShadow=true;
  shell.userData={geometry:true,material:true};
  root.add(shell);

  for(let row=0;row<rows;row++) {
    const v1=row/rows*2-1,v2=(row+1)/rows*2-1;
    for(let rib=0;rib<=31;rib++) {
      const u=2*rib/31-1;
      const a=roofPoint(u,v1,x,y+.043,z),b=roofPoint(u,v2,x,y+.043,z);
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const edge=rib===0||rib===31;
      add("box",(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,edge?.134:.064,edge?.127:.049,
        Math.hypot(dx,dy,dz)+.013,edge?"#779690":rib%4?"#305463":"#5b7680",
        {finish:"stone",turn:Math.atan2(dx,dz),pitch:-Math.atan2(dy,dz),shadow:false});
    }
  }
  add("box",x,y+2.082,z,9.22,.18,.22,"#6e9189",{finish:"stone"});
  for(const vx of [-1,1]) {
    add("jewel",x+vx*4.78,y+2.24,z,.32,.49,.23,"#a69e77",{finish:"metal",tilt:-vx*.43});
    for(const vz of [-1,1]) {
      const [cx,cy,cz]=roofPoint(vx,vz,x,y,z);
      add("jewel",cx,cy+.13,cz,.21,.43,.21,"#b2a772",{finish:"metal",tilt:-vx*.42});
    }
  }
}

function pavilion(root,add) {
  const x=pavilionX,z=pavilionZ;
  const roof=joint(root),tiles=batches(roof);
  add("box",x,.66,z,10.4,1.32,4.84,"#526877",{finish:"stone"});
  add("box",x,1.29,z,10.6,.16,4.99,"#84978d",{finish:"stone"});
  add("box",x,1.43,z,10.3,.15,4.74,"#633b36",{finish:"wood"});
  for(const depth of [-1.96,1.96]) {
    tiles.add("box",x,4.18,z+depth,10.05,.31,.42,timber,{finish:"wood"});
    tiles.add("box",x,4.37,z+depth,10.45,.136,.56,"#bf7b55",{finish:"wood"});
    for(const offset of [-4.28,-1.43,1.43,4.28]) {
      const px=x+offset,pz=z+depth;
      add("box",px,1.56,pz,.63,.24,.70,"#9d9a82",{finish:"stone"});
      add("trunk",px,2.86,pz,.47,2.52,.47,timber,{finish:"wood"});
      add("box",px,3.87,pz,.77,.19,.68,jade,{finish:"wood"});
      add("box",px,4.03,pz,1.06,.14,.77,"#a36b52",{finish:"wood"});
      add("disk",px,1.78,pz,.53,.078,.53,"#a48464",{finish:"metal"});
      add("disk",px,3.75,pz,.48,.069,.48,"#b68b61",{finish:"metal"});
      for(const side of [-1,1]) {
        tiles.add("box",px+side*.32,4.16,pz,.30,.21,.38,"#36535c",{finish:"wood",tilt:side*.29});
        tiles.add("box",px+side*.40,4.22,pz+.20,.23,.105,.054,"#b69167",{finish:"wood",tilt:side*.23});
      }
    }
    for(let i=0;i<35;i++) {
      const px=x+(i-17)*.293;
      tiles.add("box",px,4.36,z+depth+Math.sign(depth)*.29,.20,.15,.76,i%3===0?"#ba7651":jade,{finish:"wood"});
      tiles.add("box",px,4.32,z+depth+Math.sign(depth)*.66,.062,.059,.035,gold,{finish:"metal",shadow:false});
    }
  }
  for(const side of [-1,1]) {
    const px=x+side*3.06;
    add("box",px,2.69,z-2.03,2.38,2.16,.08,"#463c44",{finish:"wood"});
    add("box",px,2.69,z-1.97,2.22,1.85,.064,"#9e724b",{finish:"wood"});
    for(let i=0;i<8;i++)
      add("box",px+(i-3.5)*.286,2.69,z-1.885,.047,1.86,.08,jade,{finish:"wood"});
    for(const dy of [-.66,-.38,.38,.66])
      add("box",px,2.69+dy,z-1.875,2.29,.072,.088,"#564d46",{finish:"wood"});
    for(const panel of [-.57,.57]) {
      add("box",px+panel,2.69,z-1.857,.50,.50,.041,"#324b53",{finish:"wood",tilt:PI/4});
      add("box",px+panel,2.69,z-1.826,.36,.36,.034,"#937558",{finish:"wood",tilt:PI/4});
      add("jewel",px+panel,2.69,z-1.805,.14,.21,.055,"#d1ad6f",{finish:"metal"});
    }
  }
  pavilionRoof(roof,tiles.add,x,4.52,z);
  tiles.flush();
  add("disk",x,1.65,z,.99,.33,.99,"#755d54",{finish:"metal"});
  add("trunk",x,2.10,z,.34,.96,.34,brass,{finish:"metal"});
  const armillary=joint(root,x,3.02,z);
  put(armillary,"ring",0,0,0,2.30,2.30,.80,"#e2ab5c",{finish:"metal"});
  const orbit=joint(armillary);
  put(orbit,"ring",0,0,0,2.05,2.05,.69,"#f8c271",{finish:"metal",turn:.73,pitch:.46});
  put(orbit,"ring",0,0,0,1.82,1.82,.69,"#e0a169",{finish:"metal",turn:-.56,pitch:1.11});
  put(armillary,"jewel",0,0,0,.35,.62,.35,"#ffd080",{finish:"glow",cast:false});
  return {orbit,cover:coveredView("observatory-pavilion",roof,x,COURT_Z+z,10.6,6.10)};
}

function makeHalo() {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext("2d");
  const light=ctx.createRadialGradient(32,32,0,32,32,32);
  light.addColorStop(0,"rgba(255,245,198,.82)");
  light.addColorStop(.18,"rgba(255,197,107,.54)");
  light.addColorStop(.49,"rgba(252,128,57,.14)");
  light.addColorStop(1,"rgba(239,125,59,0)");
  ctx.fillStyle=light;ctx.fillRect(0,0,64,64);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

function lampPosts(root,add) {
  const glow=makeHalo();
  const halos=[];
  const positions=[[-7.88,-3.6],[-7.88,.76],[-7.88,4.5],[7.92,-4.52],[7.92,2.25],[.34,-7.72],[4.96,-7.72]];
  positions.forEach(([x,z],i)=>{
    const dir=i<3?1:-1;
    const inside=i>=5;
    const h=inside?3.46:2.05;
    if(!inside) {
      add("box",x,.09,z,.62,.18,.65,"#71908f",{finish:"stone"});
      add("trunk",x,1.14,z,.15,2.10,.143,timber,{finish:"wood"});
      add("box",x+dir*.25,h+.11,z,.64,.11,.11,timber,{finish:"wood"});
    }
    const lx=inside?x:x+dir*.47;
    add("box",lx,h-.24,z,.354,.438,.354,"#eeb375",{finish:"glow",shadow:false});
    for(const side of [-1,1]){
      const panel=z+side*.183;
      add("box",lx,h-.24,panel,.297,.348,.015,"#f5c98f",{finish:"glow",shadow:false});
      add("ring",lx,h-.24,panel+side*.012,.198,.238,.58,"#ac7547",{finish:"metal",shadow:false});
      add("jewel",lx,h-.24,panel+side*.020,.063,.092,.019,"#bb8450",{finish:"metal",shadow:false});
      for(const offset of [-.13,.13]){
        add("box",lx,h-.24+offset,panel+side*.009,.302,.017,.027,"#9b6a47",{finish:"wood",shadow:false});
        add("box",lx+side*.179,h-.24+offset,z,.027,.017,.310,"#a9744a",{finish:"wood",shadow:false});
      }
    }
    for(const dx of [-.18,.18]) for(const dz of [-.18,.18])
      add("box",lx+dx,h-.235,z+dz,.032,.455,.032,"#7e4b36",{finish:"wood"});
    for(const y of [h-.465,h-.016])
      add("box",lx,y,z,.45,.077,.44,"#935838",{finish:"wood"});
    add("roof",lx,h+.089,z,.41,.15,.42,"#254852",{turn:PI/4});
    const material=new T.SpriteMaterial({map:glow,color:"#ffb358",transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,fog:false});
    const halo=new T.Sprite(material);
    halo.userData.material=true;
    halo.position.set(lx,h-.24,z+.04);
    halo.scale.set(1.78,1.66,1);
    root.add(halo);halos.push(halo);
  });
  const key=new T.PointLight("#ffad70",72,15,1.9);
  key.position.set(1.85,3.45,-6.47);
  const wash=new T.PointLight("#ffc281",37,11,1.85);
  wash.position.set(-6.2,2.84,.50);
  root.add(key,wash);
  return {glow,halos,key};
}

function valleySilhouette(root) {
  const rand=seeded(63134);
  const paths=[[-34,"#20374c","#365a70",2.0,3.8],[-52,"#30485f","#4d738b",5.3,6.1],[-69,"#405b76","#68899c",9.0,7.8]];
  for(const [z,color,haze,base,height] of paths) {
    const vertices=[],colors=[];
    const ridgeTone=new T.Color(color),mist=new T.Color(haze);
    for(let i=0;i<=84;i++) {
      const x=(i-42)*2.06,j=i+z*.39;
      const peak=base+Math.sin(j*.20)*height*.54+Math.cos(j*.34)*height*.36+Math.sin(j*.84)*height*.17+rand()*1.60;
      const top=ridgeTone.clone().lerp(mist,.03+rand()*.13);
      vertices.push(x,-11,z,x,peak*.42-2.1,z,x,peak,z);
      colors.push(mist.r,mist.g,mist.b,mist.r*.70,mist.g*.74,mist.b*.78,top.r,top.g,top.b);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    const faces=[];
    for(let i=0;i<84;i++) {
      const j=i*3;
      faces.push(j,j+3,j+1,j+3,j+4,j+1,j+1,j+4,j+2,j+4,j+5,j+2);
    }
    g.setIndex(faces);
    const m=new T.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false,side:T.DoubleSide});
    const ridge=new T.Mesh(g,m);
    ridge.userData={geometry:true,material:true};root.add(ridge);
  }
}

export function buildObservatory(parent,height) {
  const root=joint(parent,0,COURT_FLOOR,COURT_Z);
  root.name="Star Court";
  const {add,flush}=batches(root);
  stonework(add);
  courtTiles(root,slate);
  starChart(add,-2.43,.93,1.53,.04);
  starChart(add,2.81,-1.06,1.83,.88);
  starChart(add,-5.25,-3.50,1.28,.47);
  for(const side of [-1,1]) {
    for(let i=0;i<5;i++) {
      const x=side*(9.45+i*.34),z=3.4-i*1.9;
      add("rock",x,-1.37-i*.31,z,2.54,4.8,2.96,i%2?"#455b6c":"#3f5364",{turn:i*.63,finish:"stone"});
    }
  }
  const {orbit,cover}=pavilion(root,add);
  courtPines(root,add,height);
  const {glow,halos,key}=lampPosts(root,add);
  valleySilhouette(root);
  flush();
  return {
    root,rooms:[cover],
    surface(x,z,ground){
      const deck=platformHeight(x,z,pavilionX,COURT_Z+pavilionZ,5.08,2.32);
      return ground+(COURT_FLOOR+1.506-ground)*deck;
    },
    update(time,seals,still) {
      orbit.rotation.set(.11,still?.39:time*.28,.11);
      key.intensity=72+seals*5+(still?0:Math.sin(time*2.8)*4);
      for(let i=0;i<halos.length;i++) halos[i].material.opacity=.72+(still?0:Math.sin(time*2.3+i*2.1)*.16);
    },
    dispose(){glow.dispose();}
  };
}
