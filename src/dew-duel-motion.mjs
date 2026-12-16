import * as T from "three";
import { clamp, smooth } from "./visual.mjs";

const turnToward=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const cue=(age,inAt,peak,hold,outAt)=>smooth(inAt,peak,age)*(1-smooth(hold,outAt,age));

export function dewChallenge(age){
  if(age<0||age>1.39)return null;
  const distance=1-smooth(.08,.65,age);
  const step=cue(age,.10,.24,.33,.48)+cue(age,.36,.49,.56,.73);
  const lift=cue(age,.13,.34,.48,.91);
  const eyes=cue(age,.10,.43,.65,.96);
  const touch=cue(age,.61,.72,.775,1.14);
  return {age,distance,step,lift,eyes,touch,camera:1-smooth(.13,1.10,age)};
}

// These poses follow the windup, release, and contact of the existing attacks.
// Wide expressions stay readable when the actors are seen in profile.
export function dewPerformance(pose,hostile,ageOfQuestion,damage){
  const read=cue(ageOfQuestion,.04,.34,.85,1.27);
  const exchange=cue(ageOfQuestion,.105,.285,.49,.825);
  const {age}=pose;
  const water=pose.element==="water"&&!hostile;
  const spores=pose.element==="sporeGust"&&hostile;
  const waterFocus=water?cue(age,.018,.137,.304,.68):0;
  const waterCall=water?cue(age,.182,.278,.365,.504):0;
  const inhale=spores?cue(age,.032,.175,.248,.361):0;
  const exhale=spores?cue(age,.275,.391,.519,.684):0;
  const otterShield=spores?cue(age,.276,.466,.593,.744):0;
  const otterReplant=spores?cue(age,.574,.766,.917,1.25):0;
  const elderSurprise=water?cue(age,.291,.405,.458,.590):0;
  const elderSettle=water?cue(age,.508,.739,.878,1.19):0;
  const brace=water?cue(age,.296,.405,.472,.622):0;
  const touched=water&&damage>0;
  const nearHit=touched?cue(age,.460,.514,.557,.702):0;
  const farHit=touched?cue(age,.529,.649,.710,.928):0;
  const nearBloom=spores?cue(age,.198,.350,.419,.603):0;
  const farBloom=spores?cue(age,.304,.473,.535,.738):0;
  const hem=spores?cue(age,.351,.514,.629,.862):touched?-cue(age,.520,.646,.773,1.02):0;
  return {
    otter:{read,exchange,focus:waterFocus,call:waterCall,shield:otterShield,settle:otterReplant},
    elder:{read,inhale,exhale,surprise:elderSurprise,settle:elderSettle,brace,near:nearBloom*.78-nearHit,far:farBloom*.73+farHit*.87,hem}
  };
}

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
  const {turn,direction,still,time,cup,push,hurt,flinch,brace,quiet,acting,opening}=duel;
  const eyeTurn=clamp(turnToward(turn,direction),-.53,.57);
  const bated=still?0:Math.sin(time*3.1)*.034;
  const read=acting?.read??0,shield=acting?.shield??0,settle=acting?.settle??0;
  const anticipation=quiet*.12+cup*.30+Math.max(hurt,flinch)*.18+shield*.34+(acting?.focus??0)*.21;
  const ready=quiet*(.40-bated);
  body.rotation.x+=ready*.24+cup*.12-push*.26+shield*.26-settle*.14;
  body.rotation.z+=ready*.13-hurt*.16+shield*.11-settle*.06;
  body.position.y-=shield*.21+settle*.059;
  const plant=opening?.touch??0,step=opening?.step??0;
  body.position.y+=step*.065-plant*.043;
  body.rotation.x+=step*.18-plant*.08;
  groups.head.rotation.y+=eyeTurn*(.49+quiet*.28)*(1-push*.26)-read*.14-shield*.23;
  groups.head.rotation.x-=quiet*.16+cup*.10-push*.10-hurt*.22+shield*.27-settle*.26;
  groups.head.rotation.x-=(opening?.eyes??0)*.13;
  for(const [i,arm] of groups.arms.entries()){
    if(cup+push>.012)continue;
    const side=i?1:-1;
    arm.rotation.x+=ready*(i?.66:1.25)-hurt*.40+brace*.23+shield*(i?.81:1.54)-settle*.30;
    arm.rotation.z+=side*(ready*.40-hurt*.17-shield*.38+settle*.26);
    arm.rotation.y-=side*(shield*.24+plant*.31);
    arm.rotation.z+=side*plant*.32;
  }
  return {focus:anticipation,sight:eyeTurn-read*.53-shield*.32,shield};
}

export function dewCameraBeat(pose,hostile) {
  const {element,age}=pose;
  const envelope=(rise,crest,hold,end)=>smooth(rise,crest,age)*(1-smooth(hold,end,age));
  if(element==="water"&&!hostile) {
    return [envelope(.025,.196,.235,.395)*1.25,envelope(.291,.464,.565,.947)*1.16];
  }
  if(element==="sporeGust"&&hostile) {
    return [-envelope(.045,.275,.329,.543)*1.20,-envelope(.42,.59,.676,1.06)*1.13];
  }
  return [0,0];
}
