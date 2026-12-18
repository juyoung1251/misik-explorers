import * as T from "three";
import { PI, TAU, batches, joint, mat, put, seeded } from "./visual.mjs";
import { curvedTileRoof } from "./garden-pavilion.mjs";
import { addLeafSprays } from "./dew-leaf-sprays.mjs";
import { forgeWorkshopSurface } from "./forge-materials.mjs";
import { coveredView, platformHeight } from "./field-camera.mjs";
import { villageGround } from "./village-floor.mjs";

const cedar="#794e46",ink="#393e41",jade="#507b71",stone="#af9d82",gold="#dbad6c";
const roofTile=["#48666d","#283e4a","#799392"],roofTrim=["#455a60","#936957","#657b80"];
const foliage=["#53784d","#40674e","#7d9860","#a1aa62","#536849","#72964e"];
const materialFor=finish=>["kilnPlaster","cedarGrain"].includes(finish)?forgeWorkshopSurface(finish):mat("#ffffff",finish);

function pavilion(parent,{width=3.54,depth=2.61,closed=false,roof=roofTile,distant=false}={}){
  const {add,flush}=batches(parent,materialFor),left=width*.5-.19,front=depth*.5-.16;
  const ceiling=joint(parent),rafters=batches(ceiling,materialFor);
  const timber=(x,y,z,w,h,d,tint=cedar)=>
    (y>=1.945?rafters.add:add)("box",x,y,z,w,h,d,tint,{finish:"cedarGrain"});
  const base=(x,y,z,w,h,d,tint=stone)=>add("box",x,y,z,w,h,d,tint,{finish:"stone"});
  for(const side of [-1,1])for(let i=0;i<8;i++) {
    const tone=i%3===0?"#948878":stone;
    base((i-3.5)*width/8,.087,side*(front+.105),width/8,.21,.285,tone);
    base(side*(left+.09),.087,(i-3.5)*depth/8,.275,.23,depth/8,tone);
  }
  base(0,.031,0,width-.11,.10,depth-.10,"#746b5d");
  for(const side of [-1,1])for(const end of [-1,1]) {
    const x=side*left,z=end*front;
    base(x,.13,z,.39,.27,.39,"#a39380");
    timber(x,1.035,z,.184,1.96,.199);
    timber(x,1.95,z,.29,.16,.29,jade);
    timber(x,2.088,z,.43,.12,.325,ink);
  }
  for(const side of [-1,1]){
    timber(0,2.065,side*front,width+.28,.156,.24,jade);
    timber(side*left,2.047,0,.18,.155,depth+.26,ink);
    timber(0,2.145,side*(front+.12),width+.48,.066,.088,"#bf8166");
    for(let i=0;i<13;i++)timber((i-6)*width/13,2.008,side*(front+.11),.088,.091,.228,i%3?cedar:gold);
  }
  if(closed){
    add("box",0,1.05,-front, width-.54,1.83,.13,"#d1bc94",{finish:"kilnPlaster"});
    for(const side of [-1,1]){
      add("box",side*left,1.05,0,.112,1.79,depth-.36,"#c8b591",{finish:"kilnPlaster"});
      const x=side*width*.302;
      add("box",x,1.02,front-.04,width*.344,1.80,.125,"#bfa884",{finish:"kilnPlaster"});
      timber(x,1.16,front+.06,.70,.78,.072,ink);
      add("box",x,1.16,front+.10,.625,.671,.021,"#e6c68e",{finish:"glow",shadow:false});
      for(let i=0;i<4;i++)timber(x+(i-1.5)*.134,1.16,front+.12,.029,.69,.025,cedar);
      for(const y of [.91,1.16,1.41])timber(x,y,front+.12,.674,.026,.025,cedar);
    }
    for(let i=0;i<7;i++)timber((i-3)*.119,.78,front+.022,.117,1.39,.08,i%2?cedar:ink);
    timber(0,1.33,front+.082,.857,.09,.032,gold);
    add("ring",.22,.89,front+.088,.105,.105,.088,"#bc956c",{finish:"metal"});
  }else{
    timber(0,.57,-front+.13,width-.5,.115,.16,ink);
    for(let i=0;i<13;i++)timber((i-6)*(width-.8)/13,.38,-front+.12,.070,.45,.085,i%2?cedar:jade);
  }
  flush();
  rafters.flush();
  const eave=joint(ceiling,0,.12,0);
  eave.scale.set((width+.77)/7.66,.616,(depth+.64)/4.22);
  curvedTileRoof(eave,roof,roofTrim,distant);
  return ceiling;
}

function paperLamp(group,x,y,z,shade){
  put(group,"trunk",x,y+.25,z,.035,.51,.034,cedar,{cast:false});
  const glow=new T.MeshStandardMaterial({color:shade,emissive:shade,emissiveIntensity:.66,roughness:.67});
  const shell=put(group,"sphere",x,y,z,.35,.39,.35,glow,{cast:false});shell.userData.material=true;
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    const ring=put(group,"ring",x,y,z,.364,.367,.364,"#b17e5d",{turn:a,cast:false});
    ring.rotation.y=a;
  }
  for(const s of [-1,1])put(group,"disk",x,y+s*.174,z,.271,.052,.27,ink,{finish:"wood",cast:false});
  put(group,"trunk",x,y-.235,z,.037,.135,.037,cedar,{cast:false});
}

function exhibit(root,point,height,rooms,obstacles){
  if(point.kind==="chest")return null;
  const {kind,x,z}=point,back=kind==="care"?z-1.22:z-.88;
  const building=joint(root,x,height(x,back),back);
  const {add,flush}=batches(building,materialFor);
  const roofed=(width,depth,options={})=>{
    const cover=pavilion(building,{width,depth,...options});
    const room=coveredView(kind,cover,x,back,width+.60,depth+.49);
    room.deck={y:building.position.y+(kind==="care"?.339:.082),w:width*.5-(kind==="care"?.17:.06),
      d:depth*.5-(kind==="care"?.14:.05)};
    rooms.push(room);
    for(const side of [-1,1])for(const end of [-1,1]){
      obstacles.push([x+side*(width*.5-.19),building.position.y,back+end*(depth*.5-.16),.12,.123,2.13]);
    }
  };
  const box=(x,y,z,w,h,d,c,f="cedarGrain")=>add("box",x,y,z,w,h,d,c,{finish:f});
  if(kind==="care") {
    roofed(3.56,2.69,{roof:["#5d7e78","#374b56","#8ba395"]});
    box(0,.22,.018,3.26,.214,2.42,"#a1937a","stone");
    for(let i=0;i<16;i++)box((i-7.5)*.196,.305,-.015,.189,.067,2.374,i%4===0?"#ae8966":"#86674c");
    for(const s of [-1,1]){
      box(s*1.05,.361,.376,.73,.133,.66,s<0?"#a45d5c":"#738f80","fabric");
      box(s*1.05,.437,.52,.63,.093,.253,s<0?"#c78278":"#9cb0a0","fabric");
    }
    add("bowl",.04,.347,-.316,.97,.34,.957,"#8d7560",{finish:"metal"});
    add("disk",.04,.498,-.316,.895,.077,.899,"#9bb9a9",{finish:"stone"});
    add("trunk",.04,.554,-.316,.129,.115,.126,gold,{finish:"metal"});
    for(const s of [-1,1])paperLamp(building,s*1.19,1.56,.960,"#f5be7d");
    const lantern=new T.PointLight("#ffc18b",11.2,4.6,1.7);
    lantern.position.set(.18,1.42,.56);building.add(lantern);
    flush();
    return {x,y:height(x,back)+.515,z:back-.316,lantern};
  }
  if(kind==="crew"){
    roofed(3.31,2.31,{distant:true});
    for(let i=0;i<9;i++){
      const px=(i-4)*.29;
      box(px,.087,.845,.229,.136,.38,i%2?"#a29881":"#928671","stone");
    }
    for(const s of [-1,1]){
      box(s*1.22,.43,.54,.143,.832,.147,s<0?cedar:jade);
      add("bowl",s*.79,.167,.645,.42,.26,.42,s<0?"#a57461":"#698d7c",{finish:"stone"});
      add("disk",s*.79,.279,.645,.349,.025,.342,s<0?"#dfc391":"#bdd5c5",{finish:"stone"});
      box(s*.87,.21,-.29,.83,.116,.64,"#b79663","fabric");
    }
  }else if(kind==="study"||kind==="exam") {
    roofed(2.56,1.79,{distant:true,roof:kind==="study"?["#71524e","#422f39","#a57864"]:roofTile});
    box(0,.69,.386,1.84,.107,.76,"#ad8161");
    for(const s of [-1,1]){
      box(s*.76,.355,.32,.132,.703,.65,cedar);
      box(s*.41,.769,.57,.512,.043,.364,s<0?"#eadbbb":"#e6c997","fabric");
      for(let i=0;i<4;i++)box(s*.41,.795,.47+i*.045,.297,.007,.012,"#a78e74");
    }
    if(kind==="study"){
      for(let i=0;i<9;i++)box((i-4)*.147,1.046,-.464,.127,.39+(i%3)*.042,.236,["#966752","#71927d","#8b827e"][i%3],"fabric");
      box(0,.833,-.473,1.58,.081,.39,cedar);
    }else{
      for(let i=0;i<3;i++)box(.64-i*.115,.811,-.016,.082,.139,.103,"#66544d");
    }
  }else{
    roofed(4.64,1.61);
    box(0,1.665,-.228,1.57,.411,.151,ink);
    box(0,1.676,-.139,1.39,.269,.058,jade);
    add("ring",0,1.678,-.096,.234,.234,.086,gold,{finish:"metal"});
    add("jewel",0,1.678,-.045,.119,.13,.074,"#e9c380",{finish:"glow",shadow:false});
    for(const s of [-1,1])paperLamp(building,s*1.35,1.571,.378,"#f4bb74");
  }
  flush();
  return null;
}

function branch(root,bark,points,start,end){
  const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const steps=14,sides=9;
  const geo=new T.TubeGeometry(path,steps,1,sides,false);
  const buffer=geo.attributes.position,center=new T.Vector3();
  for(let row=0;row<=steps;row++){
    const t=row/steps,radius=end+(start-end)*(1-t)**1.27;
    path.getPointAt(t,center);
    for(let n=0;n<=sides;n++){
      const i=row*(sides+1)+n;
      buffer.setXYZ(i,center.x+(buffer.getX(i)-center.x)*radius,center.y+(buffer.getY(i)-center.y)*radius,center.z+(buffer.getZ(i)-center.z)*radius);
    }
  }
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,bark);mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.geometry=true;root.add(mesh);
}

function villageTrees(root,height){
  const random=seeded(55102),leaves=[];
  const bark=mat("#71544b","wood");
  const tips=batches(root);
  const placements=[[-8.02,5.15,.95], [6.20,-6.31,1.09],[-8.34,-4.83,.87],[10.5,3.7,.83],
    [-11.73,-11.8,1.26],[4.5,-11.8,.79],[11.99,-7.96,.97],[-4,-12.2,.72],[-13.8,4.59,.74],[12.8,-12.7,.90]];
  for(const [i,[x,z,size]] of placements.entries()){
    const y=height(x,z),sign=i%2?1:-1;
    const point=(a,b,c)=>[x+a*size,y+b*size,z+c*size];
    branch(root,bark,[point(0,-.092,0),point(.09*sign,1.04,.07),point(-.23*sign,2.04,0),point(.30*sign,3.53,.21),point(.43*sign,4.79,.10)],.29*size,.037*size);
    for(let j=0;j<6;j++){
      const a=(j*.97+i*.67)*2.4,reach=1.01+random()*.79;
      const top=3.17+j*.22;
      const end=point(Math.sin(a)*reach,top,Math.cos(a)*reach*.97);
      branch(root,bark,[point(-.077*sign,top-1.27,0),point(Math.sin(a)*.69,top-.39,Math.cos(a)*.56),end],.102*size,.024*size);
      for(let k=0;k<12;k++){
        const yaw=k*2.399+random()*.78,w=(.44+random()*.37)*size;
        const px=end[0]+Math.sin(yaw)*w*.64,py=end[1]+random()*w*.71,pz=end[2]+Math.cos(yaw)*w*.67;
        const tint=foliage[(j+k+i)%foliage.length];
        leaves.push({x:px,y:py,z:pz,width:w*2.25,length:w*1.26,turn:yaw,pitch:random()*.89,roll:random()-.5,style:k%4,tint});
        if(k%5===0)tips.add("orb",px,py-.13,pz,w*.77,w*.48,w*.64,foliage[(i+2)%foliage.length],{finish:"paint",shadow:false});
        if((i===0||i===1)&&k%4===1)tips.add("sphere",px,py-.28,pz,.125,.128,.122,i===0?"#d69052":"#dcac5d",{shadow:false});
      }
    }
  }
  tips.flush();
  const sprays=addLeafSprays(root,leaves,true);
  return {sprays,placements};
}

export function villageHub(root,height,field){
  villageGround(root,height,field.outlook);
  const {add,flush}=batches(root,undefined,14);
  const random=seeded(19863);
  const rooms=[];
  const obstacles=field.props.filter(([kind])=>kind==="house").map(([,x,z])=>[x,height(x,z),z,1.81,1.33,2.69]);
  const care=field.points.map(p=>exhibit(root,p,height,rooms,obstacles)).find(Boolean);
  for(const [x,z,scale] of [[-9,-7,1.04],[6,-8,1.12],[12,-5,.96],[-13,1,.93],[-11.5,-13,.92],[10.2,-14,1.02]]){
    const rootHouse=joint(root,x,height(x,z),z);
    rootHouse.scale.setScalar(scale);
    pavilion(rootHouse,{closed:true,distant:z<-11});
  }
  for(let i=0;i<20;i++){
    const x=(i-9.5)*6.55,z=-32-random()*24;
    add("rock",x,1.8+random()*3.2,z,10+random()*9,5+random()*8,8+random()*11,i%2?"#61827b":"#709087",{turn:random()*TAU,shadow:false});
  }
  for(let i=0;i<1550;i++){
    const x=(random()-.5)*35,z=13-random()*33;
    if(Math.abs(x)<2.47&&z>-8||Math.hypot(x*.58,(z-1.7)*.64)<3.34)continue;
    if(field.points.some(p=>Math.hypot(p.x-x,p.z-z)<1.28))continue;
    const y=height(x,z);
    const size=random();
    add("dart",x,y-.034,z,.16+size*.34,.083+size*.32,.43+size*.44,foliage[i%foliage.length],{turn:random()*TAU,finish:"herb",shadow:false});
    if(i%11===0) {
      add("sphere",x,y+.12+size*.22,z,.061+size*.09,.048,.06,i%2?"#d8b168":"#d3a6a2",{shadow:false});
      add("rail",x,y+.066+size*.11,z,.019,.137+size*.22,.018,"#628558",{shadow:false});
    }
  }
  for(let i=0;i<73;i++) {
    const z=10.1-i*.303,x=(i%2?1:-1)*(2.22+Math.sin(z*.38)*.39+random()*.25);
    add("pebble",x,height(x,z)-.019,z,.117+random()*.16,.072+random()*.09,.153+random()*.18,
      i%2?"#b5aa91":"#8e9680",{turn:random()*TAU,finish:"stone",shadow:false});
  }
  const symbol=joint(root,2.87,height(2.87,-8.81),-8.81);
  for(const [y,w,h,d,tone] of [[.074,1.26,.18,1.16,"#777f70"],[.222,.98,.159,.95,stone],[.408,.67,.24,.65,"#76745d"]]){
    put(symbol,"disk",0,y,0,w,h,d,tone,{finish:"stone"});
  }
  put(symbol,"bowl",0,.772,0,1.14,.67,1.09,"#7f6850",{finish:"metal"});
  put(symbol,"disk",0,1.074,0,1.108,.123,1.08,"#b88a59",{finish:"metal"});
  put(symbol,"jewel",0,1.19,0,.209,.223,.217,"#c9a363",{finish:"metal"});
  flush();
  const canopy=villageTrees(root,height);
  for(const [x,z,scale] of canopy.placements)obstacles.push([x,height(x,z),z,.62*scale,.62*scale,3.55*scale]);
  return {waterClocks:[],obstacles,rooms,landmarks:[],care,
    surface(x,z){
      const ground=height(x,z);
      let floor=ground;
      for(const room of rooms){
        const {y,w,d}=room.deck;
        floor=Math.max(floor,ground+(y-ground)*platformHeight(x,z,room.x,room.z,w,d));
      }
      return floor;
    },
    update(quality,scale){canopy.sprays.castShadow=quality!=="light"&&scale>.86;},
    get report(){return {stations:field.points.length,trees:canopy.placements.length,careHearth:Boolean(care)};}};
}
