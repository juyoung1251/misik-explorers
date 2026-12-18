import * as T from "three";
import { PI, blend, clamp, put, joint, tube, contact, smooth } from "./visual.mjs";
import { tailoredExplorer, sculptOtter, sculptElder, sculptPebble, sculptAcorn, sculptSprig, sculptSpore, sculptPouch } from "./character-craft.mjs";
import { marketGuardian, poseMarketGuardian, hornGuardian } from "./guardian-craft.mjs";
import { gardenGuardian, poseGardenGuardian } from "./garden-guardian.mjs";
import { soleAnchors } from "./ground-contact.mjs";
import { forgeGuardian, poseForgeGuardian } from "./forge-guardian.mjs";
import { pierGuardian } from "./pier-guardian.mjs";
import { crabFooting } from "./crab-footing.mjs";
import { moonRegent, poseMoonRegent } from "./moon-regent.mjs";
import { poseSpringGuardian, springGuardian, springScratch } from "./spring-guardian.mjs";
import { balanceForestDuel, forestOtterStance } from "./dew-duel-motion.mjs";
import { elderFootwork } from "./elder-recoil.mjs";
import { sculptSoot, sootGait } from "./soot-beetle.mjs";

function detail(root,shape,p,size,color,options) {
  return put(root,shape,...p,...size,color,options);
}
const ball=(root,p,size,color)=>detail(root,"sphere",p,size,color,{finish:"skin"});
const oval=(root,p,size,color)=>detail(root,"orb",p,size,color,{finish:"skin"});
const cube=(root,p,size,color,finish)=>detail(root,"box",p,size,color,{finish});
const crystal=(root,p,size,color,tilt=0)=>detail(root,"jewel",p,size,color,{finish:"metal",tilt});

function face(root,x,y,z,r=.1,iris="#6c512f") {
  for (const side of [-1,1]) {
    const px=x*side;
    detail(root,"sphere",[px,y,z],[r*1.64,r*2.2,r*.84],"#332834",{finish:"eye"});
    detail(root,"sphere",[px,y-.012,z-r*.29],[r*.99,r*1.31,r*.38],iris,{finish:"eye"});
    ball(root,[px-.016,y+.028,z-r*.50],[r*.46,r*.44,r*.18],"#fff2cf");
  }
}

function collar(root,y,z,r,color) {
  detail(root,"ring",[0,y,z],[r,r,.76],color,{pitch:PI/2,finish:"fabric"});
}

export function explorer(variant="hero") {
  if(variant!=="keeper") return tailoredExplorer();
  const root=new T.Group();
  const body=joint(root);
  const legs=[], arms=[];
  const teal="#3d6265",leather="#713d5b",skin="#b57857";
  contact(root,.94,.62);
  oval(body,[0,.89,.02],[.55,.49,.39],"#334450");
  ball(body,[0,1.17,-.025],[.64,.61,.45],teal);
  cube(body,[0,1.017,.033],[.61,.12,.43],"#5f453c","fabric");
  crystal(body,[.20,1.015,-.20],[.14,.13,.07],"#deb087",.2);
  collar(body,1.41,-.015,.45,"#9d566a");
  const faceGroup=joint(body,0,1.61,-.025);
  ball(faceGroup,[0,0,0],[.445,.48,.46],skin);
  ball(faceGroup,[0,.07,.05],[.48,.45,.45],"#4c293c");
  ball(faceGroup,[0,-.029,-.069],[.396,.366,.362],skin);
  ball(faceGroup,[0,-.036,-.245],[.112,.095,.063],skin);
  face(faceGroup,.103,.015,-.236,.043,"#845235");
  for(const side of [-1,1]) {
    ball(faceGroup,[.215*side,-.027,0],[.12,.16,.12],skin);
    const leg=joint(body,side*.16,.83,0);
    legs.push(leg);
    oval(leg,[0,-.19,0],[.27,.49,.27],"#364b62");
    const shin=joint(leg,0,-.33,0);
    oval(shin,[0,-.138,0],[.23,.34,.23],"#415972");
    oval(shin,[0,-.363,-.062],[.264,.255,.39],"#5a3b37");
    oval(shin,[0,-.405,-.079],[.268,.09,.39],"#342b35");
    const arm=joint(body,side*.30,1.30,0);
    arms.push(arm);
    oval(arm,[.05*side,-.14,0],[.25,.39,.255],teal);
    oval(arm,[.07*side,-.293,0],[.213,.15,.22],"#d0b28a");
    ball(arm,[.07*side,-.369,0],[.17,.171,.165],skin);
    tube(body,[side*.22,1.393,.11],[side*.21,.995,-.192],.035,leather,"fabric");
  }
  crystal(faceGroup,[.199,.112,-.13],[.102,.114,.041],"#f5db9c",-.64);
  const staff=joint(body,.47,.57,-.12);
  tube(staff,[0,-.36,0],[0,.65,0],.037,"#8c634e","wood");
  crystal(staff,[0,.68,0],[.21,.32,.18],"#e7c882",.24);
  let stride=0;
  function update({x,y,z,turn,motion=0,run=false,time,dt,still=false}) {
    stride=blend(stride,motion,Math.min(1,dt*13));
    const phase=time*(run?14:10);
    const signal=still?0:Math.sin(phase)*stride;
    root.position.set(x,y,z);
    root.rotation.y=turn;
    body.position.y=still?0:Math.abs(Math.sin(phase))*stride*.062;
    body.rotation.x=run?stride*.125:0;
    for(let i=0;i<2;i++) {
      legs[i].rotation.x=signal*(i%2?-.72:.72);
      arms[i].rotation.x=signal*(i%2?.82:-.82);
      arms[i].rotation.z=i%2?.11:-.11;
    }
    faceGroup.rotation.y=still?0:Math.sin(time*1.8)*.034;
  }
  return { root,update };
}

function pup(body,spec,key,groups) {
  const {color,pale,detail:mark}=spec;
  const head=groups.head;
  const regent=spec.model==="regent";
  const goat=spec.model==="goat";
  const rabbit=spec.model==="rabbit";
  const otter=spec.model==="otter";
  const length=regent?1.21:goat?.99:otter?.78:.69;
  const width=regent?.84:goat?.63:otter?.63:.58;
  const feet=regent?.67:goat?.56:.47;
  ball(body,[0,feet+.18,.13],[width,feet+.30,length],color);
  ball(body,[0,feet+.26,-.155],[width*.92,feet+.31,length*.76],regent?"#725b96":color);
  ball(body,[0,feet+.17,-.41],[width*.58,feet+.26,.29],pale);
  for(const side of [-1,1]) for(const rear of [false,true]) {
    const leg=joint(body,width*.29*side,feet+.02,rear?.39:-.30);
    groups.legs.push(leg);
    oval(leg,[.023*side,-feet*.37,-.007],[width*.37,feet*.95,width*.42],color);
    oval(leg,[.022*side,-feet*.82,-.038],[width*.44,.16,width*.52],regent?"#7f689e":pale);
  }
  head.position.set(0,feet+.55,-.335);
  ball(head,[0,.02,0],[width*.98,.61,width*.96],regent?pale:color);
  ball(head,[0,-.095,-width*.32],[width*.81,.347,width*.51],pale);
  ball(head,[0,-.054,-width*.53],[width*.22,.108,.108],"#352c3d");
  face(head,width*.26,.071,-width*.415,width*.091,regent?"#ba793c":"#584d59");
  for(const side of [-1,1]) {
    const ear=joint(head,side*width*.31,.21,-.012);
    groups.ears.push(ear);
    const tall=regent?1.02:goat?.53:rabbit?.72:.23;
    ear.rotation.z=-side*(regent?.25:.33);
    if(regent||goat) {
      detail(ear,"cone",[0,tall*.40,.016],[.277,tall,.29],regent?"#b97666":mark,{pitch:-.15,finish:"metal"});
      detail(ear,"cone",[-.017*side,tall*.57,-.040],[.227,tall*.70,.15],regent?"#f3b87b":pale,{pitch:-.15,finish:"metal"});
    } else {
      ball(ear,[0,tall*.31,.02],[.25,tall,.19],color);
      ball(ear,[0,tall*.34,-.063],[.132,tall*.73,.05],pale);
    }
    if(regent) {
      oval(head,[side*.29,-.115,-.010],[.324,.46,.48],pale);
      crystal(head,[side*.19,.145,-.299],[.101,.147,.037],"#dbc185",side*.54);
      collar(body,feet+.30,-.29,.60,"#c48964");
    }
  }
  const tail=groups.tail;
  tail.position.set(0,feet*.69,.53);
  tail.rotation.x=otter?.18:-.12;
  const tailLength=otter?.76:regent?.88:.28;
  ball(tail,[0,-.022,tailLength*.32],[width*.45,.19,tailLength],otter?pale:color);
  if(regent||key==="pouch") {
    ball(tail,[0,.05,tailLength*.61],[width*.59,.25,tailLength*.69],regent?"#6e598b":mark);
    crystal(head,[0,-.23,-width*.42],[.223,.131,.09],mark,.08);
  }
  if(key==="pouch") {
    oval(body,[0,feet+.54,.31],[.56,.48,.50],mark);
    crystal(body,[0,feet+.78,.32],[.13,.21,.109],"#dbc69d",.2);
  }
}

function crawler(body,spec,groups) {
  const {color,pale,detail:mark,model}=spec;
  const crab=model==="crab",snail=model==="snail";
  const coreY=crab?.48:.44;
  ball(body,[0,coreY,.10],[1.01,.67,1.02],color);
  oval(body,[0,.60,.14],[.95,.56,.89],pale);
  if(snail) {
    const shell=joint(body,.06,.66,.21);
    ball(shell,[0,0,0],[.75,.81,.83],mark);
    for(let i=0;i<13;i++) {
      const a=i*.55,r=.041+.014*i;
      oval(shell,[.359-.011*i,Math.sin(a)*r,Math.cos(a)*r],[.085,.094,.1],pale);
    }
  } else {
    for(const side of [-1,1]) for(let i=0;i<3;i++) {
      const leg=joint(body,side*.39,.35,-.18+i*.26);
      groups.legs.push(leg);
      oval(leg,[side*.17,-.08,.02],[.39,.17,.21],color);
      oval(leg,[side*.32,-.19,.045],[.20,.21,.21],i===0?mark:color);
      if(crab&&i===0) {
        ball(leg,[side*.35,.035,-.163],[.44,.33,.42],color);
        crystal(leg,[side*.428,.055,-.36],[.214,.155,.236],pale,side*.25);
      }
    }
    for(let i=0;i<6;i++) crystal(body,[(i%2?1:-1)*.23,.82-(i%3)*.038,-.15+(i%3)*.23],[.16,.051,.125],mark,.1);
  }
  const head=groups.head;
  head.position.set(0,.55,-.40);
  ball(head,[0,0,0],[.57,.40,.48],color);
  ball(head,[0,-.043,-.151],[.445,.235,.194],pale);
  face(head,.157,.025,-.233,.071);
  if(snail||!crab) for(const side of [-1,1]) {
    const antenna=joint(head,side*.15,.10,-.07);
    groups.ears.push(antenna);
    tube(antenna,[0,0,0],[side*.11,.24,-.12],.025,color);
    ball(antenna,[side*.11,.25,-.12],[.115,.117,.113],mark);
  }
}

function aerial(body,spec,groups) {
  const {color,pale,detail:mark,model}=spec;
  const moth=model==="moth",fish=model==="fish";
  const head=groups.head;
  ball(body,[0,.60,.09],[moth?.51:.65,.75,fish?1.05:.79],color);
  ball(body,[0,.53,-.24],[.46,.58,.36],pale);
  head.position.set(0,.92,-.299);
  ball(head,[0,0,0],[.52,.45,.46],color);
  ball(head,[0,-.075,-.14],[.396,.243,.225],pale);
  face(head,.144,.052,-.207,.060);
  if(!moth&&!fish) crystal(head,[0,-.026,-.276],[.129,.172,.192],mark);
  for(const side of [-1,1]) {
    const wing=joint(body,side*.24,.72,.06);
    groups.wings.push(wing);
    const span=moth?1.22:fish?.38:.63;
    detail(wing,"sphere",[side*span*.40,0,.153],[span,.095,moth?.98:.64],color,{turn:side*.32});
    detail(wing,"sphere",[side*span*.42,.044,.214],[span*.80,.037,moth?.77:.46],pale,{turn:side*.30});
    if(moth) {
      oval(wing,[side*.39,.02,.543],[.53,.073,.48],mark);
      crystal(wing,[side*.58,.075,.13],[.28,.055,.25],mark,.17);
    } else {
      for(let i=0;i<3;i++) oval(wing,[side*(span*.60-i*.06),.005,.29+i*.071],[.25,.065,.23],i===0?mark:color);
    }
  }
  groups.tail.position.set(0,.52,.47);
  const pitch=fish?-.29:.38;
  detail(groups.tail,"rock",[0,.02,.201],[fish?.47:.43,fish?.40:.14,.53],mark,{pitch});
  if(moth) for(const side of [-1,1]) {
    const antenna=joint(head,side*.10,.127,-.02);
    groups.ears.push(antenna);
    tube(antenna,[0,0,0],[side*.10,.26,-.08],.023,pale);
    ball(antenna,[side*.102,.28,-.08],[.087,.094,.083],mark);
  }
}

function sprout(body,spec,groups) {
  const {color,pale,detail:mark,model}=spec;
  const mushroom=model==="mushroom";
  ball(body,[0,.50,.01],[.70,.74,.62],mushroom?pale:color);
  const head=groups.head;
  head.position.set(0,.80,-.09);
  ball(head,[0,-.035,.01],[.61,.53,.58],mushroom?pale:color);
  face(head,.172,.048,-.263,.067);
  for(const side of [-1,1]) {
    const foot=joint(body,side*.24,.19,-.03);
    groups.legs.push(foot);
    ball(foot,[0,-.072,-.022],[.27,.24,.36],mushroom?mark:pale);
    oval(body,[side*.29,.437,-.047],[.23,.36,.258],color);
  }
  if(mushroom) {
    ball(head,[0,.323,.045],[1.29,.68,1.15],color);
    oval(head,[0,.191,.062],[1.18,.166,1.00],mark);
    for(let i=0;i<6;i++) {
      const a=i*2.399;
      ball(head,[Math.sin(a)*.44,.45-(i%3)*.06,Math.cos(a)*.38],[.163,.057,.148],pale);
    }
  } else {
    for(let i=0;i<7;i++) {
      const a=i*PI*2/7;
      oval(head,[Math.sin(a)*.264,.27,Math.cos(a)*.256],[.287,.17,.234],mark);
    }
    detail(head,"cone",[0,.415,.031],[.40,.55,.39],"#ed9c52",{pitch:.13,finish:"glow"});
    detail(head,"cone",[.032,.451,.018],[.211,.49,.201],pale,{finish:"glow"});
  }
}

function starGuardian(body,spec,groups) {
  const violet=spec.color, lilac="#a89bc4", cream="#e9d6cd", bronze="#c89c64", warm="#f5cc91";
  oval(body,[0,.86,.21],[.86,.78,1.48],violet);
  oval(body,[0,.99,-.39],[.60,.88,.62],"#8d7db5");
  oval(body,[0,1.23,-.40],[.58,.69,.56],lilac).rotation.x=-.4;
  for(const side of [-1,1]) {
    for(const [z,rear] of [[-.405,false],[.624,true]]) {
      const leg=joint(body,side*.287,.751,z);
      groups.legs.push(leg);
      oval(leg,[0,-.11,.025],[.30,.49,.31],rear?violet:"#8c7cac");
      oval(leg,[0,-.413,-.016],[.196,.36,.212],violet);
      detail(leg,"box",[0,-.628,-.065],[.222,.166,.26],bronze,{finish:"metal"});
      detail(leg,"jewel",[0,-.568,-.17],[.087,.083,.058],warm,{finish:"metal"});
    }
    for(let i=0;i<3;i++) {
      const braid=oval(body,[side*(.49-i*.046),.97+i*.077,-.40+i*.295],[.27,.36,.29],i===0?cream:lilac);
      braid.rotation.z=side*.41;
    }
    for(let i=0;i<3;i++) {
      const z=.05+i*.27;
      crystal(body,[side*.383,.93,z],[.067,.119,.128],i===1?warm:bronze,side*.36);
    }
  }
  detail(body,"ring",[0,.99,-.44],[.625,.625,.65],bronze,{pitch:PI/2,finish:"metal"});
  crystal(body,[0,.94,-.734],[.231,.267,.11],"#e5b874",.08);
  crystal(body,[0,.94,-.794],[.119,.151,.064],"#98d3e9",.08);

  const head=groups.head;
  head.position.set(0,1.465,-.58);
  oval(head,[0,.026,.02],[.604,.50,.66],lilac);
  oval(head,[0,-.105,-.224],[.48,.232,.432],cream);
  oval(head,[0,-.077,-.397],[.216,.081,.084],violet);
  face(head,.183,.037,-.231,.087,"#be8251");
  const crown=joint(head,0,.168,-.323);
  const frontRing=put(crown,"ring",0,0,0,.365,.40,.63,warm,{finish:"metal"});
  frontRing.rotation.z=.39;
  put(crown,"jewel",0,0,0,.115,.212,.129,"#ffe2a4",{finish:"glow",cast:false});
  for(const side of [-1,1]) {
    oval(head,[side*.263,.144,.15],[.325,.16,.209],violet).rotation.z=side*.39;
    const a=[side*.19,.205,.06],b=[side*.26,.42,.13],c=[side*.363,.61,.186],d=[side*.393,.742,.224];
    tube(head,a,b,.063,bronze,"metal");tube(head,b,c,.052,warm,"metal");tube(head,c,d,.037,warm,"metal");
    tube(head,b,[side*.151,.582,.207],.037,bronze,"metal");
    tube(head,c,[side*.507,.674,.155],.035,warm,"metal");
    oval(head,d,[.066,.078,.070],warm);
  }
  const tail=groups.tail;
  tail.position.set(0,.845,.829);
  oval(tail,[0,.12,.179],[.37,.26,.45],violet).rotation.x=.47;
  for(let i=0;i<4;i++) {
    const side=i%2?1:-1;
    const tuft=oval(tail,[side*(.18-i*.016),.23+i*.09,.266+i*.074],[.245,.251,.430-i*.048],i%2?cream:lilac);
    tuft.rotation.x=-(.28+i*.18);tuft.rotation.y=side*.46;
  }
}

function expeditionDetails(key,spec,body,groups) {
  if(key==="gustFinch") {
    for(const [i,wing] of groups.wings.entries()) {
      const side=i===0?-1:1;
      for(let plume=0;plume<3;plume++) {
        detail(wing,"jewel",[side*(.47+plume*.116),-.012,.30-plume*.044],[.22,.06,.52-plume*.064],plume%2?spec.pale:spec.detail,{turn:side*.45,finish:"skin"});
      }
    }
  } else if(key==="jarCrab") {
    const jar=joint(body,0,.72,.16);
    detail(jar,"orb",[0,.29,0],[.93,.82,.84],spec.color,{finish:"stone"});
    detail(jar,"disk",[0,.60,0],[.69,.095,.64],spec.detail,{finish:"metal"});
    detail(jar,"disk",[0,.68,0],[.54,.087,.53],spec.pale,{finish:"stone"});
    for(let i=0;i<8;i++) {
      const angle=i*PI/4;
      crystal(jar,[Math.sin(angle)*.432,.26,Math.cos(angle)*.403],[.13,.14,.11],spec.pale,angle);
    }
  } else if(key==="cometFox") {
    groups.tail.rotation.x=-.47;
    for(const side of [-1,1]) {
      detail(groups.tail,"orb",[side*.135,.12,.35],[.19,.23,.73],spec.detail,{turn:side*.38,finish:"skin"});
      crystal(groups.head,[side*.19,.27,-.078],[.13,.30,.11],spec.pale,side*.31);
    }
  }
}

const techniqueStance={
  water:{fold:.13,reach:.19,stretch:.17,wing:.10,tail:.37},
  double:{fold:.21,reach:.23,stretch:.10,wing:.34,tail:.46},
  ember:{fold:.32,reach:.35,stretch:.22,wing:.23,tail:.53},
  sporeGust:{fold:.103,reach:.091,stretch:.047,wing:0,tail:0},
  heal:{fold:.05,reach:.08,stretch:.04,wing:.26,tail:.17},
  hit:{fold:.12,reach:.21,stretch:.10,wing:.17,tail:.31}
};

export function creature(key,spec) {
  const root=new T.Group();
  const body=joint(root);
  const groups={ head:joint(body),tail:joint(body),legs:[],wings:[],ears:[],arms:[] };
  const air=["moth","bird","fish"].includes(spec.model);
  const long=["otter","rabbit","goat","regent"].includes(spec.model);
  const heavy=["crab","beetle","snail"].includes(spec.model);
  const shadow=contact(root,spec.guardian?2.05:heavy?1.41:1.12,spec.guardian?1.4:1.00);
  if(key==="gCastle") moonRegent(body,groups);
  else if(key==="gObservatory") starGuardian(body,spec,groups);
  else if(key==="gForest") sculptElder(body,groups);
  else if(key==="current") sculptOtter(body,groups);
  else if(["pebble","gJangyard"].includes(key)) sculptPebble(body,groups,key);
  else if(key==="gPier") pierGuardian(body,groups);
  else if(key==="acorn") sculptAcorn(body,groups);
  else if(key==="sprig") sculptSprig(body,groups);
  else if(key==="spore") sculptSpore(body,groups);
  else if(key==="pouch") sculptPouch(body,groups);
  else if(key==="soot") sculptSoot(body,groups);
  else if(key==="gForge") forgeGuardian(body,groups);
  else if(key==="gMarket") marketGuardian(body,groups);
  else if(key==="gValley") springGuardian(body,groups);
  else if(key==="gRidge") hornGuardian(body,spec,groups);
  else if(key==="gGarden") gardenGuardian(body,spec,groups);
  else if(long) pup(body,spec,key,groups);
  else if(heavy) crawler(body,spec,groups);
  else if(air) aerial(body,spec,groups);
  else sprout(body,spec,groups);
  expeditionDetails(key,spec,body,groups);
  const crestY=key==="current"?.55:key==="acorn"?1.53:key==="pebble"?.40:spec.model==="mushroom"?.70:.43;
  const genericGrowth=!groups.partnerGrowth&&!spec.guardian;
  const crest=genericGrowth?crystal(groups.head,[0,crestY,-.02],[.174,.245,.144],"#f1cf8e",.14):null;
  const crestAccent=genericGrowth?detail(groups.head,"ring",[0,crestY-.07,-.02],[.31,.31,.28],spec.detail,{pitch:PI/2,finish:"metal"}):null;
  const [firstGrowth,secondGrowth]=groups.partnerGrowth??[crest,crestAccent];
  const tailPitch=groups.tail.rotation.x;
  const faceOffset=key.charCodeAt(key.length-1)*.079;
  const springPose=groups.riverLegs?springScratch():null;
  const forgeScratch=groups.forge?{
    target:new T.Vector3(),axis:new T.Vector3(),bend:new T.Vector3(),
    upper:new T.Vector3(),lower:new T.Vector3(),world:new T.Vector3(),
    correction:new T.Quaternion(),identity:new T.Quaternion()
  }:null;
  const forestFeet=groups.otter?balanceForestDuel(body,groups.legs,-.117):null;
  const elderFeet=groups.elder?elderFootwork(body,groups.legs,groups.elder.toeRoots):null;
  const acornFeet=groups.acorn?balanceForestDuel(body,groups.legs,-.183):null;
  const acornToe=groups.acorn?new T.Vector3():null;
  const reefFeet=groups.reef?crabFooting(body,groups.reef.limbs):null;
  const forgeFeet=groups.forge?crabFooting(body,groups.forge.legs.map(({hip,knee,sole,side,index})=>({
    hip,knee,toe:sole,side,rank:index
  })),.192):null;
  const pebbleFeet=groups.pebble?crabFooting(body,groups.pebble.limbs,.104):null;
  const sootFeet=groups.soot?sootGait(body,groups.soot):null;
  const toes=limbs=>limbs.map(({toe})=>toe);
  let soles;
  if(groups.otter) soles=soleAnchors(groups.legs,-.117,-.098,.168,.254);
  else if(groups.elder) soles=soleAnchors(groups.legs,-.242,-.121,.217,.324);
  else if(groups.acorn) soles=soleAnchors(groups.legs,-.183,-.061,.170,.198);
  else if(groups.pebble) soles=soleAnchors(toes(groups.pebble.limbs),-.104,-.024,.101,.128);
  else if(groups.forge) soles=soleAnchors(groups.forge.legs.map(({sole})=>sole),-.192,-.046,.177,.209);
  else if(groups.reef) soles=soleAnchors(toes(groups.reef.limbs),-.159,-.022,.104,.112);
  else if(groups.soot) soles=soleAnchors(toes(groups.soot.legs),-.055,-.043,.090,.127);
  else if(groups.riverLegs) soles=soleAnchors(toes(groups.riverLegs),0,0,.126,.145);
  let gait=0,guardPose=0,regard=0,forestPlanted=false,acornPlanted=false,waveOtter=null,pebblePose=null,acornPose=null;
  let walkPhase=0,turnBank=0;
  let elderExpression=null;
  function update({x,y,z,turn,motion=0,run=false,time,dt,still=false,scale=1,level=1,jump=0,strike=0,hurt=0,stage=0,
    charge=0,recover=0,twist=0,applause=0,guard=false,attention=false,element,flinch=0,counterweight=0,
    firstCut=0,secondCut=0,landing=0,celebrate=0,collapse=0,yielding=0,alert=0,curiosity=0,relief=0,stanceTint,age=0,
    arrival=null,cutRecoil=0,otterWater=null,otterReceive=null,emberForm=null,springForm=null,galeForm=null,leafForm=null,
    forgePlant=0,terrain,forestStance,reefDuel,pebbleDuel,acornDuel,otterFocus,elderFocus,forgeFocus,coolingAge=-1,travel,onStep,balance}) {
    const priorHalf=Math.floor(walkPhase/PI);
    if(travel&&!still)walkPhase+=travel.distance*(heavy?2.92:3.36);
    const phase=travel?walkPhase:time*(run?14:10)+x*.36;
    const targetGait=travel?smooth(.12,3.7,travel.speed):motion;
    gait=blend(gait,targetGait,still?1:1-Math.exp(-dt*(targetGait>gait?14:9)));
    turnBank=blend(turnBank,travel?.bank??0,still?1:1-Math.exp(-dt*7.4));
    guardPose=blend(guardPose,Number(guard),still?1:Math.min(1,dt*6.8));
    regard=blend(regard,Number(attention),still?1:Math.min(1,dt*5.6));
    const breathing=still?0:Math.sin(time*2.9+x)*.032;
    const {crouch:entranceCrouch=0,flight:entranceBounce=0,land:entranceLand=0,bank:entranceBank=0,caution=0}=arrival??{};
    const grow=level>=6?1.17:level>=3?1.08:1;
    root.position.set(x,y,z);
    root.rotation.y=turn;
    root.scale.setScalar(scale*grow);
    const technique=techniqueStance[element]??techniqueStance.hit;
    const hover=groups.gardenFeathers?0:air?.18+breathing*1.9+Math.max(0,strike)*.13:groups.moonRegent?0:stage*.07;
    const weight=spec.guardian?.64:1;
    body.position.y=hover+jump+(still?0:Math.abs(Math.sin(phase))*gait*.087)+breathing*.38-charge*technique.fold*.73-guardPose*.08+applause*.10-flinch*.095*weight;
    body.position.z=-strike*technique.reach+charge*technique.fold*.73;
    body.rotation.x=strike*(.11+technique.reach)-hurt*.22-charge*technique.fold+recover*.10+guardPose*.13-flinch*.19*weight+counterweight*.10;
    body.rotation.y=twist*.30;
    body.rotation.z=hurt*.055+twist*.19-counterweight*.071;
    body.scale.set(1+breathing*.4+charge*.072,1+breathing-strike*.075-charge*technique.fold*.67,1+strike*technique.stretch);
    groups.head.rotation.x=-strike*.24+hurt*.15-charge*.10-guardPose*.21+applause*-.15+flinch*.23-counterweight*.15;
    groups.head.rotation.y=twist*.20;
    if(travel&&!still){
      const cadence=Math.sin(walkPhase)*gait,lean=turnBank*gait;
      body.position.y-=.024*gait*(1-Math.abs(cadence));
      body.rotation.x-=(run?.084:.044)*gait;
      body.rotation.y+=cadence*.069;
      body.rotation.z+=lean*.16-cadence*.04;
      groups.head.rotation.y-=lean*.17+cadence*.048;
    }
    if(balance){
      body.rotation.x-=balance.tip*.28;
      body.rotation.z+=balance.tip*.29;
      body.position.y-=balance.plant*.058;
      groups.head.rotation.x+=balance.tip*.38;
    }
    if(cutRecoil){
      body.rotation.z+=cutRecoil*(spec.guardian?.20:.36);
      body.rotation.y-=cutRecoil*.16;
      groups.head.rotation.y+=cutRecoil*.27;
    }
    groups.tail.rotation.y=still?0:Math.sin(time*4.2)*(.12+gait*.20)+twist*.37;
    groups.tail.rotation.x=tailPitch+hurt*.36-strike*technique.tail+charge*technique.fold;
    for(let i=0;i<groups.legs.length;i++) {
      groups.legs[i].rotation.x=still?0:Math.sin(phase+i*PI)*gait*.51+(i%2?.33:-.26)*strike-hurt*.12+flinch*(i%2?.12:-.18);
      if(balance)groups.legs[i].rotation.x+=balance.plant*(i%2?-.19:.11);
    }
    for(let i=0;i<groups.wings.length;i++) {
      const side=i?1:-1,theater=spec.guardian?1:0;
      const flutter=still?0:Math.sin(time*(spec.model==="moth"?12:9))*(.21+gait*.24+theater*strike*.12);
      groups.wings[i].rotation.z=side*(.13+flutter+theater*(guardPose*.69-charge*.27+strike*(.20+technique.wing)));
      groups.wings[i].rotation.y=side*theater*(.048+guardPose*.25+recover*.32);
    }
    if(groups.mothPanels)poseMarketGuardian(groups,{time,age,charge,strike,guardPose,recover,flinch,still,gust:element==="lanternGust"});
    for(let i=0;i<groups.ears.length;i++) {
      groups.ears[i].rotation.x=still?0:Math.sin(time*3.9+i)*.09+gait*.16+recover*.21-hurt*.32;
    }
    for(let i=0;i<groups.arms.length;i++) {
      const side=i%2?1:-1;
      groups.arms[i].rotation.set(-strike*(i?.61:1.05)-applause*.52+charge*(.21+technique.fold)+hurt*.37-guardPose*.58+recover*.19,
        side*(twist*.48+guardPose*.25),side*(.33+strike*(i?.56:.32)+applause*.62+hurt*.26-charge*.19-guardPose*.32));
    }
    if(groups.crown)groups.crown.rotation.x=strike*.051-hurt*.084+recover*.042-flinch*.19+counterweight*.12+(still?0:breathing*.72);
    if(key==="sprig"){
      const gather=Math.max(entranceCrouch,charge*.54),bounce=Math.max(entranceBounce,strike*.73);
      body.scale.y-=gather*.22+entranceLand*.13;
      body.scale.z+=gather*.17+bounce*.13;
      body.position.y-=gather*.063+entranceLand*.033;
      body.rotation.x+=gather*.20-bounce*.14+entranceLand*.22;
      for(const ear of groups.ears)ear.rotation.x-=gather*.39+bounce*.49-entranceLand*.38;
      for(const leg of groups.legs)leg.rotation.x-=bounce*.47;
    }
    if(key==="spore"){
      const dip=Math.max(entranceCrouch,charge*.56),rise=Math.max(entranceBounce,strike*.71);
      body.scale.y+=rise*.19-dip*.27-entranceLand*.13;
      body.scale.x+=dip*.16-rise*.06;
      groups.crown.rotation.x+=dip*.23-rise*.25;
      groups.crown.rotation.z=rise*.25-entranceLand*.13+(still?0:Math.sin(time*3)*.037);
      groups.crown.scale.set(1+dip*.10,1+rise*.115-dip*.09,1);
    }
    if(arrival&&key!=="spore"&&key!=="sprig") {
      const {style}=arrival;
      body.rotation.z+=entranceBank*.63;
      body.rotation.x+=style==="swoop"?-entranceBounce*.27+entranceLand*.32:entranceCrouch*.22+entranceLand*.27;
      body.scale.y-=entranceCrouch*(style==="shell"?.24:.08)+entranceLand*.09;
      body.position.y-=entranceLand*.065+entranceCrouch*.026;
      groups.head.rotation.x-=caution*.23+entranceLand*.096;
      for(const [i,wing] of groups.wings.entries()){
        const side=i?1:-1;
        wing.rotation.z+=side*(entranceBounce*.52-entranceLand*.16);
        wing.rotation.y+=side*entranceBounce*.36;
      }
    }
    if(groups.pouch) {
      const {basket,flap,tag}=groups.pouch;
      const sway=still?0:Math.sin(phase-.6)*gait;
      basket.rotation.set(.19+sway*.13-caution*.14+flinch*.28,.14+sway*.10,.13+sway*.117+entranceBank*.28);
      flap.rotation.x=-sway*.24-caution*.19+flinch*.34;
      tag.rotation.y=sway*.38+entranceLand*.47;
      body.rotation.x+=regard*.11+caution*.24;
      groups.head.rotation.x-=curiosity*.16+caution*.15;
      groups.tail.rotation.z=-.34+sway*.35+entranceBank*.21;
      for(const [i,arm] of groups.arms.entries()){
        const side=i?1:-1;
        arm.rotation.x+=caution*(i?.86:.57);
        arm.rotation.z-=side*caution*.20;
      }
    }
    if(groups.elder) {
      const {beard,leaves,canopy,face,mouth,lower,hands,cloak,sight}=groups.elder;
      const cues=forestStance?.acting;
      const opening=forestStance?.opening;
      const unfold=opening?.lift??0,watch=opening?.eyes??0,plant=opening?.touch??0;
      const puff=cues?.exhale??(element==="sporeGust"?strike:0);
      const inhale=cues?.inhale??(element==="sporeGust"?charge:0);
      const surprise=cues?.surprise??0,regain=cues?.settle??0,brace=cues?.brace??0;
      const near=cues?.near??0,far=cues?.far??0,hem=cues?.hem??0;
      const {recoil=0,recover:upright=0,load=0,catchBreath=0,nearSide=1,rebound=0}=cues?.impact??{};
      const sway=still?0:Math.sin(time*2.9)*.026;
      const settling=still?0:Math.sin(recover*PI)*counterweight;
      const flare=still?0:inhale*.99+puff*.28+sway;
      const bending=still?0:flinch*1.05-counterweight*.45-puff*.41+settling*.17;
      cloak.pose(puff*.88+inhale*.31+unfold*.43+sway,
        Math.max(flinch*.70,recoil*.78)+surprise*.27+regain*.31+load*.44+plant*.21-counterweight*.27,hem);
      canopy.pose(flare+surprise*.21+unfold*.79,bending+regain*.22+plant*.37+load*.22-rebound*.31,
        still?0:inhale*.91+puff*.39+unfold*.17,near,far);
      groups.crown.rotation.x+=.118+inhale*.17-puff*.19+flinch*.13-counterweight*.082;
      groups.crown.rotation.z=-.171+inhale*.14-puff*.070+flinch*.16+sway;
      groups.crown.rotation.x+=unfold*.21-plant*.11;
      groups.crown.rotation.z+=unfold*.13-plant*.07+nearSide*(near*.135-far*.128+rebound*.104);
      groups.crown.scale.set(1.08+inhale*.039,1+inhale*.067-puff*.056,1.04+inhale*.046);
      groups.head.rotation.x+=inhale*.206-puff*.164-flinch*.11+counterweight*.085;
      groups.head.rotation.x-=surprise*.16-regain*.14;
      groups.head.rotation.y-=(cues?.read??0)*.071+surprise*.064+watch*.15;
      groups.head.rotation.y+=nearSide*(recoil*.24+load*.21-upright*.18);
      groups.head.rotation.z+=nearSide*(recoil*.26+load*.085-rebound*.081);
      groups.head.rotation.x-=recoil*.105-upright*.11;
      const {yaw,pitch}=sight.track(groups.head,elderFocus,dt,still);
      groups.head.rotation.y-=yaw*(.16-flinch*.10);
      groups.head.rotation.x+=pitch*(.17-surprise*.053);
      body.rotation.x+=inhale*.091-puff*.238;
      body.rotation.x-=unfold*.13-plant*.18;
      body.rotation.x+=load*.148-recoil*.101+upright*.075;
      body.rotation.z+=nearSide*(recoil*.25+load*.167-upright*.151);
      body.scale.x+=inhale*.06-puff*.023;
      body.scale.y-=load*.082+recoil*.032;
      body.position.y+=inhale*.079-puff*.073-regain*.049+unfold*.13-plant*.12-brace*.047-load*.135-upright*.026;
      const cycle=(time+faceOffset+x*.11)%4.73;
      const blink=still?0:1-smooth(.021,.108,Math.abs(cycle-2.17));
      const squeeze=Math.max(flinch*.78,recoil*.70);
      const openLids=Math.max(.029,(1-blink*.97)*(1.00-inhale*.59-puff*.38-squeeze-yielding*.45+hurt*.22+surprise*.27-watch*.17));
      const speaking=.053+inhale*.13+puff*.87+flinch*.14+surprise*.19+brace*.062+recoil*.41+upright*.076;
      mouth.scale.set(1+inhale*.23,.22+speaking*.96,1);
      mouth.position.y=-.188-speaking*.055;
      lower.position.y=-.258-speaking*.043;
      const apertures=[];
      for(const {lids,brow,side} of face){
        const nearEye=side===nearSide;
        const shut=nearEye?recoil*.21+load*.12:load*.24+rebound*.10;
        const aperture=clamp(openLids-shut+upright*.09,.029,1.08);
        lids.value.set(aperture,clamp(yaw*.258-.04-twist*.17+side*inhale*.052-surprise*.096-nearSide*catchBreath*.064,-.32,.32),
          clamp(pitch*.28-.03+inhale*.17-puff*.15-surprise*.070-upright*.048,-.33,.32),
          side*(.22+inhale*.78+flinch*.34-surprise*.40+watch*.19+load*(nearEye?.48:.29)));
        const lift=-inhale*.017+hurt*.018-counterweight*.009+surprise*.029+unfold*.011-recoil*(nearEye?.035:.019)+upright*.010;
        brow.position.y=.094+lift;
        brow.position.z=-.197+lift*.47;
        brow.rotation.z=side*(.08+inhale*.33+flinch*.20-hurt*.08-brace*.14+recoil*.27+load*.20);
        apertures.push(aperture);
      }
      for(const [i,arm] of groups.arms.entries()) {
        const side=i?1:-1;
        const nearHand=side===nearSide;
        const shelter=nearHand?(catchBreath*.34+recoil*.71+load*.57):0;
        const balance=nearHand?0:recoil*.76+load*.47;
        arm.rotation.x+=inhale*.51-puff*.79+surprise*.24+unfold*.28-plant*.19+brace*(i?.16:.60);
        arm.rotation.x+=shelter*.85+balance*.26;
        arm.rotation.z+=side*(puff*.61+inhale*.14+regain*.14+unfold*.57-plant*.12+brace*(i?.05:-.23)-shelter*.68+balance*.61);
        arm.rotation.y+=side*(shelter*.40-balance*.38);
        const {palm,fingers}=hands[i];
        palm.rotation.set(inhale*.19-puff*.35+regain*.16+shelter*.45-balance*.28,
          side*(-puff*.29-shelter*.48+balance*.33),side*(surprise*.21+inhale*.13+shelter*.32));
        for(const {digit,turn,index} of fingers){
          digit.rotation.set(.055+inhale*(.32+index*.04)-puff*.24+surprise*.24+shelter*.48-balance*.30,
            0,turn*(1+puff*.49-inhale*.27+balance*.61-shelter*.32));
        }
      }
      elderExpression={lid:apertures,mouth:speaking,bodyLean:body.rotation.z,guardHand:nearSide,impact:recoil};
      for(const {leaf,plume,pitch,roll,side,weight,lip} of beard) {
        const drag=still?0:Math.sin(time*4.4+side*.83+weight*4.4)*.023;
        leaf.rotation.set(pitch+weight*(inhale*.066-puff*.31+flinch*.34-counterweight*.24+drag+recoil*.20-rebound*.17),
          side*(puff*.14-flinch*.083)+nearSide*(load*.121-rebound*.081),
          roll+side*(puff*(lip?.38:.16)+flinch*.092-counterweight*.067)+nearSide*recoil*.17);
        plume.morphTargetInfluences[0]=still?0:weight*(puff*.65-flinch*.62+counterweight*.36+drag);
      }
      for(const [i,{leaf,roll,tilt}] of leaves.entries()) {
        const drag=still?0:Math.sin(time*3.9+i*.96)*.09;
        leaf.rotation.x=tilt+drag+inhale*.29-puff*.34+flinch*.22;
        leaf.rotation.z=roll+drag*.37+puff*.17+far*.26-near*.16;
      }
    }
    if(groups.pincers&&!groups.pebble) {
      const activeCut=firstCut+secondCut;
      body.rotation.y+=twist*.47;
      body.rotation.z+=twist*.23;
      body.position.y-=activeCut*.11;
      for(const [i,{arm,palm,jab,thumb,side}] of groups.pincers.entries()) {
        const cut=i?secondCut:firstCut;
        const ready=charge*(i?.61:1.0)+recover*.12;
        const swing=element==="double"?cut:strike*.41;
        arm.rotation.x+=ready*.43-swing*.88;
        arm.rotation.y+=side*(.19*ready-.70*swing);
        arm.rotation.z+=side*(.24*ready-.26*swing);
        palm.rotation.x=-1.22-ready*.28+swing*.31;
        palm.rotation.z=side*(.32+.20*ready-.39*swing);
        jab.rotation.z=side*(.20-.13*swing);
        thumb.rotation.z=side*(.40+charge*.52-swing*.79+(still?0:.055*Math.sin(time*4.3+i)));
      }
    }
    if(groups.reef) {
      const {energy,fans,limbs,eyes,gills}=groups.reef;
      const preparing=element==="tideSweep"?charge:0;
      const cast=element==="tideSweep"?strike:0;
      const sway=still?0:Math.sin(time*2.75)*.046;
      energy.value=clamp(.10+preparing*.85+cast*.48+landing*.33+sway,0,1);
      const gaze=reefDuel?clamp(Math.sin(reefDuel.direction-turn),-.61,.61):0;
      for(const {brim,side,roll,rank} of gills){
        const opening=preparing*.34+cast*.23+(still?0:Math.sin(time*3.02-rank*.54)*.051);
        brim.rotation.x=.14+rank*.09+opening*.67;
        brim.rotation.z=roll-side*(opening-flinch*.19);
      }
      for(const {branch,side,pitch,roll,rank} of fans){
        const flutter=still?0:Math.sin(time*5.1+rank*.76+side*.23)*(.037+cast*.081);
        branch.rotation.set(pitch+preparing*.27-cast*.46+flutter,side*(.12+preparing*.27+cast*.13),
          roll+side*(preparing*.48-cast*.39+flinch*.20+sway));
      }
      for(const {hip,knee,toe,side,rank} of limbs){
        const walk=still?0:Math.sin(phase*1.1+rank*1.61+side*.8)*gait;
        hip.rotation.set(walk*.36+preparing*.09-cast*(rank===0?.26:.13),side*(walk*.19+cast*.12),side*(.03+preparing*.16+cast*.11));
        knee.rotation.set(-walk*.18-preparing*.17+cast*.22,0,side*(-preparing*.25-cast*.12));
        toe.rotation.set(-hip.rotation.x-knee.rotation.x,side*.093,-hip.rotation.z-knee.rotation.z);
      }
      const blink=still?0:1-smooth(.021,.104,Math.abs((time+faceOffset)%4.18-2.21));
      for(const {stalk,lens,iris,side} of eyes){
        stalk.rotation.set(-.12*preparing+.24*cast+.28*flinch,side*(.14+preparing*.18-cast*.21)+gaze*.24,side*(.13+preparing*.27));
        lens.scale.y=Math.max(.18,(1-blink*.81)*(1-preparing*.31-flinch*.64+cast*.09));
        iris.position.set(-side*.009-gaze*.032,.001-preparing*.012+cast*.008,-.058);
      }
      if(element==="tideSweep") {
        body.position.y-=preparing*.105+landing*.054;
        body.rotation.x+=preparing*.22-cast*.35;
        groups.head.rotation.x+=preparing*.16-cast*.21;
        for(const {arm,palm,jab,thumb,side} of groups.pincers) {
          arm.rotation.x+=preparing*.89-cast*.42;
          arm.rotation.y+=side*(preparing*.87-cast*.64);
          arm.rotation.z+=side*(preparing*.18+cast*.43);
          palm.rotation.x+=preparing*.52-cast*.34;
          palm.rotation.z+=side*(preparing*.42-cast*.48);
          jab.rotation.z+=side*(preparing*.42-cast*.22);
          thumb.rotation.z+=side*(preparing*.49-cast*.38);
        }
      }
    }
    if(groups.acorn){
      const {crouch=0,takeoff=0,tuck=0,dive=0,plant=0,rise=0}=emberForm??{};
      const {heat,acornFire,acornLeaf,acorn:{cap,paws,eyes,mouth}}=groups;
      body.rotation.x+=crouch*.18-takeoff*.23-dive*.66+plant*.32-rise*.11;
      body.rotation.z+=takeoff*.11-tuck*.20+plant*.15;
      body.position.y-=.142*crouch+.103*plant;
      body.scale.x+=crouch*.081+tuck*.055+plant*.136;
      body.scale.y+=-.17*crouch+takeoff*.082-tuck*.14-plant*.19;
      const gaze=Math.sin((acornDuel?.direction??turn)-turn);
      groups.head.rotation.x+=crouch*.18+tuck*.13-dive*.20+plant*.24-rise*.12;
      groups.head.rotation.y+=gaze*(.26-crouch*.14-tuck*.16)-regard*.14-takeoff*.18;
      groups.head.rotation.z=crouch*.049-tuck*.15+plant*.076;
      cap.cup.rotation.z=crouch*.040-tuck*.055+plant*.10-(still?0:Math.sin(time*3.6)*.015);
      cap.warmth.value=.075+crouch*.77+takeoff*.37+dive*.63+plant*.41;
      heat.rotation.set(.96*dive-crouch*.11+rise*.15,0,(still?0:Math.sin(time*6.2)*.09)+takeoff*.18-flinch*.21+tuck*.12);
      heat.scale.set(1+plant*.24-crouch*.21,1+crouch*.26+takeoff*.41+dive*.60-plant*.31,1+dive*.29);
      acornFire.uniforms.clock.value=still?0:time;
      acornFire.uniforms.billow.value=dive+tuck*.32;
      acornFire.uniforms.heat.value=.58+crouch*.71+takeoff*.45+dive*.83+plant*.50+(still?0:Math.sin(time*8.4)*.073);
      acornFire.wick.emissiveIntensity=.40+crouch*1.08+dive*.92+plant*.57;
      const blink=still?0:1-smooth(.027,.093,Math.abs((time+faceOffset)%4.13-2.03));
      const eyesOpen=Math.max(.039,(1-blink*.98)*(1-crouch*.31-tuck*.39-flinch*.81-collapse*.86+regard*.12+dive*.22-plant*.17));
      const mouthOpen=.31+crouch*.12+tuck*.34+dive*.66+flinch*.43+celebrate*.44-guardPose*.14;
      mouth.scale.set(1+.21*dive,.34+mouthOpen*.71,1);
      mouth.position.y=.381-mouthOpen*.040;
      for(const {lids,brow,side} of eyes){
        lids.value.set(eyesOpen,.13*gaze-side*(.12*crouch+.19*tuck),.12*regard+.15*dive-.17*crouch,side*(.18+crouch*.72+tuck*.73-flinch*.31));
        brow.rotation.z=side*(.09+crouch*.33+tuck*.28-dive*.11);
        brow.position.y=.635+.018*dive-.031*crouch+.010*plant;
      }
      for(const [i,leg] of groups.legs.entries()) {
        const side=i?1:-1,arm=groups.arms[i],paw=paws[i];
        leg.rotation.x-=crouch*.43+plant*.49+tuck*(i?.52:.84);
        leg.rotation.x+=takeoff*(i?-.46:.61)+dive*(i?.25:.59);
        leg.rotation.z=side*(crouch*.13-takeoff*.096+tuck*.23+dive*.20+plant*.27);
        arm.rotation.x+=crouch*.55+takeoff*(i?.84:.41)+tuck*.39-dive*.47+plant*.29+flinch*.21;
        arm.rotation.y+=side*(tuck*.46+dive*.20-plant*.13);
        arm.rotation.z+=side*(takeoff*.33-tuck*.66+dive*.24+plant*.43);
        paw.rotation.set(crouch*.29+tuck*.83-dive*.41+plant*.12,side*(tuck*.34-dive*.20),side*(.18-crouch*.15+tuck*.35));
      }
      acornLeaf.rotation.x=crouch*.46+dive*.88-takeoff*.32-plant*.59+rise*.16+(still?0:Math.sin(time*3.5)*.082);
      acornLeaf.rotation.z=-.82-dive*.32-tuck*.17-flinch*.29+celebrate*.43;
      acornPose={scales:cap.scales,crouch,tuck,dive,plant,heat:acornFire.uniforms.heat.value,feet:0};
    }
    let forestOtter=null;
    if(groups.otter) {
      const {dew,tail,jaw,mouth,teeth,tongue,whiskers,muzzle,snout,paws,feet}=groups.otter;
      const {cup=0,push=0,brace=0,fan=0,release=0}=otterWater??{};
      const cues=forestStance?.acting;
      const call=Math.max(cues?.call??0,release*.77);
      const shield=Math.max(cues?.shield??0,otterReceive?.shield??0);
      const replant=otterReceive?.set??0;
      const cut=element==="double"?firstCut-secondCut:0;
      const sway=still?0:Math.sin(phase-.70)*gait*.19+Math.sin(time*3.1)*.051;
      const strain=Math.max(shield,flinch*.82,collapse*.73);
      const smile=clamp(.28+regard*.35+celebrate*.51+(otterFocus?.exchange??0)*.35-strain*.59,0,1);
      const open=clamp(Math.max(.13+regard*.31+smile*.10+celebrate*.53-cup*.20,
        push*.57+call*.49)+hurt*.29-shield*.37,.052,1.03);
      jaw.rotation.x=-.59*open-flinch*.05;
      mouth.shape(open,smile,strain);
      teeth.scale.y=.40+.64*smooth(.20,.57,open);
      teeth.visible=open>.18;
      tongue.visible=open>.29;
      tongue.rotation.x=.14*call;
      muzzle.scale.set(1+call*.06-shield*.044,1-call*.11+shield*.083,1+cup*.047);
      snout.position.z=-call*.012+shield*.023;
      groups.head.rotation.x+=regard*.11-cup*.18+celebrate*.12-call*.16-shield*.21+replant*.11;
      groups.head.rotation.y+=regard*.21+cup*.23+push*.12-replant*.13;
      groups.head.rotation.z=release*.063-shield*.13+replant*.052;
      groups.tail.rotation.x-=cup*.42+push*.13;
      tail.flex.rotation.set(-cup*.29+push*.21+brace*.079-celebrate*.39-shield*.41, .044+sway+.31*cut-flinch*.23, -cut*.13-fan*.16);
      tail.tip.rotation.set(-cup*.10+push*.30-brace*.14-celebrate*.17+replant*.22,
        sway*.83+.14*cut+flinch*.33-push*.24+replant*.17, -cut*.25+shield*.19);
      for(const [i,{drop,turn}] of dew.entries()) {
        drop.rotation.z=turn+(still?0:Math.sin(time*4.4+i*1.9)*.072)+((i?1:-1)*push*.40);
        drop.rotation.x=push*.55-cup*.34+flinch*.56+shield*(i?.35:.52)-replant*.20;
        drop.scale.set(1-cup*.07,1+cup*.19-flinch*.19+release*.10,1-cup*.06);
      }
      for(const [i,fan] of whiskers.entries()) {
        const side=i?1:-1;
        fan.rotation.set(.14*cup-.15*call,side*(.16*push-.24*shield),side*(.26*push-.19*flinch-.28*shield+(still?0:Math.sin(time*5+i)*.048)));
      }
      for(const [i,arm] of groups.arms.entries()) {
        const side=i?1:-1;
        const {wrist,thumb,digits}=paws[i];
        arm.scale.y=1+cup*.09+push*.14;
        arm.rotation.x-=celebrate*(i?1.01:.52)+replant*.20;
        arm.rotation.z+=side*(flinch*.30+celebrate*.51);
        if(shield>.001&&!forestStance?.acting?.shield){
          arm.rotation.x=blend(arm.rotation.x,i?1.37:1.69,shield*.85);
          arm.rotation.z-=side*shield*.42;
          arm.rotation.y+=side*shield*.27;
        }
        const raise=Math.max(fan*.84,celebrate*.56),fold=Math.max(cup,shield*.85);
        wrist.rotation.set(.41*cup-.44*fan+.26*shield+.13*replant,side*(.51*cup-.29*fan+.39*shield),
          side*(.19-.35*cup+.27*fan-.28*shield));
        thumb.rotation.x=.29*fold-.46*raise;
        thumb.rotation.z=side*(-.49+.35*fold-.22*raise);
        for(const {knuckle,fan:offset} of digits){
          knuckle.rotation.x=(.49+.078*offset)*fold-.22*raise;
          knuckle.rotation.y=offset*(.061+.31*raise-.037*fold);
          knuckle.rotation.z=offset*(.13+.23*raise);
        }
        if(otterWater){
          const lift=Math.max(cup,push);
          arm.rotation.x=blend(arm.rotation.x,1.53+push*.24+(i?.16:0),lift);
          arm.rotation.y=blend(arm.rotation.y,side*(.17+cup*.26-push*.44),lift);
          arm.rotation.z=blend(arm.rotation.z,-side*(.35+cup*.32-push*.44),lift);
          groups.legs[i].rotation.x+=cup*.16+(i?-.22:.31)*push-brace*.12;
        }
        if(element==="double"){
          const cut=i?secondCut:firstCut,other=i?firstCut:secondCut;
          arm.rotation.x-=cut*.88+charge*.37-other*.45;
          arm.rotation.y-=side*(cut*.96-charge*.39);
          arm.rotation.z+=side*(charge*.61-cut*.48+other*.27);
        }
      }
      if(element==="double"){
        body.rotation.z-=cut*.21;
        groups.head.rotation.y-=cut*.18;
      }
      body.position.y+=celebrate*.23-cup*.12-brace*.055-shield*(cues?.shield ? .04 : .079)-replant*.037;
      body.rotation.z+=celebrate*.16+(cup*.089-push*.12+brace*.055)-shield*.16+replant*.068;
      if(forestStance){
        forestOtter=forestOtterStance(body,groups,{...forestStance,turn,still,time,cup,push,hurt,flinch,brace});
        jaw.rotation.x+=forestStance.quiet*.089;
        for(const [i,ear] of groups.ears.entries())ear.rotation.z=(i?1:-1)*(cup*.14-hurt*.34+forestOtter.focus*.085);
      }
      for(const [i,toes] of feet.entries()){
        const touchdown=still?0:gait*Math.max(0,-Math.sin(phase+i*PI+.37));
        const plant=touchdown*.62+push*(i?.69:.37)+brace*.38+(cues?.shield??0)*.29;
        for(const {knuckle,digitIndex,baseTurn} of toes){
          knuckle.rotation.x=-plant*.18+celebrate*.19;
          knuckle.rotation.y=baseTurn*(1+plant*.45);
          knuckle.rotation.z=-digitIndex*plant*.051;
        }
      }
      waveOtter={cup,fan,shield,replant,mouth:open,smile,wrist:paws[0].wrist.rotation.x};
    }
    if(groups.pebble) {
      const {windA=0,windB=0,throwA=0,throwB=0,rest=0}=leafForm??{};
      const send=Math.max(throwA,throwB),ready=Math.max(windA,windB),pivot=throwA-throwB;
      const cover=guardPose*.78+(otterReceive?.shield??0)*.33;
      const stepTime=travel?phase*1.28:time*(run?17.2:13.6)+phase*.12;
      const walk=still?0:gait;
      body.position.y-=ready*.078+send*.055+flinch*.072;
      body.position.z-=send*.091;
      body.rotation.y+=pivot*.28;
      body.rotation.z+=pivot*.23+celebrate*.062-cover*.083;
      body.rotation.x+=ready*.18-send*.19+rest*.088+cover*.10;
      groups.head.rotation.x+=regard*.13+collapse*.25;
      groups.head.rotation.y+=regard*.17+Math.sin((pebbleDuel?.direction??turn)-turn)*.36+throwA*.13-throwB*.18;
      groups.head.rotation.z=-pivot*.17+flinch*.10;
      body.position.y+=celebrate*.14-(still?0:Math.abs(Math.sin(stepTime))*walk*.052);
      for(const [i,{arm,palm,jab,thumb,side}] of groups.pincers.entries()) {
        const gather=i?windB:windA,drive=i?throwB:throwA;
        const trailing=i?throwA:throwB;
        arm.rotation.x+=gather*.49-drive*.94+trailing*.38+cover*.36-celebrate*.75-strike*.23;
        arm.rotation.y+=side*(gather*.55-drive*.99+trailing*.24+cover*.22);
        arm.rotation.z+=side*(gather*.35-drive*.44+trailing*.19-cover*.26);
        palm.rotation.set(-1.23-gather*.49+drive*.43+rest*.10-celebrate*.34,
          side*(gather*.30-drive*.34),side*(.32+gather*.34-drive*.37));
        jab.rotation.z=side*(.20+gather*.24-drive*.31);
        thumb.rotation.z=side*(.38+gather*.68-drive*.83+celebrate*.59-collapse*.29+(still?0:Math.sin(time*4.7+i)*.048));
      }
      for(const {hip,knee,toe,side,rank} of groups.pebble.limbs){
        const stride=Math.cos(stepTime+((rank+(side>0?1:0))%2)*PI)*walk;
        const recoil=rank===0?pivot*side*.14:rank===2?-pivot*side*.18:0;
        hip.rotation.set(stride*.44+ready*.05-send*.09,side*(stride*.24+send*.15+recoil),side*(ready*.20+send*.19));
        knee.rotation.set(-stride*.20+ready*.18+flinch*.11,0,side*(-send*.15-recoil));
        toe.rotation.set(-hip.rotation.x-knee.rotation.x,side*.07,-hip.rotation.z-knee.rotation.z);
      }
      for(const {stalk,side} of groups.pebble.eyes){
        const curiosity=Math.sin((pebbleDuel?.direction??turn)-turn)*.31;
        stalk.rotation.set(-.09+ready*.18-send*.21+flinch*.67,side*.09+curiosity,side*(.13+ready*.22+flinch*.32));
      }
      pebbleFeet.plant(terrain??(()=>y),turn,1-smooth(.09,.25,jump),{phase:stepTime,gait:walk});
      pebblePose={windA,windB,throwA,throwB,...pebbleFeet.report};
    }
    if(key==="acorn") {
      groups.head.rotation.x-=regard*.12+celebrate*.20;
      body.rotation.z-=celebrate*.19;
      body.position.y+=celebrate*.33;
      groups.heat.scale.y+=celebrate*.37;
    }
    if(collapse>0||yielding>0) {
      body.rotation.x+=collapse*.40+yielding*.21;
      body.rotation.z-=collapse*(heavy?.18:.76);
      body.position.y-=collapse*(heavy?.07:.15)+yielding*.11;
      body.scale.y-=collapse*.16+yielding*.10;
      groups.head.rotation.x+=collapse*.38+yielding*.29;
      for(const arm of groups.arms)arm.rotation.x+=collapse*.60+yielding*.31;
    }
    if(alert||curiosity||relief) {
      body.position.y+=alert*.044-curiosity*.058+relief*.083;
      body.rotation.x+=alert*.16-curiosity*.14;
      body.rotation.z+=(curiosity-relief)*.069;
      groups.head.rotation.x+=alert*.20-curiosity*.28+relief*.16;
      groups.head.rotation.y+=curiosity*.16;
      groups.head.rotation.z=curiosity*.14-relief*.09;
      groups.tail.rotation.x-=alert*.28+relief*.41;
      groups.tail.rotation.y+=relief*.31*(still?1:Math.sin(time*8.4));
      for(const [i,ear] of groups.ears.entries())ear.rotation.x+=alert*.31-curiosity*.21+relief*.12*(i?1:-1);
      for(const wing of groups.wings)wing.rotation.x+=alert*.24-curiosity*.19;
    } else groups.head.rotation.z=0;
    if(groups.forge) {
      poseForgeGuardian(body,groups,{time,still,phase,gait,charge,landing,strike,recover,flinch,hurt,
        guardPose,counterweight,age,element,forgePlant,terrain,focusTarget:forgeFocus,coolingAge},forgeScratch);
      forgeFeet.plant(terrain,turn,1-smooth(.055,.29,jump),
        {phase:phase*.83,gait:gait*(1-charge*.78)*(1-landing*.85)});
    }
    if(groups.moonRegent)poseMoonRegent(body,groups,{stage,still,dt,time,stanceTint,charge,strike,flinch,recover,hurt,age,twist,element});
    if(groups.gardenFeathers)poseGardenGuardian(body,groups,{time,age,stage,gait,phase,flinch,guardPose,recover,hurt,still,gale:galeForm});
    if(springPose)poseSpringGuardian(body,groups,{phase,gait,still,turn,age,spring:springForm,charge,landing,hurt,flinch,guardPose,terrain},springPose);
    if(groups.expression) {
      const {eyes,brows,mouth}=groups.expression;
      const cycle=(time+faceOffset+x*.11)%4.73;
      const blink=still?0:1-smooth(.021,.108,Math.abs(cycle-2.17));
      const openness=Math.max(.055,(1-blink*.96)*(1-charge*.38-guardPose*.18-regard*.085+hurt*.12+applause*.09-flinch*.84-collapse*.86-yielding*.26+alert*.11-curiosity*.16));
      const waterCup=otterWater?.cup??0,waterPush=otterWater?.push??0;
      const eyeAim=groups.otter?.aim.update(groups.head,otterFocus,groups.otter.pawTips,waterCup,dt,still);
      if(eyeAim)waveOtter.gaze=eyeAim;
      for(const [i,{socket,gaze,cornea}] of eyes.entries()) {
        const side=i?1:-1,brow=brows[i];
        const rise=hurt*.044+applause*.018-charge*.020-guardPose*.013-flinch*.021-collapse*.009;
        const tilt=charge*.28-collapse*.16+celebrate*.16;
        if(cornea){
          const focus=Math.max(waterCup*.72,guardPose*.40,charge*.32,forestOtter?.focus??0),shield=waveOtter?.shield??0;
          const exchange=eyeAim?.exchange??0;
          cornea.value.set(openness*(1-focus*.30+waterPush*.095-shield*.47)+exchange*.080,
            clamp((eyeAim?.x??0)*.264-.07*twist-side*.051*focus,-.34,.34),
            clamp((eyeAim?.y??0)*.31+.065*regard-focus*.12+waterPush*.069-.10*collapse,-.31,.28),
            side*(focus+flinch*.59-celebrate*.23));
          brow.position.y=.127+rise-focus*.019;
          brow.position.z=-.207+(rise-focus*.019)*.55;
          brow.rotation.z=side*(tilt+focus*.34);
        }else{
          socket.scale.y=openness;
          gaze.position.set(.011*regard-.006*twist,.011*regard-.008*collapse,0);
          brow.position.y=rise;
          brow.rotation.z=side*tilt;
        }
      }
      if(mouth) mouth.scale.y=.38+strike*.98+hurt*.45+applause*.37-collapse*.23;
    }
    if(elderFeet){
      if(forestStance&&yielding<.66){
        elderFeet.drive({...forestStance,castAge:forestStance.castStep&&!still?age:-1,cast:strike,impact:forestStance.acting?.impact,still});
        groups.elder.cloak.fitGround(forestStance.ground);
      }else elderFeet.reset();
    }
    if(forestFeet){
      if(forestStance&&!collapse&&!celebrate&&!yielding&&jump<.16){
        const {cup=0,push=0}=otterWater??{};
        const {step=0,touch=0}=forestStance.opening??{};
        const lead=push*.26-cup*.082+step*.14+touch*.054;
        const lift=Math.min(.12,jump*.45+push*(1-push)*.24+step*.13);
        forestFeet.pose({...forestStance,turn,lead,lift,spread:.016+cup*.022,rootTravel:.53+cup*.33});
        forestPlanted=true;
      }else if(forestPlanted){forestFeet.reset();forestPlanted=false;}
    }
    if(firstGrowth)firstGrowth.visible=level>=3;
    if(secondGrowth)secondGrowth.visible=level>=6;
    if(acornFeet){
      const grounded=acornDuel&&terrain&&jump<.145&&!celebrate&&!collapse&&!yielding;
      if(grounded){
        const {crouch=0,plant=0,rise=0}=emberForm??{};
        acornFeet.pose({ground:terrain,turn,lead:.017+plant*.13,spread:.017+crouch*.038+plant*.046,
          lift:rise*.031,rootTravel:0});
        for(const foot of groups.legs){
          foot.localToWorld(acornToe.set(0,-.182,-.044));
          const gap=Math.abs(acornToe.y-terrain(acornToe.x,acornToe.z));
          if(gap<.090)acornPose.feet++;
          acornPose.gap=Math.max(acornPose.gap??0,gap);
        }
      }else if(acornPlanted)acornFeet.reset();
      acornPlanted=grounded;
    }
    reefFeet?.plant(reefDuel?terrain:null,turn,1-smooth(.03,.23,jump));
    sootFeet?.({x,y,z,turn,dt,time,terrain,motion:Math.max(targetGait,strike*.58),still,arrival,hurt,charge,strike});
    if(onStep&&terrain&&soles&&!air&&!still&&gait>.38&&Math.floor(walkPhase/PI)!==priorHalf){
      let lowest=Infinity,stepX=x,stepZ=z;
      soles(point=>{
        if(point.y<lowest){lowest=point.y;stepX=point.x;stepZ=point.z;}
      });
      if(Math.abs(lowest-terrain(stepX,stepZ))<.20)onStep(stepX,stepZ);
    }
    shadow.material.opacity=Math.max(.13,.31-(jump+hover)*.25);
  }
  function waterAnchor(out) {
    return groups.waterContact?.getWorldPosition(out);
  }
  function faceAnchor(out){
    if(groups.cameraFace)return groups.cameraFace.getWorldPosition(out);
    const lift=key==="spore"?.43:key==="acorn"?.56:0;
    return groups.head.localToWorld(out.set(0,lift,0));
  }
  function bodyAnchor(out){
    return body.localToWorld(out.set(0,air?.62:heavy?.42:.65,0));
  }
  function groundAnchors(out){
    return groups.soot?.legs.map(leg=>leg.toe.getWorldPosition(out).toArray());
  }
  function exhaustAnchors(out){
    if(!groups.forge)return null;
    return [groups.forge.muzzle,...groups.forge.smokeSockets].map(socket=>socket.getWorldPosition(out).toArray());
  }
  function attackAnchors(element,out) {
    if(element==="sporeGust"&&groups.elder)return groups.elder.pores.map(pore=>pore.getWorldPosition(out).toArray());
    if(groups.moonRegent) {
      const {prongs,ink,shard}=groups.moonRegent;
      const sockets=element==="inkWave"?[ink]:element==="ivoryArc"?prongs.map(p=>p.tip):
        element==="glassFall"?[...prongs.map(p=>p.tip),shard]:null;
      if(sockets)return sockets.map(socket=>socket.getWorldPosition(out).toArray());
    }
    if(element==="double"&&groups.pincers)return groups.pincers.map(({tip})=>tip.getWorldPosition(out).toArray());
    if((element==="double"||element==="water")&&groups.otter)return groups.otter.pawTips.map(tip=>tip.getWorldPosition(out).toArray());
    if(element==="tideSweep"&&groups.reef)return groups.pincers.map(({tip})=>tip.getWorldPosition(out).toArray());
    if(element==="lanternGust"&&groups.lanternWings)return groups.lanternWings.map(tip=>tip.getWorldPosition(out).toArray());
    if(element==="petalGale"&&groups.gardenWings)return groups.gardenWings.map(tip=>tip.getWorldPosition(out).toArray());
    if(element==="springStep"&&groups.riverLegs)return groups.riverLegs.filter(leg=>leg.front).map(({toe})=>toe.getWorldPosition(out).toArray());
    if(element==="ember"&&groups.emberTip)return [groups.emberTip.getWorldPosition(out).toArray()];
    if(element==="forgeSlam"&&groups.forge)return groups.forge.hammers.map(({tip})=>tip.getWorldPosition(out).toArray());
    return null;
  }
  return {root,body,cloak:groups.elder?.cloak,contactShadow:shadow,soles,update,waterAnchor,attackAnchors,faceAnchor,bodyAnchor,groundAnchors,exhaustAnchors,
    get pierStance(){return reefFeet?.report;},get forgeStance(){return forgeFeet?.report;},get waveOtter(){return waveOtter;},
    get forgeTemper(){return groups.forge?.report;},
    get pebbleStance(){return pebblePose;},
    get acornStance(){return acornPose;},
    get elderPlant(){return elderFeet?.plant??null;},
    get umbrellaElder(){return groups.elder?{...groups.elder.canopy.report,...groups.elder.cloak.report,...groups.elder.sight.report,
      stance:elderFeet.report,expression:elderExpression}:null;}};
}

export function vanish(actor) {
  actor.root.removeFromParent();
  actor.root.traverse(node => {
    if(node.isSkinnedMesh) node.skeleton.dispose();
    if(node.userData.geometry) node.geometry.dispose();
    if(node.userData.material || node.material?.map && node.material.transparent) node.material.dispose();
  });
}
