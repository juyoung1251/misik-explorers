import * as T from "three";
import { PI,joint } from "./visual.mjs";
import { moonCounter } from "./moon-counter.mjs";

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
  panel.userData={geometry:true,material:true};
  return panel;
}

function colorFromWindow(root,windowArt){
  const uniforms={windowArt,stage:{value:0},flash:{value:0},clock:{value:0}};
  const paint=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`varying vec2 mosaic;void main(){mosaic=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform sampler2D windowArt;
      uniform float stage,flash,clock;
      varying vec2 mosaic;
      void main(){
        vec2 p=(mosaic-.5)*vec2(1.40,1.02);
        p.x+=p.y*.55+.065;
        p.y-=.077;
        float fade=1.-smoothstep(.416,.499,length(p));
        if(fade<.008)discard;
        vec2 uv=p+vec2(.5,.5);
        vec3 plate=texture2D(windowArt,uv).rgb*.56+
          texture2D(windowArt,uv+vec2(.010,.007)).rgb*.22+texture2D(windowArt,uv-vec2(.010,.007)).rgb*.22;
        float richness=smoothstep(.05,.42,dot(plate,vec3(.26,.63,.11)));
        float glint=cos(clock*.92-length(p)*14.)*.031;
        gl_FragColor=vec4(plate,fade*richness*(.16+stage*.098+flash*.28+glint));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(12.02,9.68),paint);
  mesh.rotation.x=-PI/2;mesh.position.set(.24,.177,.27);mesh.renderOrder=2;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return {mesh,...uniforms};
}

export function moonArena(parent,windowArt){
  const root=joint(parent),floor=inlay(root),lake=colorFromWindow(root,windowArt),effects=joint(root),counter=moonCounter(effects);
  const shine=new T.PointLight("#e4b5fa",0,6.8,2),ink=new T.Color();
  root.add(shine);
  let phase=0,windowLight=0;

  function clear(){
    root.visible=false;counter.clear();shine.intensity=0;windowLight=0;
  }

  function draw({origin,stage,stance,pose:action,sockets,enemy,target,foot,fx,hostile,still,light,time}){
    clear();
    root.visible=true;root.position.set(origin.x,0,origin.z);
    effects.position.set(-origin.x,0,-origin.z);
    lake.mesh.visible=!light;
    phase=stage;windowLight=Number(lake.mesh.visible);
    ink.set(stance.ink);
    const transition=hostile&&action.element==="stanceShift"?action.contact:0;
    floor.material.uniforms.ink.value.copy(ink);
    floor.material.uniforms.phase.value=stage/2;
    floor.material.uniforms.power.value=.47+stage*.10+(still?0:transition*.68);
    floor.material.uniforms.clock.value=still?0:time;
    lake.stage.value=stage*.50;
    lake.flash.value=still?0:transition*.72+action.contact*.31;
    lake.clock.value=still?0:time;
    if(still||!hostile||!action.live)return false;
    const mode=action.element;
    if(mode!=="inkWave"&&mode!=="ivoryArc"&&mode!=="glassFall")return false;
    const hit=(fx?.delay??400)/1000;
    counter.draw(mode,action.age,hit,sockets?.length?sockets:[enemy],enemy,target,foot,ink,light);
    const {x,y,z,power}=counter.mark;
    shine.position.set(x-origin.x,y+.24,z-origin.z);
    shine.color.copy(ink);
    shine.intensity=light?0:power*14+action.contact*(mode==="glassFall"?36:23);
    return true;
  }

  clear();
  return {draw,clear,get report(){
    const {kind,phase:attackPhase,waves,shards}=counter.report;
    return {stage:phase,effect:kind,attackPhase,waves,shards,windowLight};
  }};
}
