import * as T from "three";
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
      diffuseColor.rgb=mix(diffuseColor.rgb*.68,c*vec3(1.08,1.18,1.22),.87)*mix(.58,1.15,cracks);
      diffuseColor.rgb=mix(diffuseColor.rgb,mossColor*1.44,smoothstep(.22,.85,max(0.,n.y))*smoothstep(-.40,.71,slide)*.82);`);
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
  for(const [x,z,y,w,h] of [[-4.43,-22.59,2.75,1.42,.76],[-3.31,-22.11,1.17,1.49,.59],[6.62,-15.76,3.12,1.59,.94],
    [6.66,-14.72,1.73,1.57,.67],[4.59,-15.83,2.56,1.10,1.04],[7.79,-14.23,.72,1.08,.51]]) {
    parts.push([x,heightAt(x,z)+y,z,w,h,.97,rand()*TAU,.10,.22,"#8d9c9c"]);
  }
  instances(root,cliffShape(),wetStone(),parts);
}

function pineNeedles() {
  const points=[],indices=[],colors=[],color=new T.Color(),rand=seeded(47102);
  const base=new T.Color("#1d362f"),tip=new T.Color("#92a170");
  for(let i=0;i<20;i++){
    const a=i*2.399,x=Math.sin(a)*(.19+rand()*.18),z=Math.cos(a)*(.19+rand()*.18),w=.075+rand()*.14;
    const y=(rand()-.50)*.30,spread=.23+rand()*.37,k=points.length/3;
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
    [-10.35,-11.29],[-12.78,-11.21],[-13.46,-13.64],[8.45,-16.91],[9.91,-17.33]];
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

function fallingWater(root,course,time,scale) {
  const points=[],coords=[],indices=[];
  const path=new T.CatmullRomCurve3(course.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const rows=44,columns=18;
  for(let i=0;i<=rows;i++){
    const t=i/rows,mid=path.getPoint(t);
    const spread=scale*(.59+Math.sin(t*PI*.9)*.30+smooth(.70,1,t)*.42);
    for(let j=0;j<=columns;j++){
      const u=j/columns;
      const edge=(u-.5)*2;
      const billow=(Math.cos(edge*2.65)*.13+.04*Math.sin(u*51+t*10))*scale*Math.sin(t*PI*.86);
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
    uniforms:{time},vertexShader:`varying vec2 cascade;varying vec3 waterNormal,waterPoint;
      uniform float time;
      void main(){cascade=uv;waterNormal=normalize(mat3(modelMatrix)*normal);
        vec3 puff=position;float parts=sin(uv.x*46.+uv.y*33.-time*4.4);
        puff.z+=parts*.039*sin(uv.y*3.14);
        waterPoint=(modelMatrix*vec4(puff,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(waterPoint,1.);
      }`,
    fragmentShader:`uniform float time;varying vec2 cascade;varying vec3 waterNormal,waterPoint;
      void main(){
        vec2 q=cascade;float lane=q.x+.023*sin(q.y*14.-time*1.8)+.008*sin(q.y*41.+time*3.);
        float flow=q.y-time*(.77+lane*.19);
        float foam=pow(.5+.5*sin(flow*45.+sin(lane*35.)*1.63),4.);
        float channels=pow(.5+.5*sin(lane*86.+.39*sin(flow*7.)),3.1);
        float sheets=.5+.5*sin(lane*39.+.51*cos(q.y*7.));
        float taper=smoothstep(.01,.14,q.x)*(1.-smoothstep(.86,1.,q.x));
        float rim=pow(1.-clamp(abs(dot(normalize(waterNormal),normalize(cameraPosition-waterPoint))),0.,1.),3.4);
        vec3 c=mix(vec3(.048,.20,.27),vec3(.45,.81,.87),.30+sheets*.29+channels*.33);
        c=mix(c,vec3(.89,.97,.93),clamp(foam*channels*.88+rim*.50+smoothstep(.79,.98,q.y)*.45,0.,1.));
        gl_FragColor=vec4(c,taper*(.53+foam*.24+rim*.12)*(1.-.80*smoothstep(.91,1.,q.y)));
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
    points.push(x+Math.sin(a)*rx*ripple*t,y,z+Math.cos(a)*rz*ripple*t);uv.push(t,i/span);
    if(row<rings&&i<span){const k=row*(span+1)+i;index.push(k,k+span+1,k+1,k+1,k+span+1,k+span+2);}
  }
  const shape=new T.BufferGeometry();shape.setAttribute("position",new T.Float32BufferAttribute(points,3));
  shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));shape.setIndex(index);
  const material=new T.ShaderMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,
    uniforms:{time,splash:{value:new T.Vector2(splashX,splashZ)}},
    vertexShader:`varying vec3 p;varying float edge;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;edge=uv.x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float time;uniform vec2 splash;varying vec3 p;varying float edge;
      void main(){
        vec2 xz=p.xz-splash;
        float distanceFromFall=length(xz);
        float fallRipple=sin(distanceFromFall*15.-time*8.5+.32*cos(xz.x*4.1))*exp(-distanceFromFall*.63);
        float wind=sin(p.x*4.9+p.z*3.6+1.8*cos(p.z*2.4-time*.78)-time*2.75);
        float surface=cos(p.x*8.0-p.z*6.4+wind*.64+time*3.1);
        vec3 n=normalize(vec3(.085*wind+.10*fallRipple,1.,.068*surface-.082*fallRipple));
        vec3 view=normalize(cameraPosition-p);
        float deep=1.-smoothstep(.17,.97,edge);
        float fresnel=pow(1.-clamp(dot(n,view),0.,1.),3.0);
        float glare=pow(max(0.,dot(reflect(-view,n),normalize(vec3(.30,.75,-.59)))),27.);
        vec3 water=mix(vec3(.09,.32,.28),vec3(.029,.12,.17),deep);
        water=mix(water,vec3(.36,.62,.67),fresnel*.67);
        float froth=(1.-smoothstep(.12,1.15,distanceFromFall))*clamp(.48+wind*.34+surface*.2,0.,1.);
        float shore=smoothstep(.89,.99,edge+.016*surface)*pow(max(0.,wind),4.);
        water+=vec3(.64,.79,.73)*(glare*.47+froth*.49+shore*.19+max(0.,fallRipple)*.11);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const pool=new T.Mesh(shape,material);pool.userData={geometry:true,material:true};root.add(pool);
}

function riverBank(root,heightAt,random) {
  const {add,flush}=batches(root);
  for(const [x,z,rx,rz] of [[-4.37,-19.54,2.95,1.95],[6.28,-11.80,3.28,2.15]]) {
    for(let i=0;i<25;i++) {
      const a=(i+random()*.35)/25*TAU,px=x+Math.sin(a)*rx,pz=z+Math.cos(a)*rz;
      const height=heightAt(px,pz),size=.24+random()*.64;
      add("rock",px,height+size*.17,pz,size*1.58,size*.82,size*1.15,i%4?"#6b8480":"#9eaa8d",{finish:"stone",turn:random()*TAU});
      if(i%2===0)for(let j=0;j<5;j++) {
        const u=j*2.399,reach=.23+random()*.42;
        add("dart",px+Math.sin(u)*.22,height+.13,pz+Math.cos(u)*.22,.26,reach,.63,j%2?"#708f57":"#a4ac74",
          {finish:"herb",turn:u,pitch:.28,shadow:false});
      }
    }
  }
  flush();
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
    fragmentShader:`varying float fading;void main(){
      vec2 q=(gl_PointCoord-.5)*vec2(1.,1.29);
      float a=(1.-smoothstep(.05,.50,length(q)))*fading;
      gl_FragColor=vec4(.54,.74,.78,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Points(buffer,fog);mesh.renderOrder=3;mesh.userData={geometry:true,material:true};root.add(mesh);
  return mesh;
}

export function buildRiverGorge(root,heightAt) {
  const rand=seeded(175102),time={value:0};
  boulders(root,heightAt,rand);
  conifers(root,heightAt,rand);
  riverBank(root,heightAt,rand);
  const sources=[[6.38,-14.33,5.40,1.23],[-4.24,-21.90,4.91,1.12]];
  const bases=[];
  for(const [x,z,tall,width] of sources){
    const base=heightAt(x,z+.69);
    fallingWater(root,[[x+.32,base+tall,z-.87],[x+.20,base+tall*.89,z-.49],[x+.27,base+tall*.53,z-.094],
      [x-.11,base+tall*.37,z+.43],[x-.22,base+tall*.15,z+.59],[x-.14,base+.17,z+1.03]],time,width);
    fallingWater(root,[[x-.77,base+tall*.75,z-.36],[x-.76,base+tall*.49,z+.041],[x-.60,base+tall*.24,z+.40],
      [x-.64,base+.17,z+.91]],time,width*.40);
    bases.push([x-.14,base+.12,z+1.03,width*1.06]);
  }
  cascadePool(root,-4.37,heightAt(-4.37,-19.54)+.116,-19.54,3.05,2.12,-4.38,-20.87,time);
  cascadePool(root,6.28,heightAt(6.28,-11.80)+.182,-11.80,3.34,2.18,6.24,-13.30,time);
  const mist=riverMist(root,bases,time,rand);
  return {time,update(quality){mist.visible=quality!=="light";}};
}
