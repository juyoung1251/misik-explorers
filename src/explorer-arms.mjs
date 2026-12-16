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

  return function direct(index,{ready=0,send=0,cover=0,impact=0,point=0,commit=0,element,lookYaw,lookPitch,aim}) {
    const right=index===1,side=right?1:-1,rig=rigs[index];
    const guide=Math.max(ready*.91,send);
    const weight=Math.max(guide,cover);
    if(weight<.005)return;
    const fire=element==="ember",healing=element==="heal",double=element==="double";
    const lead=right||healing||double;
    const advance=guide>0?send/guide:0;
    if(cover>guide){
      goal.set(right?.153:-.105,right?1.265:1.678-impact*.047,right?-.273:-.253+impact*.037);
      bend.set(side*.94,right?-.67:-.43,.33);
      fingers.set(right?-.79:.88,right?.13:.36,-.39);
      reach(rig,side*(right?.73:1.22),weight);
      return;
    }
    if(right&&point>.06){
      const turn=aim?clamp((aim.x-rig.arm.position.x)/(Math.hypot(aim.x,aim.z)||1),-.78,.78):-lookYaw;
      goal.set(.306+turn*point*.29,blend(1.51,1.484,point)+lookPitch*.24,-.398-commit*.058+Math.abs(turn)*.07);
      bend.set(.65,-.82,.21);
      fingers.set(-lookYaw*.97,blend(.24,lookPitch*.69,point),-.99);
      if(aim)fingers.lerp(upper.copy(aim).sub(goal).normalize(),point*.94);
      reach(rig,blend(.63,.13,point),Math.max(guide,point));
      return;
    }
    const handHeight=fire?blend(1.48,1.53,advance):healing?blend(1.09,1.30,advance):blend(1.53,1.39,advance);
    const outer=side*(double?blend(.51,.18,advance):healing?.235:.285);
    goal.set(lead?outer-lookYaw*.26:side*.392,
      lead?handHeight+lookPitch*.16:1.08+ready*.12,
      lead?blend(-.185,healing?-.359:-.433,advance):-.086);
    bend.set(side*.82,-.87,.21);
    fingers.set(lead?-lookYaw*.88:side*.054,
      lead?blend(.54,healing?.47:lookPitch*.86,advance):-.74,lead?blend(-.66,-.98,advance):-.57);
    if(aim&&lead&&!healing)fingers.lerp(upper.copy(aim).sub(goal).normalize(),advance*(double?.22:.43));
    reach(rig,side*blend(.60,healing?.67:.23,advance),weight*(lead?1:.68));
  };
}
