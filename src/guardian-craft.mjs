import * as T from "three";
import { PI, TAU, joint, put, smooth } from "./visual.mjs";
import { eye, model, paint, stitch, swell } from "./character-craft.mjs";

const copperShade=new T.Color("#573f40"),copper=new T.Color("#af6946"),gold=new T.Color("#e0aa62");
function copperTint(out,a,y) {
  const flutes=.5+.5*Math.cos(a*8+y*6);
  out.copy(copperShade).lerp(copper,.38+.38*flutes).lerp(gold,smooth(.51,1.12,y)*.62);
}

export function forgeGuardian(body,groups) {
  const iron="#49363c",bronze="#ab7050",trim="#dfa961",heat="#f9854c";
  const hot=paint("ember",heat).clone();
  const furnace=groups.forge={plates:[],hammers:[],hot};
  const expression=groups.expression={eyes:[],brows:[]};
  model(body,"forge-forged-thorax",[[.15,.034,.16],[.237,.40,.475],[.363,.53,.679],[.555,.58,.682],
    [.711,.51,.589],[.803,.355,.423],[.835,.04,.089]],[0,0,.14],iron,"stone",{around:44});
  model(body,"forge-under-plate-casing",[[.46,.324,.43],[.54,.377,.569],[.704,.388,.548],[.84,.23,.332],[.902,.04,.062]],
    [0,0,.18],"#6a4942","brass",{around:38,deform:(a,y)=>1+.064*Math.cos(a*5+y*30)});
  const forgeCore=put(body,"orb",0,.720,.17,.30,.39,.89,hot,{cast:false});
  forgeCore.userData.material=true;
  for(let i=0;i<6;i++) {
    const z=-.25+i*.169;
    put(body,"box",0,.753+Math.sin(i*.58)*.10,z,.58,.062,.072,paint("brass",i%2?trim:"#784c3d"),{tilt:i%2?.04:-.04});
  }
  for(const side of [-1,1]) {
    const plate=joint(body,side*.206,.49,.31);plate.rotation.z=-side*.20;
    furnace.plates.push({joint:plate,side});
    model(plate,"forge-hammered-elytron",[[.008,.141,.288], [.045,.29,.516], [.158,.349,.598],[.361,.319,.553],
      [.540,.235,.410],[.672,.090,.207],[.704,.016,.039]],
      [0,0,0],"#ffdfbb","brass",{tint:copperTint,around:48,deform:(a,y)=>1+.042*Math.cos(a*7+y*18)});
    stitch(plate,[[side*.23,.095,-.35],[side*.30,.195,-.19],[side*.32,.321,.13],[side*.233,.433,.31]],.025,trim,"brass");
    for(let i=0;i<4;i++)swell(plate,[side*(.269-.019*i),.16+i*.09,-.249+i*.138],[.072,.071,.067],i%2?trim:iron,"brass");
    for(let i=0;i<4;i++) {
      const vent=joint(plate,side*(.302-.012*i),.221+i*.037,-.125+i*.153);
      vent.rotation.z=side*.46;vent.rotation.y=side*.13;
      put(vent,"box",0,0,0,.086,.078,.104,paint("brass","#67483f"),{pitch:.13});
      put(vent,"box",side*.044,.010,.004,.021,.046,.072,hot,{cast:false,pitch:.13});
    }
    for(let i=0;i<3;i++) {
      const leg=joint(body,side*.438,.383,-.10+i*.31);groups.legs.push(leg);
      stitch(leg,[[0,0,0],[side*.22,.060,.046],[side*.34,-.011,.086],[side*.48,-.282,.065]],.077,bronze,"stone");
      swell(leg,[side*.317,-.002,.066],[.194,.191,.183],iron,"brass");
      swell(leg,[side*.485,-.274,.052],[.172,.120,.222],iron,"stone");
    }
    const claw=joint(body,side*.398,.56,-.368);groups.arms.push(claw);
    stitch(claw,[[0,0,.084],[side*.202,-.012,-.013],[side*.303,-.093,-.219]],.092,iron,"stone");
    const hammer=joint(claw,side*.325,-.084,-.277);hammer.rotation.x=-1.24;
    const strikingFace=joint(hammer,0,.224,-.092);
    furnace.hammers.push({arm:claw,hammer,tip:strikingFace,side});
    model(hammer,"forge-hammer-pincer",[[-.195,.061,.071],[-.144,.180,.145],[-.019,.213,.187],[.147,.167,.144],
      [.274,.088,.112],[.307,.028,.042]],[0,0,0],bronze,"brass",{around:40,deform:(a,y)=>1+.10*Math.cos(4*a+y*9)});
    stitch(hammer,[[side*.139,-.11,-.101],[side*.183,.058,-.086],[side*.111,.222,-.079]],.018,trim,"brass");
    const cap=joint(hammer,0,.233,-.028);cap.rotation.x=-.10;
    model(cap,"forge-hammer-face",[[.005,.153,.140],[.030,.187,.161],[.082,.18,.159],[.097,.139,.126]],
      [0,0,0],"#7d5250","brass",{around:29,deform:(a,y)=>1+.107*Math.cos(a*4)});
    for(const dx of [-.068,.071])swell(hammer,[dx,.16,-.142],[.028,.029,.032],trim,"brass");
  }
  const head=groups.head;head.position.set(0,.654,-.54);
  groups.waterContact=joint(head,0,-.074,-.253);
  model(head,"forge-cinder-mask",[[-.247,.103,.095,0,-.029],[-.187,.27,.213],[-.039,.335,.271],
    [.139,.302,.210],[.229,.207,.152],[.248,.087,.059]],[0,0,0],bronze,"brass",{around:44});
  const brazier=joint(head,0,.048,-.240);
  swell(brazier,[0,0,0],[.184,.232,.085],iron,"stone");
  for(let i=-2;i<=2;i++)put(brazier,"box",i*.028,-.006,-.042,.010,.134,.012,hot,{cast:false,tilt:i*.083});
  for(const side of [-1,1]) {
    expression.eyes.push(eye(head,side*.202,.041,-.207,.42,"#bd7837",{turn:-side*.36}));
    const brow=stitch(head,[[side*.111,.137,-.230],[side*.197,.148,-.238],[side*.265,.122,-.199]],.032,trim,"brass");
    expression.brows.push(brow);
    const horn=joint(head,side*.225,.134,-.027);groups.ears.push(horn);
    stitch(horn,[[0,-.016,0],[side*.082,.156,-.035],[side*.107,.336,-.097],[side*.074,.421,-.191]],.043,trim,"brass");
    swell(horn,[side*.073,.421,-.198],[.103,.138,.098],"#ffb569","ember");
  }
}

const wingShapes={
  upper:[[0,-.22,.25,.01],[.20,-.57,.42,.038],[.43,-.73,.46,.125],[.67,-.81,.35,.221],[.87,-.76,.05,.263],[1,-.60,-.52,.296]],
  lower:[[0,-.10,.31,.01],[.22,-.12,.63,.024],[.48,-.10,.87,.051],[.71,-.01,.91,.069],[.91,.167,.69,.108],[1,.40,.47,.151]]
};
const wingShapesCache=new Map();
function mothWingMaterial(lumen){
  const material=new T.MeshPhysicalMaterial({side:T.DoubleSide,vertexColors:true,roughness:.76,sheen:.61,
    sheenColor:"#f8cfe9",sheenRoughness:.63,clearcoat:.12,clearcoatRoughness:.51});
  material.customProgramCacheKey=()=>"moth-wing-scales";
  material.onBeforeCompile=shader=>{
    shader.uniforms.mothLumen=lumen;
    shader.vertexShader="varying vec2 scales;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nscales=uv;");
    shader.fragmentShader="uniform float mothLumen;varying vec2 scales;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 grid=vec2(scales.x*145.+scales.y*22.,scales.y*83.-scales.x*16.);
      vec2 tile=fract(grid+vec2(mod(floor(grid.y),2.)*.5,0.));
      float plates=sin(tile.x*3.14159)*sin(tile.y*3.14159);
      float band=.5+.5*sin(scales.x*21.5-scales.y*13.7+1.47*sin(scales.y*9.2));
      float spine=sin((scales.y+.19*scales.x*scales.x)*31.76);
      float vein=1.-smoothstep(.027,.124,abs(spine));
      float pinstripe=pow(max(0.,sin((scales.x+scales.y*.2)*76.)),13.);
      float rim=smoothstep(.78,1.,scales.x)*(.51+pinstripe*.49);
      diffuseColor.rgb*=.91+plates*.19+band*.09;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.12,.85),vein*.31);
      float filigree=(rim*.57+vein*.53)*(1.-smoothstep(.70,1.,abs(scales.y-.5)*2.));
    `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(.77,.42,.20)*filigree*mothLumen*(.38+band*.38)+diffuseColor.rgb*vec3(.14,.09,.14);
    `);
  };
  return material;
}

function mothWing(root,side,section,material) {
  const id=side+section;
  if(!wingShapesCache.has(id)) {
    const coords=[],uv=[],colors=[],indices=[];
    const purple=new T.Color("#633d74"),rose=new T.Color("#aa637e"),rust=new T.Color("#d68c61"),
      butter=new T.Color("#e8b981"),umber=new T.Color("#2e233c"),iris=new T.Color("#826c9b"),col=new T.Color();
    const rows=wingShapes[section],lon=42,lat=25,upper=section==="upper";
    for(let i=0;i<=lon;i++) {
      const u=i/lon,n=Math.min(rows.length-2,Math.floor(u*(rows.length-1)));
      const [a,f,b,h]=rows[n],[d,ff,bb,hh]=rows[n+1],p=smooth(a,d,u);
      for(let j=0;j<=lat;j++) {
        const v=j/lat,crest=(1-Math.abs(v-.5)*2)*Math.sin(u*PI)*.144;
        const scallop=Math.sin(u*TAU*8.2)*.036*smooth(.68,1,v);
        const z=(f+(ff-f)*p)*(1-v)+(b+(bb-b)*p)*v+scallop;
        coords.push(u*(upper?1.76:1.28)*side,h+(hh-h)*p+crest+Math.sin(u*5.4+v*3.3)*u*.047,z);
        uv.push(u,v);
        const rim=smooth(.82,.98,u)+smooth(.86,1,v)*.51+(1-smooth(.009,.17,v))*.28;
        const band=Math.sin((u*1.26-v*.33+v*v*.25)*23.8)*.5+.5;
        const spot=Math.hypot((u-(upper?.69:.65))*2.10,(v-(upper?.47:.63))*1.25);
        const ring=smooth(.15,.192,spot)*(1-smooth(.212,.268,spot));
        const streak=1-smooth(.006,.032,Math.abs(Math.cos((v-(u*u)*.16)*32.6)));
        col.copy(purple).lerp(rose,.30+u*.33).lerp(rust,band*.31).lerp(butter,ring*.94);
        col.lerp(umber,(1-smooth(.109,.171,spot))*.89+Math.min(.70,rim*.41+streak*.19));
        col.lerp(iris,(1-smooth(.029,.094,spot))*.83);
        col.lerp(butter,smooth(.84,.91,u)*(1-smooth(.93,.975,u))*(.22+band*.36));
        const branching=.5+.5*Math.sin((v+.20*u*u+Math.sin(u*9)*.048)*45.8);
        const dust=.18+.82*(.5+.5*Math.sin(u*259.+v*167.)*Math.cos(u*277.-v*213.));
        col.lerp(butter,branching**10*(.22+u*.09)*(1-rim*.37)+dust*.067);
        colors.push(col.r,col.g,col.b);
        const k=i*(lat+1)+j;
        if(i<lon&&j<lat)indices.push(k,k+1,k+lat+1,k+lat+1,k+1,k+lat+2);
      }
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute("position",new T.Float32BufferAttribute(coords,3));
    geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geom.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geom.setIndex(indices);geom.computeVertexNormals();wingShapesCache.set(id,geom);
  }
  const mesh=new T.Mesh(wingShapesCache.get(id),material);
  mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  return mesh;
}

export function marketGuardian(body,groups) {
  groups.lanternWings=[];
  const lumen=groups.mothLumen={value:.16};
  const wingPaint=mothWingMaterial(lumen);
  const expression=groups.expression={eyes:[],brows:[]};
  model(body,"lantern-moth-abdomen",[[.20,.061,.113,0,.244],[.315,.218,.449,0,.238],[.476,.266,.556,0,.177],
    [.637,.241,.456,0,.104],[.753,.177,.294,0,.077],[.802,.061,.090,0,.012]],
    [0,0,0],"#8c4567","fur",{around:39,deform:(a,y)=>1+.10*Math.cos(y*29+a*3)});
  const tail=groups.tail;tail.position.set(0,.40,.50);
  const glass=model(tail,"lantern-moth-ember",[[-.132,.019,.09],[-.077,.106,.226],[.052,.132,.284],[.141,.117,.236],[.171,.015,.080]],
    [0,0,0],"#f6b169","ember",{around:34,deform:(a,y)=>1+.085*Math.cos(a*6+y*14)});
  glass.rotation.x=-.43;
  glass.material=glass.material.clone();glass.userData.material=true;groups.lanternGlow=glass.material;
  const head=groups.head;head.position.set(0,.752,-.341);
  model(head,"lantern-moth-head",[[-.178,.074,.108],[-.127,.204,.181],[-.008,.278,.244],[.121,.242,.201],[.204,.129,.117],[.224,.032,.037]],
    [0,0,0],"#c88799","fur",{around:40});
  for(const side of [-1,1]) {
    const wing=joint(body,side*.135,.650,-.018);groups.wings.push(wing);
    const lower=mothWing(wing,side,"lower",wingPaint);lower.position.y=-.05;
    const upper=mothWing(wing,side,"upper",wingPaint);if(side===-1)upper.userData.material=true;
    const tip=joint(wing,1.32*side,.23,-.23);groups.lanternWings.push(tip);
    const antenna=joint(head,side*.125,.143,-.075);groups.ears.push(antenna);
    stitch(antenna,[[0,0,0],[side*.089,.139,-.088],[side*.198,.308,-.139],[side*.269,.365,-.121]],.022,"#93656a","fur");
    const tuft=joint(antenna,side*.267,.356,-.123);tuft.rotation.z=-side*.95;
    model(tuft,"moth-feather-antenna",[[0,.025,.016],[.053,.072,.03],[.109,.062,.025],[.167,.008,.009]],
      [0,0,0],"#f2c88d","fur",{around:20});
    expression.eyes.push(eye(head,side*.152,.021,-.180,.41,"#764d71",{turn:-side*.51}));
    expression.brows.push(stitch(head,[[side*.099,.102,-.192],[side*.163,.125,-.181],[side*.204,.097,-.149]],.012,"#633b67","fur"));
    for(let i=0;i<4;i++) {
      const collar=joint(body,side*(.163+i*.035),.68-i*.033,-.20+i*.085);
      collar.rotation.set(-.24+i*.15,side*.25,-side*(.28+i*.19));
      model(collar,"silky-moth-ruff",[[0,.022,.048],[.031,.083,.054],[.093,.086,.042],[.178,.059,.033],[.238,.005,.010]],
        [0,0,0],i%2?"#dfb9a2":"#f0c9ae","fur",{around:20});
    }
    for(let i=0;i<3;i++){
      const leg=joint(body,side*.161,.427,-.232+i*.258);groups.legs.push(leg);
      stitch(leg,[[0,0,0],[side*.158,-.077,-.095],[side*.202,-.176,.005]],.030,"#a05e7c","fur");
    }
  }
  swell(head,[0,.079,-.239],[.092,.067,.063],"#e8b285","glaze");
}

const riverShade=new T.Color("#30475c"),riverIndigo=new T.Color("#576d8a"),
  riverMoss=new T.Color("#7caaa3"),riverMilk=new T.Color("#d6dfc6");

function riverHideTint(out,a,y,_x,z){
  const back=smooth(.69,1.24,y),bands=.5+.5*Math.cos(a*11+y*19+z*7);
  const underside=1-smooth(.66,1.00,y);
  out.copy(riverShade).lerp(riverIndigo,.49+back*.35+bands*.11)
    .lerp(riverMoss,back*.24+underside*.09)
    .lerp(riverMilk,underside*.52*(.61+.39*Math.abs(Math.cos(a))));
  let freckles=0;
  for(let i=0;i<7;i++){
    const row=i%3;
    const mark=Math.hypot((z-(-.31+i*.156-((row+1)%2)*.079))/.041,
      (y-(1.087+Math.sin(i*1.69)*.038-row*.040))/.035);
    freckles=Math.max(freckles,(1-smooth(.43,1.19,mark))*.91);
  }
  out.lerp(riverMilk,freckles);
}

function riverNeckTint(out,a,y){
  const front=smooth(.48,.97,Math.cos(a)),band=.5+.5*Math.sin(a*8+y*18);
  const bib=front*(.76+.14*band)*(1-smooth(1.35,1.73,y)*.48);
  out.copy(riverShade).lerp(riverMoss,.34+smooth(.93,1.37,y)*.31+band*.15).lerp(riverMilk,bib);
}

function antlerBranch(pivot,points,baseRadius){
  const curve=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const steps=20,sides=9,bones=curve.computeFrenetFrames(steps,false);
  const positions=[],indices=[],uv=[],colors=[],point=new T.Vector3();
  const root=new T.Color("#436f70"),middle=new T.Color("#95bdae"),tip=new T.Color("#e0e8c9"),tone=new T.Color();
  for(let row=0;row<=steps;row++){
    const t=row/steps,center=curve.getPointAt(t),radius=baseRadius*(.09+.91*(1-t)**.86);
    for(let i=0;i<=sides;i++){
      const a=i/sides*TAU,w=radius*(1+.082*Math.sin(a*3+t*12));
      point.copy(center).addScaledVector(bones.normals[row],Math.cos(a)*w).addScaledVector(bones.binormals[row],Math.sin(a)*w);
      positions.push(point.x,point.y,point.z);uv.push(i/sides,t);
      tone.copy(root).lerp(middle,smooth(.06,.54,t)*(.69+.24*Math.cos(a))).lerp(tip,smooth(.49,.98,t)*.88);
      colors.push(tone.r,tone.g,tone.b);
      const k=row*(sides+1)+i;
      if(row<steps&&i<sides)indices.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const branch=new T.Mesh(geometry,paint("glaze","#ffffff",true));
  branch.castShadow=true;branch.userData.geometry=true;pivot.add(branch);
}

export function hornGuardian(body,spec,groups,ridge=false) {
  const {color,pale,detail}=spec;
  const rootTone=ridge?"#5f4b48":"#4f6578",crest=ridge?"#c68d64":"#82a9ab",horn=ridge?"#c99e76":"#b3d7c9";
  if(!ridge){
    groups.riverLegs=[];
    groups.riverAntlers={branches:[],material:new T.MeshPhysicalMaterial({color:"#b0dfcc",emissive:"#44d2c6",
      emissiveIntensity:.22,roughness:.28,clearcoat:.71,clearcoatRoughness:.32})};
  }
  model(body,ridge?"horn-guardian-body":"spring-deer-dappled-body",[[.56,.103,.29,0,.143],[.65,.30,.582,0,.169],[.83,.398,.769,0,.189],
    [1.045,.408,.750,0,.189],[1.215,.335,.654,0,.175],[1.307,.25,.50,0,.115],[1.337,.052,.168,0,.052]],
    [0,0,0],ridge?color:"#ffffff","fur",{around:ridge?49:64,tint:ridge?undefined:riverHideTint,deform:(a,y)=>1+.047*Math.sin(a*5+y*4)});
  model(body,ridge?"horn-guardian-neck":"spring-deer-bib",[[.83,.18,.217,0,-.044],[.971,.277,.372,0,-.050],[1.182,.286,.328,0,-.171],
    [1.399,.227,.255,0,-.223],[1.587,.184,.193,0,-.278],[1.693,.139,.144,0,-.302],[1.725,.10,.11,0,-.309]],
    [0,0,-.426],ridge?crest:"#ffffff","fur",{around:48,tint:ridge?undefined:riverNeckTint,deform:(a,y)=>1+.074*Math.sin(a*7+y*11)});
  for(const side of [-1,1]) {
    for(const [i,z] of [-.419,.601].entries()) {
      const leg=joint(body,side*.249,.830,z);groups.legs.push(leg);
      if(!ridge) {
        model(leg,"river-deer-upper-leg",[[-.431,.087,.094,0,.058],[-.392,.116,.113,0,.049],[-.268,.137,.132,0,.040],
          [-.078,.162,.153,0,.028],[.104,.137,.133,0,.028]],[0,0,0],i===0?crest:color,"fur",{around:32});
        const knee=joint(leg,0,-.408,.056);
        model(knee,"river-deer-cannon",[[-.355,.075,.089,0,-.099],[-.297,.071,.079,0,-.063],[-.218,.064,.069,0,-.014],
          [-.112,.072,.077,0,.022],[.038,.093,.087,0,.008]],[0,0,0],i===0?"#a4b7bc":"#6f8a9e","fur",{around:27});
        model(knee,"river-deer-hoof",[[-.431,.055,.071,0,-.093],[-.415,.104,.152,0,-.122],
          [-.358,.109,.121,0,-.115],[-.302,.077,.076,0,-.054]],[0,0,0],rootTone,"stone",{around:27});
        stitch(knee,[[0,-.405,-.252],[0,-.365,-.240],[0,-.335,-.197]],.009,crest,"stone");
        groups.riverLegs.push({leg,knee,toe:joint(knee,0,-.419,-.122),front:i===0,side});
        continue;
      }
      model(leg,"horn-guardian-leg",[[-.748,.062,.089,0,-.049],[-.672,.076,.065,0,-.009],[-.570,.067,.070,0,.052],
        [-.417,.10,.098,0,.036],[-.253,.142,.133,0,.053],[-.092,.153,.157,0,.056],[.104,.133,.139,0,.039]],
        [0,0,0],i===0?crest:color,"fur",{around:32});
      model(leg,"horn-split-hoof",[[-.839,.055,.071,0,-.037],[-.823,.104,.152,0,-.066],[-.766,.109,.121,0,-.058],[-.710,.077,.076]],
        [0,0,0],rootTone,"stone",{around:27});
      stitch(leg,[[0,-.81,-.197],[0,-.77,-.178],[0,-.739,-.139]],.009,crest,"stone");
    }
    for(let i=0;i<4;i++) {
      const lock=joint(body,side*(.204-i*.024),1.435-i*.132,-.685+i*.036);
      lock.rotation.set(.29+i*.12,side*.19,side*(.29+i*.19));
      model(lock,"horn-guardian-neck-lock",[[-.38,.005,.008,.044],[-.293,.043,.043,.022],[-.182,.087,.053],[-.047,.105,.062],[.069,.062,.041]],
        [0,0,0],i%2?pale:crest,"fur",{around:23});
    }
    if(ridge)for(let i=0;i<6;i++) {
      const z=-.085+i*.126;
      swell(body,[side*(.390-(i%3)*.007),1.034+Math.sin(i*.72)*.078,z],[.023,.077+(i%3)*.017,.090],pale,"fur");
    }
  }
  const head=groups.head;head.position.set(0,1.673,-.750);
  if(!ridge)groups.waterContact=joint(head,0,-.144,-.284);
  const expression=groups.expression={eyes:[],brows:[]};
  model(head,"horn-guardian-tapered-face",[[-.271,.100,.198,0,-.09],[-.215,.185,.279,0,-.106],[-.107,.229,.283,0,-.114],
    [.032,.235,.242,0,-.018],[.168,.211,.180,0,.049],[.227,.134,.11,0,.052],[.244,.037,.032,0,.046]],
    [0,0,0],color,"fur",{around:42});
  swell(head,[0,-.167,-.365],[.230,.153,.109],pale,"fur");
  swell(head,[0,-.111,-.408],[.147,.082,.069],rootTone,"eye");
  for(const side of [-1,1]) {
    expression.eyes.push(eye(head,side*.186,.006,-.153,.341,ridge?"#ac7135":"#588b7c",{turn:-side*.69}));
    expression.brows.push(stitch(head,[[side*.133,.054,-.193],[side*.186,.069,-.173],[side*.217,.069,-.139]],.012,rootTone,"fur"));
    const ear=joint(head,side*.211,.114,.086);ear.rotation.z=-side*.82;groups.ears.push(ear);
    model(ear,"horn-guardian-ear",[[0,.047,.045],[.082,.107,.068],[.192,.102,.059],[.304,.048,.034],[.346,.007,.009]],
      [0,0,0],crest,"fur",{around:25});
    swell(ear,[0,.155,-.046],[.094,.253,.042],pale,"fur");
    const twig=joint(head,side*.108,.170,.085);
    const branches=[
      [[[0,0,0],[side*.089,.214,.019],[side*.253,.409,.107],[side*.389,.621,.140],[side*.438,.740,.074]],.077],
      [[[side*.147,.290,.071],[side*.169,.501,.083],[side*.161,.610,.035]],.055],
      [[[side*.275,.438,.107],[side*.366,.482,.007],[side*.453,.575,-.075]],.056],
      [[[side*.352,.563,.128],[side*.484,.617,.161],[side*.566,.682,.148]],.049]
    ];
    if(!ridge)groups.riverAntlers.branches.push({twig,side});
    for(const [points,radius] of branches) {
      if(ridge)stitch(twig,points,radius*.77,horn,"stone");
      else antlerBranch(twig,points,radius);
    }
    for(const [x,y,z,size] of [[.453,.575,-.075,.10],[.161,.61,.035,.074],[.438,.734,.075,.09],[.566,.680,.148,.106]]){
      const gem=put(twig,"jewel",side*x,y,z,size,size*1.55,size,ridge?paint("glaze",detail):groups.riverAntlers.material);
      gem.rotation.z=-side*.21;
      if(!ridge&&side===-1&&x===.453)gem.userData.material=true;
    }
  }
  const tail=groups.tail;tail.position.set(0,1.05,.86);
  const plume=model(tail,"horn-fan-tail",[[-.265,.006,.010],[-.171,.098,.090],[-.080,.153,.099],[.039,.119,.085],[.100,.06,.063]],
    [0,0,.101],pale,"fur",{around:27,deform:(a,y)=>1+.091*Math.sin(a*6+y*14)});
  plume.rotation.x=-.73;
}

const petalRose=new T.Color("#a65976"),petalDusk=new T.Color("#69425f"),
  petalBlush=new T.Color("#cd8c9e"),petalCream=new T.Color("#f3be94"),petalPollen=new T.Color("#ecd194");

function gardenCoatTint(out,a,y){
  const front=.5+.5*Math.cos(a+.19);
  const tiers=.51+.25*Math.sin(y*25+Math.sin(a*12)*1.82)+.12*Math.sin(y*45-a*31);
  out.copy(petalDusk).lerp(petalRose,.50+front*.25+tiers*.19)
    .lerp(petalBlush,smooth(.52,1.17,y)*(.23+tiers*.38)*front);
}

function fanFeatherTint(out,a,y){
  const t=smooth(.08,1.31,y),face=.5+.5*Math.cos(a+.20);
  const striation=.5+.5*Math.cos(y*115+Math.sin(a*8)*1.67);
  const eyeSpot=Math.hypot((y-.897)/.134,(1-face)/.29);
  const rim=1-smooth(.72,1.15,eyeSpot),heart=1-smooth(.35,.68,eyeSpot);
  out.copy(petalDusk).lerp(petalRose,t*.82+.08).lerp(petalBlush,face*(.27+striation*.13)+t*.2)
    .lerp(petalCream,rim*.95).lerp(petalDusk,heart*.89).lerp(petalPollen,smooth(1.12,1.25,y)*.49);
}

export function gardenGuardian(body,spec,groups) {
  const {color,pale,detail}=spec;
  const expression=groups.expression={eyes:[],brows:[]};
  const feathers=groups.gardenFeathers={tail:[],plume:[]};
  groups.gardenWings=[];
  model(body,"garden-plumage-body",[[.22,.038,.125,0,.178],[.315,.267,.344,0,.098],[.533,.368,.548,0,.094],
    [.778,.366,.549,0,.10],[.991,.280,.407,0,-.098],[1.141,.18,.224,0,-.191],[1.239,.096,.119,0,-.237]],
    [0,0,0],"#ffffff","fur",{around:48,tint:gardenCoatTint,deform:(a,y)=>1+.060*Math.cos(a*5+y*9)});
  model(body,"garden-curved-bib",[[.363,.067,.082,0,.056],[.490,.196,.117],[.664,.259,.156,0,-.016],
    [.842,.224,.167,0,-.076],[.994,.172,.124,0,-.107],[1.117,.121,.076,0,-.130]],
    [0,0,-.29],pale,"fur",{around:34,deform:(a,y)=>1+.063*Math.cos(a*7+y*17)});
  for(const side of [-1,1]) {
    const wing=joint(body,side*.267,.792,.063);groups.wings.push(wing);
    groups.gardenWings.push(joint(wing,side*.66,-.31,.22));
    const pad=model(wing,"garden-wing-pad",[[-.44,.034,.049],[-.34,.114,.120],[-.176,.177,.159],[-.005,.198,.176],[.086,.131,.144]],
      [side*.064,-.038,.089],"#a6658c","fur",{around:31});
    pad.rotation.set(-.36,0,side*.72);
    for(let i=0;i<5;i++) {
      const quill=joint(wing,side*(.082+i*.071),-.004-i*.024,.03+i*.049);
      quill.rotation.set(-.72-i*.145,side*.06,side*(.64+i*.13));
      quill.scale.y=.76+i*.065;
      model(quill,"garden-long-quill",[[-.637,.005,.009],[-.554,.058,.035],[-.406,.110,.071,-.022],
        [-.251,.119,.076],[-.046,.078,.057],[.044,.035,.036]],
        [0,0,0],i%3===0?"#e4b18d":i%3===1?"#bc728d":"#95779c","fur",{around:25,deform:(a,y)=>1+.057*Math.sin(a*7+y*11)});
      stitch(quill,[[0,-.57,-.029],[.009,-.40,-.084],[.012,-.24,-.075],[0,-.078,-.060]],
        .008,i%3===0?"#f4caa3":"#e7a6ab","fur");
      if(i<4)for(const [y,w] of [[-.355,.061],[-.261,.073],[-.164,.058]]){
        stitch(quill,[[-w,y+.055,-.049],[.012,y,-.086],[w,y+.056,-.049]],.0049,
          i%3===0?"#d4976d":"#c58091","fur");
      }
    }
    for(let i=0;i<3;i++) {
      const barb=joint(body,side*(.116+i*.054),1.064-i*.055,-.299+i*.032);
      barb.rotation.z=side*(.86+i*.15);
      model(barb,"garden-bib-feather",[[-.156,.012,.008],[-.105,.045,.013],[-.039,.057,.020],[.047,.027,.016]],
        [0,0,0],i===1?"#f4e3af":pale,"fur",{around:15});
    }
    const foot=joint(body,side*.189,.375,.046);groups.legs.push(foot);
    stitch(foot,[[0,0,0],[side*.021,-.095,.050],[side*.019,-.239,-.043]],.042,"#b48867","stone");
    for(let i=0;i<3;i++)stitch(foot,[[.012,-.236,-.029],[(i-1)*.053,-.29,-.117],[(i-1)*.085,-.306,-.182]],.022,detail,"stone");
  }
  const head=groups.head;head.position.set(0,1.154,-.273);
  model(head,"garden-round-head",[[-.184,.10,.112],[-.112,.224,.187],[.022,.257,.224],[.167,.187,.178],[.234,.093,.089],[.254,.024,.044]],
    [0,0,0],color,"fur",{around:37});
  for(const side of [-1,1]) {
    expression.eyes.push(eye(head,side*.143,.034,-.171,.391,"#903955",{white:true,turn:-side*.40}));
    expression.brows.push(stitch(head,[[side*.094,.100,-.203],[side*.143,.111,-.197],[side*.195,.098,-.151]],.014,"#974e76","fur"));
    for(let i=0;i<4;i++){
      const patch=joint(head,side*(.174+i*.011),-.059-i*.017,-.145+i*.03);
      patch.rotation.set(.38,side*-.38,side*(.80+i*.11));
      model(patch,"garden-cheek-plumage",[[-.079,.009,.008],[-.062,.031,.015],[-.010,.041,.020],
        [.045,.028,.018],[.060,.006,.005]],[0,0,0],i<2?"#f1bbac":"#d28c9f","fur",{around:18});
    }
  }
  const beak=joint(head,0,-.063,-.192);beak.rotation.x=-1.67;
  model(beak,"garden-petal-beak",[[0,.126,.075],[.100,.103,.058],[.178,.060,.030],[.220,.007,.006]],
    [0,0,0],detail,"glaze",{around:29});
  for(let i=0;i<5;i++) {
    const plume=joint(head,(i-2)*.047,.173,.052+Math.abs(i-2)*.019);plume.rotation.set(.73,0,-(i-2)*.42);
    feathers.plume.push({pivot:plume,fan:plume.rotation.z});
    model(plume,"garden-flower-plume",[[0,.031,.023],[.089,.051,.027],[.178,.093,.030],[.252,.074,.033],[.302,.007,.007]],
      [0,0,0],i%2?pale:detail,"fur",{around:22});
  }
  const tail=groups.tail;tail.position.set(0,.704,.484);
  for(let i=0;i<6;i++) {
    const feather=joint(tail,(i-2.5)*.054,0,.11);feather.rotation.set(1.02,0,-(i-2.5)*.39);
    feathers.tail.push({pivot:feather,fan:feather.rotation.z});
    feather.scale.y=.80+.31*Math.sin(i/5*PI);
    model(feather,"garden-splayed-tail",[[0,.041,.028],[.230,.082,.044],[.482,.114,.039,0,.033],[.717,.160,.043,0,.049],
      [.968,.139,.049,0,.104],[1.159,.072,.029,0,.167],[1.275,.006,.005,0,.195]],
      [0,0,0],"#ffffff","fur",{around:42,tint:fanFeatherTint,deform:(a,y)=>1+.051*Math.sin(a*11+y*49)*smooth(.13,.85,y)});
    stitch(feather,[[0,.207,-.040],[.010,.478,-.016],[.018,.718,-.012],[.015,.996,.043],[0,1.194,.128]],
      .010,i%2?"#f5c9a2":"#e7add2","fur");
  }
}
