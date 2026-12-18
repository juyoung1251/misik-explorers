import * as T from "three";
import { PI, TAU, batches, joint, mat, seeded, smooth } from "./visual.mjs";
import { coveredView } from "./field-camera.mjs";
import { forgeHearth } from "./forge-hearth.mjs";
import { forgeQuench } from "./forge-quench.mjs";
import { forgeWorkshopSurface } from "./forge-materials.mjs";

const slate=["#5d5e69","#716a65","#74736c","#605c64","#8a746a"];
const brick=["#644249","#79504a","#86594b","#936350"];

let mistTexture;
export function forgeMistTexture() {
  if(mistTexture)return mistTexture;
  const canvas=document.createElement("canvas"),side=128;
  canvas.width=canvas.height=side;
  const drawing=canvas.getContext("2d"),random=seeded(91703);
  for(let i=0;i<31;i++){
    const a=random()*TAU,spread=25*Math.sqrt(random()),radius=13+random()*21;
    const x=side*.50+Math.cos(a)*spread,y=side*.51+Math.sin(a)*spread*.86;
    const wisp=drawing.createRadialGradient(x,y,1,x,y,radius);
    wisp.addColorStop(0,"rgba(254,250,246,.29)");wisp.addColorStop(.51,"rgba(252,246,238,.17)");
    wisp.addColorStop(.80,"rgba(243,233,225,.045)");wisp.addColorStop(1,"rgba(235,223,221,0)");
    drawing.fillStyle=wisp;drawing.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  mistTexture=new T.CanvasTexture(canvas);
  mistTexture.colorSpace=T.SRGBColorSpace;
  return mistTexture;
}

function flagstones(court,height,cx,cz,rand,add,fireHeat) {
  const points=[],colors=[],uv=[],tile=[],index=[];
  const tone=new T.Color(),dark=new T.Color(),edge=new T.Color();
  for(let row=0;row<12;row++)for(let col=0;col<13;col++) {
    const x=cx+(col-6+(row%2?.50:0))*.91,z=cz+(row-5.4)*.89;
    const r=Math.hypot((x-cx)*.81,(z-cz)*.91);
    if(r>4.3+rand()*.74)continue;
    const start=points.length/3,y=height(x,z);
    const corners=[[-.434,-.415],[-.432,.423],[.435,.428],[.433,-.421]].map(([u,v])=>[u+(rand()-.5)*.065,v+(rand()-.5)*.059]);
    const sides=corners.flatMap((corner,i)=>{
      const next=corners[(i+1)%4],previous=corners[(i+3)%4],cut=.084+rand()*.13;
      return [previous,next].map(point=>corner.map((v,j)=>v+(point[j]-v)*cut));
    });
    const fleck=rand(),nicked=rand()>.48;
    tone.set(slate[(rand()*slate.length)|0]).multiplyScalar(.85+rand()*.31);
    dark.copy(tone).multiplyScalar(.61);
    const layers=[[1,.007],[1,.038],[.90,.061+fleck*.008]];
    for(const [width,y] of layers)for(const [u,v] of sides) {
      const px=x+u*width,pz=z+v*width;
      const chip=y>.05&&nicked?(.5+.5*Math.cos(u*28.2+v*11.4+fleck*13.1))*.013:0;
      points.push(px,height(px,pz)+y-chip,pz);
      uv.push(px*.85,pz*.85);
      tile.push(u+.5,v+.5,fleck);
      edge.copy(y<.02?dark:tone).multiplyScalar(.92+rand()*.13);
      colors.push(edge.r,edge.g,edge.b);
    }
    const ring=sides.length,center=points.length/3;
    points.push(x,height(x,z)+.070+fleck*.006,z);colors.push(tone.r,tone.g,tone.b);uv.push(x*.85,z*.85);tile.push(.5,.5,fleck);
    for(let i=0;i<ring;i++){
      const k=(i+1)%ring;
      index.push(center,start+ring*2+i,start+ring*2+k);
      for(let j=0;j<2;j++){
        const a=start+ring*j+i,b=start+ring*j+k;
        index.push(a,b,b+ring,a,b+ring,a+ring);
      }
    }
    if(rand()<.26)add("pebble",x+(rand()-.5)*.57,y+.021,z+(rand()-.5)*.64,.058,.066,.082,"#9c7456",{finish:"stone",shadow:false});
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);geometry.computeVertexNormals();
  geometry.setAttribute("tile",new T.Float32BufferAttribute(tile,3));
  const material=mat("#ece1dc","stone").clone();material.vertexColors=true;material.roughness=.79;
  material.customProgramCacheKey=()=>"soot-stained-flagstones";
  const hearthSpot={value:new T.Vector2(cx+.63,cz-6.93)};
  material.onBeforeCompile=shader=>{
    shader.uniforms.pavingHeat=fireHeat;
    shader.uniforms.hearthSpot=hearthSpot;
    shader.vertexShader="attribute vec3 tile;varying vec2 pavingPoint;varying vec3 stone;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\npavingPoint=uv;stone=tile;");
    shader.fragmentShader="varying vec2 pavingPoint;varying vec3 stone;uniform float pavingHeat;uniform vec2 hearthSpot;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 q=pavingPoint;
      float marble=sin(q.x*21.+sin(q.y*13.))*.5+cos(q.y*29.-q.x*8.)*.5;
      float chisel=pow(.5+.5*sin(q.y*201.+q.x*49.+sin(q.x*71.)*.72),11.);
      float grit=sin(q.x*247.+q.y*73.)*cos(q.y*282.-q.x*147.);
      float soft=1.-smoothstep(.44,2.55,length(fwidth(q))*250.);
      float mottled=.5+.5*sin(q.x*10.16+sin(q.y*21.2)*.98)*cos(q.y*11.4-q.x*6.4);
      float ash=smoothstep(.33,.79,mottled)*(.51+.49*cos(q.y*37.2+q.x*7.4));
      float fault=stone.y-(.28+stone.x*.59+sin(stone.x*11.+stone.z*33.)*.081);
      float fork=stone.x-(.33+stone.y*.52+sin(stone.y*22.)*.035);
      float crack=(1.-smoothstep(.003,.02+fwidth(fault)*.45,abs(fault)))*smoothstep(.14,.22,stone.x)*(1.-smoothstep(.72,.93,stone.x));
      float fissure=(1.-smoothstep(.003,.013+fwidth(fork)*.35,abs(fork)))*smoothstep(.46,.56,stone.y)*(1.-smoothstep(.65,.83,stone.y));
      float mica=pow(max(0.,cos(q.x*73.+q.y*27.)),17.)*pow(max(0.,sin(q.y*101.+q.x*41.)),13.);
      float crater=pow(.5+.5*cos(q.x*176.+q.y*224.+marble*2.1),13.)
        *pow(.5+.5*sin(q.y*170.-q.x*237.),9.);
      float weather=.89+marble*.172+chisel*.115*soft+grit*.082*soft+mica*.51*soft;
      float seal=smoothstep(.13,.67,mottled*.77+.23*marble)*(1.-ash*.67);
      float edge=max(abs(stone.x-.50),abs(stone.y-.50));
      float worn=smoothstep(.29,.45,edge)*(1.-smoothstep(.43,.51,edge));
      diffuseColor.rgb*=weather*(1.-ash*.18-max(crack,fissure*.73)*step(.52,stone.z)*.40-crater*.37*soft);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.77,.90,1.14),seal*.28);
      diffuseColor.rgb+=vec3(.09,.053,.038)*worn*(.37+.63*stone.z);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.89,.46,seal*(.31+.69*mottled));
    `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      vec2 d=pavingPoint/.85-hearthSpot;
      float fireSpill=exp(-dot(d*vec2(.39,.22),d*vec2(.39,.22)));
      totalEmissiveRadiance+=vec3(.104,.053,.024)*fireSpill*seal*(.63+.37*marble)*pavingHeat;
    `);
  };
  const paving=new T.Mesh(geometry,material);paving.receiveShadow=true;paving.userData={geometry:true,material:true,groundContact:true};court.add(paving);
}

function terraceWings(add,height,cx,cz) {
  const rand=seeded(12811);
  for(const side of [-1,1]) {
    for(let i=0;i<13;i++) {
      const x=cx+side*(3.6+i*.69),z=cz-9.55-i*.16;
      const grade=height(x,z),top=3+Math.round(Math.sin(i*.28)*1.3);
      for(let row=0;row<top;row++) {
        const step=side*(row%2)*.25;
        add("box",x+step,grade+.08+row*.25,z-row*.087,.68,.245,.53,
          slate[Math.floor(rand()*slate.length)],{finish:"stone",turn:(rand()-.5)*.14});
      }
      const cap=grade+.08+top*.25;
      add("pebble",x,cap,z-top*.087,.77,.26,.67,slate[(i+2)%slate.length],
        {finish:"stone",turn:rand()*TAU});
      if(i%3!==1) {
        add("pebble",x+.09,cap+.12,z-.22,.69,.28,.49,"#464e48",
          {turn:rand()*TAU,shadow:false});
        add("pebble",x-.23,cap+.16,z-.28,.37,.31,.36,"#525748",
          {turn:rand()*TAU,shadow:false});
      }
    }
  }
}

function foundryCanopy(court,height,{x:cx,z:cz,canopy},random) {
  const timber="cedarGrain";
  const materials=finish=>finish===timber?forgeWorkshopSurface(timber):mat("#ffffff",finish);
  const {add,flush}=batches(court,materials);
  const front=cz+canopy.front;
  const middle=height(cx,front+.10);
  const band="#9e7454",frame="#68453a",shadow="#332c32",iron="#51474a";
  const beam=middle+3.63;
  for(const side of [-1,1]) {
    const x=cx+side*canopy.halfWidth,y=height(x,front),heightToBeam=beam-y;
    add("box",x,y+.134,front,.74,.268,.69,"#6e6764",{finish:"stone"});
    add("box",x,y+.29,front,.57,.103,.55,"#8e7868",{finish:"stone"});
    add("box",x,y+heightToBeam*.51,front,.41,heightToBeam-.11,.40,frame,{finish:timber,tilt:side*.014});
    add("box",x+side*.205,y+heightToBeam*.55,front,.079,heightToBeam*.84,.28,shadow,{finish:timber});
    for(const a of [.49,2.98,3.16]){
      add("box",x,Math.min(y+a,beam-.15),front,.45,.128,.454,iron,{finish:"metal"});
      for(const offset of [-.108,.108]){
        add("orb",x+offset,Math.min(y+a,beam-.15),front+.234,.059,.052,.031,band,{finish:"metal"});
      }
    }
    add("box",x-side*.57,beam-.46,front,.262,1.67,.303,frame,{finish:timber,tilt:-side*.83});
    add("box",x-side*.90,beam-.15,front+.02,.85,.147,.32,band,{finish:timber});
    const hang=cx+side*3.97,hookY=beam-.24;
    for(let i=0;i<5;i++){
      add("ring",hang,hookY-i*.087,front+.017,.102,.125,.87,i%2?iron:band,
        {finish:"metal",turn:i%2?PI/2:.27,shadow:false});
    }
    add("ring",hang,hookY-.445,front+.017,.165,.162,1.28,iron,{finish:"metal",turn:.25,shadow:false});
    add("bowl",hang,hookY-.64,front+.048,.30,.245,.29,shadow,{finish:"metal"});
    add("box",hang,hookY-.604,front+.151,.141,.092,.019,"#ef9d59",{finish:"glow",shadow:false});
  }
  flush();
  const roof=joint(court);
  const canopyMesh=batches(roof,materials);
  for(const [rise,depth,width,thickness,tint] of [
    [0,.00,10.95,.33,frame],[.166,-.015,11.04,.087,band],
    [-.112,.189,11.04,.074,band],[.068,.192,11.01,.036,"#bd926e"]]){
    canopyMesh.add("box",cx,beam+rise,front+depth,width,thickness,.159,tint,{finish:timber});
  }
  for(let i=0;i<22;i++){
    const x=cx+(i-10.5)*.489,slant=.12+(random()-.5)*.028;
    canopyMesh.add("box",x,beam+.223+random()*.026,front+.49,.477,.123,1.43,i%3?"#654d46":"#785e50",
      {finish:timber,pitch:slant});
    canopyMesh.add("box",x,beam+.066,front+.61,.108,.136,1.62,i%4?shadow:band,{finish:timber,pitch:slant});
  }
  canopyMesh.flush();
  return coveredView("forge-passage",roof,cx,front+.46,10.85,1.78);
}

export function forgeCourt(root,height,center) {
  const court=joint(root,0,0,0),rand=seeded(17242);
  const {add,flush}=batches(court);
  const {x:cx,z:cz}=center;
  const time={value:0},fireHeat={value:1};
  flagstones(court,height,cx,cz,rand,add,fireHeat);
  const pools=forgeQuench(court,height,cx,cz,time,fireHeat);
  terraceWings(add,height,cx,cz);
  const rooms=[foundryCanopy(court,height,center,seeded(23483))];

  const shedX=cx-5.7,shedZ=cz-3.8,shedY=height(shedX,shedZ);
  for(const a of [-1,1])for(const b of [-1,1]) {
    add("box",shedX+a*1.77,shedY+1.29,shedZ+b*.97,.20,2.57,.24,"#63505a",{finish:"wood"});
    add("box",shedX+a*1.77,shedY+.14,shedZ+b*.97,.41,.28,.40,"#6f5c58",{finish:"stone"});
  }
  const roof=joint(court),shedRoof=batches(roof);
  for(let i=0;i<9;i++)shedRoof.add("box",shedX+(i-4)*.46,shedY+2.66,shedZ,.49,.14,2.75,i%3?"#574747":"#6d5250",{pitch:.21,finish:"wood"});
  shedRoof.add("box",shedX,shedY+2.44,shedZ+1.05,3.95,.22,.16,"#8e634f",{finish:"wood"});
  for(let i=0;i<11;i++){
    const px=shedX+(i-5)*.324;
    shedRoof.add("box",px,shedY+2.528,shedZ+1.08,.112,.103,.43,i%3?"#4c4148":"#8b6859",{pitch:.22,finish:"wood"});
  }
  shedRoof.flush();
  rooms.push(coveredView("forge-shed",roof,shedX,shedZ,4.25,2.84));
  add("box",shedX+.53,shedY+.85,shedZ-.15,2.13,.16,.69,"#74534a",{finish:"wood"});
  for(const side of [-1,1])add("box",shedX+.53+side*.83,shedY+.42,shedZ-.15,.18,.83,.61,"#635043",{finish:"wood"});
  add("box",shedX+.70,shedY+1.02,shedZ-.12,.48,.29,.30,"#56535b",{finish:"metal"});
  add("box",shedX+.73,shedY+1.17,shedZ-.12,.84,.10,.26,"#7b7471",{finish:"metal"});
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const tone=side>0?"#605962":"#986b58";
    add("box",shedX+side*(1.09+i*.168),shedY+.917,shedZ-.03,.143,.072,.312,tone,{turn:.31*side,finish:"metal"});
  }

  for(const side of [-1,1]) {
    for(let row=0;row<5;row++)for(let i=0;i<2;i++) {
      const x=cx+side*(4.24+i*.61)+row%2*.24,z=cz-5.84;
      const y=height(x,z)+.25+row*.43;
      add("box",x,y,z,.63,.411,.61,brick[(i+row+(side+1))%4],{finish:"stone"});
    }
    for(let i=0;i<3;i++)for(let j=0;j<4-i;j++) {
      const x=cx+side*(4.69+j*.29),z=cz+1.43-.19*i;
      add("pebble",x,height(x,z)+.10+i*.128,z,.24,.23,.33,slate[(i+j)%slate.length],{turn:rand()*TAU,finish:"stone"});
    }
  }

  const origins=[],smoke=[],hearths=[];
  for(const [offset,depth,size] of [[.63,-7.53,1.23],[4.61,-8.18,.79],[-3.22,-7.88,.83]]) {
    const x=cx+offset,z=cz+depth,y=height(x,z),face=z+.79*size;
    const block=(px,py,pz,w,h,d,tint,options)=>add("box",x+px*size,y+py*size,z+pz*size,w*size,h*size,d*size,tint,options??{finish:"stone"});
    block(0,.20,-.03,2.90,.41,2.22,"#735953");
    block(0,.74,-.83,2.56,1.55,.63,"#69474a");
    block(0,2.17,-.26,2.58,.49,1.78,"#724c47");
    block(.34,2.99,-.46,.87,1.71,.87,"#584449");
    for(let i=0;i<7;i++){
      const by=2.275+i*.225,brickline=i%2?.12:-.12;
      block(.31+brickline,by,.011,.66,.205,.17,brick[(i+2)%4]);
      block(.34-brickline,by,-.929,.78,.206,.13,brick[(i+1)%4]);
      for(const side of [-1,1]){
        block(.34+side*.446,by,-.47+brickline,.13,.208,.77,brick[(i+side+4)%4]);
        block(side*.974,1.15+i*.127,.809,.165,.117,.158,brick[(i+2)%4]);
      }
    }
    block(.34,3.91,-.46,1.10,.22,1.09,"#423b42");
    block(.34,4.014,-.46,1.14,.068,1.16,"#6a5650");
    for(const direction of [-1,1])for(let n=0;n<3;n++) {
      block(direction*1.03,.39+n*.46,.19,.57,.45,1.82,brick[(n+1)%4]);
    }
    block(0,.49,.62,1.44,.24,.68,"#3b2b30");
    hearths.push(forgeHearth(court,x,y,face-.14*size,size,time,fireHeat,hearths.length));
    for(let i=0;i<10;i++) {
      const px=(rand()-.5)*1.44,py=.56+rand()*.095,pz=.72+(rand()-.5)*.49;
      add("pebble",x+px*size,y+py*size,z+pz*size,.16*size,.13*size,.18*size,i%3?"#624144":"#9f5235",{finish:"stone",shadow:false});
    }
    for(let i=0;i<4;i++) {
      const offset=(i-1.5)*.26;
      block(offset,.83,.95,.057,.76,.04,"#523637",{tilt:offset*.08,finish:"metal"});
    }
    const light=new T.PointLight("#ff8740",16*size,6.7*size,1.6);
    light.position.set(x,y+.87*size,face+.28);court.add(light);
    origins.push({x,y:y+.77*size,z:face+.08,light,size});
    for(let j=0;j<7;j++){
      const material=new T.SpriteMaterial({map:forgeMistTexture(),color:j<2?"#685654":"#978080",
        transparent:true,depthWrite:false,opacity:0});
      const plume=new T.Sprite(material);
      plume.userData.material=true;court.add(plume);
      smoke.push({plume,x:x+.34*size,y:y+4.08*size,z:z-.46*size,shift:(j/7+origins.length*.19)%1,size});
    }
  }

  for(const side of [-1,1]) {
    const x=cx+side*4.22,z=cz-3.10,y=height(x,z);
    add("disk",x,y+.11,z,.84,.24,.80,"#544249",{finish:"stone"});
    add("trunk",x,y+.62,z,.16,.99,.16,"#776052",{finish:"metal"});
    add("bowl",x,y+1.15,z,.68,.31,.68,"#8a594b",{finish:"metal"});
    add("disk",x,y+1.31,z,.52,.081,.53,"#692e27",{finish:"metal",shadow:false});
    for(let i=0;i<4;i++) {
      const a=i*TAU/4;
      add("pebble",x+Math.sin(a)*.15,y+1.36,z+Math.cos(a)*.12,.14,.11,.14,"#9e543a",{finish:"stone",shadow:false});
    }
  }
  flush();

  const count=42,position=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const heat=new T.Float32BufferAttribute(new Float32Array(count),1);
  const geometry=new T.BufferGeometry();geometry.setAttribute("position",position);geometry.setAttribute("heat",heat);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float heat;varying float intensity;
      void main(){intensity=heat;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=1.+clamp(46.*heat/-p.z,0.,7.);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float intensity;
      void main(){float rim=1.-smoothstep(.12,.50,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.54,.22,rim*intensity*.67);}`});
  const motes=new T.Points(geometry,material);motes.frustumCulled=false;motes.userData={geometry:true,material:true};court.add(motes);
  let flare=0,volume=0;
  return {time,rooms,update(quality) {
    motes.visible=quality!=="light";
    const t=time.value;
    volume=0;
    for(const hearth of hearths)volume+=hearth.update(quality);
    for(const [i,{plume,x,y,z,shift,size}] of smoke.entries()){
      const life=(t*.26+shift)%1;
      plume.visible=quality!=="light"||i%2===0;
      plume.position.set(x+life**1.9*1.82+Math.sin(life*6+i*.53)*life*.25,y+size*life*2.7,z-life*.61);
      plume.scale.set((.49+life*1.83)*size,(.58+life*1.64)*size,1);
      plume.material.rotation=life*.73+shift;
      plume.material.opacity=(.34+shift*.16)*smooth(0,.13,life)*(1-smooth(.46,1,life));
    }
    if(!motes.visible)return;
    for(let i=0;i<count;i++) {
      const a=i*2.399,fire=origins[i%origins.length],life=(t*(.37+(i%7)*.045)+i*.371)%1;
      position.setXYZ(i,fire.x+Math.sin(a+t*.7)*(.18+life*.47),fire.y+life*life*2.6,fire.z+Math.cos(a-t*.52)*(.16+life*.28));
      heat.setX(i,Math.sin(life*PI)*(.36+(i%8)*.08));
    }
    position.needsUpdate=heat.needsUpdate=true;
  },react(pose,still) {
    const t=time.value;
    flare=!still&&["forgeSlam","ember"].includes(pose?.element)?pose.contact:0;
    fireHeat.value=.88+.20*Math.sin(t*5.21)**2+flare*1.09;
    for(const [i,fire] of origins.entries()){
      fire.light.intensity=(14+2.5*Math.sin(t*6.7+i)+1.4*Math.sin(t*14.2+i*3)+flare*23)*fire.size;
    }
  },surface(x,z) {
    const radius=Math.hypot((x-cx)*.81,(z-cz)*.91);
    return height(x,z)+.066*(1-smooth(4.12,4.91,radius));
  },get flare(){return flare;},get report(){return {hearths:hearths.length,fires:volume,pools,flare};}};
}
