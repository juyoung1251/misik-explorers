import * as T from "three";
import { TAU, seeded } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

function mossSprig(){
  const xyz=[],uv=[],index=[];
  for(let i=0;i<5;i++){
    const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),length=.46+i*.053;
    const n=xyz.length/3;
    for(let row=0;row<=3;row++){
      const t=row/3,reach=.035+.28*t*t,spread=(1-.93*t)*.105;
      const y=t*length;
      xyz.push(reach*dx-dz*spread,y,reach*dz+dx*spread,
        reach*dx+dz*spread,y,reach*dz-dx*spread);
      uv.push(0,t,1,t);
      if(row<3){const v=n+row*2;index.push(v,v+1,v+2,v+2,v+1,v+3);}
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  return geometry;
}

export function stoneMoss(root,rock,rows){
  const random=seeded(98543),sites=[],probe=new T.Mesh(rock);
  const ray=new T.Raycaster(),origin=new T.Vector3(),down=new T.Vector3(0,-1,0),normal=new T.Vector3(),hits=[];
  const toWorld=new T.Matrix3(),poses=new T.Object3D(),tint=new T.Color();
  const worldUp=new T.Vector3(0,1,0),rotation=new T.Quaternion();
  const angle=new T.Quaternion();
  for(const [x,y,z,w,h,d,yaw,pitch,roll] of rows){
    const max=Math.max(w,d);
    if(max<.36||x<-8.8||x>9.1||z< -21.3||z> -6.7)continue;
    probe.position.set(x,y,z);probe.rotation.set(pitch,yaw,roll);
    probe.scale.set(w,h,d);probe.updateMatrixWorld(true);
    toWorld.getNormalMatrix(probe.matrixWorld);
    const colonies=Math.ceil(max*4);
    for(let j=0;j<colonies;j++){
      const a=j*2.39996,b=.15+random()*.37,clusterX=x+Math.cos(a)*w*b,clusterZ=z+Math.sin(a)*d*b;
      const radius=.12+random()*.20;
      for(let i=0;i<21;i++){
        const r=Math.sqrt(random())*radius,turn=i*2.39996;
        origin.set(clusterX+Math.cos(turn)*r,y+h*1.13,clusterZ+Math.sin(turn)*r);
        ray.set(origin,down);hits.length=0;
        const hit=ray.intersectObject(probe,false,hits)[0];
        if(!hit)continue;
        normal.copy(hit.face.normal).applyNormalMatrix(toWorld);
        if(normal.y<.58||hit.point.y<-.071)continue;
        const scale=.027+random()*.055;
        sites.push({point:hit.point,normal:normal.clone(),a:turn+random()*.7,scale,dye:random()});
      }
    }
  }
  probe.material.dispose();
  for(let i=sites.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [sites[i],sites[j]]=[sites[j],sites[i]];
  }
  const grass=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.88,vertexColors:false});
  grass.defines={USE_UV:""};
  grass.customProgramCacheKey=()=>"dew-moss-fronds";
  grass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float tip=smoothstep(.04,.87,vUv.y);
      float stem=1.-smoothstep(.08,.33,abs(vUv.x-.48));
      diffuseColor.rgb*=mix(vec3(.56,.61,.50),vec3(1.24,1.31,1.00),tip)+stem*tip*.08;
    `);
  };
  const carpet=new T.InstancedMesh(mossSprig(),dappledMaterial(grass),sites.length);
  const shade=new T.Color("#324425"),young=new T.Color("#809553");
  for(const [i,{point,normal,a,scale,dye}] of sites.entries()){
    poses.position.copy(point).addScaledVector(normal,-.008);
    rotation.setFromUnitVectors(worldUp,normal);
    angle.setFromAxisAngle(worldUp,a%TAU);
    poses.quaternion.copy(rotation).multiply(angle);
    poses.scale.set(scale*1.43,scale*(.74+dye*.68),scale*1.36);
    poses.updateMatrix();carpet.setMatrixAt(i,poses.matrix);
    tint.copy(shade).lerp(young,dye*.87);
    carpet.setColorAt(i,tint);
  }
  carpet.userData={geometry:true,material:true};
  carpet.receiveShadow=true;carpet.computeBoundingSphere();
  root.add(carpet);
  return {
    get count(){return carpet.count;},
    update(quality,scale){
      const density=quality==="light"?.43:scale<.84?.71:1;
      carpet.count=Math.floor(sites.length*density);
    }
  };
}
