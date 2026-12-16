import * as T from "three";
import { TAU, seeded, smooth } from "./visual.mjs";

function leafGeometry(){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute([
    -.56,0,0, -.28,-.08,-.25, .19,-.06,-.23, .59,.04,0,
    .22,-.05,.21, -.29,-.08,.23, .015,.071,0
  ],3));
  geometry.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);
  geometry.computeVertexNormals();
  return geometry;
}

export function dewImpactLitter(parent){
  const count=48;
  const leaves=new T.InstancedMesh(leafGeometry(),new T.MeshStandardMaterial({
    color:"#ffffff",side:T.DoubleSide,roughness:.84
  }),count);
  leaves.visible=false;
  leaves.count=0;
  leaves.frustumCulled=false;
  leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(leaves);
  const bounce=new T.PointLight("#d2eff1",0,4.8,2);
  parent.add(bounce);
  const random=seeded(858423);
  const seeds=Array.from({length:count},()=>{
    const a=random()*TAU;
    return {a,x:Math.cos(a),z:Math.sin(a),radius:.12+random()*.40,height:.36+random()*.82,
      reach:.42+random()*1.56,spin:3+random()*8,delay:random()*.17,size:.05+random()*.087,shade:random()};
  });
  const pose=new T.Object3D(),tint=new T.Color(),flow=new T.Vector2();
  const moss=new T.Color("#788441"),copper=new T.Color("#c68f5d"),bark=new T.Color("#705147");
  let pulse=null,seen=null,lit=0,planted=false,stepPulse=null,seenStep=null,stepLeaves=0;

  function clear(){
    pulse=seen=null;
    stepPulse=seenStep=null;
    stepLeaves=0;
    leaves.visible=false;
    leaves.count=0;
    bounce.intensity=lit=0;
    planted=false;
  }

  function draw(hit,duel,time,terrain,light,still){
    if(still||!duel?.forest){clear();return;}
    const entry=duel.opening;
    if(!planted&&entry&&entry.age>=.65&&entry.age<.91){
      const [x,,z]=duel.A;
      flow.set(duel.B[0]-x,duel.B[2]-z).normalize();
      stepPulse={at:time-entry.age+.65,x:x+flow.x*.18,z:z+flow.y*.18,dx:flow.x,dz:flow.y,power:.54,kind:"step"};
      planted=true;
    }
    if(hit&&hit!==seen&&hit.amount>0&&["water","sporeGust"].includes(hit.effect)&&time-hit.time>=hit.delay/1000){
      const source=duel.hostile?duel.B:duel.A,target=duel.hostile?duel.A:duel.B;
      flow.set(target[0]-source[0],target[2]-source[2]).normalize();
      pulse={at:hit.time+hit.delay/1000,x:target[0],z:target[2],dx:flow.x,dz:flow.y,power:Math.min(1.3,.53+hit.amount*.023),kind:hit.effect};
      seen=hit;
    }
    const foot=duel.elderPlant;
    if(foot&&foot.when!==seenStep){
      const {x,z,bearing,when,force}=foot;
      stepPulse={at:when,x,z,dx:Math.sin(bearing),dz:Math.cos(bearing),power:force*.73,kind:"rootStep"};
      seenStep=when;
    }
    leaves.visible=false;
    leaves.count=0;
    stepLeaves=0;
    bounce.intensity=lit=0;
    if(pulse&&time-pulse.at>1.28)pulse=null;
    if(stepPulse&&time-stepPulse.at>.72)stepPulse=null;
    if(pulse&&!light){
      const {x,z,dx,dz,at,power,kind}=pulse,age=time-at;
      const spores=kind==="sporeGust";
      bounce.color.set(spores?"#ffdc92":"#c6f2ff");
      bounce.position.set(x-dx*.35,terrain(x,z)+(spores?.64:.37),z-dz*.35);
      bounce.intensity=lit=smooth(0,.052,age)*(1-smooth(.12,.405,age))*(spores?17.8:3.6)*power;
    }
    // Draw the landing first so the small scatter at the foot remains readable
    // while debris from the actual attack is still settling.
    for(const current of [stepPulse,pulse]){
      if(!current)continue;
      const {x,z,dx,dz,at,power,kind}=current,age=time-at;
      const step=current===stepPulse,spores=kind==="sporeGust";
      const max=step?(light?8:15):light?19:count;
      for(let i=0;i<max&&leaves.count<count;i++){
        const seed=seeds[i],t=(age-seed.delay*(step?.44:1))/(step?.47:spores?1.04:.91);
        if(t<=0||t>=1)continue;
        const drift=(1-Math.pow(1-t,1.72))*seed.reach*power;
        const r=seed.radius*(step?.64:1)+drift*.59,along=drift*(spores?1.03:.54);
        const px=x+seed.x*r+dx*along,pz=z+seed.z*r+dz*along;
        const arc=Math.sin(t*Math.PI)*seed.height*power*(step?.33:1);
        const scale=seed.size*smooth(0,.12,t)*(1-smooth(.76,1,t));
        pose.position.set(px,terrain(px,pz)+.025+arc,pz);
        pose.rotation.set(seed.a+t*seed.spin,seed.a+t*1.81,t*seed.spin*.46);
        pose.scale.set(scale,scale,scale*(.67+seed.shade*.48));
        pose.updateMatrix();
        const slot=leaves.count++;
        leaves.setMatrixAt(slot,pose.matrix);
        tint.copy(i%4?moss:bark).lerp(copper,seed.shade*.71);
        leaves.setColorAt(slot,tint);
        if(step)stepLeaves++;
      }
    }
    leaves.visible=leaves.count>0;
    leaves.instanceMatrix.needsUpdate=true;
    if(leaves.instanceColor)leaves.instanceColor.needsUpdate=true;
  }
  return {clear,draw,get report(){return {leaves:leaves.count,light:lit,kind:pulse?.kind??stepPulse?.kind??null,
    stepLeaves,step:stepPulse?.kind??null};}};
}
