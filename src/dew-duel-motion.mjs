import * as T from "three";
import { clamp, smooth } from "./visual.mjs";

const turnToward=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export function balanceForestDuel(body,feet,sole) {
  const point=new T.Vector3(),level=new T.Quaternion(),footRotation=new T.Quaternion();
  const rotation=new T.Euler(),parentRotation=new T.Quaternion(),bodyPoint=new T.Vector3();
  const rest=feet.map(foot=>foot.position.clone());
  function pose({ground,turn,feetFrom=null,lead=0,lift=0,spread=0,rootTravel=0}) {
    body.updateWorldMatrix(true,false);
    body.getWorldQuaternion(parentRotation).invert();
    for(let i=0;i<feet.length;i++){
      const side=i?1:-1,foot=feet[i],at=rest[i];
      const reach=(i?lead:-lead*.22)+(i?-.042:.068);
      bodyPoint.set(at.x+side*spread,sole,at.z-reach);
      const root=body.parent;
      root.localToWorld(bodyPoint);
      if(feetFrom) {
        const [dx,dz]=feetFrom;
        const resistance=rootTravel*(i?.52:1);
        bodyPoint.x-=clamp(dx,-.72,.72)*resistance;
        bodyPoint.z-=clamp(dz,-.72,.72)*resistance;
      }
      const hop=i?lift:lift*.47;
      const lean=i?hop*.52:-hop*.41;
      bodyPoint.y=ground(bodyPoint.x,bodyPoint.z)+.019+hop;
      point.copy(bodyPoint);
      body.worldToLocal(point);
      level.setFromEuler(rotation.set(lean,turn+side*.092,side*hop*.075,"YXZ"));
      footRotation.multiplyQuaternions(parentRotation,level);
      point.y-=sole;
      foot.position.copy(point);
      foot.quaternion.copy(footRotation);
    }
  }
  function reset() {
    for(const [i,foot] of feet.entries()){
      foot.position.copy(rest[i]);foot.rotation.y=foot.rotation.z=0;
    }
  }
  return {pose,reset};
}

export function forestOtterStance(body,groups,duel) {
  const {turn,direction,still,time,cup,push,hurt,flinch,brace,quiet}=duel;
  const eyeTurn=clamp(turnToward(turn,direction),-.53,.57);
  const bated=still?0:Math.sin(time*3.1)*.034;
  const anticipation=quiet*.12+cup*.30+Math.max(hurt,flinch)*.18;
  const ready=quiet*(.40-bated);
  body.rotation.x+=ready*.24+cup*.12-push*.26;
  body.rotation.z+=ready*.13-hurt*.16;
  groups.head.rotation.y+=eyeTurn*(.59+quiet*.32)*(1-push*.26);
  groups.head.rotation.x-=quiet*.16+cup*.10-push*.10-hurt*.22;
  for(const [i,arm] of groups.arms.entries()){
    if(cup+push>.012)continue;
    const side=i?1:-1;
    arm.rotation.x+=ready*(i?.66:1.25)-hurt*.40+brace*.23;
    arm.rotation.z+=side*(ready*.40-hurt*.17);
  }
  return {focus:anticipation,sight:eyeTurn};
}

export function dewCameraBeat(pose,hostile) {
  const {element,age}=pose;
  const envelope=(rise,crest,hold,end)=>smooth(rise,crest,age)*(1-smooth(hold,end,age));
  if(element==="water"&&!hostile) {
    return [envelope(.025,.196,.235,.395),envelope(.291,.464,.565,.947)];
  }
  if(element==="sporeGust"&&hostile) {
    return [-envelope(.045,.275,.329,.543),-envelope(.42,.59,.676,1.06)];
  }
  return [0,0];
}
