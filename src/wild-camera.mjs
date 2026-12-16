import * as T from "three";

const probes=[[-.55,.04],[.55,.04],[0,.50],[-1.10,.17],[1.10,.17],[-.80,.78],[.80,.78],
  [-.50,.47,-.76],[.50,.47,-.76],[-1.80,.40],[1.80,.40],[0,1.08],
  [-2.36,.43],[2.36,.43],[-1.48,1.03,-.92],[1.48,1.03,-.92],[0,1.43,-.67],[-2.75,.88],[2.75,.88]];

export function wildCamera(visibleDistance) {
  const subjects=Array.from({length:3},()=>({face:new T.Vector3(),body:new T.Vector3()}));
  const side=new T.Vector3(),away=new T.Vector3(),candidate=new T.Vector3(),best=new T.Vector3();
  const screenNames=["explorer","companion","wild"];
  let obstacles=null,report=null;

  function frame(actors,occluders) {
    for(const [i,actor] of actors.entries()) {
      actor.faceAnchor(subjects[i].face);
      actor.bodyAnchor(subjects[i].body);
    }
    obstacles=occluders;
  }

  function blockage(point,eye,margin,boxes=obstacles) {
    const full=point.distanceTo(eye);
    return Math.max(0,full-visibleDistance(point,eye,.13,margin,boxes)-.095);
  }

  function value(eye) {
    let cost=0;
    for(const {face,body} of subjects) {
      const faceCover=blockage(face,eye,.12),bodyCover=blockage(body,eye,.12);
      if(faceCover>0)cost+=6+faceCover*.40;
      if(bodyCover>0)cost+=2+bodyCover*.23;
    }
    return cost;
  }

  function protect(eye,focus) {
    let cost=value(eye);
    if(cost===0)return;
    best.copy(eye);
    away.set(eye.x-focus.x,0,eye.z-focus.z).normalize();
    side.set(away.z,0,-away.x);
    for(const [step,rise,dolly=0] of probes) {
      candidate.copy(eye).addScaledVector(side,step).addScaledVector(away,dolly);
      candidate.y+=rise;
      const score=value(candidate)+Math.abs(step)*.27+rise*.38+Math.abs(dolly)*.31;
      if(score<cost){cost=score;best.copy(candidate);}
      if(score<1)break;
    }
    eye.copy(best);
  }

  function read(eye,props,dt) {
    const covered=new Set();
    for(const prop of props??[]){
      const overlaps=subjects.some(({face,body})=>blockage(face,eye,.12,prop.boxes)>0||blockage(body,eye,.12,prop.boxes)>0);
      if(overlaps)covered.add(prop);
      prop.setCovered(overlaps,dt);
    }
    const remaining=covered.size?obstacles.filter(box=>!covered.has(box[6])):obstacles;
    const faces=[],bodies=[];
    for(const [i,{face,body}] of subjects.entries()){
      if(blockage(face,eye,.09,remaining)>0)faces.push(screenNames[i]);
      if(blockage(body,eye,.09,remaining)>0)bodies.push(screenNames[i]);
    }
    report={faces,bodies,fadedProps:covered.size};
  }

  return {frame,protect,read,clear(){report=null;},get report(){return report;}};
}
