import * as T from "three";
import { clamp } from "./visual.mjs";

const controls={
  woodlandPortrait:{value:new T.Vector4()},
  woodlandPond:{value:new T.Vector3()},
  woodlandCast:{value:new T.Vector3()}
};

const materialResponse={
  eye:[.70,.48,.88],
  "explorer-skin":[1.13,1.15,.45],
  "combed-hair":[.72,.73,1.09],
  "otter-fur":[.94,1.16,.89],
  "otter-coat":[.94,1.16,.89],
  "fur-lock":[.58,1.38,.72],
  "elder-mantle":[.83,.94,.70],
  "gill-beard":[.76,1.29,.49],
  "cap-skin":[.63,1.08,.78],
  "elder-root":[.69,.53,.62],
  "otter-dew":[.68,1.09,1.38]
};

const castLighting=`
  uniform vec4 woodlandPortrait;
  uniform vec3 woodlandPond,woodlandCast;

  vec3 forestCastLight(vec3 p,vec3 n){
    if(woodlandPortrait.y<.015)return vec3(0.);
    vec3 delta=woodlandCast-p;
    float sq=dot(delta,delta);
    float facing=max(0.,dot(n,delta*inversesqrt(max(sq,.02)))+.19);
    float spread=woodlandPortrait.y*facing/(1.+sq*.94);
    return spread*mix(vec3(.17,.59,1.),vec3(.96,.68,.31),woodlandPortrait.w);
  }
`;
const lighting=castLighting+`
  vec3 forestPortraitLight(vec3 p,vec3 n,vec3 v,vec2 opening,vec3 response,vec3 pigment){
    float daylight=woodlandPortrait.x;
    if(daylight<.01)return vec3(0.);
    float viewFace=clamp(dot(n,v),0.,1.);
    float horizon=.38+.62*(1.-max(0.,n.y));
    float window=clamp(opening.x*.72+opening.y*.37,.12,1.);
    vec3 towardPond=woodlandPond-p;
    float pondDistance=dot(towardPond,towardPond);
    float underlight=pow(clamp(.34+.66*dot(n,towardPond*inversesqrt(max(.04,pondDistance))),0.,1.),1.6);
    float lake=underlight/(1.+pondDistance*.075);
    vec3 faceFill=vec3(.188,.181,.194)*pow(viewFace,.77)*horizon*(.68+.32*window)*response.x;
    vec3 groundBounce=vec3(.19,.131,.069)*max(0.,-n.y)*(.46+.54*window);
    float sunRim=pow(1.-viewFace,2.27)*smoothstep(-.16,.79,dot(n,dewSunDirection));
    float skyRim=pow(1.-viewFace,3.2)*smoothstep(.08,.78,n.y);
    vec3 transmission=vec3(.97,.65,.32)*sunRim*(.13+.36*window)*response.y;
    vec3 reflectedSky=vec3(.19,.35,.56)*skyRim*.19;
    float ripple=.82+.18*cos(p.x*4.1-p.z*5.1+woodlandPortrait.z*1.42+
      .82*sin(p.z*3.2+woodlandPortrait.z*.77));
    vec3 reflectedPond=vec3(.075,.221,.235)*lake*ripple;
    vec3 bounce=(faceFill+groundBounce+transmission+reflectedSky+reflectedPond)*pigment;
    bounce+=reflectedSky*.17+transmission*.08*response.z;
    bounce+=forestCastLight(p,n)*(pigment*.52+.086*response.z);
    return bounce*daylight;
  }

  vec3 forestCornea(vec3 n,vec3 v,float gap){
    vec3 reflected=reflect(-v,n);
    float window=smoothstep(.91,.994,dot(reflected,normalize(vec3(-.47,.72,.52))));
    float leaf=max(0.,dot(reflected,dewSunDirection));
    float light=pow(leaf,18.)*(.2+.8*gap);
    float pool=pow(max(0.,dot(reflected,normalize(vec3(.64,-.43,.45)))),36.);
    return vec3(.83,.92,1.)*window*.64+vec3(1.,.78,.48)*light*.50+vec3(.15,.72,.81)*pool*.32;
  }
`;

export function dewPortraitFrame({duel,quality,scale,still,time,pond,amount,waterFront}){
  if(!duel?.forest) {
    controls.woodlandPortrait.value.set(0,0,0,0);
    return;
  }
  const {pose,hostile,A,B}=duel;
  const water=pose.element==="water",spores=pose.element==="sporeGust";
  const source=hostile?B:A,target=hostile?A:B;
  const contact=amount>0?pose.contact:0;
  let flash=0,anchor=source;
  if(pose.live&&!still&&(water||spores)){
    const cast=water?(duel.waterStart??source):source;
    const impact=water?(duel.waterEnd??target):target;
    const powering=pose.charge*(water?.42:.32);
    flash=clamp(powering+contact*(water?.58:.92),0,1);
    anchor=waterFront&&water?waterFront:contact>.12?impact:cast;
  }
  controls.woodlandPond.value.set(pond.x,.18,pond.z-.85);
  controls.woodlandCast.value.set(anchor[0],anchor[1]+.10,anchor[2]);
  controls.woodlandPortrait.value.set(quality==="light"||scale<.79 ? .63 : 1,flash,still?0:time,Number(spores));
}

export function dewPortraitMaterial(material,kind,eyeOpening){
  const prior=material.onBeforeCompile,key=material.customProgramCacheKey();
  const response=(materialResponse[kind]??[.87,.78,.55]).map(v=>v.toFixed(3)).join(",");
  material.customProgramCacheKey=()=>key+"-woodland-portrait-"+response+(eyeOpening??"");
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    Object.assign(shader.uniforms,controls);
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\n"+lighting).replace("#include <aomap_fragment>",`
      #include <aomap_fragment>
      if(woodlandPortrait.x>.01){
        vec3 portraitNormal=inverseTransformDirection(normal,viewMatrix);
        vec3 portraitView=normalize(cameraPosition-dewWorldPosition);
        reflectedLight.indirectDiffuse+=forestPortraitLight(dewWorldPosition,portraitNormal,portraitView,
          dewSurface,vec3(${response}),diffuseColor.rgb);
      }`);
    if(eyeOpening)shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      if(woodlandPortrait.x>.01){
        vec3 glassNormal=inverseTransformDirection(normal,viewMatrix);
        vec3 glassView=normalize(cameraPosition-dewWorldPosition);
        outgoingLight+=forestCornea(glassNormal,glassView,dewSurface.x)*woodlandPortrait.x*
          smoothstep(.012,.105,lid)*smoothstep(.10,.55,${eyeOpening});
      }
      #include <opaque_fragment>`);
  };
}

export function dewBattleBounce(material){
  const prior=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+"-woodland-cast-bounce";
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    Object.assign(shader.uniforms,controls);
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\n"+castLighting)
      .replace("#include <aomap_fragment>",`
      #include <aomap_fragment>
      if(woodlandPortrait.y>.015){
        vec3 groundNormal=inverseTransformDirection(normal,viewMatrix);
        vec3 wateryLight=forestCastLight(groundPoint,groundNormal);
        reflectedLight.indirectDiffuse+=wateryLight*diffuseColor.rgb*.73;
        reflectedLight.indirectSpecular+=wateryLight*.15*(1.-roughnessFactor);
      }
      `);
  };
  return material;
}

export function dewPortraitReport(){
  const p=controls.woodlandPortrait.value;
  return {enabled:p.x>0,strength:p.x,reflection:p.y,spores:p.w>0};
}
