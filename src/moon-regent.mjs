import * as T from "three";
import { PI,blend,joint,put,smooth } from "./visual.mjs";
import { eye,model,paint,stitch,swell } from "./character-craft.mjs";

const charcoal=new T.Color("#302d45"),indigo=new T.Color("#544165"),violet=new T.Color("#99749d");
const brass="#c99755",bronze="#896344",gold="#e3bb79",cream="#f1dbc3",fur="#a89ab7";

function cloakColor(out,a,y) {
  const ribs=.5+.5*Math.sin(a*9+y*4);
  out.copy(charcoal).lerp(indigo,.36+smooth(.45,1.13,y)*.21+ribs*.29)
    .lerp(violet,smooth(.42,.14,y)*.12);
}

function skirt(pivot,side,metal,ink,staging,clock){
  const width=.72,positions=[],uv=[],indices=[],bent=[];
  const widthCuts=24,lengthCuts=29;
  function clothPoint(x,t){
    const shell=Math.sin(t*PI*.92);
    const bottom=-.74*t+.073*Math.cos(x*PI);
    const pleats=.054*Math.sin(x*13+t*3.1)*shell+.027*Math.cos(x*22-t*7)*t;
    return [side*(.108+shell*.23+pleats),bottom+.098*Math.abs(x)*t,(x*width+.026)*(.70+.59*t)+t*.075];
  }
  for(let j=0;j<=lengthCuts;j++)for(let i=0;i<=widthCuts;i++) {
    const t=j/lengthCuts,x=i/widthCuts*2-1;
    positions.push(...clothPoint(x,t));uv.push(i/widthCuts,t);
    bent.push(side*t*t*(.32+.17*x),t*t*(.20+.11*Math.sin(x*4.9+t)),t*t*(.12+.18*x));
    if(j<lengthCuts&&i<widthCuts){
      const k=j*(widthCuts+1)+i;
      indices.push(k,k+widthCuts+1,k+1,k+1,k+widthCuts+1,k+widthCuts+2);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const flex=geometry.clone(),coords=flex.attributes.position.array;
  coords.forEach((value,i)=>{coords[i]=value+bent[i];});flex.computeVertexNormals();
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[new T.Float32BufferAttribute(bent,3)];
  geometry.morphAttributes.normal=[new T.Float32BufferAttribute(flex.attributes.normal.array.map((v,i)=>v-geometry.attributes.normal.array[i]),3)];
  flex.dispose();
  const source=paint("velvet",side<0?"#684b71":"#58496b"),material=source.clone();
  material.customProgramCacheKey=()=>"moon-regent-embroidered-mantle";
  material.onBeforeCompile=shader=>{
    source.onBeforeCompile(shader);
    shader.uniforms.courtSilk=ink;shader.uniforms.regentStaging=staging;shader.uniforms.silkClock=clock;
    shader.vertexShader="varying vec2 hem;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nhem=uv;");
    shader.fragmentShader="uniform vec3 courtSilk;uniform float regentStaging,silkClock;varying vec2 hem;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 q=hem;
      float wave=.028*sin(q.x*19.7)+.017*sin(q.x*49.1);
      float braid=1.-smoothstep(.005,.015,abs(q.y-.895-wave));
      float bar=1.-smoothstep(.005,.014,abs(q.y-.948-wave*.71));
      float trim=max(braid,bar*.77);
      float weave=sin(q.x*510.+q.y*19.)*cos(q.y*525.-q.x*13.);
      vec2 icon=vec2((fract(q.x*3.)-.5)*1.62,(q.y-.66)*4.0);
      float arc=length(icon),moon=(1.-smoothstep(.007,.023,abs(arc-.258)))*smoothstep(.30,.37,length(icon-vec2(.137,.112)));
      float halo=(1.-smoothstep(.004,.015,abs(arc-.337)))*(.44+.56*pow(max(0.,cos(atan(icon.y,icon.x)*13.)),3.));
      float stitching=.73+.27*sin(q.x*287.+q.y*243.);
      float surface=sin(q.x*29.+q.y*2.2)*.16;
      float rim=smoothstep(.72,1.,q.y);
      vec3 velvet=mix(vec3(.63,.61,.76),courtSilk*1.39,smoothstep(.27,1.89,regentStaging)*(.31+.28*q.y));
      diffuseColor.rgb*=velvet*(1.+surface+weave*.063+rim*.13);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.48,.21),stitching*max(trim,moon*.86+halo*.36));
      `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      float awakened=smoothstep(.65,1.91,regentStaging)*(.82+.18*cos(silkClock*2.9-hem.x*6.5));
      totalEmissiveRadiance+=courtSilk*awakened*(moon*.19+halo*.09+trim*.10);
      `);
  };
  material.side=T.DoubleSide;
  const sheet=new T.Mesh(geometry,material);
  sheet.castShadow=sheet.receiveShadow=true;sheet.userData={geometry:true,material:true};
  pivot.add(sheet);
  put(pivot,"jewel",side*.14,-.12,0,.103,.127,.082,metal,{turn:side*.21});
  return sheet;
}

function silverCrescent(pivot,side,core){
  const profile=new T.Shape();
  const points=37;
  for(let i=0;i<=points;i++){
    const a=-1.10+i/points*3.19;
    const p=[side*Math.cos(a)*.374,Math.sin(a)*.494];
    if(i===0)profile.moveTo(...p);else profile.lineTo(...p);
  }
  for(let i=points;i>=0;i--){
    const t=i/points,a=-1.10+t*3.19;
    const span=Math.sin(t*PI)*.093;
    profile.lineTo(side*Math.cos(a)*(.374-span),Math.sin(a)*(.494-span));
  }
  profile.closePath();
  const bevel={depth:.043,bevelSize:.011,bevelThickness:.017,bevelSegments:2,steps:1};
  const mesh=new T.Mesh(new T.ExtrudeGeometry(profile,bevel),paint("brass","#d8cec0"));
  mesh.receiveShadow=mesh.castShadow=true;
  mesh.userData.geometry=true;pivot.add(mesh);
  const line=Array.from({length:24},(_,i)=>{
    const t=i/23,a=-1.08+t*3.15;
    return [side*Math.cos(a)*(.357-Math.sin(t*PI)*.025),Math.sin(a)*.473,-.021];
  });
  stitch(pivot,line,.009,"#c4d7cb","glaze");
  put(pivot,"jewel",side*.321,.289,-.024,.079,.143,.083,core,{tilt:side*-.17,cast:false});
}

export function moonRegent(body,groups) {
  const core=new T.MeshPhysicalMaterial({color:"#fff5fb",emissive:"#c5a7ff",emissiveIntensity:.56,roughness:.24,
    metalness:.12,clearcoat:.86});
  const ink={value:new T.Color("#a995ec")},staging={value:0},clock={value:0};
  const rig=groups.moonRegent={prongs:[],mantle:[],limbs:[],halves:[],glass:[],warmth:core,seal:0,silk:ink,staging,clock,tint:new T.Color()};
  const expression=groups.expression={eyes:[],brows:[]};
  model(body,"moon-regent-body",[[.32,.145,.210,0,.12],[.47,.42,.59,0,.19],[.67,.55,.77,0,.19],
    [.93,.54,.82,0,.19],[1.14,.46,.73,0,.13],[1.31,.28,.50,0,.09],[1.36,.056,.19,0,.08]],
    [0,0,0],"#ffffff","velvet",{around:54,tint:cloakColor,deform:(a,y)=>1+.060*Math.sin(a*8-y*6)});
  model(body,"moon-regent-breast",[[.49,.056,.048,0,.093],[.62,.19,.15,0,.061],[.81,.258,.222,0,-.031],
    [1.019,.303,.237,0,-.069],[1.255,.237,.199,0,-.117],[1.433,.156,.112,0,-.179]],
    [0,0,-.406],"#dbccd4","fur",{around:41,deform:(a,y)=>1+.061*Math.sin(a*9+y*21)});
  const charm=joint(body,0,1.033,-.704);
  swell(charm,[0,0,-.025],[.320,.368,.112],bronze,"brass");
  put(charm,"ring",0,0,-.089,.331,.343,.71,paint("brass",gold));
  const jewel=put(charm,"jewel",0,-.003,-.100,.175,.219,.097,core,{cast:false});
  jewel.userData.material=true;
  rig.charm=charm;
  rig.ink=joint(charm,0,.026,-.181);
  const halo=joint(body,0,1.44,.43);
  rig.shard=joint(halo,0,.37,0);
  rig.halo=halo;
  // Each pane has a leaded frame so the backlight reads even when the facet turns edge-on.
  for(let i=0;i<7;i++){
    const a=(i-3)*.44,pane=joint(halo,Math.sin(a)*.79,Math.cos(a)*.46,.045);
    const size=.163+.12*Math.cos(a);
    const shard=put(pane,"jewel",0,0,0,size*1.09,size*1.81,.122,core,{turn:.21,cast:false});
    stitch(pane,[[0,size*.90,-.043],[-size*.53,0,0],[0,-size*.90,-.043],[size*.53,0,0],[0,size*.90,-.043]],
      .015,brass,"brass");
    shard.receiveShadow=false;
    rig.glass.push({pane,a});
  }
  for(const side of [-1,1]){
    const fastener=joint(body,side*.39,1.10,-.38);
    swell(fastener,[0,0,0],[.183,.218,.117],bronze,"brass");
    put(fastener,"jewel",0,.012,-.066,.091,.125,.069,core,{cast:false});
    stitch(body,[[side*.343,1.126,-.416],[side*.271,1.077,-.600],[side*.154,1.004,-.703]],.024,brass,"brass");
    const mantle=joint(body,side*.36,1.033,.213);
    mantle.rotation.set(-.08,-side*.14,-side*.39);
    const fabric=skirt(mantle,side,core,ink,staging,clock);
    rig.mantle.push({mantle,side,fabric});
    const half=joint(body,side*.48,1.17,.133);
    silverCrescent(half,side,core);
    rig.halves.push({half,side});
    for(const front of [false,true]){
      const leg=joint(body,side*(front?.322:.398),.794,front?-.380:.648);
      groups.legs.push(leg);
      const knee=joint(leg,side*.017,-.382,front?.043:.073);
      rig.limbs.push({leg,knee,side,front});
      model(leg,"moon-guardian-upper-leg",[[-.442,.093,.101],[-.372,.144,.126],[-.227,.174,.159],[-.037,.175,.159],[.057,.120,.114]],
        [0,0,0],front?fur:"#5a4d6d","fur",{around:32});
      model(knee,"moon-guardian-cast-hoof",[[-.407,.043,.082],[-.377,.122,.166,0,-.041],[-.308,.133,.164,0,-.04],
        [-.191,.095,.102,0,-.018],[-.016,.104,.108],[.035,.084,.083]],
        [0,0,0],front?"#675874":"#504058","glaze",{around:31,deform:(a,y)=>1+.038*Math.sin(a*6+y*13)});
      stitch(knee,[[-side*.101,-.289,-.098],[0,-.321,-.173],[side*.102,-.286,-.103]],.014,brass,"brass");
      swell(knee,[side*.018,-.239,-.111],[.085,.114,.060],bronze,"brass");
    }
  }
  const tail=groups.tail;tail.position.set(0,.938,.882);
  tail.rotation.x=.49;
  model(tail,"moon-guardian-plume",[[.0,.049,.047],[.12,.125,.141],[.282,.171,.175,.016,.055],[.52,.156,.162,.049,.156],
    [.722,.088,.088,.076,.220],[.833,.009,.010,.099,.255]],
    [0,0,0],"#b4a2be","fur",{around:38,deform:(a,y)=>1+.078*Math.sin(a*7+y*13)});
  for(const side of [-1,1])stitch(tail,[[side*.048,.145,-.091],[side*.117,.351,-.094],
    [side*.116,.538,.016],[side*.066,.658,.115]],.012,"#d2bbcd","fur");

  const head=groups.head; head.position.set(0,1.421,-.624);
  model(head,"moon-regent-faced-mask",[[-.245,.070,.077,0,-.215],[-.193,.204,.149,0,-.185],[-.108,.292,.222,0,-.108],
    [.008,.303,.253,0,-.065],[.141,.265,.214,0,.003],[.238,.188,.158,0,.034],[.280,.056,.054,0,.052]],
    [0,0,0],cream,"fur",{around:48,deform:(a,y)=>1+.031*Math.sin(a*6+y*14)});
  swell(head,[0,-.142,-.350],[.161,.094,.099],"#57465b","eye");
  stitch(head,[[-.082,-.202,-.310],[0,-.213,-.347],[.082,-.203,-.310]],.007,"#815f6f","fur");
  groups.waterContact=joint(head,0,-.12,-.303);
  put(head,"jewel",0,.208,-.193,.125,.155,.078,core,{cast:false});
  stitch(head,[[-.161,.126,-.222],[-.100,.184,-.211],[0,.151,-.241],[.100,.184,-.211],[.161,.126,-.222]],.013,brass,"brass");
  for(const side of [-1,1]){
    expression.eyes.push(eye(head,side*.162,.023,-.231,.369,"#925d43",{white:true,turn:-side*.27}));
    expression.brows.push(stitch(head,[[side*.091,.092,-.248],[side*.153,.117,-.244],[side*.212,.098,-.211]],.017,"#82627d","fur"));
    const ear=joint(head,side*.235,.174,.062);
    ear.rotation.z=-side*.79;
    groups.ears.push(ear);
    model(ear,"moon-regent-ear",[[.0,.063,.047],[.08,.093,.071],[.171,.085,.060],[.253,.048,.042],[.284,.008,.013]],
      [0,0,0],fur,"fur",{around:23});
    swell(ear,[0,.145,-.048],[.100,.190,.046],"#d4acb9","fur");
    for(let j=0;j<3;j++){
      const plume=joint(head,side*(.211+j*.025),-.079+j*.067,-.117+j*.051);
      plume.rotation.set(.51+j*.15,-side*.25,side*(.76+j*.27));
      model(plume,"moon-regent-cheek-feather",[[-.331,.005,.009],[-.278,.050,.036],[-.159,.074,.061],[-.043,.065,.052],[.013,.034,.03]],
        [0,0,0],j===0?cream:fur,"fur",{around:23});
    }
    const crown=joint(head,side*.142,.216,.123);
    const curves=[[0,0,0],[side*.057,.188,.067],[side*.211,.408,.100],[side*.346,.557,.060],
      [side*.389,.716,-.012],[side*.319,.852,-.075],[side*.208,.957,-.111]];
    stitch(crown,curves,.051,bronze,"brass");
    stitch(crown,curves.map(([x,y,z])=>[x+side*.024,y+.017,z-.035]),.026,gold,"brass");
    stitch(crown,[[side*.116,.291,.088],[side*.188,.404,.089],[side*.139,.568,.052],[side*.111,.659,.017]],
      .034,brass,"brass");
    stitch(crown,[[side*.324,.535,.049],[side*.472,.605,.037],[side*.515,.728,-.028]],
      .030,gold,"brass");
    for(const [x,y,z,s] of [[.208,.957,-.111,.084],[.515,.728,-.028,.060],[.111,.659,.017,.047]]){
      put(crown,"jewel",side*x,y,z,s,s*1.68,s,core,{tilt:side*.29,cast:false});
    }
    rig.prongs.push({crown,side,tip:joint(crown,side*.222,.931,-.145)});
  }
  poseMoonRegent(body,groups,{stage:0,still:true,dt:0,time:0,stanceTint:"#a995ec",charge:0,strike:0,flinch:0,recover:0,hurt:0,age:0,twist:0});
}

export function poseMoonRegent(body,groups,{stage,still,dt,time,stanceTint,charge,strike,flinch,recover,hurt,age,twist,element}){
  const moon=groups.moonRegent;
  const ease=still?1:1-Math.exp(-dt*7.1);
  moon.seal=blend(moon.seal,stage,ease);
  const crescent=smooth(.39,1.03,moon.seal),radiant=smooth(1.07,1.91,moon.seal);
  const ink=element==="inkWave",silver=element==="ivoryArc",glass=element==="glassFall",shift=element==="stanceShift";
  const closed=1-crescent,brace=ink?charge*.84:0,draw=silver?charge*.76:0,rise=glass?charge*.92:0;
  const unveil=shift?smooth(.043,.271,age)*(1-smooth(.447,.824,age)):0;
  moon.tint.set(stanceTint??"#a995ec");moon.warmth.emissive.lerp(moon.tint,ease||1);
  moon.silk.value.copy(moon.warmth.emissive);
  moon.staging.value=moon.seal;moon.clock.value=still?0:time;
  moon.warmth.emissiveIntensity=.54+charge*.97+unveil*.91+radiant*.40;
  body.position.y+=rise*.189-brace*.139-radiant*.016;
  body.rotation.x+=brace*.21-rise*.23-draw*.074;
  body.rotation.y+=(silver?twist*.51:0)+unveil*.17;
  body.rotation.z+=draw*.072+rise*.039-hurt*.043;
  groups.head.rotation.x+=brace*.34-draw*.29-rise*.37+recover*.065;
  groups.head.rotation.z+=(silver?twist*.16:0)-flinch*.12;
  moon.charm.rotation.x=brace*.243-rise*.25-strike*.133;
  moon.charm.position.y=1.033+rise*.10;
  for(const {crown,side} of moon.prongs){
    crown.rotation.set(-.110-brace*.26+rise*.26+flinch*.12,side*(-.12+crescent*.37+draw*.39-strike*.13),
      side*(-.11-crescent*.25-radiant*.14+brace*.30-unveil*.33));
  }
  for(const {mantle,side,fabric} of moon.mantle){
    const ripple=still?0:Math.sin(time*3.8+side*.69)*.041;
    mantle.rotation.set(-.09+strike*.19+unveil*.35+ripple,-side*(.093+crescent*.25+radiant*.32),
      -side*(.41-crescent*.26-radiant*.27+brace*.39-unveil*.28));
    fabric.morphTargetInfluences[0]=crescent*.36+radiant*.43+strike*.45-unveil*.21+ripple;
  }
  for(const {half,side} of moon.halves){
    const open=crescent*(1-radiant*.75);
    half.visible=open>.027;
    half.position.set(side*(.38+open*.30+draw*.13),1.12+open*.32,.137-draw*.22);
    half.rotation.set(-.24+strike*.24,side*(.48-open*.81+draw*.76),side*(-.89+open*.72+strike*.42));
    half.scale.setScalar(open*(.96+draw*.27));
  }
  moon.halo.visible=radiant>.035;
  moon.halo.position.set(0,1.26+radiant*.70+rise*.23,.61);
  moon.halo.rotation.x=.19+rise*.19;
  for(const {pane,a} of moon.glass){
    const flicker=still?0:Math.sin(time*3.55+a*3.2)*.058;
    pane.position.set(Math.sin(a)*(1.07+rise*.27),Math.cos(a)*(.71+rise*.26)+flicker,.065+Math.abs(a)*.145);
    pane.rotation.set(.22+rise*.43,a*.56, -a+flicker*.71);
    pane.scale.setScalar(radiant*(.92+rise*.18+unveil*.14));
  }
  for(const {leg,knee,side,front} of moon.limbs){
    const weight=front&&side===1?(silver?charge*.59:rise*.87):rise*.16;
    leg.rotation.x+=weight*.75-brace*(front?.35:.18);
    knee.rotation.x=weight*.78+brace*.26+(front?strike*.11:0)-closed*.04;
  }
}
