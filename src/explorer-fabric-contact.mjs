import * as T from "three";
import { TAU, clamp } from "./visual.mjs";

const bearings=96,heights=28,bottom=.502,spacing=.019;
const sector=TAU/bearings;
const directions=Array.from({length:bearings},(_,i)=>[Math.sin(i*sector),-Math.cos(i*sector)]);

// Slice the posed fabric into horizontal segments and store the furthest
// surface along each ray from the waist. The skirt shares this polar origin.
export function clothingClearance(body,meshes,originZ) {
  const envelope=new Float32Array(bearings*heights),line=new Float64Array(4);
  const point=new T.Vector3(),inverse=new T.Matrix4(),transform=new T.Matrix4();
  const panels=meshes.map(mesh=>({
    mesh,positions:mesh.geometry.attributes.position,triangles:mesh.geometry.index.array,
    vertices:new Float32Array(mesh.geometry.attributes.position.count*3),matrix:null,active:false
  }));
  let ends=0;
  function edge(v,a,b,level){
    const y1=v[a+1],y2=v[b+1];
    if((y1>level)===(y2>level))return;
    const t=(level-y1)/(y2-y1);
    line[ends++]=v[a]+(v[b]-v[a])*t;
    line[ends++]=v[a+2]+(v[b+2]-v[a+2])*t;
  }
  function sweep(offset){
    const [ax,az,bx,bz]=line;
    if(Math.max(ax*ax+az*az,bx*bx+bz*bz)<.212**2)return;
    const start=Math.atan2(ax,-az);
    const stop=start+Math.atan2(ax*bz-az*bx,ax*bx+az*bz);
    const first=Math.ceil(Math.min(start,stop)/sector),last=Math.floor(Math.max(start,stop)/sector);
    const x=bx-ax,z=bz-az,numerator=ax*z-az*x;
    for(let i=first;i<=last;i++){
      const column=(i+bearings)%bearings;
      const [dx,dz]=directions[column],denominator=dx*z-dz*x;
      if(Math.abs(denominator)<1e-8)continue;
      const radius=numerator/denominator;
      if(radius>envelope[offset+column])envelope[offset+column]=radius;
    }
  }
  function update(){
    body.updateMatrix();
    inverse.copy(body.matrix).invert();
    let changed=false;
    for(const panel of panels){
      const {mesh,positions,vertices,matrix}=panel;
      mesh.parent.updateMatrix();mesh.updateMatrix();
      transform.multiplyMatrices(inverse,mesh.parent.matrix).multiply(mesh.matrix);
      if(matrix&&transform.elements.every((value,i)=>Math.abs(value-matrix.elements[i])<.00065))continue;
      if(matrix)matrix.copy(transform);
      else panel.matrix=transform.clone();
      changed=true;
      let min=Infinity,max=-Infinity;
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i).applyMatrix4(transform);
        vertices[3*i]=point.x;
        vertices[3*i+1]=point.y;
        vertices[3*i+2]=point.z-originZ;
        min=Math.min(min,point.y);max=Math.max(max,point.y);
      }
      panel.active=min<=bottom+(heights-1)*spacing&&max>=bottom;
    }
    if(!changed)return;
    envelope.fill(0);
    for(const {triangles,vertices,active} of panels){
      if(!active)continue;
      for(let i=0;i<triangles.length;i+=3){
        const a=3*triangles[i],b=3*triangles[i+1],c=3*triangles[i+2];
        const ay=vertices[a+1],by=vertices[b+1],cy=vertices[c+1];
        const low=Math.max(0,Math.ceil((Math.min(ay,by,cy)-bottom)/spacing));
        const high=Math.min(heights-1,Math.floor((Math.max(ay,by,cy)-bottom)/spacing));
        for(let row=low;row<=high;row++){
          ends=0;
          const y=bottom+row*spacing;
          edge(vertices,a,b,y);edge(vertices,b,c,y);edge(vertices,c,a,y);
          if(ends===4)sweep(row*bearings);
        }
      }
    }
  }
  function radius(angle,y){
    const row=clamp((y-bottom)/spacing,0,heights-1);
    const j=Math.floor(row),k=Math.min(heights-1,j+1);
    const column=(angle/sector+bearings)%bearings;
    const i=Math.floor(column),next=(i+1)%bearings;
    const off=j*bearings,other=k*bearings;
    return Math.max(envelope[off+i],envelope[off+next],envelope[other+i],envelope[other+next]);
  }
  return {update,radius};
}
