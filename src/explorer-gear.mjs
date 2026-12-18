import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PI, TAU, batches, joint, mat, put } from "./visual.mjs";

const rounded=new RoundedBoxGeometry(1,1,1,2,.19);
const graphite="#222d41", shell="#e5ecea", trim="#233c52";

export const explorerColors={
  hero:{shade:"#183e5d",fabric:"#247e94",light:"#61c5c4",panel:"#e8eeeb",tab:"#fa8669",
    hair:["#202039","#595176"],skin:["#bd7d6e","#ffd3b4","#ec9c92"]},
  keeper:{shade:"#292947",fabric:"#585178",light:"#8d88ac",panel:"#b9b8c9",tab:"#d7ab76",
    hair:["#434455","#a5a8bd"],skin:["#8c584b","#d29d80","#c68172"]}
};

function pad(root,x,y,z,w,h,d,color,roll=0,finish="paint"){
  const mesh=new T.Mesh(rounded,mat(color,finish));
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  mesh.rotation.z=roll;
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return mesh;
}

function badge(root,x,y,z,tint,size,facing=1){
  const stamp=joint(root,x,y,z);
  stamp.scale.setScalar(size);
  stamp.rotation.y=facing<0?PI:0;
  const {add,flush}=batches(stamp);
  add("box",0,.024,.017,.10,.017,.013,tint,{tilt:.61,shadow:false});
  add("box",0,.024,.017,.10,.017,.013,tint,{tilt:-.61,shadow:false});
  add("jewel",0,-.020,.019,.035,.047,.015,tint,{shadow:false});
  flush();
}

export function trailClips(head,color,keeper){
  const side=keeper?-1:1;
  const slide=joint(head,side*.181,.133,-.192);
  slide.rotation.set(.15,-side*.58,side*.31);
  const {add,flush}=batches(slide);
  add("box",0,0,0,.079,.019,.018,"#283446",{shadow:false});
  add("box",0,0,-.010,.068,.012,.013,color,{shadow:false});
  add("box",side*.005,-.029,.002,.054,.010,.014,shell,{tilt:.13*side,shadow:false});
  if(keeper){
    add("ring",side*.039,-.181,.173,.070,.084,.076,color,{finish:"metal",shadow:false});
  }
  flush();
}

export function keeperGlasses(head){
  const frames=batches(head);
  for(const side of [-1,1]){
    frames.add("ring",side*.105,-.020,-.221,.139,.100,.188,"#7f6459",{turn:side*-.14,finish:"metal",shadow:false});
    frames.add("box",side*.178,-.013,-.206,.040,.012,.023,"#7f6459",{turn:side*.31,finish:"metal",shadow:false});
    frames.add("box",side*.202,-.014,-.142,.014,.012,.113,"#7f6459",{turn:side*.12,finish:"metal",shadow:false});
  }
  frames.add("box",0,-.009,-.230,.083,.012,.014,"#a7866f",{finish:"metal",shadow:false});
  frames.flush();
}

export function expeditionPack(body,colors,keeper){
  const anchor=joint(body,0,1.380,.214);
  const pack=joint(anchor,0,-.232,.077);
  if(keeper)pack.scale.set(.84,.86,.77);
  const bodyColor=keeper?"#3b3851":"#203d56";
  pad(pack,0,-.036,.023,.472,.530,.333,graphite,0,"fabric");
  pad(pack,0,-.015,.073,.488,.509,.304,bodyColor,0,"fabric");
  pad(pack,0,-.044,.217,.387,.384,.091,colors.fabric,0,"fabric");
  pad(pack,0,.145,.163,.425,.166,.199,colors.panel,0,"fabric");
  pad(pack,0,-.191,.177,.421,.135,.156,trim,0,"fabric");
  pad(pack,0,-.022,.269,.166,.128,.019,trim);
  badge(pack,0,-.022,.278,colors.panel,.94);
  const {add,flush}=batches(pack);
  add("ring",0,.248,.071,.151,.083,.073,trim,{shadow:false});
  for(const side of [-1,1]){
    add("box",side*.135,-.126,.245,.068,.151,.023,colors.tab,{tilt:side*.075});
    add("box",side*.135,-.124,.260,.076,.038,.023,graphite,{tilt:side*.075});
    add("box",side*.135,-.121,.274,.044,.013,.012,colors.panel,{tilt:side*.075});
    for(let i=0;i<13;i++){
      add("box",side*.153,.111-i*.012,.236+i*.001,.024,.005,.011,colors.light,{shadow:false});
    }
  }
  add("box",-.057,.126,.264,.095,.025,.018,colors.tab,{shadow:false});
  flush();
  if(!keeper){
    const flask=joint(pack,.245,-.075,.058);
    flask.rotation.z=.12;
    put(flask,"bowl",0,-.001,0,.138,.246,.138,"#69b2b8",{finish:"glaze"});
    put(flask,"disk",0,.122,0,.134,.045,.134,colors.tab);
    pad(flask,0,-.074,.027,.149,.117,.142,trim,0,"fabric");
  }
  return anchor;
}

export function jacketDetails(body,colors){
  const mark=joint(body,.153,1.263,-.211);
  mark.rotation.y=-.42;
  pad(mark,0,0,-.027,.115,.085,.024,trim);
  badge(mark,0,0,-.039,colors.panel,.64,-1);
  const pull=joint(body,-.012,1.365,-.213);
  put(pull,"box",0,0,-.009,.029,.056,.012,graphite,{tilt:.08});
  put(pull,"box",0,-.014,-.016,.020,.068,.014,colors.tab,{tilt:.08});
}

export function trailCargo(upper,side,colors){
  const pouch=joint(upper,side*.125,-.158,.008);
  pouch.rotation.set(-.12,side*.15,-side*.07);
  pad(pouch,side*.021,0,0,.082,.168,.176,"#34465e",0,"fabric");
  pad(pouch,side*.032,.057,-.002,.077,.058,.159,"#466178",0,"fabric");
  pad(pouch,side*.049,.052,-.056,.047,.034,.048,colors.tab);
}

export function trailBootDetails(ankle,side,colors){
  const set=batches(ankle);
  for(let i=0;i<4;i++){
    const y=-.102+i*.030,z=-.249+i*.039,width=.101-i*.002;
    set.add("box",0,y,z,.125,.009,.018,shell,{tilt:i%2?.11:-.10,shadow:false});
    for(const end of [-1,1])set.add("sphere",end*width*.58,y,z+.001,.026,.021,.029,trim,{shadow:false});
  }
  for(let i=0;i<5;i++){
    const z=-.254+i*.081;
    const x=.108+Math.sin((i+1)*TAU/12)*.026;
    for(const end of [-1,1])set.add("box",end*x,-.179,z,.029,.029,.047,trim,{turn:end*.22,shadow:false});
  }
  set.add("box",side*.118,-.069,-.019,.029,.045,.077,colors.tab,{pitch:-.34,shadow:false});
  set.flush();
}

export function wristTerminal(elbow,side,colors){
  const hub=joint(elbow,side*.014,-.129,-.065);
  hub.rotation.x=.09;
  pad(hub,0,-.001,0,.172,.080,.092,trim,0,"fabric");
  pad(hub,0,.001,-.054,.129,.122,.055,graphite,0,"metal");
  pad(hub,0,.002,-.083,.106,.096,.011,colors.light);
  badge(hub,0,0,-.090,trim,.66,-1);
}
