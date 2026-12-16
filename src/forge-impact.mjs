import * as T from "three";
import { PI, TAU, seeded, smooth } from "./visual.mjs";

function scorchMark(parent){
  const age={value:0},role={value:0};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:-2,
    uniforms:{age,role},
    vertexShader:`varying vec2 pad;void main(){pad=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 pad;uniform float age,role;
      float noise(vec2 q){return fract(sin(dot(q,vec2(127.31,311.71)))*43758.5453);}
      void main(){
        float r=length(pad),a=atan(pad.y,pad.x)+role*.51;
        float angular=sin(a*9.+r*11.+sin(a*4.+r*15.)*.94);
        float fissure=1.-smoothstep(.021,.139,abs(angular*sin(a*3.+r*9.)+.15*sin(r*57.+a*33.)));
        float belly=(1.-smoothstep(.13,.66,r+.032*sin(a*16.)));
        float advance=smoothstep(.015,.20,age);
        float edge=(1.-smoothstep(.54,.97,r))*(1.-smoothstep(.80,1.,age));
        float branch=fissure*smoothstep(.11,.29,r)*(1.-smoothstep(.42,.79,r));
        float rimRadius=mix(.16,.91,advance);
        float compression=1.-smoothstep(.025,.079,abs(r-rimRadius+.035*angular));
        float flash=(1.-smoothstep(.014,.19,age))*belly;
        float hot=branch*(1.-smoothstep(.19,.72,age));
        float ripple=compression*(1.-smoothstep(.12,.40,age))*(.61+.39*angular*angular);
        vec3 sooty=vec3(.099,.052,.044)*(1.+noise(floor(pad*128.))*.15);
        vec3 ember=mix(vec3(.89,.205,.027),vec3(1.0,.79,.48),clamp(flash+.33*ripple,0.,1.));
        float fire=clamp(flash*1.42+hot*.70+ripple*.88,0.,1.);
        gl_FragColor=vec4(mix(sooty,ember,fire),edge*max(belly*.37,max(fire*.91,branch*.29)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material);
  mesh.renderOrder=5;mesh.rotation.x=-PI/2;mesh.visible=false;mesh.frustumCulled=false;
  parent.add(mesh);
  return {mesh,age,role};
}

export function forgeImpact(parent){
  const marks=[scorchMark(parent),scorchMark(parent)];
  const cap=88,chipCap=45,dustCap=30;
  const sparkMaterial=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const sparks=new T.InstancedMesh(new T.CylinderGeometry(.012,.007,.26,6),sparkMaterial,cap);
  const chunks=new T.InstancedMesh(new T.DodecahedronGeometry(.5,0),new T.MeshStandardMaterial({
    color:"#ffffff",roughness:.88,emissive:"#54261b",emissiveIntensity:.20
  }),chipCap);
  for(const mesh of [sparks,chunks]){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;parent.add(mesh);
  }
  sparks.renderOrder=7;
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(dustCap*3),3);
  const density=new T.BufferAttribute(new Float32Array(dustCap),1);
  const widths=new T.BufferAttribute(new Float32Array(dustCap),1);
  geometry.setAttribute("position",positions);
  geometry.setAttribute("density",density);
  geometry.setAttribute("width",widths);
  const dust=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float density,width;
      varying float opacity;
      void main(){
        opacity=density;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(width/max(.6,-p.z),4.,122.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float d=length(q)+.081*sin(q.x*17.+q.y*7.)+.037*cos(q.y*26.-q.x*11.);
        float cloud=(1.-smoothstep(.18,1.,d));
        vec3 plume=mix(vec3(.20,.108,.083),vec3(.57,.339,.210),.5+q.y*.47);
        gl_FragColor=vec4(plume,opacity*cloud*cloud);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dust.frustumCulled=false;dust.visible=false;dust.renderOrder=6;parent.add(dust);

  const random=seeded(27533);
  const seeds=Array.from({length:cap+dustCap+chipCap},()=>[random(),random(),random(),random()]);
  const shape=new T.Object3D(),up=new T.Vector3(0,1,0),velocity=new T.Vector3(),tint=new T.Color();
  const bright=new T.Color("#ffe7ac"),ember=new T.Color("#f36818"),iron=new T.Color("#544540"),stone=new T.Color("#9c6b50");
  let stage="",sites=0;
  function clear(){
    stage="";sites=0;
    for(const stamp of marks)stamp.mesh.visible=false;
    sparks.visible=chunks.visible=dust.visible=false;
    sparks.count=chunks.count=0;
  }
  function scatter(after,contact,dx,dz,limit,terrain,chip){
    const mesh=chip?chunks:sparks, offset=chip?cap:0;
    let written=0;
    for(let i=0;i<limit;i++){
      const [a,b,c,d]=seeds[i+offset],point=contact[i%contact.length];
      const t=after-a*(chip?.043:.036),life=(chip?.29:.36)+c*(chip?.36:.39);
      if(t<0||t>=life)continue;
      const angle=i*2.399963+a*.41,r=(chip?.65:1.45)+b*(chip?2.36:4.81);
      const vx=Math.cos(angle)*r+dx*(chip?.50:1.12),vz=Math.sin(angle)*r+dz*(chip?.50:1.12);
      const vy=(chip?.72:1.30)+c*(chip?2.34:3.99);
      const x=point[0]+vx*t,z=point[2]+vz*t,y=point[1]+(chip?.049:.112)+vy*t-(chip?6.52:6.05)*t*t;
      if(y<(terrain?terrain(x,z)+.010:point[1]))continue;
      shape.position.set(x,y,z);
      if(chip)shape.rotation.set(a*TAU+t*13,b*TAU-t*9,c*TAU+t*12);
      else shape.quaternion.setFromUnitVectors(up,velocity.set(vx,vy-12.10*t,vz).normalize());
      const fade=1-smooth(life*.64,life,t);
      const size=(chip?.054+b*.159:.52+b*.67)*fade;
      shape.scale.set(size,size*(chip?.61+d*.63:1.02+b*.84),size);
      shape.updateMatrix();
      mesh.setMatrixAt(written,shape.matrix);
      tint.copy(chip?iron:bright).lerp(chip?stone:ember,chip?b:smooth(.055,.40,t)*.92);
      mesh.setColorAt(written,tint);
      written++;
    }
    mesh.count=written;mesh.visible=written>0;
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  function draw(after,contact,dx,dz,light,terrain){
    if(after<0){
      stage="windup";
      return;
    }
    if(after>=.88||!contact.length)return;
    sites=contact.length;
    stage=after<.42?"impact":"settling";
    for(const [i,point] of contact.entries()){
      const stamp=marks[i],r=.90+smooth(0,.22,after)*1.78;
      stamp.mesh.position.set(point[0],point[1]+.014+i*.003,point[2]);
      stamp.mesh.scale.set(r,r*.86,1);
      stamp.mesh.visible=true;
      stamp.age.value=after;stamp.role.value=i+1;
    }
    scatter(after,contact,dx,dz,light?24:cap,terrain,false);
    scatter(after,contact,dx,dz,light?13:chipCap,terrain,true);
    sparkMaterial.opacity=1-smooth(.20,.67,after);
    if(light||after>.71)return;
    for(let i=0;i<dustCap;i++){
      const [a,b,c,d]=seeds[cap+chipCap+i],point=contact[i%contact.length];
      const t=Math.max(0,after-a*.117),angle=i*2.399963+Math.sin(i*2.13)*.37,spread=t*(.78+c*1.54);
      positions.setXYZ(i,point[0]+Math.cos(angle)*spread+dx*t*.38,
        point[1]+.047+Math.max(0,t*(.56+c*.35)-t*t*.33),point[2]+Math.sin(angle)*spread+dz*t*.38);
      density.setX(i,smooth(0,.077,t)*(1-smooth(.214,.68,t))*(.17+b*.23));
      widths.setX(i,63+105*d+270*t);
    }
    positions.needsUpdate=density.needsUpdate=widths.needsUpdate=true;dust.visible=true;
  }
  return {draw,clear,get report(){return {stage,sites,sparks:sparks.count,chips:chunks.count,dust:dust.visible};}};
}
