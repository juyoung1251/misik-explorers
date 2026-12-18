import * as T from "three";
import { blend } from "./visual.mjs";

const curves=new Map();
const center=new T.Vector3(),vertex=new T.Vector3();

export function taperedDetail(root,points,radii,material,segments=24){
  const key=JSON.stringify([points,radii,segments]);
  if(!curves.has(key)){
    const curve=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
    const sides=9;
    const geometry=new T.TubeGeometry(curve,segments,1,sides,false);
    const positions=geometry.attributes.position;
    for(let step=0;step<=segments;step++){
      const t=step/segments,index=t*(radii.length-1);
      const a=Math.floor(index),radius=blend(radii[a],radii[Math.min(a+1,radii.length-1)],index-a);
      curve.getPointAt(t,center);
      for(let side=0;side<=sides;side++){
        const i=step*(sides+1)+side;
        vertex.fromBufferAttribute(positions,i).sub(center).multiplyScalar(radius).add(center);
        positions.setXYZ(i,vertex.x,vertex.y,vertex.z);
      }
    }
    geometry.computeVertexNormals();
    const normals=geometry.attributes.normal,opposite=new T.Vector3();
    for(let step=0;step<=segments;step++){
      const a=step*(sides+1),b=a+sides;
      vertex.fromBufferAttribute(normals,a).add(opposite.fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,vertex.x,vertex.y,vertex.z);
      normals.setXYZ(b,vertex.x,vertex.y,vertex.z);
    }
    curves.set(key,geometry);
  }
  const mesh=new T.Mesh(curves.get(key),material);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return mesh;
}
