import * as T from "three";
import { clamp,smooth } from "./visual.mjs";

const resolution=256,coverage=14,px=resolution/coverage;
const hue=new T.Vector3(.29,.36,.40);

export function soleAnchors(pivots,y,z,width,depth){
  const point=new T.Vector3();
  return visit=>{
    for(const pivot of pivots){
      pivot.localToWorld(point.set(0,y,z));
      const m=pivot.matrixWorld.elements;
      visit(point,width,depth,Math.atan2(m[8],m[10]));
    }
  };
}

function brush(stops){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext("2d");
  const gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [radius,alpha] of stops)gradient.addColorStop(radius,`rgba(0,0,0,${alpha})`);
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,64,64);
  return canvas;
}

export function groundContactMap(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=resolution;
  const paint=canvas.getContext("2d");
  const soft=brush([[0,1],[.31,.72],[.64,.26],[1,0]]);
  const sole=brush([[0,1],[.36,.94],[.62,.48],[.87,.08],[1,0]]);
  const mask=new T.CanvasTexture(canvas);
  mask.flipY=false;
  mask.minFilter=T.LinearFilter;
  mask.generateMipmaps=false;
  const origin=new T.Vector2(),point=new T.Vector3(),sunDirection=new T.Vector2();
  const uniforms={groundSoles:{value:mask},groundSolesOrigin:{value:origin},groundSolesTint:{value:hue}};
  const materials=new WeakSet();
  const samples=[],coarse=[];
  let receivers=0,drawn=0,soleTotal=0;

  function bind(root){
    receivers=0;
    drawn=0;
    soleTotal=0;
    coarse.length=0;
    root.traverse(mesh=>{
      if(!mesh.userData.groundContact||!mesh.material?.isMeshStandardMaterial)return;
      receivers++;
      const material=mesh.material;
      if(materials.has(material))return;
      materials.add(material);
      const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>key+"-sole-occlusion";
      material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        Object.assign(shader.uniforms,uniforms);
        shader.vertexShader="varying vec2 soleSurfacePoint;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",`
          #include <worldpos_vertex>
          vec4 soleSurface=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            soleSurface=instanceMatrix*soleSurface;
          #endif
          soleSurfacePoint=(modelMatrix*soleSurface).xz;`);
        shader.fragmentShader=`varying vec2 soleSurfacePoint;
          uniform sampler2D groundSoles;uniform vec2 groundSolesOrigin;uniform vec3 groundSolesTint;
        `+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
          vec2 soleUV=(soleSurfacePoint-groundSolesOrigin)*${(1/coverage).toFixed(9)};
          float soleOpacity=0.;
          if(all(greaterThanEqual(soleUV,vec2(0.)))&&all(lessThanEqual(soleUV,vec2(1.)))){
            soleOpacity=texture2D(groundSoles,soleUV).a;
          }
          diffuseColor.rgb*=mix(vec3(1.),groundSolesTint,min(.86,soleOpacity));
          #include <roughnessmap_fragment>`);
      };
      material.needsUpdate=true;
    });
  }

  function dab(image,x,z,width,depth,angle,opacity){
    if(opacity<=.013)return;
    paint.setTransform(1,0,0,1,(x-origin.x)*px,(z-origin.y)*px);
    paint.rotate(angle);
    paint.globalAlpha=opacity;
    paint.drawImage(image,-width*px,-depth*px,width*2*px,depth*2*px);
  }

  function update(actors,x,z,ground,sun,shadows){
    if(!receivers)return;
    const northX=Math.round((x-coverage*.5)*px)/px,northZ=Math.round((z-coverage*.5)*px)/px;
    origin.set(northX,northZ);
    paint.setTransform(1,0,0,1,0,0);
    paint.clearRect(0,0,resolution,resolution);
    sunDirection.set(x-sun.x,z-3.5-sun.z).normalize();
    const angle=Math.atan2(-sunDirection.x,sunDirection.y);
    drawn=0;soleTotal=0;coarse.length=0;

    for(const actor of actors){
      if(!actor?.root.visible)continue;
      const proxy=actor.contactShadow,center=actor.root.position,scale=actor.root.scale.x;
      actor.bodyAnchor(point);
      const bx=point.x,bz=point.z;
      const baseline=ground(bx,bz);
      let lowest=Infinity;
      let count=0;
      actor.soles?.((location,rx,rz,turn)=>{
        const lift=location.y-ground(location.x,location.z);
        const sample=samples[count]??(samples[count]={});
        Object.assign(sample,{x:location.x,z:location.z,rx,rz,turn,lift});
        lowest=Math.min(lowest,lift);
        count++;
      });
      const clearance=clamp(count?lowest:point.y-baseline-.64*scale,0,1.5);
      const flexible=smooth(.02,.96,clearance);
      const width=proxy.scale.x*scale,depth=proxy.scale.y*scale;
      const penumbra=shadows ? .27 : .42;
      dab(soft,bx,bz,width*(.60+flexible*.23),depth*(.62+flexible*.33),-actor.root.rotation.y,
        (.48-flexible*.29)*(count ? .91 : .80));
      const offset=.14+clearance*.39+width*.13;
      dab(soft,bx+sunDirection.x*offset,bz+sunDirection.y*offset,width*(.49+flexible*.34),
        depth*(.80+flexible*.61),angle,penumbra*(1-flexible*.54));
      let planted=0,highest=0;
      for(let i=0;i<count;i++){
        const pad=samples[i],lift=Math.max(0,pad.lift);
        const near=1-smooth(.028,.31,lift);
        highest=Math.max(highest,lift);
        if(near<.07)continue;
        if(lift<.14)planted++;
        const spread=1+lift*2.2;
        dab(sole,pad.x+sunDirection.x*lift*.32,pad.z+sunDirection.y*lift*.32,
          pad.rx*scale*spread,pad.rz*scale*spread,-pad.turn,near*.73);
        soleTotal++;
      }
      coarse.push({soles:count,planted,clearance,highest});
      drawn++;
    }
    mask.needsUpdate=true;
  }
  return {bind,update,get available(){return receivers>0;},get report(){return {receivers,actors:drawn,soles:soleTotal,poses:coarse};}};
}
