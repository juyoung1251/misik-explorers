import * as T from "three";
import { PI, TAU, blend, clamp, smooth } from "./visual.mjs";

const thigh=.294,shin=.296,ankleHeight=.230;
const turnStepTime=.205,turnStepWait=.220;
const down=new T.Vector3(0,-1,0);
const straightAhead=new T.Vector3(0,0,-1);
const pelvisCenter=new T.Vector3(0,.750,.024);
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

export function groundedLegs(legs) {
  const footwork=legs.map(()=>({point:new T.Vector3(),launch:new T.Vector3(),land:new T.Vector3(),swing:false,
    socket:new T.Vector3(),bearing:0,launchTurn:0,landTurn:0,bank:0,pitch:0,toe:0,lift:0,slip:0}));
  const hip=new T.Vector3(),target=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3(),pivot=new T.Vector3(),aim=new T.Vector3();
  const rotatedPelvis=new T.Vector3();
  let priorX=0,priorZ=0,initialized=false,travelPhase=0;
  let anchorX=0,anchorZ=0,anchorTurn=0,wasReady=false,shuffle=null;
  let stanceDrop=0,supportShift=0;

  function aimSegment(segment,from,to) {
    segment.position.copy(from);
    segment.quaternion.setFromUnitVectors(down,aim.subVectors(to,from).normalize());
  }

  function drive({x,y,z,turn,run,motion,still,ready,command,brace,kneel=0,dt,body,terrain,onPlant}) {
    // Lean through the hips so upper-body turns do not pull planted heels along.
    const pivotWeight=1-smooth(.10,.66,kneel);
    rotatedPelvis.copy(pelvisCenter).applyEuler(body.rotation).sub(pelvisCenter);
    body.position.addScaledVector(rotatedPelvis,-pivotWeight);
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
    const plantNow=reset||still||!wasReady;
    if(ready&&plantNow){
      anchorX=x;anchorZ=z;anchorTurn=turn;shuffle=null;
    }else if(ready&&!shuffle&&(Math.hypot(x-anchorX,z-anchorZ)>.245||Math.abs(angleDelta(turn,anchorTurn))>1.03)){
      const movedLeft=(x-anchorX)*ct-(z-anchorZ)*st<0;
      shuffle={age:0,first:movedLeft?0:1};
      anchorX=x;anchorZ=z;anchorTurn=turn;
    }
    if(!ready)shuffle=null;
    if(shuffle)shuffle.age+=Math.min(dt,.053);

    for(let i=0;i<legs.length;i++) {
      const state=footwork[i],side=i===0?-1:1;
      const phase=(travelPhase+i*.50)%1,oldPhase=(previous+i*.50)%1;
      const width=side*(ready?.247:.168);
      const length=ready?(i===0?-.181-kneel*.16:.138+kneel*.21)+command*.039-brace*.06:0;
      const restX=x+ct*width+forwardX*length,restZ=z-st*width+forwardZ*length;
      const replant=shuffle?clamp((shuffle.age-(i===shuffle.first?0:turnStepWait))/turnStepTime,0,1):0;
      const swing=moving&&phase>=stance;
      const progressed=swing?(phase-stance)/(1-stance):0;
      let toe=0,stepLift=0;
      if(reset||still||(ready&&plantNow)) {
        state.point.set(restX,0,restZ);
        state.swing=false;
        state.bearing=turn+side*(ready?.17:.085);
      }else if(ready){
        if(shuffle&&shuffle.age<=Math.min(dt,.053)+1e-6){
          state.launch.copy(state.point);
          state.land.set(restX,0,restZ);
          state.launchTurn=state.bearing;
          state.landTurn=turn+side*.17;
        }
        if(shuffle){
          const travel=smooth(0,1,replant);
          state.point.lerpVectors(state.launch,state.land,travel);
          state.bearing=state.launchTurn+angleDelta(state.landTurn,state.launchTurn)*travel;
          stepLift=Math.sin(replant*PI)*.059;
        }
      } else if(swing) {
        if(!state.swing||phase<oldPhase){
          state.launch.copy(state.point);
          const lead=stride*((1-stance)*(1-progressed)+stance*.46);
          state.land.set(restX-Math.sin(heading)*lead,0,restZ-Math.cos(heading)*lead);
          state.launchTurn=state.bearing;
          state.landTurn=turn+side*.085;
        }
        const advance=smooth(0,1,progressed);
        state.point.lerpVectors(state.launch,state.land,advance);
        state.bearing=state.launchTurn+angleDelta(state.landTurn,state.launchTurn)*advance;
        toe=.19*Math.sin(progressed*TAU)-.09*Math.sin(progressed*PI);
      } else if(moving) {
        if(state.swing) {
          state.point.copy(state.land);
          state.bearing=state.landTurn;
          onPlant?.(state.point.x,state.point.z,state.bearing);
        }
        if(Math.hypot(state.point.x-restX,state.point.z-restZ)>stride*.54){
          state.point.x=blend(state.point.x,restX,.35);
          state.point.z=blend(state.point.z,restZ,.35);
        }
      } else {
        state.point.x=blend(state.point.x,restX,Math.min(1,dt*12));
        state.point.z=blend(state.point.z,restZ,Math.min(1,dt*12));
        state.bearing+=angleDelta(turn+side*.085,state.bearing)*Math.min(1,dt*12);
      }
      state.swing=swing;
      const lift=(swing?Math.sin(progressed*PI)**1.10*(run?.183:.118):0)+stepLift;
      const bootX=state.point.x,bootZ=state.point.z;
      const bd=Math.cos(state.bearing),bs=Math.sin(state.bearing);
      let ground=y,pitch=0,bank=0;
      if(terrain){
        const heel=terrain(bootX+bs*.134,bootZ+bd*.134);
        const nose=terrain(bootX-bs*.241,bootZ-bd*.241);
        const left=terrain(bootX-bd*.088,bootZ+bs*.088);
        const right=terrain(bootX+bd*.088,bootZ-bs*.088);
        ground=blend(terrain(bootX,bootZ),blend(heel,nose,.134/.375),.63);
        const load=1-smooth(.022,.105,lift);
        pitch=clamp(Math.atan2(nose-heel,.375),-.28,.29)*load;
        bank=clamp(Math.atan2(right-left,.176),-.24,.24)*load;
      }
      const sideX=state.point.x-x,sideZ=state.point.z-z;
      state.socket.set(ct*sideX-st*sideZ,ground-y+ankleHeight*Math.cos(pitch)*Math.cos(bank)+lift,st*sideX+ct*sideZ);
      state.pitch=pitch;state.bank=bank;state.toe=toe;state.lift=lift;
    }
    // Lower the pelvis toward the downhill foot when fixing both ankles
    // would otherwise require extending a leg past its available reach.
    const maxSpan=thigh+shin-.002;
    const plantedX=body.position.x,plantedZ=body.position.z;
    if(ready&&!still)for(let settle=0;settle<3;settle++)for(const [i,{socket,lift}] of footwork.entries()){
      if(lift>.018)continue;
      hip.set((i?1:-1)*.175,.750,.024).applyEuler(body.rotation).add(body.position);
      const xGap=hip.x-socket.x,zGap=hip.z-socket.z;
      const height=Math.max(0,hip.y-socket.y-.084);
      const allowance=Math.sqrt(Math.max(0,maxSpan*maxSpan-height*height));
      const distance=Math.hypot(xGap,zGap);
      const correction=distance>allowance?Math.min(.079,distance-allowance)/distance:0;
      body.position.x-=xGap*correction;
      body.position.z-=zGap*correction;
      const shift=Math.hypot(body.position.x-plantedX,body.position.z-plantedZ);
      if(shift>.129){
        body.position.x=blend(plantedX,body.position.x,.129/shift);
        body.position.z=blend(plantedZ,body.position.z,.129/shift);
      }
    }
    supportShift=Math.hypot(body.position.x-plantedX,body.position.z-plantedZ);
    stanceDrop=0;
    for(const [i,{socket}] of footwork.entries()){
      hip.set((i?1:-1)*.175,.750,.024).applyEuler(body.rotation).add(body.position);
      const horizontal=(hip.x-socket.x)**2+(hip.z-socket.z)**2;
      const rise=Math.sqrt(Math.max(0,maxSpan*maxSpan-horizontal));
      stanceDrop=Math.max(stanceDrop,hip.y-socket.y-rise);
    }
    stanceDrop=Math.min(ready?.152:.105,stanceDrop);
    body.position.y-=stanceDrop;
    for(const [i,leg] of legs.entries()){
      const state=footwork[i],side=i?1:-1;
      target.copy(state.socket);
      hip.set(side*.175,.750,.024).applyEuler(body.rotation).add(body.position);
      axis.subVectors(target,hip);
      const reach=axis.length(),span=clamp(reach,.070,maxSpan);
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
      leg.ankle.rotation.set(state.toe+state.pitch,angleDelta(state.bearing,turn),state.bank,"YXZ");
      state.slip=Math.max(0,reach-span);
    }
    if(shuffle?.age>=turnStepWait+turnStepTime)shuffle=null;
    wasReady=ready;
    priorX=x;priorZ=z;initialized=true;
    return travelPhase*TAU;
  }

  return {drive,get report(){return {ready:wasReady,step:Boolean(shuffle),stanceDrop,supportShift,feet:footwork.map(state=>({
    x:state.point.x,z:state.point.z,heading:state.bearing,pitch:state.pitch,bank:state.bank,lift:state.lift,slip:state.slip
  }))};}};
}
