import * as T from "three";
import { TAU, PI, smooth, blend, mat, put, joint, batches, seeded, windClock } from "./visual.mjs";
import { courtBlend, COURT_FLOOR } from "./observatory.mjs";
import { forestHeight, forestTextures } from "./dew-forest.mjs";
import { buildRiverGorge } from "./river-gorge.mjs";
import { forgeCourt } from "./forge-court.mjs";
import { forgeDistrict } from "./forge-district.mjs";
import { forgeEarth } from "./forge-materials.mjs";
import { dock, dockHeight, pierBed, pierCourt } from "./pier-court.mjs";
import { marketCourt } from "./market-court.mjs";
import { gardenCourt } from "./garden-court.mjs";
import { palaceMarble } from "./palace-marble.mjs";
import { outlookHeight, trackDistance } from "./outlook-ground.mjs";

export const ART = {
  village:{sky:"#6eadd1",horizon:"#c1d7be",ground:"#729954",stone:"#dac098",sun:"#ffdfad",shade:"#b7d4ea",fog:52,light:3.04,ambient:1.61,villageSky:true},
  forest:{sky:"#537b91",horizon:"#446d83",ground:"#527c50",stone:"#b8a78a",sun:"#ffe5b0",shade:"#a7cfe4",fog:38,light:3.48,ambient:1.40},
  forge:{sky:"#536282",horizon:"#ac8e91",ground:"#70696f",stone:"#a69ca2",sun:"#ffdfb3",shade:"#a1b9dc",fog:76,light:2.47,ambient:1.54,forgeSky:true,
    grass:["#64684e","#777758","#766b62","#8b8168"]},
  pier:{sky:"#68a8c6",horizon:"#bbd8df",ground:"#7e8e6b",stone:"#b6aa8f",sun:"#ffe3b7",shade:"#9dbfe0",fog:86,light:2.91,ambient:1.61},
  market:{sky:"#171f43",horizon:"#856b89",ground:"#665977",stone:"#a38a86",sun:"#d3d2ff",shade:"#909acb",fog:64,light:1.63,ambient:1.58,night:true,marketSky:true},
  valley:{sky:"#7193ad",horizon:"#6d8a98",ground:"#728773",stone:"#9faba7",sun:"#ffe7bb",shade:"#a9d0e0",fog:46,light:2.67,ambient:1.71},
  garden:{sky:"#7f8dad",horizon:"#d7b4b3",ground:"#8d9d60",stone:"#d5b18c",sun:"#ffdab2",shade:"#b8cbdc",fog:63,light:2.72,ambient:1.74},
  castle:{sky:"#243f62",horizon:"#67749e",ground:"#39484e",stone:"#9f8c67",sun:"#e6d9bb",shade:"#97acda",fog:76,light:2.28,ambient:1.44},
  ridge:{sky:"#738caf",horizon:"#edba8e",ground:"#9e8c52",stone:"#d1a886",sun:"#ffe3ad",shade:"#c0bfd6",fog:85,light:2.85,ambient:1.60,grass:["#b29354","#c6ab68","#937b49","#b8a26e"]},
  jangyard:{sky:"#3c355f",horizon:"#c17b7e",ground:"#715854",stone:"#ad8374",sun:"#ffcb9c",shade:"#abb0df",fog:65,light:2.04,ambient:1.57,grass:["#805c59","#a46c62","#95736d","#76697b"]},
  observatory:{sky:"#16223f",horizon:"#506a88",ground:"#3a5266",stone:"#718891",sun:"#d0deff",shade:"#9cb4e2",fog:68,light:2.05,ambient:1.53,grass:["#577b88","#476b78","#55717e","#527a81"],night:true,starSky:true}
};

function groundAt(field,x,z) {
  if (field.id==="castle") return 0;
  if (field.id==="forest") return forestHeight(field,x,z);
  const ripple=Math.sin(x*.23)*.20+Math.cos((z+1)*.18+x*.074)*.14;
  const hill=(Math.sin(x*.16+z*.15)*1.17+Math.cos(z*.27)*.64)*smooth(14,33,Math.abs(x));
  const back=(Math.sin(z*.17+x*.20)*1.12+1.01)*smooth(18,38,-z);
  const rise=field.tier ? smooth(6,27,-z)*(field.id==="ridge"?2.0:field.id==="observatory"?1.15:.48) : 0;
  const elevation=outlookHeight(field.outlook,x,z,ripple+hill+back+rise);
  if(field.id==="pier"){
    const deck=field.outlook?.deck;
    const ramp=deck?(1-smooth(3.2,7.0,Math.abs(x-deck.x)))*smooth(-8.0,-13.6,z):0;
    return pierBed(x,z,blend(elevation,deck?deck.level-.16:elevation,ramp));
  }
  if(field.id!=="observatory") return elevation;
  const flat=courtBlend(x,z);
  return elevation*(1-flat)+COURT_FLOOR*flat;
}

export function heightAt(field,x,z) {
  const ground=groundAt(field,x,z);
  if(field.id!=="pier")return ground;
  const deck=field.outlook?.deck;
  if(deck&&Math.abs(x-deck.x)<=deck.width*.5&&Math.abs(z-deck.z)<=deck.depth*.5)return deck.level;
  return dockHeight(x,z,ground);
}

function trailDistance(field,x,z) {
  const main=field.route?trackDistance(x,z,field.route):Math.abs(x-Math.sin((z+5)*.19)*1.35);
  return field.outlook?Math.min(main,trackDistance(x,z,field.outlook.path)):main;
}

export function dreamSky(art) {
  const g=new T.SphereGeometry(150,24,16);
  const m=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,defines:art.marketSky?{MARKET_SKY:1}:art.forgeSky?{FORGE_SKY:1}:art.villageSky?{VILLAGE_SKY:1}:art.starSky?{STAR_SKY:1}:{},
    uniforms:{ top:{value:new T.Color(art.sky)},low:{value:new T.Color(art.horizon)},sun:{value:new T.Color(art.sun)},night:{value:art.night?1:0},skyTime:windClock},
    vertexShader:"varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader:[
      "uniform vec3 top;uniform vec3 low;uniform vec3 sun;uniform float night,skyTime;varying vec3 vDir;",
      "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
      `#if defined(MARKET_SKY) || defined(FORGE_SKY) || defined(VILLAGE_SKY) || defined(STAR_SKY)
       float vapor(vec2 p){
         vec2 a=floor(p),v=fract(p);v=v*v*(3.-2.*v);
         return mix(mix(hash(a),hash(a+vec2(1.,0.)),v.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),v.x),v.y);
       }
       #endif`,
      "void main(){vec3 d=normalize(vDir);vec3 c=mix(low,top,smoothstep(-.14,.39,d.y));",
      "float s=max(0.,dot(d,normalize(vec3(-.63,.42,-.65))));",
      "c=mix(c,sun,pow(s,15.)*.24*(1.-night));c+=sun*pow(s,370.)*.65*(1.-night);",
      `#ifdef VILLAGE_SKY
       vec2 arc=vec2(atan(d.x,-d.z),atan(d.y,length(d.xz)));
       vec2 silver=arc*vec2(9.,24.)+vec2(-skyTime*.014,sin(arc.x*4.3)*.62);
       float vaporLayer=vapor(silver)*.60+vapor(silver*2.13+9.7)*.27+vapor(silver*4.07+17.8)*.13;
       float band=smoothstep(.046,.168,arc.y)*(1.-smoothstep(.47,.72,arc.y));
       float cloud=smoothstep(.46,.77,vaporLayer)*band;
       c=mix(c,mix(vec3(.72,.78,.80),vec3(.94,.86,.74),pow(s,4.)),cloud*.68);
       #endif`,
      `#ifdef FORGE_SKY
       vec2 arc=vec2(atan(d.x,-d.z),atan(d.y,length(d.xz)));
       vec2 downwind=arc*vec2(6.3,25.)+vec2(-skyTime*.018,sin(arc.x*3.2)*.85);
       float layers=vapor(downwind)*.58+vapor(downwind*2.16+7.)*.27+vapor(downwind*4.22+19.)*.15;
       float sweep=smoothstep(.025,.126,arc.y)*(1.-smoothstep(.36,.70,arc.y));
       float clouds=smoothstep(.405,.76,layers)*sweep;
       vec3 glow=mix(vec3(.135,.150,.231),vec3(.51,.355,.383),smoothstep(.10,.58,s));
       c=mix(c,glow,clouds*.68)+vec3(.40,.24,.15)*smoothstep(.63,.78,layers)*sweep*pow(s,6.)*.33;
       #endif`,
      "if(night>0.){vec2 a=vec2(atan(d.x,-d.z),atan(d.y,length(d.xz)));vec2 grid=a*vec2(113.,95.);vec2 cell=floor(grid);",
      "float h=hash(cell);vec2 q=fract(grid)-(.18+.64*vec2(hash(cell+4.),hash(cell+17.)));",
      "float g=(1.-smoothstep(.018,.135,length(q)))*step(.924,h)*smoothstep(.035,.22,d.y);",
      "float band=1.-smoothstep(.01,.22,abs(a.y-.46-a.x*.31)); c+=vec3(.014,.031,.067)*band+vec3(.66,.78,1.)*g;",
      `#ifdef MARKET_SKY
       vec2 p=vec2(a.x*6.4,a.y*34.+sin(a.x*2.1)*1.68);
       float cloud=vapor(p)*.53+vapor(p*2.07+8.)*.30+vapor(p*4.03+19.)*.17;
       float wisp=smoothstep(.48,.74,cloud)*smoothstep(-.02,.10,a.y)*(1.-smoothstep(.25,.61,a.y));
       vec2 moon=a-vec2(-.28,.245);
       float radius=length(moon),shade=length(moon-vec2(.019,.012));
       float crescent=(1.-smoothstep(.033,.035,radius))*smoothstep(.029,.031,shade);
       c+=vec3(.113,.145,.218)*(exp(-radius*15.)*.88+exp(-radius*46.)*.93);
       c+=crescent*vec3(1.42,1.27,.98);
       c=mix(c,mix(low*.75,top*1.87,smoothstep(.08,.42,a.y)),wisp*.48);
       #endif`,
      `#ifdef STAR_SKY
       vec2 moon=(a-vec2(-.27,.195))*vec2(.98,1.);
       float radius=length(moon);
       float disc=1.-smoothstep(.0259,.0273,radius);
       float crater=vapor(moon*140.+9.1)*.60+vapor(moon*325.+4.6)*.40;
       float halo=exp(-radius*12.)*.63+exp(-radius*40.)*1.18;
       vec2 wing=vec2(a.x*4.2-skyTime*.026,a.y*26.+sin(a.x*2.9)*1.3);
       float folded=vapor(wing)*.56+vapor(wing*2.15+5.1)*.28+vapor(wing*4.12-8.4)*.16;
       float silk=smoothstep(.45,.76,folded)*smoothstep(-.07,.08,a.y)*(1.-smoothstep(.21,.49,a.y));
       float nebula=exp(-abs(a.y-.235-sin(a.x*2.1)*.064)*7.5)*vapor(a*vec2(3.1,12.));
       c+=vec3(.022,.030,.063)*nebula+vec3(.052,.085,.143)*halo;
       c+=disc*mix(vec3(.77,.86,.96),vec3(1.62,1.62,1.46),smoothstep(.14,.83,crater));
       c=mix(c,vec3(.074,.110,.159)+vec3(.097,.133,.191)*halo,silk*.56);
       #endif`,
      "}",
      "gl_FragColor=vec4(c,1.);",
      "#include <tonemapping_fragment>",
      "#include <colorspace_fragment>",
      "}"
    ].join("\n")
  });
  const world=new T.Mesh(g,m);
  world.renderOrder=-40;
  world.frustumCulled=false;
  world.userData={geometry:true,material:true};
  return world;
}

function earth(group, field, art,forgeHeat) {
  const mesh=new T.PlaneGeometry(160,150,100,96);
  mesh.rotateX(-PI/2);
  mesh.translate(0,0,-22);
  const pos=mesh.getAttribute("position"),uv=mesh.getAttribute("uv"),pathTone=[];
  const tint=[];
  const dirt=new T.Color(art.stone);
  const base=new T.Color(art.ground);
  const light=new T.Color("#b5bb76");
  const shade=new T.Color("#385a52");
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i), z=pos.getZ(i);
    pos.setY(i,groundAt(field,x,z)-.028);
    const track=trailDistance(field,x,z);
    const route=1-smooth(1.44,3.13,track);
    const other=field.id==="pier" ? smooth(4,19,x)*.53 : 0;
    const value=.55+.16*Math.sin(x*.53+z*.39)+.14*Math.cos(x*.22-z*.73)+.05*Math.sin(x*2.93+z*2.18);
    const color=base.clone().lerp(value>.53?light:shade,Math.abs(value-.53)*.64).lerp(dirt,Math.max(route*.93,other));
    tint.push(color.r,color.g,color.b);
    uv.setXY(i,x*.32,z*.32);
    pathTone.push(Math.max(route,other));
  }
  mesh.setAttribute("color",new T.Float32BufferAttribute(tint,3));
  mesh.setAttribute("pathTone",new T.Float32BufferAttribute(pathTone,1));
  mesh.computeVertexNormals();
  if(forgeHeat){
    const ground=new T.Mesh(mesh,forgeEarth(forgeHeat));
    ground.receiveShadow=true;
    ground.userData={geometry:true,material:true,groundContact:true};
    group.add(ground);
    return;
  }
  const {moss,soil,stone}=forestTextures();
  const rockFloor=["pier","market","jangyard","observatory"].includes(field.id);
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,bumpMap:rockFloor?stone:soil,bumpScale:.043});
  material.customProgramCacheKey=()=>"layered-earth";
  material.onBeforeCompile=shader=>{
    shader.uniforms.earthUnder={value:rockFloor?stone:moss};
    shader.uniforms.earthTrail={value:soil};
    shader.vertexShader="varying vec2 earthUV; varying float earthPath; attribute float pathTone;\n"+
      shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nearthUV=uv; earthPath=pathTone;");
    shader.fragmentShader="varying vec2 earthUV; varying float earthPath; uniform sampler2D earthUnder,earthTrail;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 uvGround=earthUV+vec2(.13*sin(earthUV.y*.79),.091*cos(earthUV.x*.84));
        vec3 under=texture2D(earthUnder,uvGround).rgb;
        vec3 dirt=texture2D(earthTrail,uvGround*1.27).rgb;
        vec3 land=mix(under*1.21,dirt,smoothstep(.11,.91,earthPath));
        float grainColor=dot(land,vec3(.29,.57,.14));
        diffuseColor.rgb*=mix(.68,1.31,smoothstep(.07,.34,grainColor));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.56+land*.64,.45);`);
  };
  const ground=new T.Mesh(mesh,material);
  ground.receiveShadow=true;
  ground.userData={geometry:true,material:true,groundContact:true};
  group.add(ground);
}

export function water(group,x,y,z,w,d,palette) {
  const geom=new T.CircleGeometry(.5,64);
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0}, base:{value:new T.Color(palette[0])},foam:{value:new T.Color(palette[1])}},
    polygonOffset:true,polygonOffsetFactor:-3,
    vertexShader:"varying vec2 t; varying vec3 pWorld; void main(){t=uv;vec4 p=modelMatrix*vec4(position,1.);pWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader:[
      "uniform float time;uniform vec3 base;uniform vec3 foam;varying vec2 t;varying vec3 pWorld;",
      "void main(){vec2 p=pWorld.xz;float wave=sin(p.x*1.16+p.y*2.2+sin(p.x*2.0-time*.62)*.62-time*1.2);",
      "float ruffle=cos(p.x*5.7-p.y*2.11+time*1.43),fold=sin(p.x*2.6+p.y*7.98-time*.63);",
      "vec3 n=normalize(vec3(.071*wave+.041*ruffle,1.,.061*fold-.034*wave));vec3 view=normalize(cameraPosition-pWorld);",
      "float fresnel=pow(1.-abs(dot(n,view)),3.8);vec3 r=reflect(-view,n);",
      "float peaks=smoothstep(.62,1.0,wave*ruffle)*smoothstep(.27,.70,sin(p.x*1.84-p.y*.52+time*.69));",
      "float distanceToEdge=distance(t,vec2(.5));float edges=smoothstep(.458,.506,distanceToEdge+wave*.008);",
      "float lace=smoothstep(.51,.94,fold*wave)*smoothstep(.397,.50,distanceToEdge);",
      "float specular=pow(max(.0,dot(r,normalize(vec3(-.41,.69,-.51)))),38.);",
      "vec3 c=mix(base,foam,.21+fresnel*.53+peaks*.23+edges*.15);c+=foam*lace*.18+vec3(.81,.72,.54)*specular*.72;gl_FragColor=vec4(c,1.);",
      "#include <tonemapping_fragment>",
      "#include <colorspace_fragment>",
      "}"
    ].join("\n")
  });
  const mesh=new T.Mesh(geom,material);
  mesh.position.set(x,y,z);
  mesh.rotation.x=-PI/2;
  mesh.scale.set(w,d,1);
  mesh.userData={geometry:true,material:true};
  group.add(mesh);
  return material.uniforms.time;
}

function architecture(add,field,art,x,z,type,scale=1) {
  const base=heightAt(field,x,z), width=3.42*scale;
  const post="#75473b",cream="#e5cfa0";
  const roof=type==="forge"?"#895047":type==="stall"?"#a04f62":"#3c6270";
  const call=(shape,sx,y,sz,w,h,d,color,options)=>add(shape,x+sx*scale,base+y*scale,z+sz*scale,w*scale,h*scale,d*scale,color,options);
  const box=(sx,y,sz,w,h,d,color,finish="wood")=>call("box",sx,y,sz,w,h,d,color,{finish});
  box(0,.21,0,3.70,.43,3.33,"#928471","stone");
  if(type==="stall") {
    for(const dx of [-1.52,1.52]) for(const dz of [-1.04,1.04]) box(dx,1.31,dz,.13,2.32,.14,post);
    box(0,1.06,.42,3.42,.16,1.33,post);
    box(0,.60,.57,2.99,.89,.94,"#a57353");
    for(let i=0;i<8;i++) {
      const stripe=i%2?"#ecc885":roof;
      call("box",(i-3.5)*.45,2.30,.17,.452,.11,2.92,stripe,{pitch:-.15,finish:"fabric"});
      call("box",(i-3.5)*.45,2.07,1.60,.436,.23,.052,stripe,{finish:"fabric"});
    }
    for(const dx of [-1.02,-.36,.33,.98]) call("bowl",dx,1.22,.51,.46,.20,.43,"#c77f55",{finish:"stone"});
    return;
  }
  box(0,1.17,0,3.42,1.96,2.85,cream,"stone");
  for(const dx of [-1.65,-.54,.54,1.65]) box(dx,1.22,1.465,.115,1.95,.13,post);
  box(0,.43,1.463,3.51,.18,.13,post);
  box(0,1.99,1.47,3.56,.21,.18,post);
  for(const dx of [-.98,.96]) {
    box(dx,1.32,1.492,.69,.75,.094,"#564b45");
    box(dx,1.34,1.551,.54,.58,.031,"#eec486","glow");
    box(dx,1.34,1.578,.045,.59,.038,post);
    box(dx,1.34,1.581,.56,.041,.043,post);
  }
  box(0,.99,1.484,.79,1.21,.12,"#795044");
  box(.21,1.02,1.563,.061,.072,.052,"#e1b571","metal");
  for(const s of [-1,1]) {
    call("box",0,2.38,s*.82,4.12,.16,2.0,roof,{pitch:s*.46,finish:"stone"});
    call("box",0,2.032,s*1.69,4.27,.13,.21,"#487484",{finish:"stone"});
    for(let i=0;i<18;i++) {
      call("rail",(i-8.5)*.22,2.38,s*.87,.062,1.93,.058,i%2?roof:"#739998",{pitch:PI/2+s*.46,finish:"stone"});
    }
  }
  call("rail",0,2.85,0,.19,width*1.20/scale,.16,"#263e4e",{tilt:PI/2,finish:"stone"});
  if(type==="forge") {
    box(.95,3.22,-.46,.63,2.48,.58,"#783f3a","stone");
    box(.95,4.48,-.46,.82,.19,.74,"#4f3841","stone");
    box(.95,4.61,-.46,.59,.09,.53,"#df9a5f","glow");
  }
}

function tree(add,field,art,x,z,size,color,style,twist) {
  const base=heightAt(field,x,z);
  add("trunk",x,base+size*.32,z,size*.218,size*.69,size*.23,"#775244",{finish:"wood",tilt:.07});
  if(style==="fir") {
    for(let i=0;i<4;i++) {
      const factor=1-i*.164;
      add("cone",x+Math.sin(twist+i)*.08,base+size*(.55+i*.154),z,size*factor,size*.57,size*factor,i===0?color:field.trees,{turn:twist+i*.38});
    }
  } else {
    for(let i=0;i<8;i++) {
      const a=i*2.399+twist;
      const radius=i===0?.01:size*(i%2?.21:.29);
      const h=base+size*(.71+(i%3)*.086);
      add(i%3===0?"orb":"rock",x+Math.cos(a)*radius,h,z+Math.sin(a)*radius,size*.63,size*.59,size*.62,i%3===0?art.ground:color,{turn:a});
    }
  }
}

function lamp(add, field, art, x,z,y=heightAt(field,x,z),h=1.46) {
  add("trunk",x,y+h*.46,z,.13,h*.92,.13,"#7a5743",{finish:"wood"});
  add("box",x,y+h-.19,z,.45,.34,.45,"#7c5642",{finish:"wood"});
  add("box",x,y+h-.16,z,.367,.23,.368,art.sun,{finish:"glow",shadow:false});
  add("roof",x,y+h+.066,z,.48,.29,.48,"#664e4e",{turn:PI*.25});
  return [[x,y,z,.065,.065,h*.94],[x,y+h-.37,z,.29,.29,.59]];
}

function foregroundLamp(root,field,art,x,z) {
  const group=joint(root),surfaces=[];
  const boxes=lamp((shape,x,y,z,w,h,d,color,settings)=>{
    const mesh=put(group,shape,x,y,z,w,h,d,color,{...settings,cast:settings?.shadow!==false});
    mesh.material=mesh.material.clone();
    mesh.material.transparent=true;
    mesh.userData.material=true;
    surfaces.push(mesh.material);
  },field,art,x,z);
  let opacity=1;
  const prop={
    boxes,
    setCovered(covered,dt){
      opacity=covered?.09:blend(opacity,1,Math.min(1,dt*7));
      if(opacity>.993)opacity=1;
      for(const material of surfaces){
        material.opacity=opacity;
        material.depthWrite=opacity===1;
      }
    }
  };
  for(const box of boxes)box.push(prop);
  return prop;
}

function petals(add,field, x,z,rand,color,count=9) {
  for(let i=0;i<count;i++) {
    const dx=(rand()-.5)*2.3,dz=(rand()-.5)*2.1;
    const y=heightAt(field,x+dx,z+dz), h=.13+rand()*.37;
    add("trunk",x+dx,y+h*.5,z+dz,.035,h,.03,"#4f704a",{shadow:false});
    add("sphere",x+dx,y+h,z+dz,.19,.092,.17,color,{shadow:false});
  }
}

export function outdoor(root,field,art) {
  const batch=batches(root,undefined,16);
  const add=batch.add;
  const rand=seeded(field.name.charCodeAt(0)*117);
  const grass=art.grass??["#94ac66","#70944e","#5e8b50","#85a85d"];
  const randColor=() => grass[(rand()*grass.length)|0];
  const waterClocks=[];
  const obstacles=[];
  const foreground=[];
  const cameraProps=[];
  const landmarks=[];
  const gorge=field.id==="valley"?buildRiverGorge(root,(x,z)=>heightAt(field,x,z)):null;
  const kiln=field.id==="forge"?forgeCourt(root,(x,z)=>heightAt(field,x,z),field.boss):null;
  const district=kiln?forgeDistrict(root,(x,z)=>heightAt(field,x,z),field):null;
  const harbor=field.id==="pier"?pierCourt(root,(x,z)=>groundAt(field,x,z)):null;
  const lanternMarket=field.id==="market"?marketCourt(root,(x,z)=>heightAt(field,x,z),field.props.filter(([kind])=>kind==="stall")):null;
  const flowerCourt=field.id==="garden"?gardenCourt(root,(x,z)=>heightAt(field,x,z),field.boss,field.sealCount,
    field.props.filter(([kind])=>kind==="blossom")):null;
  if(gorge)waterClocks.push(gorge.time);
  if(kiln)waterClocks.push(kiln.time);
  if(harbor)waterClocks.push(harbor.time);
  if(lanternMarket)waterClocks.push(lanternMarket.time);
  if(flowerCourt)waterClocks.push(flowerCourt.time);
  earth(root,field,art,district?.heat);
  for(let i=0;i<32&&!art.night&&!harbor&&!district;i++) {
    const x=-72+i*4.8+rand()*3;
    const z=-40-rand()*27,h=6+rand()*16;
    const tint=i%2?"#5d7a77":"#698c85";
    add("orb",x,h*.09+heightAt(field,x,z)-2.4,z,14+rand()*18,h,13+rand()*9,tint,{turn:rand()*TAU,shadow:false});
  }
  for(let i=0;i<88&&!gorge;i++) {
    const x=(rand()<.5?-1:1)*(16+rand()*31),z=18-rand()*74;
    if(harbor&&(x>0||z<-18.7) || art.night&&z<-14) continue;
    if(field.id==="market"&&Math.abs(z)<22&&Math.abs(x)<26) continue;
    const size=1.9+rand()*4.8,twist=rand()*TAU;
    if(field.outlook?.entrance){
      const {site,pool,path}=field.outlook;
      if(Math.hypot(x-site[0],z-site[1])<10.25||trackDistance(x,z,path)<3.4||
        pool&&Math.hypot((x-pool.x)/pool.rx,(z-pool.z)/pool.rz)<1.85)continue;
    }
    if(field.outlook&&((field.id==="garden"&&x>23&&x<38&&z>-22&&z<1)||
      (field.id==="observatory"&&x>24&&x<39&&z>-22&&z<-7)))continue;
    tree(add,field,art,x,z,size,field.id==="garden"&&i%5===0?"#d393a8":field.trees,i%3===0?"fir":"oak",twist);
  }
  for(let i=0;i<2900;i++) {
    const x=(rand()-.5)*51,z=14-rand()*53;
    if(trailDistance(field,x,z)<2.33 || (kiln&&Math.hypot((x-field.boss.x)*.81,(z-field.boss.z)*.91)<4.87)
      || (harbor&&(x>6.9||z<-17.7||x>dock.left&&x<dock.right&&z>dock.far&&z<dock.near))
      || (lanternMarket&&Math.abs(x)<4.8&&z<-3.5)
      || (flowerCourt&&Math.hypot(x*.75,(z-field.boss.z)*1.12)<4.76)
      || (field.id==="observatory"&&(Math.abs(x)<9.1&&z<-15.3||Math.abs(x)<3.7&&z<-12.2))
      || field.props.some(([kind,px,pz,w,d])=>kind==="pond"&&Math.abs(x-px)<w*.53&&Math.abs(z-pz)<d*.53)) continue;
    const y=heightAt(field,x,z);
    const base=(field.id==="forest"?1.30:field.id==="market"?.61:1)*(.10+rand()*.43);
    add("dart",x,y,z,.36+rand()*.41,base,.90,randColor(),{turn:rand()*TAU,finish:"herb",shadow:false});
  }
  for(let i=0;i<129;i++) {
    const z=14-rand()*38,x=(rand()-.5)*5.6;
    if(rand()<.45 || (field.tier && trailDistance(field,x,z)>3.3)) continue;
    if(harbor&&(z<-17.7||z>dock.far&&z<dock.near))continue;
    if(field.id==="observatory"&&z<-12.2)continue;
    if(flowerCourt&&Math.hypot(x*.75,(z-field.boss.z)*1.12)<4.76)continue;
    const y=heightAt(field,x,z),c=rand();
    add("pebble",x,y-.022,z,.17+c*.35,.075+c*.064,.16+c*.36,art.stone,{turn:rand()*TAU,shadow:false});
  }
  for(const [kind,x,z,w,d] of field.props) {
    const base=heightAt(field,x,z);
    switch (kind) {
      case "house":case "forge":case "stall":
        if(!district&&(!lanternMarket||kind!=="stall"))architecture(add,field,art,x,z,kind);
        obstacles.push([x,base+.15,z,1.86,1.64,2.67]);
        break;
      case "tree":
        tree(add,field,art,x,z,3.8+rand()*1.6,field.trees,"oak",rand()*TAU);
        break;
      case "grove":
        if(gorge)break;
        for(let i=0;i<6;i++) tree(add,field,art,x+(rand()-.5)*4.4,z+(rand()-.5)*3.6,3.8+rand()*2.8,field.trees,
          field.id==="forest"&&i%2===0?"fir":"oak",rand()*TAU);
        break;
      case "rock":
        add("rock",x,base+.54,z,1.58,1.14,1.45,field.id==="forge"?"#926855":"#87958c",{turn:rand()*TAU,finish:"stone"});
        add("rock",x+.29,base+.13,z+.44,.62,.38,.63,art.ground,{turn:rand()*TAU});
        foreground.push([x,base+.08,z,.66,.64,.96]);
        break;
      case "pond":
        if(harbor||gorge)break;
        add("disk",x,base-.17,z,w+.74,.28,d+.71,"#a7aa7b",{finish:"stone"});
        waterClocks.push(water(root,x,base+.175,z,w,d,["#317584","#82bec2"]));
        break;
      case "lantern": {
        const prop=foregroundLamp(root,field,art,x,z);
        cameraProps.push(prop);foreground.push(...prop.boxes);
        break;
      }
      case "flowers": petals(add,field,x,z,rand,field.id==="garden"?"#f6b2bb":"#f2d890",16); break;
      case "mushrooms":
        for(let i=0;i<8;i++) {
          const X=x+(rand()-.5)*2.6,Z=z+(rand()-.5)*2.4;
          const y=heightAt(field,X,Z),size=.18+rand()*.64;
          add("trunk",X,y+size*.33,Z,size*.26,size*.68,size*.26,"#d8bd92");
          add("sphere",X,y+size*.66,Z,size,size*.45,size,i%2?"#b86e83":"#b77d65");
        }
        break;
      case "pier":
        for(let i=0;i<10;i++) add("box",x,base+.18,z+(i-4.5)*.38,3.65,.19,.35,i%2?"#a87757":"#ca9d69",{finish:"wood"});
        for(const side of [-1,1]) for(const offset of [-1.7,1.7]) add("trunk",x+side*1.68,base+.28,z+offset,.26,.82,.25,"#735c4c",{finish:"wood"});
        break;
      case "garden":
        add("box",x,base+.11,z,2.70,.22,2.46,"#936c55",{finish:"wood"});
        for(let row=0;row<3;row++) petals(add,field,x,z+(row-1)*.54,rand,["#f5ac81","#c8d58a","#d48da4"][row],9);
        break;
      case "fence":
        for(let i=0;i<4;i++) add("box",x+(i-1.5)*.78,base+.40,z,.14,.89,.16,"#805e4c",{finish:"wood"});
        for(let i=0;i<4;i++)foreground.push([x+(i-1.5)*.78,base,z,.072,.084,.85]);
        add("box",x,base+.51,z,2.72,.11,.13,"#ab825d",{finish:"wood"});
        foreground.push([x,base+.455,z,1.36,.066,.11]);
        break;
      case "ridgeGrass":
        for(let i=0;i<52;i++) {
          const px=x+(rand()-.5)*6, pz=z+(rand()-.5)*3.5;
          add("dart",px,heightAt(field,px,pz),pz,.43,.45+rand()*.76,.63,randColor(),{finish:"herb",turn:rand()*TAU,shadow:false});
        }
        break;
      case "ridgeCliff":
        for(let i=0;i<7;i++) {
          const px=x+(i-3)*.84,pz=z+(rand()-.5)*4,size=2+rand()*3.4;
          add("rock",px,heightAt(field,px,pz)+size*.27,pz,1.9+rand()*1.5,size,2.2,field.id==="observatory"?"#596e89":"#8a7c76",{turn:rand()*TAU,finish:"stone"});
        }
        break;
      case "ridgeArch":
        for(const side of [-1,1]) {
          add("box",x+side*2.3,base+.29,z,1.0,.58,1.04,"#a99a91",{finish:"stone"});
          add("trunk",x+side*2.3,base+1.86,z,.50,3.3,.5,"#724f47",{finish:"wood"});
          lamp(add,field,art,x+side*3.5,z+.75);
        }
        add("box",x,base+3.38,z,5.43,.45,.57,"#754d46",{finish:"wood"});
        add("roof",x,base+3.80,z,5.52,.57,1.69,"#46636e",{finish:"stone"});
        add("jewel",x,base+2.90,z,.33,.43,.33,"#ffd292",{finish:"glow",shadow:false});
        break;
      case "jarCourt":
        add("disk",x,base+.06,z,5.3,.16,4.0,"#9a7774",{finish:"stone"});
        for(let i=0;i<7;i++) {
          const angle=i*.89, size=i===0?1.05:.54+rand()*.45;
          const px=x+Math.cos(angle)*(i===0?0:1.8),pz=z+Math.sin(angle)*(i===0?0:1.48);
          const h=heightAt(field,px,pz)+.15;
          add("sphere",px,h+size*.48,pz,size,size*.9,size,i%2?"#885944":"#664a5c",{finish:"stone"});
          add("disk",px,h+size*.86,pz,size*.64,size*.115,size*.64,"#b58063",{finish:"metal"});
          add("disk",px,h+size*.96,pz,size*.82,size*.09,size*.82,"#805347",{finish:"stone"});
          if(i===0) add("jewel",px,h+.57,pz+.53,.16,.22,.047,"#f2ca9e",{finish:"glow",shadow:false});
        }
        break;
      case "starPlinth":
        add("disk",x,base+.16,z,2.65,.32,2.65,"#61778b",{finish:"stone"});
        add("disk",x,base+.33,z,1.75,.13,1.75,"#92aebe",{finish:"metal"});
        add("trunk",x,base+.59,z,.4,.52,.4,"#485c78",{finish:"stone"});
        add("jewel",x,base+1.03,z,.3,.49,.3,"#b2ddee",{finish:"glow",shadow:false});
        break;
      case "crate":
        add("box",x,base+.33,z,.89,.66,.72,"#b7875b",{finish:"wood",turn:.14});
        for(const offset of [-.27,.26]) add("box",x+offset,base+.34,z+.37,.08,.61,.051,"#d9ae73",{finish:"wood",turn:.14});
        foreground.push([x,base,z,.49,.41,.66]);
        break;
    }
  }
  if(field.id==="forge") {
    for(const vent of field.steam) {
      add("box",0,heightAt(field,0,vent.z)+.025,vent.z,4.51,.10,.61,"#686461",{finish:"metal"});
      for(let i=0;i<13;i++) add("box",(i-6)*.33,.129,vent.z,.118,.075,.50,"#a5927a",{finish:"metal"});
      landmarks.push({kind:"steam",x:vent.x,z:vent.z,y:heightAt(field,vent.x,vent.z)});
    }
  } else if(field.id==="ridge") {
    for(let i=0;i<12;i++) {
      const x=(i-5.5)*1.62,z=-.7+Math.sin(i*.7)*.22;
      add("box",x,heightAt(field,x,z),z,1.19,.09,.24,"#a87c65",{finish:"wood",turn:(i%3-1)*.17});
    }
    for(const x of [-10.6,10.6]) foreground.push(...lamp(add,field,art,x,-.39));
  }
  batch.flush();
  const forgeUpdate=kiln?(quality,scale,frame)=>{kiln.update(quality);district.update(quality,scale,frame);}:null;
  return { waterClocks, obstacles, duelObstacles:[...obstacles,...foreground],cameraProps,landmarks,rooms:kiln?.rooms??flowerCourt?.rooms,surface:kiln?.surface??flowerCourt?.surface,gorge,harbor,forgeDistrict:district,forgeCourt:kiln,
    dispose:gorge?.dispose??lanternMarket?.dispose,update:gorge?.update??forgeUpdate??harbor?.update??lanternMarket?.update??flowerCourt?.update,
    get gardenBlooms(){return flowerCourt?.blooms;},get gardenCourt(){return flowerCourt?.report;},
    marketWind:lanternMarket?.react,gardenWind:flowerCourt?.react,get market(){return lanternMarket?.report;} };
}

export function palace(root,layout,art,arena) {
  const {add,flush}=batches(root,undefined,arena?0:13);
  layout((shape,x,y,z,sx,sy,sz,color,turn=0)=>{
    const finish=shape==="box"||shape==="trunk"||shape==="disk"?"stone":"paint";
    add(shape,x,y,z,sx,sy,sz,color,{turn,finish,shadow:y>.33});
  },arena);
  const waterClocks=[];
  if (!arena) waterClocks.push(water(root,0,-1.57,0,89,85,["#294c63","#719baf"]));
  for (const x of [-1,1]) {
    if(arena) {
      palaceMarble(root);
      lamp(add,{id:"castle"},art,x*5.75,-4.85,.22,1.19);
      add("box",x*13.05,3.8,-2.05,.62,7.62,13.65,"#495d68",{finish:"stone"});
      add("box",x*12.673,.30,-2.05,.25,.50,13.71,"#708a85",{finish:"stone"});
      add("box",x*12.662,6.47,-2.05,.39,.21,13.71,"#9d9374",{finish:"stone"});
      for(let i=0;i<3;i++) {
        const z=1.8-i*3.76;
        add("trunk",x*12.38,2.77,z,.81,5.29,.83,"#a6ada1",{finish:"stone"});
        add("box",x*12.38,.24,z,1.14,.43,1.14,"#847f69",{finish:"stone"});
        add("box",x*12.38,5.45,z,1.22,.22,1.22,"#c7ad7f",{finish:"stone"});
      }
    } else {
      for(const z of [7.04,-4.83,-13.28]) lamp(add,{id:"castle"},art,x*(z>0?3.25:z<-10?4.96:9.4),z,z<-10?.8:0);
    }
  }
  flush();
  return {waterClocks,obstacles:[],landmarks:[]};
}

export function cloudBank(group,seed,shade) {
  const rand=seeded(seed);
  const bank=joint(group);
  const paint=new T.MeshBasicMaterial({color:new T.Color(shade).lerp(new T.Color("#fff8e9"),.67),transparent:true,opacity:.50,depthWrite:false,fog:true});
  for(let i=0;i<27;i++) {
    const x=rand()*136-67,z=-36-rand()*48,y=10+rand()*12;
    for(let j=0;j<3;j++) put(bank,"orb",x+(j-1)*3.7,y+rand()*.9,z,4+rand()*7,1.0+rand()*1.28,3+rand()*4,paint,{cast:false,receive:false});
  }
  bank.userData.cleanup=()=>paint.dispose();
  return bank;
}
