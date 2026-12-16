import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { PI, TAU, clamp, joint, put, smooth } from "./visual.mjs";
import { dappledMaterial, dewLightGLSL, dewLightUniforms } from "./dew-light.mjs";

const level=-.115;

function basinSurface(pond,height) {
  const positions=[],uv=[],depths=[],indices=[];
  const slices=84,rings=22;
  for(let i=0;i<=rings;i++)for(let j=0;j<=slices;j++) {
    const a=j/slices*TAU,spread=i/rings*1.12;
    const roughness=1+.021*Math.sin(a*5)+.015*Math.cos(a*7);
    const px=Math.cos(a)*spread*roughness,pz=Math.sin(a)*spread*roughness;
    positions.push(px*pond.rx,-pz*pond.rz,0);
    uv.push(px*.5+.5,pz*.5+.5);
    depths.push(clamp(level-height(pond.x+px*pond.rx,pond.z+pz*pond.rz),0,.91));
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
    ripple:{value:new T.Vector4(0,0,-8,0)}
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
    uniform sampler2D tDiffuse;
    varying vec3 worldPoint;
    varying vec4 reflected;
    varying float depth;

    vec2 hashPair(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      return fract((q.xx+q.yz)*q.zy);
    }
    float bedstones(vec2 p){
      vec2 cell=floor(p),at=fract(p);
      float nearest=2.,weight=.3;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
        vec2 edge=vec2(float(x),float(y)),seed=hashPair(cell+edge);
        vec2 d=edge+.18+seed*.64-at;
        float dist=dot(d,d);
        if(dist<nearest){nearest=dist;weight=seed.x;}
      }
      return (1.-smoothstep(.082,.35,nearest))*(.28+weight*.42);
    }
    vec2 ringSlope(vec2 p,vec2 center,float radius,float strength) {
      vec2 offset=p-center;
      float distanceToCenter=length(offset),position=distanceToCenter-radius;
      float wave=sin(position*22.)*exp(-position*position*7.);
      return offset/max(.12,distanceToCenter)*wave*strength;
    }
    void main(){
      vec2 p=worldPoint.xz;
      vec3 viewRay=normalize(cameraPosition-worldPoint);
      float a=p.x*2.44+p.y*3.72+time*.76,b=p.x*3.56-p.y*5.79-time*1.02;
      float c=p.x*8.64+p.y*2.24+time*.83+cos(a)*.46;
      vec2 slopes=vec2(.035*cos(a)+.024*cos(b)+.008*cos(c),.055*cos(a)-.038*cos(b)+.012*sin(c));
      float life=max(0.,time-ripple.z);
      slopes+=ringSlope(p,ripple.xy,life*1.42,ripple.w*exp(-life*1.32)*smoothstep(.0,.12,life));
      vec3 normal=normalize(vec3(slopes.x,1.,slopes.y));
      vec3 mirrorRay=reflect(-viewRay,normal);
      float fresnel=pow(1.-max(0.,dot(normal,viewRay)),3.6);
      vec2 gap=dewOpenings(worldPoint);
      float sunshine=pow(max(0.,dot(mirrorRay,dewSunDirection)),44.)*mix(.35,1.0,gap.x);
      float sky=smoothstep(.02,.79,mirrorRay.y);
      float branches=smoothstep(-.13,.38,sin(mirrorRay.x*19.4+mirrorRay.z*6.7+sin(mirrorRay.z*14.3)*1.23));
      float skyScatter=(.38+sky*.42)*(.75+branches*.25);
      vec3 mirror=mix(vec3(.053,.143,.155),vec3(.40,.57,.68),skyScatter);
      if(reflecting>.5){
        vec2 samplePoint=reflected.xy/reflected.w+slopes*vec2(.032,.051);
        vec3 actual=texture2D(tDiffuse,clamp(samplePoint,vec2(.004),vec2(.996))).rgb;
        mirror=mix(mirror,actual*vec3(.84,.97,1.05),.88);
      }
      vec2 refraction=slopes*.43-viewRay.xz*depth*.34;
      vec2 bed=p+refraction;
      float stones=bedstones(bed*8.8);
      float focus=abs(sin(bed.x*9.6+sin(bed.y*8.2+time*.58)*1.8+time*.54));
      focus=min(focus,abs(sin(bed.y*10.6+sin(bed.x*7.9-time*.62)*1.7-time*.42)));
      float caustic=(1.-smoothstep(.006,.134,focus))*.46*exp(-depth*3.1);
      vec3 sand=mix(vec3(.138,.170,.095),vec3(.31,.37,.204),stones+caustic);
      vec3 absorption=exp(-depth*vec3(5.8,2.06,1.24));
      vec3 base=sand*absorption+vec3(.023,.146,.159)*(1.-absorption);
      float littoral=(1.-smoothstep(.009,.079,depth))*.64;
      vec3 finalColor=mix(base,mirror,(.21+fresnel*.71)*(1.-littoral));
      finalColor+=vec3(1.0,.83,.53)*(sunshine*.76+gap.x*gap.y*.084)+vec3(.25,.40,.45)*max(0.,cos(c))*.017;
      gl_FragColor=vec4(finalColor,1.);
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

function padGeometry() {
  const points=[0,-.009,0],colors=[.42,.51,.20],uv=[.5,.5],faces=[];
  for(let i=0;i<=36;i++) {
    const a=.20+i/36*(TAU-.42);
    const radius=1+.049*Math.sin(a*8.3)+.037*Math.cos(a*13.);
    const px=Math.sin(a)*radius,pz=Math.cos(a)*radius;
    points.push(px,.031+Math.sin(a*4.2)*.041,pz);
    uv.push(.5+px*.47,.5+pz*.47);
    const light=.55+.083*Math.sin(a*3.5)+.043*Math.cos(a*6.);
    colors.push(light*.67,light*.89,light*.38);
    if(i<36)faces.push(0,i+1,i+2);
  }
  const leaf=new T.BufferGeometry();
  leaf.setAttribute("position",new T.Float32BufferAttribute(points,3));
  leaf.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  leaf.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  leaf.setIndex(faces);leaf.computeVertexNormals();
  return leaf;
}

function pads(root,pond,rand) {
  const geometry=padGeometry();
  const leafMaterial=new T.MeshPhysicalMaterial({side:T.DoubleSide,vertexColors:true,roughness:.59,clearcoat:.26});
  leafMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec2 local=vUv-.5;
      float angle=atan(local.x,local.y);
      float vein=(1.-smoothstep(.024,.086,abs(sin(angle*8.+length(local)*19.))));
      diffuseColor.rgb*=.92+vein*.28;`);
  };
  leafMaterial.defines={USE_UV:""};
  dappledMaterial(leafMaterial);
  const droplet=new T.MeshPhysicalMaterial({color:"#98d9d6",roughness:.12,clearcoat:1,metalness:.06});
  const leaves=[];
  for(const [i,[dx,dz,size]] of [[-.73,1.02,.33],[-1.10,.78,.18],[.73,-.54,.32],[1.17,.04,.24],[1.7,-.31,.22],
    [.92,1.36,.21],[-1.02,-.84,.23],[.44,1.60,.18]].entries()) {
    const node=joint(root,pond.x+dx,level+.021,pond.z+dz);
    const leaf=new T.Mesh(geometry,leafMaterial);
    leaf.scale.set(size,size,size*.93);leaf.receiveShadow=true;
    leaf.userData.geometry=i===0;leaf.userData.material=i===0;node.add(leaf);
    for(let j=0;j<2;j++){
      const x=(rand()-.5)*size*1.12,z=(rand()-.5)*size*.98,s=.025+rand()*.018;
      const drop=put(node,"orb",x,.020,z,s,s*.60,s*.91,droplet,{cast:false});
      drop.userData.material=i===0&&j===0;
      put(node,"orb",x-.003,.030,z-.003,s*.23,s*.18,s*.23,"#def5de",{cast:false});
    }
    leaves.push({node,turn:rand()*TAU,seed:rand()*TAU});
  }
  return (time,still)=>{
    for(const {node,turn,seed} of leaves){
      const tilt=still?0:Math.sin(time*1.7+seed);
      node.position.y=level+.021+tilt*.012;
      node.rotation.set(tilt*.032,turn,still?0:Math.cos(time*1.24+seed)*.037);
    }
  };
}

export function dewPond(root,pond,height,rand) {
  const mesh=new Reflector(basinSurface(pond,height),{textureWidth:576,textureHeight:384,multisample:0,clipBias:.0028,shader:waterShader});
  mesh.position.set(pond.x,level,pond.z);
  mesh.rotation.x=-PI/2;
  Object.assign(mesh.material.uniforms,dewLightUniforms());
  mesh.material.fog=true;
  mesh.material.polygonOffset=true;
  mesh.material.polygonOffsetFactor=-2;
  mesh.userData.geometry=true;
  root.add(mesh);
  const renderReflection=mesh.onBeforeRender.bind(mesh);
  const {time,reflecting,ripple}=mesh.material.uniforms;
  const swaying=pads(root,pond,rand);
  let mode="auto",resolution=1,draws=0,pulses=0;
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    const enabled=mode!=="light"&&resolution>.78&&renderer.extensions.has("EXT_color_buffer_float");
    reflecting.value=Number(enabled);
    if(enabled&&draws++%(mode==="high"?2:4)===0)renderReflection(renderer,scene,camera);
  };
  return {
    time,
    report(){return {reflection:Boolean(reflecting.value),ripples:pulses};},
    update(quality,scale,frame) {mode=quality;resolution=scale;swaying(time.value,frame.still);},
    contact(point,clock,strength) {
      const dx=point[0]-pond.x,dz=point[2]-pond.z;
      const radius=Math.hypot(dx/pond.rx,dz/pond.rz);
      const reach=1-smooth(.91,1.86,radius);
      if(reach<.04)return;
      const offset=Math.min(1,.89/Math.max(.01,radius));
      ripple.value.set(pond.x+dx*offset,pond.z+dz*offset,clock,.27*reach*strength);
      pulses++;
    },
    dispose() {mesh.dispose();}
  };
}
