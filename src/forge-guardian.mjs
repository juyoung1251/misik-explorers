import * as T from "three";
import { PI, clamp, joint, put, smooth } from "./visual.mjs";
import { model, paint, stitch, swell } from "./character-craft.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const soot=new T.Color("#43363a"),bronze=new T.Color("#bb7742"),brass=new T.Color("#e7ba79");
const steel=new T.Color("#685d59"),ash=new T.Color("#a58b74"),oxide=new T.Color("#806958");

function brassDye(out,a,y) {
  const ribs=.5+.5*Math.cos(a*6+y*5.7);
  const tempered=.5+.5*Math.sin(a*4.0-y*10.1);
  out.copy(soot).lerp(bronze,.61+ribs*.19).lerp(brass,.12+smooth(.12,.64,y)*(.37+tempered*.21));
  out.lerp(oxide,(1-smooth(.065,.30,y))*(.07+.13*tempered));
}

function ironDye(out,a,y) {
  const light=.5+.5*Math.cos(a*3.0+y*9.3);
  out.copy(soot).lerp(steel,.52+light*.33).lerp(ash,smooth(-.10,.25,y)*.36);
}

const forgedPaint=new Map();
function forged(kind) {
  if(forgedPaint.has(kind))return forgedPaint.get(kind);
  const brass=kind==="brass";
  const material=new T.MeshPhysicalMaterial({vertexColors:true,metalness:brass?.43:.27,roughness:brass?.46:.62,
    clearcoat:brass?.34:.14,clearcoatRoughness:.39});
  material.customProgramCacheKey=()=>`forge-hammered-${kind}`;
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 alloyUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nalloyUV=uv;");
    shader.fragmentShader=`
      varying vec2 alloyUV;
      float forgeHash(vec2 p){return fract(sin(dot(p,vec2(89.42,151.79)))*23841.57);}
      float hammerDimple(vec2 p){
        vec2 cell=floor(p),f=fract(p)-.5;
        vec2 offset=vec2(forgeHash(cell),forgeHash(cell+12.0))-.5;
        vec2 q=(f-offset*.34)*vec2(1.13,1.);
        return (1.-smoothstep(.13,.53,length(q)))*(.44+forgeHash(cell-7.0)*.56);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 metalGrid=alloyUV*vec2(59.,44.);
      float hammering=hammerDimple(metalGrid);
      float fine=sin(alloyUV.x*431.+sin(alloyUV.y*39.)*.81)*cos(alloyUV.y*317.-alloyUV.x*97.);
      float resolve=1.-smoothstep(.24,.95,max(fwidth(metalGrid.x),fwidth(metalGrid.y)));
      float file=pow(.5+.5*sin(alloyUV.x*279.+alloyUV.y*103.+sin(alloyUV.y*48.)*.31),12.)*resolve;
      float patina=smoothstep(.24,.90,sin(alloyUV.x*29.+alloyUV.y*18.)*cos(alloyUV.y*31.-alloyUV.x*16.));
      float scar=pow(.5+.5*sin(alloyUV.x*107.-alloyUV.y*81.),13.)*pow(.5+.5*cos(alloyUV.y*73.+alloyUV.x*27.),8.);
      float tarnish=pow(.5+.5*sin(alloyUV.x*6.283*3.+cos(alloyUV.y*7.)*1.02),4.)*patina;
      diffuseColor.rgb*=1.+patina*.12-hammering*.15*resolve+file*.14+scar*.34;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.69,1.07,1.12),tarnish*.43);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+patina*.19-hammering*.13*resolve,0.,1.);
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      float grainHeight=(hammering*.0018+fine*.00022)*resolve;
      vec3 xStep=dFdx(-vViewPosition),yStep=dFdy(-vViewPosition);
      vec3 xLift=cross(yStep,normal),yLift=cross(normal,xStep);
      float det=dot(xStep,xLift);
      if(abs(det)>.0000001)normal=normalize(abs(det)*normal-sign(det)*(dFdx(grainHeight)*xLift+dFdy(grainHeight)*yLift));
    `);
  };
  dappledMaterial(material);
  forgedPaint.set(kind,material);
  return material;
}

function cast(root,id,rows,pos,alloy,shape,around=42) {
  const golden=alloy==="brass";
  const mesh=model(root,id,rows,pos,"#ffffff","brass",{tint:golden?brassDye:ironDye,deform:shape,around});
  mesh.material=forged(alloy);
  return mesh;
}

function squared(a) {
  return (Math.abs(Math.cos(a))**4.3+Math.abs(Math.sin(a))**4.3)**(-1/4.3);
}

function coalMaterial() {
  const material=new T.MeshStandardMaterial({color:"#71341d",roughness:.74});
  const heat={value:0},time={value:0};
  material.customProgramCacheKey=()=>"forge-burning-coal";
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{coalHeat:heat,coalTime:time});
    shader.vertexShader="varying vec2 coalUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ncoalUV=uv;");
    shader.fragmentShader="varying vec2 coalUV;uniform float coalHeat,coalTime;\n"+shader.fragmentShader.replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      float briquette=sin(coalUV.x*42.+sin(coalUV.y*23.)*1.4)*cos(coalUV.y*37.-sin(coalUV.x*15.)*1.6);
      float cracks=1.-smoothstep(.04,.31,abs(briquette));
      float draw=.5+.5*sin(coalUV.x*12.+coalUV.y*27.-coalTime*4.);
      vec3 coal=mix(vec3(.56,.075,.008),vec3(1.,.51,.104),.19+.59*cracks+draw*.21);
      totalEmissiveRadiance+=coal*(.24+coalHeat*1.37)*(.31+cracks*.71+draw*.25);
    `);
  };
  return {material,heat,time};
}

function heatedCopper() {
  return new T.MeshStandardMaterial({color:"#ac6236",emissive:"#ff6721",emissiveIntensity:.09,
    metalness:.24,roughness:.39});
}

function castBand(parent,y,wide,deep,accent,heat) {
  cast(parent,"forge-gauntlet-shackle-"+y,[[y-.026,wide-.014,deep-.011],[y-.011,wide,deep],
    [y+.012,wide,deep],[y+.025,wide-.013,deep-.010]],[0,0,-.003],"iron",squared,42);
  const seam=stitch(parent,[[-wide*.80,y,-deep*.68],[-wide*.54,y,-deep*.94],[0,y,-deep*1.055],
    [wide*.54,y,-deep*.94],[wide*.80,y,-deep*.68]],.008,accent,"brass");
  seam.material=heat;
  return seam;
}

export function forgeGuardian(body,groups) {
  const dark="#4a3733",trim="#cea274",gold="#e6bb81",edge="#96603f",enamel="#3d6261";
  const coal=coalMaterial();
  const furnace=groups.forge={plates:[],hammers:[],legs:[],vents:[],eyes:[],coal,report:{},smokeSockets:[]};
  cast(body,"forge-charred-underbody",[[.125,.18,.21],[.23,.38,.471],[.355,.527,.626],[.572,.546,.669],
    [.726,.482,.567],[.827,.325,.408],[.852,.04,.093]],[0,0,.112],"iron",(a,y)=>1+.039*Math.sin(a*8+y*12));
  const chamber=cast(body,"forge-hearth",[[.518,.219,.31],[.621,.296,.458],[.760,.312,.458],
    [.857,.247,.342],[.905,.147,.224],[.926,.043,.067]],[0,0,.176],"iron",squared,36);
  chamber.material=coal.material;chamber.userData.material=true;
  for(let i=0;i<6;i++){
    const z=-.236+i*.166;
    const rib=joint(body,0,.803+Math.sin(i*.57)*.066,z);
    rib.rotation.z=.048*Math.sin(i*1.3);
    stitch(rib,[[-.290,-.063,0],[-.195,.009,-.003],[0,.037,0],[.195,.009,-.003],[.290,-.063,0]],
      .025,i%2?trim:edge,"brass");
    swell(rib,[0,.063,0],[.033,.014,.031],i%2?enamel:gold,"glaze").castShadow=false;
  }
  for(const side of [-1,1]){
    const plate=joint(body,side*.210,.490,.315);
    const railHeat=heatedCopper(),handHeat=heatedCopper();
    furnace.plates.push({node:plate,side,heat:railHeat});
    const shell=[[.010,.131,.263],[.034,.253,.463],[.130,.349,.584],[.279,.364,.586],
      [.414,.308,.504],[.550,.221,.403],[.649,.133,.272],[.704,.049,.115],[.716,.015,.051]];
    cast(plate,"forge-cast-wing-case",shell,[0,0,0],"brass",(a,y)=>1+.054*Math.cos(a*6+y*13)+.025*Math.sin(a*13-y*17),56);
    cast(plate,"forge-shell-rolled-edge",[[.033,.270,.459],[.053,.307,.511],[.067,.315,.521],[.089,.310,.512]],
      [0,0,0],"iron",(a,y)=>1+.034*Math.cos(a*6+y*10),44);
    const outer=[[side*.179,.130,-.524],[side*.278,.220,-.397],[side*.360,.264,-.150],
      [side*.348,.323,.153],[side*.235,.378,.420],[side*.103,.370,.506]];
    stitch(plate,outer,.030,edge,"brass");
    stitch(plate,outer.map(([x,y,z])=>[x+side*.012,y+.016,z]),.013,gold,"brass");
    const conduit=[[side*.202,.160,-.504],[side*.308,.205,-.379],[side*.371,.240,-.138],
      [side*.350,.292,.190],[side*.244,.319,.431]];
    stitch(plate,conduit,.017,dark,"brass");
    const seam=stitch(plate,conduit.map(([x,y,z])=>[x+side*.010,y,z-.004]),.008,gold,"brass");
    seam.material=railHeat;seam.userData.material=true;
    for(let i=0;i<5;i++){
      const x=side*(.341-.015*i),y=.162+i*.065,z=-.264+i*.151;
      const slat=joint(plate,x,y,z);
      slat.rotation.z=side*(.18+i*.078);slat.rotation.y=-side*.13;
      put(slat,"box",0,0,0,.062,.082,.115,paint("brass",dark),{pitch:.14});
      const vent=put(slat,"box",side*.035,.003,0,.014,.041,.078,coal.material,{cast:false,pitch:.14});
      const vane=joint(slat,side*.038,.023,0);
      put(vane,"box",side*.011,0,0,.013,.034,.090,paint("brass",trim),{cast:false});
      furnace.vents.push({vent,height:.041,vane,side,order:i});
      if(i===1||i===3)furnace.smokeSockets.push(joint(slat,side*.091,.019,0));
      swell(plate,[side*(.295-i*.018),y+.066,z-.056],[.035,.026,.029],i===2?enamel:gold,i===2?"glaze":"brass");
    }
    for(let i=0;i<3;i++){
      const hip=joint(body,side*.440,.383,-.104+i*.304);
      const knee=joint(hip,side*(.269+i*.011),.016,.050+i*.015);
      const sole=joint(knee,side*.175,-.175,.057);
      groups.legs.push(hip);furnace.legs.push({hip,knee,sole,side,index:i});
      const femur=cast(hip,"forge-segmented-thigh",[[-.016,.061,.062],[.015,.097,.098],[.112,.114,.104],
        [.232,.099,.081],[.274,.083,.075]],[0,0,0],"brass",(a,y)=>1+.077*Math.cos(a*5+y*11),28);
      femur.rotation.z=-side*PI*.48;
      swell(knee,[0,.003,.001],[.129,.125,.121],"#62473a","brass");
      const shank=cast(knee,"forge-knuckled-shin",[[-.257,.057,.071],[-.207,.081,.088],[-.100,.094,.095],
        [-.033,.094,.101],[.026,.085,.087]],[side*.022,0,0],"iron",squared,26);
      shank.rotation.z=side*.65;
      cast(sole,"forge-cloven-shoe",[[-.195,.077,.114,0,-.038],[-.177,.138,.162,0,-.047],
        [-.114,.152,.174,0,-.045],[-.053,.104,.106,0,-.015],[.018,.092,.083]],
        [0,0,0],"iron",squared,30);
      stitch(sole,[[side*.113,-.15,-.107],[side*.04,-.161,-.189],[-side*.075,-.157,-.164]],.012,trim,"brass");
    }
    const arm=joint(body,side*.405,.558,-.385);
    groups.arms.push(arm);
    const hammer=joint(arm,side*.329,-.082,-.276);
    hammer.rotation.x=-1.24;
    const tip=joint(hammer,0,.364,-.006);
    furnace.hammers.push({arm,hammer,tip,side,heat:handHeat});
    stitch(arm,[[0,0,.031],[side*.171,.024,-.035],[side*.278,-.030,-.178],[side*.329,-.082,-.276]],.107,"#725c50","stone");
    swell(arm,[side*.259,-.027,-.181],[.145,.129,.160],"#674337","brass");
    cast(hammer,"forge-anvil-gauntlet",[[-.190,.076,.083],[-.151,.146,.137],[-.072,.206,.164],
      [.055,.228,.173],[.183,.221,.166],[.264,.205,.150],[.295,.170,.133]],[0,0,0],"brass",squared,52);
    cast(hammer,"forge-hardened-striking-cap",[[.245,.204,.147],[.270,.222,.167],[.316,.222,.167],
      [.347,.193,.152],[.364,.164,.129]],[0,0,-.006],"iron",squared,48);
    castBand(hammer,.098,.233,.178,gold,handHeat);
    castBand(hammer,.267,.220,.162,gold,handHeat).userData.material=true;
    for(const x of [-.123,0,.123]){
      stitch(hammer,[[x,.115,-.177],[x*1.12,.157,-.186],[x,.210,-.170],[x*.75,.242,-.166]],.010,gold,"brass");
      swell(hammer,[x,.151,-.179],[.023,.027,.022],x===0?enamel:gold,x===0?"glaze":"brass");
    }
    for(const flank of [-1,1])for(const y of [.026,.224]){
      swell(hammer,[flank*.153,y,-.160],[.024,.024,.019],gold,"brass");
    }
  }
  const head=groups.head;head.position.set(0,.660,-.548);
  groups.waterContact=joint(head,0,-.080,-.242);
  groups.cameraFace=joint(head,0,.075,-.249);
  cast(head,"forge-charcoal-face",[[-.222,.092,.086,0,-.031],[-.187,.229,.179],[-.088,.303,.242,0,-.019],
    [.052,.321,.246,0,-.016],[.176,.294,.204],[.240,.199,.139],[.265,.075,.064]],[0,0,0],"iron",
    (a,y)=>1+.055*Math.cos(a*4+y*10),48);
  cast(head,"forge-brow-crest",[[.085,.080,.116,0,-.095],[.112,.198,.178,0,-.086],
    [.158,.252,.204,0,-.057],[.216,.210,.169,0,-.048],[.270,.129,.084,0,-.026],
    [.289,.045,.051,0,-.007]],[0,0,0],"brass",(a,y)=>1+.053*Math.cos(a*9+y*33),42);
  stitch(head,[[-.128,.144,-.241],[-.075,.187,-.253],[0,.225,-.213],[.075,.187,-.253],[.128,.144,-.241]],
    .013,gold,"brass");
  swell(head,[0,.155,-.274],[.041,.045,.019],enamel,"glaze").castShadow=false;
  furnace.iris=new T.MeshPhysicalMaterial({color:"#ffb863",emissive:"#cf5d18",emissiveIntensity:.32,
    roughness:.25,clearcoat:.65,clearcoatRoughness:.26});
  for(const side of [-1,1]){
    const eye=joint(head,side*.168,.052,-.266);
    eye.rotation.y=-side*.369;eye.rotation.z=side*.163;
    eye.scale.set(1.08,1.12,1);
    const rim=swell(eye,[0,0,0],[.120,.094,.041],trim,"brass");
    rim.castShadow=false;
    swell(eye,[0,0,-.027],[.103,.076,.031],"#382525","stone");
    const lid=joint(eye,0,0,-.053);
    swell(lid,[0,.002,0],[.086,.065,.023],"#995a33","glaze");
    const gaze=joint(lid,-side*.013,0,-.021);
    const iris=swell(gaze,[0,0,0],[.053,.056,.014],gold,"glaze");
    iris.material=furnace.iris;iris.userData.material=side===-1;
    const pupil=swell(gaze,[0,0,-.013],[.025,.043,.009],"#2b1b1a","eye");
    pupil.castShadow=false;
    swell(gaze,[-.015,.019,-.020],[.010,.011,.005],"#fff0c3","glaze").castShadow=false;
    const shutter=joint(eye,0,.052,-.043);
    shutter.rotation.z=-side*.07;
    stitch(shutter,[[-side*.101,-.013,.004],[-side*.047,.018,-.022],[.024,.019,-.024],[side*.103,-.014,.009]],
      .025,edge,"brass");
    stitch(shutter,[[-side*.091,-.001,-.012],[-side*.048,.022,-.035],[.024,.022,-.036],[side*.088,-.005,-.009]],
      .008,gold,"brass");
    furnace.eyes.push({lid,shutter,gaze,side});
    stitch(head,[[side*.229,-.009,-.270],[side*.268,-.046,-.219],[side*.265,-.116,-.186],
      [side*.220,-.177,-.215],[side*.149,-.190,-.250]],.020,edge,"brass");
    stitch(head,[[side*.231,-.023,-.278],[side*.269,-.069,-.227],[side*.253,-.136,-.214],
      [side*.205,-.178,-.242]],.007,gold,"brass");
    const horn=joint(head,side*.220,.142,-.013);
    groups.ears.push(horn);
    stitch(horn,[[0,-.022,0],[side*.073,.148,-.040],[side*.107,.265,-.119],[side*.064,.379,-.221]],.041,trim,"brass");
    swell(horn,[side*.065,.379,-.216],[.071,.110,.071],"#9d784c","brass");
    const bulb=swell(horn,[side*.067,.396,-.255],[.043,.068,.045],"#eea03c");
    bulb.material=coal.material;
  }
  const grate=joint(head,0,-.116,-.270);
  swell(grate,[0,0,0],[.145,.081,.031],edge,"brass");
  swell(grate,[0,.001,-.017],[.130,.068,.030],"#2e2221","stone");
  furnace.muzzle=joint(grate,0,.012,-.075);
  for(let i=-2;i<=2;i++){
    const slat=put(grate,"box",i*.032,Math.abs(i)*.006,-.024,.012,.049-Math.abs(i)*.006,.011,coal.material,{cast:false,tilt:i*.09});
    furnace.vents.push({vent:slat,height:slat.scale.y,order:Math.abs(i)});
    put(grate,"box",i*.041,0,-.040,.009,.077-Math.abs(i)*.007,.020,paint("brass",trim),{cast:false,tilt:i*.12});
  }
  return furnace;
}

const pulse=(age,start,crest,wait,stop)=>smooth(start,crest,age)*(1-smooth(wait,stop,age));

export function poseForgeGuardian(body,groups,pose,scratch) {
  const {plates,hammers,legs,vents,eyes,coal,iris,report}=groups.forge;
  const {time,still,phase,gait,charge,landing,strike,recover,flinch,hurt,guardPose,counterweight,
    age,element,forgePlant,terrain,focusTarget,coolingAge}=pose;
  const slam=element==="forgeSlam"&&!still;
  const cool=pulse(coolingAge,0,.078,.17,.79);
  const pressure=slam?pulse(age,.036,.217,.307,.528):0;
  const discharge=slam?pulse(age,.490,.561,.608,.790):0;
  const idle=still?0:.5+.5*Math.sin(time*5.8);
  const heat=clamp(.16+idle*.10+pressure*.77+discharge*.79+strike*.20-guardPose*.12-cool*.39,0,1);
  coal.heat.value=heat;
  coal.time.value=still?0:time;
  iris.emissiveIntensity=.28+pressure*.55+discharge*.24-cool*.18;
  for(const {vent,height,vane,side,order} of vents){
    const ventPressure=slam?pulse(age,.032+order*.025,.226+order*.031,.342+order*.025,.56):0;
    const open=clamp(.15+ventPressure*.86+recover*.16-cool*.60-guardPose*.14,0,1);
    vent.scale.y=height*(.75+.55*open+.20*landing);
    if(vane)vane.rotation.z=side*(.13+open*1.11+discharge*.26);
  }
  const blink=still?0:1-smooth(.019,.102,Math.abs(time%5.6-3.73));
  const openness=clamp((1-blink*.91)*(1-charge*.36-flinch*.64-cool*.66+hurt*.14),.08,1.08);
  const look=scratch.target.set(0,0,0);
  if(focusTarget){
    groups.head.worldToLocal(look.copy(focusTarget));
    const distance=Math.max(.28,Math.hypot(look.x,look.z));
    const yaw=clamp(Math.atan2(-look.x,-look.z),-.63,.63);
    const pitch=clamp(Math.atan2(look.y,distance),-.39,.39);
    look.set(yaw,pitch,0);
  }
  groups.head.rotation.y+=look.x*(.48-pressure*.18);
  groups.head.rotation.x+=look.y*.35;
  for(const {lid,shutter,gaze,side} of eyes){
    lid.scale.y=openness;
    gaze.position.x=clamp(-look.x*.040-side*.009,-.028,.028);
    gaze.position.y=clamp(look.y*.063-.005*pressure,-.020,.018);
    shutter.position.y=.052-(1-openness)*.066+discharge*.014;
    shutter.rotation.z=side*(-.09-pressure*.24+cool*.27+hurt*.12);
  }
  report.pressure=pressure;report.discharge=discharge;report.cool=cool;report.heat=heat;
  report.gaze=look.x;report.openness=openness;
  for(const {node:plate,side,heat:rail} of plates){
    const chargeAt=side<0?age:age-.068;
    const flow=slam?pulse(chargeAt,.037,.239,.320,.566):0;
    const returnLift=slam?pulse(chargeAt,.588,.714,.782,1.042):0;
    const shock=pulse(coolingAge,side<0?.005:.079,side<0?.084:.161,.181,.546);
    const open=clamp(.103+flow*.86+returnLift*.30-guardPose*.14-flinch*.08-shock*.29,0,1);
    plate.position.x=side*(.210+open*.139);
    plate.position.y=.490+open*.083;
    plate.rotation.set(-open*.20+landing*.19+shock*.17,side*(open*.15-counterweight*.11),
      -side*(.215+open*.61)+side*shock*.19-flinch*.11);
    rail.emissiveIntensity=.12+flow*2.03+discharge*.78;
    report[side<0?"railFirst":"railSecond"]=flow;
  }
  for(const {hip,knee,sole,side,index} of legs){
    const foot=still?0:Math.sin(phase+index*.85+side)*gait;
    hip.rotation.set(foot*.24+charge*(index===0?.10:-.045)-landing*(index===0?.15:.064),
      side*(.043+foot*.125),side*(.070+charge*.14+landing*.13));
    knee.rotation.set(-foot*.18-charge*.091+landing*.18,0,side*(-charge*.21-landing*.12));
    sole.rotation.set(-hip.rotation.x-knee.rotation.x,side*.066,-hip.rotation.z-knee.rotation.z);
  }
  for(const {arm,hammer,side,heat:hand} of hammers){
    const delay=side<0?0:.033,chargeAt=age-delay;
    const lift=slam?pulse(chargeAt,.058,.279,.337,.51):charge;
    const metal=slam?pulse(chargeAt,.151,.388,.55,.89):0;
    arm.rotation.set(.098+lift*1.33-strike*.89+recover*.16-hurt*.12,
      side*(.086+lift*.34-strike*.31),side*(.25+lift*.23-strike*.11));
    hammer.rotation.set(-1.24+lift*.58-strike*.67+landing*.27,side*.042*strike,
      side*(lift*.28-landing*.19));
    hand.emissiveIntensity=.12+metal*2.71+discharge*.88;
    report[side<0?"hammerFirst":"hammerSecond"]=metal;
  }
  body.position.y-=charge*.084+landing*.059+cool*.082;
  body.rotation.x+=charge*.29-strike*.36+cool*.15;
  groups.head.rotation.x+=charge*.10+landing*.17+cool*.19;
  if(forgePlant>.002&&terrain)for(const rig of hammers)plantForgeHammer(body,rig,terrain,forgePlant,scratch);
}

export function plantForgeHammer(body,rig,terrain,weight,scratch) {
  const {arm,hammer,tip}=rig;
  const {target,axis,bend,upper,lower,world,correction,identity}=scratch;
  tip.getWorldPosition(world);
  const surface=terrain(world.x,world.z)+.068;
  const pressure=world.y<surface?1:weight;
  world.y=surface;
  body.worldToLocal(target.copy(world));
  axis.copy(target).sub(arm.position);
  const first=hammer.position.length(),second=tip.position.length();
  const span=clamp(axis.length(),.13,first+second-.004);
  if(axis.lengthSq()<.000001)return;
  axis.normalize();
  upper.copy(hammer.position).normalize().applyQuaternion(arm.quaternion);
  bend.copy(upper).addScaledVector(axis,-upper.dot(axis));
  if(bend.lengthSq()<.0001)bend.set(rig.side,0,0).addScaledVector(axis,-rig.side*axis.x);
  bend.normalize();
  const along=(first*first+span*span-second*second)/(2*span);
  lower.copy(axis).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,first*first-along*along))).normalize();
  correction.setFromUnitVectors(upper,lower);
  arm.quaternion.premultiply(correction.slerp(identity,1-pressure));
  hammer.worldToLocal(target.copy(world));
  lower.copy(tip.position).normalize();
  if(target.lengthSq()<.000001)return;
  correction.setFromUnitVectors(lower,target.normalize()).slerp(identity,1-pressure);
  hammer.quaternion.multiply(correction);
}
