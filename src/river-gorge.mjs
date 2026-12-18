import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { PI, TAU, batches, seeded, smooth } from "./visual.mjs";
import { forestTextures } from "./dew-forest.mjs";

function cliffShape() {
  const mesh=new T.IcosahedronGeometry(1,3),p=mesh.attributes.position;
  const low=new T.Color("#59696f"),high=new T.Color("#b2aa91"),tone=new T.Color(),colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const faults=Math.sin(y*12.3+x*3.3+z*3.7)*.068;
    const spread=1+.157*Math.sin(x*6.4+y*4.1)*Math.cos(z*6.81)+.066*Math.cos(z*12-y*7);
    p.setXYZ(i,x*spread+faults,Math.max(-.61,y*spread),z*spread+faults);
    tone.copy(low).lerp(high,.53+Math.sin(x*7+y*9+z*12)*.31);
    colors.push(tone.r,tone.g,tone.b);
  }
  mesh.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  mesh.computeVertexNormals();
  const n=mesh.attributes.normal,r=new T.Vector3(),f=new T.Vector3();
  for(let i=0;i<n.count;i++){
    r.fromBufferAttribute(p,i).normalize();
    f.fromBufferAttribute(n,i).lerp(r,.55).normalize();
    n.setXYZ(i,f.x,f.y,f.z);
  }
  return mesh;
}

function wetStone() {
  const {stone,moss}=forestTextures();
  const material=new T.MeshStandardMaterial({roughness:.84,vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.slate={value:stone};shader.uniforms.lichen={value:moss};
    shader.vertexShader="varying vec3 bluffPosition;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
      bluffPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader="varying vec3 bluffPosition;uniform sampler2D slate,lichen;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec3 p=bluffPosition;
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      vec3 a=pow(abs(n),vec3(3.));a/=max(.01,a.x+a.y+a.z);
      vec3 c=texture2D(slate,p.zy*.77).rgb*a.x+texture2D(slate,p.xz*.77).rgb*a.y+texture2D(slate,p.xy*.77).rgb*a.z;
      float slide=sin(p.x*3.61+p.z*2.98+p.y*9.14);
      float cracks=smoothstep(.028,.14,abs(fract(p.y*1.51+sin(p.x*2.19+p.z*.79)*.17)-.50));
      vec3 mossColor=texture2D(lichen,p.xz*.72+p.y*vec2(.4,.31)).rgb;
      float streamDistance=min(length((p.xz-vec2(-4.37,-20.3))*vec2(.41,.56)),
        length((p.xz-vec2(6.28,-13.18))*vec2(.40,.52)));
      float wet=(1.-smoothstep(.38,1.43,streamDistance))*(.37+.40*cracks);
      diffuseColor.rgb=mix(diffuseColor.rgb*.71,c*vec3(1.04,1.12,1.19),.83)*mix(.65,1.05,cracks);
      diffuseColor.rgb=mix(diffuseColor.rgb,mossColor*1.36,smoothstep(.16,.84,max(0.,n.y))*smoothstep(-.36,.71,slide)*.72);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.61,.76,.84),wet);`)
      .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.29,wet*.74);`);
  };
  return material;
}

function instances(root,shape,material,entries,shadows=true) {
  const parts=new T.InstancedMesh(shape,material,entries.length),pose=new T.Object3D(),tint=new T.Color();
  for(let i=0;i<entries.length;i++){
    const [x,y,z,w,h,d,angle,pitch,lean,color]=entries[i];
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(pitch,angle,lean);pose.updateMatrix();
    parts.setMatrixAt(i,pose.matrix);parts.setColorAt(i,tint.set(color));
  }
  parts.castShadow=shadows;parts.receiveShadow=true;parts.computeBoundingSphere();
  parts.userData={geometry:true,material:true};root.add(parts);
  return parts;
}

export function gorgeStone(root,parts){
  return instances(root,cliffShape(),wetStone(),parts);
}

function boulders(root,heightAt,rand) {
  const parts=[];
  const tones=["#a9b6b7","#76868b","#889a9b","#8f8b78"];
  const ridge=[[-14.5,-22.5,2.13],[-12.9,-23.7,2.55],[-10.8,-23.4,1.87],[-8.87,-25.1,2.78],[-7.42,-23.7,2.43],
    [-2.38,-24.45,1.97],[1.56,-23.2,2.42],[3.21,-24.84,2.60],[6.23,-24.7,2.59],[8.96,-23.1,2.26],
    [-14.12,-17.0,2.06],[-12.76,-16.4,1.72],[3.95,-15.9,1.57],[5.79,-16.7,2.02],[7.62,-16.83,2.35],
    [9.39,-15.71,2.03],[10.34,-13.96,1.48],[-14.6,-9.71,1.34],[-11.1,-13.9,1.13],[-8.94,-10.52,.76]];
  for(let i=0;i<ridge.length;i++){
    const [x,z,s]=ridge[i],base=heightAt(x,z);
    parts.push([x,base+s*.40,z,s*(.80+rand()*.29),s*1.45,s*(.71+rand()*.33),rand()*TAU,
      (rand()-.50)*.25,(rand()-.50)*.24,tones[i%4]]);
    for(let j=0;j<5;j++){
      const px=x+(rand()-.50)*s*2.06,pz=z+rand()*s*1.48;
      const y=heightAt(px,pz),b=s*(.24+rand()*.38);
      parts.push([px,y+b*.22,pz,b*1.36,b*.67,b,rand()*TAU,rand()*.20,rand()*.42,tones[j%4]]);
    }
  }
  for(const [x,z,y,w,h] of [[-4.44,-23.34,3.68,2.01,1.30],[-5.92,-22.92,2.06,.98,2.05],
    [-2.62,-22.8,1.88,1.10,1.94],[6.77,-15.91,4.22,1.78,1.37],
    [4.44,-15.14,1.63,1.12,1.75],[8.12,-15.21,1.22,1.12,1.72],[7.97,-14.07,.21,1.01,.53]]) {
    parts.push([x,heightAt(x,z)+y,z,w,h,.97,rand()*TAU,.10,.22,"#8d9c9c"]);
  }
  gorgeStone(root,parts);
}

function pineNeedles() {
  const points=[],indices=[],colors=[],color=new T.Color(),rand=seeded(47102);
  const base=new T.Color("#1d362f"),tip=new T.Color("#92a170");
  for(let i=0;i<31;i++){
    const a=i*2.399,x=Math.sin(a)*(.23+rand()*.22),z=Math.cos(a)*(.23+rand()*.22),w=.044+rand()*.078;
    const y=(rand()-.50)*.39,spread=.17+rand()*.34,k=points.length/3;
    points.push(x*.08,y,z*.08,x-Math.cos(a)*w,y+spread*.36,z+Math.sin(a)*w,
      x*1.55,y+spread,z*1.55,x+Math.cos(a)*w,y+spread*.39,z-Math.sin(a)*w,x,y+spread*.39,z);
    for(const t of [.08,.61,.96,.43,.62]){color.copy(base).lerp(tip,t);colors.push(color.r,color.g,color.b);}
    indices.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4);
  }
  const needles=new T.BufferGeometry();
  needles.setAttribute("position",new T.Float32BufferAttribute(points,3));
  needles.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  needles.setIndex(indices);needles.computeVertexNormals();
  return needles;
}

function conifers(root,heightAt,rand) {
  const trunks=[],crowns=[],positions=[[-12.9,-20.8],[-10.84,-19.0],[-9.70,-25.3],[-7.88,-28.52],[-13.1,-26.8],
    [-4.57,-28.62],[-2.62,-28.6],[2.41,-22.47],[3.18,-26.33],[4.82,-25.69],[6.35,-26.04],[8.62,-24.95],
    [-11.35,-11.29],[-12.78,-11.21],[-13.46,-13.64],[8.45,-16.91],[9.91,-17.33]];
  const bark=new T.MeshStandardMaterial({map:forestTextures().bark,roughness:.96});
  const pine=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,color:"#f4f3d4",roughness:.86});
  for(const [x,z] of positions){
    const h=heightAt(x,z),size=2.75+rand()*2.96;
    trunks.push([x,h+size*.46,z,size*.061,size,.062*size,rand()*TAU,rand()*.082,(rand()-.50)*.11,"#7e8979"]);
    for(let tier=0;tier<7;tier++){
      const u=tier/6,y=h+size*(.276+u*.62),radius=size*(.31-u*.24);
      for(let j=0;j<12;j++){
        const a=j*2.399+tier*.43;
        const r=radius*(.20+Math.sqrt(rand())*.62),s=radius*(.58+rand()*.56);
        crowns.push([x+Math.cos(a)*r,y+(rand()-.50)*.19,z+Math.sin(a)*r,s*.80,s*.57,s,
          -a,rand()*.66-.41,rand()*.35,j%3?"#83987a":"#a8ad85"]);
      }
    }
  }
  instances(root,new T.CylinderGeometry(.34,1.,1.0,11,5),bark,trunks);
  instances(root,pineNeedles(),pine,crowns);
}

function fallingWater(root,course,time,scale,filament=false) {
  const points=[],coords=[],indices=[];
  const path=new T.CatmullRomCurve3(course.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const rows=44,columns=18;
  for(let i=0;i<=rows;i++){
    const t=i/rows,mid=path.getPoint(t);
    const spread=scale*(.51+Math.sin(t*PI*.97)*.23+smooth(.65,1,t)*.53);
    for(let j=0;j<=columns;j++){
      const u=j/columns;
      const edge=(u-.5)*2;
      const billow=(Math.cos(edge*2.65)*.20+.05*Math.sin(u*51+t*10))*scale*Math.sin(t*PI*.86);
      points.push(mid.x+edge*spread,mid.y+(t>.72?.11*Math.sin(edge*3.4)*(t-.72):0),mid.z+billow);
      coords.push(u,t);
      const k=i*(columns+1)+j;
      if(i<rows&&j<columns)indices.push(k,k+1,k+columns+1,k+1,k+columns+2,k+columns+1);
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geom.setAttribute("uv",new T.Float32BufferAttribute(coords,2));
  geom.setIndex(indices);geom.computeVertexNormals();
  const water=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{time,filament:{value:Number(filament)}},vertexShader:`varying vec2 cascade;varying vec3 waterNormal,waterPoint;
      uniform float time;
      void main(){cascade=uv;waterNormal=normalize(mat3(modelMatrix)*normal);
        vec3 puff=position;float parts=sin(uv.x*32.+uv.y*11.-time*6.7);
        puff.z+=parts*.062*sin(uv.y*3.14);
        waterPoint=(modelMatrix*vec4(puff,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(waterPoint,1.);
      }`,
    fragmentShader:`uniform float time,filament;varying vec2 cascade;varying vec3 waterNormal,waterPoint;
      float hash(vec2 p){return fract(sin(dot(p,vec2(173.3,61.8)))*43758.54);}
      float sprayNoise(vec2 p){
        vec2 base=floor(p),q=fract(p);q=q*q*(3.-2.*q);
        return mix(mix(hash(base),hash(base+vec2(1.,0.)),q.x),mix(hash(base+vec2(0.,1.)),hash(base+1.),q.x),q.y);
      }
      void main(){
        vec2 q=cascade;
        float flow=q.y-time*(.63+.40*q.y);
        float slow=sprayNoise(vec2(q.x*11.,flow*4.8));
        float channel=q.x+.018*sin(q.y*19.-time*3.12)+.028*(slow-.5);
        float drops=sprayNoise(vec2(channel*63.,flow*23.));
        float veins=sprayNoise(vec2(channel*23.,flow*7.1));
        float foam=smoothstep(.45,.91,drops*.38+veins*.44+slow*.29);
        float ribbon=smoothstep(.23,.78,sprayNoise(vec2(channel*28.,flow*3.)));
        float taper=smoothstep(.008,.124+.05*slow,q.x)*(1.-smoothstep(.86-.05*slow,.99,q.x));
        float rim=pow(1.-clamp(abs(dot(normalize(waterNormal),normalize(cameraPosition-waterPoint))),0.,1.),3.4);
        vec3 c=mix(vec3(.035,.17,.21),vec3(.25,.61,.66),.20+foam*.50+ribbon*.19);
        float white=clamp(foam*.88+rim*.37+smoothstep(.72,.98,q.y)*(.21+.37*drops),0.,1.);
        c=mix(c,vec3(.78,.96,.95),white);
        float neck=smoothstep(.00,.21,q.y);
        float alpha=taper*(.41+ribbon*.22+white*.37)*(1.-.59*smoothstep(.93,1.,q.y))*(.77+neck*.23);
        gl_FragColor=vec4(c,alpha*(1.-filament*.20));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sheet=new T.Mesh(geom,water);sheet.userData={geometry:true,material:true};root.add(sheet);
}

function cascadePool(root,x,y,z,rx,rz,splashX,splashZ,time) {
  const span=104,rings=12,points=[],uv=[],index=[];
  for(let row=0;row<=rings;row++)for(let i=0;i<=span;i++) {
    const t=row/rings,a=i/span*TAU;
    const ripple=1+.086*Math.cos(a*3+.25)+.054*Math.sin(a*6-1)+.023*Math.sin(a*11);
    points.push(Math.sin(a)*rx*ripple*t,-Math.cos(a)*rz*ripple*t,0);uv.push(t,i/span);
    if(row<rings&&i<span){const k=row*(span+1)+i;index.push(k,k+span+1,k+1,k+1,k+span+1,k+span+2);}
  }
  const shape=new T.BufferGeometry();shape.setAttribute("position",new T.Float32BufferAttribute(points,3));
  shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));shape.setIndex(index);
  const shader={
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},
      time:{value:0},reflecting:{value:0},splash:{value:new T.Vector2(splashX,splashZ)},
      surge:{value:new T.Vector4(-16,-13,-10,0)}}]),
    vertexShader:`#include <fog_pars_vertex>
      varying vec3 p;varying float edge;varying vec4 reflected;uniform mat4 textureMatrix;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;edge=uv.x;
        reflected=textureMatrix*vec4(position,1.);
        vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`#include <fog_pars_fragment>
      uniform float time,reflecting;uniform vec2 splash;uniform vec4 surge;uniform sampler2D tDiffuse;
      varying vec3 p;varying float edge;varying vec4 reflected;
      vec2 pebbleSeed(vec2 cell){
        vec3 hash=fract(vec3(cell.xyx)*vec3(.1031,.1137,.1274));
        hash+=dot(hash,hash.yzx+19.19);
        return fract((hash.xx+hash.yz)*hash.zy);
      }
      vec3 streamBed(vec2 stone){
        vec2 tile=floor(stone),local=fract(stone);
        float first=3.,variation=.5;
        for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
          vec2 offset=vec2(float(x),float(y));
          vec2 jitter=pebbleSeed(tile+offset);
          float d=length((offset+.18+jitter*.68-local)*vec2(1.,1.24));
          if(d<first){first=d;variation=jitter.x;}
        }
        return mix(vec3(.060,.103,.087),mix(vec3(.133,.191,.177),vec3(.437,.388,.291),variation),
          1.-smoothstep(.26,.56,first));
      }
      void main(){
        vec2 xz=p.xz-splash;
        float distanceFromFall=length(xz);
        float oscillation=distanceFromFall*15.-time*8.5+.32*cos(xz.x*4.1);
        float fallRipple=sin(oscillation)*exp(-distanceFromFall*.61);
        float wind=sin(p.x*4.9+p.z*3.6+1.8*cos(p.z*2.4-time*.78)-time*2.75);
        float surface=cos(p.x*8.-p.z*6.4+wind*.64+time*3.1);
        float age=max(0.,time-surge.z);
        vec2 delta=p.xz-surge.xy;
        float radius=length(delta),front=radius-age*2.81;
        float wake=exp(-front*front*17.)*sin(front*26.)*surge.w*exp(-age*1.36)*smoothstep(.02,.09,age);
        vec2 slopes=vec2(.031*wind+.085*fallRipple,.037*surface-.081*fallRipple)+delta/max(.1,radius)*wake*.24;
        vec3 n=normalize(vec3(slopes.x,1.,slopes.y));
        vec3 view=normalize(cameraPosition-p);
        float face=clamp(dot(n,view),0.,1.);
        float deep=(1.-smoothstep(.12,1.,edge))*.79+.041;
        float fresnel=pow(1.-face,4.);
        float glare=pow(max(0.,dot(reflect(-view,n),normalize(vec3(.30,.75,-.59)))),30.);
        vec2 bed=p.xz+(slopes*.7-view.xz*.39)*deep;
        vec3 stone=streamBed(bed*4.8);
        vec2 q=bed*vec2(9.7,11.2)+slopes.yx*7.6;
        float lightLine=1.-smoothstep(.042,.19,min(abs(sin(q.x+.43*sin(q.y))),abs(sin(q.y-.38*sin(q.x)))));
        vec3 caustic=vec3(.48,.67,.48)*lightLine*exp(-deep*3.8)*(.16+max(0.,wind)*.21);
        vec3 absorption=exp(-deep/(.46+face*.54)*vec3(3.3,1.66,.83));
        vec3 water=(stone+caustic)*absorption+vec3(.016,.141,.154)*(1.-absorption);
        vec3 sky=vec3(.19,.42,.49);
        if(reflecting>.5){
          vec2 refUV=reflected.xy/reflected.w+slopes*vec2(.057,.074);
          sky=mix(sky,texture2D(tDiffuse,clamp(refUV,.004,.996)).rgb*vec3(.86,.99,1.08),.91);
        }
        water=mix(water,sky,(.14+fresnel*.76)*(.62+deep*.36));
        float drift=max(0.,cos(oscillation))*max(0.,wind*.58+surface*.42);
        float froth=(1.-smoothstep(.11,1.25,distanceFromFall))*clamp(.38+drift*.45+surface*.16,0.,1.);
        float shore=smoothstep(.94,.98,edge+.015*wind)*(1.-smoothstep(.984,1.,edge))*pow(max(0.,surface*.62+.33),4.);
        water+=vec3(.67,.85,.79)*(glare*.37+froth*.52+shore*.16+max(0.,fallRipple)*.047+max(0.,wake)*.41);
        gl_FragColor=vec4(water,1.);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`};
  const pool=new Reflector(shape,{clipBias:.0031,textureWidth:512,textureHeight:322,multisample:0,shader});
  pool.position.set(x,y,z);pool.rotation.x=-PI/2;
  pool.material.fog=true;pool.material.side=T.DoubleSide;pool.material.polygonOffset=true;pool.material.polygonOffsetFactor=-2;
  pool.material.uniforms.time=time;
  pool.userData.geometry=true;root.add(pool);
  return pool;
}

function riverBank(root,heightAt,random) {
  const {add,flush}=batches(root),stones=[];
  for(const [x,z,rx,rz] of [[-4.37,-19.54,2.95,1.95],[6.28,-11.80,3.28,2.15]]) {
    for(let i=0;i<25;i++) {
      const a=(i+random()*.35)/25*TAU,px=x+Math.sin(a)*rx,pz=z+Math.cos(a)*rz;
      const height=heightAt(px,pz),size=.24+random()*.64;
      const lip=.26+(1-smooth(-.28,.52,Math.cos(a)))*.27;
      stones.push([px,height+size*.12,pz,size*1.00,size*lip,size*.86,a,random()*.23,random()*.17,i%4?"#6b8480":"#9eaa8d"]);
      for(let j=0;j<3;j++){
        const reach=.16+random()*.49,edge=a+.44*j,size=.047+random()*.15;
        const sx=px+Math.sin(edge)*reach,sz=pz+Math.cos(edge)*reach;
        stones.push([sx,heightAt(sx,sz)+size*.17,sz,size*1.17,size*.62,size*.79,edge,.17,random()*.31,"#728b88"]);
      }
      if(i%2===0)for(let j=0;j<5;j++) {
        const u=j*2.399,reach=.23+random()*.42;
        add("dart",px+Math.sin(u)*.22,height+.13,pz+Math.cos(u)*.22,.26,reach,.63,j%2?"#708f57":"#a4ac74",
          {finish:"herb",turn:u,pitch:.28,shadow:false});
      }
    }
  }
  flush();
  instances(root,cliffShape(),wetStone(),stones,false);
}

function plungeTerrace(root,heightAt,time,splash) {
  const random=seeded(93161),positions=[],uv=[],colors=[],indices=[];
  const slate=new T.Color(),palette=["#6c8178","#879883","#7a9190","#647b73","#768775"];
  for(let row=0;row<12;row++)for(let col=0;col<19;col++){
    const x=-5.47+(col-9+(row%2)*.44)*.61+(random()-.5)*.22;
    const z=-14.28+(row-5)*.64+(random()-.5)*.21;
    const rim=Math.hypot((x+5.22)*.27,(z+14.00)*.31);
    if(rim>.89+random()*.25||random()<.11+(1-smooth(.24,.74,rim))*.38)continue;
    const low=-.021+random()*.014,high=.020+random()*.030;
    const width=.27+random()*.041,depth=.28+random()*.035;
    const outline=[[-.91,-.65],[-.80,.71],[-.48,.94],[.66,.81],[.99,.42],[.78,-.68],[.43,-.93],[-.58,-.91]]
      .map(([x,z])=>[x*width+(random()-.49)*.066,z*depth+(random()-.48)*.067]);
    const offset=positions.length/3;
    slate.set(palette[(row+col+Math.floor(random()*5))%palette.length]).multiplyScalar(.85+random()*.36);
    for(const [wrap,bump] of [[1,low],[.86,high]])for(const [dx,dz] of outline){
      const px=x+dx*wrap,pz=z+dz*wrap;
      positions.push(px,heightAt(px,pz)+bump,pz);uv.push(px,pz);
      colors.push(slate.r,slate.g,slate.b);
    }
    positions.push(x,heightAt(x,z)+high+.003,z);uv.push(x,z);colors.push(slate.r,slate.g,slate.b);
    for(let i=0;i<8;i++){
      const a=offset+i,b=offset+(i+1)%8;
      indices.push(a,a+8,b,a+8,b+8,b,offset+16,a+8,b+8);
    }
  }
  const slab=new T.BufferGeometry();
  slab.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  slab.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  slab.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  slab.setIndex(indices);slab.computeVertexNormals();
  const {stone,moss}=forestTextures(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide});
  material.customProgramCacheKey=()=>"spring-terrace";
  material.onBeforeCompile=shader=>{
    shader.uniforms.waterfallTime=time;
    shader.uniforms.splash=splash;
    shader.uniforms.grit={value:stone};shader.uniforms.growth={value:moss};
    shader.vertexShader="varying vec2 shore;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nshore=uv;");
    shader.fragmentShader=`varying vec2 shore;uniform sampler2D grit,growth;
      uniform float waterfallTime;uniform vec4 splash;
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=shore;
      vec3 ground=texture2D(grit,p*.91).rgb,undergrowth=texture2D(growth,p*.72).rgb;
      vec2 behind=(p-vec2(-4.14,-19.43))*vec2(.35,.29);
      float mist=exp(-dot(behind,behind)*1.24);
      float age=waterfallTime-splash.z;
      float water=1.-smoothstep(.51,2.27,age);
      float reach=smoothstep(0.,.68,age)*3.22+.22;
      float wet=water*splash.w*smoothstep(.0,.09,age)*(1.-smoothstep(reach*.44,reach,length(p-splash.xy)));
      float edge=sin(p.x*6.25+sin(p.y*8.2)*1.21)*cos(p.y*7.3-p.x*2.19);
      float seams=pow(max(0.,cos(p.x*54.+p.y*61.+sin(p.y*8.)*.91)),14.);
      vec3 stoneColor=mix(ground*vec3(.65,.88,.91),undergrowth*vec3(.78,1.01,.74),smoothstep(.22,.82,edge)*.83);
      diffuseColor.rgb=mix(diffuseColor.rgb,stoneColor,.68)*(1.-seams*.13);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.63,.76,.77),mist*.46+wet*.49);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.91,.31,mist*.71+wet*.25);
    `);
  };
  const mesh=new T.Mesh(slab,material);
  mesh.receiveShadow=true;mesh.userData={geometry:true,material:true};root.add(mesh);
}

function gorgeFerns(root,heightAt,rand){
  const points=[],indices=[];
  for(const side of [-1,1])for(let i=0;i<10;i++){
    const t=i/10,len=(.036+Math.sin((t*.87+.12)*PI)*.14)*(1-t*.43);
    const y=t*.39,z=t*t*.85,k=points.length/3;
    points.push(0,y,z,side*len*.46,y+.019,z+.019,side*len,y+.043,z+.087,side*len*.71,y+.028,z+.112,0,y+.025,z+.065);
    indices.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4);
  }
  const frond=new T.BufferGeometry();
  frond.setAttribute("position",new T.Float32BufferAttribute(points,3));frond.setIndex(indices);frond.computeVertexNormals();
  const spires=[];
  const patches=[[-9.82,-10.39,.86],[-9.79,-13.45,1.00],[-10.53,-14.37,.72],[-11.81,-16.07,.79],
    [-7.91,-17.08,.61],[-7.27,-19.28,.72],[-1.57,-11.84,.91],[-.89,-13.35,.92],
    [.43,-15.31,1.17],[1.58,-17.53,.83],[4.2,-10.63,1.01],[7.54,-10.4,.73],[8.2,-10.06,.69],[9.65,-12.03,.90]];
  const greens=["#435a3f","#4c704b","#718c50","#8ca165","#69825d"];
  for(const [x,z,size] of patches)for(let i=0;i<10;i++){
    const angle=i*2.399+rand(),weight=(.61+rand()*.43)*size;
    const px=x+Math.sin(angle)*rand()*.32,pz=z+Math.cos(angle)*rand()*.24;
    spires.push([px,heightAt(px,pz)+.019,pz,weight,weight,weight,angle,rand()*.39-.14,(rand()-.5)*.40,greens[i%greens.length]]);
  }
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.85});
  instances(root,frond,material,spires,false);
}

function riverMist(root,origins,time,rand) {
  const buffer=new T.BufferGeometry(),places=[],seeds=[];
  for(const [x,y,z,r] of origins)for(let i=0;i<28;i++){
    const a=i*2.399,spread=Math.sqrt(rand())*r;
    places.push(x+Math.sin(a)*spread,y+rand()*.37,z+Math.cos(a)*spread*.76);
    seeds.push(rand(),rand());
  }
  buffer.setAttribute("position",new T.Float32BufferAttribute(places,3));
  buffer.setAttribute("seed",new T.Float32BufferAttribute(seeds,2));
  const fog=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`uniform float time;attribute vec2 seed;varying float fading;
      void main(){float phase=fract(seed.x+time*(.29+seed.y*.16));
        vec3 point=position+vec3(sin(seed.x*73.+phase*4.)*phase*.91,phase*(.53+seed.y*.73),phase*.48);
        vec4 eye=modelViewMatrix*vec4(point,1.);gl_PointSize=clamp((.25+seed.y*.40+phase*.48)*380./max(1.,-eye.z),1.,96.);
        gl_Position=projectionMatrix*eye;fading=sin(phase*3.1415926)*(.15+seed.y*.13);
      }`,
    fragmentShader:`varying float fading;uniform float time;void main(){
      vec2 q=(gl_PointCoord-.5)*vec2(1.,1.29);
      float fog=.18*sin(q.x*17.+q.y*9.+time*.78)+.12*cos(q.y*23.-q.x*14.-time*.84);
      float a=(1.-smoothstep(.03,.50,length(q)+fog*.28))*fading;
      gl_FragColor=vec4(.61,.79,.81,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Points(buffer,fog);mesh.renderOrder=3;mesh.userData={geometry:true,material:true};root.add(mesh);
  return mesh;
}

export function buildRiverGorge(root,heightAt) {
  const rand=seeded(175102),time={value:0},splash={value:new T.Vector4(0,0,-8,0)};
  boulders(root,heightAt,rand);
  conifers(root,heightAt,rand);
  riverBank(root,heightAt,rand);
  gorgeFerns(root,heightAt,rand);
  plungeTerrace(root,heightAt,time,splash);
  const sources=[[6.38,-14.33,5.40,1.23],[-4.24,-21.90,4.91,1.12]];
  const bases=[];
  for(const [x,z,tall,width] of sources){
    const base=heightAt(x,z+.69);
    fallingWater(root,[[x+.32,base+tall,z-.87],[x+.20,base+tall*.89,z-.49],[x+.27,base+tall*.53,z-.094],
      [x-.11,base+tall*.37,z+.43],[x-.22,base+tall*.15,z+.59],[x-.14,base+.17,z+1.03]],time,width);
    fallingWater(root,[[x-.77,base+tall*.80,z-.46],[x-.76,base+tall*.49,z+.051],[x-.64,base+tall*.23,z+.44],
      [x-.67,base+.14,z+.94]],time,width*.43,true);
    fallingWater(root,[[x+.65,base+tall*.83,z-.61],[x+.70,base+tall*.62,z-.27],[x+.58,base+tall*.28,z+.28],
      [x+.56,base+.15,z+.98]],time,width*.28,true);
    bases.push([x-.14,base+.12,z+1.03,width*1.06]);
  }
  const left=cascadePool(root,-4.37,heightAt(-4.37,-19.54)+.116,-19.54,3.05,2.12,-4.38,-20.87,time);
  const right=cascadePool(root,6.28,heightAt(6.28,-11.80)+.182,-11.80,3.34,2.18,6.24,-13.30,time);
  const mist=riverMist(root,bases,time,rand);
  let mode="auto",resolution=1,sampling=false,draws=0,pulses=0;
  const pools=[left,right];
  for(const [i,pool] of pools.entries()){
    const paintReflection=pool.onBeforeRender.bind(pool),uniforms=pool.material.uniforms;
    const other=pools[1-i];
    let ready=false;
    pool.onBeforeRender=(renderer,scene,camera)=>{
      if(sampling)return;
      const enabled=mode!=="light"&&resolution>.79&&renderer.extensions.has("EXT_color_buffer_float");
      if(enabled&&(!ready||draws%4===i*2)){
        sampling=true;other.visible=false;
        try{paintReflection(renderer,scene,camera);ready=true;}
        finally{other.visible=true;sampling=false;}
      }
      uniforms.reflecting.value=Number(enabled&&ready);
    };
  }
  return {
    time,
    update(quality,scale){
      mode=quality;resolution=scale;draws++;mist.visible=quality!=="light";
      if(quality==="light"||scale<=.79)for(const pool of pools)pool.material.uniforms.reflecting.value=0;
    },
    contact(point,clock){
      splash.value.set(point[0],point[2],clock,1);
      const pool=Math.abs(point[0]-left.position.x)<Math.abs(point[0]-right.position.x)?left:right;
      const dx=point[0]-pool.position.x,dz=point[2]-pool.position.z;
      const shore=Math.min(1,.83/Math.max(.01,Math.hypot(dx/3.12,dz/2.16)));
      pool.material.uniforms.surge.value.set(pool.position.x+dx*shore,pool.position.z+dz*shore,clock,1.0);
      pulses++;
    },
    get report(){return {reflections:pools.filter(pool=>pool.material.uniforms.reflecting.value>0).length,pulses};},
    dispose(){for(const pool of pools)pool.dispose();}
  };
}
