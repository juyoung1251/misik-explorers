import * as T from "three";
import { PI, clamp, smooth } from "./visual.mjs";

export function springMotion(rate){
  let value=0,velocity=0;
  return (target,dt,still)=>{
    if(still){value=velocity=0;return 0;}
    const frame=clamp(dt,0,.053),error=value-target;
    const bias=velocity+rate*error,falloff=Math.exp(-rate*frame);
    value=target+(error+bias*frame)*falloff;
    velocity=(velocity-rate*bias*frame)*falloff;
    return value;
  };
}

export function clothTies(root,points,width,fabric,phase) {
  const rows=19,lanes=7,uv=[],indices=[];
  const position=new T.BufferAttribute(new Float32Array(rows*lanes*3),3).setUsage(T.DynamicDrawUsage);
  for(let row=0;row<rows;row++)for(let column=0;column<lanes;column++){
    uv.push(column/(lanes-1),row/(rows-1));
    if(row===rows-1||column===lanes-1)continue;
    const i=row*lanes+column;
    indices.push(i,i+lanes,i+1,i+1,i+lanes,i+lanes+1);
  }
  const surface=new T.BufferGeometry();
  surface.setAttribute("position",position);
  surface.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  surface.setIndex(indices);
  const linen=fabric.clone(),compile=fabric.onBeforeCompile,key=fabric.customProgramCacheKey();
  linen.side=T.DoubleSide;
  linen.customProgramCacheKey=()=>key+"-woven-edge";
  linen.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.vertexShader="varying vec2 foldUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nfoldUV=uv;");
    shader.fragmentShader="varying vec2 foldUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float edge=min(foldUV.x,1.-foldUV.x);
      float stitch=1.-smoothstep(.016,.043,abs(edge-.094));
      float loop=pow(.5+.5*cos(foldUV.y*6.283185*24.+edge*7.1),5.);
      float thread=1.-smoothstep(.26,.68,fwidth(foldUV.y)*24.);
      float trim=1.-smoothstep(.014,.074,edge);
      float weave=.96+.065*cos(foldUV.x*15.+sin(foldUV.y*12.)*.83);
      diffuseColor.rgb*=weave-trim*.23+stitch*loop*(.13+.28*thread);
    `);
  };
  const fabricMesh=new T.Mesh(surface,linen);
  fabricMesh.frustumCulled=false;
  fabricMesh.castShadow=fabricMesh.receiveShadow=true;
  fabricMesh.userData={material:true,geometry:true};
  fabricMesh.name="Animated woven ribbon";
  root.add(fabricMesh);
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const rest=Array.from({length:rows},(_,row)=>curve.getPointAt(row/(rows-1)));
  const length=rest.map((from,row)=>row?from.distanceTo(rest[row-1]):0);
  const centers=rest.map(point=>point.clone());
  const forwardFollow=springMotion(8.7+(phase%1)*1.9),sideFollow=springMotion(9.2+(phase%1)*1.3);
  const tangent=new T.Vector3(),normal=new T.Vector3(),direction=new T.Vector3(),across=new T.Vector3();
  const face=new T.Vector3(0,0,1),aim=new T.Vector3(),vertex=new T.Vector3();
  let tipTravel=0;

  function shape({forward=0,side=0,gust=0,clock=0,dt=0,still=false}={}){
    const drift=forwardFollow(forward,dt,still),swing=sideFollow(side,dt,still);
    for(let row=1;row<rows;row++){
      const t=row/(rows-1),flex=t**1.56;
      const trail=still?0:gust*flex*Math.sin(clock*10.5-t*4.6+phase);
      aim.copy(rest[row]);
      aim.x+=flex*swing+trail*.17;
      aim.y+=Math.abs(drift)*flex*.46+trail*.16;
      aim.z+=flex*drift+trail*.31;
      direction.subVectors(aim,centers[row-1]).normalize();
      centers[row].copy(centers[row-1]).addScaledVector(direction,length[row]);
    }
    for(let row=0;row<rows;row++){
      const t=row/(rows-1),center=centers[row],flex=t*t;
      tangent.subVectors(centers[Math.min(rows-1,row+1)],centers[Math.max(0,row-1)]).normalize();
      across.crossVectors(face,tangent).normalize();
      across.applyAxisAngle(tangent,swing*(.68+flex*2.6)+drift*flex*.82+.19*Math.sin(t*4.4+phase));
      normal.crossVectors(tangent,across).normalize();
      const span=width*(.70+.30*Math.sin(t*2.43+.31))*(1-.16*smooth(.84,1,t));
      for(let column=0;column<lanes;column++){
        const u=column/(lanes-1)*2-1,ridge=1-u*u;
        const waviness=Math.sin(u*5.5+t*11.2+phase);
        const section=.011*ridge+.007*waviness*(.74+flex*.47)+drift*.051*ridge*flex;
        const end=smooth(.89,1,t)*Math.abs(u)*(.017+.006*waviness);
        vertex.copy(center).addScaledVector(across,u*span).addScaledVector(normal,section).addScaledVector(tangent,-end);
        position.setXYZ(row*lanes+column,vertex.x,vertex.y,vertex.z);
      }
    }
    tipTravel=centers.at(-1).distanceTo(rest.at(-1));
    position.needsUpdate=true;
    surface.computeVertexNormals();
  }
  shape({still:true});
  return {shape,get tipTravel(){return tipTravel;}};
}
