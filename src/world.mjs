import * as T from "three";
import { PI, TAU, clamp, blend, smooth, put, joint, mat, dropGroup, windClock } from "./visual.mjs";
import { ART, heightAt, dreamSky, outdoor, palace, cloudBank } from "./landscapes.mjs";
import { explorer, creature, vanish } from "./actors.mjs";
import { characterMaterialsReady } from "./character-craft.mjs";
import { buildObservatory, courtSurface, COURT_FLOOR, COURT_Z } from "./observatory.mjs";
import { buildDewForest, DEW_ENCOUNTER_Z } from "./dew-forest.mjs";
import { battleSpectacle, combatPose, guardWard, impactDelay, SPRING_PLANT } from "./battle-visuals.mjs";
import { encounterVisuals } from "./encounter-visuals.mjs";
import { moonArena } from "./moon-arena.mjs";
import { sceneFinish } from "./scene-finish.mjs";
import { buildOutlook } from "./outlook-scenery.mjs";
import { dewLightFrame } from "./dew-light.mjs";
import { dewPortraitFrame,dewPortraitReport } from "./dew-portrait.mjs";
import { dewCameraBeat, dewChallenge, dewPerformance } from "./dew-duel-motion.mjs";
import { elderRecoil } from "./elder-recoil.mjs";
import { woodlandRunoff } from "./dew-impact.mjs";
import { dewImpactLitter } from "./dew-impact-litter.mjs";
import { mantleWaterContact } from "./water-strike.mjs";
import { entranceStyle, wildEntrance } from "./wild-entrance.mjs";
import { castleView, readCoveredView } from "./field-camera.mjs";
import { wildCamera } from "./wild-camera.mjs";
import { duelCamera } from "./duel-camera.mjs";
import { groundContactMap } from "./ground-contact.mjs";
import { forgeScuff } from "./forge-scuff.mjs";
import { forgeVapor } from "./forge-vapor.mjs";
import { explorerCall } from "./explorer-face.mjs";
import { forgeMistTexture } from "./forge-court.mjs";
import { villageHub } from "./village-hub.mjs";
import { villageCare, villageCarePose } from "./village-care.mjs";
import { buildRegionalScenery, regionalLight } from "./region-scenery.mjs";
import { stageSurface } from "./stage-surface.mjs";
import { impactWeight, techniqueAccent } from "./technique-motion.mjs";
import { guardianOpening, guardianTheater } from "./guardian-theater.mjs";

export { impactDelay, followImpactDelay } from "./battle-visuals.mjs";
export { WATER_RELEASE } from "./water-strike.mjs";

const STEPS = ["auto","high","light"];
const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const arenaSurface=()=>.032;
const blendTurn=(from,to,amount)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*amount;
const rotateView=(x,z,yaw)=>[x*Math.cos(yaw)+z*Math.sin(yaw),z*Math.cos(yaw)-x*Math.sin(yaw)];
const wildView=(forest)=>forest?{distance:8.08,height:2.67}:{distance:7.44,height:2.42};
const forgeWarm=new T.Color("#ffd394"),forgeSteam=new T.Color("#bce5ed");
const phaseRim=new T.Color("#ffd3a5");

function explorerGesture(pose,hostile,amount) {
  const {age,element,strike,charge,recover,flinch,firstCut,secondCut}=pose;
  if(!pose.live||element==="miss"||element==="recruit"||element==="recruitRefused")return;
  if(hostile){
    if(!amount)return;
    const hit=impactDelay(element)/1000;
    const block=smooth(.043,hit*.58,age)*(1-smooth(hit+.06,hit+.59,age));
    return {cover:Math.max(block*.89,flinch),impact:flinch,returning:recover*.68};
  }
  if(element==="water"&&pose.otterWater){
    const {cup,push,brace}=pose.otterWater;
    const release=smooth(.184,.273,age)*(1-smooth(.395,.603,age));
    return {cue:cup*.94,send:Math.max(push,release*.89),point:release,commit:push*.84,element,
      returning:Math.max(recover*.81,brace*.64),call:explorerCall(age,element)};
  }
  const prepare=charge*(element==="double"?.51:1);
  const send=element==="heal"?smooth(.19,.42,age)*(1-smooth(.54,.94,age)):Math.min(1,strike*1.23);
  return {cue:prepare,send,commit:element==="heal"?0:send*.42,element,first:firstCut,second:secondCut,
    returning:recover,call:explorerCall(age,element)};
}
const guardianScenes={
  forge:{distance:7.68,rise:2.53,aim:1.48,lens:36.5,size:1.75,center:.76,ward:1.97,light:"#ffae68"},
  pier:{distance:7.35,rise:2.54,aim:1.46,lens:37.6,size:1.71,center:.72,ward:1.99,light:"#ace9eb"},
  market:{distance:8.51,rise:2.99,aim:1.77,lens:36.8,size:1.55,center:.81,ward:2.14,light:"#e9a58c"},
  valley:{distance:9.09,rise:3.03,aim:1.88,lens:37,size:1.56,center:1.06,ward:2.06,light:"#a8dfd6"},
  garden:{distance:8.71,rise:3.11,aim:1.89,lens:36.2,size:1.60,center:1.02,ward:1.93,light:"#f0c78e"},
  ridge:{distance:8.47,rise:3.10,aim:1.94,lens:41,size:1.45,center:1.06,ward:2.03,light:"#ffe2a8"},
  jangyard:{distance:8.09,rise:2.87,aim:1.58,lens:41,size:1.54,center:.89,ward:1.98,light:"#f1b694"}
};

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

function groundTravel(actor,x,z,turn,dt) {
  const from=actor.groundTravel;
  const distance=from?Math.hypot(x-from.x,z-from.z):0;
  const stride=distance<.82?distance:0;
  actor.groundTravel={x,z,turn};
  return {distance:stride,speed:stride/Math.max(dt,.012),bank:stride>.004&&from?
    clamp(Math.sin(turn-from.turn)/Math.max(dt,.018)*.12,-1,1):0};
}

function bootTread() {
  const canvas=document.createElement("canvas");canvas.width=32;canvas.height=64;
  const pen=canvas.getContext("2d");
  pen.fillStyle="rgba(48,37,28,.76)";
  const toe=new Path2D("M 9 17 Q 7 6 18 5 Q 27 6 26 17 L 23 32 Q 20 36 10 35 Z");
  pen.fill(toe);
  pen.fill(new Path2D("M 10 40 Q 16 39 22 39 L 21 54 Q 17 59 10 54 Z"));
  pen.globalCompositeOperation="destination-out";
  for(const y of [12,19,26,46,51])pen.fillRect(7,y,21,2.2);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function createScene(canvas, worldData) {
  const {
    species,materialForStance,expeditionStance,lamps,castleLayout,castleHeight,glassData,starterIds,impactAnchor,chestFlag
  }=worldData;
  const context=canvas.getContext("webgl2",{antialias:true,alpha:false,powerPreference:"high-performance"});
  if(!context) return null;
  const gl=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false,powerPreference:"high-performance"});
  gl.outputColorSpace=T.SRGBColorSpace;
  gl.toneMapping=T.ACESFilmicToneMapping;
  gl.toneMappingExposure=1.04;
  gl.transmissionResolutionScale=.58;
  gl.shadowMap.type=T.PCFShadowMap;
  const finish=sceneFinish(gl);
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
  const portraitKey=new T.PointLight("#ffe0bb",0,8.5,2);
  const portraitRim=new T.PointLight("#91d6f4",0,8,2);
  scene.add(amb,sunlight,sunlight.target,bounce,hue,portraitKey,portraitRim);
  const glass=newGlass();
  const hero=explorer();
  scene.add(hero.root);
  let keeper,friend,friendKey;
  let field,art,staticRoot,arenaRoot,sky,clouds,environment,arenaEnvironment,starCourt;
  let villageRest=null;
  let doorMeshes=[],markers=[],clocks=[],wildActors=new Map(),starterActors=[];
  let battleKey="", fightActors=[], duelDecks=[], duelTokens=[], footprints=[],steps=[];
  let arrivalAt=0,arrivalRoots=null,duelOrigin=null;
  let closingPhase="",closingAt=0;
  let duelQuestion=null,duelQuestionAt=0,actingInDew=null;
  let dewChallengeAt=null,openingInDew=null,elderHit=null;
  let guardianArrivalAt=null,guardianArrival=null;
  let pondImpact;
  let view,look,door=0,currentMode="",size=[0,0,0],paintedEncounter="";
  let fieldView=null;
  let lastShadowAt=-Infinity,shadowUpdates=0;
  let quality="auto",scaleFactor=1,avgInterval=.0165,overBudget=0,stableTime=0,shadowMode="";
  let lost=false;
  let onContextLost=null;
  const desired=vector(),focus=vector(),projected=vector(),ray=new T.Ray(),collision=vector();
  const cameraProbe=vector(),safeView=vector(),fieldEyeAnchor=vector(),cameraBox=new T.Box3();
  const portraitFriend=vector(),portraitHero=vector();
  const waterOrigin=vector(),waterContact=vector();
  const offerPoint=vector(),otterOpponent=vector(),otterExplorer=vector(),elderTarget=vector(),forgeTarget=vector();
  const companionSight=vector(),rivalSight=vector();
  const ambientParticles=new T.Group();
  const dust=new T.Group();
  const spectacle=battleSpectacle(ambientParticles);
  const mantleImpact=mantleWaterContact();
  const runoff=woodlandRunoff(ambientParticles);
  const dewLitter=dewImpactLitter(ambientParticles);
  const forgeTrail=forgeScuff(ambientParticles);
  const furnaceVapor=forgeVapor(ambientParticles);
  const surfaceMotion=stageSurface(ambientParticles);
  const guardianShow=guardianTheater(ambientParticles);
  let fieldDetail=null,arenaDetail=null,outlookScenery=null;
  const contacts=groundContactMap();
  const framingGuard=wildCamera(accessibleView);
  const duelFraming=duelCamera();
  const compactLayout=matchMedia("(max-width: 760px), (max-height: 540px) and (orientation: landscape)");
  const moments=encounterVisuals(ambientParticles);
  const moonCourt=moonArena(scene,glass.material.uniforms.map);
  const ward=guardWard(ambientParticles);
  scene.add(ambientParticles,dust);
  const dustMat=new T.MeshBasicMaterial({color:"#ffdab0",transparent:true,opacity:.64,depthWrite:false,toneMapped:false});
  const pinMat=new T.MeshBasicMaterial({color:"#f1d196",toneMapped:false});
  const arenaGold=new T.MeshStandardMaterial({color:"#c2a478",roughness:.43,metalness:.52});
  const arenaCore=new T.MeshStandardMaterial({color:"#52635f",roughness:.6});
  const floorGlow=new T.MeshBasicMaterial({color:"#edd4a6",transparent:true,opacity:.55,depthWrite:false,toneMapped:false});
  const tread=bootTread();
  const sole=new T.PlaneGeometry(.235,.382);sole.rotateX(-PI/2);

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
    const lowScale=compactLayout.matches ? .72+.22*(1-smooth(170000,305000,width*height)) : .72;
    const scaling=quality==="high"? Math.min(window.devicePixelRatio||1,1.20,2250/width) :
      quality==="light"?lowScale:Math.min(window.devicePixelRatio||1,1.07,1920/width)*scaleFactor;
    if(width!==size[0]||height!==size[1]||Math.abs(scaling-size[2])>.005) {
      size=[width,height,scaling];
      gl.setDrawingBufferSize(width,height,scaling);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
    }
    const shadow=quality==="light"||scaleFactor<.78?"off":quality==="high"?"high":"auto";
    if(shadow===shadowMode)return;
    shadowMode=shadow;
    gl.shadowMap.enabled=shadow!=="off";
    gl.shadowMap.autoUpdate=false;
    gl.shadowMap.needsUpdate=gl.shadowMap.enabled;
    lastShadowAt=-Infinity;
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

  function actorSurface(x,z){
    if(field.id==="observatory"){
      const deck=courtSurface(x,z)??fieldHeight(x,z);
      return starCourt?.surface(x,z,deck)??deck;
    }
    return environment.surface?.(x,z)??fieldHeight(x,z);
  }

  function makeMarkers(root) {
    const entries=[];
    const interactive=field.points;
    const village=field.id==="village";
    for(const point of interactive) {
      if(point.kind==="keeper") continue;
      const node=joint(root,point.x,fieldHeight(point.x,point.z),point.z);
      const seal=point.kind==="seal";
      if(point.kind.toLowerCase().includes("chest")) {
        put(node,"box",0,.195,0,.76,.38,.52,"#9b5e47",{finish:"wood",turn:.23});
        put(node,"box",0,.407,0,.83,.14,.57,"#c49c6c",{finish:"wood",turn:.23});
        put(node,"box",0,.30,.28,.137,.125,.035,"#f3c77d",{finish:"metal"});
      } else if(point.kind==="portal"&&!village) {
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
      } else if (!seal&&!village) {
        put(node,"disk",0,.038,0,.63,.069,.61,"#c3ab7a",{finish:"stone",cast:false});
      }
      const ring=put(node,"ring",0,.079,0,seal?1.39:.67,seal?1.39:.67,.65,floorGlow,{pitch:-PI/2,cast:false,receive:false});
      const markerY=point.kind==="routeMark"?1.65:seal?1.21:point.kind==="portal"?(village?2.46:1.98):.75;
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
    villageRest=null;
    field=region;
    art=ART[field.id];
    sky && dropGroup(sky);
    if(staticRoot) { clouds?.userData.cleanup?.();dropGroup(staticRoot); }
    if(arenaRoot) dropGroup(arenaRoot);
    for(const actor of wildActors.values()) vanish(actor);
    for(const actor of starterActors) vanish(actor);
    wildActors.clear(); starterActors=[]; fightActors=[];
    battleKey=""; closingPhase=""; doorMeshes=[]; duelDecks=[]; duelTokens=[]; footprints=[]; steps=[]; view=look=null;
    pondImpact=null;
    portraitKey.intensity=portraitRim.intensity=0;
    while(dust.children.length) {
      const mote=dust.children[0];
      if(mote.userData.material)mote.material.dispose();
      dust.remove(mote);
    }
    staticRoot=joint(scene);
    arenaRoot=joint(scene);
    arenaRoot.visible=false;
    sky=dreamSky(art);
    scene.add(sky);
    surfaceMotion.setRegion(field.id);
    fieldDetail=null;
    arenaDetail=null;
    clouds=null;
    if(field.id==="castle") {
      if(!keeper){
        keeper=explorer("keeper");
        scene.add(keeper.root);
      }
      glass.load(glassData);
      environment=palace(staticRoot,castleLayout,art,false);
      arenaEnvironment=palace(arenaRoot,castleLayout,art,true);
      picture(staticRoot,glass,0,4.97,-18.247,5.81);
      picture(arenaRoot,glass,0,4.17,-7.707,5.81);
      arenaDetail=buildRegionalScenery(arenaRoot,field,()=>.028,{arena:true});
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
      if(field.id==="forest")environment=buildDewForest(staticRoot,field);
      else if(field.id==="village"){
        environment=villageHub(staticRoot,fieldHeight,field);
        villageRest=villageCare(staticRoot,environment.care);
      }else environment=outdoor(staticRoot,field,art);
      arenaEnvironment=null;
      if(field.id==="observatory") starCourt=buildObservatory(staticRoot,(x,z)=>heightAt(field,x,COURT_Z+z)-COURT_FLOOR);
      else if(field.id!=="forest"&&!art.marketSky&&!art.forgeSky&&!art.villageSky) clouds=cloudBank(staticRoot,field.name.charCodeAt(0),art.horizon);
    }
    fieldDetail=buildRegionalScenery(staticRoot,field,actorSurface);
    outlookScenery=buildOutlook(staticRoot,field,fieldHeight);
    contacts.bind(staticRoot);
    clocks=[...environment.waterClocks,...(arenaEnvironment?.waterClocks??[])];
    markers=makeMarkers(staticRoot);
    for(let i=0;i<32;i++) put(dust,"jewel",0,0,0,.06,.09,.052,dustMat,{cast:false,receive:false});
    if(field.id==="forge")for(let i=0;i<18;i++){
      const material=new T.SpriteMaterial({map:forgeMistTexture(),color:"#ffe8d1",transparent:true,depthWrite:false,opacity:0});
      const puff=new T.Sprite(material);
      puff.visible=false;puff.userData.material=true;
      dust.add(puff);
    }
    horizon.color.set(art.horizon);
    horizon.density=1/art.fog;
    amb.color.set(art.shade); amb.groundColor.set(field.id==="castle"?"#847667":field.id==="forest"?"#8c8259":field.id==="village"?"#899472":"#6c7c62");amb.intensity=art.ambient;
    sunlight.color.set(art.sun);sunlight.intensity=art.light;
    const shadowRadius=field.id==="forest"?14.5:18;
    const shadowLens=sunlight.shadow.camera;
    shadowLens.left=shadowLens.bottom=-shadowRadius;shadowLens.right=shadowLens.top=shadowRadius;
    sunlight.shadow.normalBias=field.id==="forest"?.041:.035;
    shadowLens.updateProjectionMatrix();
    bounce.color.set(art.shade);
    bounce.intensity=field.id==="castle"?.81:field.id==="forest"?.99:field.id==="observatory"?.86:.65;
    setFieldLight();
    if(keeper)keeper.root.visible=field.id==="castle";
    gl.shadowMap.needsUpdate=true;
    lastShadowAt=-Infinity;
  }

  function setFieldLight() {
    hue.color.set(field.id==="observatory"?"#a9c4ff":field.id==="forest"?"#ffda98":"#d3ac75");
    hue.intensity=field.id==="castle"?27:field.id==="jangyard"?31:field.id==="observatory"?22:field.id==="market"?16:field.id==="forest"?43:0;
    if(field.id==="forest") hue.position.set(-1.83,4.03,-11.49);
    else hue.position.set(3.1,4.2,-8.0);
  }

  function scenery(frame) {
    const t=frame.still?0:frame.time;
    windClock.value=t;
    clocks.forEach(clock=>{clock.value=t;});
    environment.update?.(quality,scaleFactor,frame);
    (arenaRoot.visible?arenaDetail:fieldDetail)?.update(t,frame.still,quality==="light");
    outlookScenery?.update(t,quality==="light"||scaleFactor<.77,frame);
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
      const found=point.kind.toLowerCase().includes("chest")&&frame.flags[chestFlag(field,point)];
      const nearby=field.id!=="village"||(!frame.intro&&Math.hypot(frame.player.x-point.x,frame.player.z-point.z)<8.3);
      node.visible=nearby&&!bagged&&!found&&(!point.seal||!solved);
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
    const activeVent=field.id==="forge"&&frame.steamActive&&!frame.battle;
    for(let i=0;i<dust.children.length-32;i++) {
      const puff=dust.children[i+32];
      puff.visible=Boolean(activeVent);
      if(!puff.visible)continue;
      const a=(t*.49+i*.118)%1;
      const vent=field.steam[i%2];
      const x=vent.x+(i%9-4)*.46+Math.sin(a*4+i)*.17,z=vent.z+Math.cos(i+a*3)*.23;
      puff.position.set(x,fieldHeight(x,z)+.21+a*2.3,z);
      puff.scale.set(.45+a*1.12,.48+a*1.32,1);
      puff.material.rotation=Math.sin(i*.39+a*2)*.32;
      puff.material.opacity=smooth(0,.15,a)*(1-smooth(.59,1,a))*.45;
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
    hero.root.visible=!frame.intro;
    const care=field.id==="village"&&!player.moving?villageCarePose(frame.recovery,time,still):0;
    const watched=care&&frame.friend?[frame.friend.x,actorSurface(frame.friend.x,frame.friend.z)+.55,frame.friend.z]:null;
    const planted=frame.intro||story?null:(x,z,turn)=>{
      if(field.id!=="castle")steps.push({x,z,turn,time});
      if(!still)surfaceMotion.step(x,z,turn,player.running?.79:.47,time);
    };
    hero.update({x:player.x,y:actorSurface(player.x,player.z),z:player.z,turn:player.turn,motion:matchingMotion(hero,player.x,player.z,dt),run:player.running,time,dt,still,terrain:actorSurface,onPlant:planted,comfort:care*.51,target:watched});
    if(keeper?.root.visible) keeper.update({x:2.75,y:0,z:6.25,turn:PI+clamp((player.x-2.75)*.33,-.63,.63),time,dt,still});
    if(friend) {
      const c=frame.friend;
      friend.root.visible=!frame.intro;
      const travel=groundTravel(friend,c.x,c.z,player.turn,dt);
      friend.update({x:c.x,y:actorSurface(c.x,c.z),z:c.z,turn:player.turn,travel,time,dt,still,run:player.running,scale:.78,level:c.level,terrain:actorSurface,relief:care*.76,applause:care*.21,celebrate:care*.33,
        onStep:(x,z)=>surfaceMotion.step(x,z,player.turn,player.running?.53:.30,time)});
    }
    if(frame.intro&&!starterActors.length){
      for(const key of starterIds){
        const actor=creature(key,species[key]);
        staticRoot.add(actor.root);starterActors.push(actor);
      }
    }
    if(frame.friend&&starterActors.length){
      for(const actor of starterActors)vanish(actor);
      starterActors=[];
    }
    for(let i=0;i<starterActors.length;i++) {
      const actor=starterActors[i];
      actor.root.visible=Boolean(frame.intro);
      if(frame.intro){
        const x=(i-1)*2.03,z=2.12-(i===1?.31:0);
        actor.update({x,y:actorSurface(x,z)+.035,z,turn:PI+.14*(i-1),time,dt,still,scale:1.24});
      }
    }
    for(const wild of frame.wild) {
      let actor=wildActors.get(wild.id);
      const distanceSquared=(wild.x-player.x)**2+(wild.z-player.z)**2;
      if(!wild.visible||distanceSquared>42*42){
        if(actor?.root.visible){actor.root.visible=false;actor.groundTravel=null;}
        continue;
      }
      if(!actor){
        actor=creature(wild.key,species[wild.key]);
        staticRoot.add(actor.root);wildActors.set(wild.id,actor);
      }
      const elapsed=actor.lastPoseAt===undefined?dt:time-actor.lastPoseAt;
      if(actor.root.visible&&distanceSquared>20*20&&elapsed<.066&&actor.lastPoseAt!==undefined)continue;
      actor.root.visible=true;
      actor.lastPoseAt=time;
      const turn=story==="challenge"&&wild.guardian?PI:wild.turn;
      const poseInterval=Math.min(elapsed,.10);
      const travel=groundTravel(actor,wild.x,wild.z,turn,poseInterval);
      actor.update({x:wild.x,y:actorSurface(wild.x,wild.z),z:wild.z,turn,
        travel,time,dt:poseInterval,still,scale:wild.guardian?1.24:.84,terrain:actorSurface});
    }
    steps=steps.filter(step=>time-step.time<3.4);
    for(let i=0;i<steps.length;i++) {
      if(!footprints[i]) {
        const decal=new T.Mesh(sole,new T.MeshBasicMaterial({map:tread,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
        decal.userData.material=true;staticRoot.add(decal);footprints.push(decal);
      }
      const step=steps[i],track=footprints[i];
      track.visible=true;
      track.position.set(step.x-Math.sin(step.turn)*.037,actorSurface(step.x,step.z)+.036,step.z-Math.cos(step.turn)*.037);
      track.rotation.y=step.turn;
      track.material.opacity=(1-(time-step.time)/3.4)**1.6*.65;
    }
    for(let i=steps.length;i<footprints.length;i++) footprints[i].visible=false;
  }

  function setupBattle(fight) {
    for(const actor of fightActors) vanish(actor);
    fightActors=[creature(friendKey,species[friendKey]),creature(fight.enemy,species[fight.enemy])];
    if(duelDecks.length) {
      [...duelDecks,...duelTokens].forEach(mesh=>mesh.removeFromParent());
    }
    duelDecks=[];
    duelTokens=[];
    const naturalStage=fight.expedition==="observatory"||field.id==="forest"||
      (fight.guardian?Boolean(guardianScenes[field.id]):field.id!=="castle");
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

  function wildDuelSite(origin,wild,frame) {
    const eye=vector();
    const {pond,bounds}=field;
    const forest=field.id==="forest";
    const framing=wildView(forest);
    const obstacles=environment.duelObstacles??environment.obstacles;
    const stagePoints=[[-2.15,.78,1.23],[-2.15,.78,.64],[2.65,-1.37,1.04],[2.65,-1.37,.52],
      [-4.05,1.68,1.62],[-4.05,1.68,1.09],[.13,-.21,1.01]];
    const samples=stagePoints.map(()=>vector());
    const crossing=[[frame.friend,0,1.19],[wild,2,1.74],[frame.player,4,1.32]]
      .filter(([actor])=>actor).map(([actor,index,limit])=>({actor,index,limit,point:vector()}));
    let choice=origin,best=-Infinity;
    for(const [dx,dz] of [[0,0],[-2.1,0],[2.1,0],[0,-2.1],[0,2.1],[-2.8,-2.0],[-2.8,2.0],[2.8,-2.0],[2.8,2.0],
      [-4.3,0],[4.3,0],[-.71,-3.85],[-.71,3.85],[-4.6,-3.3],[3.9,3.4]]){
      const x=origin.x+dx,z=origin.z+dz,ground=fieldHeight(x,z);
      let score=2.6-Math.hypot(dx,dz)*.41;
      if(wild)score-=Math.hypot(x+2.65-wild.x,z-1.37-wild.z)*.18;
      for(const [i,[px,pz,head]] of stagePoints.entries()){
        const rx=x+px,rz=z+pz,y=fieldHeight(rx,rz);
        const shore=pond&&Math.hypot((rx-pond.x)/pond.rx,(rz-pond.z)/pond.rz)<1.12;
        const tooNear=obstacles.some(([ox,base,oz,sx,sz,h])=>
          base<y+head&&base+h>y+.09&&Math.abs(ox-rx)<sx+.37&&Math.abs(oz-rz)<sz+.37);
        const out=rx<(bounds?.left??-17)||rx>(bounds?.right??17)||rz<(bounds?.back??-18)||rz>(bounds?.front??13);
        score-=(shore||tooNear||out?5.6:0)+Math.abs(y-ground)*.82;
        samples[i].set(rx,y+head,rz);
      }
      for(const {actor,index,limit,point} of crossing){
        const [px,pz,head]=stagePoints[index],restX=x+px,restZ=z+pz;
        const start=arrivalPosition(actor,restX,restZ,limit);
        const midX=blend(start.x,restX,.43),midZ=blend(start.z,restZ,.43);
        const floor=fieldHeight(midX,midZ);
        point.set(midX,floor+head*.90,midZ);
        if(obstacles.some(([ox,base,oz,sx,sz,h])=>
          base<floor+head&&base+h>floor+.14&&Math.abs(ox-midX)<sx+.22&&Math.abs(oz-midZ)<sz+.22))score-=3.2;
      }
      if(accessibleView(samples[0],samples[2],.30,.25,obstacles)<samples[0].distanceTo(samples[2])-.13)score-=4.2;
      const angles=forest?[0,-.22,.31,.58,.91,1.18,1.47]:[0,-.57,.33,.68,.95,1.38,1.65];
      for(const yaw of angles){
        const [ox,oz]=rotateView(-2.08,framing.distance,yaw);
        eye.set(x+ox,ground+framing.height,z+oz);
        const separation=Math.abs(4.80*oz+2.15*ox)/Math.hypot(ox,oz);
        let angleScore=score-Math.abs(yaw)*.28+separation*.72;
        for(const [i,sample] of samples.entries()){
          const fraction=accessibleView(sample,eye,.24,.21,obstacles)/sample.distanceTo(eye);
          const weight=i===6?.35:i%2===0?1.35:1;
          angleScore+=weight*(fraction>.975?2.42:1.66*fraction-1.46);
        }
        for(const {point} of crossing) {
          const fraction=accessibleView(point,eye,.16,.13,obstacles)/point.distanceTo(eye);
          angleScore+=fraction>.975?1.02:1.35*fraction-1.31;
        }
        if(angleScore>best){best=angleScore;choice={x,z,yaw};}
      }
    }
    return choice;
  }

  function arrivalPosition(actor,x,z,limit) {
    const distance=Math.hypot(actor.x-x,actor.z-z);
    const travel=Math.min(1,limit/Math.max(.01,distance));
    return {x:blend(x,actor.x,travel),z:blend(z,actor.z,travel),turn:actor.turn};
  }

  function leaveBattle() {
    if(!battleKey) return;
    battleKey="";
    duelOrigin=null;
    arrivalRoots=null;
    closingPhase="";
    portraitKey.intensity=portraitRim.intensity=0;
    fightActors.forEach(vanish);
    [...duelDecks,...duelTokens].forEach(dropGroup);
    fightActors=[];duelDecks=[];duelTokens=[];
    spectacle.clear();
    runoff.clear();
    dewLitter.clear();
    duelQuestion=null;
    actingInDew=null;
    dewChallengeAt=null;
    openingInDew=null;
    guardianArrivalAt=null;
    guardianArrival=null;
    elderHit=null;
    forgeTrail.clear();
    furnaceVapor.clear();
    surfaceMotion.clear();
    moments.clear();
    guardianShow.clear();
    moonCourt.clear();
    ward.hide();
  }

  function battleActors(frame) {
    const f=frame.battle;
    const fightId=f.spawn+":"+f.origin.x+":"+f.origin.z;
    if(battleKey!==fightId) {
      leaveBattle();setupBattle(f);battleKey=fightId;
      const opening=!frame.still&&!f.guardian&&f.phase==="choose"&&!f.turns&&!f.used?.length;
      const wild=f.guardian?null:frame.wild.find(actor=>actor.id===f.spawn);
      duelOrigin=!f.guardian&&field.id!=="castle"?wildDuelSite(f.origin,wild,frame):f.origin;
      if(field.id==="forest"&&f.guardian&&f.phase==="choose"&&!f.turns&&!f.used?.length&&!frame.still)dewChallengeAt=frame.time;
      if(f.guardian&&f.phase==="choose"&&!f.turns&&!f.used?.length&&!frame.still)guardianArrivalAt=frame.time;
      if(opening&&wild) {
        const {x,z}=duelOrigin;
        arrivalAt=frame.time;
        arrivalRoots={
          style:entranceStyle(wild.mode,f.enemy,species[f.enemy].model),
          friend:arrivalPosition({...frame.friend,turn:frame.player.turn},x-2.15,z+.78,1.19),
          wild:arrivalPosition(wild,x+2.65,z-1.37,1.74),
          hero:arrivalPosition(frame.player,x-4.05,z+1.68,1.32)
        };
      }
    }
    for(const actor of wildActors.values()) actor.root.visible=false;
    if(friend) friend.root.visible=false;
    const arena=field.id==="castle";
    const observatory=f.expedition==="observatory";
    const forest=field.id==="forest"&&f.guardian;
    const forge=field.id==="forge"&&f.guardian;
    const pier=field.id==="pier"&&f.guardian;
    const market=field.id==="market"&&f.guardian;
    const valley=field.id==="valley"&&f.guardian;
    const garden=f.garden;
    const fixedCourt=forge||pier||market||valley||garden;
    const theater=f.guardian?guardianScenes[field.id]:null;
    const x=observatory||forest?0:fixedCourt?field.boss.x:duelOrigin.x;
    const z=observatory?COURT_Z:forest?DEW_ENCOUNTER_Z:fixedCourt?field.boss.z:duelOrigin.z;
    const pose=combatPose(frame.fx,frame.time,frame.still);
    const effect=frame.fx?.effect;
    const hostile=frame.fx?.side==="enemy";
    const second=frame.guardianPhase===2;
    const onRise=!frame.still&&frame.guardianRise>=0?Math.sin(clamp(frame.guardianRise/.72,0,1)*PI):0;
    const metalHit=forge&&!hostile&&!frame.still&&pose.element==="water"&&frame.fx?.amount>0;
    const coolingAge=metalHit?(frame.time-frame.fx.time)-frame.fx.delay/1000:-1;
    if(frame.still||pose.live||f.turns)dewChallengeAt=null;
    openingInDew=dewChallengeAt===null?null:dewChallenge(frame.time-dewChallengeAt);
    if(!openingInDew)dewChallengeAt=null;
    if(frame.still||pose.live||f.turns||f.phase!=="choose")guardianArrivalAt=null;
    guardianArrival=guardianArrivalAt===null?null:guardianOpening(f.enemy,frame.time-guardianArrivalAt);
    if(!guardianArrival)guardianArrivalAt=null;
    const question=f.phase==="question"?f.question:null;
    if(question!==duelQuestion){
      duelQuestion=question;
      duelQuestionAt=frame.time;
    }
    const questionAge=duelQuestion?frame.time-duelQuestionAt:Infinity;
    const ending=["won","lost","joined"].includes(f.phase)?f.phase:"";
    if(ending!==closingPhase){closingPhase=ending;closingAt=frame.time;}
    const elapsed=frame.time-closingAt;
    const victory=ending==="won",defeat=ending==="lost",joined=ending==="joined";
    const attempt=pose.live&&["recruit","recruitRefused"].includes(pose.element)?pose:null;
    const refused=attempt?.element==="recruitRefused";
    const invitation=f.phase==="question"&&f.move==="recruit";
    const accepted=joined||f.outcome==="joined";
    const trustAge=effect==="recruit"?frame.time-frame.fx.time:accepted?1.48:0;
    const trust=accepted?(frame.still?.82:smooth(.41,1.16,trustAge)):0;
    const flinchAway=refused&&!frame.still?Math.sin(clamp(attempt.age/.78,0,1)*PI):0;
    const joinView=joined?(frame.still?0:smooth(.05,1.08,elapsed)):trust*.48;
    const recruitPose=invitation?.58:accepted?blend(.80,.22,joinView):flinchAway*.39;
    const arrival=arrivalRoots&&!frame.still&&f.phase==="choose"&&!pose.live&&!f.turns&&!f.used?.length
      ?wildEntrance(arrivalRoots.style,frame.time-arrivalAt):null;
    const settle=arrival?smooth(.045,.70,arrival.age):1;
    const wildSettle=arrival?.settle??1;
    const reveal=victory?smooth(.17,.99,elapsed):defeat?smooth(.76,1.51,elapsed):0;
    const pulse=(start,end)=>Math.sin(clamp((elapsed-start)/(end-start),0,1)*PI);
    const celebrate=victory?(frame.still?.24:pulse(.23,.79)+pulse(.87,1.28)*.48):0;
    const liftFrame=victory&&frame.friend.key==="acorn"?smooth(.10,.37,elapsed)*(1-smooth(.92,1.37,elapsed)):0;
    const collapse=defeat?(frame.still?Number(elapsed>.66):smooth(.68,1.14,elapsed)):0;
    const castleStage=f.castle?Math.min(2,Math.floor(frame.castleSeals/2)):0;
    const stance=f.castle?materialForStance(frame.castleSeals):null;
    const ground=arena?0:observatory?COURT_FLOOR:Math.max(.11,fieldHeight(x-2,z+.84),fieldHeight(x+2.66,z-1.27));
    const ax=x-(observatory?2.43:forest?1.68:2.15),az=z+(observatory?.93:forest?.89:.78);
    const bx=x+(observatory?2.81:forest?3.06:2.65),bz=z-(observatory?1.06:forest?1.45:1.37);
    const feet=ground+(observatory?.056:.136);
    const length=Math.hypot(bx-ax,bz-az);
    const xAxis=(bx-ax)/length,zAxis=(bz-az)/length;
    const elderRest=2.14;
    if(!forest||frame.still)elderHit=null;
    else if(!hostile&&frame.fx?.amount>0)elderHit=frame.fx;
    const nearSide=Math.sign((ax-bx)*Math.cos(elderRest)-(az-bz)*Math.sin(elderRest))||1;
    const elderWeight=forest?elderRecoil(elderHit,frame.time,nearSide):null;
    actingInDew=forest&&!frame.still?dewPerformance(pose,hostile,questionAge,elderWeight):null;
    const liquid=!frame.still&&pose.element==="water";
    const ember=pose.emberForm;
    const acorn=frame.friend.key==="acorn";
    const step=(acorn&&ember&&pose.forward<0?pose.forward*.47:pose.forward)*(hostile&&second?1.14:1);
    const balance=impactWeight(frame.fx,frame.time,!hostile&&f.guardian,frame.still);
    const accent=techniqueAccent(frame.fx,pose,frame.still);
    const recoil=forest?pose.hurt*(liquid?.48:ember?.48:.35)-pose.counterweight*.068:balance?.travel??0;
    const spread=openingInDew?.distance??0;
    const deltaA=(hostile?-recoil:step-trust*.12)-spread*.66;
    const enemyRecoil=elderWeight?.travel??(hostile?0:recoil);
    const deltaB=(hostile?-step:0)+enemyRecoil-trust*(length-.99)*.66+flinchAway*.38+spread*.10-(guardianArrival?.move??0);
    const stagger=(balance?.side??0)*(forest?.50:1);
    const sideA=hostile?-stagger:pose.lateral,sideB=(hostile?-pose.lateral:stagger)+(elderWeight?.side??0)+(guardianArrival?.side??0);
    const movedA=blend(arrivalRoots?.friend.x??ax,ax+xAxis*deltaA+zAxis*sideA,settle);
    const drift=arrival?.sideslip??0,surge=arrival?.surge??0;
    const movedB=blend(arrivalRoots?.wild.x??bx,bx+xAxis*deltaB+zAxis*sideB,wildSettle)+zAxis*drift+xAxis*surge;
    const arcA=blend(arrivalRoots?.friend.z??az,az+zAxis*deltaA-xAxis*sideA,settle);
    const arcB=blend(arrivalRoots?.wild.z??bz,bz+zAxis*deltaB-xAxis*sideB,wildSettle)-xAxis*drift+zAxis*surge;
    duelDecks[0]?.position.set(ax,ground,az);
    duelDecks[1]?.position.set(bx,ground,bz);
    for(const deck of duelDecks)deck.visible=settle>.59&&joinView<.68;
    const natural=field.id==="forest"||theater||!f.guardian;
    const groundMix=arena||observatory?0:natural?1:Math.max(1-settle,trust);
    const footA=blend(feet,actorSurface(movedA,arcA)+.024,groundMix);
    const footB=blend(feet,actorSurface(movedB,arcB)+.024,groundMix);
    const trailFight=!f.guardian&&!arena;
    const friendlyScale=blend(.78,forest?1.34:theater?1.46:observatory?1.42:trailFight?1.37:1.25,settle);
    const enemyScale=blend(.84,theater?.size??(observatory?1.59:forest?1.47:f.castle?1.50:f.guardian?1.40:trailFight?1.43:1.25),wildSettle);
    const animation={time:frame.time,dt:frame.dt,still:frame.still};
    const acting={jump:pose.lift,strike:pose.strike,charge:pose.charge,recover:pose.recover,twist:pose.twist,element:pose.element,age:pose.age,
      firstCut:pose.firstCut,secondCut:pose.secondCut,landing:pose.landing,otterWater:pose.otterWater,emberForm:ember,
      springForm:pose.springForm,galeForm:pose.galeForm,leafForm:pose.leafForm,forgePlant:pose.forgePlant,accent,
      terrain:forge||valley?fieldHeight:undefined};
    const receiving={hurt:pose.hurt,flinch:pose.flinch,counterweight:pose.counterweight,cutRecoil:pose.cutRecoil,balance,
      otterReceive:frame.fx?.amount>0?pose.otterReceive:null};
    const otter=frame.friend.key==="current";
    const pebble=frame.friend.key==="pebble";
    const defaultTurn=forest?(otter?-2.39:pebble?-2.55:acorn?-2.61:-1.88):acorn?-2.62:theater&&(otter||pebble)?-1.60:-1.14;
    const attackTurn=Math.atan2(-xAxis,-zAxis);
    const {rear=0,reach=0,plant=0}=pose.springForm??{};
    const facing=ember?ember.crouch*.16+ember.dive*.57+ember.tuck*.20+ember.plant*.19:
      pose.galeForm?pose.galeForm.sweep*.42+pose.galeForm.gather*.18:rear*.22+reach*.39+plant*.27;
    const clawPivot=pebble&&pose.leafForm?Math.max(pose.leafForm.throwA*.45,pose.leafForm.throwB*.62):0;
    const windupAim=forest?0:pose.charge*.15+pose.strike*.18;
    const aimTurn=liquid&&otter?(pose.otterWater?.push??0)*.66:Math.max(facing,clawPivot,windupAim);
    const focusTurn=hostile?defaultTurn:blendTurn(defaultTurn,attackTurn,aimTurn);
    const enemyRest=observatory?2.02:forest?elderRest:forge?2.10:pier?2.04:market?2.22:valley?2.08:1.95;
    const enemyTurn=(hostile?blendTurn(enemyRest,attackTurn+PI,facing):enemyRest)+(elderWeight?.turn??0)+(guardianArrival?.turn??0);
    const castStep=hostile&&pose.element==="sporeGust"&&(!elderHit
      ||frame.fx.time-elderHit.time-elderHit.delay/1000>=.79);
    const arrivalHop=arrival?Math.sin(clamp((arrival.age-.07)/.57,0,1)*PI):0;
    const stepTrust=frame.still?0:trust*(1-trust)*2.13;
    const closeTurn=victory?reveal:joined?joinView*.94:0;
    const duelReady=forest&&!ending?(f.phase==="question"?.94:.72)*(1-pose.strike*.79):0;
    const fightDirection=Math.atan2(movedA-movedB,arcA-arcB);
    const braceAt=(x,z,turn,acting)=>forest?{quiet:duelReady,direction:turn,feetFrom:[x,z],ground:fieldHeight,acting,opening:openingInDew}:null;
    const groundedCast=pebble&&pose.leafForm ? .27 : forest&&otter&&liquid ? .29 : 1;
    const groundedGust=forest&&pose.element==="sporeGust"?.21:1;
    const riseA=(hostile?0:pose.lift*groundedCast)+arrivalHop*.09;
    const riseB=(hostile?pose.lift*groundedGust:0)+(arrival?.height??0)+(guardianArrival?.lift??0)+onRise*.136;
    const homeX=x-(arena?3.86:observatory?4.32:forest?3.31:theater?3.42:4.05);
    const homeZ=z+(arena?1.73:observatory?2.55:forest?1.79:theater?2.16:1.68);
    const exchange=otter&&!ending&&!frame.still?
      actingInDew?.otter.exchange??(smooth(.08,.39,questionAge)*(1-smooth(.52,1.12,questionAge))*.48):0;
    const attentionTarget=otter&&!ending?{
      opponent:otterOpponent.set(movedB,footB+enemyScale*(forest?.99:.78)+riseB,arcB),
      explorer:otterExplorer.set(homeX,footA+1.45,homeZ),
      exchange:exchange*.88,release:pose.otterWater?.push??0
    }:null;
    fightActors[0].update({
      ...animation,x:movedA,y:footA,z:arcA,
      turn:blendTurn(blendTurn(arrivalRoots?.friend.turn??focusTurn,focusTurn,settle),-3.05,frame.still?0:closeTurn),
      scale:friendlyScale,level:frame.friend?.level??1,
      motion:Math.max(arrivalHop*.72,(openingInDew?.step??0)*.64),alert:Math.max(arrivalHop*.56,(openingInDew?.eyes??0)*.49),
      curiosity:recruitPose*.52,relief:joined?.54:trust*.28,
      ...(hostile?receiving:acting),attention:f.phase==="question",
      applause:victory?(.30+.61*celebrate):0,celebrate,collapse,jump:riseA,
      terrain:arena?null:actorSurface,
      pebbleDuel:pebble?{direction:fightDirection}:null,
      acornDuel:acorn?{direction:fightDirection}:null,otterFocus:attentionTarget,
      forestStance:braceAt(movedA-ax,arcA-az,fightDirection,actingInDew?.otter)
    });
    fightActors[1].update({
      ...animation,x:movedB,y:footB,z:arcB,turn:blendTurn(blendTurn(arrivalRoots?.wild.turn??enemyTurn,enemyTurn,wildSettle),2.97,joinView*.91),
      scale:enemyScale,stage:garden?frame.gardenSeals:castleStage,stanceTint:stance?.ink,
      motion:Math.max((arrival?.stride??0)*.92,stepTrust,guardianArrival?.step??0),alert:Math.max((arrival?.watch??0)*.61,flinchAway*.87),
      curiosity:invitation?.48:Math.max(trust*(1-joinView*.67),(arrival?.caution??0)*.91),relief:joinView,
      guard:f.guard,yielding:victory?reveal:0,...(hostile?acting:receiving),jump:riseB,phaseRise:onRise,
      terrain:arena?null:actorSurface,
      reefDuel:pier&&!ending?{direction:fightDirection+PI}:null,
      elderFocus:forest&&!ending?fightActors[0].faceAnchor(elderTarget):null,
      forgeFocus:forge&&!ending?fightActors[0].faceAnchor(forgeTarget):null,coolingAge,
      forestStance:forest?{origin:[bx,bz],restTurn:elderRest,ground:fieldHeight,acting:actingInDew?.elder,opening:openingInDew,castStep}:null,
      arrival,guardianArrival
    });
    hero.root.visible=true;
    {
      const approach=(frame.still?0:reveal)*(defeat?.94:.76);
      const meet=Math.max(approach,trust*.91);
      const greetX=accepted?blend(movedA-.85,movedA-.79,trust):movedA-.85;
      const hx=blend(arrivalRoots?.hero.x??homeX,blend(homeX,greetX,meet),settle)-spread*.38;
      const hz=blend(arrivalRoots?.hero.z??homeZ,blend(homeZ,arcA+(accepted?.55:.21),meet),settle)+spread*.39;
      const tending=defeat?collapse*(frame.still?1:smooth(.94,1.64,elapsed)):0;
      const curtain=victory?smooth(.67,1.50,elapsed)*.71:0;
      const meetSnack=arrival?.amber??0;
      const startled=(arrival?.style==="rush"?arrival.land:arrival?.style==="swoop"?arrival.flight*.52:0);
      const gesture=frame.still||reveal||recruitPose>.1||accepted?null:
        startled?{cover:startled*.64,impact:startled*.22}:
        openingInDew?{cue:openingInDew.eyes*.51,send:openingInDew.touch*.53}:explorerGesture(pose,hostile,frame.fx?.amount);
      const commandTarget=Math.max(gesture?.send??0,gesture?.point??0);
      const checkIn=frame.still||pose.live||ending?0:smooth(.021,.231,questionAge)*(1-smooth(.365,.835,questionAge));
      const sharedLook=Math.max(checkIn*.92,exchange*.86);
      const windupLook=(gesture?.cue??0)*(1-commandTarget)*.58;
      const handover=(gesture?.point??0)*.42;
      const profile=sharedLook*.69+windupLook*.46+handover;
      const watchHeight=arrival?arrival.height+.99:1.31+(openingInDew?.lift??0)*.89;
      companionSight.set(blend(movedA,hx+.55,curtain),footA+blend(.97,.50,tending)+curtain*.65,
        blend(arcA,hz+4.30,curtain));
      rivalSight.set(movedB,footB+(accepted?.87:watchHeight),arcB);
      if(!arrival&&!openingInDew&&!accepted)fightActors[1].faceAnchor(rivalSight);
      const opponentAside=(!hostile&&!ending&&f.phase==="question")?(1-sharedLook*.97):
        ((hostile&&pose.flinch<.31&&!defeat)||commandTarget>.26||recruitPose>.1||accepted||Boolean(arrival||openingInDew))?1:windupLook*.36;
      const focusWeight=clamp(opponentAside*(1-windupLook*.72),0,1);
      const gazeAt=companionSight.lerp(rivalSight,focusWeight);
      const sceneTurn=blend((forest||theater?-.96:-1.11)-commandTarget*.08-profile,defeat?Math.atan2(hx-movedA,hz-arcA):-2.16-curtain*.49,approach);
      const offerTurn=Math.atan2(hx-movedB,hz-arcB);
      hero.update({x:hx,y:arena?.037:observatory?feet:actorSurface(hx,hz),z:hz,
        turn:blendTurn(blendTurn(arrivalRoots?.hero.turn??sceneTurn,sceneTurn,settle),offerTurn,Math.max(recruitPose,trust,meetSnack)*.86),
        ...animation,ready:!arrival&&(meet<.18||meet>.87),
        motion:frame.still?0:Math.max(arrivalHop*.68,meet*(1-meet)*2.86,(openingInDew?.step??0)*.84),
        command:victory?celebrate*.71:0,
        brace:hostile?pose.hurt*.54:0,attention:Number(f.phase==="question"),comfort:Math.max(tending,trust*.43,meetSnack*.44),offer:Math.max(recruitPose,meetSnack*.92),
        gesture,exchange:sharedLook,
        target:gazeAt.toArray(),aimTarget:gesture&&!hostile?rivalSight.toArray():null,
        terrain:observatory||arena?null:actorSurface});
    }
    const grade=quality==="light"?0:1;
    const highlight=hostile?pose.contact:pose.charge*.66+pose.strike*.44;
    const lighting=regionalLight[field.id];
    portraitKey.position.set(movedA+(forest?-1.39:.65),footA+(forest?2.79:2.44),arcA+(forest?2.66:2.84));
    portraitKey.color.set(forest?"#ffdeb2":lighting?.key??"#ffe0bb");
    portraitKey.intensity=grade*((forest?9.3:lighting?.keyPower??5.3)+reveal*7.4+highlight*6);
    portraitRim.position.set(movedA+(forest?1.27:.76),footA+(forest?2.54:2.22),arcA-(forest?2.44:2.12));
    portraitRim.color.set(forest?"#b4deef":lighting?.rim??"#91d6f4");
    portraitRim.intensity=grade*((forest?11.4:lighting?.rimPower??5.9)+reveal*6.3+highlight*3.8);
    const temper=forge?fightActors[1].forgeTemper:null;
    if(temper){
      portraitRim.position.set(blend(movedB,movedA,.48),footB+2.75,arcB+2.45);
      portraitRim.color.set("#b2ccd5");
      portraitRim.intensity=12+grade*3.2+temper.cool*6.2;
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
    if(stance) {
      hue.position.set(x+.7,4.2,z-3.9);
      hue.color.set(stance.ink);
      hue.intensity=32+f.seal*6+(effect==="sealPulse"?pose.contact*29:0);
      glass.material.uniforms.lit.value=f.seal;
    } else if(f.expedition) {
      const stance=expeditionStance(f.expedition,f.seal);
      hue.position.set(bx-.2,feet+2.5,bz+.08);
      hue.color.set(stance.ink);
      hue.intensity=25+f.seal*3+pose.contact*15;
    } else if(forest) {
      hue.position.set(x-2.97,footA+4.21,z-1.34);
      hue.color.set("#ffdfa7");
      hue.intensity=31;
    } else if(temper) {
      hue.position.set(movedB-1.12,footB+2.39,arcB+1.09);
      hue.color.copy(forgeWarm).lerp(forgeSteam,temper.cool*.91);
      hue.intensity=20+temper.pressure*8+temper.discharge*11+temper.cool*7+Number(f.guard)*11;
    } else if(theater) {
      hue.position.set(bx-.58,footB+(forge?2.65:2.1),bz-.49);
      hue.color.set(theater.light);
      hue.intensity=30+pose.contact*15+Number(f.guard)*14+(pier&&pose.element==="tideSweep"?pose.charge*8:0);
    } else if(trailFight&&field.id==="market"){
      hue.position.set(movedB-.53,footB+1.86,arcB+1.64);
      hue.color.set("#ffd294");
      hue.intensity=20.5+(arrival?.watch??0)*6.7+pose.contact*10.4;
    } else if(trailFight&&field.id==="forge"){
      hue.position.set(movedB-.38,footB+2.19,arcB+1.38);
      hue.color.set("#ffae6e");
      hue.intensity=10.8+11.2*(arrival?.land??0)+pose.contact*9.4;
    }
    if(second){
      portraitRim.color.lerp(phaseRim,.30+onRise*.30);
      portraitRim.intensity+=grade*(2.7+onRise*11.3);
    }
    const A=[movedA,footA+(frame.friend.key==="current"?.92:.76)*friendlyScale+riseA,arcA];
    const B=[movedB,footB+(theater?.center??(stance?1.15:f.enemy==="gForest"?1.09:f.enemy==="gObservatory"?1.12:.75))*enemyScale+riseB,arcB];
    const caster=hostile?1:0,receiver=hostile?0:1;
    const sockets=pose.live&&!frame.still?fightActors[caster].attackAnchors(pose.element,waterOrigin):null;
    const paws=liquid&&sockets?.length===2?sockets:null;
    const throwOffset=(hostile?-.15:.15);
    const waterStart=paws?[(paws[0][0]+paws[1][0])*.5+xAxis*throwOffset,(paws[0][1]+paws[1][1])*.5+.04,
      (paws[0][2]+paws[1][2])*.5+zAxis*throwOffset]:null;
    const receiverModel=fightActors[receiver];
    const wetMantle=liquid&&forest&&receiverModel.cloak?mantleImpact(receiverModel.cloak,waterStart??(hostile?B:A)):null;
    const waterEnd=liquid?(wetMantle?.point??receiverModel.waterAnchor(waterContact)?.toArray()):null;
    let strikeGround;
    if((pose.element==="forgeSlam"||pose.element==="springStep")&&sockets?.length===2) {
      const [a,b]=sockets;
      const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5;
      strikeGround=[x,actorSurface(x,z)+.048,z];
    }
    const wardRadius=theater?.ward??(forest?2.1:1.7);
    const breaking=!hostile&&!frame.still&&pose.element==="break"&&pose.age*1000<(frame.fx?.delay??0);
    ward.draw(f.guard||breaking,B,footB,wardRadius,theater?.light??"#dfe99a",frame);
    return {origin:{x,z},wildYaw:duelOrigin.yaw??0,castleStage,stance,pose,hostile,observatory,forest,forge,pier,market,valley,theater,pebble,acorn,A,B,footA,footB,wardRadius,
      waterStart,waterEnd,waterNormal:wetMantle?.normal,sockets,strikeGround,reveal,defeat,liftFrame,arrival,guardianArrival,attempt,refused,joined,elapsed,joinView,metalHit,coolingAge,onRise,
      opening:openingInDew,elderPlant:forest?fightActors[1].elderPlant:null,
      treads:arrival&&f.enemy==="soot"?fightActors[1].groundAnchors(waterOrigin):null,
      offer:(attempt||arrival?.amber)&&hero.root.visible?hero.handAnchor(offerPoint).toArray():null};
  }

  function cameraFrame(frame,isDuel) {
    const player=frame.player;
    const {x,z}=isDuel?.origin??player;
    const compact=Boolean(isDuel&&compactLayout.matches);
    const portrait=camera.aspect<(frame.battle?1.28:.84)||(frame.battle&&canvas.clientWidth<520);
    const wideShot=portrait&&!compact;
    const y=actorSurface(player.x,player.z);
    const angle=frame.cameraYaw;
    const castle=field.id==="castle";
    const forestWild=field.id==="forest"&&frame.battle&&!frame.battle.guardian;
    const roaming=Boolean(frame.battle&&!frame.battle.guardian);
    const mode=frame.battle?"battle":frame.story?frame.story:frame.intro?"intro":"field";
    const changed=mode!==currentMode;
    currentMode=mode;
    const scenic=Boolean(isDuel&&frame.battle.guardian&&!compact);
    const onFoot=mode==="field";
    const rooms=environment.rooms??starCourt?.rooms;
    const covered=rooms?readCoveredView(rooms,onFoot?player:null):null;
    if(covered?.changed)gl.shadowMap.needsUpdate=true;
    const indoors=onFoot?(castle?castleView(x,z):covered):null;
    const inside=indoors?.weight??0;
    const desiredFov=isDuel?.forest?(portrait?52:34.8):isDuel?.observatory?(portrait?53:42.3):
      isDuel?.theater?(portrait?53:isDuel.theater.lens):roaming?(portrait?56:forestWild?36:37.8):onFoot?blend(portrait?58:55,portrait?57:50,inside):portrait?58:mode==="battle"?43:49;
    if(!compact&&!scenic){
      duelFraming.clear(camera);
      if(Math.abs(camera.fov-desiredFov)>.10) {
        camera.fov=blend(camera.fov,desiredFov,Math.min(1,frame.dt*5));
        camera.updateProjectionMatrix();
      }
    }
    if(isDuel?.observatory) {
      const wobble=frame.still?0:isDuel.pose.contact*.078*Math.sin(frame.time*68);
      const drift=frame.still?0:Math.sin(frame.time*.43)*.14;
      desired.set(-2.82+drift+wobble,COURT_FLOOR+(wideShot?4.86:3.42),COURT_Z+(wideShot?11.45:9.43));
      focus.set(.14+wobble,COURT_FLOOR+(wideShot?1.84:2.43),COURT_Z-1.26);
    } else if(isDuel?.forest) {
      const wobble=frame.still?0:isDuel.pose.contact*.087*Math.sin(frame.time*61);
      const [preparation,impact]=frame.still?[0,0]:dewCameraBeat(isDuel.pose,isDuel.hostile);
      const lens=portrait?.43:1;
      const low=Math.abs(preparation)*.23+Math.abs(impact)*.16;
      const wide=isDuel.opening?.camera??0;
      const groundView=isDuel.pebble?(portrait?.14:.26):isDuel.acorn?(portrait?.07:.13):0;
      const staged=!compact&&!wideShot;
      desired.set((wideShot?-1.81:staged?-2.55:-2.76)+wobble+(preparation*.48+impact*.57-wide*.98)*lens,
        (wideShot?4.29:staged?2.79:2.48)+(wide*.55-low)*lens-groundView,
        DEW_ENCOUNTER_Z+(wideShot?9.94:staged?7.55:7.67)-Math.abs(preparation)*.56*lens+(impact*.16+wide*.91)*lens);
      focus.set((wideShot?.02:staged?-.02:.115)+wobble+(-preparation*.63+impact*.86+wide*.43)*lens,
        (wideShot?1.46:staged?1.23:1.44)+(-preparation*.24+impact*.145+wide*.28)*lens-groundView*.79,DEW_ENCOUNTER_Z-.79);
    } else if(isDuel?.theater) {
      const {theater,pose,footA,footB}=isDuel;
      const ground=(footA+footB)*.5;
      const {forge,pier,market,valley}=isDuel;
      const wobble=frame.still?0:pose.contact*(forge?.11:.062)*(isDuel.hostile?-1:1);
      const groundView=isDuel.acorn?(portrait?.11:.18):0;
      desired.set(x-(forge?2.44:pier?2.69:market?2.33:valley?1.61:2.06)+wobble,ground+theater.rise+(wideShot?.86:0)-groundView,z+theater.distance+(wideShot?2.13:0));
      focus.set(x+(forge?.10:valley?.16:.22)+wobble,ground+theater.aim-groundView*.80,z-(valley?1.08:pier?1.07:.65));
    } else if(frame.battle) {
      const stage=isDuel?.castleStage??0,royal=isDuel?.stance;
      const wobble=frame.still?0:(isDuel?.pose.contact??0)*.066*(isDuel?.hostile?-1:1);
      const ground=castle?0:fieldHeight(x,z);
      const swing=isDuel?.arrival?.sway??0;
      const framing=wildView(forestWild);
      const [ox,oz]=rotateView(-(roaming?2.08:2.68)+stage*.41,
        (roaming?framing.distance:royal?8.82:9.45)+(wideShot?2.9:0),(isDuel?.wildYaw??0)+swing*(portrait?.40:1));
      const ritual=royal&&!frame.still?isDuel.pose.charge:0;
      desired.set(x+ox+wobble-ritual*.15,ground+(roaming?framing.height:royal?3.55:3.68)-stage*.12+(wideShot?1.04:0)+ritual*.22,z+oz);
      focus.set(x+(royal?.08:roaming?-.40:-.22)+wobble+ritual*.17,ground+(forestWild?1.14:royal?1.77:1.22)+ritual*.17,z-.51);
    } else if(frame.story&&castle) {
      if(frame.story==="welcome") {
        desired.set(-1.52,5.0+(portrait?1.8:0),13.75);
        focus.set(1.8,1.15,5.75);
      } else {
        desired.set(4.33,6.5+(portrait?1.23:0),-6.32+(portrait?2.9:0));
        focus.set(-.11,2.54,-14.46);
      }
    } else if(frame.intro) {
      desired.set(-.36,3.98+(portrait?1.83:0),9.08);
      focus.set(0,.93,1.08);
    } else {
      const radius=blend(portrait?8.38:7.67,portrait?5.10:4.53,inside);
      const elevation=blend(castle?4.75:3.18,portrait?3.54:3.12,inside);
      const lean=blend(castle?.54:.88,.24,inside);
      const sin=Math.sin(angle),cos=Math.cos(angle);
      desired.set(x+sin*radius-cos*lean,y+elevation,z+cos*radius+sin*lean);
      const lead=blend(castle?2.13:3.63,.82,inside);
      focus.set(x-sin*lead,y+blend(castle?.97:1.03,.98,inside),z-cos*lead);
      if(field.outlook?.rise&&x>22)focus.y+=clamp((actorSurface(focus.x,focus.z)-y)*.35,-.24,1.15);
      if(!castle)clipField(player,y,desired,inside);
    }
    if(isDuel?.pose.camera&&!frame.still) {
      const bias=isDuel.hostile?-1:1;
      const {pose}=isDuel;
      const screenScale=portrait?.54:1;
      const forestPush=pose.element==="water"||isDuel.pebble&&pose.element==="double" ? .48 : .70;
      const movement=pose.camera*(isDuel.forest?forestPush:.89)*screenScale;
      desired.x+=bias*(movement*.40+pose.orbit*.53*screenScale);
      desired.y-=movement*.28;
      desired.z-=movement;
      focus.x+=bias*pose.look*.68*screenScale;
      focus.y+=movement*.12;
      if(pose.element==="double"){
        desired.x+=bias*(pose.firstCut*.29-pose.secondCut*.37)*screenScale;
        focus.y+=pose.secondCut*.13*screenScale;
      }
      if(pose.emberForm){
        const {crouch,dive,plant}=pose.emberForm;
        const track=dive*.42+plant*.25;
        desired.x+=bias*track*screenScale;
        desired.y+=(-crouch*.14+plant*.16)*screenScale;
        desired.z-=track*.70*screenScale;
        focus.x+=bias*(track*.59-crouch*.14)*screenScale;
        focus.y+=dive*.23*screenScale;
      }
      if(isDuel.valley&&pose.springForm){
        const {rear,reach,plant}=pose.springForm;
        desired.y+=rear*.29*screenScale-plant*.21*screenScale;
        desired.x+=bias*plant*.17*screenScale;
        desired.z+=rear*.66*screenScale;
        focus.y+=(rear*.41-plant*.13)*screenScale;
        focus.x+=bias*reach*.24*screenScale;
      }
      if(isDuel.theater&&pose.galeForm){
        const {gather,sweep,brake}=pose.galeForm;
        desired.x+=bias*(gather*.19+sweep*.22)*screenScale;
        desired.y+=(gather*.17-sweep*.076)*screenScale;
        desired.z+=gather*.39*screenScale;
        focus.x+=bias*(gather*.23+sweep*.16)*screenScale;
        focus.y+=(gather*.13+sweep*.20-brake*.10)*screenScale;
      }
    }
    if(isDuel?.arrival){
      const {height,watch,land,style}=isDuel.arrival;
      const tracking=watch*(portrait?.12:.26);
      const [ax,ay,az]=isDuel.A,[bx,by,bz]=isDuel.B;
      desired.y+=height*.29-(style==="rush"?land*.32:0);
      focus.x=blend(focus.x,blend(ax,bx,.66),tracking);
      focus.y=blend(focus.y,blend(ay,by,.59)+height*.27,tracking);
      focus.z=blend(focus.z,blend(az,bz,.52),tracking);
    }
    if(isDuel?.guardianArrival){
      const {lift,camera,side}=isDuel.guardianArrival;
      desired.z+=camera*.82;
      desired.x+=side*.18;
      focus.y+=lift*.30;
    }
    if(isDuel?.onRise){
      desired.z+=isDuel.onRise*.47;
      focus.y+=isDuel.onRise*.20;
    }
    if(isDuel?.joinView&&!frame.still){
      const {A,B,footA,footB,joinView,wildYaw}=isDuel;
      const x=blend(A[0],B[0],.45),z=blend(A[2],B[2],.48);
      const base=(footA+footB)*.5;
      const [ox,oz]=rotateView(-1.51,portrait?8.42:7.18,wildYaw);
      desired.x=blend(desired.x,x+ox,joinView);
      desired.y=blend(desired.y,base+(portrait?3.51:2.82),joinView);
      desired.z=blend(desired.z,z+oz,joinView);
      focus.x=blend(focus.x,x,joinView);
      focus.y=blend(focus.y,base+1.12,joinView);
      focus.z=blend(focus.z,z,joinView);
    }
    if(isDuel?.reveal&&!frame.still) {
      const {A,footA,reveal,defeat,liftFrame}=isDuel;
      const frameX=A[0]-(defeat?.36:.48),frameY=footA+(defeat?.89:1.33),frameZ=A[2]-.13;
      desired.x=blend(desired.x,frameX+(defeat?.65:1.04),reveal);
      desired.y=blend(desired.y,footA+(defeat?2.64:2.13)+(portrait?.42:0),reveal);
      desired.z=blend(desired.z,frameZ+(portrait?6.16:5.24),reveal);
      focus.x=blend(focus.x,frameX,reveal);
      focus.y=blend(focus.y,frameY,reveal);
      focus.z=blend(focus.z,frameZ,reveal);
      desired.y+=liftFrame*.38;
      desired.z+=liftFrame*.66;
      focus.y+=liftFrame*.82;
      if(reveal>.05&&frame.battle.guardian)clipBattle(isDuel);
    }
    const wildDuel=isDuel&&!frame.battle.guardian;
    if(wildDuel){
      framingGuard.frame([hero,...fightActors],environment.duelObstacles??environment.obstacles);
      framingGuard.protect(desired,focus);
    }else{
      framingGuard.clear();
      for(const prop of environment.cameraProps??[])prop.setCovered(false,frame.dt);
    }
    if(!view || (changed&&(frame.still||wildDuel||compact))) {view=desired.clone();look=focus.clone();}
    const easing=1-Math.exp(-frame.dt*(mode==="field"?6.45:4.79));
    view.lerp(desired,easing);
    look.lerp(focus,easing);
    if(onFoot&&!castle&&inside>.04)clipField(player,y,view,inside);
    else if(onFoot&&!castle&&field.outlook)clipField(player,y,view);
    if(wildDuel){
      framingGuard.protect(view,look);
      framingGuard.read(view,environment.cameraProps,frame.dt);
    }
    camera.position.copy(view);
    camera.lookAt(look);
    if(compact){
      const close=isDuel.reveal>.61;
      duelFraming.compose(camera,look,close?[hero,fightActors[0]]:[hero,...fightActors],size[0],size[1],frame.dt,frame.still);
    }else{
      if(isDuel?.pose.bank&&!portrait&&!frame.still)camera.rotateZ(isDuel.pose.bank*(isDuel.hostile?1:-1)*.047);
      if(isDuel?.arrival&&!portrait)camera.rotateZ(isDuel.arrival.bank*.029);
      if(scenic){
        const close=Math.max(isDuel.reveal,isDuel.joinView)>.68;
        duelFraming.scenic(camera,close?[hero,fightActors[0]]:[hero,...fightActors],size[0],size[1],desiredFov,frame.dt,frame.still,!close);
      }
    }
    fieldView=onFoot?indoors:null;
    sky.position.copy(view);
  }

  function accessibleView(anchor,from,minHit,padding=0,obstacles=environment.obstacles) {
    const length=anchor.distanceTo(from);
    ray.origin.copy(anchor);
    ray.direction.copy(from).sub(anchor).normalize();
    let nearest=length;
    for(const [x,base,z,dx,dz,h] of obstacles) {
      cameraBox.min.set(x-dx-padding,base,z-dz-padding);
      cameraBox.max.set(x+dx+padding,base+h,z+dz+padding);
      if(ray.intersectBox(cameraBox,collision)) {
        const hit=anchor.distanceTo(collision);
        if(hit<nearest&&hit>minHit)nearest=hit;
      }
    }
    return nearest;
  }

  function clipField(player,y,eye,indoors=0) {
    const anchor=fieldEyeAnchor.set(player.x,y+1.48,player.z);
    const length=anchor.distanceTo(eye);
    const expanded=Boolean(field.outlook);
    if(indoors>.04){
      const hit=accessibleView(anchor,eye,.07,.12);
      if(hit<length)eye.copy(anchor).addScaledVector(ray.direction,Math.max(.60,hit-.23));
      return;
    }
    const guard=expanded?.29:0;
    const nearest=accessibleView(anchor,eye,expanded?.09:.68,guard);
    if(nearest>=length)return;
    if(!expanded){
      eye.copy(anchor).addScaledVector(ray.direction,Math.max(2,nearest-.30));
      return;
    }
    let fit=nearest/length;
    if(nearest<4.65){
      const dx=eye.x-anchor.x,dz=eye.z-anchor.z,ground=Math.max(.01,Math.hypot(dx,dz));
      safeView.copy(eye);
      for(const [side,lift,back] of [[-.92,.15,1],[.92,.15,1],[-1.86,.48,1],[1.86,.48,1],[-3.50,1.38,.78],[3.50,1.38,.78],[0,3.4,.47],[-2.76,2.55,.42],[2.76,2.55,.42]]){
        cameraProbe.set(anchor.x+dx*back+dz/ground*side,eye.y+lift,anchor.z+dz*back-dx/ground*side);
        const clear=accessibleView(anchor,cameraProbe,.09,guard)/anchor.distanceTo(cameraProbe);
        if(clear>fit+.012){fit=clear;safeView.copy(cameraProbe);}
        if(fit>.997)break;
      }
      eye.copy(safeView);
    }
    if(fit<.997){
      const reach=eye.distanceTo(anchor);
      if(reach*fit>2.85)eye.lerp(anchor,1-(fit-.040));
      else eye.set(anchor.x+(eye.x-anchor.x)*.21,anchor.y+3.45,anchor.z+(eye.z-anchor.z)*.21);
    }
  }

  function clipBattle({A,footA,defeat}) {
    portraitFriend.set(A[0]+(defeat?.21:0),footA+(defeat?.47:1.04),A[2]+(defeat?.08:0));
    portraitHero.copy(hero.root.position);portraitHero.y+=defeat?1.13:1.40;
    const clearFraction=(point,eye)=>accessibleView(point,eye,.20,.19)/Math.max(.25,point.distanceTo(eye));
    const visibility=eye=>Math.min(clearFraction(focus,eye),clearFraction(portraitFriend,eye),
      hero.root.visible?clearFraction(portraitHero,eye):1);
    let available=visibility(desired);
    if(available>.985)return;
    safeView.copy(desired);
    for(const [lateral,vertical] of [[-1.24,0],[1.24,0],[.10,.67],[-2.42,-.39],[2.42,-.39],[.45,-.74]]) {
      cameraProbe.copy(desired);cameraProbe.x+=lateral;cameraProbe.y+=vertical;
      const visibilityAtProbe=visibility(cameraProbe);
      if(visibilityAtProbe>available+.025){available=visibilityAtProbe;safeView.copy(cameraProbe);}
      if(visibilityAtProbe>.985)break;
    }
    const center=clearFraction(focus,safeView);
    const fraction=center>.985?1:clamp(center-.045,.33,1);
    desired.copy(focus).lerp(safeView,fraction);
  }

  function draw(frame) {
    if(lost) return;
    configureQuality();
    calibrate(frame.interval??frame.dt);
    setFriend(frame.friend?.key??"");
    const arena=field.id==="castle"&&frame.battle;
    arenaRoot.visible=Boolean(arena);
    staticRoot.visible=!arena;
    if(keeper)keeper.root.visible=field.id==="castle"&&!arena;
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
    const lightMode=quality==="light"||scaleFactor<.77;
    const surface=arena?arenaSurface:actorSurface;
    surfaceMotion.draw(duel,frame.fx,frame.time,surface,lightMode,frame.still);
    guardianShow.draw(duel,frame.fx,frame,surface,lightMode);
    let lens=null;
    if(duel) {
      const {A,B,footA,footB,hostile,wardRadius,waterStart,waterEnd,sockets,strikeGround}=duel;
      const hit=frame.fx;
      const light=lightMode;
      if(environment.pond&&!frame.still&&hit!==pondImpact&&duel.pose.element==="water"&&hit?.amount>0
        &&(frame.time-hit.time)*1000>=hit.delay){
        pondImpact=hit;
        const target=waterEnd??(hostile?A:B),source=waterStart??(hostile?B:A);
        const impactTime=hit.time+hit.delay/1000,force=Math.min(1.2,.56+hit.amount*.017);
        environment.pond.contact(target,impactTime,force);
        environment.floor?.soak(target,source,impactTime,force);
        if(duel.forest)runoff.hit(fightActors[hostile?0:1],target,source,impactTime,force);
      }
      if(environment.gorge&&!frame.still&&hit!==pondImpact&&duel.pose.element==="springStep"&&hit?.amount>0
        &&duel.pose.age>=SPRING_PLANT){
        pondImpact=hit;
        environment.gorge.contact(strikeGround??B,hit.time+SPRING_PLANT);
      }
      runoff.draw(frame.time,fieldHeight,light,frame.still);
      dewLitter.draw(hit,duel,frame.time,fieldHeight,light,frame.still);
      if(field.id==="forge")forgeTrail.draw({...duel,time:frame.time,terrain:fieldHeight,light,still:frame.still});
      if(duel.forge&&!frame.still){
        if(duel.metalHit&&duel.coolingAge>=0)furnaceVapor.contact(hit,waterEnd??B);
        const hammering=hostile&&duel.pose.element==="forgeSlam";
        const stacks=hammering?fightActors[1].exhaustAnchors(waterOrigin):null;
        furnaceVapor.draw(frame.time,stacks,duel.pose.age,light);
      }else furnaceVapor.clear();
      moments.draw({...duel,enemy:frame.battle.enemy,light,still:frame.still});
      const royalAttack=duel.stance&&moonCourt.draw({...duel,stage:duel.castleStage,fx:hit,enemy:B,target:A,foot:footA,light,still:frame.still,time:frame.time});
      if(!duel.stance)moonCourt.clear();
      if(duel.attempt||duel.joined||royalAttack)spectacle.clear();
      else spectacle.draw(frame.fx,duel.pose,waterStart??(hostile?B:A),waterEnd??(hostile?A:B),hostile?footB:footA,hostile?footA:footB,camera,
        {still:frame.still,light,wardRadius,contactAnchored:Boolean(waterEnd),sockets,strikeGround,waterNormal:duel.waterNormal,
          waterTerrain:duel.observatory||field.id==="castle"?undefined:actorSurface,
          terrain:duel.forge?actorSurface:duel.valley||(duel.pose.emberForm&&(duel.forest||duel.theater))?fieldHeight:undefined});
      camera.updateMatrixWorld();
      const actorDepth=-projected.set(...A).applyMatrix4(camera.matrixWorldInverse).z;
      const rivalDepth=-projected.set(...B).applyMatrix4(camera.matrixWorldInverse).z;
      const target=waterEnd??(hostile?A:B);
      projected.set(...target).project(camera);
      lens={far:blend(Math.max(actorDepth,rivalDepth)+1.09,actorDepth+1.68,duel.reveal),
        blur:duel.pose.live&&!frame.still?.35:duel.forest?.47:.51,x:(projected.x+1)*.5,y:(projected.y+1)*.5,
        impact:frame.still||!frame.fx?.amount?0:duel.pose.contact};
      if(duel.stance&&!light)lens.palace={...duel.origin,stage:duel.castleStage};
      const heat=spectacle.emberHeat;
      if(heat&&!light&&!frame.still){
        const depth=-projected.set(heat.x,heat.y+.17,heat.z).applyMatrix4(camera.matrixWorldInverse).z;
        projected.set(heat.x,heat.y+.17,heat.z).project(camera);
        lens.heat={x:(projected.x+1)*.50,y:(projected.y+1)*.50,depth:Math.max(depth,actorDepth,rivalDepth)+.33,weight:heat.weight};
      }
      if(frame.fx?.amount&&impactAnchor&&duel.pose.live) {
        const victim=fightActors[hostile?0:1];
        const [x,y]=duelFraming.damage(camera,victim,[hero,...fightActors],size[0],size[1],hostile?-1:1,compactLayout.matches);
        impactAnchor(x,y);
      }
    }
    const {x,z}=duel?.origin??frame.player;
    if(field.id==="forest") sunlight.position.set(x-11.84,21.56,z-11.02);
    else if(field.id==="forge") sunlight.position.set(x-12,17,z-9.7);
    else if(field.id==="village") sunlight.position.set(x-11.9,16.7,z-8.5);
    else if(field.id==="pier") sunlight.position.set(x+7.8,20,z-12.7);
    else sunlight.position.set(x-12,23,z+10);
    sunlight.target.position.set(x,0,z-3.5);
    if(gl.shadowMap.enabled){
      const active=frame.player.moving||Boolean(duel||frame.intro||frame.story);
      const interval=quality==="high"?(duel?0:active?.028:.090):(active?.037:.110);
      if(gl.shadowMap.needsUpdate||frame.time-lastShadowAt>=interval){
        gl.shadowMap.needsUpdate=true;
        lastShadowAt=frame.time;
        shadowUpdates++;
      }
    }
    const forest=field.id==="forest",clock=frame.still?0:frame.time;
    const floor=environment.floor;
    const directContact=contacts.available&&frame.battle?.expedition!=="observatory";
    const actorShadows=!floor&&!directContact;
    hero.contactShadow.visible=actorShadows;
    if(friend)friend.contactShadow.visible=actorShadows;
    for(const battler of fightActors)battler.contactShadow.visible=actorShadows;
    contacts.update(directContact?[hero,duel?fightActors[0]:friend,duel?fightActors[1]:null]:[],
      x,z,actorSurface,sunlight.position,gl.shadowMap.enabled);
    floor?.update(frame.time,frame.still,hero,duel?fightActors[0]:friend,duel?fightActors[1]:null,duel);
    environment.harbor?.wash(duel&&!frame.still?spectacle.tideTrack:null,frame.time,frame.still);
    environment.marketWind?.(duel?spectacle.lanternTrack:null,frame);
    environment.gardenWind?.(duel?spectacle.gardenWind:null,frame);
    environment.forgeDistrict?.react(duel?.pose,frame.still);
    environment.forgeCourt?.react(duel?.pose,frame.still);
    villageRest?.draw(frame,quality,fieldHeight);
    dewLightFrame(forest,clock,quality);
    dewPortraitFrame({duel,quality,scale:scaleFactor,still:frame.still,time:clock,pond:field.pond,
      amount:frame.fx?.amount,waterFront:spectacle.waterCast.front});
    finish.draw(scene,camera,quality,scaleFactor,field.id,lens,clock,sunlight.shadow,duel?.footA??fieldHeight(x,z));
    paintedEncounter=frame.battle?.enemy??"";
  }

  return {setField,draw,qualitySet,available:true,modern:true,
    onContextLost(callback){onContextLost=callback;},
    get hasRoseGlass(){return glass.ready;},
    get report(){return {mode:quality,pixelRatio:size[2],shadow:shadowMode,shadowUpdates,fieldActors:wildActors.size,starterModels:starterActors.length,
      ...finish.report,paintedEncounter,outlook:outlookScenery?.name,
      fieldCamera:fieldView&&{area:fieldView.area,weight:fieldView.weight,eye:camera.position.toArray(),
        focus:look.toArray(),roofs:(environment.rooms??starCourt?.rooms)?.map(({name,roof})=>[name,roof.visible])},
      woodlandAtlas:environment?.hasWoodlandAtlas??false,mossBlades:environment?.mossBlades??0,pond:environment?.pond?.report(),encounter:moments.report,moonCourt:moonCourt.report,
      guardianArrival,guardianShow:guardianShow.report,
      wildFraming:framingGuard.report,compactFraming:duelFraming.report,forestFraming:duelFraming.scenicReport,
      forgeScuff:forgeTrail.report,forgeDistrict:environment?.forgeDistrict?.report,forgeCourtFlare:environment?.forgeCourt?.flare,
      forgeCourt:environment?.forgeCourt?.report,groundContact:contacts.report,forgeStance:fightActors[1]?.forgeStance,
      forgeTemper:fightActors[1]?.forgeTemper,forgeVapor:furnaceVapor.report,
      village:field.id==="village"?environment?.report:null,villageCare:villageRest?.report,
      gardenBlooms:environment?.gardenBlooms??0,gardenCourt:environment?.gardenCourt,characterMaterials:characterMaterialsReady(),explorerGesture:hero.gesture,
      waterGathering:spectacle.waterGathering,waterCast:spectacle.waterCast,woodlandRunoff:runoff.report,sporeGust:spectacle.sporeGust,
      dewPerformance:actingInDew,dewPortrait:dewPortraitReport(),dewImpactLitter:dewLitter.report,waveOtter:fightActors[0]?.waveOtter,
      dewOpening:openingInDew,umbrellaElder:fightActors[1]?.umbrellaElder,
      pebbleStance:(fightActors[0]??friend)?.pebbleStance,
      acornStance:(fightActors[0]??friend)?.acornStance,
      techniqueMotion:fightActors.length?{ally:fightActors[0]?.technique,rival:fightActors[1]?.technique}:null,
      forgeImpact:spectacle.forgeImpact,pierWave:spectacle.pierWave,pierDeck:environment?.harbor?.deck,leafCuts:spectacle.leafCuts,
      pierStance:fightActors[1]?.pierStance,pierCoast:environment?.harbor?.coast,
      springStep:spectacle.springStep,forestGround:environment?.floor?.report,forestCanopy:environment?.canopy?.report,
      forestFerns:environment?.fernBanks,gorge:environment?.gorge?.report,
      regionalScenery:(arenaRoot?.visible?arenaDetail:fieldDetail)?.report,surfaceMotion:surfaceMotion.report,
      market:environment?.market,lanternGust:spectacle.lanternGust,emberCharge:spectacle.emberCharge,petalGale:spectacle.petalGale,frameTime:avgInterval};}
  };
}
