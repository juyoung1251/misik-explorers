import * as T from "three";
import { PI, clamp, joint, smooth } from "./visual.mjs";
import { model, stitch, swell } from "./character-craft.mjs";

const ash=new T.Color("#373039"),sienna=new T.Color("#82534a"),warmMetal=new T.Color("#c28a58");
const iron="#514147",copper="#b37851",edge="#d3a06a";

function sootColor(out,a,y) {
  const temperature=.38+.31*Math.sin(a*3.3-y*6.7)**2;
  out.copy(ash).lerp(sienna,temperature).lerp(warmMetal,smooth(.18,.63,y)*.25);
}

const chitin=new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.57,metalness:.32,
  clearcoat:.22,clearcoatRoughness:.31});
chitin.customProgramCacheKey=()=>"soot-beetle-fired-shell";
chitin.onBeforeCompile=shader=>{
  shader.vertexShader="varying vec2 firedPlate;\n"+shader.vertexShader.replace("#include <begin_vertex>",
    "#include <begin_vertex>\nfiredPlate=uv;");
  shader.fragmentShader="varying vec2 firedPlate;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
    #include <color_fragment>
    vec2 plate=firedPlate;
    float fine=sin(plate.y*218.+sin(plate.x*22.)*.83)*cos(plate.x*183.-plate.y*21.);
    float pores=pow(max(0.,fine),11.);
    float temper=sin(plate.x*19.1+sin(plate.y*21.)*.93)*cos(plate.y*32.7+plate.x*10.);
    float groove=pow(.5+.5*cos(plate.x*39.7+sin(plate.y*8.)*.94),13.);
    float hairline=pow(.5+.5*sin(plate.y*98.+plate.x*47.+sin(plate.x*12.9)*1.15),21.)
      *pow(.5+.5*cos(plate.x*62.-plate.y*36.),7.);
    diffuseColor.rgb*=.94+temper*.14-pores*.39-groove*.16+hairline*.29;
    diffuseColor.rgb+=vec3(.15,.048,.025)*max(0.,temper)*.37;
  `).replace("#include <roughnessmap_fragment>",`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+pores*.19+groove*.23-temper*.19-hairline*.14,.25,.91);
  `);
};

function shellMesh(side) {
  const pos=[],uv=[],colors=[],indices=[],rows=30,columns=22;
  const dye=new T.Color();
  for(let row=0;row<=rows;row++){
    const length=row/rows,curve=Math.sin(PI*length)**.58;
    for(let col=0;col<=columns;col++) {
      const span=col/columns;
      const x=.019+span*(.025+.435*curve),z=-.49+1.269*length-span*span*.091*curve;
      const ridge=Math.sin(span*24.1+length*.72)**4;
      const y=.508+curve*(Math.cos(span*1.49)*(.345+.044*Math.sin(length*PI))+.009*ridge)-span*.044;
      pos.push(side*x,y,z);uv.push(span,length);
      const border=smooth(.78,.998,span)+smooth(.085,.003,length)*.45+smooth(.93,.996,length)*.40;
      const flare=Math.sin(length*8.2+span*3.34)**2;
      dye.copy(ash).lerp(sienna,.45+flare*.46).lerp(warmMetal,Math.min(.97,border*.69+ridge*.11));
      colors.push(dye.r,dye.g,dye.b);
      if(row<rows&&col<columns){
        const i=row*(columns+1)+col,j=i+columns+1;
        if(side>0)indices.push(i,j,i+1,i+1,j,j+1);
        else indices.push(i,i+1,j,i+1,j+1,j);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

const plates=[shellMesh(-1),shellMesh(1)];
const upperRows=[[-.296,.027,.030],[-.257,.071,.059],[-.161,.091,.071],[-.049,.088,.076],[.028,.039,.037]];
const lowerRows=[[-.324,.023,.021],[-.268,.047,.043],[-.183,.060,.049],[-.067,.071,.061],[.019,.032,.031]];

export function sculptSoot(body,groups) {
  const rig=groups.soot={legs:[],case:[],antennae:[]};
  model(body,"soot belly",[[.14,.055,.09],[.20,.276,.442,0,.144],[.37,.416,.622,0,.146],
    [.53,.431,.663,0,.158],[.65,.359,.548,0,.163],[.685,.071,.151,0,.168]],
    [0,0,0],"#fff","clay",{around:54,tint:sootColor,deform:(a,y)=>1+.048*Math.cos(a*9-y*13)});
  model(body,"soot shoulder collar",[[.31,.126,.169],[.35,.325,.332],[.47,.375,.356],[.64,.347,.294],[.755,.195,.151],[.78,.058,.058]],
    [0,0,-.255],"#fff","brass",{around:45,tint:sootColor});
  const head=groups.head;
  head.position.set(0,.573,-.490);
  groups.cameraFace=joint(head,0,.039,-.217);
  groups.waterContact=joint(body,0,.50,-.39);
  model(head,"soot fiddle head",[[-.176,.054,.057,0,-.015],[-.129,.162,.158,0,-.046],[-.037,.219,.213,0,-.006],
    [.085,.207,.190,0,.021],[.163,.143,.142,0,.040],[.213,.059,.069,0,.051]],
    [0,0,0],"#fff","clay",{around:47,tint:sootColor});
  for(const [i,side] of [-1,1].entries()) {
    const cover=joint(body,0,.542,.15),mesh=new T.Mesh(plates[i],chitin);
    mesh.position.set(0,-.542,-.15);mesh.castShadow=mesh.receiveShadow=true;cover.add(mesh);
    rig.case.push({node:cover,side});
    const socket=joint(head,side*.152,.058,-.143);
    socket.rotation.y=-side*.64;
    swell(socket,[0,0,0],[.159,.175,.077],copper,"brass");
    const iris=swell(socket,[0,0,-.039],[.117,.127,.057],"#c56837","glaze");
    swell(socket,[-side*.014,.005,-.066],[.078,.086,.027],"#271c28","glaze");
    swell(socket,[-.028,.035,-.075],[.036,.039,.021],"#ffe2af","glaze");
    const jaw=joint(head,side*.092,-.081,-.152);jaw.rotation.x=-.42;
    model(jaw,"soot copper nipper",[[-.150,.029,.021,-.027,-.138],[-.121,.040,.036,-.006,-.130],
      [-.065,.067,.067,0,-.078],[.013,.074,.069],[.043,.028,.027]], [0,0,0],copper,"brass",{around:33});
    const stick=joint(head,side*.124,.133,-.053);
    stitch(stick,[[0,0,0],[side*.113,.116,-.12],[side*.193,.255,-.148],[side*.184,.383,-.122]],.027,iron,"glaze");
    swell(stick,[side*.184,.378,-.122],[.079,.084,.072],edge,"brass");
    rig.antennae.push({stick,jaw,iris,side});
    for(const [rank,z] of [-.36,.01,.35].entries()){
      const upper=joint(body),lower=joint(body),toe=joint(body);
      model(upper,"soot leg coxa",upperRows,[0,0,0],iron,"clay",{around:26});
      model(lower,"soot leg tibia",lowerRows,[0,0,0],"#644a45","clay",{around:26});
      swell(upper,[0,-.236,0],[.152,.112,.129],copper,"brass");
      for(const y of [-.132,-.195])swell(lower,[0,y,-.015],[.112,.066,.107],"#a46c50","brass");
      model(toe,"soot hooked toes",[[-.056,.021,.031,0,-.036],[-.041,.053,.098,0,-.063],[-.012,.060,.103,0,-.057],[.032,.034,.049]],
        [0,0,0],iron,"brass",{around:27});
      rig.legs.push({upper,lower,toe,rank,side,z,point:new T.Vector3(),start:new T.Vector3(),goal:new T.Vector3(),swing:false});
    }
  }
  return rig;
}

const down=new T.Vector3(0,-1,0);

export function sootGait(body,rig) {
  const hip=new T.Vector3(),foot=new T.Vector3(),bend=new T.Vector3(),knee=new T.Vector3(),axis=new T.Vector3();
  const from=new T.Vector3(),rest=new T.Vector3(),segment=new T.Vector3();
  let previousX=NaN,previousZ=NaN,phase=0;

  function align(link,start,end,length) {
    link.position.copy(start);
    segment.subVectors(end,start);
    link.scale.y=segment.length()/length;
    link.quaternion.setFromUnitVectors(down,segment.normalize());
  }

  return function move({x,y,z,turn,dt,time,terrain,motion,still,arrival,hurt,charge,strike}) {
    const dx=x-previousX,dz=z-previousZ,travel=Math.hypot(dx,dz);
    const reset=!Number.isFinite(travel)||travel>1.27;
    const moving=!still&&!reset&&travel>.0017&&motion>.07;
    const stride=arrival?.style==="rush"?.82:.65;
    phase=reset?0:moving?(phase+travel/stride)%1:phase;
    const brake=arrival?.land??0;
    const sx=Math.sin(turn),cx=Math.cos(turn),scale=body.parent.scale.x;
    const spreading=.065*brake;
    body.rotation.x+=brake*.25-hurt*.13;
    body.position.y-=brake*.078;
    body.updateWorldMatrix(true,false);
    for(const leg of rig.legs){
      const {upper,lower,toe,side,rank,z:hipZ}=leg;
      const localX=scale*side*(.655+spreading+(rank===1?.052:0));
      const localZ=scale*(hipZ+(rank-1)*.145+.10*brake);
      rest.set(x+cx*localX+sx*localZ,0,z-sx*localX+cx*localZ);
      const cycle=(phase+((rank+Number(side>0))%2)*.5)%1;
      const swing=moving&&cycle>.59;
      const progress=swing?(cycle-.59)/.41:0;
      const lift=swing?Math.sin(progress*PI)*(.13-.063*brake)*scale:0;
      if(reset||still){leg.point.copy(rest);}
      else if(swing){
        if(!leg.swing){
          leg.start.copy(leg.point);
          leg.goal.copy(rest);
          leg.goal.x+=dx/travel*stride*.44;
          leg.goal.z+=dz/travel*stride*.44;
        }
        leg.point.lerpVectors(leg.start,leg.goal,smooth(0,1,progress));
      }else if(leg.swing&&moving){leg.point.copy(leg.goal);}
      else if(!moving||leg.point.distanceTo(rest)>.62*scale){leg.point.lerp(rest,Math.min(1,dt*9));}
      leg.swing=swing;
      const floor=terrain?terrain(leg.point.x,leg.point.z):y;
      from.set(leg.point.x,floor+.067*scale+lift,leg.point.z);
      foot.copy(from);body.worldToLocal(foot);
      hip.set(side*(rank===1?.326:.271),.392,hipZ);
      axis.subVectors(foot,hip);
      const distance=Math.max(.02,axis.length());axis.multiplyScalar(1/distance);
      const a=.296,b=.324;
      const reach=clamp(distance,.028,a+b-.008);
      const section=(a*a+reach*reach-b*b)/(2*reach);
      bend.set(side*.32,1,-.28+(rank-1)*.31).addScaledVector(axis,-bend.dot(axis)).normalize();
      knee.copy(hip).addScaledVector(axis,section).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-section*section)));
      align(upper,hip,knee,a);
      align(lower,knee,foot,b);
      toe.position.copy(foot);
      toe.rotation.set(-body.rotation.x+lift*.59,side*(.19+(rank-1)*.22),-body.rotation.z);
    }
    for(const {node,side} of rig.case){
      const flutter=still?0:Math.sin(time*12+side*.51)*motion*.041;
      node.rotation.set(strike*.11+brake*.08,side*(brake*.058+charge*.043),-side*(brake*.175+hurt*.095+charge*.094)+flutter);
    }
    for(const {stick,jaw,iris,side} of rig.antennae){
      const wave=still?0:Math.sin(time*7.3+side*.84)*(.17+motion*.18);
      stick.rotation.set(-wave-brake*.55+charge*.23+hurt*.24,side*(.09+wave*.32),-side*(brake*.29+hurt*.13)+wave*.11);
      jaw.rotation.y=side*(.12+charge*.19-brake*.21-strike*.34);
      iris.scale.y=.127*(1-brake*.19-charge*.26);
    }
    previousX=x;previousZ=z;
  };
}
