import * as T from "three";
import { TAU, seeded, smooth } from "./visual.mjs";

export function forgeVapor(parent) {
  const capacity=56;
  const position=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  const wisp=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const smoke=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.setAttribute("center",position);
  geometry.setAttribute("wisp",wisp);
  geometry.setAttribute("smoke",smoke);
  geometry.instanceCount=0;
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,fog:false,
    vertexShader:`
      attribute vec3 center;
      attribute vec4 wisp;
      attribute vec2 smoke;
      varying vec2 pad;
      varying vec3 cloud;
      void main(){
        pad=position.xy*2.;
        cloud=vec3(wisp.z,smoke);
        float s=sin(wisp.w),c=cos(wisp.w);
        vec4 p=modelViewMatrix*vec4(center,1.);
        p.xy+=mat2(c,s,-s,c)*(position.xy*wisp.xy);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 pad;
      varying vec3 cloud;
      void main(){
        vec2 q=pad;
        float curl=sin(q.y*4.8+cloud.z)*.14+sin(q.x*7.5+q.y*4.+cloud.z*1.8)*.064;
        q.x+=curl*(.35+.65*smoothstep(-.67,.62,q.y));
        float fold=sin(q.y*11.-q.x*5.+cloud.z)*.086+cos(q.x*13.+q.y*4.-cloud.z)*.059;
        float edge=length(q*vec2(1.08,1.0))+fold;
        float soft=(1.-smoothstep(.14,.93,edge))*(1.-smoothstep(.82,1.,length(pad)));
        vec3 amber=mix(vec3(.37,.20,.12),vec3(1.,.61,.30),.48+q.y*.27+fold);
        vec3 frost=mix(vec3(.27,.42,.53),vec3(.83,.95,1.),.63+q.y*.23+fold);
        gl_FragColor=vec4(mix(amber,frost,cloud.y),cloud.x*soft*soft);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const clouds=new T.Mesh(geometry,material);
  clouds.frustumCulled=false;clouds.visible=false;clouds.renderOrder=8;
  parent.add(clouds);
  const random=seeded(75432);
  const seeds=Array.from({length:capacity},()=>[random(),random(),random(),random()]);
  const report={vents:0,quench:0};
  let impact=null,center=null,startedAt=0;
  function hide(){
    clouds.visible=false;
    report.vents=report.quench=0;
  }
  function clear(){
    hide();
    impact=center=null;
  }
  function contact(hit,at){
    if(hit===impact)return;
    impact=hit;
    center=at;
    startedAt=hit.time+hit.delay/1000;
  }
  function draw(time,sockets,age,light){
    hide();
    if(sockets){
      const amount=light?10:25;
      for(let i=0;i<amount;i++){
        const [a,b,c,d]=seeds[i],index=i%sockets.length,origin=sockets[index];
        const late=i%3===2;
        const t=age-(late?.507:.111)-a*(late?.094:.182)-(index===0?0:index>2?.066:.021);
        const life=.27+c*.28;
        if(t<0||t>=life)continue;
        const spread=(b-.5)*(t*1.48+.074)+(index>2?.46:-.55)*t;
        const n=report.vents++;
        position.setXYZ(n,origin[0]+spread,origin[1]+t*(1.3+d*.74)+t*t*.46,origin[2]+(d-.60)*t*.83);
        wisp.setXYZW(n,.23+t*1.12,.31+t*1.39,
          (late?.54:.67)*smooth(0,.074,t)*(1-smooth(life*.43,life,t)),(b-.5)*.96);
        smoke.setXY(n,0,c*TAU+t*4.4);
      }
    }
    const elapsed=time-startedAt;
    if(center&&elapsed>=0&&elapsed<1.44){
      const amount=light?11:30;
      for(let i=0;i<amount;i++){
        const [a,b,c,d]=seeds[i+26],t=elapsed-a*.29,life=.46+d*.65;
        if(t<0||t>=life)continue;
        const angle=i*2.399963+a*.56;
        const s=.077+(b*.93+.54)*t;
        const n=report.vents+report.quench++;
        position.setXYZ(n,center[0]+Math.cos(angle)*s+.34*t,
          center[1]+c*.25+t*(.96+d*.80)-t*t*.39,center[2]+Math.sin(angle)*s+.15*t);
        wisp.setXYZW(n,.29+t*1.23,.39+t*1.26,.84*smooth(0,.067,t)*(1-smooth(life*.49,life,t)),(b-.43)*1.36);
        smoke.setXY(n,1,c*TAU-t*4.1);
      }
    }
    if(!report.vents&&!report.quench)return;
    geometry.instanceCount=report.vents+report.quench;
    position.needsUpdate=wisp.needsUpdate=smoke.needsUpdate=true;
    clouds.visible=true;
  }
  return {draw,contact,clear,report};
}
