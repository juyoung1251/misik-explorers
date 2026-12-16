import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { PI, TAU, joint, put, seeded, smooth } from "./visual.mjs";
import { dappledMaterial, dewLightGLSL, dewLightUniforms } from "./dew-light.mjs";
import { dewShore } from "./dew-shore.mjs";

export const DEW_WATER_LEVEL=-.115;
const level=DEW_WATER_LEVEL;

function basinSurface(pond,height) {
  const positions=[],uv=[],depths=[],indices=[];
  const slices=84,rings=22;
  for(let i=0;i<=rings;i++)for(let j=0;j<=slices;j++) {
    const a=j/slices*TAU,spread=i/rings*1.12;
    const roughness=1+.021*Math.sin(a*5)+.015*Math.cos(a*7);
    const px=Math.cos(a)*spread*roughness,pz=Math.sin(a)*spread*roughness;
    positions.push(px*pond.rx,-pz*pond.rz,0);
    uv.push(px*.5+.5,pz*.5+.5);
    depths.push(level-height(pond.x+px*pond.rx,pond.z+pz*pond.rz));
    const k=i*(slices+1)+j;
    if(i<rings&&j<slices)indices.push(k,k+1,k+slices+1,k+1,k+slices+2,k+slices+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("basinDepth",new T.Float32BufferAttribute(depths,1));
  geometry.setIndex(indices);
  return geometry;
}

const waterShader={
  uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{
    color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},time:{value:0},reflecting:{value:0},
    ripple:{value:new T.Vector4(0,0,-8,0)},sediment:{value:null},pondBounds:{value:new T.Vector4()},shoreContact:{value:null}
  }]),
  vertexShader:`
    #include <fog_pars_vertex>
    uniform mat4 textureMatrix;
    attribute float basinDepth;
    varying vec3 worldPoint;
    varying vec4 reflected;
    varying float depth;
    void main(){
      depth=basinDepth;
      vec4 p=modelMatrix*vec4(position,1.);
      worldPoint=p.xyz;
      reflected=textureMatrix*vec4(position,1.);
      vec4 mvPosition=viewMatrix*p;
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader:`
    #include <fog_pars_fragment>
    ${dewLightGLSL}
    uniform float time,reflecting;
    uniform vec4 ripple;
    uniform vec4 pondBounds;
    uniform sampler2D tDiffuse,sediment,shoreContact;
    varying vec3 worldPoint;
    varying vec4 reflected;
    varying float depth;

    vec2 hashPair(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      return fract((q.xx+q.yz)*q.zy);
    }
    vec2 waterWake(float distanceToImpact,float age){
      float arrive=smoothstep(.022,.12,age);
      float soften=exp(-age*1.52);
      float front=distanceToImpact-age*1.72;
      float trailing=distanceToImpact-age*1.43+.20;
      float primary=exp(-front*front*18.),secondary=exp(-trailing*trailing*43.);
      float slope=sin(front*26.)*primary+.43*sin(trailing*33.)*secondary;
      float crest=pow(max(0.,cos(front*26.)),5.)*primary+.56*pow(max(0.,cos(trailing*33.)),5.)*secondary;
      return vec2(slope,crest)*arrive*soften*ripple.w;
    }
    float waterCaustic(vec2 bed){
      vec2 skew=bed*vec2(3.85,4.22)+vec2(time*.19,-time*.22);
      vec2 wave=skew+.43*vec2(sin(skew.y*2.23+time*.53),cos(skew.x*2.10-time*.47));
      float a=abs(sin(wave.x*2.71+wave.y*.56)),b=abs(sin(wave.y*2.49-wave.x*.43));
      float seam=1.-smoothstep(.027,.172,min(a,b));
      return seam*(.35+.65*(1.-smoothstep(.03,.51,max(a,b))));
    }
    void main(){
      if(depth<.001)discard;
      vec2 p=worldPoint.xz;
      vec3 viewRay=normalize(cameraPosition-worldPoint);
      float a=p.x*2.47+p.y*3.37+time*.76,b=p.x*4.13-p.y*5.43-time*.91;
      float c=p.x*8.22+p.y*2.87+time*.92+cos(a)*.46;
      float wind=p.x*12.9-p.y*5.87+sin(p.y*3.76+a*.39)*1.31+time*2.07;
      float capillary=p.x*26.3+p.y*11.7-time*2.85+cos(c)*.76;
      vec2 slopes=vec2(.024*cos(a)+.013*cos(b)+.006*cos(c),.038*cos(a)-.023*cos(b)+.011*sin(c));
      slopes+=vec2(cos(wind)*.008+sin(capillary)*.004,cos(wind)*-.007+sin(capillary)*.002);
      vec2 toward=p-ripple.xy;
      float distanceToImpact=length(toward);
      float life=max(0.,time-ripple.z);
      vec2 wake=waterWake(distanceToImpact,life)*smoothstep(.012,.18,depth);
      slopes+=toward/max(.08,distanceToImpact)*wake.x;
      vec3 normal=normalize(vec3(slopes.x,1.,slopes.y));
      vec3 mirrorRay=reflect(-viewRay,normal);
      float face=clamp(dot(normal,viewRay),0.,1.);
      float fresnel=.021+.979*pow(1.-face,4.40);
      vec2 gap=dewOpenings(worldPoint);
      float facingSun=max(0.,dot(mirrorRay,dewSunDirection));
      float sun=pow(facingSun,78.)*mix(.16,1.0,gap.x);
      float glints=pow(facingSun,24.)*gap.x*gap.y;
      float sky=smoothstep(.02,.79,mirrorRay.y);
      float branches=smoothstep(-.13,.38,sin(mirrorRay.x*19.4+mirrorRay.z*6.7+sin(mirrorRay.z*14.3)*1.23));
      float skyScatter=(.33+sky*.51)*(.66+branches*.34);
      vec3 mirror=mix(vec3(.032,.087,.105),vec3(.36,.54,.64),skyScatter);
      if(reflecting>.5){
        vec2 samplePoint=reflected.xy/reflected.w+slopes*vec2(.037,.054);
        vec3 actual=texture2D(tDiffuse,clamp(samplePoint,vec2(.004),vec2(.996))).rgb;
        mirror=mix(mirror,actual*vec3(.93,1.03,1.08),.94);
      }
      vec2 bed=p+(slopes*.72-viewRay.xz*.31)*depth;
      vec2 bedUV=clamp((bed-pondBounds.xy)/pondBounds.zw*.43+.5,vec2(.001),vec2(.999));
      vec3 grit=texture2D(sediment,bedUV).rgb;
      float lightBand=(.43+.51*gap.x+gap.y*.38);
      float caustic=waterCaustic(bed)*exp(-depth*2.44)*lightBand;
      vec3 bottom=grit*lightBand+vec3(.51,.51,.31)*caustic*.58;
      float opticalDepth=depth/(.51+face*.49);
      vec3 absorption=exp(-opticalDepth*vec3(3.5,1.44,.81));
      vec3 base=bottom*absorption+vec3(.017,.101,.120)*(1.-absorption);
      float littoral=1.-smoothstep(.014,.184,depth);
      float glass=(.12+fresnel*.91+depth*.12)*(1.-littoral*.64);
      vec3 finalColor=mix(base,mirror,glass);
      float waterline=(1.-smoothstep(.019,.061,depth+.012*sin(a+b)))*smoothstep(.007,.019,depth);
      vec2 grain=hashPair(floor(p*48.0));
      float edgeFlicker=.29+.34*grain.x+.37*pow(.5+.5*sin(b+a),3.);
      finalColor+=vec3(.76,.93,.88)*(waterline*edgeFlicker*.13+wake.y*(.68+gap.x*.77));
      vec2 nearStone=(p-pondBounds.xy)/pondBounds.zw*.43+.5;
      float rim=texture2D(shoreContact,nearStone+slopes*.031).r*smoothstep(.008,.027,depth);
      float gleam=.40+.37*face+.18*sin(a+b)*cos(wind);
      finalColor+=vec3(.38,.66,.62)*rim*gleam*(.12+.30*gap.x+wake.y*.81);
      float beads=pow(max(0.,sin(wind+capillary*.17)),9.)*.39+pow(max(0.,cos(capillary)),14.)*.27;
      finalColor+=vec3(1.0,.86,.64)*(sun*(.87+beads*.95)+glints*.19+gap.x*gap.y*.032);
      gl_FragColor=vec4(finalColor,1.);
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

function pondSediment() {
  const size=320,canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d"),image=ctx.createImageData(size,size),noise=seeded(661805);
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    const bands=Math.sin(x*.047+Math.cos(y*.061)*2.1)*9+Math.sin(x*.11+y*.073)*5;
    const silt=bands+Math.sin(y*.23+x*.27+Math.sin(y*.13)*2.0)*3+(noise()-.5)*26;
    image.data[i]=153+silt;
    image.data[i+1]=142+silt;
    image.data[i+2]=108+silt*.72;
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const stones=seeded(951448);
  const colors=[[147,144,114],[115,128,115],[126,128,111],[165,151,119],[118,135,130]];
  const paint=(color,scale,alpha=1)=>`rgba(${color.map(c=>Math.round(c*scale)).join(",")},${alpha})`;
  for(let i=0;i<468;i++){
    const a=stones()*TAU,r=.15+.87*Math.sqrt(stones());
    const x=size*(.5+Math.sin(a)*r*.43),y=size*(.5+Math.cos(a)*r*.43);
    const edge=smooth(.42,.95,r),large=i%18===0;
    const w=(large?11:1.0)+stones()**2*(large?12:6)+edge*3.2;
    const h=w*(.61+stones()*.52),turn=stones()*TAU;
    const palette=colors[i%colors.length];
    ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.scale(w,h);
    ctx.fillStyle=paint(palette,.48,.46);
    ctx.beginPath();ctx.ellipse(.17,.21,1.01,.94,0,0,TAU);ctx.fill();
    const face=ctx.createLinearGradient(-.68,-.84,.76,.92);
    face.addColorStop(0,paint(palette,1.35));face.addColorStop(.34,paint(palette,1.13));
    face.addColorStop(.67,paint(palette,.91));face.addColorStop(1,paint(palette,.58));
    ctx.fillStyle=face;
    ctx.beginPath();ctx.moveTo(-.50,-.88);
    ctx.bezierCurveTo(-.93,-.66,-1.06,-.22,-.94,.24);
    ctx.bezierCurveTo(-.87,.74,-.38,.93,.12,.92);
    ctx.bezierCurveTo(.82,.93,1.02,.55,.97,.04);
    ctx.bezierCurveTo(.96,-.58,.31,-1.04,-.50,-.88);
    ctx.fill();
    if(large){
      ctx.strokeStyle=paint(palette,1.32,.54);ctx.lineWidth=.032;
      ctx.beginPath();ctx.moveTo(-.55,-.47);ctx.lineTo(-.10,-.21);ctx.lineTo(.36,-.31);ctx.lineTo(.67,-.01);ctx.stroke();
    }
    ctx.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

function shoreReeds(root,pond,height,time) {
  const geometry=new T.BufferGeometry(),points=[],angles=[],flex=[],colors=[],indices=[];
  const random=seeded(689271),tonal=new T.Color(),rootShade=new T.Color("#364b31"),tips=new T.Color("#b1ac69");
  const tufts=[[.43,.94],[.66,.97],[1.18,.98],[1.68,1.02],[2.18,.98],[2.70,1.01],
    [3.00,.98],[3.51,1.035],[4.55,.96],[5.44,1.02],[5.87,1.01]];
  for(const [angle,bank] of tufts) {
    const centerX=pond.x+Math.cos(angle)*pond.rx*bank,centerZ=pond.z+Math.sin(angle)*pond.rz*bank;
    const stalks=6+Math.floor(random()*6);
    for(let i=0;i<stalks;i++){
      const x=centerX+(random()-.5)*.38,z=centerZ+(random()-.5)*.38;
      const y=Math.max(level-.078,height(x,z)-.01),reach=.43+random()*.62;
      const facing=angle+random()*2.53-1.12,dx=Math.cos(facing),dz=Math.sin(facing);
      const width=.012+random()*.030,lean=.13+random()*.39,phase=random()*TAU;
      const offset=points.length/3,rows=8;
      for(let row=0;row<=rows;row++){
        const t=row/rows;
        const curl=lean*t*t,px=x+dx*curl,pz=z+dz*curl,py=y+reach*t-.10*t**5;
        const edge=width*(.75+.44*Math.sin(t*PI))*(1-.96*t**1.84);
        const hue=tonal.copy(rootShade).lerp(tips,.08+.62*t+Math.sin(phase)*.12+t*t*.20);
        points.push(px-dz*edge,py,pz+dx*edge,px,py+.014*Math.sin(t*PI),pz,px+dz*edge,py,pz-dx*edge);
        for(let lane=0;lane<3;lane++){
          const dark=lane===1?1.10:lane===0?.84:.95;
          colors.push(hue.r*dark,hue.g*dark,hue.b*dark);angles.push(phase);flex.push(t*t);
        }
        if(row<rows)for(let lane=0;lane<2;lane++){
          const k=offset+row*3+lane;
          indices.push(k,k+1,k+3,k+1,k+4,k+3);
        }
      }
    }
  }
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("phase",new T.Float32BufferAttribute(angles,1));
  geometry.setAttribute("flex",new T.Float32BufferAttribute(flex,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.81});
  material.onBeforeCompile=shader=>{
    shader.uniforms.reedTime=time;
    shader.vertexShader=`uniform float reedTime;attribute float phase,flex;\n`+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      transformed.x+=sin(reedTime*1.24+phase)*flex*.050;
      transformed.z+=cos(reedTime*.94+phase)*flex*.034;`);
  };
  const stand=new T.Mesh(geometry,dappledMaterial(material));
  stand.receiveShadow=true;stand.userData={geometry:true,material:true};root.add(stand);
}

function padGeometry() {
  const points=[],colors=[],uv=[],faces=[];
  const rings=7,slices=48;
  for(let ring=0;ring<=rings;ring++)for(let i=0;i<=slices;i++) {
    const r=Math.max(.001,ring/rings),a=.29+i/slices*(TAU-.58);
    const radius=r*(1+.068*Math.sin(a*7.0)+.049*Math.cos(a*13.));
    const px=Math.sin(a)*radius,pz=Math.cos(a)*radius;
    const curled=Math.cos(a*4.1+r*1.5)*r*r*.046+r**6*.046;
    points.push(px,curled,pz);
    uv.push(.5+px*.45,.5+pz*.45);
    const light=.42+.081*Math.sin(a*3.5)+.043*Math.cos(a*6.)+.17*r;
    colors.push(light*(.64+.23*r),light*.94,light*.33);
    if(i<slices&&ring<rings){
      const k=ring*(slices+1)+i;
      faces.push(k,k+slices+1,k+slices+2,k,k+slices+2,k+1);
    }
  }
  const leaf=new T.BufferGeometry();
  leaf.setAttribute("position",new T.Float32BufferAttribute(points,3));
  leaf.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  leaf.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  leaf.setIndex(faces);leaf.computeVertexNormals();
  return leaf;
}

function waterPetal(){
  const pos=[],uv=[],indices=[];
  const rows=13,columns=8;
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const t=i/rows,u=j/columns,side=u*2-1;
    const width=Math.sin(t*PI)**.79*(.75+.25*t)*.37+.008;
    const bowl=(side*side*.15)*Math.sin(t*PI);
    pos.push(side*width,.18*Math.sin(t*PI*.79)+t*t*.38+bowl,t);
    uv.push(u,t);
    if(i<rows&&j<columns){
      const a=i*(columns+1)+j,b=a+columns+1;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  shape.setIndex(indices);shape.computeVertexNormals();
  return shape;
}

function waterFlowers(root,pond,ripple){
  const petals=waterPetal(),random=seeded(89587),pose=new T.Object3D(),dye=new T.Color();
  const paint=new T.MeshPhysicalMaterial({side:T.DoubleSide,roughness:.67,sheen:.42,sheenColor:"#ffe6ca",sheenRoughness:.70});
  paint.customProgramCacheKey=()=>"dew-water-flowers";
  paint.defines={USE_UV:""};
  paint.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float along=vUv.y,side=abs(vUv.x-.5)*2.;
      float veins=pow(.5+.5*sin(side*30.6+along*4.62+sin(along*6.1)*.76),11.);
      float edge=smoothstep(.63,1.,side)*smoothstep(.37,.95,along);
      vec3 base=vec3(1.18,.83,.58),tip=vec3(.97,.61,.72);
      float satin=.90+veins*.11+.08*sin(along*8.1);
      diffuseColor.rgb*=mix(base,tip,smoothstep(.32,.98,along))*satin;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.03,.73,.86),edge*.57);
    `);
  };
  dappledMaterial(paint);
  const flowers=[[-1.56,-.80,.28],[-1.47,.51,.34],[-1.54,-.11,.16]].map(([dx,dz,size],i)=>{
    const node=joint(root,pond.x+dx,level+.048,pond.z+dz);
    const layers=[[10,1,-.18],[8,.79,-.45],[6,.58,-.68]];
    const bloom=new T.InstancedMesh(petals,paint,24);
    let index=0;
    for(const [count,rise,pitch] of layers)for(let j=0;j<count;j++){
      const a=j/count*TAU+rise*2.4,reach=size*(.92+random()*.16)*rise;
      pose.position.set(Math.sin(a)*size*.11,.065+(1-rise)*size*.34,Math.cos(a)*size*.11);
      pose.rotation.set(pitch+random()*.17,a,(random()-.5)*.15,"YXZ");
      pose.scale.set(reach,reach,reach);pose.updateMatrix();bloom.setMatrixAt(index,pose.matrix);
      bloom.setColorAt(index++,dye.set((i+j)%4===0?"#ebbed1":"#fff3d9"));
    }
    bloom.userData={geometry:i===0,material:i===0};bloom.receiveShadow=true;node.add(bloom);
    put(node,"trunk",0,.019,0,size*.083,.19,size*.08,"#4a6833",{cast:false});
    put(node,"orb",0,.089,0,size*.49,size*.31,size*.45,"#e7a854",{cast:false});
    for(let j=0;j<13;j++){
      const a=j*2.39996,r=size*(.045+j*.011);
      put(node,"orb",Math.cos(a)*r,.105+Math.sin(j*.59)*.012,Math.sin(a)*r,size*.094,size*.11,size*.099,"#ffe095",{cast:false});
    }
    return {node,dx,dz,seed:random()*TAU};
  });
  return (time,still)=>{
    const info=ripple.value,age=time-info.z;
    for(const {node,dx,dz,seed} of flowers){
      const phase=Math.hypot(pond.x+dx-info.x,pond.z+dz-info.y)-age*1.72;
      const swell=still||age<0||age>2.35?0:info.w*Math.exp(-phase*phase*14-age*1.40)*smooth(0,.13,age);
      const drift=still?0:Math.sin(time*1.69+seed);
      node.position.y=level+.048+drift*.009+Math.cos(phase*21)*swell*.19;
      node.rotation.set(drift*.043+swell*.29,seed,drift*.05-swell*.23);
    }
  };
}

function pads(root,pond,ripple) {
  const rand=seeded(14539);
  const geometry=padGeometry();
  const leafMaterial=new T.MeshPhysicalMaterial({side:T.DoubleSide,vertexColors:true,roughness:.59,clearcoat:.26});
  leafMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec2 local=vUv-.5;
      float angle=atan(local.x,local.y),radius=length(local);
      float radial=abs(sin(angle*9.0+radius*6.2*sin(angle*2.0)))*radius;
      float branch=abs(sin(radius*46.+sin(angle*9.0)*2.7));
      float veins=(1.-smoothstep(.002,.009,radial))*.26+(1.-smoothstep(.013,.15,branch))*.078;
      diffuseColor.rgb*=.79+veins+.29*smoothstep(.23,.48,radius);`);
  };
  leafMaterial.defines={USE_UV:""};
  dappledMaterial(leafMaterial);
  const droplet=new T.MeshPhysicalMaterial({color:"#a8dfd1",roughness:.095,clearcoat:1,metalness:.14});
  const leaves=[];
  for(const [i,[dx,dz,size]] of [[-.85,.38,.41],[-.31,.61,.25],[-.91,1.68,.43],[-1.38,1.45,.26],[-.23,1.43,.31],
    [.85,-.54,.36],[1.33,.039,.29],[1.74,-.31,.19],[1.09,1.38,.38],[1.74,1.19,.25],[-1.20,-.10,.25],[.46,1.70,.24],[-1.02,-.84,.21]].entries()) {
    const node=joint(root,pond.x+dx,level+.024,pond.z+dz);
    const leaf=new T.Mesh(geometry,leafMaterial);
    leaf.scale.set(size,size,size*.93);leaf.receiveShadow=true;
    leaf.userData.geometry=i===0;leaf.userData.material=i===0;node.add(leaf);
    for(let j=0;j<2;j++){
      const x=(rand()-.5)*size*1.12,z=(rand()-.5)*size*.98,s=.033+rand()*.069;
      const drop=put(node,"orb",x,.023,z,s,s*.65,s*.91,droplet,{cast:false});
      drop.userData.material=i===0&&j===0;
      put(node,"orb",x-s*.23,.023+s*.24,z-s*.16,s*.21,s*.14,s*.20,"#e4f8ec",{cast:false});
    }
    leaves.push({node,turn:rand()*TAU,seed:rand()*TAU});
  }
  return (time,still)=>{
    const age=time-ripple.value.z;
    for(const {node,turn,seed} of leaves){
      const tilt=still?0:Math.sin(time*1.7+seed);
      const dx=node.position.x-ripple.value.x,dz=node.position.z-ripple.value.y,distance=Math.hypot(dx,dz);
      const phase=distance-age*1.72;
      const wave=still||age<0||age>2.35?0:ripple.value.w*Math.exp(-phase*phase*14-age*1.40)*smooth(0,.13,age);
      node.position.y=level+.026+tilt*.012+Math.cos(phase*21)*wave*.24;
      node.rotation.set(tilt*.033+dz*wave*.28,turn,(still?0:Math.cos(time*1.24+seed)*.043)-dx*wave*.28);
    }
  };
}

export function dewPond(root,pond,height,tiles) {
  const sediment=pondSediment();
  const mesh=new Reflector(basinSurface(pond,height),{textureWidth:640,textureHeight:448,multisample:0,clipBias:.0028,shader:waterShader});
  mesh.position.set(pond.x,level,pond.z);
  mesh.rotation.x=-PI/2;
  Object.assign(mesh.material.uniforms,dewLightUniforms());
  mesh.material.fog=true;
  mesh.material.polygonOffset=true;
  mesh.material.polygonOffsetFactor=-2;
  mesh.userData.geometry=true;
  root.add(mesh);
  const renderReflection=mesh.onBeforeRender.bind(mesh);
  const {time,reflecting,ripple,pondBounds}=mesh.material.uniforms;
  const shore=dewShore(root,pond,height,tiles,time,level);
  mesh.material.uniforms.sediment.value=sediment;
  mesh.material.uniforms.shoreContact.value=shore.water;
  pondBounds.value.set(pond.x,pond.z,pond.rx,pond.rz);
  const swaying=pads(root,pond,ripple);
  const blooming=waterFlowers(root,pond,ripple);
  shoreReeds(root,pond,height,time);
  let mode="auto",resolution=1,draws=0,pulses=0;
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    const enabled=mode!=="light"&&resolution>.78&&renderer.extensions.has("EXT_color_buffer_float");
    reflecting.value=Number(enabled);
    if(enabled&&draws++%(mode==="high"?2:4)===0)renderReflection(renderer,scene,camera);
  };
  return {
    time,
    report(){return {reflection:Boolean(reflecting.value),ripples:pulses,rippleActive:ripple.value.w>0&&time.value>=ripple.value.z&&time.value-ripple.value.z<2.35,
      shoreStones:shore.count,shoreFerns:shore.ferns};},
    update(quality,scale,frame) {
      mode=quality;resolution=scale;
      swaying(time.value,frame.still);blooming(time.value,frame.still);
    },
    contact(point,clock,strength) {
      const dx=point[0]-pond.x,dz=point[2]-pond.z;
      const radius=Math.hypot(dx/pond.rx,dz/pond.rz);
      const reach=1-smooth(.91,1.86,radius);
      if(reach<.04)return;
      let offset=Math.min(1,.92/Math.max(.01,radius));
      while(offset>.04&&height(pond.x+dx*offset,pond.z+dz*offset)>level-.044)offset*=.91;
      ripple.value.set(pond.x+dx*offset,pond.z+dz*offset,clock,.33*reach*strength);
      pulses++;
    },
    dispose() {mesh.dispose();sediment.dispose();shore.dispose();}
  };
}
