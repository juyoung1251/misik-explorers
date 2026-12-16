import * as T from "three";
import { clamp } from "./visual.mjs";

export function pierFooting(body,limbs){
  const toes=limbs.map(({hip,knee,toe,side})=>({
    hip,knee,toe,side,
    thigh:knee.position.length(),shin:toe.position.length(),
    thighRest:knee.position.clone().normalize(),shinRest:toe.position.clone().normalize()
  }));
  const world=new T.Vector3(),aim=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3();
  const lead=new T.Vector3(),trail=new T.Vector3(),wear=new T.Vector3(),flat=new T.Vector3();
  const thighRot=new T.Quaternion(),kneeRot=new T.Quaternion(),inverse=new T.Quaternion();
  const face=new T.Quaternion(),bodyTurn=new T.Quaternion(),sole=new T.Quaternion(),level=new T.Quaternion();
  const pitch=new T.Euler();
  let planted=0,largest=.0;
  return {
    plant(terrain,turn,weight){
      planted=0;largest=0;
      if(!terrain||weight<.02)return;
      body.updateWorldMatrix(true,true);
      body.getWorldQuaternion(bodyTurn);
      body.getWorldScale(wear);
      for(const {hip,knee,toe,side,thigh,shin,thighRest,shinRest} of toes){
        toe.getWorldPosition(world);
        const floor=terrain(world.x,world.z)+.010;
        world.y=floor+.159*wear.y;
        aim.copy(world);
        body.worldToLocal(aim);
        axis.subVectors(aim,hip.position);
        const reach=clamp(axis.length(),.096,thigh+shin-.0015);
        if(axis.lengthSq()<.0001)continue;
        axis.normalize();
        bend.set(side*.31,1,.27).addScaledVector(axis,-bend.dot(axis)).normalize();
        const end=(thigh*thigh+reach*reach-shin*shin)/(2*reach);
        lead.copy(axis).multiplyScalar(end).addScaledVector(bend,Math.sqrt(Math.max(0,thigh*thigh-end*end)));
        trail.copy(axis).multiplyScalar(reach).sub(lead).normalize();
        thighRot.setFromUnitVectors(thighRest,lead.normalize());
        inverse.copy(thighRot).invert();
        kneeRot.setFromUnitVectors(shinRest,trail.applyQuaternion(inverse));
        hip.quaternion.slerp(thighRot,weight);
        knee.quaternion.slerp(kneeRot,weight);
        face.copy(bodyTurn).multiply(hip.quaternion).multiply(knee.quaternion).invert();
        level.setFromEuler(pitch.set(0,turn+side*.095,0,"YXZ"));
        sole.multiplyQuaternions(face,level);
        toe.quaternion.slerp(sole,weight);
        toe.localToWorld(flat.set(0,-.159,0));
        largest=Math.max(largest,Math.abs(flat.y-floor));
        if(Math.abs(flat.y-floor)<.12)planted++;
      }
    },
    get report(){return {feet:planted,largestGap:largest};}
  };
}
