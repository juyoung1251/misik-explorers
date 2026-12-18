import * as T from "three";
import { PI, TAU, joint, put, smooth } from "./visual.mjs";
import { eye, model, paint, stitch, swell } from "./character-craft.mjs";
import { taperedDetail } from "./sculpted-detail.mjs";

const midnight=new T.Color("#273654"),indigo=new T.Color("#554972"),lavender=new T.Color("#9085aa"),cream=new T.Color("#eee4cc");
const moonstone=new T.Color("#9ed2e2");

function coatColor(out,a,y) {
  const dorsal=smooth(.68,1.40,y),under=(1-smooth(.68,.90,y))*smooth(.13,.93,Math.cos(a));
  const nape=smooth(.92,1.29,y)*smooth(.58,.94,Math.cos(a+PI));
  const stripe=Math.pow(.5+.5*Math.cos(a*5+y*11),8)*smooth(.70,1.22,y);
  out.copy(midnight).lerp(indigo,.32+dorsal*.41).lerp(lavender,under*.69);
  out.lerp(moonstone,stripe*.11+nape*.15);
  out.multiplyScalar(1+Math.sin(a*11+y*32)*.052+Math.cos(a*24-y*29)*.027);
}
function maskColor(out,a,y) {
  const blaze=smooth(.90,.995,Math.cos(a))*(.36+smooth(-.16,-.004,y)*.64);
  const muzzle=(1-smooth(-.24,-.080,y))*smooth(.12,.74,Math.cos(a));
  const cheek=smooth(.05,.47,Math.cos(a))*(1-smooth(.55,.87,Math.cos(a)))*(1-smooth(-.12,.06,y));
  out.copy(lavender).lerp(indigo,smooth(-.04,.19,y)*.27).lerp(moonstone,cheek*.31);
  out.lerp(cream,Math.max(blaze,muzzle)*.86);
}

const torso=[
  [.50,.018,.025,0,.235],[.59,.21,.36,0,.237],[.71,.336,.56,0,.212],[.89,.391,.677,0,.164],
  [1.04,.382,.636,0,.168],[1.13,.328,.565,0,.166],[1.20,.283,.486,0,.128],[1.26,.166,.354,0,.114],[1.283,.025,.055,0,.115]
];
const throat=[
  [.67,.078,.095,0,-.006],[.76,.205,.201,0,-.155],[.89,.260,.240,0,-.251],[1.07,.242,.296,0,-.273],
  [1.24,.215,.238,0,-.337],[1.39,.158,.209,0,-.412],[1.57,.140,.162,0,-.473],[1.66,.084,.086,0,-.502]
];
const face=[
  [-.282,.034,.044,0,-.085],[-.239,.121,.117,0,-.136],[-.193,.172,.192,0,-.174],
  [-.123,.209,.245,0,-.122],[-.026,.237,.257,0,-.025],[.066,.232,.222,0,.009],
  [.149,.190,.176,0,.027],[.202,.118,.122,0,.045],[.226,.023,.026,0,.048]
];
const hoofShape=[
  [-.145,.056,.076,0,-.046],[-.135,.087,.115,0,-.050],[-.105,.091,.115,0,-.042],
  [-.052,.079,.093,0,-.016],[.011,.055,.066]
];
const vane=[
  [-.04,.018,.016],[.022,.066,.041],[.105,.093,.050,.018,.028],
  [.204,.079,.038,.042,.055],[.288,.047,.024,.075,.080],[.342,.003,.008,.092,.111]
];

export function sculptStarGuardian(body,groups) {
  const head=groups.head,tail=groups.tail;
  const antlers=paint("brass","#ceaa71"),traces=paint("brass","#ead2a0");
  const mantleMaterial=paint("fur","#d9d3d8"),lockMaterial=paint("fur","#969abe");
  const legs=[],locks=[],ears=[];
  const expression=groups.expression={eyes:[],brows:[]};
  model(body,"astral-sculpted-body",torso,[0,0,0],"#ffffff","fur",{around:55,tint:coatColor});
  model(body,"astral-throat",throat,[0,0,0],"#ffffff","fur",{around:51,tint:coatColor});
  for(const side of [-1,1]){
    for(const [i,z] of [-.43,.61].entries()){
      const hip=joint(body,side*(i?.269:.254),.841,z);
      const knee=joint(hip,side*.022,-.296,i?.115:-.049);
      const hock=joint(knee,0,-.350,i?-.132:.016);
      legs.push({hip,knee,hock,rear:i===1,side});
      model(hip,i?"astral-haunch":"astral-shoulder",[[-.342,.054,.066],[-.262,.080,.093,0,.024],[-.114,.141,.154,0,.064],[.034,.158,.174,0,.076],
        [.169,.114,.127,0,.046],[.221,.028,.049]],[0,0,0],i?"#455174":"#666381","fur",{around:29});
      model(knee,"astral-shank",[[-.365,.047,.062,0,-.026],[-.297,.057,.069,0,-.008],[-.221,.064,.067,0,.012],
        [-.105,.067,.076,0,.037],[.003,.076,.081]],[0,0,0],"#4c4d6b","fur",{around:25});
      for(const toe of [-1,1]){
        const pad=model(hock,"astral-cloven-hoof",hoofShape,[toe*.036,-.052,0],"#3b384d","stone",{around:24});
        pad.scale.x=.69;
      }
      model(hock,"astral-decorated-ankle",[[-.045,.064,.067],[-.027,.081,.079],[.007,.077,.074],[.018,.057,.062]],
        [0,0,.001],"#bea274","brass",{around:29});
      put(hock,"jewel",0,-.016,-.081,.055,.053,.026,"#9ed4d8",{finish:"glow",cast:false});
    }
    for(let i=0;i<4;i++){
      const lock=joint(body,side*(.182+i*.022),1.438-i*.104,-.462+i*.095);
      taperedDetail(lock,[[0,0,0],[side*.08,-.093,.004],[side*.125,-.183,.069],[side*.109,-.286,.12],[side*.046,-.334,.14]],
        [.067,.084,.073,.035,.003],i%2?lockMaterial:mantleMaterial);
      locks.push({node:lock,side,phase:i*.80});
    }
    const constellation=[[.352,.997,-.281],[.392,1.031,-.10],[.371,1.123,.062],[.374,1.050,.232],[.370,1.111,.350],[.365,1.037,.522]];
    for(let i=0;i<constellation.length;i++){
      const [x,y,z]=constellation[i],size=i%3===0?.031:.017;
      put(body,"jewel",side*x,y,z,size*.66,size*1.6,size*1.16,i%3?"#d6b984":"#f6d8a2",{finish:"metal",cast:false});
    }
    taperedDetail(body,constellation.map(([x,y,z])=>[side*x,y,z]),[.001,.005,.006,.004,.001],traces,29).castShadow=false;
    taperedDetail(body,[[side*.074,1.035,-.583],[side*.201,1.110,-.515],[side*.269,1.161,-.373],
      [side*.295,1.208,-.238],[side*.256,1.247,-.146]], [.018,.027,.020,.014,.003],antlers,28);
    for(let i=0;i<3;i++){
      put(body,"jewel",side*(.100+i*.072),1.027+i*.047,-.575+i*.065,.038,.058,.029,i===1?"#8fc0cf":"#d5ae78",
        {finish:"metal",tilt:side*.39,cast:false});
    }
  }
  const crest=joint(body,0,1.027,-.513);crest.rotation.x=-.29;
  taperedDetail(crest,[[-.18,.15,.074],[-.155,.008,-.041],[0,-.102,-.076],[.155,.008,-.041],[.18,.15,.074]],
    [.016,.028,.021,.028,.016],antlers);
  const seal=joint(crest,0,-.033,-.077);
  put(seal,"ring",0,0,0,.320,.367,1.18,"#d6b280",{finish:"metal"});
  const orbit=put(seal,"ring",0,0,-.033,.246,.298,.66,"#a1beca",{finish:"metal",cast:false});
  const stone=put(seal,"jewel",0,0,-.042,.114,.173,.096,"#acecf0",{finish:"glow"});

  head.position.set(0,1.585,-.526);
  model(head,"astral-contoured-face",face,[0,0,0],"#ffffff","fur",{tint:maskColor,around:50,
    deform:(a,y)=>1+.05*Math.cos(a*4)*smooth(.02,-.193,y)});
  model(head,"astral-chin",[[-.267,.052,.062,0,-.219],[-.237,.135,.108,0,-.229],[-.202,.158,.110,0,-.219],[-.161,.101,.068,0,-.203]],
    [0,0,0],"#d5c5c2","fur",{around:31});
  swell(head,[0,-.147,-.395],[.146,.079,.072],"#33334b","glaze");
  stitch(head,[[-.111,-.216,-.301],[-.050,-.238,-.321],[.028,-.236,-.325],[.10,-.211,-.305]],.008,"#6e545d","fur");
  for(const side of [-1,1]){
    expression.eyes.push(eye(head,side*.179,-.017,-.221,.415,"#b77949",{turn:-side*.65,white:true}));
    const brow=joint(head);
    stitch(brow,[[side*.112,.046,-.274],[side*.158,.074,-.237],[side*.212,.050,-.191]],.013,"#67516e","fur");
    expression.brows.push(brow);
    const ear=joint(head,side*.183,.138,.09);ear.rotation.z=-side*.78;groups.ears.push(ear);
    model(ear,"astral-tapered-ear",vane,[0,0,0],"#747093","fur",{around:27});
    model(ear,"astral-ear-inset",vane,[.004,0,-.040],"#c59eae","fur",{around:24}).scale.set(.68,.77,.45);
    ears.push({node:ear,side});
    const branch=joint(head,side*.109,.168,.092);
    taperedDetail(branch,[[0,0,0],[side*.037,.194,.053],[side*.208,.354,.125],[side*.271,.538,.179],
      [side*.250,.718,.145],[side*.181,.803,.066]],[.080,.071,.057,.046,.025,.004],antlers,39);
    for(const [points,radii] of [
      [[[.111,.272,.086],[.058,.391,.028],[.049,.504,-.032]],[.051,.035,.003]],
      [[[.243,.469,.154],[.389,.540,.093],[.432,.663,.028]],[.043,.030,.003]],
      [[[.264,.621,.157],[.339,.714,.182],[.342,.832,.196]],[.034,.025,.003]]
    ])taperedDetail(branch,points.map(([x,y,z])=>[side*x,y,z]),radii,traces,22);
    for(const [x,y,z,size] of [[.055,.464,-.012,.040],[.419,.622,.049,.041],[.333,.779,.193,.037]]){
      put(branch,"jewel",side*x,y,z,size*.88,size*1.44,size,"#a3c9ca",{finish:"metal",cast:false});
    }
    taperedDetail(branch,[[side*.018,.126,.014],[side*.059,.204,.024],[side*.141,.292,.058],[side*.221,.404,.103]],
      [.004,.014,.011,.002],traces,21).castShadow=false;
  }
  put(head,"jewel",0,.124,-.169,.086,.148,.041,"#f2dba6",{finish:"metal",cast:false});

  tail.position.set(0,1.018,.747);
  taperedDetail(tail,[[0,0,0],[.055,.061,.217],[-.023,.211,.42],[-.122,.349,.54],[-.199,.43,.614]],
    [.119,.155,.135,.071,.003],lockMaterial,37);
  for(const side of [-1,1]){
    taperedDetail(tail,[[0,.082,.215],[side*.126,.17,.359],[side*.168,.306,.465],[side*.081-.065,.421,.659]],
      [.083,.078,.042,.004],mantleMaterial,27);
  }
  groups.waterContact=joint(body,0,1.012,-.445);
  groups.astral={legs,locks,ears,orbit,stone,seal};
}

export function poseStarGuardian({legs,locks,ears,orbit,stone,seal},{time,still,gait,phase,charge,strike,flinch,guardPose,balance}) {
  const sway=still?0:Math.sin(time*2.56);
  const {twist=0,duck=0,cover=0,plant=0}=balance??{};
  for(const [i,{hip,knee,hock,rear,side}] of legs.entries()){
    const step=still?0:Math.sin(phase+(i%3?PI:0))*gait;
    const raise=still?0:Math.max(0,step);
    hip.rotation.set(step*.48-charge*.14+strike*(rear?-.14:.27)-duck*.19+plant*(rear?-.15:.20),side*twist*.12,side*(guardPose*.095+cover*.087));
    knee.rotation.x=(rear?-.20:.05)+raise*.37+flinch*.21+duck*.12;
    hock.rotation.x=-hip.rotation.x-knee.rotation.x+raise*.16;
  }
  for(const {node,side,phase} of locks){
    const roll=still?0:Math.sin(time*4+phase)*.040;
    node.rotation.set(.10+strike*.18+charge*.13+flinch*.19+roll,
      twist*.30,side*(.13+cover*.23+sway*.04));
  }
  for(const {node,side} of ears)node.rotation.set(.13+sway*.074+duck*.22+flinch*.26,side*(.19+cover*.29),-side*(.78+charge*.20));
  seal.rotation.x=.16+charge*.33+strike*.42+flinch*.38;
  orbit.rotation.set(PI*.17+guardPose*.31,still?.62:time*1.19+charge*1.42,PI*.22);
  stone.rotation.y=still?0:(time*.52)%TAU;
  stone.scale.set(.114+charge*.028,.173+strike*.042,.096+flinch*.018);
}
