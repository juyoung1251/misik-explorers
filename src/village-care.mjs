import * as T from "three";
import { PI, TAU, seeded, smooth } from "./visual.mjs";
import { forgeMistTexture } from "./forge-court.mjs";

const duration=1.76;
const gold=new T.Color("#ffc983"),green=new T.Color("#a9e9bd");

export function villageCarePose(recovery,time,still){
  if(still||!recovery)return 0;
  const age=time-recovery.time;
  return smooth(.05,.31,age)*(1-smooth(.45,1.23,age))*(recovery.amount>0?1:.44);
}

export function villageCare(parent,hearth){
  const rings=[];
  for(let i=0;i<2;i++){
    const material=new T.MeshBasicMaterial({color:i?gold:green,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
    const ring=new T.Mesh(new T.RingGeometry(.46,.51,58),material);
    ring.rotation.x=-PI*.5;ring.visible=false;
    ring.userData={geometry:true,material:true};parent.add(ring);rings.push(ring);
  }
  const count=48;
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({color:"#ffffff"}),count);
  sparks.frustumCulled=false;sparks.visible=false;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sparks.userData={geometry:true,material:true};parent.add(sparks);
  const glow=new T.PointLight(green,0,4.17,1.6);parent.add(glow);
  const steam=[];
  for(let i=0;i<5;i++){
    const puff=new T.Sprite(new T.SpriteMaterial({map:forgeMistTexture(),color:"#f0e6c8",transparent:true,depthWrite:false,opacity:0}));
    puff.userData.material=true;parent.add(puff);steam.push(puff);
  }
  const rand=seeded(720169),seeds=Array.from({length:count},()=>[rand(),rand(),rand(),rand()]);
  const pose=new T.Object3D(),tint=new T.Color();
  let active="",shown=0;

  function draw(frame,quality,height){
    const {time,still,recovery,friend}=frame;
    const clock=still?0:time;
    const age=recovery?time-recovery.time:Infinity;
    active=age>=0&&age<duration?recovery.place:"";
    const earned=Boolean(active&&recovery.amount);
    const wave=active?smooth(0,.23,age)*(1-smooth(.64,duration,age)):0;
    if(hearth){
      hearth.lantern.intensity=10.3+Math.sin(clock*4.2)*.74+(active==="shelter"?wave*7.8:0);
      for(const [i,puff] of steam.entries()){
        const t=(clock*.30+i*.201)%1;
        puff.visible=quality!=="light"||i%2===0;
        puff.position.set(hearth.x+t*t*.49+Math.sin(i+t*8)*.16,hearth.y+.06+t*1.36,hearth.z+Math.cos(i+t*5)*.16);
        puff.scale.set(.28+t*.88,.32+t*.91,1);
        puff.material.opacity=(.21+(active==="shelter"?wave*.22:0))*smooth(0,.22,t)*(1-smooth(.47,1,t));
        puff.material.rotation=i*.67+t*.72;
      }
    }
    shown=0;sparks.visible=false;glow.intensity=0;
    for(const ring of rings)ring.visible=false;
    if(!active||!friend)return;
    const ground=height(friend.x,friend.z);
    glow.position.set(friend.x,ground+.55,friend.z+.32);
    glow.color.copy(earned?green:gold);
    glow.intensity=wave*(still?2.7:earned?10.5:5.5);
    if(still)return;
    for(const [i,ring] of rings.entries()){
      const t=age-i*.235;
      if(t<0||t>1.14)continue;
      const diameter=.58+2.64*smooth(0,1.04,t);
      ring.position.set(friend.x,ground+.081+i*.013,friend.z);
      ring.scale.setScalar(diameter);
      ring.material.opacity=smooth(.011,.19,t)*(1-smooth(.29,1.14,t))*(earned?.79:.43);
      ring.visible=true;
    }
    for(let i=0;i<(quality==="light"?20:count);i++){
      const [u,v,w,k]=seeds[i],t=age-v*.49;
      if(t<0||t>1.02)continue;
      const a=u*TAU+t*(.68+w*.81),r=.19+k*.68+t*.17;
      const light=smooth(.01,.18,t)*(1-smooth(.57,1.02,t));
      const size=(.016+w*.039)*light*(earned?1:.69);
      pose.position.set(friend.x+Math.sin(a)*r,ground+.10+t*(.71+k*.76)+v*.19,friend.z+Math.cos(a)*r);
      pose.rotation.set(u*TAU+t*3.7,v*TAU,w*TAU+t*4);
      pose.scale.set(size,size*(1.2+k*1.3),size);
      pose.updateMatrix();sparks.setMatrixAt(shown,pose.matrix);
      sparks.setColorAt(shown++,tint.copy(earned?green:gold).lerp(gold,k*.79));
    }
    sparks.count=shown;sparks.visible=shown>0;sparks.instanceMatrix.needsUpdate=true;
    if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true;
  }
  return {draw,get report(){return {active,motes:shown,rings:rings.filter(ring=>ring.visible).length};}};
}
