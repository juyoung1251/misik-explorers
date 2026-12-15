import * as T from "three";
import { PI, TAU, clamp, blend, put, joint, mat, dropGroup, windClock } from "./visual.mjs";
import { ART, heightAt, dreamSky, outdoor, palace, cloudBank } from "./landscapes.mjs";
import { explorer, creature, vanish } from "./actors.mjs";
import { buildObservatory, COURT_FLOOR, COURT_Z } from "./observatory.mjs";
import { buildDewForest, DEW_ENCOUNTER_Z } from "./dew-forest.mjs";

const STEPS = ["auto","high","light"];
const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

function newGlass() {
  const material=new T.ShaderMaterial({
    uniforms:{map:{value:null}, lit:{value:0}},
    toneMapped:false,
    vertexShader:"varying vec2 square; void main(){ square=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader:[
      "uniform sampler2D map;uniform float lit; varying vec2 square;",
      "void main(){vec2 q=square-vec2(.5,.512);vec3 c=texture2D(map,q*.976+vec2(.5,.512)).rgb;",
      "float sector=floor(mod(atan(q.x,q.y)+6.807,6.283)/1.0471975);",
      "float petal=smoothstep(.15,.28,length(q));float glow=.83+lit*.035+petal*(-.11+.34*step(sector+.5,lit));",
      "gl_FragColor=vec4(c*glow,1.);",
      "#include <colorspace_fragment>",
      "}"
    ].join("\n")
  });
  const backing=new T.DataTexture(new Uint8Array([33,49,56,255]),1,1);
  backing.colorSpace=T.SRGBColorSpace;
  backing.needsUpdate=true;
  material.uniforms.map.value=backing;
  return {
    material, ready:false, queued:false,
    load(data) {
      if(this.queued || !data) return;
      this.queued=true;
      new T.TextureLoader().load(data, art=>{
        art.colorSpace=T.SRGBColorSpace;
        art.anisotropy=4;
        material.uniforms.map.value=art;
        backing.dispose();
        material.needsUpdate=true;
        this.ready=true;
      });
    }
  };
}

function effects(group) {
  const pieces=[];
  for(let i=0;i<55;i++) {
    const style=new T.MeshBasicMaterial({color:"#eed59d",toneMapped:false,transparent:true,opacity:1,depthWrite:false});
    const mesh=put(group,i<6?"ring":i<12?"orb":"jewel",0,0,0,1,1,1,style,{cast:false,receive:false});
    mesh.visible=false;
    pieces.push(mesh);
  }
  return {
    hide:()=>pieces.forEach(x=>{x.visible=false;}),
    draw(index,x,y,z,w,h,d,color,opacity,rotation=0) {
      const mesh=pieces[index];
      mesh.visible=opacity>0;
      mesh.position.set(x,y,z);
      mesh.scale.set(Math.max(.001,w),Math.max(.001,h),Math.max(.001,d));
      mesh.rotation.set(index<6?-PI/2:rotation*.34,rotation,rotation*.7);
      mesh.material.color.set(color);
      mesh.material.opacity=clamp(opacity,0,1);
    }
  };
}

function attackTrails(group) {
  const strands=[], points=29;
  for(let index=0;index<2;index++) {
    const geometry=new T.BufferGeometry();
    const position=new T.BufferAttribute(new Float32Array(points*6),3).setUsage(T.DynamicDrawUsage);
    const faces=[];
    for(let i=0;i<points-1;i++) {
      const p=i*2;faces.push(p,p+1,p+2,p+1,p+3,p+2);
    }
    geometry.setAttribute("position",position);geometry.setIndex(faces);
    const material=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,opacity:0,
      blending:T.AdditiveBlending,toneMapped:false});
    const mesh=new T.Mesh(geometry,material);
    mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3;
    group.add(mesh);strands.push({mesh,position});
  }
  return (effect,age,sx,sz,ex,ez,y,color,still)=>{
    const active=["water","double","ember"].includes(effect)&&!still;
    const span=Math.hypot(ex-sx,ez-sz)||1;
    for(let strand=0;strand<strands.length;strand++) {
      const {mesh,position}=strands[strand];
      const t=(age-.065-strand*.076)/.43;
      mesh.visible=active&&t>0&&t<1.47;
      if(!mesh.visible)continue;
      const head=clamp(t,0,1),tail=clamp(t-.49,0,1);
      const width=effect==="water"?.30:effect==="ember"?.18:.24;
      for(let i=0;i<points;i++) {
        const k=i/(points-1),q=blend(tail,head,k);
        const wave=Math.sin(q*TAU*(effect==="water"?1.4:2.1)+strand*PI);
        const side=wave*(effect==="water"?.51:effect==="double"?.69:.27)*Math.sin(q*PI);
        const dx=(ez-sz)/span*side,dz=-(ex-sx)/span*side;
        const height=y+1.04+Math.sin(q*PI)*(effect==="ember"?.54:strand?.40:.67);
        const spread=Math.sin(k*PI)**.73*width*(strand?.62:1)*.85;
        position.setXYZ(i*2,blend(sx,ex,q)+dx,height-spread,blend(sz,ez,q)+dz);
        position.setXYZ(i*2+1,blend(sx,ex,q)+dx+.14*spread,height+spread,blend(sz,ez,q)+dz);
      }
      position.needsUpdate=true;
      mesh.material.color.set(strand?"#ffe6b1":color);
      mesh.material.opacity=(strand?.65:.87)*(1-Math.max(0,t-1)/.47);
    }
  };
}

function picture(group, glass,x,y,z,size) {
  const frame=put(group,"window",x,y,z-.067,size*1.024,size*1.024,1,"#d4a771",{finish:"metal",cast:false});
  frame.material.depthWrite=true;
  const panel=put(group,"window",x,y,z,size,size,1,glass.material,{cast:false,receive:false});
  panel.material.polygonOffset=true;
  panel.material.polygonOffsetFactor=-1;
  return panel;
}

function matchingMotion(actor, x,z,dt) {
  const move=actor.previous?Math.hypot(x-actor.previous.x,z-actor.previous.z)/Math.max(.01,dt):0;
  actor.previous={x,z};
  return clamp(move/3.33,0,1);
}

export function createScene(canvas, worldData) {
  const {
    species,materialForStance,expeditionStance,lamps,castleLayout,castleHeight,glassData,starterIds
  }=worldData;
  const context=canvas.getContext("webgl2",{antialias:true,alpha:false,powerPreference:"high-performance"});
  if(!context) return null;
  const gl=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false,powerPreference:"high-performance"});
  gl.outputColorSpace=T.SRGBColorSpace;
  gl.toneMapping=T.ACESFilmicToneMapping;
  gl.toneMappingExposure=1.04;
  gl.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(53,1,.13,156);
  const horizon=new T.FogExp2("#cdd5b5",.016);
  scene.fog=horizon;
  const amb=new T.HemisphereLight("#d8dfef","#6d665c",1.6);
  const sunlight=new T.DirectionalLight("#fff1cb",2.62);
  const bounce=new T.DirectionalLight("#a4cde4",.57);
  bounce.position.set(8,4,-7);
  sunlight.castShadow=true;
  sunlight.shadow.camera.left=-18;
  sunlight.shadow.camera.right=18;
  sunlight.shadow.camera.top=18;
  sunlight.shadow.camera.bottom=-18;
  sunlight.shadow.camera.near=.6;
  sunlight.shadow.camera.far=77;
  sunlight.shadow.bias=-.00024;
  sunlight.shadow.normalBias=.035;
  sunlight.shadow.radius=2.2;
  const hue=new T.PointLight("#d3ac75",31,15,1.8);
  const impactLight=new T.PointLight("#f7dd9e",0,6,1.7);
  scene.add(amb,sunlight,sunlight.target,bounce,hue,impactLight);
  const glass=newGlass();
  const hero=explorer();
  const keeper=explorer("keeper");
  scene.add(hero.root,keeper.root);
  let friend,friendKey;
  let field,art,staticRoot,arenaRoot,sky,clouds,environment,arenaEnvironment,starCourt;
  let doorMeshes=[],markers=[],clocks=[],wildActors=new Map(),starterActors=[];
  let battleKey="", fightActors=[], duelDecks=[], duelTokens=[], footprints=[];
  let view,look,door=0,currentMode="",size=[0,0,0],drawIndex=0;
  let quality="auto",scaleFactor=1,avgInterval=.0165,overBudget=0,stableTime=0,shadowMode="";
  let lost=false;
  let onContextLost=null;
  const desired=vector(),focus=vector(),ray=new T.Ray(),collision=vector();
  const ambientParticles=new T.Group();
  const dust=new T.Group();
  const duelFx=effects(ambientParticles);
  const drawTrails=attackTrails(ambientParticles);
  scene.add(ambientParticles,dust);
  const dustMat=new T.MeshBasicMaterial({color:"#ffdab0",transparent:true,opacity:.64,depthWrite:false,toneMapped:false});
  const mistMat=new T.MeshBasicMaterial({color:"#dff1e4",transparent:true,opacity:.21,depthWrite:false});
  const pinMat=new T.MeshBasicMaterial({color:"#f1d196",toneMapped:false});
  const arenaGold=new T.MeshStandardMaterial({color:"#c2a478",roughness:.43,metalness:.52});
  const arenaCore=new T.MeshStandardMaterial({color:"#52635f",roughness:.6});
  const floorGlow=new T.MeshBasicMaterial({color:"#edd4a6",transparent:true,opacity:.55,depthWrite:false,toneMapped:false});
  const groundLamps=new Map();

  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    lost=true;
    onContextLost?.();
  });

  function qualitySet(next) {
    quality=STEPS.includes(next)?next:"auto";
    scaleFactor=quality==="light"?.72:1;
    avgInterval=.017; overBudget=0; stableTime=0;
    size=[0,0,0];
    shadowMode="";
  }

  function configureQuality() {
    const width=Math.max(1,canvas.clientWidth);
    const height=Math.max(1,canvas.clientHeight);
    const scaling=quality==="high"? Math.min(window.devicePixelRatio||1,1.20,2250/width) :
      quality==="light"?.72:Math.min(window.devicePixelRatio||1,1.07,1920/width)*scaleFactor;
    if(width!==size[0]||height!==size[1]||Math.abs(scaling-size[2])>.005) {
      size=[width,height,scaling];
      gl.setPixelRatio(scaling);
      gl.setSize(width,height,false);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
    }
    const shadow=quality==="light"||scaleFactor<.78?"off":quality==="high"?"high":"auto";
    if(shadow===shadowMode)return;
    shadowMode=shadow;
    gl.shadowMap.enabled=shadow!=="off";
    gl.shadowMap.autoUpdate=quality==="high";
    const resolution=shadow==="high"?1536:1024;
    if(sunlight.shadow.map) {
      sunlight.shadow.map.dispose();
      sunlight.shadow.map=null;
    }
    sunlight.shadow.mapSize.set(resolution,resolution);
    scene.traverse(o=>{
      if(o.isMesh && o.material && !Array.isArray(o.material)) o.material.needsUpdate=true;
    });
  }

  function calibrate(dt) {
    if(quality!=="auto"||document.hidden||!dt) return;
    avgInterval=blend(avgInterval,Math.min(dt,.055),.03);
    overBudget=avgInterval>.023?overBudget+dt:Math.max(0,overBudget-dt*2);
    stableTime=avgInterval<.018?stableTime+dt:0;
    if(overBudget>1.75&&scaleFactor>.66) {
      scaleFactor=Math.max(.66,scaleFactor-.11);
      overBudget=0;
    }
    if(stableTime>8&&scaleFactor<1) {
      scaleFactor=Math.min(1,scaleFactor+.06);
      stableTime=0;
    }
  }

  function fieldHeight(x,z) {
    return field.id==="castle"?castleHeight(z):heightAt(field,x,z);
  }

  function makeMarkers(root) {
    const entries=[];
    const interactive=field.points;
    for(const point of interactive) {
      if(point.kind==="keeper") continue;
      const node=joint(root,point.x,fieldHeight(point.x,point.z),point.z);
      const seal=point.kind==="seal";
      if(point.kind.toLowerCase().includes("chest")) {
        put(node,"box",0,.195,0,.76,.38,.52,"#9b5e47",{finish:"wood",turn:.23});
        put(node,"box",0,.407,0,.83,.14,.57,"#c49c6c",{finish:"wood",turn:.23});
        put(node,"box",0,.30,.28,.137,.125,.035,"#f3c77d",{finish:"metal"});
      } else if(point.kind==="portal") {
        for(const side of [-1,1]) put(node,"trunk",side*.55,.74,.025,.12,1.49,.13,"#7d503b",{finish:"wood"});
        put(node,"box",0,1.25,.02,1.37,.65,.105,"#906249",{finish:"wood"});
        put(node,"box",0,1.25,.09,1.20,.49,.038,"#ecce91",{finish:"fabric"});
        put(node,"roof",0,1.69,.045,1.17,.21,.52,"#548385",{finish:"stone",turn:PI/4});
      } else if(point.kind==="routeMark") {
        const tint=field.id==="ridge"?"#e4bd75":field.id==="jangyard"?"#f0af9e":"#a4dff4";
        put(node,"disk",0,.07,0,.84,.14,.84,"#baa18c",{finish:"stone",cast:false});
        if(field.id==="ridge") {
          for(const side of [-1,1]) put(node,"trunk",side*.30,.63,0,.085,1.21,.085,"#795743",{finish:"wood"});
          put(node,"box",0,1.17,0,.74,.10,.13,"#8a6351",{finish:"wood"});
          put(node,"bowl",0,.89,0,.32,.34,.32,tint,{finish:"metal",pitch:PI});
        }
      } else if (!seal) {
        put(node,"disk",0,.038,0,.63,.069,.61,"#c3ab7a",{finish:"stone",cast:false});
      }
      const ring=put(node,"ring",0,.079,0,seal?1.39:.67,seal?1.39:.67,.65,floorGlow,{pitch:-PI/2,cast:false,receive:false});
      const markerY=point.kind==="routeMark"?1.65:seal?1.21:point.kind==="portal"?1.98:.75;
      const gem=put(node,"jewel",0,markerY,0,seal?.31:.19,seal?.48:.28,.24,pinMat,{cast:false,receive:false});
      entries.push({node,gem,ring,point,baseY:gem.position.y});
    }
    return entries;
  }

  function setField(region) {
    leaveBattle();
    environment?.dispose?.();
    starCourt?.dispose();
    starCourt=null;
    field=region;
    art=ART[field.id];
    sky && dropGroup(sky);
    if(staticRoot) { clouds?.userData.cleanup?.();dropGroup(staticRoot); }
    if(arenaRoot) dropGroup(arenaRoot);
    for(const actor of wildActors.values()) vanish(actor);
    for(const actor of starterActors) vanish(actor);
    wildActors.clear(); startersClear(); fightActors=[];
    battleKey=""; doorMeshes=[]; duelDecks=[]; duelTokens=[]; footprints=[]; view=look=null;
    while(dust.children.length) dust.remove(dust.children[0]);
    staticRoot=joint(scene);
    arenaRoot=joint(scene);
    arenaRoot.visible=false;
    sky=dreamSky(art);
    scene.add(sky);
    clouds=null;
    if(field.id==="castle") {
      glass.load(glassData);
      environment=palace(staticRoot,castleLayout,art,false);
      arenaEnvironment=palace(arenaRoot,castleLayout,art,true);
      picture(staticRoot,glass,0,4.97,-18.247,5.81);
      picture(arenaRoot,glass,0,4.17,-7.707,5.81);
      for(const s of [-1,1]) {
        const gate=joint(staticRoot,s*1.32,0,-8.238);
        put(gate,"box",0,1.39,0,2.59,2.68,.30,"#263947",{finish:"wood"});
        put(gate,"box",0,1.39,.149,2.47,2.51,.112,"#9b8357",{finish:"metal"});
        put(gate,"box",0,1.39,.224,2.27,2.29,.089,"#394f5c",{finish:"wood"});
        for(const x of [-.77,-.37,.37,.77]) put(gate,"box",x,1.39,.278,.05,2.09,.035,"#b29360",{finish:"metal"});
        put(gate,"jewel",-s*.39,1.35,.30,.27,.31,.18,"#efd090",{finish:"metal"});
        doorMeshes.push(gate);
      }
      door=-1;
    } else {
      environment=field.id==="forest"?buildDewForest(staticRoot,field):outdoor(staticRoot,field,art);
      arenaEnvironment=null;
      if(field.id==="observatory") starCourt=buildObservatory(staticRoot,(x,z)=>heightAt(field,x,COURT_Z+z)-COURT_FLOOR);
      else if(field.id!=="forest") clouds=cloudBank(staticRoot,field.name.charCodeAt(0),art.horizon);
      for(const key of starterIds) {
        const starter=creature(key,species[key]);
        staticRoot.add(starter.root);
        starter.root.visible=false;
        starterActors.push(starter);
      }
    }
    clocks=[...environment.waterClocks,...(arenaEnvironment?.waterClocks??[])];
    markers=makeMarkers(staticRoot);
    for(let i=0;i<32;i++) put(dust,"jewel",0,0,0,.06,.09,.052,dustMat,{cast:false,receive:false});
    for(let i=0;i<18;i++) put(dust,"orb",0,0,0,.45,.55,.34,mistMat,{cast:false,receive:false}).visible=false;
    horizon.color.set(art.horizon);
    horizon.density=1/art.fog;
    amb.color.set(art.shade); amb.groundColor.set(field.id==="castle"?"#847667":field.id==="forest"?"#8c8259":"#6c7c62");amb.intensity=art.ambient;
    sunlight.color.set(art.sun);sunlight.intensity=art.light;
    bounce.color.set(art.shade);bounce.intensity=field.id==="castle"?.81:field.id==="forest"?.99:.61;
    setFieldLight();
    keeper.root.visible=field.id==="castle";
    gl.shadowMap.needsUpdate=true;
    groundLamps.clear();
  }

  function setFieldLight() {
    hue.color.set(field.id==="observatory"?"#a9c4ff":field.id==="forest"?"#ffda98":"#d3ac75");
    hue.intensity=field.id==="castle"?27:field.id==="jangyard"?31:field.id==="observatory"?22:field.id==="market"?16:field.id==="forest"?43:0;
    if(field.id==="forest") hue.position.set(-.83,3.68,-10.89);
    else hue.position.set(3.1,4.2,-8.0);
  }

  function startersClear() {
    starterActors=[];
  }

  function scenery(frame) {
    const t=frame.still?0:frame.time;
    windClock.value=t;
    environment.update?.(quality);
    clocks.forEach(clock=>{clock.value=t;});
    if(clouds) clouds.position.x=Math.sin(t*.036)*3.4;
    starCourt?.update(t,frame.battle?.expedition===field.id?frame.battle.seal:frame.routeStep,frame.still);
    if(field.id==="castle") {
      const open=Number(Boolean(frame.flags.inkSeal&&frame.flags.ivorySeal));
      door=door<0?open:blend(door,open,Math.min(1,frame.dt*3.8));
      for(let i=0;i<doorMeshes.length;i++) doorMeshes[i].position.x=(i?1:-1)*(1.32+door*2.69);
    }
    for(const {node,gem,ring,point,baseY} of markers) {
      const solved=point.seal&&frame.flags[point.seal+"Seal"];
      const bagged=point.kind==="ingredient"&&frame.flags.ingredient;
      const found=point.kind.toLowerCase().includes("chest")&&frame.flags["chest:"+field.id];
      node.visible=!bagged&&!found&&(!point.seal||!solved);
      const marked=point.kind==="routeMark"&&field.trail.sequence.indexOf(point.mark)<frame.routeStep;
      gem.visible=!marked;
      ring.visible=!marked;
      gem.position.y=baseY+Math.sin(t*2.8+point.x)*.10;
      gem.rotation.y=t*.72;
      ring.rotation.z=t*.15;
    }
    const inArena=field.id==="castle"&&frame.battle;
    const crosswind=field.id==="ridge"&&frame.gustActive&&!frame.battle;
    dustMat.color.set(field.id==="observatory"?"#bde8fb":"#ffdab0");
    for(let i=0;i<32;i++) {
      const mote=dust.children[i];
      mote.visible=quality!=="light"&&(!inArena||i<21)&&(field.id!=="forest"||i<10);
      const seed=i*2.399;
      const radius=inArena?5.2+(i%5)*.98:7+(i%3)*2.5;
      if(crosswind) {
        const drift=((t*7+i*1.618)%29)-14.5;
        mote.position.set(drift,.50+(i%6)*.24+fieldHeight(drift,0),-2.2+(i%11)*.32);
        mote.scale.set(.16+(i%4)*.022,.026,.033);
      } else {
        mote.position.set(frame.player.x+Math.cos(seed+t*.14)*radius,
          .46+(i%7)*.50+Math.sin(t*.82+seed)*.18,frame.player.z+Math.sin(seed+t*.13)*radius);
        mote.scale.setScalar(.033+(i%4)*.014);
      }
    }
    const activeVent=field.id==="forge"&&frame.steamActive;
    const waterfall=field.id==="valley";
    for(let i=0;i<18;i++) {
      const puff=dust.children[i+32];
      puff.visible=Boolean((activeVent||waterfall)&&!inArena);
      if(!puff.visible)continue;
      const a=(t*.49+i*.118)%1;
      if(waterfall) {
        puff.position.set(6.28+(i%6-2.5)*.28,.31+4.9*(1-a),-12.76+(i%4)*.18+a*.34);
        puff.scale.set(.40+a*.48,.97-a*.35,.39);
      } else {
        const vent=field.steam[i%2];
        puff.position.set(vent.x+(i%9-4)*.46+Math.sin(a*4+i)*.15,.21+a*2.3,vent.z+Math.cos(i+a*3)*.21);
        puff.scale.set(.25+a*.68,.26+a*.76,.24+a*.62);
      }
    }
    if(environment.landmarks.length) {
      if(waterfall&&!groundLamps.has("waterfall")) {
        const glassy=new T.MeshPhysicalMaterial({color:"#8fc7cf",transparent:true,opacity:.58,roughness:.21,metalness:.04,depthWrite:false});
        const sheet=put(staticRoot,"box",6.36,2.22,-13.18,2.31,5.02,.28,glassy,{cast:false});
        sheet.userData.material=true;
        groundLamps.set("waterfall",sheet);
      }
      if(waterfall) groundLamps.get("waterfall").material.opacity=.55+Math.sin(t*3.15)*.08;
    }
  }

  function setFriend(key) {
    if(friendKey===key) return;
    if(friend) vanish(friend);
    friendKey=key;
    friend=key ? creature(key,species[key]) : null;
    if(friend) scene.add(friend.root);
  }

  function worldActors(frame) {
    const {player,story,still,time,dt}=frame;
    hero.root.visible=true;
    hero.update({x:player.x,y:fieldHeight(player.x,player.z),z:player.z,turn:player.turn,motion:matchingMotion(hero,player.x,player.z,dt),run:player.running,time,dt,still});
    if(keeper.root.visible) keeper.update({x:2.75,y:0,z:6.25,turn:PI+clamp((player.x-2.75)*.33,-.63,.63),time,dt,still});
    if(friend) {
      const c=frame.friend;
      friend.root.visible=!frame.intro;
      friend.update({x:c.x,y:fieldHeight(c.x,c.z),z:c.z,turn:player.turn,motion:matchingMotion(friend,c.x,c.z,dt),time,dt,still,run:player.running,scale:.78,level:c.level});
    }
    for(let i=0;i<starterActors.length;i++) {
      const actor=starterActors[i];
      actor.root.visible=Boolean(frame.intro);
      if(frame.intro) actor.update({x:(i-1)*2.03,y:0,z:2.12-(i===1?.31:0),turn:PI+.11*(i-1),time,dt,still,scale:1.12});
    }
    for(const wild of frame.wild) {
      if(!wildActors.has(wild.id)) {
        const actor=creature(wild.key,species[wild.key]);
        staticRoot.add(actor.root);
        wildActors.set(wild.id,actor);
      }
      const actor=wildActors.get(wild.id);
      actor.root.visible=wild.visible && !frame.battle;
      if(!actor.root.visible) continue;
      const motion=matchingMotion(actor,wild.x,wild.z,dt);
      actor.update({x:wild.x,y:fieldHeight(wild.x,wild.z),z:wild.z,turn:story==="challenge"&&wild.guardian?PI:wild.turn,
        motion,time,dt,still,scale:wild.guardian?1.24:.84});
    }
    for(let i=0;i<frame.footprints.length;i++) {
      if(!footprints[i]) footprints.push(put(staticRoot,"disk",0,0,0,1,1,1,mat("#a39167"),{cast:false,receive:true}));
      const step=frame.footprints[i],track=footprints[i];
      const a=1-(frame.time-step.time)/3.5;
      track.visible=a>.09&&field.id!=="castle";
      const side=i%2?.10:-.10;
      track.position.set(step.x+Math.cos(step.turn)*side,fieldHeight(step.x,step.z)+.033,step.z+Math.sin(step.turn)*side);
      track.rotation.y=step.turn;
      track.scale.set(.19*a,.006,.29*a);
    }
    for(let i=frame.footprints.length;i<footprints.length;i++) footprints[i].visible=false;
  }

  function setupBattle(fight) {
    for(const actor of fightActors) vanish(actor);
    fightActors=[creature(friendKey,species[friendKey]),creature(fight.enemy,species[fight.enemy])];
    if(duelDecks.length) {
      [...duelDecks,...duelTokens].forEach(mesh=>mesh.removeFromParent());
    }
    duelDecks=[];
    duelTokens=[];
    const naturalStage=fight.expedition==="observatory"||field.id==="forest";
    for(let i=0;i<2&&!naturalStage;i++) {
      const plate=joint(scene);
      put(plate,"disk",0,.039,0,3.97,.09,2.91,arenaGold,{cast:false});
      put(plate,"disk",0,.096,0,3.82,.06,2.74,arenaCore,{cast:false});
      put(plate,"ring",0,.128,0,3.47,2.41,.66,arenaGold,{pitch:-PI/2,cast:false});
      duelDecks.push(plate);
    }
    for(const actor of fightActors) scene.add(actor.root);
    if(fight.castle) for(let i=0;i<6;i++) {
      const stand=joint(scene);
      put(stand,"disk",0,.09,0,.54,.16,.54,arenaGold,{cast:false});
      const jewel=put(stand,"jewel",0,.43,0,.19,.36,.19,new T.MeshStandardMaterial({color:lamps[i],roughness:.30,metalness:.37}),{cast:false});
      jewel.userData.material=true;
      stand.userData.jewel=jewel;
      duelTokens.push(stand);
    }
  }

  function leaveBattle() {
    if(!battleKey) return;
    battleKey="";
    fightActors.forEach(vanish);
    [...duelDecks,...duelTokens].forEach(dropGroup);
    fightActors=[];duelDecks=[];duelTokens=[];
    duelFx.hide();
    drawTrails(null,1,0,0,0,0,0,"#ffffff",true);
    impactLight.intensity=0;
  }

  function battleFx(frame,y,ax,az,bx,bz,age) {
    duelFx.hide();
    impactLight.intensity=0;
    drawTrails(null,1,0,0,0,0,0,"#ffffff",true);
    if(!frame.fx||age>=1||frame.fx.effect==="miss") return;
    const {side,effect,color}=frame.fx;
    const element=frame.fx.element??effect;
    const tint=frame.fx.element==="water"?"#8adeff":frame.fx.element==="double"?"#c5f379":frame.fx.element==="ember"?"#ff9860":color;
    const self=effect==="heal"||effect==="stanceShift";
    const hostile=side==="enemy";
    const startX=hostile?bx:ax,startZ=hostile?bz:az;
    const endX=self?startX:hostile?ax:bx, endZ=self?startZ:hostile?az:bz;
    const projectile=["water","ivoryArc","double","ember","hit","break","sealPulse","recruit"].includes(element);
    const active=yieldAt(age,.19,.43);
    const bloom=frame.still?.85:0;
    drawTrails(element,age,startX,startZ,endX,endZ,y,tint,frame.still);
    if(projectile&&!frame.still) {
      const count=element==="double"?12:element==="water"?10:element==="recruit"?8:13;
      for(let i=0;i<count;i++) {
        const delay=(element==="double"&&i>5?.18:0)+(i%6)*.031;
        const t=clamp((age-delay)/.39,0,1);
        if(t<=0||t>=1)continue;
        const x=blend(startX,endX,t), z=blend(startZ,endZ,t),skew=Math.sin(i*1.35+t*5.2);
        const h=1.07+Math.sin(t*PI)*(.40+(i%4)*.12);
        const radius=(element==="ember"?.34:.25)*(1-i*.027);
        duelFx.draw(i+12,x,y+h+skew*.07,z+skew*.13,radius, radius*(element==="ivoryArc"?3.32:1.30),radius,
          i%3===0?"#fff5da":tint,.93,(t+i)*.44);
      }
    }
    if(effect==="glassFall"&&!frame.still) for(let i=0;i<14;i++) {
      const a=i*2.399,t=clamp((age-i*.014)*2.24,0,1);
      if(t>0&&t<1)duelFx.draw(13+i,endX+Math.cos(a)*(1.29-t*.44),y+3.36-t*2.84,endZ+Math.sin(a),
        .17,.49,.18,i%2?color:"#fff3c8",.92,t*4.2);
    }
    const pulse=effect==="inkWave"||effect==="stanceShift"?age:Math.max(0,(age-.24)/.76);
    if(pulse===0&&!self)return;
    const power=(1-pulse*.94)*.84;
    if(!frame.still) {
      impactLight.color.set(tint);
      impactLight.intensity=active*54;
      impactLight.position.set(endX,y+1.03,endZ);
    }
    for(let i=0;i<3;i++) {
      const radius=Math.max(.12,bloom+(pulse-i*.13)*(effect==="inkWave"?4.63:3.4));
      if(radius>.18) duelFx.draw(i,endX,y+.176+i*.022,endZ,radius,radius*.79,.56,color,power,age*.17);
    }
    for(let i=0;i<18;i++) {
      const a=i*2.399+age*.35;
      const r=.18+(pulse+bloom*.1)*(i%3*.19+1.72);
      duelFx.draw(32+i,endX+Math.cos(a)*r,y+.36+active*.48+(i%5)*.17,endZ+Math.sin(a)*r,
        .13*power,.24*power,.16*power,i%4?"#fff0cb":color,power,a);
    }
  }

  function battleActors(frame) {
    const f=frame.battle;
    const fightId=f.spawn+":"+f.origin.x+":"+f.origin.z;
    if(battleKey!==fightId) { leaveBattle();setupBattle(f);battleKey=fightId; }
    for(const actor of wildActors.values()) actor.root.visible=false;
    if(friend) friend.root.visible=false;
    const arena=field.id==="castle";
    const observatory=f.expedition==="observatory";
    const forest=field.id==="forest"&&f.guardian;
    const x=observatory||forest?0:f.origin.x,z=observatory?COURT_Z:forest?DEW_ENCOUNTER_Z:f.origin.z;
    const age=clamp((frame.time-(frame.fx?.time??-3))/.98,0,1);
    const effect=frame.fx?.effect;
    const offensive=frame.fx&&!["heal","miss","stanceShift","recruit"].includes(effect);
    const lunge=offensive&&!frame.still?Math.sin(Math.min(1,age*1.85)*PI):0;
    const hit=offensive?yieldAt(age,.30,.52):0;
    const hostile=frame.fx?.side==="enemy";
    const castleStage=f.castle?Math.min(2,Math.floor(f.seal/2)):0;
    const ground=arena?0:observatory?COURT_FLOOR:Math.max(.11,fieldHeight(x-2,z+.84),fieldHeight(x+2.66,z-1.27));
    const ax=x-(observatory?2.43:forest?2.04:2.15),az=z+(observatory?.93:forest?.91:.78);
    const bx=x+(observatory?2.81:forest?2.30:2.65),bz=z-(observatory?1.06:forest?.94:1.37);
    const feet=ground+(observatory?.056:.136);
    const step=lunge*(hostile?.70:.99);
    const movedA=ax+(hostile?0:step),movedB=bx-(hostile?step:0);
    const arcA=az-(hostile?0:step*.44),arcB=bz+(hostile?step*.39:0);
    duelDecks[0]?.position.set(ax,ground,az);
    duelDecks[1]?.position.set(bx,ground,bz);
    const natural=field.id==="forest";
    const footA=natural?fieldHeight(movedA,arcA)+.024:feet, footB=natural?fieldHeight(movedB,arcB)+.024:feet;
    fightActors[0].update({x:movedA,y:footA,z:arcA,turn:forest?-1.68:-1.14,scale:observatory||forest?1.45:1.25,level:frame.friend?.level??1,time:frame.time,dt:frame.dt,still:frame.still,
      jump:hostile?0:lunge*.28,strike:hostile?0:lunge,hurt:hostile?hit:0});
    fightActors[1].update({x:movedB,y:footB,z:arcB,turn:observatory?2.02:forest?2.15:1.95,scale:observatory?1.59:forest?1.39:f.castle?1.50:f.guardian?1.40:1.20,time:frame.time,dt:frame.dt,still:frame.still,
      jump:hostile?lunge*.26:0,strike:hostile?lunge:0,hurt:hostile?0:hit,stage:castleStage});
    hero.root.visible=!arena;
    if(!arena) {
      const hx=x-(observatory?4.32:forest?3.73:4.05),hz=z+(observatory?2.55:forest?2.17:1.68);
      hero.update({x:hx,y:observatory?feet:fieldHeight(hx,hz),z:hz,turn:-1.11,motion:0,time:frame.time,dt:frame.dt,still:frame.still});
    }
    for(let i=0;i<duelTokens.length;i++) {
      const a=i*TAU/6+.50;
      const activated=i<f.seal;
      const token=duelTokens[i],gem=token.userData.jewel;
      token.position.set(x+Math.sin(a)*4.35,.04,z-.28+Math.cos(a)*3.14);
      gem.position.y=.37+(activated?.21:.08)+(frame.still?0:Math.sin(frame.time*2.81+i)*.063);
      gem.rotation.y=frame.time*.82+i;
      gem.material.emissive.set(lamps[i]);
      gem.material.emissiveIntensity=activated?.79:i===f.seal?.20:0;
    }
    if(f.castle) {
      const stance=materialForStance(f.seal);
      hue.position.set(x+.7,4.2,z-3.9);
      hue.color.set(stance.ink);
      hue.intensity=32+f.seal*6+(effect==="sealPulse"?hit*29:0);
      glass.material.uniforms.lit.value=f.seal;
    } else if(f.expedition) {
      const stance=expeditionStance(f.expedition,f.seal);
      hue.position.set(bx-.2,feet+2.5,bz+.08);
      hue.color.set(stance.ink);
      hue.intensity=25+f.seal*3+hit*15;
    }
    battleFx(frame,ground,movedA,arcA,movedB,arcB,age);
    return { castleStage,hit,observatory,forest };
  }

  function cameraFrame(frame,isDuel) {
    const player=frame.player;
    const {x,z}=frame.battle?.origin??player;
    const portrait=camera.aspect<(frame.battle?1.28:.84);
    const y=fieldHeight(player.x,player.z);
    const angle=frame.cameraYaw;
    const castle=field.id==="castle";
    const mode=frame.battle?"battle":frame.story?frame.story:frame.intro?"intro":"field";
    const changed=mode!==currentMode;
    currentMode=mode;
    const desiredFov=isDuel?.forest?(portrait?53:43):isDuel?.observatory?(portrait?53:40):portrait?58:mode==="battle"?43:mode==="field"?55:49;
    if(Math.abs(camera.fov-desiredFov)>.10) {
      camera.fov=blend(camera.fov,desiredFov,Math.min(1,frame.dt*5));
      camera.updateProjectionMatrix();
    }
    if(isDuel?.observatory) {
      const wobble=frame.still?0:isDuel.hit*.08*Math.sin(frame.time*84);
      const drift=frame.still?0:Math.sin(frame.time*.43)*.14;
      desired.set(-2.55+drift+wobble,COURT_FLOOR+(portrait?5.24:4.18),COURT_Z+(portrait?11.45:9.53));
      focus.set(.02+wobble,COURT_FLOOR+(portrait?1.77:2.15),COURT_Z-1.26);
    } else if(isDuel?.forest) {
      const wobble=frame.still?0:isDuel.hit*.067*Math.sin(frame.time*84);
      desired.set(-1.74+wobble,portrait?3.96:3.01,DEW_ENCOUNTER_Z+(portrait?9.60:7.41));
      focus.set(.13+wobble,portrait?1.26:1.64,DEW_ENCOUNTER_Z-1.28);
    } else if(frame.battle) {
      const stage=isDuel?.castleStage??0;
      const wobble=frame.still?0:(isDuel?.hit??0)*.11*Math.sin(frame.time*97);
      const ground=castle?0:fieldHeight(x,z);
      desired.set(x-2.68+stage*.55+wobble,ground+3.68-stage*.22+(portrait?1.04:0),z+9.45+(portrait?2.9:0));
      focus.set(x-.22+wobble,ground+1.22,z-.38);
    } else if(frame.story&&castle) {
      if(frame.story==="welcome") {
        desired.set(-1.52,5.0+(portrait?1.8:0),13.75);
        focus.set(1.8,1.15,5.75);
      } else {
        desired.set(4.33,6.5+(portrait?1.23:0),-6.32+(portrait?2.9:0));
        focus.set(-.11,2.54,-14.46);
      }
    } else if(frame.intro) {
      desired.set(-.5,4.5+(portrait?1.8:0),10.3);
      focus.set(0,.88,1.17);
    } else {
      const radius=castle?(portrait?11.9:10.53):(portrait?8.84:8.13);
      const elevation=castle?10.34:3.18;
      const lean=castle?.65:.88;
      desired.set(x+Math.sin(angle)*radius-Math.cos(angle)*lean,y+elevation,z+Math.cos(angle)*radius+Math.sin(angle)*lean);
      const lead=castle?2.65:4.1;
      focus.set(x-Math.sin(angle)*lead,y+(castle?.8:1.03),z-Math.cos(angle)*lead);
      if(!castle) clipField(player,y);
    }
    if(!view || (changed&&frame.still)) {view=desired.clone();look=focus.clone();}
    const easing=1-Math.exp(-frame.dt*(mode==="field"?6.45:4.79));
    view.lerp(desired,easing);
    look.lerp(focus,easing);
    camera.position.copy(view);
    camera.lookAt(look);
    sky.position.copy(view);
  }

  function clipField(player,y) {
    const anchor=vector(player.x,y+1.59,player.z);
    const length=anchor.distanceTo(desired);
    ray.origin.copy(anchor);
    ray.direction.copy(desired).sub(anchor).normalize();
    let nearest=length;
    for(const walls of environment.obstacles) {
      const [x,base,z,dx,dz,h]=walls;
      const bounds=new T.Box3(vector(x-dx,base,z-dz),vector(x+dx,base+h,z+dz));
      if(ray.intersectBox(bounds,collision)) {
        const hit=anchor.distanceTo(collision);
        if(hit<nearest&&hit>.68)nearest=hit;
      }
    }
    if(nearest<length) desired.copy(anchor).addScaledVector(ray.direction,Math.max(2.0,nearest-.30));
  }

  function draw(frame) {
    if(lost) return;
    drawIndex++;
    configureQuality();
    calibrate(frame.interval??frame.dt);
    setFriend(frame.friend?.key??"");
    const arena=field.id==="castle"&&frame.battle;
    arenaRoot.visible=Boolean(arena);
    staticRoot.visible=!arena;
    keeper.root.visible=field.id==="castle"&&!arena;
    if(arena) arenaRoot.position.set(frame.battle.origin.x,0,frame.battle.origin.z);
    scenery(frame);
    let duel=null;
    if(frame.battle&&friendKey) duel=battleActors(frame);
    else {
      leaveBattle();
      setFieldLight();
      glass.material.uniforms.lit.value=frame.flags.castleCurtain?6:Number(Boolean(frame.flags.inkSeal))+Number(Boolean(frame.flags.ivorySeal));
      worldActors(frame);
    }
    cameraFrame(frame,duel);
    const {x,z}=frame.battle?.origin??frame.player;
    if(field.id==="forest") sunlight.position.set(x-8.3,22,z-8.8);
    else sunlight.position.set(x-12,23,z+10);
    sunlight.target.position.set(x,0,z-3.5);
    if(quality==="auto"&&drawIndex%2===0)gl.shadowMap.needsUpdate=true;
    gl.render(scene,camera);
  }

  return {setField,draw,qualitySet,available:true,modern:true,
    onContextLost(callback){onContextLost=callback;},
    get hasRoseGlass(){return glass.ready;},
    get report(){return {mode:quality,pixelRatio:size[2],shadow:shadowMode,calls:gl.info.render.calls,triangles:gl.info.render.triangles,frameTime:avgInterval};}
  };
}

function yieldAt(age,start,end) {
  const fraction=clamp((age-start)/(end-start),0,1);
  return Math.sin(fraction*PI);
}
