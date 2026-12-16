import * as T from "three";
import { PI,TAU,blend,clamp,joint,seeded,smooth } from "./visual.mjs";

function inlay(root) {
  const panel=new T.Mesh(new T.PlaneGeometry(10.20,10.20),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,side:T.DoubleSide,
    blending:T.AdditiveBlending,
    uniforms:{ink:{value:new T.Color("#be9fe7")},phase:{value:0},power:{value:.52},clock:{value:0}},
    vertexShader:`varying vec2 tile;void main(){tile=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tile;uniform vec3 ink;uniform float phase,power,clock;
      float line(float v,float at,float width){return 1.-smoothstep(width*.32,width,abs(v-at));}
      void main(){
        vec2 p=tile-.5;float r=length(p),a=atan(p.y,p.x);
        float ticks=(1.-smoothstep(.08,.25,abs(sin(a*12.))))*smoothstep(.377,.388,r)*(1.-smoothstep(.406,.417,r));
        float weave=(.7+.30*cos(a*6.+clock*.53))*(line(r,.441,.004)+line(r,.416,.0035));
        float corsage=line(r,.382,.0024)*(.5+.5*cos(a*12.));
        float sigil=line(r,.301+.011*cos(a*6.),.0033)*smoothstep(.14,.84,phase);
        float gleam=power*(ticks*.33+weave*.62+corsage*.39+sigil*.68);
        gl_FragColor=vec4(ink,gleam);
        #include <colorspace_fragment>
      }`
  }));
  panel.rotation.x=-PI/2;panel.position.y=.159;panel.renderOrder=3;root.add(panel);
  return panel;
}

function wave(root) {
  const geometry=new T.PlaneGeometry(1,1,34,1);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{rim:{value:new T.Color()},bright:{value:new T.Color()},strength:{value:0},beat:{value:0}},
    vertexShader:`varying vec2 panel;void main(){panel=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 panel;uniform vec3 rim,bright;uniform float strength,beat;
      void main(){
        float along=pow(max(0.,sin(panel.x*3.14159)),.51);
        float cross=1.-abs(panel.y*2.-1.);
        float stitching=.78+.22*cos(panel.x*51.-beat*23.+panel.y*11.);
        gl_FragColor=vec4(mix(rim,bright,pow(cross,3.6)),strength*along*pow(cross,1.26)*stitching);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=6;root.add(mesh);
  return mesh;
}

export function moonArena(parent){
  const root=joint(parent),floor=inlay(root),effects=joint(root);
  const waves=[wave(effects),wave(effects),wave(effects),wave(effects)];
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(.50,0),new T.MeshStandardMaterial({
    color:"#fff0cc",emissive:"#f5a96a",emissiveIntensity:.76,roughness:.29,metalness:.13
  }),28);
  shards.frustumCulled=false;shards.instanceMatrix.setUsage(T.DynamicDrawUsage);effects.add(shards);
  const dawn=new T.PointLight("#e4b5fa",0,6.0,2);
  root.add(dawn);
  const pose=new T.Object3D(),ink=new T.Color(),bright=new T.Color(),tint=new T.Color();
  const rand=seeded(79519),sample=Array.from({length:28},()=>[rand(),rand(),rand()]);
  let shown=0,element="",phase=0;

  function clear(){
    root.visible=false;
    for(const w of waves)w.visible=false;
    shards.visible=false;dawn.intensity=0;shown=0;element="";
  }

  function strips(age,contact,source,target,origin,targetFloor,light,silver) {
    const [tx,ty,tz]=target;
    const distance=Math.hypot(tx-origin[0],tz-origin[2])||1;
    const nx=(tz-origin[2])/distance,nz=(origin[0]-tx)/distance;
    for(const [i,w] of waves.entries()){
      const lag=(silver?.013:.021)*i;
      const start=(silver?.12:.059)+lag;
      const arrival=contact+lag*.46,total=arrival-start;
      const head=clamp((age-start)/total,0,1);
      const tail=clamp((age-start-(silver?.21:.27))/total,0,1);
      const fade=1-smooth(arrival+.041,arrival+.31,age);
      w.visible=(!light||i<2)&&head-tail>.009&&fade>.015;
      if(!w.visible)continue;
      const pos=w.geometry.attributes.position;
      const sign=i%2?-1:1;
      const [sx,sy,sz]=silver?(source[i%Math.max(1,source.length)]??origin):origin;
      for(let j=0;j<35;j++){
        const u=j/34,p=blend(tail,head,u),arch=Math.sin(p*PI);
        const fold=silver?sign*arch*(1.01-i*.12):sign*(.46+i*.21)*arch*(.55+.45*Math.cos(u*TAU));
        const x=blend(sx,tx,p)+nx*fold,z=blend(sz,tz,p)+nz*fold;
        const y=silver?blend(sy,ty,p)+arch*(.58-i*.16):
          blend(sy*.36+targetFloor*.64,targetFloor+.27,p)+arch*(.26+i*.08)+Math.sin(u*7.+age*16.+i)*.053;
        const edge=Math.sin(u*PI)*(silver?.234-i*.029:.181-i*.026)*fade;
        pos.setXYZ(j,x-nx*edge*.58,y-edge,z-nz*edge*.58);
        pos.setXYZ(j+35,x+nx*edge*.58,y+edge,z+nz*edge*.58);
      }
      pos.needsUpdate=true;
      w.material.uniforms.rim.value.copy(ink);w.material.uniforms.bright.value.copy(bright);
      w.material.uniforms.strength.value=fade*(silver?.78:.64);w.material.uniforms.beat.value=age;
    }
  }

  function fragments(age,contact,target,foot,light){
    const [tx,ty,tz]=target;
    const ceiling=ty+2.12;
    for(const [i,[u,v,w]] of sample.entries()){
      if(light&&i>=13)break;
      const start=.065+u*.18,after=age-contact-v*.038;
      if(age<start||after>.62)continue;
      const angle=i*2.39996;
      if(after<0){
        const fall=smooth(start,contact,age);
        const radius=(.34+u*.85)*(1-fall*.91);
        pose.position.set(tx+Math.cos(angle+fall*1.9)*radius+.52*(1-fall),blend(ceiling+v*.92,ty+(w-.50)*.31,fall),
          tz+Math.sin(angle+fall*1.9)*radius);
      } else {
        const distance=after*(.84+w*2.34);
        pose.position.set(tx+Math.cos(angle)*distance,Math.max(foot+.056,ty+after*(.87+u*1.82)-after*after*3.1),
          tz+Math.sin(angle)*distance);
      }
      const fade=(1-smooth(.21,.62,after))*smooth(start,start+.08,age);
      const size=(.046+u*.105)*fade;
      pose.rotation.set(v*.51+after*6.4,angle+age*3.61,after*5.8);
      pose.scale.set(size,size*(after<0?3.1+w*2.6:1.44+w),size*.88);
      pose.updateMatrix();
      shards.setMatrixAt(shown,pose.matrix);shards.setColorAt(shown,tint.copy(ink).lerp(bright,w*.82));shown++;
    }
    shards.count=shown;shards.visible=shown>0;
    shards.instanceMatrix.needsUpdate=true;
    if(shards.instanceColor)shards.instanceColor.needsUpdate=true;
  }

  function draw({origin,stage,stance,pose:action,sockets,enemy,target,foot,fx,hostile,still,light,time}){
    clear();
    root.visible=true;root.position.set(origin.x,0,origin.z);
    // The inlay moves with the court while attacks use the same world space as their emitters.
    effects.position.set(-origin.x,0,-origin.z);
    phase=stage;
    ink.set(stance.ink);bright.set(stance.bright);
    const transition=hostile&&action.element==="stanceShift"?action.contact:0;
    floor.material.uniforms.ink.value.copy(ink);
    floor.material.uniforms.phase.value=stage/2;
    floor.material.uniforms.power.value=.47+stage*.08+(still?0:transition*.68);
    floor.material.uniforms.clock.value=still?0:time;
    if(still||!hostile||!action.live)return false;
    const mode=action.element;
    if(mode!=="inkWave"&&mode!=="ivoryArc"&&mode!=="glassFall")return false;
    element=mode;
    const age=action.age,contact=(fx?.delay??400)/1000;
    const source=sockets?.length?sockets:[enemy];
    if(mode==="glassFall")fragments(age,contact,target,foot,light);
    else strips(age,contact,source, target,source[0],foot,light,mode==="ivoryArc");
    const [x,y,z]=target;
    dawn.position.set(x-origin.x,y+.25,z-origin.z);
    dawn.color.copy(ink);
    dawn.intensity=light?0:action.contact*(mode==="glassFall"?43:29);
    return true;
  }

  clear();
  return {draw,clear,get report(){return {stage:phase,effect:element,shards:shown,waves:waves.filter(w=>w.visible).length};}};
}
