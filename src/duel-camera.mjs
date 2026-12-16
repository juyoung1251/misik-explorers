import * as T from "three";
import { clamp } from "./visual.mjs";

const radians=Math.PI/180;
const up=new T.Vector3(0,1,0);
const axisEnds=["min","max"];

// Compose using the actual perspective of the moving camera. The view offset has the
// effect of shifting a lens, so making room for the HUD does not tilt the forest.
export function compactDuelCamera(){
  const profiles=new WeakMap();
  const inverse=new T.Matrix4(),meshSpace=new T.Matrix4();
  const piece=new T.Box3(),point=new T.Vector3(),offset=new T.Vector3();
  const forward=new T.Vector3(),right=new T.Vector3(),vertical=new T.Vector3();
  const lower=new T.Vector2(),upper=new T.Vector2();
  const viewCenter=new T.Vector2();
  let lens=0,priorWidth=0,priorHeight=0,report=null;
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
      const {hull,bodyLift}=modelFrame(actor);
      const rise=(actor.body?.position.y??0)-bodyLift;
      actor.root.updateWorldMatrix(true,false);
      for(const x of axisEnds)for(const y of axisEnds)for(const z of axisEnds){
        const lift=y==="max"?Math.max(-.06,rise):Math.max(0,rise)*.56;
        point.set(hull[x].x*.92,hull[y].y+lift,hull[z].z*.88).applyMatrix4(actor.root.matrixWorld);
        include(point,camera.position);
      }
      actor.faceAnchor(point);
      include(point,camera.position);
      spaces.push(actor);
    }

    if(!spaces.length)return;
    const spanX=(upper.x-lower.x)*.5,spanY=(upper.y-lower.y)*.5;
    const midX=(upper.x+lower.x)*.5,midY=(upper.y+lower.y)*.5;
    const fit=Math.max(spanX/(halfX*aspect),spanY/halfY)*1.012;
    const zoom=clamp(fit,.253,1.30);
    const calm=still||priorWidth!==width||priorHeight!==height||!lens;
    const eased=lens+(zoom-lens)*(1-Math.exp(-dt*9));
    lens=calm?zoom:Math.max(zoom,eased);
    priorWidth=width;priorHeight=height;

    viewCenter.set(midX/(lens*aspect),(midY/lens-centerY));
    camera.fov=Math.atan(lens)*2/radians;
    camera.setViewOffset(width,height,viewCenter.x*width*.5,-viewCenter.y*height*.5,width,height);
    camera.updateMatrixWorld();

    report={fov:camera.fov,top,bottom,faces:spaces.map(actor=>{
      actor.faceAnchor(point).project(camera);
      return [(point.x+1)*width*.5,(1-point.y)*height*.5];
    }),occupancy:[spanX/(lens*aspect),spanY/lens]};
  }

  function clear(camera){
    if(camera.view?.enabled)camera.clearViewOffset();
    priorWidth=priorHeight=0;lens=0;report=null;
  }

  return {compose,clear,get report(){return report;}};
}
