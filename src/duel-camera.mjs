import * as T from "three";
import { clamp } from "./visual.mjs";

const radians=Math.PI/180;
const up=new T.Vector3(0,1,0);
const axisEnds=["min","max"];
const directions=[];
for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1]){
  if(x||y||z)directions.push(new T.Vector3(x,y,z));
}

// A view offset shifts the lens without tilting the scenery or changing the
// perspective between the actors.
export function duelCamera(){
  const profiles=new WeakMap();
  const silhouettes=new WeakMap();
  const inverse=new T.Matrix4(),meshSpace=new T.Matrix4();
  const piece=new T.Box3(),point=new T.Vector3(),offset=new T.Vector3();
  const forward=new T.Vector3(),right=new T.Vector3(),vertical=new T.Vector3();
  const lower=new T.Vector2(),upper=new T.Vector2();
  const viewCenter=new T.Vector2();
  let lens=0,priorWidth=0,priorHeight=0,report=null,mode="";
  let stageActors=[],stageSize=null;
  const spaces=[];

  function modelFrame(actor){
    let frame=profiles.get(actor);
    if(frame)return frame;
    const root=actor.root;
    root.updateWorldMatrix(true,true);
    inverse.copy(root.matrixWorld).invert();
    const hull=new T.Box3();
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.material?.transparent||!mesh.geometry?.attributes.position)return;
      const geometry=mesh.geometry;
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      meshSpace.multiplyMatrices(inverse,mesh.matrixWorld);
      piece.copy(geometry.boundingBox).applyMatrix4(meshSpace);
      hull.union(piece);
    });
    if(hull.isEmpty())hull.set(new T.Vector3(-.36,0,-.36),new T.Vector3(.36,1.50,.36));
    // Keep the artist's silhouettes, with distance used to frame each character
    // rather than the tips of cloth or small talismans in the foreground.
    hull.min.y=Math.max(hull.min.y,-.12);
    frame={hull,bodyLift:actor.body?.position.y??0};
    profiles.set(actor,frame);
    return frame;
  }

  function include(world,eye){
    offset.copy(world).sub(eye);
    const depth=Math.max(.18,offset.dot(forward));
    const x=offset.dot(right)/depth,y=offset.dot(vertical)/depth;
    lower.x=Math.min(lower.x,x);lower.y=Math.min(lower.y,y);
    upper.x=Math.max(upper.x,x);upper.y=Math.max(upper.y,y);
  }

  function sample(actor,includePoint){
    const {hull,bodyLift}=modelFrame(actor);
    const rise=(actor.body?.position.y??0)-bodyLift;
    actor.root.updateWorldMatrix(true,false);
    for(const x of axisEnds)for(const y of axisEnds)for(const z of axisEnds){
      const lift=y==="max"?Math.max(-.06,rise):Math.max(0,rise)*.56;
      point.set(hull[x].x*.92,hull[y].y+lift,hull[z].z*.88).applyMatrix4(actor.root.matrixWorld);
      includePoint(point);
    }
    actor.faceAnchor(point);
    includePoint(point);
  }

  // Keep actual vertices at the model's extremes. An enclosing box puts the
  // tip of a branch at the front of the brim and overstates its screen height.
  function silhouette(actor,includePoint){
    let vertices=silhouettes.get(actor);
    if(!vertices){
      actor.root.updateWorldMatrix(true,true);
      inverse.copy(actor.root.matrixWorld).invert();
      const limits=directions.map(()=>({score:-Infinity,mesh:null,index:0}));
      actor.root.traverseVisible(mesh=>{
        const attribute=mesh.geometry?.attributes.position;
        if(!mesh.isMesh||mesh.isInstancedMesh||mesh.material?.transparent||!attribute?.count)return;
        meshSpace.multiplyMatrices(inverse,mesh.matrixWorld);
        const count=Math.min(548,attribute.count);
        for(let step=0;step<count;step++){
          const index=Math.floor(step*attribute.count/count);
          mesh.getVertexPosition(index,point).applyMatrix4(meshSpace);
          for(let i=0;i<directions.length;i++){
            const score=point.dot(directions[i]),limit=limits[i];
            if(score<=limit.score)continue;
            limit.score=score;limit.mesh=mesh;limit.index=index;
          }
        }
      });
      vertices=new Map();
      for(const {mesh,index} of limits){
        if(!mesh)continue;
        if(!vertices.has(mesh))vertices.set(mesh,new Set());
        vertices.get(mesh).add(index);
      }
      silhouettes.set(actor,vertices);
    }
    for(const [mesh,indices] of vertices){
      if(!mesh.visible)continue;
      mesh.updateWorldMatrix(true,false);
      for(const index of indices)includePoint(mesh.getVertexPosition(index,point).applyMatrix4(mesh.matrixWorld));
    }
    if(!vertices.size)sample(actor,includePoint);
  }

  function begin(next,width,height,still){
    const cut=still||mode!==next||priorWidth!==width||priorHeight!==height;
    if(cut)viewCenter.set(0,0);
    mode=next;priorWidth=width;priorHeight=height;
    return cut;
  }

  function compose(camera,look,actors,width,height,dt,still){
    const aspect=width/height;
    const top=Math.min(56,height*.30),bottom=Math.min(59,height*.31),pad=Math.min(13,width*.042);
    const halfX=1-pad*2/width,halfY=1-(top+bottom)/height;
    const centerY=(bottom-top)/height;
    forward.subVectors(look,camera.position).normalize();
    right.crossVectors(forward,up).normalize();
    vertical.crossVectors(right,forward).normalize();
    lower.set(Infinity,Infinity);upper.set(-Infinity,-Infinity);
    spaces.length=0;

    for(const actor of actors){
      if(!actor.root.visible)continue;
      sample(actor,p=>include(p,camera.position));
      spaces.push(actor);
    }

    if(!spaces.length)return;
    const spanX=(upper.x-lower.x)*.5,spanY=(upper.y-lower.y)*.5;
    const midX=(upper.x+lower.x)*.5,midY=(upper.y+lower.y)*.5;
    const fit=Math.max(spanX/(halfX*aspect),spanY/halfY)*1.012;
    const zoom=clamp(fit,.253,1.30);
    const calm=begin("compact",width,height,still)||!lens;
    const eased=lens+(zoom-lens)*(1-Math.exp(-dt*9));
    lens=calm?zoom:Math.max(zoom,eased);
    viewCenter.set(midX/(lens*aspect),(midY/lens-centerY));
    camera.fov=Math.atan(lens)*2/radians;
    camera.setViewOffset(width,height,viewCenter.x*width*.5,-viewCenter.y*height*.5,width,height);
    camera.updateMatrixWorld();

    report={fov:camera.fov,top,bottom,faces:spaces.map(actor=>{
      actor.faceAnchor(point).project(camera);
      return [(point.x+1)*width*.5,(1-point.y)*height*.5];
    }),occupancy:[spanX/(lens*aspect),spanY/lens]};
  }

  function scenic(camera,actors,width,height,fov,dt,still,wideTake){
    const cut=begin("scenic",width,height,still);
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld,0);
    vertical.setFromMatrixColumn(camera.matrixWorld,1);
    forward.setFromMatrixColumn(camera.matrixWorld,2).negate();
    lower.set(Infinity,Infinity);upper.set(-Infinity,-Infinity);
    stageActors=actors.filter(actor=>actor.root.visible);
    stageSize={camera,width,height};
    for(const actor of stageActors){
      silhouette(actor,p=>include(p,camera.position));
      actor.soles?.((p,rx,rz)=>{
        const margin=Math.max(rx,rz)*actor.root.scale.x;
        point.copy(p).y-=.035;
        include(point.addScaledVector(right,-margin),camera.position);
        include(point.addScaledVector(right,2*margin),camera.position);
      });
    }
    const aspect=width/height;
    const left=-.91,rightEdge=.91,bottom=wideTake?-.82:-.91,top=.93;
    const base=Math.tan(fov*radians*.5);
    const fit=Math.max(base,(upper.x-lower.x)/((rightEdge-left)*aspect),(upper.y-lower.y)/(top-bottom));
    const ease=Math.exp(-dt*6);
    lens=cut?fit:Math.max(fit,fit+(lens-fit)*ease);
    viewCenter.set(
      clamp(viewCenter.x*ease,upper.x/(lens*aspect)-rightEdge,lower.x/(lens*aspect)-left),
      clamp(viewCenter.y*ease,upper.y/lens-top,lower.y/lens-bottom)
    );
    camera.fov=Math.atan(lens)*2/radians;
    camera.setViewOffset(width,height,viewCenter.x*width*.5,-viewCenter.y*height*.5,width,height);
  }

  function screenPoint(p,camera,width,height){
    point.copy(p).project(camera);
    return [(point.x+1)*width*.5,(1-point.y)*height*.5];
  }

  function screenHull(actor,camera,width,height){
    const bounds=[Infinity,Infinity,-Infinity,-Infinity];
    const take=silhouettes.has(actor)?silhouette:sample;
    take(actor,p=>{
      const [x,y]=screenPoint(p,camera,width,height);
      bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);
      bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
    });
    return bounds;
  }

  function damage(camera,actor,opponents,width,height,side,compact){
    camera.updateMatrixWorld();
    const [faceX,faceY]=screenPoint(actor.faceAnchor(point),camera,width,height);
    const [left,,rightEdge]=screenHull(actor,camera,width,height);
    const margin=compact?34:61;
    const gap=compact?23:38;
    const xLeft=clamp(left-gap,margin,width-margin);
    const xRight=clamp(rightEdge+gap,margin,width-margin);
    const y=clamp(faceY+(compact?25:31),compact?72:108,height-(compact?65:36));
    const neighborFaces=opponents.filter(other=>other!==actor&&other.root.visible)
      .map(other=>screenPoint(other.faceAnchor(point),camera,width,height));
    const cost=(x,direction)=>Math.abs(x-faceX)*.11+(direction===side?0:9)
      +Math.max(0,gap-(direction===1?x-rightEdge:left-x))*1.45
      +neighborFaces.reduce((sum,[nx,ny])=>sum+Math.max(0,margin-Math.abs(x-nx))*(1-clamp(Math.abs(y-20-ny)/70,0,1)),0);
    return [cost(xRight,1)<=cost(xLeft,-1)?xRight:xLeft,y];
  }

  function clear(camera){
    if(camera.view?.enabled)camera.clearViewOffset();
    priorWidth=priorHeight=0;lens=0;report=null;mode="";
    stageActors=[];stageSize=null;
  }

  return {compose,scenic,damage,clear,get report(){return mode==="compact"?report:null;},get scenicReport(){
    if(mode!=="scenic"||!stageSize)return null;
    const {camera,width,height}=stageSize;
    return {size:[width,height],fov:camera.fov,bounds:stageActors.map(actor=>screenHull(actor,camera,width,height)),
      faces:stageActors.map(actor=>screenPoint(actor.faceAnchor(point),camera,width,height))};
  }};
}
