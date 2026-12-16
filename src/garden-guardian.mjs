import * as T from "three";
import { PI, joint, smooth } from "./visual.mjs";
import { eye, model, stitch, swell } from "./character-craft.mjs";

const plum=new T.Color("#523447"),wine=new T.Color("#964d67"),pink=new T.Color("#d18da0");
const dusk=new T.Color("#815e7f"),gold=new T.Color("#ebba79"),ivory=new T.Color("#fff0cc"),jadey=new T.Color("#547c73");
const copper="#ae7859",dark="#4e3248";
const featherShapes=new Map();

function coat(color,a,y){
  const bib=smooth(.34,.85,Math.cos(a));
  const row=.5+.5*Math.cos(y*26.1+Math.sin(a*13.7)*1.6);
  const bloom=smooth(.54,1.19,y);
  color.copy(plum).lerp(wine,.37+row*.21+bloom*.29).lerp(pink,bloom*(.25+.19*bib))
    .lerp(ivory,bib*(.32+row*.28)*(1-smooth(.91,1.26,y)));
}

function featherPoint(kind,u,v){
  const fan=kind==="fan",crest=kind==="crest";
  const flare=(Math.sin(u*PI)**.79)*(.55+u*.70);
  const width=(fan?.221:crest?.236:.181)*flare+.003;
  const barb=Math.sin(u*142+v*37)*.007*smooth(.70,1.,Math.abs(v))*flare;
  const x=v*width+(v<0?-barb:barb)+u*u*(fan?.042:.115);
  const y=u*(fan?1.26:crest?.398:.80);
  const z=(v*v*.074+.025)*flare+u*u*(fan?.198:crest?.136:.17)+Math.sin(u*PI)*v*.033;
  return [x,y,z,u*u*(.030+v*.040),-.045*u*u,u*u*(.28+v*.069)];
}

function featherMesh(root,kind,material){
  if(!featherShapes.has(kind)){
    const position=[],uv=[],index=[],colors=[],delta=[],tone=new T.Color();
    const rows=kind==="fan"?27:17,sides=13,fan=kind==="fan",crest=kind==="crest";
    for(let i=0;i<=rows;i++)for(let j=0;j<=sides;j++){
      const u=i/rows,v=j/sides*2-1,[x,y,z,dx,dy,dz]=featherPoint(kind,u,v);
      position.push(x,y,z);delta.push(dx,dy,dz);
      uv.push(j/sides,u);
      const ripple=.5+.5*Math.sin(u*24.8+v*2.19+Math.sin(u*13.)*.52);
      const spot=Math.hypot(v*1.53,(u-(fan?.73:.65))*7.5);
      const band=smooth(.39,.59,spot)*(1-smooth(.86,1.1,spot));
      const tip=smooth(.77,1,u);
      tone.copy(plum).lerp(pink,smooth(.12,.81,u)*.83)
        .lerp(dusk,Math.abs(v)*.37).lerp(gold,tip*.60+(fan?.08:ripple*.22));
      if(fan){
        tone.lerp(gold,band*.89).lerp(jadey,(1-smooth(.26,.63,spot))*.94);
        tone.lerp(plum,(1-smooth(.085,.265,spot))*.85);
      }
      if(crest)tone.lerp(ivory,.46+tip*.39);
      colors.push(tone.r,tone.g,tone.b);
      const n=i*(sides+1)+j;
      if(i<rows&&j<sides)index.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(index);geometry.computeVertexNormals();
    const flex=geometry.clone(),pos=flex.getAttribute("position"),normal=geometry.attributes.normal.array;
    pos.array.forEach((v,i)=>{pos.array[i]=v+delta[i];});
    flex.computeVertexNormals();
    geometry.morphTargetsRelative=true;
    geometry.morphAttributes.position=[new T.Float32BufferAttribute(delta,3)];
    geometry.morphAttributes.normal=[new T.Float32BufferAttribute(flex.attributes.normal.array.map((v,i)=>v-normal[i]),3)];
    flex.dispose();
    featherShapes.set(kind,geometry);
  }
  const mesh=new T.Mesh(featherShapes.get(kind),material);
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  return mesh;
}

function plumage(glow,clock){
  const material=new T.MeshPhysicalMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:.63,sheen:.33,sheenColor:"#ffe3c0",sheenRoughness:.65,clearcoat:.11
  });
  material.customProgramCacheKey=()=>"garden-feather-barbs";
  material.onBeforeCompile=shader=>{
    shader.uniforms.glimmer=glow;shader.uniforms.castTime=clock;
    shader.vertexShader="varying vec2 barb;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nbarb=uv;");
    shader.fragmentShader="uniform float glimmer,castTime;varying vec2 barb;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float u=barb.y,v=abs(barb.x-.50)*2.;
      float rachis=(1.-smoothstep(.006,.033,v))*smoothstep(.02,.29,u);
      float tracks=sin((u-v*.154+sin(u*6.)*v*.051)*233.);
      float fibers=pow(max(0.,tracks),10.)*(1.-smoothstep(.52,2.4,fwidth(u)*233.));
      float rings=pow(max(0.,sin(u*24.+v*4.92)),8.);
      float trim=smoothstep(.81,1.,v)*(.54+fibers*.45);
      diffuseColor.rgb*=.86+fibers*.21+rachis*.19+rings*.11;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.48,.29),trim*.35+rachis*.24);
      float pulse=exp(-pow((u-clamp(castTime*2.73-.12,0.,1.20))*5.3,2.));
      `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(.87,.34,.15)*glimmer*(pulse+.18)*(rachis*.48+trim*.29+rings*.09);
      `);
  };
  return material;
}

export function gardenGuardian(body,{pale,detail},groups){
  const expression=groups.expression={eyes:[],brows:[]};
  const glow={value:.06},clock={value:0},material=plumage(glow,clock);
  const rig=groups.gardenFeathers={tail:[],plume:[],wings:[],legs:[],glow,clock};
  groups.gardenWings=[];
  model(body,"crown-crane-curved-coat",[[.238,.050,.194,0,.17],[.331,.269,.374,0,.13],[.557,.361,.549,0,.071],
    [.794,.350,.546,0,.087],[.981,.282,.425,0,-.051],[1.129,.184,.259,0,-.189],[1.251,.113,.138,0,-.246]],
    [0,0,0],"#fff","fur",{around:56,tint:coat,deform:(a,y)=>1+.047*Math.sin(y*8+a*7)});
  const head=groups.head;head.position.set(0,1.174,-.295);
  model(head,"crown-crane-head",[[-.187,.081,.106],[-.117,.203,.198],[.017,.251,.223],[.151,.181,.176],[.228,.107,.111],[.255,.016,.037]],
    [0,0,0],"#ca8395","fur",{around:44,deform:(a,y)=>1+.044*Math.cos(a*5+y*12)});
  const beak=joint(head,0,-.041,-.193);beak.rotation.x=-1.69;
  model(beak,"crown-crane-upper-beak",[[0,.108,.070],[.087,.100,.057],[.171,.068,.040],[.231,.020,.019],[.246,.006,.009]],
    [0,0,0],"#e8b97d","glaze",{around:32});
  const jaw=joint(beak,0,0,.050);rig.jaw=jaw;
  model(jaw,"crown-crane-lower-beak",[[0,.082,.036],[.104,.071,.037],[.174,.047,.023],[.203,.008,.010]],
    [0,0,0],"#ad735f","glaze",{around:27});
  for(const side of [-1,1]){
    expression.eyes.push(eye(head,side*.161,.039,-.158,.355,"#945f36",{white:true,turn:-side*.48}));
    expression.brows.push(stitch(head,[[side*.107,.120,-.174],[side*.161,.135,-.174],[side*.212,.104,-.126]],.014,dark,"fur"));
    swell(head,[side*.054,-.026,-.234],[.038,.022,.027],"#996258","clay");
    for(let i=0;i<5;i++){
      const cheek=joint(head,side*(.147+i*.019),-.057-i*.014,-.162+i*.032);
      cheek.rotation.set(-1.61-side*.10,0,-side*(1.2+i*.19));
      const quill=featherMesh(cheek,"crest",material);
      quill.scale.set(.34,.43,.45);
    }
    for(let i=0;i<7;i++){
      const barb=joint(body,side*(.086+.030*i),1.01-i*.056,-.385+i*.013);
      barb.rotation.set(-.44+i*.053,.18*side,2.73+side*(.28+i*.13));
      model(barb,"crown-crane-bib-quill",[[0,.019,.019],[.102,.053,.022],[.197,.067,.022],[.267,.042,.016],[.301,.006,.006]],
        [0,0,0],i%3?pale:"#efd0b2","fur",{around:24});
    }

    const pivot=joint(body,side*.290,.826,.108);
    model(pivot,"crown-crane-wing-scapula",[[-.294,.037,.045],[-.190,.114,.140],[.010,.177,.183],[.106,.107,.138]],
      [side*.039,-.082,.10],"#a87791","fur",{around:34}).rotation.set(-.57,0,side*.88);
    const flights=[],tip=joint(pivot);
    for(let i=0;i<9;i++){
      const u=i/8,scapula=joint(pivot,side*(.078+u*.479),-.066-u*.102,.083+u*.17);
      const mesh=featherMesh(scapula,"wing",material);
      mesh.scale.set(.67+u*.41,.66+u*.64,.94);
      flights.push({scapula,mesh,u});
    }
    for(let i=0;i<6;i++){
      const covert=joint(pivot,side*(.11+i*.069),.017-i*.018,-.029+i*.026);
      covert.rotation.set(PI*.81,-side*(.25+i*.043),side*1.83);
      featherMesh(covert,"wing",material).scale.set(.57,.48,.49);
    }
    rig.wings.push({pivot,flights,side,tip});groups.gardenWings.push(tip);

    const hock=joint(body,side*.181,.398,.076),foot=joint(hock,0,-.262,-.044);
    model(hock,"crown-crane-shank",[[-.272,.037,.040,0,-.042],[-.198,.047,.050,0,-.013],[-.100,.058,.062,0,.013],[.049,.079,.079]],
      [0,0,0],copper,"leather",{around:26});
    for(let i=0;i<3;i++){
      const x=(i-1)*.059,z=-(i===1?.155:.133);
      stitch(foot,[[0,.008,0],[x*.55,-.067,-.055],[x,-.100,z]],.024,copper,"leather");
      stitch(foot,[[x,-.096,z],[x*1.22,-.104,z-.038],[x*1.26,-.115,z-.063]],.015,detail,"glaze");
    }
    rig.legs.push({hock,foot,side});
  }
  for(let i=0;i<7;i++){
    const fan=(i-3)*.291,pivot=joint(head,(i-3)*.043,.165,.047+Math.abs(i-3)*.008);
    const mesh=featherMesh(pivot,"crest",material);
    mesh.scale.set(.65+.10*Math.cos(i*1.4),1.02+.24*Math.cos((i-3)*.67),.73);
    if(i===0)mesh.userData.material=true;
    rig.plume.push({pivot,fan,mesh});
  }
  const tail=groups.tail;tail.position.set(0,.723,.534);
  for(let i=0;i<9;i++){
    const fan=(i-4)*.215,pivot=joint(tail,(i-4)*.040,0,.081+Math.abs(i-4)*.016);
    const mesh=featherMesh(pivot,"fan",material);
    mesh.scale.set(.85+.12*Math.sin(i*.946),.79+.42*Math.cos((i-4)*.285),1);
    rig.tail.push({pivot,fan,mesh});
  }
  poseGardenGuardian(body,groups,{still:true,time:0,age:0,stage:0,gait:0,phase:0,hurt:0,flinch:0,guardPose:0,recover:0,gale:null});
}

export function poseGardenGuardian(body,groups,state){
  const {time,age,stage,gait,phase,flinch,guardPose,recover,hurt,still,gale}=state;
  const {gather=0,sweep=0,brake=0}=gale??{};
  const {wings,legs,tail,plume,glow,clock,jaw}=groups.gardenFeathers;
  const show=stage/11;
  const flutter=still?0:Math.sin(time*5.9)*.054;
  glow.value=.08+show*.22+gather*.77+sweep*1.03;
  clock.value=gale?age:-.2;
  body.rotation.x+=gather*.20-sweep*.27+brake*.14;
  groups.head.rotation.x+=gather*.13-sweep*.26+brake*.15;
  jaw.rotation.x=(gather*.15+sweep*.31+hurt*.22);
  for(const {pivot,flights,side,tip} of wings){
    const open=gather*.85+sweep*.63+guardPose*.32+show*.18;
    pivot.rotation.set(-.12-gather*.44+sweep*.52+brake*.15,
      side*(-.17+gather*.59-sweep*.11),side*(.12+open*.72-brake*.22+flutter));
    for(const {scapula,mesh,u} of flights){
      scapula.rotation.set(2.02-u*.39-open*.32+sweep*.39,side*(.22-u*.42+open*.40),
        -side*(.21+u*.65+open*(.78+u*.37)-brake*.23));
      const flex=sweep*(.53+u*.28)-gather*(.32+u*.20)+flutter+recover*.08;
      mesh.morphTargetInfluences[0]=flex;
    }
    const {scapula,mesh}=flights[7], [x,y,z,dx,dy,dz]=featherPoint("wing",.91,0);
    const influence=mesh.morphTargetInfluences[0];
    tip.position.set((x+dx*influence)*mesh.scale.x,(y+dy*influence)*mesh.scale.y,(z+dz*influence)*mesh.scale.z)
      .applyQuaternion(scapula.quaternion).add(scapula.position);
  }
  for(const [i,{pivot,fan,mesh}] of tail.entries()){
    const pulse=still?0:Math.sin(time*4.12+i*.53)*.036;
    pivot.rotation.set(.91-show*.24-gather*.52+sweep*.34+brake*.22+pulse,fan*.27,
      fan*(1+show*.36+gather*.28+sweep*.27-brake*.16));
    mesh.morphTargetInfluences[0]=gather*.40-sweep*.34+brake*.36+pulse+flinch*.15;
  }
  for(const [i,{pivot,fan,mesh}] of plume.entries()){
    pivot.rotation.set(.42-gather*.29+sweep*.37+flinch*.41,fan*.15,
      -fan*(.75+show*.36+gather*.65-sweep*.24+brake*.15));
    mesh.morphTargetInfluences[0]=gather*.42-sweep*.27+flutter*Math.sin(i*.51+time)+flinch*.19;
  }
  for(const {hock,foot,side} of legs){
    const step=(still?0:Math.sin(phase+side)*gait)*.38;
    hock.rotation.set(step-gather*.22+sweep*.60-brake*.27,0,side*(.06+sweep*.17+brake*.11));
    foot.rotation.set(-hock.rotation.x+sweep*.24+brake*.17,0,-hock.rotation.z*.72);
  }
}
