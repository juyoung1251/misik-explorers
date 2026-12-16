import * as T from "three";
import { PI,TAU,joint,put,smooth } from "./visual.mjs";
import { eye,model,paint,stitch,swell } from "./character-craft.mjs";

const charcoal=new T.Color("#302d45"),indigo=new T.Color("#544165"),violet=new T.Color("#99749d");
const brass="#c99755",bronze="#896344",gold="#e3bb79",cream="#f1dbc3",fur="#a89ab7";

function cloakColor(out,a,y) {
  const ribs=.5+.5*Math.sin(a*9+y*4);
  out.copy(charcoal).lerp(indigo,.36+smooth(.45,1.13,y)*.21+ribs*.29)
    .lerp(violet,smooth(.42,.14,y)*.12);
}

function skirt(pivot,side,metal){
  const width=.72,positions=[],uv=[],indices=[];
  const widthCuts=16,lengthCuts=21;
  function clothPoint(x,t){
    const shell=Math.sin(t*PI*.92);
    const bottom=-.68*t+.063*Math.cos(x*PI);
    const pleats=.049*Math.sin(x*12+t*3.1)*shell;
    return [side*(.115+shell*.22+pleats),bottom+.074*Math.abs(x)*t,(x*width+.03)*(.68+.54*t)+t*.086];
  }
  for(let j=0;j<=lengthCuts;j++)for(let i=0;i<=widthCuts;i++) {
    const t=j/lengthCuts,x=i/widthCuts*2-1;
    positions.push(...clothPoint(x,t));uv.push(i/widthCuts,t);
    if(j<lengthCuts&&i<widthCuts){
      const k=j*(widthCuts+1)+i;
      indices.push(k,k+widthCuts+1,k+1,k+1,k+widthCuts+1,k+widthCuts+2);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const source=paint("velvet",side<0?"#6e4d7c":"#614d72"),material=source.clone();
  material.onBeforeCompile=source.onBeforeCompile;
  material.customProgramCacheKey=source.customProgramCacheKey;
  material.side=T.DoubleSide;
  const sheet=new T.Mesh(geometry,material);
  sheet.castShadow=sheet.receiveShadow=true;sheet.userData={geometry:true,material:true};
  pivot.add(sheet);
  for(const [t,color,radius] of [[.86,brass,.014],[.91,"#e1b983",.022],[.98,"#866c82",.017]]){
    const border=Array.from({length:19},(_,i)=>clothPoint(i/9-1,t).map((v,k)=>k===0?v+side*.012:v));
    stitch(pivot,border,radius,color,"brass");
  }
  for(const offset of [-.57,0,.57]){
    const curl=Array.from({length:18},(_,i)=>{
      const t=i/17,angle=t*TAU*1.08,r=.032+.205*t;
      return clothPoint(offset+r*Math.cos(angle),.61+.16*Math.sin(angle)*t).map((n,k)=>k===0?n+side*.012:n);
    });
    stitch(pivot,curl,.008,offset===0?gold:"#a98c73","brass");
  }
  put(pivot,"jewel",side*.14,-.12,0,.103,.127,.082,metal,{turn:side*.21});
}

export function moonRegent(body,groups) {
  const core=new T.MeshPhysicalMaterial({color:"#fff5fb",emissive:"#c5a7ff",emissiveIntensity:.56,roughness:.24,
    metalness:.12,clearcoat:.86});
  const rig=groups.moonRegent={prongs:[],mantle:[],limbs:[],warmth:core,seal:0};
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
  rig.shard=joint(body,0,1.19,.618);
  for(const side of [-1,1]){
    const fastener=joint(body,side*.39,1.10,-.38);
    swell(fastener,[0,0,0],[.183,.218,.117],bronze,"brass");
    put(fastener,"jewel",0,.012,-.066,.091,.125,.069,core,{cast:false});
    stitch(body,[[side*.343,1.126,-.416],[side*.271,1.077,-.600],[side*.154,1.004,-.703]],.024,brass,"brass");
    const mantle=joint(body,side*.36,1.033,.213);
    mantle.rotation.set(-.08,-side*.14,-side*.39);
    skirt(mantle,side,core);
    rig.mantle.push({mantle,side});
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
}
