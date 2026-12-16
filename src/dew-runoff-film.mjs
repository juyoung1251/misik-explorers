import * as T from "three";
import { blend, clamp, smooth } from "./visual.mjs";

const lanes=5,steps=15;
const offsets=[-.31,.37,-.82,.74,.07];

export function cloakRunoff(parent){
  const positions=new Float32Array(lanes*steps*6),opacity=new Float32Array(lanes*steps*2);
  const position=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  const alpha=new T.BufferAttribute(opacity,1).setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  for(let i=0;i<lanes;i++)for(let row=0;row<steps;row++){
    uv.push(0,row/(steps-1)+i*1.79,1,row/(steps-1)+i*1.79);
    if(row<steps-1){
      const n=(i*steps+row)*2;
      index.push(n,n+2,n+1,n+1,n+2,n+3);
    }
  }
  geometry.setAttribute("position",position);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("flowAlpha",alpha);
  geometry.setIndex(index);
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    uniforms:{flowTime:{value:0}},
    vertexShader:`
      attribute float flowAlpha;
      varying vec2 flowTex;
      varying float fade;
      void main(){
        flowTex=uv;fade=flowAlpha;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float flowTime;
      varying vec2 flowTex;
      varying float fade;
      void main(){
        float side=abs(flowTex.x*2.-1.);
        float stripe=1.-smoothstep(.16,1.,side);
        float edge=smoothstep(.44,.82,side)*(1.-smoothstep(.89,1.,side));
        float pulse=pow(.5+.5*cos(flowTex.y*32.9-flowTime*41.5),6.);
        float detail=.61+.39*sin(flowTex.y*71.5+.45*sin(flowTex.y*19.)-flowTime*33.);
        vec3 color=mix(vec3(.082,.28,.38),vec3(.66,.90,.98),pulse*.69+edge*.30+stripe*.044);
        gl_FragColor=vec4(color,fade*(stripe*(.34+detail*.23+pulse*.42)+edge*.18));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const water=new T.Mesh(geometry,material);
  water.visible=false;water.frustumCulled=false;water.renderOrder=8;
  parent.add(water);
  const ray=new T.Raycaster(),from=new T.Vector3(),to=new T.Vector3(),direction=new T.Vector3(),hits=[];
  const anchor=new T.Vector3(),local=new T.Vector3(),cross=new T.Vector3(),forward=new T.Vector3(),up=new T.Vector3(0,1,0);
  const left=new T.Vector3(),right=new T.Vector3(),heading=new T.Vector3(),tangent=new T.Vector3();
  let cloak=null,paths=[],shown=0;

  function clear(){
    cloak=null;paths=[];shown=0;water.visible=false;
  }

  function paint(surface,source,point){
    clear();
    if(!surface)return;
    const panel=surface.mesh;
    cloak=surface;
    panel.updateWorldMatrix(true,false);
    from.set(...source);to.set(...point);
    ray.set(from,direction.subVectors(to,from).normalize());
    hits.length=0;
    const actual=ray.intersectObject(panel,false,hits)[0];
    const contact=(actual?.point??to).clone();
    anchor.copy(contact);
    panel.worldToLocal(anchor);
    const startingYaw=Math.atan2(anchor.x,-anchor.z);
    const startY=clamp(anchor.y,.66,.99);
    paths=offsets.map((fan,i)=>({yaw:startingYaw,fan,top:startY-.022*i,bottom:.246-i*.009,phase:i*.92}));
    return contact;
  }

  function follow(path,t,out){
    const angle=path.yaw+path.fan*(.30+.88*t)+Math.sin(t*6.3+path.phase)*(.021+t*.074);
    cloak.point(angle,blend(path.top,path.bottom,t),out);
    return angle;
  }

  function hem(i,out){
    if(!paths.length||!cloak)return false;
    const angle=follow(paths[i%paths.length],1,out);
    out.addScaledVector(heading.set(Math.sin(angle),0,-Math.cos(angle)),.025);
    cloak.mesh.localToWorld(out);
    return true;
  }

  function draw(age,strength,light){
    shown=0;water.visible=false;
    if(!cloak||age<.08||age>1.91)return;
    material.uniforms.flowTime.value=age;
    const limit=light?2:paths.length;
    opacity.fill(0);
    for(const [i,path] of paths.entries()){
      if(i>=limit)break;
      const delay=.095+i*.061,speed=.59+i*.033;
      const head=smooth(delay,speed+delay,age),tail=smooth(delay+.25,speed+delay+.51,age);
      if(head-tail<.045)continue;
      const bulk=smooth(delay+.03,delay+.175,age)*(1-smooth(.99,1.79,age));
      for(let j=0;j<steps;j++){
        const t=j/(steps-1),p=blend(tail,head,t);
        const angle=follow(path,p,local);
        follow(path,Math.max(0,p-.03),forward);
        follow(path,Math.min(1,p+.03),tangent);
        forward.subVectors(tangent,forward).normalize();
        heading.set(Math.sin(angle),0,-Math.cos(angle));
        local.addScaledVector(heading,.020+Math.sin(t*Math.PI)*.009);
        cross.crossVectors(heading,forward).normalize();
        if(cross.lengthSq()<.02)cross.crossVectors(heading,up);
        const width=(.019+i%2*.005)*(.46+.54*Math.sin(t*Math.PI)**.43)*(1+.22*Math.sin(age*17+t*9+i));
        left.copy(local).addScaledVector(cross,-width);
        right.copy(local).addScaledVector(cross,width);
        cloak.mesh.localToWorld(left);cloak.mesh.localToWorld(right);
        const n=(i*steps+j)*2;
        position.setXYZ(n,left.x,left.y,left.z);
        position.setXYZ(n+1,right.x,right.y,right.z);
        const fade=(.24+.76*Math.sin(t*Math.PI)**.44)*bulk*Math.min(1,strength*1.3);
        alpha.setX(n,fade);alpha.setX(n+1,fade);
      }
      shown++;
    }
    position.needsUpdate=alpha.needsUpdate=true;
    water.visible=shown>0;
  }

  return {paint,hem,draw,clear,get shown(){return shown;},get paths(){return paths.length;}};
}
