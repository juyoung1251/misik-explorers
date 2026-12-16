import * as T from "three";
import { PI, TAU, blend, clamp, seeded, smooth } from "./visual.mjs";

export const GALE_RELEASE=.236;
const SECTIONS=41,COUNT=92;

export function driftingPetal(){
  const xyz=[],uv=[],faces=[];
  const rows=10,columns=9;
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const t=i/rows,side=j/columns*2-1;
    const width=(Math.sin(t*PI*.968)**.76)*(.27+t*.26)+.014;
    const notch=Math.exp(-side*side*9.4)*t**11*.106;
    xyz.push(side*width+.044*Math.sin(t*5.3),Math.sin(t*PI)*.096+t*t*.22+side*side*.18*t,t-.35-notch);
    uv.push(j/columns,t);
    if(i<rows&&j<columns){const a=i*(columns+1)+j,b=a+columns+1;faces.push(a,b,a+1,a+1,b,b+1);}
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function scatteringPetals(root){
  const material=new T.MeshPhysicalMaterial({side:T.DoubleSide,roughness:.7,sheen:.37,sheenColor:"#f3b8ca",
    sheenRoughness:.62,emissive:"#c75180",emissiveIntensity:.17});
  material.defines={USE_UV:""};
  material.customProgramCacheKey=()=>"gale-petal-satin";
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float root=1.-smoothstep(.027,.62,vUv.y);
      float side=abs(vUv.x-.50)*2.;
      float rib=pow(max(0.,sin(side*29.1-vUv.y*5.46+sin(vUv.y*11.)*.52)),12.);
      diffuseColor.rgb*=mix(vec3(1.13,1.05,.88),vec3(.95,.59,.64),root*.86)*(.88+rib*.14+side*.11);
    `);
  };
  const mesh=new T.InstancedMesh(driftingPetal(),material,COUNT);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return mesh;
}

function windRibbon(root,index){
  const position=new T.Float32BufferAttribute(new Float32Array(SECTIONS*6),3).setUsage(T.DynamicDrawUsage);
  const uv=[],faces=[],geometry=new T.BufferGeometry();
  for(let i=0;i<SECTIONS;i++){
    uv.push(i/(SECTIONS-1),0,i/(SECTIONS-1),1);
    if(i<SECTIONS-1){const n=i*2;faces.push(n,n+2,n+1,n+1,n+2,n+3);}
  }
  geometry.setAttribute("position",position);geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(faces);
  const uniforms={clock:{value:0},intensity:{value:0},strand:{value:index}};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms,
    vertexShader:`varying vec2 tape;void main(){tape=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tape;uniform float clock,intensity,strand;
      void main(){
        float t=tape.x,v=tape.y-.5;
        float line=exp(-pow((v-.094*sin(t*17.-clock*27.+strand))*12.,2.));
        float fringe=exp(-pow((abs(v)-.29+.032*sin(t*28.+strand))*19.,2.));
        float folds=pow(max(0.,sin(t*32.+v*9.-clock*25.)),7.);
        float head=pow(max(0.,sin(t*3.14159)),.55);
        vec3 color=mix(vec3(.86,.25,.45),vec3(1.20,.87,.65),line*.69+folds*.27);
        gl_FragColor=vec4(color,(line*.32+fringe*.29+folds*.12)*head*intensity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.renderOrder=7;mesh.frustumCulled=false;mesh.userData={geometry:true,material:true};root.add(mesh);
  return {mesh,position,uniforms};
}

export function petalGale(root){
  const flowers=scatteringPetals(root),bands=Array.from({length:5},(_,i)=>windRibbon(root,i));
  const transform=new T.Object3D(),random=seeded(926104),seed=Array.from({length:COUNT},()=>[random(),random(),random()]);
  const rose=new T.Color("#dd81a8"),amber=new T.Color("#f2ad82"),cream=new T.Color("#fff3da"),color=new T.Color();
  let phase="",petals=0,ribbons=0,track=null;

  function clear(){
    flowers.visible=false;
    for(const {mesh} of bands)mesh.visible=false;
    phase="";petals=ribbons=0;track=null;
  }

  function draw(age,contact,sockets,source,target,ground,light){
    const [sx,sy,sz]=source,[tx,ty,tz]=target,elapsed=age-contact;
    const length=Math.hypot(tx-sx,tz-sz)||1,dx=(tx-sx)/length,dz=(tz-sz)/length;
    const nx=dz,nz=-dx;
    const origins=sockets?.length===2?sockets:[source,source];
    const drive=smooth(GALE_RELEASE,contact,age);
    phase=age<.061?"":age<GALE_RELEASE?"gather":elapsed<0?"flight":elapsed<.64?"impact":"";
    const head=smooth(GALE_RELEASE,contact,age),tail=smooth(GALE_RELEASE+.14,contact+.19,age);
    const wind=smooth(GALE_RELEASE+.04,contact,age)*(1-smooth(.02,.63,elapsed));
    if(wind>.022){
      const step=smooth(GALE_RELEASE,contact+.021,age);
      track={x:blend(sx,tx,step),z:blend(sz,tz,step),y:blend(sy,ty,step)+.26,dx,dz,power:wind};
    }
    const fade=1-smooth(.033,.295,elapsed);
    for(const [i,{mesh,position,uniforms}] of bands.entries()){
      if(i>=(light?2:5)||head-tail<.02||fade<.025)continue;
      const [bx,by,bz]=origins[i%2],side=i%2?1:-1;
      for(let j=0;j<SECTIONS;j++){
        const u=j/(SECTIONS-1),t=blend(tail,head,u),swing=Math.sin(t*PI);
        const yaw=swing*(side*(1.02+i*.13)+Math.sin(t*6.8-age*13.1+i*.61)*.28);
        const x=blend(bx,tx,t)+nx*yaw,z=blend(bz,tz,t)+nz*yaw;
        const y=blend(by,ty,t)+swing*(.77+(i-2)*.16);
        const curl=t*8.1-i*.68-age*5.4;
        const w=Math.sin(u*PI)**.66*(.16+.26*swing)*(i<2?1:.56);
        const vx=nx*Math.cos(curl)*w,vy=Math.sin(curl)*w,vz=nz*Math.cos(curl)*w;
        position.setXYZ(j*2,x-vx,y-vy,z-vz);
        position.setXYZ(j*2+1,x+vx,y+vy,z+vz);
      }
      position.needsUpdate=true;mesh.visible=true;ribbons++;
      uniforms.clock.value=age;uniforms.intensity.value=fade*(i<2?1.35:.73);
    }
    for(let i=0;i<(light?38:COUNT);i++){
      const [a,b,c]=seed[i],turn=i*2.39996,side=i%2?1:-1,[bx,by,bz]=origins[i%2];
      const launch=GALE_RELEASE+a*.18,t=smooth(launch,contact,age);
      const first=smooth(.05+a*.14,.176+a*.09,age);
      const life=smooth(.14,.69,elapsed)*(1.+a*.23);
      const pulse=first*(1-clamp(life,0,1));
      if(pulse<.055)continue;
      let x,y,z;
      if(elapsed<0){
        const arc=Math.sin(t*PI),roll=turn+t*7.58;
        const gather=(1-t)*(.38+c*.41)*(1-smooth(.07,.34,age));
        const yaw=arc*(side*(.80+c*.71)+Math.sin(roll)*.46)+Math.cos(turn+age*11)*gather;
        x=blend(bx,tx,t)+nx*yaw+Math.cos(turn)*gather*.42;
        z=blend(bz,tz,t)+nz*yaw+Math.sin(turn)*gather*.49;
        y=blend(by,ty,t)+arc*(.62+b*.76+Math.cos(roll)*.31)+Math.sin(turn+age*8.1)*gather;
      }else{
        const fall=clamp((elapsed-b*.048)/(.42+c*.29),0,1),size=fall*(.66+a*2.65);
        x=tx+Math.cos(turn+fall*.81)*size+dx*fall*.43;
        z=tz+Math.sin(turn+fall*.81)*size+dz*fall*.43;
        y=Math.max(ground+.071,ty-.13+fall*(1.04+b*.75)-fall*fall*(1.13+c*1.06));
      }
      transform.position.set(x,y,z);
      transform.rotation.set(turn+age*(4.1+c*6.2),side*(age*6.9+t*4.1)+b*TAU,turn*.47+age*(3.1+a*4.8));
      const size=pulse*(.087+c*.179)*(age<GALE_RELEASE?.68+.32*first:1);
      transform.scale.set(size,size,size*(.83+b*.55));
      transform.updateMatrix();flowers.setMatrixAt(petals,transform.matrix);
      flowers.setColorAt(petals++,color.copy(side===1?rose:amber).lerp(cream,b*.87+drive*.12));
    }
    if(petals){
      flowers.count=petals;flowers.visible=true;
      flowers.instanceMatrix.needsUpdate=flowers.instanceColor.needsUpdate=true;
    }
  }
  clear();
  return {clear,draw,get track(){return track;},get report(){return {phase,petals,ribbons};}};
}
