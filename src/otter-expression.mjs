import * as T from "three";
import { blend,clamp,smooth } from "./visual.mjs";

const layers=[
  [0,.021,.004,"#ead7b5"],
  [0,.004,-.006,"#c79981"],
  [.06,-.003,.005,"#68393d"],
  [.42,0,.060,"#28171f"],
  [.85,0,.044,"#492731"],
  [1,.005,.005,"#875253"],
  [1,-.004,-.003,"#c9917e"],
  [1,-.027,.009,"#e6c6a4"]
];

export function sculptOtterMouth(head,material){
  const count=30,stride=count+1;
  const points=new T.Float32BufferAttribute(new Float32Array(stride*layers.length*3),3);
  points.setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry(),uv=[],indices=[],colors=[];
  const cheek=new T.Color("#dec09f"),tone=new T.Color();
  const dyes=layers.map(layer=>new T.Color(layer[3]));
  for(let row=0;row<layers.length;row++){
    for(let i=0;i<=count;i++){
      const s=i/count,u=s*2-1,slot=row*stride+i;
      uv.push(s,row/(layers.length-1));
      tone.copy(dyes[row]).lerp(cheek,smooth(.79,1,Math.abs(u))*.95);
      colors.push(tone.r,tone.g,tone.b);
      if(i<count&&row<layers.length-1)indices.push(slot,slot+1,slot+stride,slot+1,slot+stride+1,slot+stride);
    }
  }
  geometry.setAttribute("position",points);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const mouth=new T.Mesh(geometry,material);
  mouth.name="Otter lip and mouth cavity";
  mouth.receiveShadow=true;
  mouth.userData.geometry=true;
  mouth.frustumCulled=false;
  head.add(mouth);

  let lastOpen=-1,lastSmile=-1,lastStrain=-1;
  function shape(open,smile,strain){
    if(Math.abs(open-lastOpen)+Math.abs(smile-lastSmile)+Math.abs(strain-lastStrain)<.004)return;
    lastOpen=open;lastSmile=smile;lastStrain=strain;
    const gape=.010+open*.113;
    const width=.148+smile*.023-strain*.016;
    for(let i=0;i<=count;i++){
      const u=i/count*2-1,edge=u*u;
      const center=Math.sqrt(Math.max(0,1-edge));
      const seam=-.148+edge*(.019+smile*.026-strain*.016)+open*center*.015;
      const surface=-.418+edge*.130+open*.020*edge-strain*.008*center;
      for(let row=0;row<layers.length;row++){
        const [t,dy,dz]=layers[row];
        const lower=t*gape*center;
        const throat=t*open*.024;
        points.setXYZ(row*stride+i,u*width*(1-t*open*.055),seam+dy*center-lower,surface+dz*center+throat);
      }
    }
    points.needsUpdate=true;
    geometry.computeVertexNormals();
  }

  shape(.13,.30,0);
  return {shape};
}

export function otterEyeAim(){
  const local=new T.Vector3(),hands=new T.Vector3(),sample=new T.Vector3();
  let yaw=0,pitch=0;
  function look(head,target,out){
    head.worldToLocal(sample.copy(target));
    const horizontal=Math.atan2(sample.x,Math.max(.14,-sample.z));
    const vertical=Math.atan2(sample.y,Math.hypot(sample.x,sample.z));
    return out.set(clamp(horizontal,-1.02,1.02),clamp(vertical,-.80,.65),0);
  }
  function update(head,focus,pawTips,cup,dt,still){
    let strength=0;
    if(focus){
      look(head,focus.opponent,local);
      if(focus.exchange>.003)local.lerp(look(head,focus.explorer,hands),focus.exchange);
      const held=cup*(1-focus.release*.94)*.82;
      if(held>.003){
        pawTips[0].getWorldPosition(hands);
        hands.lerp(pawTips[1].getWorldPosition(sample),.5);
        local.lerp(look(head,hands,hands),held);
      }
      strength=1;
    }else local.set(0,0,0);
    const fade=still?1:1-Math.exp(-dt*19);
    yaw=blend(yaw,local.x,fade);
    pitch=blend(pitch,local.y,fade);
    head.rotation.y-=yaw*.18;
    head.rotation.x+=pitch*.16;
    return {x:yaw,y:pitch,tracking:strength,exchange:focus?.exchange??0,held:cup*(1-(focus?.release??1))};
  }
  return {update};
}
