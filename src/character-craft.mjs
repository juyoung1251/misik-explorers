import * as T from "three";
import { PI, TAU, blend, clamp, contact, joint, put, seeded, smooth } from "./visual.mjs";
import { groundedLegs } from "./grounded-legs.mjs";
import { soleAnchors } from "./ground-contact.mjs";
import { directExplorerArms } from "./explorer-arms.mjs";
import { clothTies, springMotion } from "./explorer-cloth.mjs";
import { buildElderCanopy } from "./elder-canopy.mjs";
import { elderMantle } from "./elder-mantle.mjs";
import { pebbleShell } from "./pebble-shell.mjs";
import { acornCap } from "./acorn-cap.mjs";
import { dappledMaterial } from "./dew-light.mjs";
import { dewPortraitMaterial } from "./dew-portrait.mjs";
import { sculptOtterMouth,otterEyeAim } from "./otter-expression.mjs";
import { sculptExplorerEyes,sculptExplorerMouth,sweptExplorerLocks,explorerFacePose } from "./explorer-face.mjs";
import { wetWoodlandCoat } from "./dew-impact.mjs";
import { emberVolume } from "./ember-volume.mjs";
import textileAtlas from "../assets/character-materials.webp";

const surfaces=new Map();
const models=new Map();
const textureKinds=["cloth","leather","fur","velvet"];
const grains=new Map();
let textileLoading=false,textileReady=false;

function loadTextiles() {
  if(textileLoading)return;
  textileLoading=true;
  const atlas=new Image();
  atlas.addEventListener("load",()=>{
    const w=atlas.naturalWidth/2,h=atlas.naturalHeight/2;
    for(let i=0;i<textureKinds.length;i++) {
      const kind=textureKinds[i];
      if(!grains.has(kind))grains.set(kind,grain(kind));
      const texture=grains.get(kind),canvas=texture.image;
      canvas.width=canvas.height=512;
      canvas.getContext("2d").drawImage(atlas,i%2*w+2,Math.floor(i/2)*h+2,w-4,h-4,0,0,512,512);
      texture.needsUpdate=true;
    }
    textileReady=true;
  },{once:true});
  atlas.src=textileAtlas;
}

export function characterMaterialsReady(){return textileReady;}

function grain(kind) {
  const canvas=document.createElement("canvas");
  const size=kind==="fur"?256:128;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d"),rand=seeded(kind==="cloth"?91320:kind==="cap"?836492:725162);
  ctx.fillStyle="#bfbab1";ctx.fillRect(0,0,size,size);
  for(let i=0;i<2250;i++) {
    const v=(108+rand()*135)|0;
    ctx.fillStyle=`rgba(${v},${v},${v},${kind==="clay"?.13:.37})`;
    const w=kind==="cap"?2+rand()*5:1+rand()*2;
    ctx.fillRect(rand()*size,rand()*size,w,kind==="cloth"?1:1+rand()*3);
  }
  if(kind==="cloth") {
    for(let i=0;i<128;i+=3) {
      ctx.fillStyle=i%2?"#faf3e614":"#62554829";
      ctx.fillRect(i,0,1,128);ctx.fillRect(0,i,128,1);
    }
  }
  if(kind==="cap") {
    for(let i=0;i<78;i++) {
      const x=rand()*128,y=rand()*128;
      ctx.strokeStyle=i%3?"#82707b50":"#fee8df58";
      ctx.lineWidth=.6+rand()*.75;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+1.9,y+7,x-1.2,y+11+rand()*19);ctx.stroke();
    }
  }
  if(kind==="brass") {
    for(let i=0;i<150;i++) {
      const x=rand()*size,y=rand()*size,r=.9+rand()*3.1;
      const dent=ctx.createRadialGradient(x,y,r*.11,x,y,r);
      dent.addColorStop(0,"#504a4565");dent.addColorStop(.66,"#7e6c5a2f");dent.addColorStop(1,"#e7d6c800");
      ctx.fillStyle=dent;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
  }
  if(kind==="fur") {
    for(let i=0;i<5200;i++){
      const x=rand()*size,y=rand()*size,h=2+rand()*12;
      const bend=Math.sin(x*.028+y*.007)*h*.45;
      ctx.strokeStyle=i%3?"#50483c34":"#fff7e860";
      ctx.lineWidth=.47+rand()*.55;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+bend*.61,y+h*.54,x+bend,y+h);ctx.stroke();
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

function paint(kind,color,vertexColors=false) {
  const key=kind+color+vertexColors;
  if(surfaces.has(key))return surfaces.get(key);
  const otter=kind==="otter-coat"||kind==="otter-fur",canvas=kind==="canvas",mantle=kind==="elder-mantle";
  const wovenLeather=kind==="travel-leather",braidedHair=kind==="combed-hair";
  const humanSkin=kind==="explorer-skin";
  const textile=textureKinds.includes(kind)||otter||canvas||mantle||wovenLeather;
  const texture=["stone","cap-skin","acorn-seed","acorn-bark","elder-root"].includes(kind)?"cap":otter?"fur":canvas?"cloth":mantle?"velvet":wovenLeather?"leather":humanSkin?"clay":kind;
  if(!grains.has(texture)&&(textile||["clay","cap","brass"].includes(texture)))grains.set(texture,grain(texture));
  if(textile)loadTextiles();
  const props={color,vertexColors,roughness:.77};
  if(grains.has(texture)) {
    props.bumpMap=grains.get(texture);
    props.bumpScale=kind==="stone"?.062:kind==="cap"?.035:kind==="cloth"?.041:kind==="fur"?.043:kind==="leather"?.038:kind==="velvet"?.023:kind==="brass"?.024:.016;
  }
  if(kind==="glaze") Object.assign(props,{roughness:.26,clearcoat:.58,clearcoatRoughness:.32});
  if(kind==="otter-dew") Object.assign(props,{roughness:.23,clearcoat:.86,clearcoatRoughness:.19,
    sheen:.22,sheenColor:new T.Color("#b3f1f1"),sheenRoughness:.44});
  if(kind==="pebble-chitin") Object.assign(props,{roughness:.49,clearcoat:.29,clearcoatRoughness:.41});
  if(kind==="eye") Object.assign(props,{roughness:.18,clearcoat:.64});
  if(kind==="brass") Object.assign(props,{roughness:.39,metalness:.57});
  if(kind==="ember") Object.assign(props,{emissive:"#ff4e16",emissiveIntensity:.62,roughness:.31,clearcoat:.44});
  if(kind==="acorn-seed") Object.assign(props,{roughness:.55,bumpScale:.008,clearcoat:.20,clearcoatRoughness:.46});
  if(kind==="acorn-bark") Object.assign(props,{roughness:.82,bumpScale:.029});
  if(kind==="elder-root") Object.assign(props,{roughness:.88,bumpScale:.034});
  if(kind==="fur") Object.assign(props,{roughness:.84,sheen:.49,sheenColor:new T.Color("#b6cde2"),sheenRoughness:.76});
  if(otter) Object.assign(props,{bumpScale:.018,roughness:.79,sheen:.69,sheenColor:new T.Color("#c7dcf0"),sheenRoughness:.73});
  if(canvas) Object.assign(props,{bumpScale:.026,roughness:.87,sheen:.39,sheenColor:new T.Color("#d8d4b7"),sheenRoughness:.84});
  if(kind==="cap-skin") Object.assign(props,{bumpScale:.012,roughness:.69,clearcoat:.20,clearcoatRoughness:.59});
  if(kind==="gill-beard") Object.assign(props,{roughness:.78,sheen:.61,sheenColor:new T.Color("#f9dfbb"),sheenRoughness:.86});
  if(kind==="fur-lock")Object.assign(props,{side:T.DoubleSide,roughness:.91,sheen:.20,sheenColor:new T.Color("#b9c3d1")});
  if(kind==="velvet"||mantle) Object.assign(props,{roughness:.90,sheen:.79,sheenColor:new T.Color("#c8abca"),sheenRoughness:.56});
  if(kind==="leather") Object.assign(props,{roughness:.67,clearcoat:.17,clearcoatRoughness:.62});
  if(wovenLeather)Object.assign(props,{bumpScale:.023,roughness:.78,clearcoat:.24,clearcoatRoughness:.61});
  if(braidedHair)Object.assign(props,{roughness:.52,anisotropy:.61,anisotropyRotation:PI*.5,clearcoat:.13,clearcoatRoughness:.53});
  if(humanSkin)Object.assign(props,{bumpScale:.004,roughness:.69,sheen:.27,sheenColor:new T.Color("#e8bdab"),sheenRoughness:.74});
  const Material=otter||canvas||mantle||wovenLeather||braidedHair||humanSkin||["glaze","eye","ember","fur","velvet","leather","cap-skin","fur-lock","gill-beard","acorn-seed","otter-dew","pebble-chitin"].includes(kind)?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
  const material=new Material(props);
  if(kind==="pebble-chitin"){
    material.customProgramCacheKey=()=>"pebble-salted-chitin";
    material.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec2 shellUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nshellUV=uv/vec2(1.55,1.65);");
      shader.fragmentShader="varying vec2 shellUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 st=shellUV;
        float a=st.x*6.283185;
        float ripple=.5+.5*sin(st.y*75.1+sin(a*3.1)*1.81+.78*cos(a*8.+st.y*18.1));
        float flecks=pow(.5+.5*cos(a*82.+st.y*173.),8.)*pow(.5+.5*sin(a*144.-st.y*74.),6.);
        float pores=pow(.5+.5*sin(a*147.+st.y*367.),11.)*pow(.5+.5*cos(a*196.-st.y*217.),7.);
        float resolve=1.-smoothstep(.57,2.39,length(fwidth(st))*196.);
        float amber=.5+.5*cos(a+sin(st.y*3.45)*.78);
        diffuseColor.rgb*=.88+amber*.14+ripple*.097+flecks*.18*resolve-pores*.26*resolve;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,.83,.72),.41*(1.-amber));
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+ripple*.11+resolve*pores*.29-flecks*.13,.39,.89);
      `);
    };
  }
  if(textile) {
    material.customProgramCacheKey=()=>`stitched-material-${kind}`;
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float detailTone=dot(texture2D(bumpMap,vBumpMapUv).rgb,vec3(.25,.60,.15));
        float largerGrain=sin(vBumpMapUv.x*36.+sin(vBumpMapUv.y*11.)*1.3)*cos(vBumpMapUv.y*13.-vBumpMapUv.x*18.);
        diffuseColor.rgb*=clamp(.98+(detailTone-.64)*${kind==="fur"?"1.45":otter?".51":"1.27"}+largerGrain*${otter?".024":".046"},.69,1.25);
        ${canvas?canvasWeave:""}`);
    };
  }
  if(otter)otterFur(material,kind==="otter-coat");
  if(kind==="acorn-seed"||kind==="acorn-bark"){
    const bark=kind==="acorn-bark";
    material.customProgramCacheKey=()=>kind;
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 grain=vBumpMapUv/vec2(1.55,1.65);
        float ring=grain.x*6.2831853;
        float bend=sin(grain.y*6.5+ring*3.)*.62+sin(grain.y*16.1+ring*5.)*.33;
        float fibers=sin(ring*41.+bend*2.7+grain.y*8.1);
        float contrast=1.-smoothstep(.42,1.9,fwidth(ring)*41.);
        float seams=pow(max(0.,sin(ring*17.+bend*.85)),14.);
        float pore=pow(max(0.,sin(grain.y*173.+sin(ring*69.)*4.)),15.)*pow(max(0.,fibers),6.);
        float nutTone=.97+contrast*(fibers*.059+seams*.062-pore*.17);
        float barkTone=.86+contrast*(fibers*.159-seams*.23-pore*.24)+.095*sin(ring*9.+grain.y*7.);
        diffuseColor.rgb*=${bark?"barkTone":"nutTone"};
      `);
    };
  }
  if(kind==="elder-root"){
    material.customProgramCacheKey=()=>"elder-root-grain";
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 grain=vBumpMapUv/vec2(1.55,1.65);
        float a=grain.x*6.283185,h=grain.y;
        float split=a*29.+sin(h*11.+a*3.)*.94+.57*sin(h*18.+a*9.);
        float groove=pow(.5+.5*cos(split),8.);
        float ridges=pow(.5+.5*cos(split*.45-.9),2.);
        float fissure=(.5+.5*cos(grain.x*457.+sin(h*56.+a*14.)*2.));
        float resolve=1.-smoothstep(.48,2.35,fwidth(split));
        diffuseColor.rgb*=.88+ridges*.23-groove*.29*resolve+fissure*.079*resolve;
      `);
    };
  }
  if(mantle){
    material.side=T.DoubleSide;
    wovenMantle(material);
  }
  if(wovenLeather||braidedHair)explorerFinish(material,braidedHair);
  if(kind==="cap-skin"){
    material.customProgramCacheKey=()=>"grooved-cap-skin";
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 hood=vBumpMapUv;
        float a=hood.x*6.283185,r=hood.y;
        float streak=sin(a*37.+sin(a*9.+r*7.1)*.94+r*21.7);
        float rings=sin(r*54.+sin(a*4.)*1.05+sin(a*9.)*.43);
        float velvet=sin(r*119.+a*7.)*cos(a*121.-r*37.);
        float visibleFiber=1.-smoothstep(.55,3.,fwidth(a)*121.);
        float broad=mix(.91,1.06,smoothstep(-.76,.92,streak));
        diffuseColor.rgb*=broad+rings*.041+velvet*.047*visibleFiber;
        float skin=1.-smoothstep(.92,1.04,r);
        float scars=pow(.5+.5*sin(a*83.-r*43.+sin(a*13.+r*17.)*2.),13.)
          *pow(.5+.5*cos(a*37.+r*118.),8.)*skin*visibleFiber;
        float seam=(1.-smoothstep(.007,.018,abs(r-1.051-.011*sin(a*9.))))*(.54+.46*sin(a*22.)*sin(a*22.));
        float rimBand=1.-smoothstep(.010,.022,abs(r-1.036-.005*sin(a*13.)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.59,.57),max(scars*.56,seam*.37));
        diffuseColor.rgb*=1.+rimBand*.30*(.63+.37*streak);
      `);
    };
  }
  if(kind==="gill-beard") {
    material.customProgramCacheKey=()=>"elder-beard-veins";
    material.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec2 plume;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nplume=vec2(uv.x/1.55,uv.y/1.65);");
      shader.fragmentShader="varying vec2 plume;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float spread=min(plume.x,1.-plume.x),root=plume.y;
        float fade=smoothstep(.08,.26,root)*(1.-smoothstep(.88,1.,root));
        float rib=(1.-smoothstep(.013,.067,abs(spread-.013*sin(root*8.7))))*fade;
        float striae=.5+.5*cos(spread*185.+root*31.+2.3*sin(root*13.3));
        float veins=pow(striae,6.)*smoothstep(.029,.13,spread)*(1.-smoothstep(.25,.45,spread))*fade;
        float grain=.5+.5*cos(spread*548.+root*26.+2.3*sin(root*11.3));
        float clearFiber=1.-smoothstep(.44,2.83,fwidth(spread)*548.);
        diffuseColor.rgb*=.85+rib*.163-veins*.16+grain*.067*clearFiber;
      `);
    };
  }
  dappledMaterial(material);
  dewPortraitMaterial(material,kind);
  if(otter||mantle||kind==="gill-beard"||kind==="cap-skin")wetWoodlandCoat(material);
  surfaces.set(key,material);return material;
}

function wovenMantle(material){
  const compile=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    compile(shader);
    shader.vertexShader="varying vec2 robeUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nrobeUV=uv/vec2(1.55,1.65);");
    shader.fragmentShader="varying vec2 robeUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float a=robeUV.x*6.283185,h=robeUV.y;
      float side=abs(atan(sin(a),cos(a)));
      vec2 motif=vec2((side-1.039)*.58,(h-.219)*1.10);
      float angle=atan(motif.y,motif.x)+.38;
      float field=length(motif),embroidery=0.;
      for(int turn=-1;turn<2;turn++){
        float sweep=angle+float(turn)*6.283185;
        float stem=clamp(sweep,.1,7.11);
        float radius=.017+stem*.019;
        float line=length(vec2(field-radius,(stem-sweep)*.11));
        float thread=mix(.011,.029,smoothstep(.36,6.7,stem));
        float selvedge=clamp(fwidth(line),.002,.012);
        embroidery=max(embroidery,1.-smoothstep(thread-selvedge,thread+selvedge,line));
      }
      float hanging=.040+.018*sin(side*5.+.30);
      float border=1.-smoothstep(.012,.027,abs(h-hanging));
      float piping=1.-smoothstep(.003,.010,abs(h-hanging-.028));
      vec2 sprig=vec2((side-1.49)*.42,(h-.296)*1.02);
      vec2 leaf=mat2(.75,-.66,.66,.75)*sprig;
      float petal=1.-smoothstep(.033,.046,length(leaf*vec2(.73,1.38)));
      float vein=1.-smoothstep(.001,.006,abs(leaf.y-.002*sin(leaf.x*39.)));
      float cuff=smoothstep(.035,.075,side)*(1.-smoothstep(.22,.285,side));
      float lapel=cuff*(1.-smoothstep(.39,.67,h));
      float needle=sin(a*127.+h*137.)*cos(h*211.-a*31.);
      float warp=1.-smoothstep(.38,2.9,fwidth(h)*211.);
      float fibres=.85+needle*.15*warp;
      float gold=max(max(border*.82,piping*.58),max(embroidery*.94,petal*(.79-.18*vein)));
      vec3 silk=mix(vec3(.298,.121,.276),vec3(.60,.31,.49),.40+.31*sin(a*4.+h*21.));
      vec3 yarn=mix(vec3(.53,.342,.215),vec3(.84,.63,.43),fibres);
      diffuseColor.rgb=mix(diffuseColor.rgb,silk,lapel*.77);
      diffuseColor.rgb=mix(diffuseColor.rgb,yarn,gold);
      if(!gl_FrontFacing)diffuseColor.rgb*=vec3(.49,.38,.54);
    `);
  };
}

const canvasWeave=`
  vec2 warp=vBumpMapUv*vec2(121.,108.);
  vec2 warpWidth=fwidth(warp);
  float threads=1.-smoothstep(.30,.84,max(warpWidth.x,warpWidth.y));
  float over=step(.5,fract((floor(warp.x)+floor(warp.y))*.5));
  vec2 tow=pow(.5+.5*cos(warp*6.283185),vec2(3.));
  float coarse=sin(warp.x*.53+sin(warp.y*.47))*cos(warp.y*.31-warp.x*.37);
  diffuseColor.rgb*=.98+threads*(mix(tow.x,tow.y,over)-.39)*.19+coarse*.038;
`;

function explorerFinish(material,hair){
  const finish=material.onBeforeCompile;
  material.customProgramCacheKey=()=>hair?"explorer-combed-hair":"explorer-travel-leather";
  material.onBeforeCompile=shader=>{
    finish(shader);
    shader.vertexShader="varying vec2 explorerGrain;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nexplorerGrain=uv;");
    shader.fragmentShader="varying vec2 explorerGrain;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 g=explorerGrain;
      ${hair?`
        float s=g.x*6.283185/1.55,h=g.y/1.65;
        float sweep=s+.28*sin(h*4.4+s*2.)+.083*sin(h*17.+s*3.);
        float striation=1.-smoothstep(.22,2.20,fwidth(sweep)*158.);
        float strands=pow(.5+.5*cos(sweep*158.0+.75*sin(h*22.+s*5.)),4.);
        float flecks=cos(sweep*61.+h*7.)*.048+cos(sweep*10.-h*13.)*.072;
        diffuseColor.rgb*=.98+striation*(strands-.37)*.36+flecks;
      `:`
        vec2 wrinkles=g*vec2(29.,23.);
        float bend=sin(wrinkles.x+sin(wrinkles.y*.81)*.94+sin(wrinkles.y*1.74)*.46);
        float creases=pow(.5+.5*cos(wrinkles.y*2.3+bend*2.8),11.);
        float pores=sin(g.x*434.+bend*2.)*cos(g.y*389.+bend*2.3);
        float grain=1.-smoothstep(.51,2.5,max(fwidth(g.x)*434.,fwidth(g.y)*389.));
        float polish=smoothstep(-.07,.89,sin(g.x*15.+g.y*8.)*cos(g.x*7.-g.y*19.));
        diffuseColor.rgb*=.95+polish*.22-creases*.12+pores*.07*grain;
      `}
    `);
  };
}

function otterFur(material,marked) {
  const compile=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    compile(shader);
    if(marked) shader.vertexShader="varying vec3 otterPeltPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\notterPeltPoint=position;");
    shader.fragmentShader=(marked?"varying vec3 otterPeltPoint;\n":"")+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 pelt=vBumpMapUv;
      vec2 fibers=vec2(pelt.x*132.+sin(pelt.y*17.+pelt.x*4.)*2.1,pelt.y*69.+pelt.x*32.);
      vec2 peltWidth=fwidth(fibers);
      float resolved=1.-smoothstep(.39,1.18,max(peltWidth.x,peltWidth.y));
      float wisps=sin(fibers.x*6.283185+sin(fibers.y*1.79)*1.14);
      float drifts=sin(fibers.y*.79+pelt.x*38.)*sin(fibers.x*.97-pelt.y*33.);
      float groom=pow(max(0.,wisps),4.)*(.58+.42*drifts);
      float locks=sin(pelt.x*71.+sin(pelt.y*19.+pelt.x*8.6)*1.58)*(1.-smoothstep(.38,1.7,peltWidth.x*.61));
      ${marked?`
      vec3 surface=otterPeltPoint;
      vec2 curl=(vec2(surface.z,surface.y)-vec2(.073,.375))*vec2(.96,1.06);
      float radius=length(curl),a=atan(curl.y,curl.x)+.67;
      float mark=0.;
      for(int turn=-1;turn<2;turn++){
        float sweep=a+6.283185*float(turn);
        float shape=clamp(sweep,-.42,6.94);
        float line=length(vec2(radius-(.032+shape*.022),(sweep-shape)*(.075+shape*.013)));
        float width=mix(.010,.037,smoothstep(-.37,6.7,shape));
        float nap=.0020*sin(curl.y*230.+sin(curl.x*231.)*.75);
        float scan=max(.002,fwidth(line));
        mark=max(mark,1.-smoothstep(width-scan,width+scan,line+nap));
      }
      float sweepEnd=curl.x+.066;
      float rooted=curl.y+.140+sweepEnd*.61+.91*sweepEnd*sweepEnd;
      float connected=1.-smoothstep(.027,.042,abs(rooted));
      connected*=smoothstep(-.39,-.26,curl.x)*(1.-smoothstep(.10,.151,curl.x));
      float flank=smoothstep(.120,.229,abs(surface.x));
      vec3 milk=mix(vec3(.54,.37,.26),vec3(.93,.79,.61),.85+drifts*.09);
      diffuseColor.rgb=mix(diffuseColor.rgb,milk,max(mark,connected*.82)*flank*.99);
      `:""}
      diffuseColor.rgb*=.95+drifts*.038+locks*.071+resolved*(groom*.23-.038);
    `);
  };
}


function coordinate(a,b,c,d,t) {
  return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
}

function loftShape(rows,around,deform,tint) {
  const profile=rows.map(([y,x,z,cx=0,cz=0])=>[y,x,z,cx,cz]);
  const steps=(rows.length-1)*3,stride=around+1;
  const positions=[],colors=[],uv=[],indices=[];
  const linear=new T.Color();
  for(let j=0;j<=steps;j++) {
    const k=Math.min(rows.length-2,Math.floor(j/3)),t=j/3-k;
    const a=profile[Math.max(0,k-1)],b=profile[k],c=profile[k+1],d=profile[Math.min(k+2,profile.length-1)];
    const [h,r,g,cx,cz]=b.map((value,i)=>coordinate(a[i],value,c[i],d[i],t));
    for(let i=0;i<=around;i++) {
      const angle=i/around*TAU, s=Math.sin(angle), co=Math.cos(angle);
      const rad=deform?.(angle,h)??1;
      const x=cx+Math.max(.001,r)*rad*s,z=cz-Math.max(.001,g)*rad*co;
      positions.push(x,h,z);
      uv.push(i/around*1.55,j/steps*1.65);
      if(tint) {
        tint(linear,angle,h,x,z);
        colors.push(linear.r,linear.g,linear.b);
      }
      if(i<around&&j<steps) {
        const n=j*stride+i;indices.push(n,n+stride,n+1,n+1,n+stride,n+stride+1);
      }
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  if(tint)geom.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geom.setIndex(indices);geom.computeVertexNormals();
  const norm=geom.attributes.normal,v=new T.Vector3(),w=new T.Vector3();
  for(let j=0;j<=steps;j++) {
    const first=j*stride,last=first+around;
    v.fromBufferAttribute(norm,first).add(w.fromBufferAttribute(norm,last)).normalize();
    norm.setXYZ(first,v.x,v.y,v.z);norm.setXYZ(last,v.x,v.y,v.z);
  }
  return geom;
}

function model(root,name,rows,pos,color,kind,{deform,tint,around=36}={}) {
  if(!models.has(name))models.set(name,loftShape(rows,around,deform,tint));
  const mesh=new T.Mesh(models.get(name),paint(kind,color,Boolean(tint)));
  mesh.position.set(...pos);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return mesh;
}

function groomedCoat(surface,around,seed,bands){
  const {position:skin,normal:normals,color:colors}=surface.geometry.attributes;
  const stride=around+1;
  const height=skin.count/stride-1,sample=seeded(seed);
  const position=[],color=[],index=[],coatNormals=[];
  const root=new T.Vector3(),normal=new T.Vector3(),groom=new T.Vector3(),side=new T.Vector3(),point=new T.Vector3();
  const coatNormal=new T.Vector3();
  const shade=new T.Color(),tipColor=new T.Color("#e6dbc3"),ink=new T.Color();
  for(const [left,right,low,high,amount,length,flow] of bands){
    for(let i=0;i<amount;i++){
      const angle=blend(left,right,sample());
      const row=Math.round(blend(low,high,sample())*height);
      const column=Math.round((angle+1)%1*around);
      const at=row*stride+column;
      root.fromBufferAttribute(skin,at);
      normal.fromBufferAttribute(normals,at).normalize();
      const sweep=flow*(.45+.55*Math.cos(angle*TAU));
      groom.set(sweep,-.9,.15).addScaledVector(normal,-groom.dot(normal)).normalize();
      side.crossVectors(groom,normal).normalize();
      root.addScaledVector(normal,-.009*sample());
      root.addScaledVector(side,(sample()-.5)*.03);
      shade.fromBufferAttribute(colors,at);
      const size=length*(.46+sample()*.64),width=size*(.12+sample()*.11);
      const curvature=.29+sample()*.35,offset=position.length/3;
      for(let j=0;j<=4;j++){
        const t=j/4,taper=width*(.02+Math.sin(PI*(.20+.80*t))*.98)*(1-t*.39);
        for(let k=-1;k<=1;k++){
          const crown=Math.sin(PI*t*.95)*curvature*(k===0?.41:.17);
          point.copy(root).addScaledVector(groom,size*t).addScaledVector(normal,size*(crown+t*.15))
            .addScaledVector(side,k*taper+sweep*size*t*t*.41);
          position.push(point.x,point.y,point.z);
          coatNormal.copy(normal).addScaledVector(groom,.20*(t-.23)).addScaledVector(side,k*.12).normalize();
          coatNormals.push(coatNormal.x,coatNormal.y,coatNormal.z);
          ink.copy(shade).multiplyScalar((k===0?1.012:.85)+t*.046).lerp(tipColor,t*.043);
          color.push(ink.r,ink.g,ink.b);
          if(j<4&&k<1){
            const v=offset+j*3+k+1;
            index.push(v,v+1,v+3,v+1,v+4,v+3);
          }
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setAttribute("normal",new T.Float32BufferAttribute(coatNormals,3));
  geometry.setIndex(index);
  const coat=new T.Mesh(geometry,paint("fur-lock","#ffffff",true));
  coat.userData.geometry=true;coat.receiveShadow=true;
  surface.add(coat);
}

function otterWhiskers(root,side){
  const position=[],colors=[],index=[];
  const segments=16,sides=6;
  const base=new T.Color("#8b6e59"),tip=new T.Color("#fff1d4"),tone=new T.Color();
  for(let i=0;i<4;i++){
    const y=-.014*i;
    const span=.224+Math.sin(i*.94)*.034;
    const curve=new T.CatmullRomCurve3([[side*(i%2)*.009,y,0],[side*.065,y+.008-i*.010,-.048],
      [side*.159,y+.032-i*.022,-.060],[side*span,y+.056-i*.039,-.024+i*.009]].map(p=>new T.Vector3(...p)));
    const frame=curve.computeFrenetFrames(segments,false);
    const from=position.length/3;
    for(let row=0;row<=segments;row++){
      const t=row/segments,center=curve.getPointAt(t),radius=(.0052-i*.00044)*(1-t*.94);
      tone.copy(base).lerp(tip,smooth(.03,.78,t));
      for(let j=0;j<sides;j++){
        const a=j/sides*TAU,point=center.clone().addScaledVector(frame.normals[row],Math.cos(a)*radius)
          .addScaledVector(frame.binormals[row],Math.sin(a)*radius);
        position.push(point.x,point.y,point.z);colors.push(tone.r,tone.g,tone.b);
        if(row===segments)continue;
        const u=from+row*sides+j,v=from+row*sides+(j+1)%sides;
        index.push(u,v,u+sides,v,v+sides,u+sides);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const strands=new T.Mesh(geometry,paint("fur-lock","#ffffff",true));
  strands.userData.geometry=true;
  root.add(strands);
}

function swell(root,pos,size,color,kind="clay") {
  return put(root,"sphere",...pos,...size,paint(kind,color));
}

function stitch(root,points,radius,color,kind="cloth") {
  const curve=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const mesh=new T.Mesh(new T.TubeGeometry(curve,Math.max(7,points.length*3),radius,6,false),paint(kind,color));
  mesh.userData.geometry=true;
  root.add(mesh);
  return mesh;
}

const stitchDash=new T.CapsuleGeometry(.0034,.012,3,6);
function sewnDashes(root,points,count,dye){
  const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const cloth=new T.InstancedMesh(stitchDash,paint("canvas",dye),count);
  const pin=new T.Object3D(),up=new T.Vector3(0,1,0),tangent=new T.Vector3();
  const interval=path.getLength()/count;
  for(let i=0;i<count;i++){
    const p=(i+.45)/count;
    path.getPointAt(p,pin.position);
    path.getTangentAt(p,tangent);
    pin.quaternion.setFromUnitVectors(up,tangent);
    pin.scale.set(1,interval*(.55+.08*Math.sin(i*2.13))/.0188,1);
    pin.updateMatrix();cloth.setMatrixAt(i,pin.matrix);
  }
  root.add(cloth);
}

function ribbon(root,points,width,color,kind="cloth") {
  const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const positions=[],uv=[],indices=[];
  for(let i=0;i<=12;i++) {
    const t=i/12,p=path.getPoint(t),d=path.getTangent(t);
    const bend=width*(.71+.29*Math.sin(t*PI*.83));
    const length=Math.hypot(d.x,d.y)||1;
    positions.push(p.x-d.y/length*bend,p.y+d.x/length*bend,p.z+.011,p.x+d.y/length*bend,p.y-d.x/length*bend,p.z-.010);
    uv.push(0,t,1,t);
    if(i<12) { const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2); }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute("position",new T.Float32BufferAttribute(positions,3));geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(indices);geom.computeVertexNormals();
  const painted=paint(kind,color),material=painted.clone();
  material.onBeforeCompile=painted.onBeforeCompile;
  material.customProgramCacheKey=painted.customProgramCacheKey;
  material.side=T.DoubleSide;
  const mesh=new T.Mesh(geom,material),node=joint(root);
  mesh.userData={geometry:true,material:true};
  mesh.castShadow=mesh.receiveShadow=true;
  node.add(mesh);
  return node;
}

function eye(root,x,y,z,scale,tint,{white=false,turn=0,round=false}={}) {
  const socket=joint(root,x,y,z);socket.rotation.y=turn;
  const gaze=joint(socket);
  const layer=(dx,dy,dz,w,h,depth,color,kind,on=socket)=>swell(on,[dx*scale,dy*scale,dz*scale],[w*scale,h*scale,depth*scale],color,kind);
  layer(0,0,0,.318,round?.389:.412,.109,round?"#293747":"#2b2526","clay");
  if(white)layer(0,-.003,-.041,.263,.337,.087,"#f6e6d7","eye");
  layer(white?.021:0,-.006,-.066,.212,.287,.111,tint,"eye",gaze);
  layer(.005,-.008,-.111,round?.158:.126,.216,.056,"#161b24","eye",gaze);
  layer(-.036,.071,-.137,round?.078:.092,.091,.025,"#fff3da","eye",gaze);
  layer(.049,-.065,-.137,.035,.043,.019,"#c3d7e6","eye",gaze);
  return {socket,gaze};
}

const cloth="#46705a", brightCloth="#688770", linen="#dbbf92", dark="#424440", leather="#87553d", hair="#3e302b", skin="#d5a27a";
const coatProfile=[[.912,.296,.265],[.953,.291,.266],[1,.281,.257],[1.23,.349,.240,0,-.016],
  [1.40,.318,.191,0,.003],[1.48,.231,.161],[1.50,.15,.143]];
const cuffProfile=[[-.31,.115,.112],[-.29,.146,.137],[-.22,.137,.133],[-.14,.154,.141],[-.03,.164,.143],[.027,.111,.11]];
const bootProfile=[[-.221,.008,.008,0,-.054],[-.209,.135,.215,0,-.075],[-.174,.151,.231,0,-.087],
  [-.130,.151,.235,0,-.052],[-.054,.129,.207,0,-.030],[.007,.115,.132,0,.017],[.092,.107,.106,0,.02],[.123,.092,.088,0,.02]];

const coatShade=new T.Color("#274941"),coatFabric=new T.Color("#527c63"),coatSun=new T.Color("#6e8c70");
const skinShade=new T.Color("#bc8059"),skinWarm=new T.Color("#dfa77c"),skinCheek=new T.Color("#d59972");
const hairShade=new T.Color("#392820"),hairHighlight=new T.Color("#694b39");
const linenShade=new T.Color("#ac8f65"),linenSun=new T.Color("#e8cda2");

function coatDye(out,angle,y) {
  const folds=(.5+.5*Math.sin(angle*7+y*3+.51*Math.sin(y*13.4)))**1.3;
  const wear=smooth(1.06,1.49,y)*(.22+.17*Math.cos(angle-1.3))+smooth(.77,.65,y)*.16;
  out.copy(coatShade).lerp(coatFabric,.31+folds*.60).lerp(coatSun,wear);
}

function faceDye(out,angle,y) {
  const lit=.5+.5*Math.cos(angle);
  const cheeks=Math.pow(Math.abs(Math.sin(angle*1.7)),6)*(1-smooth(.022,.148,Math.abs(y+.087)));
  const glow=.07*smooth(-.16,-.081,y)*(1-smooth(-.055,.022,y))*(1-lit*.30);
  const beard=.086*(1-smooth(-.197,-.093,y))*(.52+.48*lit);
  out.copy(skinShade).lerp(skinWarm,.32+lit*.56+smooth(-.20,.13,y)*.14).lerp(skinCheek,cheeks*.63+glow);
  out.multiplyScalar(1-beard);
}

function faceContour(angle,y){
  const side=Math.abs(Math.sin(angle)),front=smooth(.36,.88,Math.cos(angle));
  const at=(height,depth)=>1-smooth(0,depth,Math.abs(y-height));
  const eyeSocket=at(-.023,.065)*(1-smooth(.13,.44,Math.abs(side-.49)));
  const cheek=at(-.087,.076)*(1-smooth(.05,.38,Math.abs(side-.59)));
  return 1+front*(cheek*.045-eyeSocket*.046)+.014*Math.cos(4*angle)*smooth(-.19,-.08,y);
}

function hairDye(out,angle,y) {
  const locks=(.5+.5*Math.sin(angle*11-y*33+Math.cos(angle*4)*1.46))**2;
  out.copy(hairShade).lerp(hairHighlight,.17+locks*.35+smooth(.125,.26,y)*.11);
}

function headclothDye(out,angle,y) {
  const pleats=.5+.5*Math.cos(y*169+Math.sin(angle*4)*.97);
  const wear=.5+.5*Math.cos(angle*7-y*121);
  out.copy(linenShade).lerp(linenSun,.39+pleats*.44+wear*.15);
}

const coatPanels=[
  [-1.67,.044,.334,-1],[-.035,1.68,.351,1],
  [1.60,3.14,.349,1],[3.14,4.71,.369,-1]
];

function coatSkirt(body){
  const woven=paint("canvas","#ffffff",true),material=woven.clone();
  material.onBeforeCompile=woven.onBeforeCompile;
  material.customProgramCacheKey=woven.customProgramCacheKey;
  material.side=T.DoubleSide;
  const panels=coatPanels.map(([start,end,length,side],panel)=>{
    const ribs=22,rows=18,stride=ribs+1,position=[],uv=[],colors=[],indices=[],joints=[],weights=[];
    const dye=new T.Color(),border=new T.Color("#96a384");
    for(let i=0;i<=rows;i++)for(let j=0;j<=ribs;j++){
      const v=i/rows,u=j/ribs,spread=smooth(.12,1,v);
      const a=blend(start,end,u)+(.5-u)*2*spread*(.089+.019*side);
      const y=.972-length*v+.035*(Math.abs(2*u-1)**2)*spread;
      const fabric=1+spread*(.083*Math.sin(a*7-v*2.4)+.038*Math.sin(a*12+v*3.7));
      const width=(.282+.098*v)*fabric,front=(.263+.074*v)*fabric;
      position.push(Math.sin(a)*width,y-.972,.019-Math.cos(a)*front);
      uv.push(u*.80,v*.63);
      coatDye(dye,a,y);
      const edge=Math.min(u,1-u),hem=smooth(.80,1,v);
      dye.multiplyScalar(1-.12*hem-.09*(1-smooth(.018,.081,edge)));
      if(i===rows-1||j===1||j===ribs-1)dye.lerp(border,.23);
      colors.push(dye.r,dye.g,dye.b);
      joints.push(0,1,0,0);
      const flex=smooth(.20,.98,v)*.93;
      weights.push(1-flex,flex,0,0);
      if(i<rows&&j<ribs){
        const k=i*stride+j;
        indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute("skinIndex",new T.Uint16BufferAttribute(joints,4));
    geometry.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new T.SkinnedMesh(geometry,material),waist=new T.Bone(),hem=new T.Bone();
    body.add(mesh);mesh.position.y=.972;mesh.add(waist);waist.add(hem);
    hem.position.y=-.146;
    mesh.bind(new T.Skeleton([waist,hem]));
    mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
    mesh.name="Hinged coat panel";
    return {hem,side,rear:panel>1};
  });
  return ({wave,turn,cover,send,kneel,recover,time,still})=>{
    for(const {hem,side,rear} of panels){
      const fall=still?0:Math.sin(time*4.9+side*.93+(rear?1.4:0))*.018;
      hem.rotation.set(side*wave*(rear?.31:.27)+(rear?-.13:.15)*kneel
        +(rear?-.22:.10)*cover+(rear?-.21:.16)*send+recover*.10+fall,
        turn*.33+(rear?.15:-.11)*send,side*(.08*kneel+.19*cover+.09*send)+turn*.34+fall);
    }
  };
}

function shoulderStrap(body,points) {
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const section=[[0,1],[.74,1],[1,.49],[1,-.28],[.74,-.47],[-.74,-.47],[-1,-.26],[-1,.49],[-.74,1]];
  const spans=32,position=[],uv=[],indices=[],threads=[[],[]];
  const x=new T.Vector3(),up=new T.Vector3(),tangent=new T.Vector3(),pathPoint=new T.Vector3(),p=new T.Vector3();
  for(let i=0;i<=spans;i++){
    const t=i/spans;
    path.getPointAt(t,pathPoint);path.getTangentAt(t,tangent);
    up.set(pathPoint.x*.39,smooth(1.35,1.447,pathPoint.y)*.95,pathPoint.z).normalize();
    x.crossVectors(tangent,up).normalize();
    up.crossVectors(x,tangent).normalize();
    const width=.036+.006*Math.sin(t*PI);
    for(let j=0;j<section.length;j++){
      const [side,rise]=section[j];
      p.copy(pathPoint).addScaledVector(x,side*width).addScaledVector(up,rise*.013);
      position.push(p.x,p.y,p.z);uv.push(j/section.length,t*1.9);
      if(i<spans){
        const k=i*section.length+j,next=i*section.length+(j+1)%section.length;
        indices.push(k,next,k+section.length,next,next+section.length,k+section.length);
      }
    }
    for(const [edge,marks] of threads.entries()){
      p.copy(pathPoint).addScaledVector(x,(edge===0?-1:1)*width*.68).addScaledVector(up,.014);
      marks.push(p.toArray());
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const band=new T.Mesh(geo,paint("travel-leather","#79533a"));
  band.castShadow=band.receiveShadow=true;
  body.add(band);
  for(const thread of threads)sewnDashes(body,thread,47,"#c4a07a");
}

function explorerHand(elbow,side) {
  const hand=joint(elbow,side*.024,-.179,-.008);
  model(hand,"explorer-palm",[[-.097,.031,.022],[-.081,.055,.037],[-.038,.069,.046],[.004,.064,.043],[.033,.040,.036]],
    [0,0,0],skin,"explorer-skin",{around:30});
  const fingers=[];
  for(let i=0;i<4;i++) {
    const length=[.080,.089,.082,.064][i],width=[.018,.020,.018,.015][i];
    const hinge=joint(hand,side*(-.044+i*.028),-.068+i*.001,-.006+i*.002);
    const fingertip=joint(hinge,0,-length*.58,0);
    swell(hinge,[0,-length*.32,0],[width,length*.48,width*.93],"#d5a37d");
    swell(fingertip,[0,-length*.20,0],[width*.83,length*.34,width*.84],"#d9aa85");
    swell(fingertip,[0,-length*.33,.011],[width*.61,.013,.006],"#dec1a7");
    fingers.push({hinge,fingertip});
  }
  const thumb=joint(hand,side*-.052,-.021,-.013);
  const thumbTip=joint(thumb,0,-.047,-.002);
  swell(thumb,[0,-.019,0],[.026,.037,.027],"#d2a27c");
  swell(thumbTip,[0,-.014,.001],[.021,.027,.021],"#d7a785");
  swell(thumbTip,[0,-.024,.014],[.014,.015,.006],"#dec3a6");
  return {hand,fingers,thumb,thumbTip};
}

export function tailoredExplorer() {
  const root=new T.Group(),body=joint(root),legs=[],arms=[];
  const contactShadow=contact(root,1.27,.87,.46);
  model(body,"tailored-coat",coatProfile,[0,0,0],"#ffffff","canvas",{
    around:56,tint:coatDye,deform:(a,y)=>1+.040*Math.sin(a*7+y*3)+.034*Math.cos(a*4-y*13)
  });
  const swayingCoat=coatSkirt(body);
  model(body,"shirt-collar",[[0,.132,.120],[.012,.181,.157],[.076,.174,.144],[.10,.129,.109]],
    [0,1.412,-.007],brightCloth,"cloth");
  model(body,"neck",[[0,.092,.078],[.032,.113,.098],[.17,.095,.092]], [0,1.43,0],skin,"clay");
  ribbon(body,[[-.233,1.421,-.116],[-.132,1.356,-.206],[.045,1.211,-.272],[.231,1.020,-.192]],.025,linen);
  ribbon(body,[[.233,1.416,-.118],[.154,1.371,-.185],[.036,1.288,-.240]],.022,linen);
  ribbon(body,[[-.189,1.415,-.135],[-.106,1.351,-.222],[.053,1.224,-.277],[.179,1.089,-.241]],
    .026,"#487462");
  stitch(body,[[-.168,1.401,-.157],[-.081,1.335,-.243],[.058,1.216,-.280],[.201,1.064,-.219]],.0055,"#9eaa88");
  const clasp=joint(body,.111,1.165,-.256);
  clasp.rotation.z=-.53;
  swell(clasp,[0,0,0],[.079,.039,.027],"#815d45","leather");
  swell(clasp,[.027,.001,-.008],[.028,.035,.018],"#d5aa71","brass");
  const waistband=[[0,.291,.258],[.018,.309,.270],[.083,.306,.269],[.114,.289,.253]];
  model(body,"woven-sash",waistband,[0,.93,.009],"#cdaf81","canvas",{deform:(a,y)=>1+.034*Math.sin(a*4+y*67)});
  model(body,"sash-woven-fold",[[.94,.300,.266,0,.008],[.956,.313,.280,0,.009],[.974,.301,.271,0,.01]],
    [0,0,0],"#b8976d","canvas",{around:46,deform:(a,y)=>1+.029*Math.sin(a*5+y*48)});
  const bow=joint(body,.044,.978,.288);
  model(bow,"explorer-sash-knot",[[-.053,.021,.018],[-.029,.078,.048],[.003,.091,.061],[.022,.072,.047],
    [.046,.055,.024],[.057,.019,.018]],[0,0,.016],"#dcc49b","cloth",{around:29,deform:(a,y)=>1+.15*Math.sin(a*3+y*43)});
  const sashEnds=[
    clothTies(bow,[[.03,-.008,.020],[.116,-.097,.074],[.143,-.245,.089],[.175,-.332,.062]],.048,paint("canvas","#e0c39c"),.28),
    clothTies(bow,[[-.025,-.002,.023],[-.079,-.103,.061],[-.107,-.223,.087],[-.121,-.284,.093]],.041,paint("canvas","#c6ab83"),1.56)
  ];
  shoulderStrap(body,[[.078,1.283,-.251],[.181,1.385,-.176],[.222,1.452,-.092],[.217,1.456,.087],
    [.109,1.333,.228],[-.054,1.182,.291],[-.234,1.062,.262],[-.354,.944,.246]]);
  shoulderStrap(body,[[.078,1.283,-.251],[-.110,1.105,-.278],[-.245,.983,-.192],[-.345,.940,-.015],[-.371,.934,.204]]);
  const anchor=joint(body,-.358,.928,.254);
  stitch(anchor,[[.027,.037,.032],[.056,.003,.037],[.025,-.040,.045],[-.029,-.033,.034],[-.037,.006,.023],[.027,.037,.032]],
    .009,"#be995e","brass");
  const hanging=joint(anchor,0,-.040,.030);hanging.rotation.y=-.38;
  const pouch=joint(hanging,-.042,-.129,.035);
  pouch.scale.set(1.11,1.10,1.08);
  model(pouch,"leather-satchel",[[-.229,.031,.026],[-.216,.140,.104],[-.174,.206,.144],
    [-.094,.221,.162],[-.009,.219,.158],[.079,.197,.140],[.119,.162,.109],[.135,.131,.089]],
    [0,0,0],leather,"travel-leather",{around:52,deform:(a,y)=>1+.023*Math.cos(a*5+y*11.1)+.015*Math.sin(a*9-y*50)});
  model(pouch,"rolled-satchel-welt",[[-.201,.161,.098,0,.006],[-.181,.203,.137,0,.007],[-.157,.220,.152,0,.006],
    [-.144,.211,.149,0,.004]],[0,0,0],"#644537","travel-leather",
    {around:40,deform:(a,y)=>1+.018*Math.sin(a*7+y*23)});
  const hinge=joint(pouch,0,.117,.069),flap=joint(hinge,0,-.117,-.069);
  model(flap,"overlapping-satchel-flap",[[-.077,.012,.018,0,.170],[-.066,.082,.035,0,.165],
    [-.033,.157,.064,0,.132],[.018,.202,.082,0,.111],[.067,.196,.079,0,.093],[.108,.170,.056,0,.077],
    [.131,.134,.033,0,.053]],[0,0,0],"#9c704d","travel-leather",
    {around:50,deform:(a,y)=>1+.047*Math.cos(a*5+y*18)+.018*Math.sin(a*9-y*27)});
  const flapSeam=[[-.182,.063,.125],[-.165,.014,.161],[-.104,-.030,.183],[0,-.063,.194],
    [.106,-.031,.184],[.166,.009,.162],[.179,.061,.131]];
  stitch(flap,flapSeam,.0064,"#654738","travel-leather");
  sewnDashes(flap,flapSeam.map(([x,y,z])=>[x*.96,y+.009,z+.008]),24,"#d5b084");
  for(const side of [-1,1]){
    const ear=joint(flap,side*.146,.091,.095);
    ear.rotation.z=-side*.32;
    ribbon(ear,[[0,.040,.007],[0,.014,.035],[0,-.038,.036]],.024,"#885838","leather");
    swell(ear,[0,-.023,.046],[.025,.025,.012],"#c8a170","brass");
  }
  const buckle=joint(flap,.026,-.026,.194);
  ribbon(buckle,[[-.004,.078,.004],[-.005,.012,.018],[.001,-.054,.017]],.031,"#7f5238","leather");
  stitch(buckle,[[-.026,.019,.021],[.021,.022,.021],[.029,-.018,.022],[.021,-.040,.023],[-.029,-.042,.021],[-.026,.019,.021]],
    .0061,"#d7ac70","brass");
  swell(buckle,[0,-.029,.026],[.017,.025,.010],"#ecc785","brass");
  const saddle=[[-.166,-.125,.107],[-.120,-.167,.119],[0,-.193,.126],[.114,-.169,.120],[.168,-.121,.109]];
  stitch(pouch,saddle,.007,"#6d4935","travel-leather");
  sewnDashes(pouch,saddle.map(([x,y,z])=>[x*.95,y+.008,z+.007]),20,"#c9976d");
  const roll=joint(pouch,-.041,.102,.081);
  roll.rotation.set(.15,-.16,1.31);
  model(roll,"rolled-study-notes",[[-.163,.046,.045],[-.152,.051,.049],[.127,.051,.050],[.157,.045,.044]],
    [0,0,0],"#d8be92","canvas",{around:32,deform:(a,y)=>1+.05*Math.cos(a*4+y*7)});
  for(const side of [-1,1]){
    swell(roll,[0,side*.151,0],[.045,.013,.043],"#c1a478","canvas");
    const turn=Array.from({length:28},(_,i)=>{
      const t=i/27,theta=t*TAU*2.2,length=.008+t*.035;
      return [Math.cos(theta)*length,side*(.163-t*.004),Math.sin(theta)*length];
    });
    stitch(roll,turn,.0024,"#977858","canvas");
  }
  ribbon(roll,[[.040,.047,.028],[.051,.006,.019],[.032,-.028,.043]],.019,"#80634a","travel-leather");
  const folio=joint(pouch,-.174,-.009,.094);
  folio.rotation.set(.07,-.54,.17);
  put(folio,"box",0,.018,.035,.143,.213,.046,paint("travel-leather","#493a36"));
  put(folio,"box",.006,.021,.060,.126,.192,.025,paint("canvas","#e2caa0"));
  put(folio,"box",.003,.020,.077,.139,.202,.020,paint("travel-leather","#446262"));
  stitch(folio,[[-.052,-.062,.093],[-.055,.016,.093],[-.054,.100,.093]],.006,"#a88258","brass");
  const folds=[-.057,-.036,-.015,.008,.030];
  for(const y of folds)stitch(folio,[[.060,y,.049],[.068,y+.004,.054],[.066,y+.004,.067]],.0016,"#9e845f","canvas");
  const crest=joint(folio,.004,.047,.092);
  const seal=swell(crest,[0,0,0],[.061,.066,.014],"#765442","travel-leather");
  seal.rotation.z=.11;
  stitch(crest,[[-.022,-.002,.006],[-.008,.016,.012],[.016,.014,.013],[.027,.026,.011]],.0032,"#ceb47e","brass");
  stitch(crest,[[-.022,-.002,.006],[-.002,-.012,.011],[.015,-.007,.013],[.027,.026,.011]],.0032,"#ceb47e","brass");
  for(const side of [-1,1]) {
    stitch(body,[[side*.261,1.372,.110],[side*.237,1.259,.189],[side*.209,1.113,.195],[side*.188,1.059,.199]],
      .008,"#314b42");
  }

  const head=joint(body,0,1.669,-.021),brows=[];
  const skinMesh=model(head,"trainee-face",[[-.214,.053,.058,0,-.046],[-.185,.137,.137,0,-.035],[-.130,.173,.170,0,-.030],
    [-.085,.201,.187,0,-.028],[-.017,.207,.198,0,-.003],[.047,.209,.196],[.119,.185,.176],
    [.168,.111,.106],[.182,.025,.023]],
    [0,0,0],"#ffffff","explorer-skin",{around:64,tint:faceDye,deform:faceContour});
  const eyes=sculptExplorerEyes(skinMesh);
  model(head,"swept-hair",[[-.124,.165,.076,0,.115],[-.083,.213,.109,0,.112],[.038,.232,.154,0,.073],[.133,.214,.188,0,.026],[.205,.161,.147,0,.036],[.246,.086,.096,.010,.053],[.255,.008,.010,.012,.064]],
    [0,0,0],"#ffffff","combed-hair",{around:56,tint:hairDye,deform:(a,y)=>1+.028*Math.sin(a*13+y*21)+.044*Math.cos(a*5-y*13)});
  sweptExplorerLocks(head,paint("combed-hair","#ffffff",true));
  const knot=joint(head,-.026,.224,.103);
  knot.rotation.set(.16,-.27,.34);
  model(knot,"trainee-topknot",[[-.053,.025,.025],[-.035,.082,.075],[.002,.113,.111,.012],
    [.045,.128,.113,.012,.014],[.091,.100,.091,.009,.031],[.114,.062,.071,-.019,.037],[.124,.008,.011,-.032,.038]],
    [0,0,0],"#ffffff","combed-hair",{around:46,tint:hairDye,deform:(a,y)=>1+.064*Math.cos(a*9+y*24)+.026*Math.cos(a*4-y*37)});
  model(knot,"topknot-wrap",[[-.042,.065,.060],[-.017,.086,.082],[-.004,.095,.087],[.009,.100,.092]],
    [0,-.004,.008],"#9a7548","canvas",{around:32,deform:(a,y)=>1+.034*Math.sin(a*4+y*93)});
  model(head,"tied-headcloth",[[-.007,.217,.219],[.005,.230,.229],[.020,.234,.236],[.027,.230,.233],[.045,.237,.235],
    [.061,.232,.229],[.076,.216,.212]],
    [0,.056,.013],"#ffffff","canvas",{around:52,tint:headclothDye,deform:(a,y)=>1+.025*Math.sin(a*4+y*109)+.011*Math.sin(a*7-y*66)});
  const foreheadSeam=[];
  for(let i=0;i<=29;i++){
    const a=i/29*TAU,fold=1+.023*Math.sin(a*4+1.254)+.011*Math.sin(a*7-.759);
    foreheadSeam.push([Math.sin(a)*.232*fold,.067+.003*Math.sin(a*3),.013-Math.cos(a)*.233*fold]);
  }
  sewnDashes(head,foreheadSeam,54,"#b39a76");
  const tails=joint(head,.019,.098,.251);
  model(tails,"explorer-headcloth-knot",[[-.056,.021,.022],[-.032,.056,.043],[.004,.074,.051],[.035,.057,.036],[.053,.017,.015]],
    [0,0,0],"#ead7af","cloth",{around:26,deform:(a,y)=>1+.12*Math.cos(a*4+y*63)});
  const ties=[
    clothTies(tails,[[.009,-.014,.006],[.068,-.078,.094],[.125,-.178,.142],[.155,-.334,.096]],.049,paint("canvas","#e5cc9e"),.67),
    clothTies(tails,[[-.009,-.011,.022],[-.081,-.067,.077],[-.134,-.145,.108],[-.181,-.254,.052]],.040,paint("canvas","#c9ac88"),2.07)
  ];
  for(const s of [-1,1]){
    const ear=joint(head,s*.199,-.052,.018);
    ear.rotation.y=-s*.32;
    model(ear,"explorer-shaped-ear",[[-.064,.012,.017],[-.053,.026,.034],[-.028,.041,.045],[-.004,.046,.049],
      [.026,.041,.044],[.048,.029,.030],[.058,.007,.012]],[s*.024,0,0],"#d9a688","explorer-skin",
    {around:35,deform:(a,y)=>1+.062*Math.cos(a*2.2+y*21.)});
    swell(ear,[s*.037,-.003,-.039],[.044,.073,.020],"#a96854","explorer-skin");
    stitch(ear,[[s*.009,.028,-.034],[s*.028,.047,-.037],[s*.058,.032,-.040],[s*.062,-.003,-.049],
      [s*.050,-.035,-.036],[s*.027,-.049,-.023]],.0082,"#e1ac91","explorer-skin");
    stitch(ear,[[s*.033,-.024,-.043],[s*.043,-.010,-.046],[s*.039,.002,-.043],[s*.031,.022,-.040]],.0051,"#db9d7e","explorer-skin");
    swell(ear,[s*.020,-.012,-.044],[.020,.027,.016],"#d6a180","explorer-skin");
    const lock=joint(head,s*.192,-.017,.073);
    lock.rotation.set(.09,s*.25,s*.11);
    model(lock,"explorer-sideburn",[[-.087,.012,.013],[-.065,.025,.027],[-.019,.042,.039],[.064,.047,.041]],
      [0,0,0],hair,"combed-hair",{around:24,deform:(a,y)=>1+.047*Math.sin(a*8+y*42)});
    const brow=joint(head,s*.094,.039,-.186);
    stitch(brow,[[-s*.042,-.007,-.006],[-s*.010,.008,-.014],[s*.020,.008,-.009],[s*.050,-.008,.016]],
      .010,"#5b3e32","combed-hair");
    stitch(brow,[[-s*.027,.002,-.014],[s*.008,.010,-.020],[s*.031,.003,-.006]],.0039,"#74513d","combed-hair");
    brows.push(brow);
  }
  model(head,"explorer-shaped-nose",[[-.100,.029,.024,0,-.017],[-.087,.042,.032,0,-.021],
    [-.072,.037,.039,0,-.014],[-.035,.024,.030],[.004,.015,.014,0,.006]],
    [0,0,-.203],"#dba881","explorer-skin",{around:30});
  for(const s of [-1,1])swell(head,[s*.025,-.091,-.237],[.020,.012,.012],"#a87059");
  const mouth=sculptExplorerMouth(head,paint("explorer-skin","#ffffff",true));

  for(const side of [-1,1]) {
    const upper=joint(root),lower=joint(root),ankle=joint(root);
    legs.push({upper,lower,ankle});
    model(upper,"pleated-thigh",[[-.343,.084,.075],[-.299,.105,.091],[-.216,.142,.118],[-.137,.163,.144],[-.037,.159,.141],[.057,.137,.138]],
      [0,0,0],dark,"cloth",{deform:(a,y)=>1+.059*Math.sin(a*5+y*14)+.038*Math.sin(a*9-y*17)});
    model(lower,"pleated-trouser-calf",[[-.269,.084,.077],[-.221,.103,.101],[-.131,.115,.101],[-.064,.118,.104],[.013,.110,.096],[.057,.085,.087]],
      [0,0,0],"#454743","cloth",{deform:(a,y)=>1+.043*Math.sin(a*7+y*25)+.031*Math.cos(a*5-y*14)});
    model(ankle,"work-boot",bootProfile,[0,0,0],"#684c3b","travel-leather",{around:36});
    model(ankle,"boot-sole",bootProfile.slice(0,4).map(([y,x,z,cx,cz])=>[y-.015,x*1.013,z*1.035,cx,cz]),[0,-.006,0],"#392e2a","travel-leather",
      {around:32});
    model(ankle,"boot-toe-reinforcement",[[-.177,.106,.153,0,-.167],[-.132,.120,.161,0,-.160],
      [-.100,.112,.133,0,-.158],[-.081,.072,.099,0,-.149]],
      [0,0,0],"#7e573e","travel-leather",{around:34});
    stitch(ankle,[[-.109,-.160,-.212],[-.068,-.170,-.278],[0,-.172,-.306],[.065,-.170,-.276],[.112,-.155,-.203]],
      .0055,"#ae845f","leather");
    for(const t of [-.015,.044,.095]) {
      put(ankle,"ring",0,t,.024,.236,.245,.94,paint("cloth",t>.07?"#ba9b75":"#d3b489"),{pitch:PI/2});
    }
    const binding=joint(ankle,side*.047,.058,-.064);
    ribbon(binding,[[side*.047,.036,0],[side*.012,.013,-.024],[side*-.041,-.026,-.002]],.012,"#bb9a76");
    swell(binding,[0,.012,-.017],[.041,.034,.026],"#dcc09a","cloth");
    const arm=joint(body,side*.295,1.335,-.024);
    const elbow=joint(arm,side*.026,-.270,-.006);
    arms.push({arm,elbow,...explorerHand(elbow,side)});
    model(arm,"gathered-sleeve",cuffProfile,[side*.013,0,.009],cloth,"canvas",
      {deform:(a,y)=>1+.047*Math.cos(a*7+y*26)+.03*Math.sin(a*3-y*57),around:36});
    model(arm,"sleeve-band",[[-.073,.116,.109],[-.052,.134,.122],[-.035,.147,.137],[-.019,.145,.135],
      [.002,.136,.125],[.015,.141,.132],[.034,.128,.118]],[side*.018,-.244,.007],linen,"canvas",
      {deform:(a,y)=>1+.025*Math.sin(a*4+y*59)+.012*Math.cos(a*7-y*113)});
    const cuff=[];
    for(let i=0;i<=22;i++){
      const a=i/22*TAU,wave=1+.023*Math.sin(a*4-1.34);
      cuff.push([side*.018+Math.sin(a)*.144*wave,-.273+.003*Math.cos(a*3),.007-Math.cos(a)*.132*wave]);
    }
    sewnDashes(arm,cuff,29,"#a58b67");
    model(elbow,"forearm",[[-.183,.069,.065],[-.157,.092,.086],[-.077,.104,.095],[.024,.102,.095]],
      [side*.014,-.012,0],skin,"explorer-skin",{around:32});
  }

  const legsInContact=groundedLegs(legs);
  const directArms=directExplorerArms(arms);
  const offering=joint(arms[1].hand,0,-.066,-.028);
  let stride=0,phase=0,regard=0,kneel=0,lookYaw=0,lookPitch=0,pouchSway=0,priorTurn;
  let cue=0,send=0,cover=0,returning=0,impact=0,commit=0,wristLead=0,satchelTravel=0;
  let expression=null,pointAccuracy=0;
  const aimLocal=new T.Vector3(),towards=new T.Vector3(),knuckle=new T.Vector3(),indexTip=new T.Vector3();
  const bagFollow=springMotion(8.4),bagRock=springMotion(10.2),lidFollow=springMotion(12.6);
  const soles=soleAnchors(legs.map(({ankle})=>ankle),-.230,-.078,.190,.285);
  return {root,contactShadow,soles,handAnchor(out){return offering.getWorldPosition(out);},
    faceAnchor(out){return head.getWorldPosition(out);},
    bodyAnchor(out){return body.localToWorld(out.set(0,1.13,0));},
    get gesture(){return {cue,send,cover,commit,wristLead,satchelTravel,linenTravel:ties[0].tipTravel,lookYaw,lookPitch,
      face:expression,pointAccuracy};},
    update({x,y,z,turn,motion=0,run=false,time,dt,still=false,
    command=0,brace=0,ready=false,terrain,onPlant,attention=0,comfort=0,offer=0,target,aimTarget,gesture,exchange=0}) {
    cue=gesture?.cue??0;send=gesture?.send??0;cover=gesture?.cover??0;returning=gesture?.returning??0;impact=gesture?.impact??0;
    commit=gesture?.commit??0;wristLead=gesture?.point??0;
    stride=blend(stride,motion,Math.min(1,dt*13));
    const settle=still?1:1-Math.exp(-dt*9.5);
    regard=blend(regard,attention,settle);
    kneel=blend(kneel,comfort,settle);
    const turnStep=priorTurn===undefined||still?0:Math.sin(turn-priorTurn);
    pouchSway=blend(pouchSway,clamp(turnStep*8,-.45,.45),settle);
    priorTurn=turn;
    let yaw=0,pitch=0;
    if(target) {
      const dx=target[0]-x,dz=target[2]-z;
      const direction=Math.atan2(-dx,-dz)-turn;
      yaw=clamp(Math.atan2(Math.sin(direction),Math.cos(direction)),-.68,.68);
      pitch=clamp(Math.atan2(target[1]-(y+1.63-kneel*.31),Math.hypot(dx,dz)),-.40,.24);
    }
    lookYaw=blend(lookYaw,yaw,settle);
    lookPitch=blend(lookPitch,pitch,settle);
    const stay=still?0:Math.sin(time*2.08)*.011;
    root.position.set(x,y,z);root.rotation.y=turn;
    const shift=still?0:Math.sin(phase)*stride;
    body.position.set(shift*.027-kneel*.046-cover*.061+send*.039-impact*.048+commit*.035,
      Math.abs(shift)*.037+stay-brace*.028-(ready?.032:0)-(run?stride*.059:0)-kneel*.245-cover*.130-cue*.040-impact*.047-commit*.036,
      command*.069-kneel*.032+cover*.062-send*.086+impact*.098-commit*.069);
    body.rotation.set(-stride*(run?.138:.070)-(ready?.095:0)+brace*.11-command*.07-kneel*.41-send*.069+impact*.15,
      command*-.20+shift*.054+cue*.103-send*.23-cover*.126-commit*.13,command*.073-shift*.036-kneel*.059+send*.087-cover*.14-impact*.079);
    phase=legsInContact.drive({x,y,z,turn,run,motion:stride,still,ready,command,brace,kneel,dt,body,terrain,onPlant});
    const wave=still?0:Math.sin(phase)*stride;
    head.rotation.set(lookPitch*.67-command*.08+brace*.09+kneel*.081+cover*.18+impact*.11-cue*.085,
      lookYaw*.71-.054-command*.08+send*.15-impact*.069-exchange*.22,.021-kneel*.11+cover*.15-exchange*.105);
    const blink=still?0:(1-smooth(.014,.10,Math.abs((time+.26)%4.28-2.07)));
    expression=explorerFacePose({blink,yaw:lookYaw,pitch:lookPitch,regard,kneel,exchange,
      command,brace,cover,cue,send,call:gesture?.call??0});
    for(const [i,eyeLine] of eyes.entries()) {
      const side=i?1:-1;
      eyeLine.set(expression.aperture,expression.eyeX-side*.038,expression.eyeY,
        side*(send*.23+expression.tense*.70-exchange*.37));
      brows[i].position.y=.039+expression.brow*(i?.84:1);
      brows[i].rotation.z=side*expression.browTurn;
    }
    mouth.shape(expression.mouth,expression.smile,expression.tense);
    const activeAim=aimTarget&&!still?body.worldToLocal(aimLocal.fromArray(aimTarget)):null;
    bow.rotation.x=-wave*.28+kneel*.12;
    bow.rotation.z=pouchSway*.22;
    satchelTravel=bagFollow(wave*.21-kneel*.20+cue*.13-send*.48+returning*.39+impact*.37,dt,still);
    hanging.rotation.x=satchelTravel;
    hanging.rotation.z=-.14+bagRock(pouchSway*.85+cover*.37-send*.12+impact*.098,dt,still);
    hinge.rotation.x=clamp(lidFollow(Math.max(0,-satchelTravel)*.22+impact*.12,dt,still),0,.091);
    swayingCoat({wave,turn:pouchSway,cover,send,kneel,recover:returning,time,still});
    for(let i=0;i<legs.length;i++) {
      const sign=i?1:-1;
      const {arm,elbow,hand,fingers,thumb,thumbTip}=arms[i];
      arm.rotation.x=-wave*sign*.69+(i?command*1.37:command*.26)+brace*(i?.28:.58)
        +(i?regard*.60:regard*.15)+kneel*(i?1.02:.52)+offer*(i?.72:.12);
      arm.rotation.y=sign*(command*(i?.31:.15)-kneel*.21-regard*.17);
      arm.rotation.z=sign*(.15+command*(i?.27:.16)+brace*.12-kneel*.07+regard*.17);
      elbow.rotation.x=.15+(ready?.24:0)-(i?command*.29:0)+brace*(i?.17:.70)+Math.abs(wave)*.29
        +regard*(i?.51:.19)+kneel*(i?.18:.25)+offer*(i?.17:.08);
      const element=gesture?.element;
      const extension=element==="double"?(i?gesture.first:gesture.second):send;
      const signal=i&&["water","double","ember"].includes(element)?send:.16*send;
      const open=clamp(regard*.40+kneel*.98+(i?command*.33+offer*.88:offer*.40)+cover*(i?.48:.88)+cue*.63+signal*.65+Number(element==="heal")*send*.72,0,1);
      hand.rotation.set(-.15-open*.18,sign*(open*.64-command*.24-offer*.86),sign*(.16+open*.12+offer*.66));
      directArms(i,{ready:cue,send:extension,cover,impact,point:wristLead,commit,element,lookYaw,lookPitch,aim:activeAim});
      for(const [k,{hinge,fingertip}] of fingers.entries()) {
        const lead=i===1&&k===0?Math.max(command,wristLead,element==="water"?send:0):0;
        const flex=clamp(1-open*.87+(i===1&&k!==0?wristLead*.52:0),0,1);
        hinge.rotation.set((.79+k*.086)*flex*(1-lead*.95),0,sign*(k-1.5)*open*.128);
        fingertip.rotation.x=(.83+k*.058)*flex*(1-lead*.94);
      }
      thumb.rotation.set(.39-open*.20,sign*(.34+open*.31),sign*(.30+open*.44));
      thumbTip.rotation.x=.76-open*.61;
      const breeze=(1+Math.sin(time*1.54+i*.78))*.011;
      ties[i].shape({forward:breeze+wave*.06+send*.09+cover*.15+impact*.09+commit*.04,
        side:pouchSway*.16+cover*(i?-.095:.078)-send*.045,gust:cover*.17+Math.abs(wave)*.097,clock:time,dt,still});
      sashEnds[i].shape({forward:breeze+wave*.093+send*.047-returning*.071+impact*.068,
        side:pouchSway*.16+send*(i?.05:-.027)+cover*.062,gust:cover*.10+Math.abs(wave)*.10,clock:time,dt,still});
    }
    pointAccuracy=0;
    if(activeAim&&wristLead>.06){
      const {hinge,fingertip}=arms[1].fingers[0];
      hinge.getWorldPosition(knuckle);fingertip.getWorldPosition(indexTip);
      towards.fromArray(aimTarget).sub(knuckle).normalize();
      pointAccuracy=indexTip.sub(knuckle).normalize().dot(towards);
    }
  }};
}

const otterBlue=new T.Color("#396ba8"),otterLight=new T.Color("#769bc8"),otterCream=new T.Color("#f5dfbb"),otterDark=new T.Color("#223b72");
function bodyTint(out,a,h) {
  const front=Math.cos(a), soft=.20+.16*Math.cos(a-h*7)+.075*Math.sin(a*6+h*19);
  const fringe=Math.sin(h*80+a*5)*.017+Math.sin(h*38-a*4)*.021;
  const patch=smooth(.48+.22*(h-.47)**2+fringe,.68+.25*(h-.47)**2+fringe,front);
  const shoulder=smooth(.32,.80,h)*(1-smooth(.60,1,front))*.23;
  out.copy(otterDark).lerp(otterBlue,.69+soft).lerp(otterCream,patch);
  out.lerp(otterLight,shoulder);
}
function cheekTint(out,a,h) {
  const front=Math.cos(a),back=(1-front)*.5;
  const cap=smooth(-.06,.27,h)*(.28+front*.12)+.058*Math.sin(a*7+h*21);
  const cheekHeight=-.045-.050*(1-front)+.061*Math.sin(a)**2;
  const muzzleWing=smooth(.13,.61,front+.32*smooth(-.052,-.223,h));
  const patch=muzzleWing*(1-smooth(cheekHeight-.038,cheekHeight+.013,h));
  out.copy(otterDark).lerp(otterBlue,.90-back*.25).lerp(otterLight,cap).lerp(otterCream,patch);
}

const otterHeadProfile=[[-.263,.056,.082,0,-.061],[-.224,.225,.212,0,-.056],[-.152,.304,.267,0,-.069],
  [-.020,.324,.296,0,-.026],[.124,.299,.252,0,.027],[.230,.242,.206,0,.036],
  [.299,.151,.138,0,.052],[.317,.034,.048,0,.057]];

function sampleLoft(rows) {
  const profile=rows.map(([y,x,z,cx=0,cz=0])=>[y,x,z,cx,cz]);
  const sampled=[];
  for(let k=0;k<profile.length-1;k++){
    const [a,b,c,d]=[-1,0,1,2].map(n=>profile[clamp(k+n,0,profile.length-1)]);
    for(let i=0;i<3;i++)sampled.push(b.map((value,j)=>coordinate(a[j],value,c[j],d[j],i/3)));
  }
  sampled.push(profile.at(-1));
  return sampled;
}

function loftAt(rows,y){
  const upper=rows.findIndex(row=>row[0]>y);
  const i=upper<0?rows.length-1:Math.max(1,upper);
  const [low,high]=[rows[i-1],rows[i]],t=(y-low[0])/(high[0]-low[0]);
  return low.map((value,j)=>blend(value,high[j],clamp(t,0,1)));
}

function facePatch(key,rows,side,bounds,deform) {
  const name=key+(side<0?"-left":"-right");
  if(models.has(name))return models.get(name);
  const [angleAt,angleSpan,center,height,curvature]=bounds;
  const steps=24,position=[],index=[],uv=[];
  for(let iy=0;iy<=steps;iy++){
    const v=iy/steps*2-1,y=center+v*height;
    const [,w,d,cx,z]=loftAt(rows,y);
    for(let ix=0;ix<=steps;ix++){
      const u=ix/steps*2-1,angle=side*angleAt+u*angleSpan;
      const bulge=curvature*Math.max(0,1-u*u-v*v)**1.45;
      const radius=deform?.(angle,y)??1;
      position.push(cx+(w*radius+bulge)*Math.sin(angle),y,z-(d*radius+bulge)*Math.cos(angle));
      uv.push(u,v);
      if(ix<steps&&iy<steps) {
        const n=iy*(steps+1)+ix;
        index.push(n,n+steps+1,n+1,n+1,n+steps+1,n+steps+2);
      }
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(position,3));
  mesh.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  mesh.setIndex(index);mesh.computeVertexNormals();
  models.set(name,mesh);
  return mesh;
}

const otterFace=sampleLoft(otterHeadProfile);
function otterEye(head,side) {
  const expression={value:new T.Vector4(1,0,0,0)};
  const material=new T.MeshPhysicalMaterial({roughness:.28,clearcoat:.50,clearcoatRoughness:.37});
  material.customProgramCacheKey=()=>"otter-faceted-iris";
  material.onBeforeCompile=shader=>{
    shader.uniforms.otterLook=expression;
    shader.vertexShader="varying vec2 eyeCoord;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\neyeCoord=uv;");
    shader.fragmentShader="uniform vec4 otterLook;\nvarying vec2 eyeCoord;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 eye=eyeCoord;
      float arc=pow(max(0.,1.-pow(eye.x/.91,2.)),.56);
      float open=clamp(otterLook.x,.035,1.11);
      float meeting=-.117+.038*eye.x;
      float upper=meeting+arc*(1.016*open+.026+.073*otterLook.w*eye.x);
      float lower=meeting-arc*(.626*open+.021);
      float lid=min(min(upper-eye.y,eye.y-lower),.91-abs(eye.x));
      if(lid<0.)discard;
      vec2 look=(eye-otterLook.yz-vec2(-.028,.070))*vec2(1.00,1.03);
      float iris=length(look),angle=atan(look.y,look.x);
      float fiber=.5+.5*sin(angle*27.+iris*39.+sin(angle*9.)*1.17);
      float warm=smoothstep(.39,.53,iris)*(1.-smoothstep(.66,.81,iris));
      float rimming=(1.-smoothstep(.035,.10,abs(iris-.605)));
      vec3 ink=mix(vec3(.005,.008,.016),vec3(.198,.078,.027),warm*(.57+fiber*.43));
      ink+=vec3(.022,.052,.085)*(1.-smoothstep(-.57,.05,eye.y))*(warm+rimming*.37);
      float corner=smoothstep(.82,1.11,iris)*smoothstep(.061,.18,lid)*(.29+.27*cos(angle+.63));
      ink=mix(ink,vec3(.67,.60,.51),corner);
      float edge=max(.012,fwidth(lid)*.68);
      diffuseColor.rgb=mix(vec3(.044,.041,.046),ink,smoothstep(edge,.076+edge,lid));
    `).replace("#include <opaque_fragment>",`
      vec2 glint=eye-vec2(-.208,.300)*vec2(1.,open)-otterLook.yz*.41;
      float windowLight=(1.-smoothstep(.127,.243,length(glint*vec2(.91,.84))));
      float skyLight=(1.-smoothstep(.023,.088,length((eye-vec2(.300,-.145)-otterLook.yz*.52)*vec2(1.,.88))));
      float reflectedPond=pow(max(0.,.5+.5*cos(eye.x*13.4)),4.)*(1.-smoothstep(.018,.077,abs(eye.y+.39+.043*cos(eye.x*6.))));
      outgoingLight+=(vec3(.96,1.03,1.06)*windowLight+vec3(.17,.34,.47)*skyLight+vec3(.14,.21,.23)*reflectedPond)
        *smoothstep(.12,.63,open)*smoothstep(.012,.080,lid)*(1.-woodlandPortrait.x*.41);
      #include <opaque_fragment>
    `);
  };
  dappledMaterial(material);
  dewPortraitMaterial(material,"eye","open");
  const mesh=new T.Mesh(facePatch("otter-eye",otterFace,side,[.707,.306,.059,.090,.027]),material);
  mesh.userData.material=true;mesh.receiveShadow=true;
  head.add(mesh);
  return expression;
}

function otterEar(ear){
  const name="otter-sculpted-ear";
  if(!models.has(name)){
    const position=[],color=[],uv=[],indices=[];
    const rim=new T.Color("#4978ac"),blue=new T.Color("#33558b"),inner=new T.Color("#c4a1a1"),tint=new T.Color();
    const bands=26,sides=36;
    for(let i=0;i<=bands;i++)for(let j=0;j<=sides;j++){
      const t=i/bands*PI,a=j/sides*TAU,r=Math.sin(t),front=Math.cos(t);
      const lobe=1+.088*Math.sin(a-.50)+.084*Math.cos(a*2.-.61);
      const z=.016-.076*front+(front>0?.061*(1-smooth(.02,.81,r)):0);
      position.push(.123*r*Math.cos(a)*lobe,.127*r*Math.sin(a)*lobe+.011+.018*r*Math.cos(a),z);
      uv.push(j/sides,i/bands);
      tint.copy(blue).lerp(rim,smooth(.55,1.,r)*(.83+.16*Math.sin(a)));
      const well=(1-smooth(.63,.94,r))*smooth(.06,.55,front);
      tint.lerp(inner,well*.78).multiplyScalar(1-.16*well+.12*r*Math.sin(a));
      color.push(tint.r,tint.g,tint.b);
      if(i<bands&&j<sides){
        const k=i*(sides+1)+j;
        indices.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    models.set(name,geometry);
  }
  const mesh=new T.Mesh(models.get(name),paint("otter-fur","#ffffff",true));
  mesh.castShadow=mesh.receiveShadow=true;ear.add(mesh);
}

const dewShade=new T.Color("#147eaf"),dewBlue=new T.Color("#40bbde"),dewClear=new T.Color("#a2edf4");
function otterDewTint(out,a,h){
  const crown=smooth(-.058,.147,h),lip=smooth(.24,.91,Math.cos(a-.7));
  out.copy(dewShade).lerp(dewBlue,.29+crown*.59+lip*.15);
  out.lerp(dewClear,lip*crown*.62);
}

const muzzleShadow=new T.Color("#c8a17d");
function muzzleTint(out,a,h) {
  out.copy(muzzleShadow).lerp(otterCream,.39+.36*smooth(-.2,-.067,h)+Math.cos(a)*.17);
}

const tailProfile=[
  [.021,-.119,.071,.083],[.003,.036,.107,.098],[.022,.180,.112,.082],
  [.071,.295,.154,.069],[.164,.397,.211,.074],[.284,.486,.242,.070],
  [.399,.551,.209,.063],[.491,.588,.119,.044],[.523,.603,.002,.002]
];

function tailSection(t){
  const n=tailProfile.length-1,p=clamp(t,0,1)*n;
  const i=Math.min(n-1,Math.floor(p));
  const a=tailProfile[Math.max(0,i-1)],b=tailProfile[i],c=tailProfile[i+1],d=tailProfile[Math.min(n,i+2)];
  return b.map((value,j)=>coordinate(a[j],value,c[j],d[j],p-i));
}

function otterTailGeometry(){
  if(models.has("otter-joined-tail"))return models.get("otter-joined-tail");
  const position=[],color=[],uv=[],indices=[],joints=[],weights=[];
  const tone=new T.Color(),silver=new T.Color("#97a9c2"),length=45,sides=38;
  for(let row=0;row<=length;row++){
    const t=row/length,[y,z,r,thickness]=tailSection(t);
    const [beforeY,beforeZ]=tailSection(t-.005),[afterY,afterZ]=tailSection(t+.005);
    const dy=afterY-beforeY,dz=afterZ-beforeZ,span=Math.hypot(dy,dz);
    const shoulder=smooth(.19,.53,t),tip=smooth(.51,.94,t);
    for(let column=0;column<=sides;column++){
      const around=column/sides,a=around*TAU;
      const across=Math.cos(a),face=Math.sin(a);
      const seam=(.5+.5*Math.cos(across*17.8+(t-.28)*2.7+Math.sin(t*7.3)*.31))**7;
      const lift=face*thickness*(1-seam*.10*smooth(.43,.82,t));
      position.push(across*r,y+lift*dz/span,z-lift*dy/span);
      uv.push(around*1.48,t*1.12);
      const wash=.16*(.5+.5*Math.sin(t*25.+across*8.));
      tone.copy(otterDark).lerp(otterBlue,.38+face*.13+wash).lerp(otterLight,.12*(1-t)+.11*face*face);
      tone.multiplyScalar(1-seam*.28*smooth(.23,.82,t));
      const splash=(1-smooth(.13,.23,Math.hypot((t-.28)*1.40,(across-.42)*.51)))
        *smooth(.15,.90,face)*(.58+.20*Math.sin(across*10.1+t*20.));
      tone.lerp(silver,splash);
      const softEdge=smooth(.72,.98,Math.abs(across))*(.30+.22*Math.sin(t*6.2+a*2.));
      tone.lerp(otterLight,softEdge*smooth(.21,.66,t)*.51);
      color.push(tone.r,tone.g,tone.b);
      joints.push(0,1,2,0);
      weights.push(1-shoulder,shoulder*(1-tip),shoulder*tip,0);
      if(row<length&&column<sides){
        const k=row*(sides+1)+column;
        indices.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("skinIndex",new T.Uint16BufferAttribute(joints,4));
  geometry.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const normal=geometry.attributes.normal,a=new T.Vector3(),b=new T.Vector3();
  for(let row=0;row<=length;row++){
    const from=row*(sides+1),to=from+sides;
    a.fromBufferAttribute(normal,from).add(b.fromBufferAttribute(normal,to)).normalize();
    normal.setXYZ(from,a.x,a.y,a.z);normal.setXYZ(to,a.x,a.y,a.z);
  }
  models.set("otter-joined-tail",geometry);
  return geometry;
}

function otterTail(tail){
  tail.position.set(0,.227,.212);
  const mesh=new T.SkinnedMesh(otterTailGeometry(),paint("otter-fur","#ffffff",true));
  const base=new T.Bone(),flex=new T.Bone(),tip=new T.Bone();
  const [flexY,flexZ]=tailSection(.375),[tipY,tipZ]=tailSection(.625);
  flex.position.set(0,flexY,flexZ);
  tip.position.set(0,tipY-flexY,tipZ-flexZ);
  tail.add(mesh);mesh.add(base);base.add(flex);flex.add(tip);
  mesh.bind(new T.Skeleton([base,flex,tip]));
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  return {flex,tip};
}

export function sculptOtter(body,groups) {
  const blue="#396ca7",deep="#254677",white="#f6e4bd";
  const shell=[[.064,.079,.088,0,.039],[.102,.220,.211,0,.046],[.193,.274,.294,0,.039],[.340,.326,.335,0,.030],
    [.496,.319,.331,0,.006],[.673,.256,.281,0,-.045],[.813,.201,.201,0,-.098],[.879,.139,.149,0,-.121],[.898,.029,.044,0,-.128]];
  const torso=model(body,"otter-pear-body",shell,[0,0,0],"#ffffff","otter-coat",{tint:bodyTint,around:56});
  groomedCoat(torso,56,725513,[[-.325,-.09,.37,.85,83,.055,-.81],[.09,.325,.37,.85,83,.055,.81],
    [-.15,.15,.14,.79,101,.045,.15],[.31,.68,.39,.83,101,.042,.11],
    [-.19,-.11,.24,.69,37,.049,-.23],[.11,.19,.24,.69,37,.049,.23]]);
  const head=groups.head;head.position.set(0,.943,-.153);
  const expression=groups.expression={eyes:[],brows:[]},whiskers=[],pawTips=[],paws=[],feet=[];
  head.scale.set(1.08,.98,1.05);
  const cheeks=model(head,"otter-cheek-head",otterHeadProfile,[0,0,0],"#ffffff","otter-fur",{tint:cheekTint,around:56});
  groomedCoat(cheeks,56,787129,[[-.29,-.10,.17,.42,85,.046,-.87],[.10,.29,.17,.42,85,.046,.87],
    [-.34,.39,.60,.91,112,.035,.24],[-.39,-.23,.35,.70,44,.042,-.46],[.23,.39,.35,.70,44,.042,.46]]);
  for(const side of [-1,1]) {
    const ear=joint(head,side*.278,.164,.055);
    groups.ears.push(ear);
    ear.rotation.y=side*-.53;
    otterEar(ear);
    expression.eyes.push({cornea:otterEye(head,side)});
    const brow=joint(head,side*.175,.127,-.207);
    stitch(brow,[[side*-.041,-.003,-.020],[side*-.002,.006,-.002],[side*.030,-.006,.019]],.0095,deep,"otter-fur");
    expression.brows.push(brow);
    const fan=joint(head,side*.138,-.110,-.344);
    whiskers.push(fan);
    otterWhiskers(fan,side);
    const arm=joint(body,side*.253,.63,-.060);arm.rotation.z=side*.38;
    groups.arms.push(arm);
    const wrist=joint(arm,0,-.247,-.078);
    pawTips.push(joint(wrist,0,-.101,-.069));
    model(arm,"otter-tapered-forearm",[[-.306,.032,.045,0,-.074],[-.286,.065,.068,0,-.072],[-.241,.091,.103,0,-.049],
      [-.124,.107,.124,0,-.015],[.002,.090,.114],[.031,.072,.084]],
      [0,0,0],blue,"otter-fur",{around:30});
    model(wrist,"otter-web-palm",[[-.101,.044,.039,0,-.022],[-.083,.078,.063,0,-.027],[-.047,.085,.073,0,-.018],
      [-.012,.070,.059],[.030,.039,.038]], [0,0,0],white,"otter-fur",{around:36});
    const pad=swell(wrist,[.003,-.067,-.071],[.094,.087,.018],"#ad7770","clay");
    pad.rotation.x=.27;
    const digits=[];
    for(let i=0;i<3;i++){
      const fan=i-1,knuckle=joint(wrist,fan*.048,-.073+Math.abs(fan)*.014,-.024);
      model(knuckle,"otter-fore-web-digit",[[-.061,.012,.014,0,-.019],[-.054,.026,.024,0,-.024],
        [-.033,.030,.028,0,-.023],[-.009,.031,.029,0,-.013],[.021,.023,.023]],
        [0,0,0],white,"otter-fur",{around:23});
      const cushion=swell(knuckle,[0,-.045,-.044],[.039,.033,.012],"#d29b90","clay");
      cushion.rotation.x=.44;
      digits.push({knuckle,fan});
    }
    const thumb=joint(wrist,-side*.060,-.033,-.028);
    thumb.rotation.z=-side*.49;
    model(thumb,"otter-web-thumb",[[-.057,.010,.012,0,-.023],[-.042,.022,.028,0,-.024],
      [-.019,.033,.032,0,-.013],[.014,.025,.022]],[0,0,0],white,"otter-fur",{around:25});
    paws.push({wrist,thumb,digits});
    const foot=joint(body,side*.154,.112,-.064);
    groups.legs.push(foot);
    const toes=[];
    model(foot,"otter-webbed-instep",[[-.115,.019,.029,0,-.046],[-.103,.108,.145,0,-.060],[-.066,.141,.187,0,-.059],
      [-.019,.128,.157,0,-.044],[.032,.096,.107,0,-.030],[.078,.052,.053,0,-.018]],
      [0,0,0],deep,"otter-fur",{around:43,deform:(a,y)=>1+.059*Math.cos(4*a+.60)*smooth(.016,-.103,y)});
    for(let toe=0;toe<4;toe++){
      const digitIndex=toe-1.5,baseTurn=digitIndex*-.195;
      const shorter=Math.abs(digitIndex)*.019,knuckle=joint(foot,digitIndex*.059,-.049+shorter*.42,-.178+shorter);
      knuckle.rotation.y=baseTurn;
      model(knuckle,"otter-rounded-web-digit",[[-.061,.018,.031,0,-.034],[-.051,.038,.073,0,-.040],
        [-.028,.047,.081,0,-.040],[-.004,.040,.072,0,-.032],[.016,.028,.049,0,-.019],[.029,.011,.026,0,-.008]],
        [0,0,0],toe===0||toe===3?"#355b86":"#3d6794","otter-fur",{around:29});
      const nail=swell(knuckle,[.002,-.021,-.109],[.028,.021,.038],"#a4a6a0","clay");
      nail.rotation.x=.25;
      toes.push({knuckle,digitIndex,baseTurn});
    }
    feet.push(toes);
  }
  const muzzle=joint(head,0,-.086,-.32),snout=joint(head);
  model(muzzle,"otter-joined-muzzle",[[-.150,.072,.047,0,-.324],[-.135,.140,.074,0,-.323],[-.107,.194,.089,0,-.321],
    [-.070,.183,.083,0,-.317],[-.037,.118,.061,0,-.300],[-.023,.055,.024,0,-.283]],
    [0,.086,.32],"#ffffff","otter-fur",{around:54,tint:muzzleTint,deform:(a,y)=>1+.064*Math.cos(a*3)*smooth(-.04,-.113,y)});
  for(const side of [-1,1]){
    for(const [x,y,z,size] of [[.117,-.003,-.071,.014],[.152,-.026,-.053,.011],[.090,-.026,-.084,.011],[.128,-.040,-.063,.009]]){
      const follicle=swell(muzzle,[side*x,y,z],[size,size*.80,.005],"#ad876c","clay");
      follicle.rotation.y=-side*.78;
    }
    stitch(muzzle,[[0,-.055,-.082],[side*.045,-.062,-.087],[side*.092,-.063,-.070],[side*.125,-.053,-.057]],
      .0031,"#9e6e5c","clay");
  }
  model(snout,"otter-heart-nose",[[-.097,.014,.014,0,-.400],[-.085,.039,.022,0,-.413],[-.064,.060,.031,0,-.407],
    [-.045,.051,.022,0,-.386],[-.034,.021,.012,0,-.375]],
    [0,0,0],"#252534","glaze",{around:38});
  stitch(snout,[[0,-.091,-.415],[0,-.111,-.407],[.001,-.131,-.398]],.0043,"#816254");
  const jaw=joint(head,0,-.140,-.219);
  model(jaw,"otter-chin-loft",[[-.072,.033,.033,0,-.092],[-.063,.106,.071,0,-.118],
    [-.032,.143,.107,0,-.134],[-.009,.125,.096,0,-.127],[.012,.063,.049,0,-.125]],
    [0,0,0],"#fff0cf","otter-fur",{around:43,tint:muzzleTint});
  const tongue=joint(jaw,.003,-.010,-.142);
  swell(tongue,[0,0,0],[.105,.029,.071],"#cc7684","glaze");
  stitch(tongue,[[0,.016,-.027],[0,.016,.008]],.0021,"#96515e","clay");
  const mouth=sculptOtterMouth(head,paint("clay","#ffffff",true));
  const teeth=joint(head,0,-.151,-.417);
  for(const side of [-1,1])model(teeth,"otter-curved-incisor",[[-.039,.009,.008],[-.034,.015,.012],[-.016,.016,.013],[.006,.014,.012]],
    [side*.023,0,.006],"#fff0ce","glaze",{around:22});
  groups.waterContact=joint(body,0,.85,-.263);
  const ripple=joint(head,0,.262,.036);
  groups.crown=ripple;
  const dew=[];
  for(const [dx,y,z,radius,turn] of [[-.125,.211,.019,.107,.78],[.092,.135,.068,.083,-1.11]]) {
    const drop=joint(ripple,dx,y,z);drop.rotation.z=turn;
    dew.push({drop,turn});
    model(drop,`otter-arc-of-dew-${radius}`,[[-.239,.006,.007,.076,.019],[-.172,radius*.23,radius*.24,.042,.011],
      [-.103,radius*.45,radius*.44,.013,.012],[-.030,radius*.65,radius*.61,-.023,.014],
      [.045,radius*.96,radius*.69,-.059,.003],[.113,radius*.75,radius*.58,-.080,-.012],
      [.147,.013,.016,-.096,-.018]],
      [0,0,0],"#ffffff","otter-dew",{around:45,tint:otterDewTint});
  }
  groups.otter={dew,tail:otterTail(groups.tail),jaw,mouth,teeth,tongue,whiskers,pawTips,paws,muzzle,snout,feet,aim:otterEyeAim()};
  const collar=joint(body,0,.714,-.061);
  model(collar,"otter-growth-neckcloth",[[0,.243,.256],[.048,.247,.259],[.099,.212,.209],[.112,.184,.188]],
    [0,0,0],"#245b62","cloth",{around:34});
  ribbon(collar,[[-.112,.051,-.226],[-.051,-.013,-.265],[.027,-.085,-.268],[.124,-.010,-.222]],.131,"#37767a","cloth");
  const crest=joint(collar,.034,-.016,-.259);
  swell(crest,[0,0,0],[.173,.194,.055],"#d2aa62","glaze");
  swell(crest,[0,.001,-.026],[.126,.145,.035],"#6ab2af","glaze");
  stitch(crest,[[-.043,-.022,-.045],[-.016,.023,-.055],[.019,.032,-.055],[.045,.011,-.045]],.008,"#e5e8b9","clay");
  groups.partnerGrowth=[collar,crest];
}

const mantlePlum=new T.Color("#7f598d"),mantleDark=new T.Color("#473053"),mantleLight=new T.Color("#b58cac");
function mantleTint(out,a,y) {
  const direction=.5+.5*Math.cos(a+.67),fold=.5+.5*Math.sin(a*8+y*2.3);
  const seam=.5+.5*Math.cos(y*7.1+a*4.+Math.sin(a*3.9)*.64);
  out.copy(mantleDark).lerp(mantlePlum,.46+direction*.32).lerp(mantleLight,fold*.28+seam*.13);
}

const elderFaceProfile=[
  [-.319,.084,.097,0,.038],[-.272,.219,.183,0,-.016],[-.166,.318,.276,0,-.040],[-.043,.350,.288,0,-.008],
  [.085,.333,.252,0,.017],[.229,.249,.178,0,.045],[.271,.105,.091,0,.037],[.285,.031,.047]
];
const elderFace=sampleLoft(elderFaceProfile);
const ivorySkin=new T.Color("#f1d9b6"),shadeSkin=new T.Color("#bd9574"),blushSkin=new T.Color("#dbad92");
function elderSkin(color,a,y){
  const cheek=Math.exp(-((Math.acos(Math.cos(a))-.74)**2/.24)-((y+.093)**2/.0075));
  const crown=smooth(-.21,.18,y),grain=.028*Math.sin(a*13.1+y*19)+.024*Math.cos(a*8.1-y*27);
  color.copy(shadeSkin).lerp(ivorySkin,.48+.30*crown+.16*Math.cos(a)+grain).lerp(blushSkin,cheek*.42);
}
function elderSkinShape(a,y){
  const sides=Math.acos(Math.cos(a));
  const orbit=Math.exp(-((sides-.60)**2/.073)-((y-.035)**2/.012));
  const cheek=Math.exp(-((sides-.74)**2/.18)-((y+.101)**2/.007));
  return 1-.028*orbit+.052*cheek+.017*Math.cos(5*a-y*12);
}

function directElderGaze(){
  const local=new T.Vector3();
  let yaw=0,pitch=0,tracking=false;
  return {track(head,target,dt,still){
    tracking=Boolean(target);
    if(target)head.worldToLocal(local.copy(target));
    const nextYaw=target?clamp(Math.atan2(local.x,Math.max(.25,-local.z)),-.93,.93):0;
    const nextPitch=target?clamp(Math.atan2(local.y,Math.hypot(local.x,local.z)),-.66,.48):0;
    const slide=still?1:1-Math.exp(-dt*13.0);
    yaw=blend(yaw,nextYaw,slide);
    pitch=blend(pitch,nextPitch,slide);
    return {yaw,pitch};
  },get report(){return {gazeYaw:yaw,gazePitch:pitch,tracking};}};
}

function elderEye(head,side){
  const lids={value:new T.Vector4(1,0,0,0)};
  const material=new T.MeshPhysicalMaterial({roughness:.32,clearcoat:.66,clearcoatRoughness:.29});
  material.customProgramCacheKey=()=>"elder-amber-iris";
  material.onBeforeCompile=shader=>{
    shader.uniforms.elderLids=lids;
    shader.vertexShader="varying vec2 eyeCoord;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\neyeCoord=uv;");
    shader.fragmentShader="uniform vec4 elderLids;\nvarying vec2 eyeCoord;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 eye=eyeCoord;
      float arc=sqrt(max(0.,1.-pow(eye.x/.924,2.)));
      float aperture=clamp(elderLids.x,.026,1.08);
      float crease=-.085+elderLids.w*eye.x*.14;
      float top=crease+arc*(aperture*.93+.016);
      float bottom=crease-arc*(aperture*.55+.015);
      float lid=min(min(top-eye.y,eye.y-bottom),.924-abs(eye.x));
      if(lid<0.)discard;
      vec2 gaze=(eye-elderLids.yz-vec2(.0,-.024))*vec2(.96,1.31);
      float r=length(gaze),a=atan(gaze.y,gaze.x);
      float filaments=pow(.5+.5*sin(a*27.+r*38.+sin(a*9.)*1.3),3.);
      float grains=pow(.5+.5*cos(63.*a-r*31.1),7.);
      float pupil=1.-smoothstep(.400,.478,r);
      float limbus=smoothstep(.61,.735,r);
      vec3 amber=mix(vec3(.16,.044,.011),vec3(.76,.42,.092),clamp(.35+filaments*.41+grains*.11-gaze.y*.21,0.,1.));
      vec3 tone=mix(amber,vec3(.013,.006,.005),max(pupil,limbus*.91));
      float sclera=smoothstep(.86,1.06,r)*smoothstep(.072,.183,lid);
      tone=mix(tone,vec3(.80,.63,.46),sclera*.49);
      float edge=smoothstep(0.,.12,lid);
      diffuseColor.rgb=mix(vec3(.071,.035,.023),tone,edge);
    `).replace("#include <opaque_fragment>",`
      vec2 window=eye-vec2(-.20,.28)-elderLids.yz*.63;
      float lightA=1.-smoothstep(.072,.170,length(window*vec2(.91,1.17)));
      float lightB=1.-smoothstep(.022,.081,length(eye-vec2(.31,-.24)-elderLids.yz*.34));
      outgoingLight+=(vec3(1.04,.92,.66)*lightA+vec3(.23,.42,.61)*lightB)*smoothstep(.12,.58,aperture)*smoothstep(.01,.10,lid)*(1.-woodlandPortrait.x*.43);
      #include <opaque_fragment>
    `);
  };
  dappledMaterial(material);
  dewPortraitMaterial(material,"eye","aperture");
  const surface=new T.Mesh(facePatch("elder-eye",elderFace,side,[.598,.292,.044,.099,.025],elderSkinShape),material);
  surface.receiveShadow=true;surface.userData.material=true;
  head.add(surface);
  return lids;
}

function elderBranch(root,points,start,width) {
  const knots=points.map(p=>new T.Vector3(...p));
  const line=new T.CatmullRomCurve3(knots);
  const geom=new T.TubeGeometry(line,28,1,12,false);
  const xyz=geom.attributes.position,colors=[],color=new T.Color(),bark=new T.Color("#50392d"),amber=new T.Color("#b08b5d");
  const current=new T.Vector3();
  for(let i=0;i<=28;i++){
    const p=i/28;
    line.getPointAt(p,current);
    for(let j=0;j<=12;j++){
      const a=j/12*TAU,k=i*13+j;
      const radius=blend(start,width,p)*(1+.13*Math.sin(a*5+p*10)+.08*Math.sin(a*3-p*17));
      xyz.setXYZ(k,blend(current.x,xyz.getX(k),radius),blend(current.y,xyz.getY(k),radius),blend(current.z,xyz.getZ(k),radius));
      color.copy(bark).lerp(amber,.38+.33*Math.sin(a*3+p*4)+.17*Math.sin(a*6-p*8));
      colors.push(color.r,color.g,color.b);
    }
  }
  geom.setAttribute("color",new T.Float32BufferAttribute(colors,3));geom.computeVertexNormals();
  const branch=new T.Mesh(geom,paint("elder-root","#ffffff",true));
  branch.castShadow=true;branch.userData.geometry=true;
  root.add(branch);
}

const elderBeardProfile=[
  [.570,.128,.080,.045,-.028],[.507,.127,.064,.034,.012],[.430,.146,.081,.067,.013],
  [.351,.143,.060,.071,.004],[.261,.114,.051,.054,-.013],[.236,.108,.067,.072,-.053]
];
function elderPlume(root,rank){
  const id="elder fluted frill "+rank;
  if(!models.has(id)){
    const [length,width,depth,curl,sweep]=elderBeardProfile[rank];
    const profile=[
      [-length,.004,.007,curl,sweep],[-length*.92,width*.28,depth*.27,curl*.78,sweep*.73],
      [-length*.74,width*.79,depth*.54,curl*.53,sweep*.35],[-length*.54,width,depth*.88,curl*.32,-.013],
      [-length*.33,width*.89,depth,curl*.14,-.019],[-length*.12,width*.67,depth*.80,0,-.013],
      [.020,width*.30,depth*.34]
    ];
    const warm=new T.Color("#9b6f51"),gold=new T.Color("#dcb689"),ivory=new T.Color("#efdab9");
    const shape=loftShape(profile,48,(a,h)=>{
      const tip=smooth(-.02,-length,h);
      return 1+(.076+.042*tip)*Math.cos(a*3+h*17.3)+.026*Math.cos(a*9-h*10.2);
    },(tone,angle,height)=>{
      const ridge=(.5+.5*Math.cos(angle))**1.8,tip=smooth(-.04,-length,height);
      const fold=.5+.5*Math.sin(angle*6-height*21);
      tone.copy(warm).lerp(gold,.28+.43*ridge+.12*tip+.075*fold).lerp(ivory,.34*tip+.24*ridge);
    });
    const at=shape.attributes.position,delta=[];
    for(let i=0;i<at.count;i++){
      const flex=smooth(-.018,-length,at.getY(i));
      delta.push(curl*.84*flex**2,.065*flex**2,-.155*flex**1.7);
    }
    shape.morphTargetsRelative=true;
    shape.morphAttributes.position=[new T.Float32BufferAttribute(delta,3)];
    models.set(id,shape);
  }
  const plume=new T.Mesh(models.get(id),paint("gill-beard","#ffffff",true));
  plume.castShadow=true;root.add(plume);
  return plume;
}

export function sculptElder(body,groups) {
  const warm="#d2b18d",bark="#65503b",plum="#785581";
  const beard=[],face=[],hands=[];
  const coat=[[.183,.628,.357,0,.094],[.229,.752,.478,0,.073],[.406,.727,.493,0,.059],[.578,.676,.467,0,.018],
    [.762,.602,.422,0,-.021],[.925,.506,.363,0,-.046],[1.093,.436,.279],[1.196,.322,.247],[1.232,.252,.179]];
  const pleat=(a,y)=>1+(.032+.056*smooth(.53,.18,y))*Math.sin(a*8+y*2.3)+.018*Math.cos(a*12-y*9);
  const coatSurface=sampleLoft(coat);
  const cloakPoint=(angle,y,out)=>{
    const [,radius,depth,offset,center]=loftAt(coatSurface,y),fold=pleat(angle,y);
    return out.set(offset+Math.sin(angle)*radius*fold,y,center-Math.cos(angle)*depth*fold);
  };
  const cloak=elderMantle(body,paint("elder-mantle","#ffffff",true),cloakPoint,mantleTint,paint("travel-leather","#ffffff",true));
  for(const side of [-1,1]) {
    const foot=joint(body,side*.41,.256,.055);
    groups.legs.push(foot);
    model(foot,"Elder knotted foot",[[-.242,.025,.044],[-.224,.149,.23,0,-.114],[-.143,.184,.213,0,-.090],[-.068,.173,.199,0,-.035],[.051,.138,.150],[.09,.112,.102]],
      [0,0,0],bark,"elder-root",{deform:(a,y)=>1+.086*Math.sin(a*6+y*11)});
    for(let i=0;i<3;i++) {
      const toe=joint(foot,(i-1)*.108,-.124,-.206);
      toe.rotation.y=(i-1)*.22;
      model(toe,"elder-root-toe",[[-.107,.023,.045,0,-.031],[-.098,.077,.098,0,-.051],[-.061,.079,.135,0,-.028],
        [-.012,.078,.110,0,.018],[.055,.056,.056,0,.039],[.081,.034,.044,0,.056]],
        [0,0,0],i%2?"#8e7352":"#755c42","elder-root",{around:30,deform:(a,y)=>1+.09*Math.sin(a*4+y*19)});
      stitch(toe,[[0,.021,-.054],[.005,-.016,-.106],[.007,-.061,-.142]],.0055,"#b7986a","leather");
    }
    const arm=joint(body,side*.568,.792,.030);groups.arms.push(arm);
    arm.rotation.z=side*.268;
    model(arm,"Elder layered sleeve",[[-.397,.027,.027],[-.358,.095,.098],[-.296,.144,.126],[-.185,.181,.153],[-.031,.146,.145],[.087,.113,.099]],
      [side*.018,0,-.028],plum,"velvet",{deform:(a,y)=>1+.061*Math.sin(a*6-y*10)});
    model(arm,"elder bound cuff",[[-.357,.104,.106],[-.346,.118,.115],[-.323,.127,.124],[-.305,.133,.128],[-.290,.130,.127]],
      [side*.018,0,-.028],"#b68d79","cloth",{around:37,deform:(a,y)=>1+.041*Math.cos(a*6+y*12.)});
    const palm=joint(arm,0,-.327,-.026),fingers=[];
    palm.rotation.z=side*.13;
    model(palm,"elder-root-palm",[[-.156,.028,.037,0,-.018],[-.125,.095,.067,0,-.029],[-.071,.117,.081,0,-.017],
      [-.022,.110,.082,0,-.009],[.035,.087,.074],[.059,.066,.057]],[0,0,0],warm,"clay",{around:39});
    for(let index=0;index<3;index++){
      const digit=joint(palm,(index-1)*.064,-.111,-.036);
      const turn=(index-1)*.25+side*.11;
      digit.rotation.z=turn;
      digit.scale.y=index===1?1.12:.89;
      model(digit,"elder-root-finger",[[-.130,.012,.017,.004,-.049],[-.112,.032,.028,.006,-.039],
        [-.084,.041,.032,0,-.028],[-.043,.044,.037,0,-.013],[.012,.039,.037],[.026,.028,.029]],
      [0,0,0],index===1?"#d9bd94":"#c8a57c","clay",{around:24});
      stitch(digit,[[.003,-.042,-.047],[0,-.065,-.063],[.003,-.095,-.066]],.0042,"#9e7757","clay");
      fingers.push({digit,turn,index});
    }
    hands.push({palm,fingers});
    const thumb=joint(palm,-side*.087,-.052,-.017);
    thumb.rotation.set(.32,-side*.19,-side*.49);
    model(thumb,"elder-root-thumb",[[-.090,.014,.019],[-.069,.036,.033],[-.035,.054,.043],[.010,.051,.045],[.043,.033,.034]],
      [0,0,0],"#ddc198","clay",{around:26});
    for(let i=0;i<5;i++) {
      const arc=.27+i*.053;
      swell(body,[side*(.642+i*.008),arc,-.19+i*.095],[.029,.024,.034],i%2?"#a87e70":"#e1b482","cloth");
    }
    const lapel=joint(body,side*.272,.884,-.318);
    lapel.rotation.set(-.29,-side*.29,side*.48);
    model(lapel,"elder-petal-lapel",[[-.320,.008,.008,-.021],[-.207,.104,.042,-.026],[-.093,.140,.054],
      [.031,.141,.054],[.140,.089,.042],[.165,.020,.012]],
      [0,0,0],side<0?"#aa7eac":"#9f79a5","velvet",{around:30,deform:(a,y)=>1+.080*Math.sin(a*3+y*23)});
    stitch(lapel,[[0,.130,-.028],[.009,.035,-.049],[.011,-.094,-.053],[-.018,-.240,-.041]],.012,"#d2a1b0");
    const shelf=joint(body,side*.625,.674,.079);
    shelf.rotation.set(.12,side*.31,side*-.23);
    model(shelf,"elder shoulder fungus lip",[[-.072,.16,.12],[-.036,.245,.225,side*.028],
      [.017,.253,.213,side*.018],[.067,.172,.137],[.101,.029,.068]],
      [0,0,0],"#ab8ba8","cap",{around:31,deform:(a,y)=>1+.077*Math.cos(a*5+y*11)});
    model(shelf,"elder shoulder fungus underside",[[-.083,.125,.102],[-.065,.235,.197,side*.021],[-.038,.235,.193]],
      [0,0,0],"#caab8d","cap",{around:31});
  }
  const head=groups.head;head.position.set(0,1.135,-.172);
  model(head,"elder-carved-face",elderFaceProfile,[0,0,0],"#ffffff","clay",{around:54,deform:elderSkinShape,tint:elderSkin});
  model(head,"elder-nose",[[-.142,.028,.024,0,-.339],[-.118,.075,.067,0,-.330],[-.080,.089,.093,0,-.325],
    [-.030,.077,.074,0,-.287],[.016,.042,.040,0,-.258],[.026,.017,.024,0,-.247]],
    [0,0,0],"#ffffff","clay",{around:34,tint:(out,a,y)=>elderSkin(out,a,y-.057)});
  const mouth=joint(head,0,-.195,-.318);
  swell(mouth,[0,0,0],[.145,.088,.052],"#50342d","clay");
  const lower=joint(head,0,-.258,-.272);
  swell(lower,[0,0,-.025],[.139,.072,.065],"#d6af89","clay");
  groups.waterContact=joint(body,-.105,.78,-.464);
  const center=joint(head,0,-.242,-.280);
  beard.push({leaf:center,plume:elderPlume(center,0),roll:-.055,pitch:.15,side:0,weight:1,lip:false});
  for(const side of [-1,1]) {
    const brow=joint(head,side*.173,.094,-.197);
    const arch=joint(brow);
    arch.rotation.z=side*1.23;arch.rotation.y=side*-.25;
    model(arch,"elder-lidded-brow",[[-.107,.008,.006,-.004,-.005],[-.072,.026,.024,-.010,-.023],
      [-.026,.035,.032,-.010,-.030],[.033,.032,.027,-.002,-.023],[.087,.017,.017,.008,.002],[.108,.004,.010,.010,.017]],
      [0,0,0],"#ffffff","clay",{around:30,tint:(out,a,y)=>elderSkin(out,a,y-.035)});
    face.push({lids:elderEye(head,side),brow,side});
    for(const [height,angle,length] of [[-.057,1.13,.28],[-.084,1.15,.23],[-.11,1.12,.175]]){
      const line=Array.from({length:11},(_,i)=>{
        const t=i*.1,y=height+t*.024+.009*Math.sin(t*PI),a=angle+t*length;
        const [,w,d,,z]=loftAt(elderFace,y),shape=elderSkinShape(a,y);
        return [(w*shape+.003)*side*Math.sin(a),y,z-(d*shape+.003)*Math.cos(a)];
      });
      stitch(head,line,.0028,"#b58a6d","clay");
    }
    for(const [a,y,x] of [[.944,-.046,.014],[.891,-.071,.012],[.953,-.092,.009],[1.055,-.082,.008],[.813,-.095,.010]]){
      const [,r,zr,,z]=loftAt(elderFace,y),surface=elderSkinShape(a,y);
      const mark=swell(head,[side*Math.sin(a)*r*surface,y,z-Math.cos(a)*zr*surface],
        [x,x*.39,.005],"#d2a885","clay");
      mark.rotation.y=-side*a;mark.rotation.z=side*.22;
    }
    for(const [rank,x,y,z,splay,pitch,weight] of [
      [1,.087,-.205,-.304,.20,.19,.91],[2,.161,-.156,-.294,.48,.14,.78],
      [3,.228,-.131,-.246,.80,.22,.69],[4,.256,-.114,-.210,1.10,.28,.55],
      [5,.054,-.150,-.374,.79,-.020,.86]
    ]){
      const leaf=joint(head,side*x,y+(side===1?.008:0),z);
      const roll=side*splay+(side===1?.040:0);
      leaf.rotation.set(pitch,0,roll);
      leaf.scale.set(1+.03*Math.sin(rank+side),1+.052*Math.cos(rank+side*2),1);
      beard.push({leaf,plume:elderPlume(leaf,rank),roll,pitch,side,weight,lip:rank===5});
    }
  }
  model(head,"elder-crown-stipe",[[.12,.149,.106,0,.077],[.202,.194,.154,0,.076],
    [.295,.227,.193,0,.083],[.36,.280,.224,0,.102],[.391,.211,.17,0,.113]],
    [0,0,0],"#ddc4a6","cap",{around:36,deform:(a,y)=>1+.046*Math.sin(a*10+y*9)});
  const hat=joint(head,.007,.042,.070);hat.rotation.z=-.17;hat.scale.set(1.08,1,1.04);
  const canopy=buildElderCanopy(hat,paint("cap-skin","#ffffff",true));
  const growth=joint(canopy.anchor(.42,-1.66),0,-.107,.013);
  growth.scale.x=-1;
  elderBranch(growth,[[0,-.070,.02],[.25,.012,.12],[.49,.108,.167],[.70,.126,.132],
    [.87,.267,.080],[.89,.431,.033],[.77,.521,-.047],[.67,.492,-.085]],.126,.009);
  elderBranch(growth,[[.36,.073,.150],[.406,.185,.139],[.425,.277,.100],[.389,.331,.060]],.061,.011);
  elderBranch(growth,[[.775,.192,.098],[.925,.228,.130],[1.037,.314,.123]],.049,.010);
  const leaves=[];
  for(const [x,y,z,roll,tilt,size] of [[.77,.510,-.049,.90,.34,1.0],[.89,.402,.048,-1.02,-.47,.98],
    [.66,.492,-.076,.59,-.41,.79],[.42,.268,.100,.88,.19,.76],[1.03,.313,.127,-.92,.38,1.04],
    [.95,.268,.134,-2.47,.31,.72],[.24,.033,.074,1.42,.22,.69]]) {
    const leaf=joint(growth,x,y,z);
    leaf.rotation.set(tilt,.11+roll*.16,roll);leaf.scale.setScalar(size);
    leaves.push({leaf,roll,tilt});
    model(leaf,"elder branch leaf",[[0,.004,.005],[.071,.077,.030,.009,-.006],[.152,.083,.033,.020,-.025],
      [.240,.041,.018,.028,-.050],[.283,.002,.005,.025,-.067]],
      [0,0,0],size>.88?"#a7b870":"#809255","clay",{around:22});
    stitch(leaf,[[0,.009,-.006],[.008,.074,-.035],[.020,.158,-.058],[.026,.241,-.064]],.006,"#d0bd7d","clay");
  }
  for(const [r,a,size,roll] of [[.46,-.92,1.26,.15],[.31,-.56,1.67,-.11],[.32,.53,1.02,.20],[.55,1.22,.95,-.11],
    [.75,-1.33,.69,.33],[.73,1.64,.81,-.24],[.57,-1.69,.72,.21]]){
    const stem=canopy.anchor(r,a);
    stem.rotation.set(.10,roll,roll);stem.scale.setScalar(size);
    model(stem,"elder new bud stem",[[0,.043,.045],[.072,.041,.037,.013],[.152,.030,.034,.018],[.181,.025,.033,.022]],
      [0,0,0],"#d1b19b","cap",{around:22});
    model(stem,"elder new bud brim",[[.143,.026,.023,.023],[.155,.114,.091,.023],[.170,.153,.120,.016],[.184,.151,.119,.017]],
      [0,0,0],"#e3bdb1","clay",{around:26});
    model(stem,"elder new bud hood",[[.175,.152,.120,.017],[.196,.154,.112,.015],[.224,.118,.091,.015],
      [.266,.055,.047,.018],[.278,.004,.005,.021]],
      [0,0,0],r>.55?"#997297":"#ad7eac","cap",{around:27,deform:(a,y)=>1+.068*Math.sin(a*5+y*8)});
  }
  const pores=[-1.07,.97].map(a=>canopy.anchor(.81,a,true));
  groups.crown=hat;
  groups.elder={beard,leaves,pores,canopy,face,mouth,lower,hands,cloak,sight:directElderGaze()};
}

const shellGround=new T.Color("#544d4f"),shellSlate=new T.Color("#8b9b90"),shellClay=new T.Color("#d0af88");
function shellTint(out,a,y) {
  const band=.5+.5*Math.sin(y*48+3.20*Math.cos(a*2)+1.33*Math.sin(a*6));
  const crest=smooth(.54,.91,y)*(.58+.42*Math.sin(a*3)**2);
  out.copy(shellGround).lerp(shellSlate,crest).lerp(shellClay,band*.18);
}

const clawShade=new T.Color("#95423b"),clawRust=new T.Color("#d38a5e"),clawIvory=new T.Color("#edc99b");
function pebbleClawTint(out,a,y){
  const groove=Math.sin(y*54.+a*2.1)*.050;
  const ochre=smooth(-.10,.21,y)*(.79+.17*Math.cos(a-.37));
  out.copy(clawShade).lerp(clawRust,.38+ochre*.50+groove);
  out.lerp(clawIvory,smooth(.087,.315,y)*(.62+.24*Math.cos(a)));
}

function pebbleLeg(body,side,rank){
  const z=-.064+rank*.235,x=side*(.47+rank*.017),rise=.299-rank*.012;
  const hip=joint(body,x,rise,z);
  const knee=joint(hip,side*(rank===1?.263:.212),.061,(rank-1)*.117);
  const toe=joint(knee,side*(.113+rank*.012),-.257,(rank-1)*.076);
  const align=(mesh,tip)=>{
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip.position.clone().normalize());
    mesh.scale.y=tip.position.length();
  };
  align(model(hip,"pebble-carved-thigh",[[-.080,.046,.048],[.023,.068,.071],[.309,.086,.080],
    [.661,.072,.065],[.995,.045,.052],[1.06,.026,.028]],[0,0,0],"#b87058","pebble-chitin",{around:28}),knee);
  swell(knee,[0,0,0],[.148,.133,.140],"#824b40","pebble-chitin");
  align(model(knee,"pebble-carved-shin",[[-.093,.035,.047],[.018,.064,.065],[.216,.079,.074],
    [.473,.066,.060],[.776,.046,.051],[1.03,.034,.037]],[0,0,0],"#ca805d","pebble-chitin",{around:27}),toe);
  const foot=model(toe,"pebble-blunt-tarsus",[[-.107,.010,.018,0,-.046],[-.093,.069,.090,0,-.030],
    [-.064,.074,.097,0,-.024],[-.021,.065,.084,0,-.003],[.027,.044,.059,0,.013]],
    [0,0,0],"#ddb184","pebble-chitin",{around:27});
  foot.rotation.y=side*.12;
  return {hip,knee,toe,side,rank};
}

export function sculptPebble(body,groups,variant="pebble") {
  const pottery=variant==="gJangyard";
  const rust=pottery?"#593e65":"#a95146",bronze=pottery?"#896382":"#c8795b";
  const cream=pottery?"#f3ca8f":"#f0c497",slate=pottery?"#725c7d":"#686d64";
  const shellRelief=(a,y)=>1+.084*Math.sin(3*a+y*8)+.054*Math.sin(7*a+y*11);
  model(body,"pebble-crustacean",[[.07,.03,.06],[.17,.40,.34],[.30,.52,.59],[.44,.58,.64],[.55,.54,.60],
    [.71,.43,.50],[.77,.25,.38],[.79,.035,.049]],[0,0,.062],rust,"leather",{around:38});
  if(pottery)model(body,"pebble-weathered-shell",[[.35,.43,.54,0,.11],[.44,.65,.63,0,.12],[.57,.678,.649,0,.13],
    [.70,.62,.58,0,.15],[.79,.52,.493,-.018,.12],[.90,.369,.411,-.035,.12],[.975,.16,.23,-.06,.116],[1.003,.014,.015,-.11,.108]],
    [0,0,0],"#997aa8","stone",{around:51,tint:shellTint,deform:shellRelief});
  else pebbleShell(body);
  if(pottery) {
    const jar=joint(body,0,.64,.151);jar.rotation.z=-.16;
    model(jar,"moon-jar-guardian",[[.04,.19,.18],[.140,.426,.409],[.296,.541,.520],[.455,.473,.459],[.584,.329,.322],
      [.647,.284,.292],[.700,.348,.342],[.741,.358,.335],[.770,.300,.275]],
      [0,0,0],"#795a62","glaze",{around:43,deform:(a,y)=>1+.040*Math.sin(a*5+y*17)});
    model(jar,"moon-jar-lid",[[.736,.299,.297],[.795,.339,.333],[.836,.281,.254],[.879,.114,.112],[.919,.111,.103],[.940,.039,.042]],
      [0,0,0],"#ccb181","stone",{around:42});
    for(let i=0;i<5;i++) {
      const a=i*TAU/5;
      const inset=joint(jar,Math.sin(a)*.487,.348,Math.cos(a)*.477);
      inset.rotation.y=a;
      const wave=[];
      for(let j=0;j<20;j++){const t=j/19,theta=t*TAU*1.10;wave.push([Math.cos(theta)*t*.112,.096+Math.sin(theta)*t*.124,.019]);}
      stitch(inset,wave,.013,"#cdd5af","glaze");
    }
  }
  const head=groups.head;head.position.set(0,.425,-.484);
  const expression=groups.expression={eyes:[],brows:[]};
  const pebble=pottery?null:groups.pebble={limbs:[],eyes:[]};
  model(head,"pebble-undershell-face",[[-.140,.12,.09],[-.104,.274,.168],[-.016,.328,.249], [.09,.277,.211], [.169,.154,.109]],
    [0,0,.029],bronze,"leather",{around:34});
  stitch(head,[[-.108,-.043,-.191],[-.02,-.072,-.213],[.054,-.063,-.201],[.095,-.032,-.194]],.010,"#553534","clay");
  groups.pincers=[];
  if(!pottery) {
    const knot=joint(body,0,.86,-.232);
    knot.rotation.x=-.49;
    swell(knot,[0,0,0],[.338,.101,.283],"#a49169","stone");
    const buds=joint(knot);
    for(const side of [-1,1]) {
      const leaf=joint(buds,side*.059,.028,-.022);
      leaf.rotation.z=side*1.08;
      model(leaf,"pebble-grown-leaf",[[0,.013,.009],[.052,.051,.018],[.139,.070,.022],[.227,.041,.017],[.253,.004,.009]],
        [0,0,0],side<0?"#719457":"#a9ad63","fur",{around:19});
      stitch(leaf,[[0,.031,-.009],[.011,.108,-.023],[.004,.223,-.017]],.007,"#d5ca88","clay");
    }
    groups.partnerGrowth=[knot,buds];
  }
  for(const side of [-1,1]) {
    const eyeStalk=joint(head,side*.197,.131,-.051);
    if(pebble){
      model(eyeStalk,"pebble-stalk-"+side,[[-.079,.042,.052],[-.006,.052,.055,side*.015,-.009],
        [.074,.049,.053,side*.035,-.023],[.153,.047,.049,side*.035,-.037]],
        [0,0,0],bronze,"pebble-chitin",{around:31});
      swell(eyeStalk,[side*.035,.160,-.038],[.188,.189,.168],cream,"pebble-chitin");
      const iris=eye(eyeStalk,side*.039,.161,-.109,.392,"#a26834",{turn:side*.26,white:true,round:true});
      expression.eyes.push(iris);pebble.eyes.push({stalk:eyeStalk,iris,side});
    }else{
      stitch(eyeStalk,[[0,-.075,.03],[side*.033,.065,-.012],[side*.025,.15,-.025]],.048,bronze,"leather");
      swell(eyeStalk,[side*.025,.15,-.025],[.172,.177,.175],cream,"glaze");
      expression.eyes.push(eye(eyeStalk,side*.029,.162,-.093,.34,"#855332",{turn:side*.13}));
    }
    expression.brows.push(stitch(eyeStalk,[[side*.000,.223,-.099],[side*.036,.233,-.104],[side*.071,.222,-.090]],.010,rust,"clay"));
    groups.ears.push(eyeStalk);
    for(let i=0;i<3;i++) {
      if(pebble){
        const leg=pebbleLeg(body,side,i);
        groups.legs.push(leg.hip);pebble.limbs.push(leg);
        continue;
      }
      const leg=joint(body,side*.501,.316,.06+i*.21);groups.legs.push(leg);
      stitch(leg,[[0,.033,0],[side*.158,.043,.056],[side*.29,-.041,.099],[side*.34,-.225,.068]],.060,bronze,"leather");
      swell(leg,[side*.273,-.044,.094],[.159,.135,.149],rust,"clay");
      swell(leg,[side*.336,-.220,.073],[.121,.135,.146],cream,"clay");
    }
    const arm=joint(body,side*.457,.400,-.333);groups.arms.push(arm);
    stitch(arm,[[0,0,.03],[side*.207,-.032,-.122],[side*.291,.002,-.255]],.087,bronze,"clay");
    const palm=joint(arm,side*.341,.016,-.36);palm.rotation.x=-1.22;palm.rotation.z=side*.32;
    if(pottery)palm.scale.set(1.19,1.22,1.17);
    if(pebble)palm.scale.set(side<0?1.20:1.02,side<0?1.17:1.09,1.12);
    model(palm,pebble?"pebble-tinted-palm":"pottery-claw-palm",
      [[-.164,.039,.038],[-.109,.147,.132],[.015,.212,.158],[.119,.213,.139],[.207,.119,.091]],
      [0,0,0],pebble?"#ffffff":bronze,pebble?"pebble-chitin":"leather",
      {around:43,tint:pebble?pebbleClawTint:null,deform:(a,y)=>1+.047*Math.sin(a*5+y*22)+.020*Math.sin(a*11-y*15)});
    const jab=joint(palm,side*.068,.103,-.023);jab.rotation.z=side*.20;
    const clasp=[[0,.128,.087],[.124,.109,.071],[.213,.080,.060,-side*.037],
      [.284,.039,.039,-side*.100],[.307,.009,.013,-side*.145]];
    model(jab,(pebble?"pebble-ivory-jaw-":"pottery-jaw-")+side,clasp,
      [0,0,0],pebble?"#f6ddbd":cream,pebble?"pebble-chitin":"leather",
      {around:39,tint:pebble?pebbleClawTint:null});
    stitch(jab,[[side*.075,.057,-.071],[side*.052,.144,-.062],[side*.011,.206,-.049],[-side*.087,.274,-.017]],.009,"#aa785b","clay");
    const thumb=joint(palm,-side*.126,.065,.011);
    model(thumb,`pebble-thumb-${side}`,[[0,.082,.074],[.093,.071,.060],[.185,.043,.039,side*.044],[.227,.008,.011,side*.100]],
      [0,0,0],pebble?"#ca8764":slate,pebble?"pebble-chitin":"stone",{around:33});
    if(pebble){
      for(let tooth=0;tooth<3;tooth++){
        const y=.094+tooth*.052,x=-side*(.106+tooth*.025);
        swell(jab,[x,y,-.014],[.050-tooth*.004,.043,.046],"#edb88d","pebble-chitin");
      }
    }
    const tip=joint(jab,-side*.10,.258,-.013);
    groups.pincers.push({arm,palm,jab,thumb,tip,side});
  }
}

const acornAmber=new T.Color("#e9a958"),acornRed=new T.Color("#9d4835"),acornCream=new T.Color("#f5d495");

const sprigShade=new T.Color("#375c46"),sprigMoss=new T.Color("#86a463"),sprigCream=new T.Color("#e4d9a4");
function sprigTint(out,a,y) {
  const light=.5+.5*Math.sin(a*3+y*8);
  const chest=smooth(.50,.95,Math.cos(a));
  out.copy(sprigShade).lerp(sprigMoss,.45+light*.34).lerp(sprigCream,chest*.90);
}

export function sculptSprig(body,groups) {
  const moss="#78995a",fern="#4f754b",ivory="#e5d9ae",bark="#50423b";
  model(body,"sprig-pear",[[.07,.035,.030],[.15,.283,.271,0,.085],[.31,.371,.299,0,.092],
    [.50,.334,.274,0,.076],[.67,.268,.233,0,.012],[.83,.201,.183,0,-.083],[.88,.035,.030,0,-.096]],
    [0,0,0],"#fff","fur",{tint:sprigTint});
  const head=groups.head;
  head.position.set(0,.72,-.15);
  model(head,"sprig-face",[[-.06,.024,.026,0,-.105],[.025,.237,.203,0,-.068],[.16,.315,.283,0,-.041],
    [.32,.316,.263],[.43,.218,.209,0,.041],[.482,.042,.048,0,.055]],
    [0,0,0],"#fff","fur",{tint:sprigTint});
  const expression=groups.expression={eyes:[],brows:[]};
  for(const side of [-1,1]){
    const ear=joint(head,side*.162,.375,.092);groups.ears.push(ear);
    const blade=joint(ear);
    blade.rotation.set(-.18,side*-.19,side*-.26);
    blade.scale.setScalar(side>0?.89:1);
    model(blade,"sprig-living-ear",[[0,.04,.032],[.11,.108,.041],[.30,.152,.051,0,.028],
      [.49,.122,.044,0,.064],[.65,.067,.031,0,.089],[.785,.005,.006,0,.131]],
      [0,0,0],moss,"clay",{around:26,deform:(a,y)=>1+.047*Math.cos(a*3+y*12)});
    model(blade,"sprig-ear-lining",[[.067,.016,.008],[.16,.079,.017],[.32,.117,.020,0,.026],
      [.49,.086,.017,0,.058],[.61,.038,.011,0,.093],[.68,.004,.004,0,.105]],
      [0,0,-.040],"#cbd496","clay",{around:22});
    stitch(blade,[[0,.121,-.065],[0,.29,-.041],[.011,.44,-.012],[.007,.612,.039]],.008,fern,"clay");
    for(const [i,y] of [.24,.36,.47].entries()){
      const z=[-.051,-.036,-.010][i];
      stitch(blade,[[-.083,y+.065,z+.035],[.010,y,z],[.083,y+.07,z+.031]],.006,moss,"clay");
    }
    swell(blade,[side*.052,.46,.014],[.056,.072,.038],"#bbebd4","glaze");
    expression.eyes.push(eye(head,side*.173,.235,-.267,.338,"#9b6834",{turn:side*-.25}));
    expression.brows.push(stitch(head,[[side*.115,.360,-.265],[side*.172,.376,-.251],
      [side*.228,.353,-.209]],.016,fern,"fur"));
    swell(head,[side*.097,.101,-.281],[.222,.141,.118],ivory,"fur");
    for(let i=0;i<3;i++){
      swell(head,[side*(.165+i*.023),.141+(i%2)*.021,-.311+i*.013],[.018,.016,.015],"#a78357","clay");
    }
    const leg=joint(body,side*.245,.23,.108);groups.legs.push(leg);
    swell(leg,[side*.024,.054,.035],[.390,.407,.440],moss,"fur");
    swell(leg,[side*.033,-.141,-.119],[.281,.132,.499],ivory,"fur");
    const arm=joint(body,side*.161,.521,-.170);groups.arms.push(arm);
    swell(arm,[0,-.174,-.031],[.143,.345,.166],fern,"fur");
    swell(arm,[0,-.292,-.068],[.169,.164,.194],ivory,"fur");
  }
  swell(head,[0,.124,-.351],[.079,.053,.044],bark,"glaze");
  const mouth=joint(head,0,.049,-.325);
  swell(mouth,[0,-.012,-.015],[.115,.083,.044],bark,"clay");
  expression.mouth=mouth;
  groups.tail.position.set(0,.365,.37);
  swell(groups.tail,[0,.024,.092],[.283,.273,.245],ivory,"fur");
  const braid=joint(head,0,.407,-.069);
  braid.rotation.z=-.48;
  model(braid,"sprig-forelock",[[0,.042,.061],[.078,.073,.063],[.164,.055,.035,.021],
    [.236,.004,.006,.052]],[0,0,0],fern,"fur",{around:21});
}

const sporeBurgundy=new T.Color("#68384c"),sporeRose=new T.Color("#b35e6c"),sporeEdge=new T.Color("#e59b80");
function berryCapTint(out,a,y) {
  const grain=.5+.5*Math.sin(a*15+.6*Math.sin(a*29)+y*25);
  const warm=.5+.5*Math.cos(a*3-.7+y*14);
  out.copy(sporeBurgundy).lerp(sporeRose,.32+warm*.37+smooth(.13,.53,y)*.21)
    .lerp(sporeEdge,(1-smooth(.061,.16,y))*(.39+grain*.21)+grain*warm*.12);
}

export function sculptSpore(body,groups) {
  const reed="#997257",cream="#ead3a3",trim="#c1a577",velvet="#854356";
  model(body,"spore-stem",[ [.05,.039,.058],[.084,.236,.197],[.23,.345,.291],[.42,.360,.322],
    [.57,.286,.259,0,-.031],[.72,.239,.221],[.88,.202,.176] ],
    [0,0,0],cream,"clay",{deform:(a,y)=>1+.052*Math.sin(a*12+y*9)});
  const head=groups.head;
  head.position.set(0,.08,-.031);
  const cap=groups.crown=joint(head,.02,.68,.009);
  const scallop=(a,y)=>1+(.047*Math.sin(a*7-y*8)+.026*Math.cos(a*3+.8))*(1-smooth(.17,.51,y));
  model(cap,"spore-cap",[[.013,.140,.117],[.023,.428,.344],[.041,.595,.457],
    [.094,.654,.503],[.171,.612,.493],[.287,.535,.433,.015,.019],[.394,.421,.350,.042,.028],
    [.478,.262,.244,.065,.04],[.503,.039,.057,.087,.074]],
    [0,0,0],"#fff","cap",{tint:berryCapTint,deform:scallop,around:80});
  model(cap,"spore-fan",[[-.058,.06,.06],[-.057,.267,.213],[-.049,.434,.34],
    [-.018,.545,.426],[.055,.624,.476]],
    [0,0,0],trim,"clay",{deform:scallop,around:56});
  for(let i=0;i<28;i++){
    const a=i/28*TAU, s=Math.sin(a),c=Math.cos(a);
    stitch(cap,[[s*.221,-.068,-c*.171],[s*.337,-.064,-c*.269],[s*.47,-.042,-c*.376],
      [s*.551,.009,-c*.416]],.012,i%3===0?reed:cream,"clay");
  }
  for(const [i,[x,y,z,r]] of [[-.38,.246,-.287,.075],[-.29,.359,-.212,.052],[-.097,.289,-.428,.064],
    [.215,.253,-.382,.097],[.428,.251,-.258,.062],[.348,.400,-.167,.051],[.071,.482,-.096,.071],
    [.152,.457,.202,.091],[-.318,.313,.298,.071],[.441,.253,.286,.078],[-.515,.181,.203,.059]].entries()){
    const mark=swell(cap,[x,y,z],[r*1.43,.026+r*.15,r*1.16],i%3===0?trim:"#f1cda4","cap");
    mark.rotation.set(-z*3.7,0,-x*2.8);
  }
  const expression=groups.expression={eyes:[],brows:[]};
  for(const side of [-1,1]){
    expression.eyes.push(eye(head,side*.144,.451,-.281,.294,"#8d5353",{turn:side*-.21}));
    expression.brows.push(stitch(head,[[side*.09,.550,-.271],[side*.146,.566,-.259],
      [side*.195,.544,-.235]],.017,reed,"clay"));
    swell(head,[side*.21,.351,-.253],[.148,.084,.051],"#d79f82","cap");
    const leg=joint(body,side*.206,.159,0);groups.legs.push(leg);
    swell(leg,[side*.023,-.078,-.105],[.253,.161,.326],reed,"clay");
    const arm=joint(body,side*.303,.393,.023);groups.arms.push(arm);
    swell(arm,[side*.021,-.099,-.028],[.206,.287,.160],cream,"clay");
    swell(arm,[side*.018,-.182,-.029],[.146,.128,.129],trim,"clay");
  }
  const mouth=joint(head,0,.319,-.296);
  swell(mouth,[0,-.008,-.002],[.134,.099,.033],velvet,"clay");
  expression.mouth=mouth;
}

const pouchUmber=new T.Color("#745043"),pouchTan=new T.Color("#c08759"),pouchCream=new T.Color("#f0cd96");

function pouchFur(color,a,y) {
  const front=Math.cos(a),grain=Math.sin(y*31-a*9)*.063;
  const bib=smooth(.49,.79,front+grain)*(1-smooth(.48,.82,y))*.88;
  color.copy(pouchUmber).lerp(pouchTan,.34+smooth(.16,.73,y)*.40+grain).lerp(pouchCream,bib);
}

function pouchFace(color,a,y) {
  const front=Math.cos(a),side=Math.abs(Math.sin(a)),fuzz=.014*Math.sin(a*37+y*33);
  const lower=(1-smooth(-.13,-.026,y))*smooth(.16,.56,front);
  const ridge=(y-.085-side*.09)/.111;
  const brow=Math.exp(-ridge*ridge)*smooth(.21,.79,front)*smooth(.079,.41,side);
  const mask=smooth(.13,.68,brow+fuzz)*.95;
  color.copy(pouchUmber).lerp(pouchTan,.33+smooth(-.29,.26,y)*.42).lerp(pouchCream,Math.max(lower,front*.30));
  color.lerp(pouchUmber,mask).multiplyScalar(1-mask*.46);
}

export function sculptPouch(body,groups) {
  const bark="#54362f",tan="#a47151",sand="#daa678",linen="#e8c58c",teal="#326c66",sage="#69a38d";
  const shell=[[.10,.083,.078],[.137,.300,.242,0,.039],[.22,.396,.316,0,.061],
    [.42,.390,.337,0,.064],[.60,.314,.284,0,.001],[.77,.243,.224,0,-.054],[.90,.087,.106,0,-.101]];
  const chest=model(body,"pouch tanuki body",shell,[0,0,0],"#fff","fur",{around:50,tint:pouchFur});
  groomedCoat(chest,50,30619,[[-.37,-.14,.36,.72,32,.036,-.45],[.14,.37,.36,.72,32,.036,.45]]);
  const head=groups.head;
  head.position.set(0,.940,-.144);
  model(head,"pouch cheek ruff",[[-.232,.054,.040,0,-.03],[-.187,.250,.195,0,-.022],[-.096,.357,.277,0,-.024],
    [.026,.353,.293,0,-.004],[.15,.302,.264,0,.019],[.25,.236,.201,0,.043],[.33,.114,.111,0,.063],[.35,.024,.028,0,.062]],
    [0,0,0],"#fff","fur",{around:60,tint:pouchFace,deform:(a,y)=>1+.053*Math.sin(a*8+y*14)*(1-smooth(-.16,.15,y))});
  const expression=groups.expression={eyes:[],brows:[]};
  for(const side of [-1,1]) {
    const ear=joint(head,side*.229,.212,.086);groups.ears.push(ear);
    ear.rotation.z=-side*.22;
    model(ear,"pouch rounded ear shell",[[-.060,.047,.039],[.012,.134,.085],[.104,.157,.089],[.181,.119,.071],[.230,.026,.021]],
      [0,0,0],tan,"fur",{around:32});
    swell(ear,[0,.101,-.070],[.172,.163,.035],bark,"fur");
    swell(ear,[0,.076,-.084],[.122,.128,.037],"#b98575","fur");
    expression.eyes.push(eye(head,side*.155,.103,-.263,.32,"#a36a31",{turn:-side*.23,round:true}));
    const base=side*.166;
    expression.brows.push(stitch(head,[[base-side*.052,.206,-.251],[base,.216,-.238],[base+side*.056,.199,-.212]],.010,linen,"fur"));
    const arm=joint(body,side*.286,.636,-.135);groups.arms.push(arm);
    model(arm,"pouch forager arm",[[-.346,.026,.022,0,-.072],[-.307,.091,.076,0,-.057],[-.215,.106,.092,0,-.035],
      [-.098,.129,.117,0,-.014],[.029,.091,.093]], [0,0,0],tan,"fur",{around:33});
    swell(arm,[0,-.31,-.050],[.166,.104,.155],bark,"fur");
    const leg=joint(body,side*.209,.170,.01);groups.legs.push(leg);
    model(leg,"pouch rooted paw",[[-.160,.030,.035,0,-.068],[-.143,.111,.167,0,-.114],
      [-.062,.123,.163,0,-.107],[.044,.110,.134,0,-.071],[.098,.047,.063,0,-.06]],
      [0,0,0],bark,"fur",{around:38});
    stitch(body,[[side*.15,.88,-.181],[side*.229,.76,-.270],[side*.248,.63,-.285],[side*.247,.53,-.247]],.031,teal,"cloth");
    stitch(body,[[side*.166,.87,-.199],[side*.246,.757,-.279],[side*.265,.634,-.293],[side*.263,.531,-.25]],.007,sage,"cloth");
  }
  const snout=[[-.169,.053,.048,0,-.256],[-.144,.132,.098,0,-.296],[-.077,.157,.103,0,-.300],[.002,.102,.086,0,-.290],[.035,.037,.031,0,-.272]];
  model(head,"pouch buff muzzle",snout,[0,0,0],linen,"fur",{around:48,deform:(a,y)=>1+.07*Math.cos(a*4+y*9)});
  swell(head,[0,-.043,-.395],[.108,.062,.054],"#29232a","glaze");
  const mouth=joint(head,0,-.138,-.370);
  stitch(mouth,[[-.078,.010,.012],[-.031,-.013,.001],[.038,-.012,0],[.078,.012,.014]],.009,bark,"fur");
  expression.mouth=mouth;

  const basket=joint(body,.023,.620,.281);
  basket.rotation.set(.19,.14,.13);
  model(basket,"pouch tied canvas",[[-.40,.029,.036,0,.030],[-.36,.198,.174,0,.092],[-.24,.316,.250,0,.131],[-.058,.330,.247,0,.160],
    [.114,.270,.208,0,.136],[.240,.158,.154,-.013,.104],[.309,.073,.055,-.042,.107]],
    [0,0,0],teal,"canvas",{around:49,deform:(a,y)=>1+(.039+.037*smooth(.06,.28,y))*Math.sin(a*9+y*12)});
  const band=joint(basket,-.027,.211,.105);
  stitch(band,[[-.222,-.018,.007],[-.139,-.043,.148],[.054,-.052,.162],[.155,-.008,.106],[.179,.016,-.009]],.029,linen,"cloth");
  stitch(basket,[[-.231,-.258,.248],[-.14,-.322,.263],[.077,-.325,.293],[.239,-.243,.282]],.009,sage,"cloth");
  const flap=joint(basket,.037,.262,.251);
  for(const side of [-1,1]) {
    const tie=joint(flap,side*.033,0,0);
    tie.rotation.z=-side*.78;
    model(tie,"pouch knotted cloth end",[[-.181,.012,.011],[-.141,.052,.027],[-.082,.065,.026],[.008,.035,.024]],
      [0,0,0],side<0?"#d0ad75":linen,"cloth",{around:25});
  }
  swell(flap,[0,.013,.008],[.091,.071,.064],linen,"cloth");
  const satchelTag=joint(basket,-.16,-.115,.358);
  satchelTag.rotation.z=-.30;
  const patch=model(satchelTag,"pouch wood tag",[[-.091,.020,.025],[-.069,.063,.024],[.057,.058,.024],[.084,.020,.023]],
    [0,0,0],sand,"wood",{around:21});
  patch.rotation.y=.19;
  stitch(satchelTag,[[-.028,-.04,.025],[-.022,-.014,.027],[.037,.037,.025]],.006,bark,"clay");
  const tail=groups.tail;
  tail.position.set(0,.254,.353);tail.rotation.x=-.62;tail.rotation.z=-.34;
  model(tail,"pouch tapered ringtail",[[0,.083,.078],[.091,.147,.154,.014,.017],[.223,.181,.188,.03,.055],
    [.38,.163,.161,.075,.052],[.514,.107,.119,.10,.037],[.625,.029,.035,.096,.017]],
    [0,0,0],"#fff","fur",{around:52,tint:(out,a,y)=>{
      const stripe=smooth(-.31,.44,Math.sin(y*35+a*.17+.31*Math.sin(a*2+y*8)));
      out.copy(pouchTan).lerp(pouchUmber,stripe*.88).multiplyScalar(1-.26*stripe);
    }});
  groups.pouch={basket,flap,tag:satchelTag};
}

function seedTint(out,angle,y) {
  const face=smooth(.31,.98,Math.cos(angle));
  const stripe=Math.cos(angle*9.+Math.sin(y*8.2)*.60)*.066;
  const cream=smooth(.27,.63,y)*(1-smooth(.67,.86,y));
  out.copy(acornRed).lerp(acornAmber,clamp(smooth(.18,.82,y)+face*.23+stripe,0,1));
  out.lerp(acornCream,face*(.19+.32*cream));
}

const acornKernel=[[.055,.019,.016],[.096,.173,.170,0,.012],[.220,.313,.293,0,.007],[.385,.406,.354,0,-.013],
  [.596,.433,.385,0,-.018],[.751,.413,.365,0,.007],[.866,.307,.277,-.013,.025],[.925,.019,.022,-.028,.029]];
const acornFace=sampleLoft(acornKernel);
const acornKernelShape=(a,y)=>1+.026*Math.cos(a*7+y*3)+.028*Math.sin(a*3-y*5);

function acornEye(head,side){
  const lids={value:new T.Vector4(1,0,0,0)};
  const glaze=new T.MeshPhysicalMaterial({roughness:.32,clearcoat:.56,clearcoatRoughness:.37});
  glaze.customProgramCacheKey=()=>"acorn-copper-iris";
  glaze.onBeforeCompile=shader=>{
    shader.uniforms.acornLids=lids;
    shader.vertexShader="varying vec2 acornLidUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nacornLidUV=uv;");
    shader.fragmentShader="uniform vec4 acornLids;\nvarying vec2 acornLidUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 q=acornLidUV;
      float open=clamp(acornLids.x,.02,1.10);
      float arc=sqrt(max(0.,1.-q.x*q.x/.91));
      float cheek=-.081+acornLids.w*q.x*.17;
      float upper=cheek+arc*(.89*open+.030);
      float lower=cheek-arc*(.59*open+.023);
      float rim=min(min(upper-q.y,q.y-lower),.93-abs(q.x));
      if(rim<0.)discard;
      vec2 glance=(q-acornLids.yz-vec2(.010,.015))*vec2(1.06,1.08);
      float iris=length(glance),rays=atan(glance.y,glance.x);
      float fibre=.5+.5*sin(rays*27.+iris*26.+sin(rays*8.)*.92);
      float copper=smoothstep(.28,.38,iris)*(1.-smoothstep(.65,.80,iris));
      vec3 walnut=vec3(.028,.016,.010),toffee=vec3(.51,.191,.047);
      vec3 irisColor=mix(walnut,toffee,copper*(.50+fibre*.45+glance.y*.17));
      float white=smoothstep(.69,1.04,iris)*(.72-.15*abs(q.y));
      vec3 tint=mix(irisColor,vec3(.92,.77,.55),white);
      diffuseColor.rgb=mix(vec3(.17,.065,.026),tint,smoothstep(0.,.092,rim));
    `).replace("#include <opaque_fragment>",`
      vec2 reflected=q-vec2(-.209,.285)-acornLids.yz*.49;
      float point=1.-smoothstep(.094,.221,length(reflected*vec2(.77,.96)));
      float tiny=1.-smoothstep(.019,.061,length(q-vec2(.23,-.207)-acornLids.yz*.41));
      outgoingLight+=(vec3(1.03,.93,.71)*point+vec3(.28,.41,.49)*tiny)*smoothstep(.11,.58,open)*smoothstep(.02,.12,rim);
      #include <opaque_fragment>
    `);
  };
  dappledMaterial(glaze);
  const face=new T.Mesh(facePatch("acorn-copper-eye",acornFace,side,[.445,.261,.530,.100,.019],acornKernelShape),glaze);
  face.receiveShadow=true;face.userData.material=true;head.add(face);
  return lids;
}

export function sculptAcorn(body,groups) {
  const bark="#623c32",toffee="#bd7951",cream="#f6cd92";
  const head=groups.head;head.position.y=.11;
  const acorn=groups.acorn={eyes:[],paws:[],cap:acornCap(head)};
  model(head,"glowing-acorn-seed",acornKernel,[0,0,0],"#ffffff","acorn-seed",
    {around:71,tint:seedTint,deform:acornKernelShape});
  for(const side of [-1,1]) {
    const brow=joint(head,side*.164,.635,-.348);
    stitch(brow,[[side*-.067,-.014,-.012],[side*-.022,.007,-.016],[side*.024,.006,.013],[side*.061,-.016,.050]],.013,bark,"acorn-bark");
    acorn.eyes.push({lids:acornEye(head,side),brow,side});
    const freckleAt=[[-.015,.443,.77],[.008,.417,.72],[.027,.449,.87],[.014,.396,.82]];
    for(const [i,[offset,y,a]] of freckleAt.entries()){
      const [,x,z,cx,cz]=loftAt(acornFace,y);
      const radius=acornKernelShape(a,y);
      const pin=swell(head,[cx+side*Math.sin(a)*x*radius,y+offset*.49,cz-Math.cos(a)*z*radius-.002],
        [.022-i*.002,.016-i*.002,.010],"#b6683f","acorn-seed");
      pin.rotation.y=-side*a;
    }
    const leg=joint(body,side*.213,.186,-.085);groups.legs.push(leg);
    model(leg,"acorn-root-boot",[[-.186,.068,.10,0,-.037],[-.158,.136,.148,0,-.071],
      [-.102,.139,.142,0,-.061],[-.048,.112,.108,0,-.004],[.009,.083,.073]], [side*.013,0,0],bark,"acorn-bark",{around:32});
    for(let i=0;i<3;i++){
      const x=(i-1)*.057+side*.013;
      stitch(leg,[[x,-.086,-.160],[x,-.117,-.195],[x*.86,-.152,-.204]],.006,toffee,"acorn-bark");
    }
    const arm=joint(body,side*.338,.532,.014);groups.arms.push(arm);
    model(arm,"acorn-twig-arm",[[-.246,.020,.016],[-.189,.075,.062],[-.108,.094,.087],[.019,.063,.057]],
      [0,0,0],toffee,"leather");
    const paw=joint(arm,0,-.181,-.019);
    model(paw,"acorn-small-hand",[[-.112,.020,.018],[-.090,.054,.044],[-.048,.072,.061],[.019,.062,.056],[.061,.040,.041]],
      [0,0,0],cream,"acorn-seed",{around:26});
    for(let digit=-1;digit<=1;digit++){
      swell(paw,[digit*.035,-.087,-.017-Math.abs(digit)*.009],[.044,.064,.059],"#deb181","acorn-seed");
    }
    acorn.paws.push(paw);
  }
  const mouth=joint(head,0,.384,-.324);
  swell(mouth,[0,-.004,-.016],[.147,.099,.051],"#57342f","clay");
  swell(mouth,[.014,-.025,-.038],[.081,.035,.026],"#dd8e70","glaze");
  acorn.mouth=mouth;
  const flame=joint(head,0,1.004,.017);groups.heat=flame;
  const fire=groups.acornFire=emberVolume(flame);
  fire.mesh.position.y=.270;fire.mesh.scale.set(.479,.649,.45);
  fire.uniforms.seed.value=2.4;
  const wick=model(flame,"acorn-wick",[[0,.039,.036],[.028,.067,.057],[.064,.051,.047],[.118,.010,.014,.017]],
    [0,0,0],"#9d4e26","ember",{around:27,deform:(a,y)=>1+.105*Math.sin(a*8+y*35)});
  wick.material=wick.material.clone();wick.userData.material=true;fire.wick=wick.material;
  groups.emberTip=joint(flame,0,.232,-.045);
  stitch(head,[[.103,1.01,.012],[.155,1.150,.070],[.252,1.208,.103]],.023,bark,"leather");
  const leaf=joint(head,.198,1.131,.083);leaf.rotation.z=-.82;
  model(leaf,"acorn-leaf-tip",[[0,.008,.008],[.060,.067,.019],[.137,.073,.022],[.190,.053,.016],[.251,.003,.005]],
    [0,0,0],"#91a35f","acorn-seed",{around:29,deform:(a,y)=>1+.076*Math.cos(a*4+y*21.)});
  stitch(leaf,[[0,.012,-.010],[.009,.071,-.022],[.014,.151,-.025],[.007,.231,-.011]],
    .006,"#c9bb7a","acorn-bark");
  const clips=joint(head),flameTips=joint(clips);
  for(const side of [-1,1]) {
    const band=joint(clips,side*.262,.769,-.315);band.rotation.set(.31,-side*.62,-side*.25);
    swell(band,[0,0,0],[.119,.162,.053],"#dca05c","glaze");
    const lick=joint(flameTips,side*.109,1.025,.035);
    lick.rotation.set(.20,0,-side*.47);
    model(lick,"acorn-crown-sparks",[[0,.029,.027],[.056,.062,.046],[.138,.050,.035],[.213,.031,.018],[.260,.003,.008]],
      [0,0,0],side>0?"#ffd17d":"#ffb157","ember",{around:20});
  }
  groups.partnerGrowth=[clips,flameTips];
  groups.acornLeaf=leaf;
}

export { eye, model, paint, ribbon, stitch, swell };
