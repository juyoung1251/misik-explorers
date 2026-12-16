import * as T from "three";
import { TAU, clamp, joint, smooth } from "./visual.mjs";
import { eye, model, stitch, swell } from "./character-craft.mjs";

const slate=new T.Color("#263e50"),teal=new T.Color("#52898c"),mist=new T.Color("#abd0bf"),ivory=new T.Color("#e0e5c9");
const blue="#5e8791",dark="#263c46",cream="#c8e3d0",sea="#72a6a4";

function hide(tone,a,y,x,z){
  const back=smooth(.88,1.23,y),flank=Math.sin(a)**2;
  const mottled=.5+.5*Math.cos(a*8.3+y*18.7+z*6.1);
  tone.copy(slate).lerp(teal,.30+back*.55+mottled*.11).lerp(mist,(1-smooth(.65,.99,y))*.51);
  for(let i=0;i<10;i++){
    const s=i/9,drift=Math.sin(i*2.399)*.038,slot=z-(s*1.19-.37);
    const spot=Math.hypot(slot/(.026+(i%3)*.008),(y-1.07-drift+(i%3)*.07)/.039);
    tone.lerp(ivory,(1-smooth(.26,1.22,spot))*flank*(.63+.26*back));
  }
  return tone;
}

function bib(tone,a,y){
  const front=smooth(.31,.90,Math.cos(a));
  const strands=.72+.16*Math.sin(a*16.2+y*8.2);
  tone.copy(slate).lerp(teal,.47+smooth(.93,1.40,y)*.36).lerp(ivory,front*strands);
}

function antlerSkin(glow,clock){
  const material=new T.MeshPhysicalMaterial({roughness:.42,clearcoat:.28,clearcoatRoughness:.58,vertexColors:true});
  material.customProgramCacheKey=()=>"spring-antler-veins";
  material.onBeforeCompile=shader=>{
    shader.uniforms.flow=glow;shader.uniforms.antlerClock=clock;
    shader.vertexShader="varying vec2 horn;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nhorn=uv;");
    shader.fragmentShader="uniform float flow,antlerClock;varying vec2 horn;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float a=horn.x*6.283185;
        float enamel=sin(a*8.+horn.y*13.1+sin(horn.y*11.)*.9)*.068;
        float striae=pow(max(0.,sin(a*4.+sin(horn.y*9.2)*.21)),15.);
        float fork=pow(max(0.,sin(a*7.-horn.y*7.4+sin(horn.y*8.2)*.61)),19.);
        float veins=max(striae,fork*smoothstep(.29,.87,horn.y)*.77);
        float fleck=1.-smoothstep(.035,.16,abs(sin(horn.y*57.+sin(a*3.)*.41)));
        float advancing=exp(-pow((horn.y-clamp(antlerClock*2.7,0.,1.18))*5.2,2.));
        diffuseColor.rgb*=.92+enamel+veins*.13+fleck*.06;
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.12,.66,.59)*veins*flow*(.16+advancing*1.09);
      `);
  };
  return material;
}

function antler(root,path,radius,attachment,material){
  const curve=new T.CatmullRomCurve3(path.map(point=>new T.Vector3(...point)));
  const steps=25,rings=13,frames=curve.computeFrenetFrames(steps);
  const xyz=[],uv=[],colors=[],indices=[],point=new T.Vector3(),color=new T.Color();
  for(let i=0;i<=steps;i++){
    const t=i/steps,center=curve.getPointAt(t);
    const width=radius*(.028+.972*(1-t)**.81);
    for(let j=0;j<=rings;j++){
      const angle=j/rings*TAU,facet=1+.081*Math.sin(angle*5+t*13);
      point.copy(center).addScaledVector(frames.normals[i],Math.cos(angle)*width*facet)
        .addScaledVector(frames.binormals[i],Math.sin(angle)*width*facet);
      xyz.push(point.x,point.y,point.z);uv.push(j/rings,attachment+(1-attachment)*t);
      color.copy(teal).lerp(mist,smooth(.03,.74,t)*.92).lerp(ivory,smooth(.62,1,t)*.93);
      colors.push(color.r,color.g,color.b);
      if(i<steps&&j<rings){const v=i*(rings+1)+j;indices.push(v,v+1,v+rings+1,v+1,v+rings+2,v+rings+1);}
    }
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  shape.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  shape.setIndex(indices);shape.computeVertexNormals();
  const mesh=new T.Mesh(shape,material);
  mesh.userData.geometry=true;mesh.castShadow=true;root.add(mesh);
  return mesh;
}

export function springGuardian(body,groups){
  const legs=groups.riverLegs=[],express=groups.expression={eyes:[],brows:[]};
  const glow={value:.15},clock={value:-.4},horn=antlerSkin(glow,clock),branches=[];
  groups.riverAntlers={glow,clock,branches};
  model(body,"stag-ribcage",[[.52,.113,.238,0,.13],[.603,.263,.606,0,.161],[.75,.376,.772,0,.152],
    [.943,.391,.808,0,.198],[1.118,.356,.736,0,.198],[1.27,.275,.594,0,.145],[1.341,.142,.388,0,.128],[1.362,.034,.107,0,.108]],
    [0,0,0],"#fff","fur",{tint:hide,around:64,deform:(a,y)=>1+.047*Math.sin(a*5+y*5)+.031*Math.cos(a*7-y*3)});
  model(body,"stag-neck",[[.733,.149,.151,0,-.295],[.87,.284,.329,0,-.337],[1.02,.273,.351,0,-.401],
    [1.237,.243,.280,0,-.504],[1.43,.203,.213,0,-.586],[1.605,.157,.158,0,-.668],[1.75,.142,.119,0,-.743]],
    [0,0,0],"#fff","fur",{tint:bib,around:54,deform:(a,y)=>1+.046*Math.sin(a*7+y*11)});
  const head=groups.head;head.position.set(0,1.664,-.767);
  model(head,"stag-face",[[-.245,.063,.112,0,-.128],[-.200,.129,.232,0,-.154],[-.118,.195,.255,0,-.139],
    [.032,.247,.245,0,-.041],[.155,.211,.190,0,.049],[.236,.148,.132,0,.068],[.27,.042,.038,0,.064]],
    [0,0,0],"#fff","fur",{tint:(tone,a,y)=>tone.copy(teal).lerp(slate,smooth(.033,.23,y)*.57).lerp(mist,(1-smooth(-.20,.046,y))*smooth(.53,.96,Math.cos(a))*.82),around:52});
  swell(head,[0,-.178,-.327],[.213,.120,.135],cream,"fur");
  swell(head,[0,-.128,-.410],[.162,.074,.077],dark,"eye");
  groups.waterContact=joint(head,0,-.159,-.285);

  for(const side of [-1,1]){
    express.eyes.push(eye(head,side*.198,.027,-.141,.375,"#745333",{turn:-side*.82}));
    express.brows.push(stitch(head,[[side*.136,.092,-.179],[side*.195,.108,-.157],[side*.237,.080,-.118]],.014,dark,"fur"));
    swell(head,[side*.043,-.124,-.444],[.044,.028,.019],"#13292e","clay");
    stitch(head,[[side*.033,-.211,-.382],[side*.092,-.205,-.356],[side*.122,-.191,-.324]],.007,dark,"fur");
    const ear=joint(head,side*.225,.125,.095);groups.ears.push(ear);
    ear.rotation.z=-side*.98;
    model(ear,"stag-ear",[[0,.047,.038],[.066,.094,.064],[.174,.141,.067],[.293,.097,.039],[.424,.007,.007,.05]],
      [0,0,0],blue,"fur",{around:31,deform:(a,y)=>1+.066*Math.cos(a*3-y*5)});
    model(ear,"stag-ear-felt",[[.06,.033,.015],[.155,.085,.025],[.245,.086,.021],[.353,.013,.009,.036]],
      [0,0,-.049],"#adbac2","fur",{around:21});
    for(let i=0;i<6;i++){
      const mane=joint(body,side*(.135+.023*(i%3)),1.510-i*.091,-.752+i*.043);
      mane.rotation.set(-.33+i*.072,side*(.13+i*.042),side*(.36+i*.14));
      model(mane,"stag-gill-lock",[[-.299,.005,.009,.042],[-.232,.037,.038,.030],[-.148,.074,.048],[-.047,.089,.052],[.065,.041,.028]],
        [0,0,0],i%3?cream:sea,"fur",{around:29,deform:(a,y)=>1+.093*Math.cos(a*4+y*19)});
    }

    const twig=joint(head,side*.104,.203,.036);
    branches.push({twig,side});
    const forks=[
      [[[0,0,0],[.094,.237,.110],[.243,.420,.163],[.369,.662,.236],[.476,.879,.156],[.511,.972,.043]],.087,0],
      [[[.124,.264,.128],[.175,.390,-.014],[.144,.531,-.111],[.102,.604,-.125]],.053,.29],
      [[[.264,.465,.174],[.372,.572,.035],[.453,.696,-.056],[.455,.759,-.16]],.050,.47],
      [[[.349,.612,.224],[.481,.662,.311],[.622,.763,.272],[.681,.853,.190]],.045,.61],
      [[[.477,.886,.142],[.569,.917,.100],[.613,.995,.009]],.032,.88]
    ];
    for(const [i,[path,size,offset]] of forks.entries()){
      const span=side===1?.91:1.055;
      const bough=antler(twig,path.map(([x,y,z])=>[side*x*span,y*(i===2&&side===1?.85:span),z]),size,offset,horn);
      if(side===-1&&i===0)bough.userData.material=true;
    }

    for(const front of [true,false]){
      const hip=joint(body,side*(front?.248:.276),front?.873:.900,front?-.458:.623);
      // Only the articulated rig sets these pivots.
      const knee=joint(hip,0,front?-.434:-.410,front?-.020:.206);
      const hoof=joint(knee,0,front?-.374:-.391,front?-.036:-.163);
      const toe=joint(hoof,0,-.074,-.053);
      model(hip,front?"stag-shoulder-leg":"stag-hindquarter",
        front?[[-.456,.069,.080,0,-.02],[-.391,.098,.102,0,-.028],[-.23,.117,.108,0,-.008],[-.06,.145,.133],[.104,.147,.135]]:
          [[-.428,.063,.084,0,.202],[-.368,.091,.108,0,.180],[-.25,.128,.164,0,.154],[-.09,.173,.184,0,.077],[.086,.181,.181,0,.047]],
        [0,0,0],blue,"fur",{around:38,deform:(a,y)=>1+.041*Math.cos(a*5-y*4)});
      model(knee,front?"stag-front-cannon":"stag-hock",
        front?[[-.386,.052,.059,0,-.04],[-.337,.056,.062,0,-.035],[-.205,.052,.058,0,-.025],[-.080,.063,.075,0,-.017],[.042,.076,.085]]:
          [[-.401,.049,.054,0,-.159],[-.339,.061,.061,0,-.133],[-.210,.053,.073,0,-.067],[-.090,.067,.078,0,-.033],[.039,.082,.091]],
        [0,0,0],"#a2c6ba","fur",{around:30});
      for(const split of [-1,1]){
        model(hoof,"stag-cloven-tip",[[-.073,.041,.079,0,-.06],[-.063,.054,.103,0,-.057],
          [-.024,.050,.089,0,-.047],[.043,.032,.059,0,-.009],[.056,.014,.025,0,.002]],
          [split*.035,0,0],dark,"glaze",{around:21});
      }
      legs.push({hip,knee,hoof,toe,side,front,spot:new T.Vector3(),planted:false});
    }
  }
  const tail=groups.tail;tail.position.set(0,1.121,.852);
  model(tail,"stag-tail-fan",[[-.212,.008,.017],[-.161,.070,.086],[-.072,.116,.104],[.008,.093,.082],[.081,.058,.054]],
    [0,0,.109],cream,"fur",{around:30,deform:(a,y)=>1+.11*Math.sin(y*15+a*7)}).rotation.x=-.68;
}

export const springScratch=()=>({
  target:new T.Vector3(),axis:new T.Vector3(),bend:new T.Vector3(),a:new T.Vector3(),b:new T.Vector3(),
  world:new T.Vector3(),step:new T.Vector3(),local:new T.Vector3(),
  rotation:new T.Quaternion(),worldRotation:new T.Quaternion(),level:new T.Quaternion(),identity:new T.Quaternion()
});

function settleHoof(body,rig,terrain,weight,yaw,scratch){
  const {hip,knee,hoof,toe,spot}=rig;
  const {target,axis,bend,a,b,world,step,local,rotation,worldRotation,level,identity}=scratch;
  toe.getWorldPosition(world);
  if(!rig.planted){
    hip.getWorldPosition(a);
    step.set(world.x-a.x,0,world.z-a.z).clampLength(0,rig.front?.29:.35);
    spot.set(a.x+step.x,0,a.z+step.z);
    spot.y=terrain(spot.x,spot.z)+.038;
    rig.planted=true;
  }
  body.getWorldScale(local);
  level.setFromAxisAngle(T.Object3D.DEFAULT_UP,yaw);
  step.copy(toe.position).multiply(local).applyQuaternion(level);
  world.copy(spot).sub(step);
  body.worldToLocal(target.copy(world));
  axis.copy(target).sub(hip.position);
  const first=knee.position.length(),second=hoof.position.length();
  const reach=clamp(axis.length(),.16,first+second-.004);
  if(axis.lengthSq()<.000001)return;
  axis.normalize();
  a.copy(knee.position).normalize().applyQuaternion(hip.quaternion);
  bend.copy(a).addScaledVector(axis,-a.dot(axis));
  if(bend.lengthSq()<.0001)bend.set(rig.side*.34,0,1).addScaledVector(axis,-(rig.side*.34*axis.x+axis.z));
  bend.normalize();
  const along=(first*first+reach*reach-second*second)/(2*reach);
  b.copy(axis).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,first*first-along*along))).normalize();
  rotation.setFromUnitVectors(a,b).slerp(identity,1-weight);
  hip.quaternion.premultiply(rotation);
  knee.worldToLocal(local.copy(world));
  if(local.lengthSq()<.000001)return;
  a.copy(hoof.position).normalize();
  rotation.setFromUnitVectors(a,local.normalize()).slerp(identity,1-weight);
  knee.quaternion.multiply(rotation);
  knee.getWorldQuaternion(worldRotation).invert();
  hoof.quaternion.slerp(worldRotation.multiply(level),weight);
}

export function poseSpringGuardian(body,groups,state,scratch){
  const {phase,gait,still,turn,age,spring:cast,charge,landing,hurt,flinch,guardPose,terrain}=state;
  const {rear=0,reach=0,plant=0}=cast??{};
  const {glow,clock,branches}=groups.riverAntlers;
  glow.value=.125+charge*.83+reach*.71+landing*.75;
  clock.value=cast?age:-.4;
  if(cast){
    body.rotation.x+=rear*.31-reach*.39-landing*.24;
    body.position.y-=rear*.044+landing*.052;
    body.scale.y-=landing*.039;
    groups.head.rotation.x+=rear*.18+reach*.13+landing*.21;
  }
  for(const {twig,side} of branches){
    const sway=still?0:Math.sin(phase*.37+side)*.033;
    twig.rotation.x=rear*.12+reach*.19-landing*.19+flinch*.14+sway;
    twig.rotation.z=side*(rear*.10+landing*.14+guardPose*.11)+sway*.56;
  }
  for(const rig of groups.riverLegs){
    const {hip,knee,hoof,front,side}=rig;
    const pace=still?0:Math.sin(phase+(front?0:Math.PI)+(side<0?0:Math.PI))*gait;
    const lean=front?rear*(side<0?.63:.89)-reach*.31+landing*.12:rear*.20+reach*.17-landing*.12;
    hip.rotation.set(pace*.49+lean-hurt*.12,side*(front?.028:.076),side*(.024+rear*.044+landing*.061));
    knee.rotation.set(Math.max(0,pace)*(front?.50:.63)+rear*(front?.98:-.34)-reach*(front?.29:.27),side*.021,0);
    hoof.rotation.set(-hip.rotation.x-knee.rotation.x+rear*.20,0,-hip.rotation.z*.76);
    const strength=front?plant:plant*.88;
    if(terrain&&strength>.008)settleHoof(body,rig,terrain,strength,turn,scratch);
    else rig.planted=false;
  }
}
