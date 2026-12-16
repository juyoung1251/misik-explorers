import * as T from "three";
import { PI, TAU, blend, seeded, smooth } from "./visual.mjs";

const ARC=39,RIB=11,PANES=41;

function sweepMesh(root,mode){
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  const position=new T.Float32BufferAttribute(new Float32Array(ARC*RIB*3),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<ARC;i++)for(let j=0;j<RIB;j++){
    const a=i*RIB+j;
    uv.push(i/(ARC-1),j/(RIB-1));
    if(i<ARC-1&&j<RIB-1)index.push(a,a+1,a+RIB,a+1,a+RIB+1,a+RIB);
  }
  geometry.setAttribute("position",position);geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);
  const uniforms={age:{value:0},strength:{value:0},flavor:{value:mode},tint:{value:new T.Color()}};
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms,
    vertexShader:`varying vec2 pane;varying vec3 eye;
      void main(){pane=uv;vec4 p=modelViewMatrix*vec4(position,1.);eye=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float age,strength,flavor;uniform vec3 tint;
      varying vec2 pane;varying vec3 eye;
      void main(){
        float u=pane.x,v=pane.y;
        float tip=pow(max(0.,sin(u*3.14159)),.63);
        float split=.056*sin(u*47.+age*12.)+.037*cos(u*79.-age*21.);
        vec3 normal=normalize(cross(dFdx(eye),dFdy(eye)));
        float fresnel=pow(1.-clamp(abs(dot(normal,normalize(eye))),0.,1.),2.8);
        float weave=.5+.5*sin(u*43.-v*14.+age*26.+sin(u*11.+v*6.)*.94);
        float crust=pow(max(0.,sin(u*98.+v*19.-age*41.)),12.);
        float seam=exp(-pow((v-.77+split)*19.,2.));
        if(flavor<.5){
          float margin=smoothstep(.0,.22,v)*(1.-smoothstep(.86,1.,v+split));
          float rim=pow(weave,6.)*crust;
          vec3 soot=mix(vec3(.029,.041,.095),tint*.50,fresnel*.49+weave*.20+seam*.32);
          soot+=tint*(seam*.39+rim*.28);
          gl_FragColor=vec4(soot,tip*margin*strength*(.61+weave*.19+seam*.16));
        }else{
          float knife=exp(-pow((v-.728+split*.28)*18.,2.));
          float back=exp(-pow((v-.31+split*.40)*11.,2.));
          float fill=sin(v*3.14159)*(.26+.12*fresnel);
          vec3 blade=tint*(.53+back*.43)+vec3(.56,.80,.72)*knife;
          gl_FragColor=vec4(blade,tip*(fill+knife*.54+back*.24)*strength*(.76+weave*.24));
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);mesh.renderOrder=6+mode;mesh.frustumCulled=false;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return {mesh,position,uniforms};
}

function leadedGlass(root){
  const positions=[],colors=[],faces=[];
  const tint=new T.Color(),edge=new T.Color("#5c3855"),clear=new T.Color("#ffe4ba");
  for(const z of [-.09,.095]){
    for(const [x,y,shade] of [[0,-.91,.74],[-.44,-.23,.35],[-.33,.56,.65],[.08,.87,.93],[.47,.22,.52],[.29,-.46,.41],[.079,.066,1]]){
      positions.push(x,y,z*(shade*.63+.31));tint.copy(edge).lerp(clear,shade);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  for(let i=0;i<6;i++){
    const n=(i+1)%6;
    faces.push(6,i,n,13,n+7,i+7,i,i+7,n,n,i+7,n+7);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(faces);geometry.computeVertexNormals();
  const material=new T.MeshPhysicalMaterial({side:T.DoubleSide,vertexColors:true,roughness:.26,metalness:.14,clearcoat:.57,
    clearcoatRoughness:.21,emissive:"#e2966c",emissiveIntensity:.38});
  const mesh=new T.InstancedMesh(geometry,material,PANES);
  mesh.userData={geometry:true,material:true};mesh.renderOrder=8;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);
  return mesh;
}

export function moonCounter(root){
  const ink=Array.from({length:3},()=>sweepMesh(root,0)),arcs=Array.from({length:4},()=>sweepMesh(root,1));
  const glass=leadedGlass(root),pose=new T.Object3D(),color=new T.Color();
  const random=seeded(865204),seeds=Array.from({length:PANES},()=>[random(),random(),random()]);
  const jewels=["#f0b971","#ffde9b","#ce84b4","#95c7d3","#98ddae","#ffd5a5"].map(c=>new T.Color(c));
  const mark={x:0,y:0,z:0,power:0};
  let ribbons=0,shards=0,phase="",kind="";

  function clear(){
    glass.visible=false;
    for(const {mesh} of ink)mesh.visible=false;
    for(const {mesh} of arcs)mesh.visible=false;
    ribbons=shards=0;phase=kind="";mark.power=0;
  }

  function wash(age,hit,origin,target,foot,color,light){
    const [sx,sy,sz]=origin,[tx,,tz]=target;
    const length=Math.hypot(tx-sx,tz-sz)||1,dx=(tx-sx)/length,dz=(tz-sz)/length;
    const start=.103,travel=smooth(start,hit,age);
    const strength=smooth(start-.019,start+.073,age)*(1-smooth(hit+.046,hit+.37,age));
    mark.x=blend(sx,tx,travel);mark.y=blend(sy*.45,foot+.30,travel);mark.z=blend(sz,tz,travel);mark.power=strength*.72;
    if(strength<.032)return;
    for(const [i,{mesh,position,uniforms}] of ink.entries()){
      if(light&&i>0)break;
      const dist=smooth(start+i*.035,hit+i*.024,age);
      const width=.53+dist*.76+i*.20;
      for(let j=0;j<ARC;j++){
        const u=j/(ARC-1),span=2*u-1,curve=Math.sin(u*PI);
        for(let k=0;k<RIB;k++){
          const v=k/(RIB-1),arch=Math.sin(v*PI*.83);
          const longitudinal=blend(sy,foot+.152,dist);
          const x=blend(sx,tx,dist)+dz*span*width+dx*(curve*.29+v*.57-.39-i*.34);
          const z=blend(sz,tz,dist)-dx*span*width+dz*(curve*.29+v*.57-.39-i*.34);
          const vertical=arch*curve*(.50+dist*.38-i*.140)+.059*Math.sin(u*56-age*32+v*8)*v;
          position.setXYZ(j*RIB+k,x,longitudinal*.35+foot*.65+vertical,z);
        }
      }
      position.needsUpdate=true;mesh.visible=true;ribbons++;
      uniforms.tint.value.copy(color);uniforms.age.value=age;uniforms.strength.value=strength*(i===0?1:i===1?.66:.48);
    }
  }

  function eclipse(age,hit,origins,origin,target,color,light){
    const [sx,sy,sz]=origin,[tx,ty,tz]=target,dir=Math.hypot(tx-sx,tz-sz)||1;
    const nx=(tz-sz)/dir,nz=(sx-tx)/dir;
    const strength=1-smooth(hit+.041,hit+.30,age);
    const progress=smooth(.137,hit,age);
    mark.x=blend(sx,tx,progress);mark.y=blend(sy,ty,progress)+.40;mark.z=blend(sz,tz,progress);
    mark.power=smooth(.146,.285,age)*strength;
    for(const [i,{mesh,position,uniforms}] of arcs.entries()){
      if(light&&i>=2)break;
      const release=.127+i*.020,destination=hit+i*.011;
      const head=smooth(release,destination,age),tail=smooth(release+.142,destination+.171,age);
      if(head-tail<.019||strength<.027)continue;
      const [bx,by,bz]=origins[i%origins.length],side=i%2?1:-1;
      for(let j=0;j<ARC;j++)for(let k=0;k<RIB;k++){
        const u=j/(ARC-1),t=blend(tail,head,u),v=k/(RIB-1)*2-1;
        const swing=Math.sin(t*PI),section=Math.sin(u*PI)**.70;
        const facing=(.41+t*.73)*side+age*2.0;
        const rim=swing*(side*(.73+(i%2)*.17+i*.075)+Math.sin(t*7.1+age*7.3)*.12);
        const w=(i<2?.42:.23)*v*section*(.82+.18*Math.cos(t*8.1));
        const x=blend(bx,tx,t)+nx*(rim+w*Math.cos(facing)),z=blend(bz,tz,t)+nz*(rim+w*Math.cos(facing));
        const y=blend(by,ty,t)+swing*(.89-i*.145)+w*Math.sin(facing)+v*v*.036*section;
        position.setXYZ(j*RIB+k,x,y,z);
      }
      position.needsUpdate=true;mesh.visible=true;ribbons++;
      uniforms.tint.value.copy(color);uniforms.age.value=age;uniforms.strength.value=strength*(i<2?1.19:.73);
    }
  }

  function shower(age,hit,source,target,foot,light){
    const [sx,sy,sz]=source,[tx,ty,tz]=target,elapsed=age-hit;
    mark.x=tx;mark.y=ty+.6;mark.z=tz;
    mark.power=smooth(.141,hit+.04,age)*(1-smooth(hit+.106,hit+.54,age));
    for(const [i,[a,b,c]] of seeds.entries()){
      if(light&&i>=17)break;
      const start=.075+a*.16,dive=.224+a*.094,turn=i*2.39996;
      if(age<start||elapsed>.73)continue;
      if(elapsed<0){
        const climb=smooth(start,start+.16,age),fall=smooth(dive,hit,age);
        const radius=(.51+1.07*b)*(1-fall*.82);
        const x=blend(sx,tx,climb)+Math.cos(turn+age*3.4)*radius;
        const z=blend(sz,tz,climb)+Math.sin(turn+age*3.4)*radius;
        pose.position.set(x,blend(sy,ty+1.84+b*1.28,climb)-fall*(1.70+b*1.27),z);
      }else{
        const t=smooth(.005+c*.031,.52+c*.19,elapsed),radius=t*(.59+a*2.94);
        pose.position.set(tx+Math.cos(turn+elapsed*.69)*radius,
          Math.max(foot+.041,ty-.32+t*(.79+b*1.40)-t*t*(1.12+c*.92)),tz+Math.sin(turn+elapsed*.69)*radius);
      }
      const visible=smooth(start,start+.068,age)*(1-smooth(.18,.68,elapsed));
      if(visible<.028)continue;
      const size=(.064+a*.114)*visible;
      pose.rotation.set(.31+b*.68+elapsed*5.8,turn+age*4.1,c*TAU+age*7.4);
      pose.scale.set(size,size*(elapsed<0?1.27+c*1.39:.69+c),size*.66);
      pose.updateMatrix();glass.setMatrixAt(shards,pose.matrix);
      glass.setColorAt(shards++,color.copy(jewels[i%jewels.length]).lerp(jewels[1],c*.22));
    }
    if(shards){
      glass.visible=true;glass.count=shards;
      glass.instanceMatrix.needsUpdate=glass.instanceColor.needsUpdate=true;
    }
  }

  function draw(element,age,hit,origins,enemy,target,foot,tint,light){
    kind=element;
    phase=age<.102?"gather":age<hit?"flight":age<hit+.59?"impact":"";
    if(element==="inkWave")wash(age,hit,origins[0]??enemy,target,foot,tint,light);
    else if(element==="ivoryArc")eclipse(age,hit,origins,enemy,target,tint,light);
    else if(element==="glassFall")shower(age,hit,origins.at(-1)??enemy,target,foot,light);
  }
  clear();
  return {clear,draw,mark,get report(){return {kind,phase,shards,waves:ribbons};}};
}
