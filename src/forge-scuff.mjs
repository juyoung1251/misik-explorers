import * as T from "three";
import { PI, TAU, seeded, smooth } from "./visual.mjs";

export function forgeScuff(parent) {
  const ink=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    uniforms:{dry:{value:0}},
    vertexShader:`varying vec2 scrap;
      void main(){scrap=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 scrap;uniform float dry;
      void main(){
        vec2 p=scrap-vec2(.50,.42);
        float f=mix(.43,.92,.5+.5*sin(scrap.y*180.+sin(scrap.x*72.)*1.31));
        float rim=1.-smoothstep(.28,1.,length(p*vec2(2.78,1.99)+vec2(.16*sin(scrap.y*18.),0.)));
        float fleck=pow(.5+.5*sin(p.x*199.+p.y*164.)*sin(p.y*202.-p.x*98.),9.);
        gl_FragColor=vec4(mix(vec3(.24,.115,.076),vec3(.47,.27,.14),fleck),rim*f*dry*.59);
        #include <colorspace_fragment>
      }`
  });
  const trace=new T.InstancedMesh(new T.PlaneGeometry(1,1),ink,6);
  const sparks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({
    color:"#ffffff",roughness:.81,emissive:"#b44314",emissiveIntensity:.63}),42);
  for(const node of [trace,sparks]) {
    node.count=0;node.visible=false;node.frustumCulled=false;
    node.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(node);
  }
  const pen=new T.Object3D(),tint=new T.Color(),dark=new T.Color("#a66243"),bright=new T.Color("#ffc17b");
  const random=seeded(69441),seeds=Array.from({length:42},()=>[random(),random(),random(),random()]);
  let started=0,feet=null,dx=0,dz=1;

  function clear(){feet=null;trace.count=sparks.count=0;trace.visible=sparks.visible=false;}

  function draw({time,arrival,treads,A,B,terrain,still,light}) {
    if(still){clear();return;}
    if(!feet&&treads&&arrival.age>=.415&&arrival.age<.69){
      const length=Math.hypot(A[0]-B[0],A[2]-B[2])||1;
      dx=(A[0]-B[0])/length;dz=(A[2]-B[2])/length;
      feet=treads;started=time;
      const heading=Math.atan2(dx,dz);
      for(const [i,[x,,z]] of feet.entries()){
        const slant=(i%3-1)*.10*(i<3?-1:1),tail=.11+i*.008;
        const px=x-dx*tail,pz=z-dz*tail;
        pen.position.set(px,terrain(px,pz)+.031,pz);
        pen.rotation.set(-PI*.5,0,-heading+slant,"YXZ");
        pen.scale.set(.14+(i%3)*.041,.47+(i%3)*.071,1);
        pen.updateMatrix();trace.setMatrixAt(i,pen.matrix);
      }
      trace.instanceMatrix.needsUpdate=true;
    }
    if(!feet)return;
    const age=time-started;
    if(age>1.62){clear();return;}
    trace.visible=true;trace.count=feet.length;
    ink.uniforms.dry.value=smooth(0,.06,age)*(1-smooth(.65,1.62,age));
    let count=0;
    for(let i=0;i<(light?19:seeds.length);i++) {
      const [start,k,v,w]=seeds[i],t=age-start*.112;
      if(t<0||t>.45)continue;
      const [x,,z]=feet[i%feet.length];
      const back=.89+k*2.47,lateral=(v-.50)*2.42;
      const px=x+(-dx*back+dz*lateral)*t,pz=z+(-dz*back-dx*lateral)*t;
      const h=.037+(w*2.3+.48)*t-4.66*t*t;
      if(h<.027)continue;
      const grain=(.013+v*.032)*(1-smooth(.17,.45,t));
      pen.position.set(px,terrain(px,pz)+h,pz);
      pen.rotation.set(v*TAU+t*7,k*TAU,t*9+w*TAU);
      pen.scale.set(grain,grain*(.76+.91*k),grain);
      pen.updateMatrix();sparks.setMatrixAt(count,pen.matrix);sparks.setColorAt(count++,tint.copy(dark).lerp(bright,w*.95));
    }
    sparks.count=count;sparks.visible=count>0;sparks.instanceMatrix.needsUpdate=true;
    if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true;
  }

  return {draw,clear,get report(){return {traces:trace.count,sparks:sparks.count};}};
}
