import * as T from "three";
import { PI, clamp, joint, put, smooth } from "./visual.mjs";
import { model, paint, stitch, swell } from "./character-craft.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const soot=new T.Color("#352e32"),bronze=new T.Color("#a97048"),brass=new T.Color("#d8a765");
const steel=new T.Color("#675951"),ash=new T.Color("#a28772");

function brassDye(out,a,y) {
  const ribs=.5+.5*Math.cos(a*6+y*5.7);
  const tempered=.5+.5*Math.sin(a*4.0-y*10.1);
  out.copy(soot).lerp(bronze,.57+ribs*.22).lerp(brass,smooth(.12,.64,y)*(.42+tempered*.23));
}

function ironDye(out,a,y) {
  const light=.5+.5*Math.cos(a*3.0+y*9.3);
  out.copy(soot).lerp(steel,.52+light*.33).lerp(ash,smooth(-.10,.25,y)*.36);
}

const forgedPaint=new Map();
function forged(kind) {
  if(forgedPaint.has(kind))return forgedPaint.get(kind);
  const brass=kind==="brass";
  const material=new T.MeshPhysicalMaterial({vertexColors:true,metalness:brass?.52:.33,roughness:brass?.53:.69,
    clearcoat:brass?.26:.10,clearcoatRoughness:.44});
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
      diffuseColor.rgb*=1.+patina*.16-hammering*.17*resolve+file*.14+scar*.34;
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
  const material=new T.MeshStandardMaterial({color:"#4e1b0f",roughness:.74});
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

export function forgeGuardian(body,groups) {
  const dark="#4a3733",trim="#b89364";
  const coal=coalMaterial();
  const furnace=groups.forge={plates:[],hammers:[],legs:[],vents:[],eyes:[],coal};
  cast(body,"forge-charred-underbody",[[.125,.18,.21],[.23,.38,.471],[.355,.527,.626],[.572,.546,.669],
    [.726,.482,.567],[.827,.325,.408],[.852,.04,.093]],[0,0,.112],"iron",(a,y)=>1+.039*Math.sin(a*8+y*12));
  const chamber=cast(body,"forge-hearth",[[.518,.219,.31],[.621,.296,.458],[.760,.312,.458],
    [.857,.247,.342],[.905,.147,.224],[.926,.043,.067]],[0,0,.176],"iron",squared,36);
  chamber.material=coal.material;chamber.userData.material=true;
  for(let i=0;i<6;i++){
    const z=-.236+i*.166;
    const rib=joint(body,0,.803+Math.sin(i*.57)*.066,z);
    rib.rotation.z=.048*Math.sin(i*1.3);
    put(rib,"box",0,0,0,.58,.043,.084,paint("brass",i%2?trim:dark));
  }
  for(const side of [-1,1]){
    const plate=joint(body,side*.210,.490,.315);
    furnace.plates.push({node:plate,side});
    const shell=[[.010,.131,.263],[.034,.253,.463],[.130,.349,.584],[.279,.364,.586],
      [.414,.308,.504],[.550,.221,.403],[.649,.133,.272],[.704,.049,.115],[.716,.015,.051]];
    cast(plate,"forge-cast-wing-case",shell,[0,0,0],"brass",(a,y)=>1+.054*Math.cos(a*6+y*13)+.025*Math.sin(a*13-y*17),56);
    cast(plate,"forge-shell-rolled-edge",[[.033,.270,.459],[.053,.307,.511],[.067,.315,.521],[.089,.310,.512]],
      [0,0,0],"iron",(a,y)=>1+.034*Math.cos(a*6+y*10),44);
    stitch(plate,[[side*.176,.133,-.493],[side*.270,.233,-.362],[side*.338,.290,-.129],
      [side*.320,.355,.150],[side*.218,.392,.401]],.016,trim,"brass");
    for(let i=0;i<5;i++){
      const x=side*(.341-.015*i),y=.162+i*.065,z=-.264+i*.151;
      const slat=joint(plate,x,y,z);
      slat.rotation.z=side*(.18+i*.078);slat.rotation.y=-side*.13;
      put(slat,"box",0,0,0,.062,.082,.115,paint("brass",dark),{pitch:.14});
      const vent=put(slat,"box",side*.035,.003,0,.014,.041,.078,coal.material,{cast:false,pitch:.14});
      furnace.vents.push({vent,height:.041});
      swell(plate,[side*(.288-i*.020),y+.066,z-.056],[.029,.029,.032],trim,"brass");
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
    furnace.hammers.push({arm,hammer,tip,side});
    stitch(arm,[[0,0,.031],[side*.171,.024,-.035],[side*.278,-.030,-.178],[side*.329,-.082,-.276]],.107,"#725c50","stone");
    swell(arm,[side*.259,-.027,-.181],[.145,.129,.160],"#674337","brass");
    cast(hammer,"forge-anvil-gauntlet",[[-.190,.076,.083],[-.151,.146,.137],[-.072,.206,.164],
      [.055,.228,.173],[.183,.221,.166],[.264,.205,.150],[.295,.170,.133]],[0,0,0],"brass",squared,52);
    cast(hammer,"forge-hardened-striking-cap",[[.245,.204,.147],[.270,.222,.167],[.316,.222,.167],
      [.347,.193,.152],[.364,.164,.129]],[0,0,-.006],"iron",squared,48);
    const seam=stitch(hammer,[[-.204,.267,-.118],[-.143,.268,-.170],[.003,.265,-.171],[.145,.268,-.170],[.203,.268,-.119]],
      .008,"#ba6238","brass");
    seam.material=coal.material;
    for(const x of [-.138,.138])for(const y of [.036,.185])swell(hammer,[x,y,-.158],[.021,.022,.018],trim,"brass");
  }
  const head=groups.head;head.position.set(0,.660,-.548);
  groups.waterContact=joint(head,0,-.080,-.242);
  cast(head,"forge-charcoal-face",[[-.222,.092,.086,0,-.031],[-.187,.229,.179],[-.088,.303,.242,0,-.019],
    [.052,.321,.246,0,-.016],[.176,.294,.204],[.240,.199,.139],[.265,.075,.064]],[0,0,0],"iron",
    (a,y)=>1+.055*Math.cos(a*4+y*10),48);
  for(const side of [-1,1]){
    const eye=joint(head,side*.179,.050,-.227);
    eye.rotation.y=-side*.481;eye.rotation.z=side*.236;
    const rim=swell(eye,[0,0,0],[.116,.089,.041],"#b58b54","brass");
    rim.castShadow=false;
    swell(eye,[0,0,-.027],[.098,.067,.031],"#251e1e","stone");
    const lens=swell(eye,[-side*.013,.003,-.052],[.072,.050,.017],"#eb973b");
    lens.material=coal.material;
    const shutter=joint(eye,0,.034,-.048);
    shutter.rotation.z=-side*.12;
    stitch(shutter,[[-side*.090,-.008,.005],[0,.015,-.007],[side*.091,-.002,.014]],.022,trim,"brass");
    const pupil=swell(eye,[-side*.019,-.003,-.064],[.021,.031,.008],"#35231b","brass");
    pupil.castShadow=false;
    furnace.eyes.push({lens,shutter,pupil,side});
    const horn=joint(head,side*.220,.142,-.013);
    groups.ears.push(horn);
    stitch(horn,[[0,-.022,0],[side*.073,.148,-.040],[side*.107,.265,-.119],[side*.064,.379,-.221]],.041,trim,"brass");
    swell(horn,[side*.065,.379,-.216],[.071,.110,.071],"#9d784c","brass");
    const bulb=swell(horn,[side*.067,.396,-.255],[.043,.068,.045],"#eea03c");
    bulb.material=coal.material;
  }
  const grate=joint(head,0,-.122,-.244);
  swell(grate,[0,0,0],[.121,.074,.032],"#231e1b","stone");
  for(let i=-2;i<=2;i++){
    const slat=put(grate,"box",i*.032,Math.abs(i)*.006,-.024,.012,.049-Math.abs(i)*.006,.011,coal.material,{cast:false,tilt:i*.09});
    furnace.vents.push({vent:slat,height:slat.scale.y});
  }
  return furnace;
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
