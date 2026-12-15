import * as T from "three";
import { PI, TAU, blend, mat, put, joint, tube, contact, smooth } from "./visual.mjs";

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
  const root=new T.Group();
  const body=joint(root);
  const legs=[], arms=[];
  const teal=variant==="keeper"?"#3d6265":"#406e61";
  const leather=variant==="keeper"?"#713d5b":"#995744";
  const skin=variant==="keeper"?"#b57857":"#ce966b";
  contact(root,.94,.62);
  oval(body,[0,.89,.02],[.55,.49,.39],"#334450");
  ball(body,[0,1.17,-.025],[.64,.61,.45],teal);
  cube(body,[0,1.017,.033],[.61,.12,.43],"#5f453c","fabric");
  crystal(body,[.20,1.015,-.20],[.14,.13,.07],"#deb087",.2);
  collar(body,1.41,-.015,.45,variant==="keeper"?"#9d566a":"#f4c37a");
  const faceGroup=joint(body,0,1.61,-.025);
  ball(faceGroup,[0,0,0],[.445,.48,.46],skin);
  ball(faceGroup,[0,.07,.05],[.48,.45,.45],variant==="keeper"?"#4c293c":"#453642");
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
  if(variant==="keeper") {
    crystal(faceGroup,[.199,.112,-.13],[.102,.114,.041],"#f5db9c",-.64);
    const staff=joint(body,.47,.57,-.12);
    tube(staff,[0,-.36,0],[0,.65,0],.037,"#8c634e","wood");
    crystal(staff,[0,.68,0],[.21,.32,.18],"#e7c882",.24);
  } else {
    oval(faceGroup,[0,.141,.073],[.498,.258,.434],"#392d3c");
    oval(faceGroup,[0,.223,.142],[.237,.232,.252],"#48333d");
    detail(faceGroup,"disk",[0,.088,-.010],[.496,.078,.487],"#e2caa4",{finish:"fabric"});
    oval(faceGroup,[.111,.080,.217],[.171,.102,.131],"#d8c2a1");
    cube(faceGroup,[.171,-.068,.235],[.087,.283,.035],"#dec4a2","fabric").rotation.z=.31;
    cube(faceGroup,[.112,-.111,.231],[.069,.266,.035],"#be9f81","fabric").rotation.z=-.18;
    ball(body,[0,1.098,.27],[.55,.58,.44],leather);
    oval(body,[0,1.26,.402],[.545,.23,.205],"#cc9a68");
    oval(body,[0,.956,.428],[.33,.20,.135],"#b97958");
    for(const side of [-1,1]) crystal(body,[.18*side,1.18,.432],[.106,.138,.056],"#e8b479",.15*side);
    detail(body,"bowl",[.33,1.023,.291],[.145,.273,.149],"#cab16b",{finish:"metal",tilt:-.19});
  }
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

function currentOtter(body,spec,groups) {
  const wave="#b6eef1",blue="#387bb1",flax="#f3e2c8";
  oval(body,[0,.48,.09],[.58,.87,.62],blue);
  oval(body,[0,.48,-.142],[.388,.66,.229],flax);
  groups.head.position.set(0,.945,-.12);
  const head=groups.head;
  ball(head,[0,0,0],[.655,.53,.555],"#458dc1");
  for(const side of [-1,1]) {
    ball(head,[side*.219,.215,.055],[.211,.200,.174],"#3a78ad");
    ball(head,[side*.223,.220,-.020],[.133,.13,.071],wave);
    ball(head,[side*.106,-.089,-.199],[.273,.235,.244],flax);
    for(let whisker=0;whisker<3;whisker++) {
      const end=-.087+whisker*.030;
      tube(head,[side*.175,-.102,-.294],[side*(.266+whisker*.02),end,-.292],.012,"#28465a");
    }
    const arm=joint(body,side*.269,.620,-.04);
    arm.rotation.z=side*.39;
    oval(arm,[0,-.10,-.077],[.167,.397,.205],blue);
    ball(arm,[0,-.247,-.106],[.169,.139,.185],flax);
    const foot=joint(body,side*.158,.18,-.004);
    groups.legs.push(foot);
    oval(foot,[0,-.078,-.056],[.207,.192,.309],blue);
  }
  face(head,.157,.005,-.239,.078,"#30526b");
  ball(head,[0,-.074,-.307],[.113,.074,.082],"#263249");
  oval(head,[0,.301,.006],[.158,.23,.143],wave).rotation.z=-.24;
  oval(head,[.113,.246,.028],[.115,.15,.114],"#69bce5").rotation.z=-.57;
  const tail=groups.tail;
  tail.position.set(0,.294,.30);
  oval(tail,[0,-.071,.345],[.411,.161,.86],"#285d95").rotation.x=.26;
  oval(tail,[0,.008,.475],[.306,.087,.49],wave).rotation.x=.21;
  for(const side of [-1,1]) {
    const ring=joint(body,side*.269,.408,.152);
    for(let i=0;i<10;i++) {
      const a=i*.47,r=.012+i*.015;
      const b=a+.47,d=r+.015;
      tube(ring,[side*(.022-r*.19),Math.cos(a)*r,Math.sin(a)*r],
        [side*(.022-d*.19),Math.cos(b)*d,Math.sin(b)*d],.021,flax);
    }
  }
}

let elderCrown, elderMantle;

function mushroomCrown() {
  if(elderCrown) return elderCrown;
  elderCrown=new T.LatheGeometry([[.04,.02],[.41,.035],[.91,.025],[1.19,.01],[1.25,.10],
    [1.23,.22],[1.13,.34],[.94,.47],[.69,.56],[.32,.59],[.01,.57]].map(([x,y])=>new T.Vector2(x,y)),48);
  const pos=elderCrown.attributes.position,colors=[];
  const c=new T.Color(),gill=new T.Color("#cbb295"),edge=new T.Color("#d3a8bb"),
    violet=new T.Color("#91638e"),plum=new T.Color("#6f4d7d"),light=new T.Color("#ae7eaa");
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=Math.atan2(z,x),r=Math.hypot(x,z);
    const material=1+.033*Math.sin(a*7)+.026*Math.sin(a*4+.33);
    const undulation=(.049*Math.sin(a*5+.45)+.038*Math.sin(a*9))*smooth(.30,1.1,r);
    pos.setXYZ(i,x*material,y+undulation+.063*x-.122*z,z*material*.87);
    const pattern=.5+.22*Math.sin(a*8+r*11)+.20*Math.sin(a*13+r*17);
    c.copy(gill).lerp(edge,smooth(.04,.13,y)).lerp(violet,smooth(.12,.23,y));
    if(y>.13)c.lerp(pattern>.53?light:plum,Math.abs(pattern-.53)*1.04);
    colors.push(c.r,c.g,c.b);
  }
  elderCrown.setAttribute("color",new T.Float32BufferAttribute(colors,3));elderCrown.computeVertexNormals();
  return elderCrown;
}

function forestElder(body,spec,groups) {
  const cream=spec.pale, bark="#675547", cloak=spec.color, edge="#b899b9";
  oval(body,[0,.58,.035],[1.14,1.09,.95],"#9a7963");
  if(!elderMantle) {
    elderMantle=new T.LatheGeometry([[.51,0],[.76,.085],[.76,.27],[.65,.63],[.44,.91],[.34,1.04]].map(([x,y])=>new T.Vector2(x,y)),35);
  }
  const mantle=new T.Mesh(elderMantle,mat(cloak,"fabric"));
  mantle.position.set(0,.125,.08);mantle.scale.z=.72;
  mantle.castShadow=true;mantle.receiveShadow=true;body.add(mantle);
  for(const side of [-1,1]) {
    const foot=joint(body,side*.369,.25,.016);
    groups.legs.push(foot);
    oval(foot,[0,-.09,-.074],[.33,.30,.49],bark);
    for(let t=0;t<3;t++) {
      oval(foot,[(t-1)*.095,-.162,-.27],[.123,.128,.19],t%2?"#948166":"#7f6b57");
    }
    const arm=joint(body,side*.54,.642,-.02);
    arm.rotation.z=side*.25;
    oval(arm,[0,-.10,-.052],[.253,.440,.31],"#795b83");
    oval(arm,[side*.066,-.31,-.081],[.199,.224,.203],cream);
    for(let i=0;i<3;i++) {
      const z=-.31+i*.14;
      const fold=oval(body,[side*(.47+i*.07),.27+i*.087,z],[.14,.31,.18],i===1?edge:"#887294");
      fold.rotation.z=side*.29;
    }
  }
  const head=groups.head;
  head.position.set(0,1.125,-.155);
  oval(head,[0,-.058,.017],[.69,.70,.66],cream);
  oval(head,[0,-.162,-.227],[.429,.244,.279],"#dcc0a2");
  ball(head,[0,-.1,-.352],[.143,.106,.114],"#b68a63");
  for(const side of [-1,1]) {
    const brow=oval(head,[side*.163,.118,-.245],[.212,.073,.164],"#ad926f");
    brow.rotation.z=side*.36;
    for(let i=0;i<3;i++){
      const beard=oval(head,[side*(.075+i*.076),-.222-i*.037,-.294+i*.023],[.175,.34-i*.034,.132],i===0?"#f0dabb":"#e0c5ab");
      beard.rotation.z=side*(.26+i*.27);
    }
  }
  face(head,.162,.035,-.275,.083,"#775038");
  const crown=new T.Mesh(mushroomCrown(),new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide}));
  crown.userData.material=true;
  crown.castShadow=true;crown.receiveShadow=true;
  crown.rotation.z=-.035;crown.position.set(0,.263,.08);head.add(crown);
  for(let i=0;i<24;i++) {
    const a=i/24*TAU;
    const s=Math.sin(a),c=Math.cos(a);
    const rim=.024+(.039*Math.sin(a*5+.45)+.027*Math.sin(a*9));
    tube(head,[.365*s,.298,.08+.25*c],[1.116*s,.261+rim+.061*s-.112*c,.08+.93*c],.021+(i%3)*.004,i%2?"#e1c6a5":"#d2b28e");
  }
  for(const [x,y,z,s] of [[-.43,.79,.24,.24],[-.56,.72,.44,.17],[-.15,.83,.34,.15],[.55,.68,.28,.20],[.73,.60,.13,.14]]) {
    oval(head,[x,y-.04,z],[s*2.11,s*.70,s*1.67],"#85915a");
    oval(head,[x,y+s*.16,z],[s*.32,s*.69,s*.32],"#dbc4a9");
    oval(head,[x,y+s*.41,z],[s*.92,s*.35,s*.85],edge);
  }
  tube(head,[.64,.63,.24],[.88,.91,.30],.066,"#695549","wood");
  tube(head,[.88,.91,.30],[1.07,1.06,.36],.048,"#8a6c4b","wood");
  tube(head,[1.07,1.06,.36],[1.18,1.25,.30],.034,"#916f4d","wood");
  for(const [x,y,z,tilt] of [[1.21,1.25,.296,-.47],[1.08,1.088,.322,.62],[.86,.92,.32,.69]]) {
    detail(head,"dart",[x,y,z],[.23,.25,.30],"#a6ab69",{turn:.87,tilt,finish:"herb",cast:false});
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
  } else if(key==="jarCrab"||key==="gJangyard") {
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
  } else if(key==="gRidge") {
    for(let i=0;i<7;i++) {
      const angle=i*PI/6;
      crystal(groups.head,[Math.cos(angle)*.31,.10+Math.sin(angle)*.41,.08],[.14,.32,.13],i%2?spec.detail:spec.pale,angle);
    }
  }
}

export function creature(key,spec) {
  const root=new T.Group();
  const body=joint(root);
  const groups={ head:joint(body),tail:joint(body),legs:[],wings:[],ears:[] };
  const air=["moth","bird","fish"].includes(spec.model);
  const long=["otter","rabbit","goat","regent"].includes(spec.model);
  const heavy=["crab","beetle","snail"].includes(spec.model);
  const shadow=contact(root,key==="gForest"?2.05:heavy?1.41:1.12,key==="gForest"?1.4:1.00);
  if(key==="gObservatory") starGuardian(body,spec,groups);
  else if(key==="gForest") forestElder(body,spec,groups);
  else if(key==="current") currentOtter(body,spec,groups);
  else if(long) pup(body,spec,key,groups);
  else if(heavy) crawler(body,spec,groups);
  else if(air) aerial(body,spec,groups);
  else sprout(body,spec,groups);
  expeditionDetails(key,spec,body,groups);
  const crestY=key==="current"?.55:spec.model==="mushroom"?.70:.43;
  const crest=crystal(groups.head,[0,crestY,-.02],[.174,.245,.144],"#f1cf8e",.14);
  const crestAccent=detail(groups.head,"ring",[0,crestY-.07,-.02],[.31,.31,.28],spec.detail,{pitch:PI/2,finish:"metal"});
  let gait=0;
  function update({x,y,z,turn,motion=0,run=false,time,dt,still=false,scale=1,level=1,jump=0,strike=0,hurt=0,stage=0}) {
    const phase=time*(run?14:10)+x*.36;
    gait=blend(gait,motion,Math.min(1,dt*11));
    const breathing=still?0:Math.sin(time*2.9+x)*.032;
    const grow=level>=6?1.17:level>=3?1.08:1;
    root.position.set(x,y,z);
    root.rotation.y=turn;
    root.scale.setScalar(scale*grow);
    const hover=air?.18+breathing*1.9:stage*.07;
    body.position.y=hover+jump+(still?0:Math.abs(Math.sin(phase))*gait*.087)+breathing*.38;
    body.position.z=-strike*.18;
    body.rotation.x=strike*.19-hurt*.17;
    body.rotation.z=hurt*(still?.02:Math.sin(time*75)*.21);
    body.scale.set(1+breathing*.4,1+breathing-strike*.10,1+strike*.09);
    groups.head.rotation.x=-strike*.24+hurt*.23;
    groups.tail.rotation.y=still?0:Math.sin(time*4.2)*(.12+gait*.20);
    for(let i=0;i<groups.legs.length;i++) {
      groups.legs[i].rotation.x=still?0:Math.sin(phase+i*PI)*gait*.51;
    }
    for(let i=0;i<groups.wings.length;i++) {
      groups.wings[i].rotation.z=(i?1:-1)*(still?.13: .13+Math.sin(time*(spec.model==="moth"?15:10))*(.21+gait*.24));
    }
    for(let i=0;i<groups.ears.length;i++) {
      groups.ears[i].rotation.x=still?0:Math.sin(time*3.9+i)*.09+gait*.16;
    }
    crest.visible=level>=3&&!spec.guardian;
    crestAccent.visible=level>=6&&!spec.guardian;
    shadow.material.opacity=Math.max(.13,.31-(jump+hover)*.25);
  }
  return {root,update};
}

export function vanish(actor) {
  actor.root.removeFromParent();
  actor.root.traverse(node => { if(node.userData.material || node.material?.map && node.material.transparent) node.material.dispose(); });
}
