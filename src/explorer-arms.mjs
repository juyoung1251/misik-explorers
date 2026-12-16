import * as T from "three";
import { blend, clamp } from "./visual.mjs";

const down=new T.Vector3(0,-1,0);

export function directExplorerArms(arms) {
  const rigs=arms.map(({arm,elbow,hand})=>({
    arm,elbow,hand,
    shoulderLength:elbow.position.length(),forearmLength:hand.position.length(),
    shoulderRest:elbow.position.clone().normalize(),forearmRest:hand.position.clone().normalize()
  }));
  const goal=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3(),upper=new T.Vector3(),lower=new T.Vector3(),
    fingers=new T.Vector3();
  const shoulder=new T.Quaternion(),elbowTurn=new T.Quaternion(),wrist=new T.Quaternion(),inverse=new T.Quaternion(),roll=new T.Quaternion();

  function reach(rig,handRoll,weight) {
    const {arm,elbow,hand,shoulderLength,forearmLength,shoulderRest,forearmRest}=rig;
    axis.copy(goal).sub(arm.position);
    const span=clamp(axis.length(),.105,shoulderLength+forearmLength-.008);
    axis.normalize();
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const along=(shoulderLength*shoulderLength+span*span-forearmLength*forearmLength)/(2*span);
    const height=Math.sqrt(Math.max(0,shoulderLength*shoulderLength-along*along));
    upper.copy(axis).multiplyScalar(along).addScaledVector(bend,height);
    lower.copy(axis).multiplyScalar(span).sub(upper).normalize();
    shoulder.setFromUnitVectors(shoulderRest,upper.normalize());
    inverse.copy(shoulder).invert();
    elbowTurn.setFromUnitVectors(forearmRest,lower.applyQuaternion(inverse).normalize());
    inverse.copy(shoulder).multiply(elbowTurn).invert();
    wrist.setFromUnitVectors(down,fingers.applyQuaternion(inverse).normalize());
    roll.setFromAxisAngle(down,handRoll);
    wrist.multiply(roll);
    arm.quaternion.slerp(shoulder,weight);
    elbow.quaternion.slerp(elbowTurn,weight);
    hand.quaternion.slerp(wrist,weight);
  }

  return function direct(index,{ready=0,send=0,cover=0,element,lookYaw,lookPitch}) {
    const right=index===1,side=right?1:-1,rig=rigs[index];
    const guide=Math.max(ready*.91,send);
    const weight=Math.max(guide,cover);
    if(weight<.005)return;
    const fire=element==="ember",healing=element==="heal",double=element==="double";
    const lead=right||healing||double;
    const advance=guide>0?send/guide:0;
    if(cover>guide){
      goal.set(side*(right?.137:.033),right?1.21:1.69,right?-.301:-.235);
      bend.set(side*.95,-.55,.26);
      fingers.set(-side*.83,right?.04:.44,-.27);
      reach(rig,side*(right?.76:1.38),weight);
      return;
    }
    const handHeight=fire?blend(1.46,1.50,advance):healing?blend(1.09,1.30,advance):blend(1.55,1.32,advance);
    const outer=side*(double?blend(.52,.17,advance):.31);
    goal.set(lead?outer-lookYaw*.18:side*.40,
      lead?handHeight+lookPitch*.16:1.08+ready*.12,
      lead?blend(-.157,-.381,advance):-.06);
    bend.set(side*.87,-.71,.25);
    fingers.set(lead?-lookYaw*.62:side*.05,
      lead?blend(.52,healing?.46:lookPitch*.92,advance):-.74,lead?blend(-.63,-.98,advance):-.61);
    reach(rig,side*blend(.58,.16,advance),weight*(lead?1:.68));
  };
}
