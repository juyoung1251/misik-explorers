import * as T from "three";
import { TAU, seeded } from "./visual.mjs";

const shafts=[
  {x:-2.31,y:.04,z:-12.69,radius:1.50,height:9.1,phase:1,weight:.89},
  {x:.58,y:.08,z:-15.88,radius:1.48,height:10.3,phase:2.1,weight:1.01},
  {x:4.52,y:.07,z:-11.51,radius:1.58,height:9.67,phase:.48,weight:.77},
  {x:-7.12,y:.26,z:-21.39,radius:1.76,height:11.3,phase:1.7,weight:.62}
];

const ratio=(n)=>n.toFixed(3);
export const dewShaftsGLSL=shafts.map(({x,y,z,radius,height,phase,weight})=>
  `shafts+=sunLane(origin,direction,distanceToSurface,vec3(${ratio(x)},${ratio(y)},${ratio(z)}),${ratio(radius)},${ratio(height)},${ratio(phase)})*${ratio(weight)};`).join("\n");

export const dewLightGLSL=`
  uniform sampler2D dewCanopy;
  uniform float dewLightTime,dewLightAmount;
  const vec3 dewSunDirection=vec3(-.461,.838,-.293);

  vec2 dewProjectToGround(vec3 point){
    return point.xz-dewSunDirection.xz*(point.y/dewSunDirection.y);
  }
  vec2 dewOpenings(vec3 point){
    vec2 projected=dewProjectToGround(point);
    vec2 drift=vec2(sin(dewLightTime*.47+projected.y*.82),cos(dewLightTime*.37-projected.x*.93))*.022;
    float transmission=texture2D(dewCanopy,projected*.169+drift).r;
    float pocket=0.;
    ${shafts.map(({x,y,z,radius,weight})=>
      `pocket=max(pocket,${ratio(weight)}*(1.-smoothstep(${ratio(radius*.32)},${ratio(radius*1.70)},length(projected-vec2(${ratio(x-y*(-.461/.838))},${ratio(z-y*(-.293/.838))})))));`).join("\n")}
    return vec2(transmission,pocket);
  }
`;

const amount={value:0},time={value:0},canopy={value:null};

export function dewLightFrame(active,clock,quality) {
  amount.value=active?(quality==="light"?.64:1):0;
  time.value=clock;
}

export function dewLightUniforms() {
  if(!canopy.value)canopy.value=canopyTexture();
  return {dewCanopy:canopy,dewLightTime:time,dewLightAmount:amount};
}

function canopyTexture() {
  const size=512,canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d"),random=seeded(614833);
  ctx.fillStyle="#ececec";ctx.fillRect(0,0,size,size);
  const groups=Array.from({length:36},()=>[random()*size,random()*size,15+random()*33,random()*TAU]);
  for(const [cx,cy,width,rotation] of groups)for(let i=0;i<30;i++){
    const swirl=rotation+i*2.399963;
    const spread=width*(.16+random()*.93);
    const x=(cx+Math.sin(swirl)*spread+size)%size,y=(cy+Math.cos(swirl)*spread*.91+size)%size;
    const angle=swirl+random()*.61;
    const length=6+random()*20,breadth=length*(.32+random()*.39);
    const darkness=.19+random()*.49;
    const xs=x<length?[x,x+size]:x>size-length?[x,x-size]:[x];
    const ys=y<length?[y,y+size]:y>size-length?[y,y-size]:[y];
    for(const px of xs)for(const py of ys){
      ctx.save();ctx.translate(px,py);ctx.rotate(angle);
      ctx.scale(length,breadth);
      const penumbra=ctx.createRadialGradient(0,0,0,0,0,1);
      penumbra.addColorStop(0,`rgba(20,28,20,${darkness})`);
      penumbra.addColorStop(.63,`rgba(34,37,29,${darkness*.74})`);
      penumbra.addColorStop(1,"#22251d00");
      ctx.fillStyle=penumbra;
      ctx.beginPath();ctx.ellipse(0,0,1,1,0,0,TAU);ctx.fill();
      ctx.restore();
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

export function dappledMaterial(material,existingPosition) {
  const priorCompile=material.onBeforeCompile,key=material.customProgramCacheKey();
  const position=existingPosition??"dewWorldPosition";
  material.customProgramCacheKey=()=>key+"-dew-sun";
  material.onBeforeCompile=function(shader,renderer){
    priorCompile.call(this,shader,renderer);
    Object.assign(shader.uniforms,dewLightUniforms());
    if(!existingPosition)shader.vertexShader=`varying vec3 ${position};\n`+shader.vertexShader.replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
      vec4 dewPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        dewPoint=instanceMatrix*dewPoint;
      #endif
      ${position}=(modelMatrix*dewPoint).xyz;`);
    const sun=T.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );",`
      getDirectionalLightInfo( directionalLight, directLight );
      if( UNROLLED_LOOP_INDEX == 0 && dewLightAmount>.0 ){
        vec3 covered=vec3(.48,.58,.69);
        vec3 exposed=vec3(1.12,1.01,.84)*(1.+dewSurface.y*.41);
        directLight.color*=mix(vec3(1.),mix(covered,exposed,dewSurface.x),dewLightAmount);
      }`);
    shader.fragmentShader=(existingPosition?"":`varying vec3 ${position};\n`)+dewLightGLSL+
      shader.fragmentShader.replace("#include <lights_fragment_begin>",`
        vec2 dewSurface=vec2(0.);
        if(dewLightAmount>.0){
          dewSurface=dewOpenings(${position});
          dewSurface.x=smoothstep(.22,.91,dewSurface.x);
        }
        ${sun}`)
        .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
          if(dewLightAmount>.0){
            float bounce=dewSurface.x*(.23+dewSurface.y*.65);
            vec3 skyTint=mix(vec3(.85,.95,1.08),vec3(1.59,1.39,1.09),bounce);
            reflectedLight.indirectDiffuse*=mix(vec3(1.),skyTint,dewLightAmount);
          }`);
  };
  return material;
}
