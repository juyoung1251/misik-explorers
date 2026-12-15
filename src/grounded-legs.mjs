import * as T from "three";
import { PI, TAU, blend, clamp, smooth } from "./visual.mjs";

const thigh=.294,shin=.296,ankleHeight=.230;
const down=new T.Vector3(0,-1,0);
const straightAhead=new T.Vector3(0,0,-1);

export function groundedLegs(legs) {
  const footwork=legs.map(()=>({point:new T.Vector3(),launch:new T.Vector3(),land:new T.Vector3(),swing:false}));
  const hip=new T.Vector3(),target=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3(),pivot=new T.Vector3(),aim=new T.Vector3();
  let priorX=0,priorZ=0,initialized=false,travelPhase=0;

  function aimSegment(segment,from,to) {
    segment.position.copy(from);
    segment.quaternion.setFromUnitVectors(down,aim.subVectors(to,from).normalize());
  }

  function drive({x,y,z,turn,run,motion,still,ready,command,brace,kneel=0,dt,body,terrain,onPlant}) {
    const dx=x-priorX,dz=z-priorZ,distance=Math.hypot(dx,dz);
    const reset=!initialized||distance>1.40;
    const moving=!ready&&!still&&!reset&&distance>.0015&&motion>.05;
    const stride=run?1.38:.86;
    const stance=run?.52:.61;
    const previous=travelPhase;
    if(moving)travelPhase=(travelPhase+distance/stride)%1;
    else if(reset)travelPhase=0;
    const ct=Math.cos(turn),st=Math.sin(turn);
    const forwardX=-st,forwardZ=-ct;
    const heading=moving?Math.atan2(-dx,-dz):turn;

    for(let i=0;i<legs.length;i++) {
      const leg=legs[i],state=footwork[i],side=i===0?-1:1;
      const phase=(travelPhase+i*.50)%1,oldPhase=(previous+i*.50)%1;
      const width=side*(ready?.247:.168);
      const length=ready?(i===0?-.181-kneel*.16:.138+kneel*.21)+command*.039-brace*.06:0;
      const restX=x+ct*width+forwardX*length,restZ=z-st*width+forwardZ*length;
      const swing=moving&&phase>=stance;
      const progressed=swing?(phase-stance)/(1-stance):0;
      let toe=0;
      if(reset||still||ready) {
        state.point.set(restX,0,restZ);
        state.swing=false;
      } else if(swing) {
        if(!state.swing||phase<oldPhase){
          state.launch.copy(state.point);
          const lead=stride*((1-stance)*(1-progressed)+stance*.46);
          state.land.set(restX-Math.sin(heading)*lead,0,restZ-Math.cos(heading)*lead);
        }
        const advance=smooth(0,1,progressed);
        state.point.lerpVectors(state.launch,state.land,advance);
        toe=.19*Math.sin(progressed*TAU)-.09*Math.sin(progressed*PI);
      } else if(moving) {
        if(state.swing) {
          state.point.copy(state.land);
          onPlant?.(state.point.x,state.point.z,turn);
        }
        if(Math.hypot(state.point.x-restX,state.point.z-restZ)>stride*.54){
          state.point.x=blend(state.point.x,restX,.35);
          state.point.z=blend(state.point.z,restZ,.35);
        }
      } else {
        state.point.x=blend(state.point.x,restX,Math.min(1,dt*12));
        state.point.z=blend(state.point.z,restZ,Math.min(1,dt*12));
      }
      state.swing=swing;
      const lift=swing?Math.sin(progressed*PI)**1.10*(run?.183:.118):0;
      const ground=terrain?terrain(state.point.x,state.point.z):y;
      const sideX=state.point.x-x,sideZ=state.point.z-z;
      target.set(ct*sideX-st*sideZ,ground-y+ankleHeight+lift,st*sideX+ct*sideZ);
      hip.set(side*.175,.750,.024).applyEuler(body.rotation).add(body.position);
      axis.subVectors(target,hip);
      const span=clamp(axis.length(),.070,thigh+shin-.002);
      if(axis.lengthSq()<.00001)axis.copy(down);
      axis.normalize();
      const along=(thigh*thigh+span*span-shin*shin)/(2*span);
      const kneeDepth=Math.sqrt(Math.max(0,thigh*thigh-along*along));
      bend.copy(straightAhead).addScaledVector(axis,-straightAhead.dot(axis)).normalize();
      pivot.copy(hip).addScaledVector(axis,along).addScaledVector(bend,kneeDepth);
      target.copy(hip).addScaledVector(axis,span);
      aimSegment(leg.upper,hip,pivot);
      aimSegment(leg.lower,pivot,target);
      leg.ankle.position.copy(target);
      leg.ankle.rotation.set(toe+(i===0?kneel*.14:0),side*(ready?.17:.085),0);
    }
    priorX=x;priorZ=z;initialized=true;
    return travelPhase*TAU;
  }

  return {drive};
}
