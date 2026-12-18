import * as T from "three";
import { PI, TAU, blend, joint, put, smooth } from "./visual.mjs";
import { eye, model, paint, stitch, swell } from "./character-craft.mjs";
import { taperedDetail } from "./sculpted-detail.mjs";

const fins=new Map();
const loft=[[0,.015,.015],[.14,.079,.056],[.35,.109,.067],[.63,.089,.053],[.85,.044,.032],[1,.003,.008]];
const muzzle=[[0,.02,.021],[.03,.133,.109,0,-.032],[.085,.167,.15,0,-.031],[.17,.162,.128,0,-.01],
  [.27,.14,.12],[.34,.079,.073],[.37,.008,.012]];

function dyedCloth(spec,style){
  const dark=new T.Color(spec.color).multiplyScalar(.62), base=new T.Color(spec.color);
  const light=new T.Color(spec.pale), mark=new T.Color(spec.detail);
  return (out,a,h)=>{
    const front=Math.cos(a),stripe=Math.sin(a*6+h*9)*.30+Math.sin(a*9-h*17)*.09;
    const blendEdge=smooth(.27,.87,front+stripe*.32)*(1-smooth(.80,1.08,h));
    out.copy(dark).lerp(base,.71+stripe*.34).lerp(light,blendEdge*(style==="feather"?.72:.91));
    out.lerp(mark,smooth(.29,.65,Math.sin(a*4.4+h*6.1)*.54)*.36);
  };
}

function face(groups,spec,{width=.153,height=.173,depth=-.189,iris="#83594d",tilt=.57}={}){
  const head=groups.head;
  groups.expression={eyes:[],brows:[]};
  for(const side of [-1,1]){
    const x=side*width;
    groups.expression.eyes.push(eye(head,x,height,depth,.37,iris,{turn:-side*tilt,white:true,round:true}));
    const brow=joint(head);
    stitch(brow,[[x-side*.039,height+.035,depth-.015],[x,height+.050,depth-.019],[x+side*.038,height+.031,depth+.009]],
      .0069,new T.Color(spec.color).multiplyScalar(.56).getStyle(),"fur");
    groups.expression.brows.push(brow);
  }
}

function blade(root,kind,spec,side,index=0){
  const key=[kind,spec.color,spec.detail,spec.pale,side,index].join("/");
  if(!fins.has(key)){
    const position=[],uv=[],colors=[],indices=[];
    const rows=19,cols=12,wide=new T.Color(spec.color),edge=new T.Color(spec.pale),
      ink=new T.Color(spec.detail),shade=new T.Color();
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=i/rows,v=j/cols,across=v*2-1,pinch=Math.sin(PI*u)**.66;
      let x,y,z;
      if(kind==="moth"){
        x=side*u*(index? .57:.77);
        z=(index?.212:-.094)+u*(index?.42:.27)+across*pinch*(index?.28:.37);
        y=Math.sin(u*2.9)*(.057+.055*(1-across*across))+u*.079-across*.045;
      }else if(kind==="fish"){
        x=side*u*.48;
        z=.050+.33*u+across*pinch*.18;
        y=-.15*u+.074*Math.sin(u*3.1)-across*.052;
      }else{
        x=side*u*(.51+index*.070);
        z=.075+u*(.155+index*.085)+across*pinch*(.103+index*.016);
        y=.064*pinch-u*u*.08+across*.031-index*.019;
      }
      position.push(x,y,z);
      uv.push(u*1.55,v*1.65);
      const vein=(.5+.5*Math.cos(v*(kind==="moth"?19:27)+u*3.7))**6;
      const ring=Math.hypot((u-.73)*1.17,(v-.50)*.78);
      const pupil=kind==="moth"?1-smooth(.067,.145,ring):0;
      const halo=kind==="moth"?(smooth(.079,.125,ring)*(1-smooth(.162,.23,ring))):0;
      shade.copy(wide).lerp(edge,.34+vein*.20+(kind==="fish"?.70:.34)*smooth(.59,1,u));
      shade.lerp(ink,smooth(.15,.44,Math.cos(u*9+v*2))*.41+halo*.42);
      shade.lerp(wide,pupil*.92).multiplyScalar(.81+.20*pinch+vein*.08);
      colors.push(shade.r,shade.g,shade.b);
      if(i<rows&&j<cols){
        const k=i*(cols+1)+j;
        const winding=side===1?[k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1]:[k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2];
        indices.push(...winding);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
    geometry.computeVertexNormals();
    fins.set(key,geometry);
  }
  const mesh=new T.Mesh(fins.get(key),paint("fur-lock","#ffffff",true));
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return mesh;
}

function stalk(root,key,points,radii,color,finish="fur"){
  const tip=taperedDetail(root,points,radii,paint(finish,color),24);
  tip.name=key;
  return tip;
}

function trailMammal(body,spec,key,groups){
  const fox=key==="cometFox",moon=key==="moonFawn";
  const y=fox?.51:.68,head=groups.head, tail=groups.tail;
  const fur=dyedCloth(spec,"hide");
  model(body,key+"-contoured-coat",[[.23,.029,.047,0,.177],[.31,.194,.284,0,.207],[.43,.278,.437,0,.175],
    [.61,.300,.463,0,.130],[.78,.253,.385,0,.126],[.91,.166,.283,0,.121],[.951,.025,.066,0,.101]],
    [0,y-.59,0],"#ffffff","fur",{tint:fur,around:46,deform:(a,h)=>1+.032*Math.sin(a*6+h*17)});
  model(body,key+"-chest",[[0,.060,.093,0,.047],[.104,.127,.163,0,.008],[.234,.171,.185,0,-.017],[.351,.157,.167,0,-.062],
    [.492,.119,.112,0,-.105],[.573,.055,.057,0,-.110]],[0,y-.31,-.281],spec.pale,"fur",{around:35});
  head.position.set(0,y+.363,-.36);
  model(head,key+"-cheeks",muzzle,[0,-.15,.014],"#ffffff","fur",{tint:fur,around:39}).scale.set(1.27,1.16,1.15);
  model(head,key+"-tapered-nose",[[0,.034,.038],[.020,.080,.083],[.058,.105,.090],[.116,.075,.070],[.144,.029,.034]],
    [0,-.062,-.201],spec.pale,"fur",{around:28});
  swell(head,[0,.024,-.266],[.108,.057,.057],fox?"#40314b":"#4c4347","glaze");
  face(groups,spec,{width:.149,height:.087,depth:-.163,iris:moon?"#667fa4":fox?"#b87542":"#8f6d4a"});
  for(const side of [-1,1]){
    const ear=joint(head,side*.161,.133,.055);
    ear.rotation.z=-side*(fox?.43:.87);groups.ears.push(ear);
    model(ear,key+"-felted-ear",loft,[0,0,0],spec.color,"fur",{around:26}).scale.set(.76,fox?.316:.230,.56);
    model(ear,key+"-inner-ear",loft,[0,.026,-.027],spec.pale,"fur",{around:21}).scale.set(.42,fox?.254:.165,.21);
    if(!fox){
      const horn=joint(head,side*.127,.152,.049),curl=moon?.29:.18;
      stalk(horn,"Tapered horn",[[0,0,0],[side*.028,.085,.036],[side*.11,curl*.72,.090],[side*.146,curl,.065]],
        [.047,.042,.019,.002],moon?"#bdcede":"#bd8955",moon?"glaze":"brass");
      if(moon)stalk(horn,"Moonlit branch",[[side*.056,.118,.055],[side*.154,.167,.030],[side*.195,.235,.009]],
        [.020,.015,.001],"#b9abbb","glaze");
      else {
        put(horn,"disk",side*.035,.083,.045,.09,.043,.088,"#835b47",{finish:"metal",tilt:-side*.35});
        put(horn,"jewel",side*.075,.108,-.006,.046,.06,.055,spec.detail,{finish:"metal"});
      }
    }
    for(const [i,z] of [-.273,.354].entries()){
      const leg=joint(body,side*(i?.197:.186),y-.090,z);
      groups.legs.push(leg);
      model(leg,key+"-carved-foreleg",[[-y+.106,.027,.034,0,-.030],[-y+.16,.047,.050,0,-.015],[-y+.26,.051,.063,0,.019],
        [-y+.35,.077,.088,0,.039],[-.11,.093,.111,0,.040],[.00,.108,.103],[.05,.067,.067]],
        [0,0,0],spec.color,"fur",{around:27});
      for(const toe of [-1,1])swell(leg,[toe*.019,-y+.130,-.040],[.050,.075,.123],fox?spec.pale:"#534d58","glaze");
    }
  }
  tail.position.set(0,y+.039,.518);
  tail.rotation.x=fox?-.18:.13;
  for(let i=0;i<(fox?3:1);i++){
    const side=i-1;
    stalk(tail,fox?"Comet tail":"Short tail",[[0,0,0],[side*.10,.055,.171],[side*.177,.122,fox?.342:.213],
      [side*.245,.184,fox?.548:.277],[side*.264,.270,fox?.680:.303]],
      fox?[.059,.105,.097,.063,.004]:[.052,.072,.062,.040,.003],i===1?spec.pale:spec.detail);
  }
  if(moon)for(const side of [-1,1])for(let i=0;i<5;i++){
    const z=-.15+i*.138;
    swell(body,[side*(.260-i*.004),.68+i%2*.056,z],[.025,.043,.057],spec.pale,"fur");
  }
  groups.soleRig={pivots:groups.legs,y:-y+.095,z:-.043,width:.080,depth:.115};
  groups.waterContact=joint(body,0,y+.03,-.30);
}

function swimmer(body,spec,key,groups){
  const kelp=key==="kelp",head=groups.head,tail=groups.tail;
  model(body,key+"-streamlined-body",[[.24,.056,.066,0,.093],[.32,.151,.272,0,.07],[.45,.204,.394,0,.053],
    [.60,.224,.436,0,.064],[.77,.191,.371,0,.054],[.90,.139,.293,0,.073],[.95,.026,.045,0,.125]],
    [0,.059,0],"#ffffff","glaze",{around:49,tint:dyedCloth(spec,"fish")});
  head.position.set(0,.688,-.289);
  face(groups,spec,{width:.149,height:.064,depth:-.092,iris:kelp?"#5c7563":"#54558e",tilt:.88});
  model(head,key+"-soft-jaw",[[0,.03,.027],[.026,.106,.065],[.067,.128,.080],[.10,.085,.062],[.115,.009,.017]],
    [0,-.132,-.078],spec.pale,"glaze",{around:26});
  tail.position.set(0,.576,.422);
  for(const side of [-1,1]){
    const fin=joint(body,side*.18,.60,.058);groups.wings.push(fin);blade(fin,"fish",spec,side);
    const fan=joint(tail,0,0,.117);
    fan.rotation.set(side*.18,0,side*(kelp?1.22:1.48));
    blade(fan,"fish",spec,side,1).scale.set(1.48,.94,1.05);
    stalk(head,"Gill curve",[[side*.162,.002,.066],[side*.198,-.034,.096],[side*.181,-.090,.130]],
      [.009,.017,.003],spec.detail,"glaze");
  }
  for(let i=0;i<(kelp?4:3);i++){
    const ridge=joint(body,(i%2-.5)*.083,.880,.368-i*.145);
    ridge.rotation.z=(i%2?1:-1)*.49;
    model(ridge,key+"-ripple-fin",loft,[0,0,0],i===1?spec.pale:spec.detail,"glaze",{around:22}).scale.set(.65,.19+i*.026,.44);
  }
  groups.waterContact=joint(body,0,.69,-.36);
}

function flyer(body,spec,key,groups){
  const moth=spec.model==="moth",soot=key==="sootMoth",kite=key==="gustFinch",grain=key==="basket";
  const head=groups.head,tail=groups.tail,color=dyedCloth(spec,"feather");
  model(body,key+"-tapered-flight-body",[[.29,.030,.060,0,.144],[.38,.124,.214,0,.130],[.51,.214,.314,0,.093],[.68,.229,.356,0,.061],
    [.82,.187,.282,0,.039],[.97,.126,.176],[1.016,.035,.039]],[0,0,0],"#ffffff","fur",{tint:color,around:42});
  head.position.set(0,.895,-.226);
  model(head,key+"-beveled-cheeks",muzzle,[0,-.155,.006],spec.color,"fur",{around:34}).scale.set(1.14,1.03,1.10);
  face(groups,spec,{width:.116,height:.042,depth:-.142,iris:soot?"#9e6d8c":kite?"#9e622c":"#926642"});
  if(moth){
    swell(head,[0,-.070,-.128],[.120,.079,.091],spec.pale,"fur");
    for(let i=0;i<4;i++){
      const band=joint(body,0,.57,.282+i*.075);band.rotation.x=1.18;
      model(band,key+"-abdomen-band",[[0,.155,.143],[.024,.161,.149],[.051,.139,.132]],
        [0,0,0],i%2?spec.detail:spec.color,"fur",{around:25}).scale.setScalar(1-i*.14);
    }
  }else {
    const bill=model(head,key+"-bill",[[0,.013,.022,0,-.128],[.019,.080,.137,0,-.089],[.069,.071,.106,0,-.071],
      [.110,.023,.027,0,-.048]],[0,-.107,-.163],grain?"#d2a675":"#a26e51","glaze",{around:28});
    bill.rotation.x=.19;
  }
  for(const side of [-1,1]){
    const wing=joint(body,side*.177,.702,.019);groups.wings.push(wing);
    if(moth){
      blade(wing,"moth",spec,side,0);blade(wing,"moth",spec,side,1);
      const antenna=joint(head,side*.095,.168,.018);groups.ears.push(antenna);
      stalk(antenna,"Feathery feeler",[[0,0,0],[side*.045,.095,-.011],[side*.126,.159,.032],[side*.190,.187,.061]],
        [.016,.016,.013,.002],spec.pale);
      for(let i=0;i<3;i++){
        const along=.065+i*.040;
        stalk(antenna,"Feeler filaments",[[side*along,.105+i*.022,.004],[side*(along+.033),.084+i*.027,-.015]],
          [.009,.002],spec.detail);
      }
    }else {
      for(let i=0;i<5;i++){
        const f=blade(wing,"feather",spec,side,i);
        f.position.z=i*.045;f.rotation.y=side*(i-1)*.115;
      }
      const foot=joint(body,side*.101,.351,-.038);groups.legs.push(foot);
      for(let i=0;i<3;i++){
        const x=(i-1)*.036;
        stalk(foot,"Jointed talon",[[x*.53,0,.008],[x,-.102,-.033],[x*1.45,-.128,-.070],[x*1.58,-.18,-.088]],
          [.027,.025,.017,.003],grain?"#b48559":"#725850","glaze");
      }
    }
  }
  tail.position.set(0,.565,.322);
  for(let i=0;i<(moth?2:kite?5:3);i++){
    const side=i%2===0?-1:1;
    const feather=blade(tail,moth?"moth":"feather",spec,side,i);
    feather.rotation.y=-side*(kite?.86:1.16);
    feather.scale.setScalar(moth?.43:kite?.89:.59);
  }
  if(!moth)for(let i=0;i<(grain?6:3);i++){
    const feather=joint(head,((i%3)-1)*.062,.15+Math.floor(i/3)*.042,.059);
    feather.rotation.set(.7+i*.047,0,(i%3-1)*.24);
    model(feather,key+"-crest-feather",loft,[0,0,0],i%2?spec.detail:spec.pale,"fur",{around:19}).scale.set(grain?.52:.64,grain?.269:.195,.50);
  }
  groups.waterContact=joint(body,0,.742,-.235);
}

function snail(body,spec,key,groups){
  const petal=key==="petal",tail=groups.tail,head=groups.head;
  const tint=dyedCloth(spec,"hide");
  model(body,key+"-crawling-body",[[.015,.038,.08],[.043,.174,.454,0,.027],[.127,.249,.573,0,.038],[.239,.250,.516,0,.028],
    [.301,.192,.434,0,.028],[.385,.107,.208,0,.052],[.427,.028,.078]],
    [0,0,0],"#ffffff","glaze",{around:47,tint});
  head.position.set(0,.326,-.349);
  const expression=groups.expression={eyes:[],brows:[]};
  model(head,key+"-short-hood",muzzle,[0,-.123,.054],spec.color,"glaze",{around:36}).scale.set(1.19,.96,1.33);
  for(const side of [-1,1]){
    const stalkRoot=joint(head,side*.124,.105,-.049);
    groups.ears.push(stalkRoot);
    stalk(stalkRoot,"Curved eye stalk",[[0,0,0],[side*.049,.134,-.023],[side*.085,.235,-.063]],
      [.036,.039,.043],spec.pale,"glaze");
    swell(stalkRoot,[side*.085,.239,-.064],[.127,.123,.110],spec.color,"glaze");
    expression.eyes.push(eye(stalkRoot,side*.088,.245,-.111,.34,petal?"#94586c":"#6d516f",{turn:-side*.15,white:true}));
    const brow=joint(stalkRoot);
    stitch(brow,[[side*.052,.272,-.098],[side*.085,.292,-.106],[side*.123,.277,-.087]],.008,spec.detail,"glaze");
    expression.brows.push(brow);
    stalk(head,"Feelers",[[side*.104,-.015,-.113],[side*.185,-.010,-.157],[side*.217,.023,-.156]],
      [.025,.020,.002],spec.detail,"glaze");
  }
  stitch(head,[[-.064,-.033,-.140],[0,-.049,-.161],[.068,-.032,-.141]],.007,petal?"#8e4d67":"#594961","glaze");
  const shell=joint(body,0,.589,.146);shell.rotation.z=petal?-.19:.13;
  model(shell,key+"-nautilus-shell",[[-.373,.052,.055],[-.286,.234,.291,0,.052],[-.138,.313,.348,0,.044],[.042,.340,.363,0,.035],
    [.203,.274,.301,0,.018],[.316,.158,.195,0,.002],[.346,.033,.062]],[0,0,0],"#ffffff","glaze",{around:48,tint,
    deform:(a,h)=>1+.033*Math.sin(a*17+h*14)});
  for(const side of [-1,1]){
    const whorl=[],radii=[];
    for(let i=0;i<=32;i++){
      const t=i/32,turn=t*TAU*1.49,r=.027+t*.302;
      whorl.push([side*(.327-.139*t*t),Math.sin(turn)*r,Math.cos(turn)*r+.024]);
      radii.push(.008+Math.sin(t*PI)**.86*(petal?.024:.017));
    }
    stalk(shell,"Raised spiral lip",whorl,radii,spec.pale,"glaze");
  }
  if(petal)for(let i=0;i<7;i++){
    const a=i*TAU/7;
    const panel=joint(shell,Math.sin(a)*.231,.225+Math.cos(a)*.04,Math.cos(a)*.247);
    panel.rotation.set(.63, a, -.34);
    model(panel,key+"-applied-petal",loft,[0,0,0],i%2?spec.pale:spec.detail,"glaze",{around:21}).scale.set(.72,.141,.42);
  }
  tail.position.set(0,.109,.489);tail.rotation.x=.21;
  stalk(tail,"Soft tail seam",[[0,0,0],[0,-.011,.118],[0,-.046,.210]],[.087,.071,.004],spec.color,"glaze");
  groups.waterContact=joint(body,0,.40,-.31);
}

export function sculptTrailCreature(body,spec,key,groups){
  switch(spec.model){
    case "fish": swimmer(body,spec,key,groups);break;
    case "moth":case "bird": flyer(body,spec,key,groups);break;
    case "snail": snail(body,spec,key,groups);break;
    default: trailMammal(body,spec,key,groups);break;
  }
}
