import * as T from "three";
import { PI,TAU,blend,clamp,joint,seeded,smooth } from "./visual.mjs";

function ribbon(parent){
  const geometry=new T.PlaneGeometry(1,1,28,1);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{opacity:{value:0},tint:{value:new T.Color("#ffd18c")}},
    vertexShader:`varying vec2 thread;
      void main(){thread=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 thread;uniform float opacity;uniform vec3 tint;
      void main(){
        float taper=sin(thread.x*3.14159);
        float edge=max(0.,1.-abs(thread.y*2.-1.));
        gl_FragColor=vec4(tint,opacity*pow(taper,.48)*pow(edge,1.56));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=8;parent.add(mesh);
  return mesh;
}

function leafBlade(){
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute([
    0,-.50,0, -.22,-.17,0, 0,-.17,.048, .22,-.17,0,
    -.205,.19,.06, 0,.19,.127, .205,.19,.06, 0,.52,.18
  ],3));
  g.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6]);
  g.computeVertexNormals();
  return g;
}

const entranceColors={
  leaf:["#416745","#d6de91"],spore:["#df926f","#fff0bf"],rush:["#8e5240","#e8ba85"],
  swoop:["#c09662","#ffe3ab"],ripple:["#5fa9ab","#d8f6e9"],snack:["#c48349","#f9d89d"],
  shell:["#948399","#e3c1bb"],step:["#786452","#bfa77f"]
};

export function encounterVisuals(scene){
  const stage=joint(scene,0,0,0),threads=[ribbon(stage),ribbon(stage)];
  const mint=new T.Color("#9fe3bf"),cream=new T.Color("#fff7d4"),gold=new T.Color("#ffd283"),dust=new T.Color("#cbb18d");
  const shell=new T.MeshPhysicalMaterial({color:"#edb36c",emissive:"#d78f42",emissiveIntensity:.55,
    roughness:.28,metalness:.15,clearcoat:.51});
  const seed=new T.Mesh(new T.IcosahedronGeometry(.152,1),shell);
  stage.add(seed);
  const seedLeaves=new T.MeshPhysicalMaterial({color:"#9ec498",emissive:"#63996e",emissiveIntensity:.42,
    roughness:.47,clearcoat:.26});
  for(const side of [-1,1]){
    const blade=new T.Mesh(new T.SphereGeometry(.5,10,8),seedLeaves);
    blade.position.set(side*.066,.123,.008);
    blade.rotation.z=-side*.72;
    blade.scale.set(.085,.161,.035);
    seed.add(blade);
  }
  const count=32;
  const grains=new T.InstancedMesh(new T.OctahedronGeometry(.56,0),
    new T.MeshBasicMaterial({color:"#ffffff",toneMapped:false}),count);
  grains.frustumCulled=false;grains.instanceMatrix.setUsage(T.DynamicDrawUsage);stage.add(grains);
  const rad=new T.InstancedMesh(new T.IcosahedronGeometry(.51,0),
    new T.MeshStandardMaterial({color:"#ffffff",roughness:.97}),count);
  rad.frustumCulled=false;rad.instanceMatrix.setUsage(T.DynamicDrawUsage);stage.add(rad);
  const blades=new T.InstancedMesh(leafBlade(),new T.MeshStandardMaterial({
    color:"#ffffff",roughness:.75,side:T.DoubleSide
  }),count);
  blades.frustumCulled=false;blades.instanceMatrix.setUsage(T.DynamicDrawUsage);stage.add(blades);
  const drops=new T.InstancedMesh(new T.SphereGeometry(.49,9,7),new T.MeshPhysicalMaterial({
    color:"#ffffff",roughness:.19,clearcoat:.86,emissive:"#3e7887",emissiveIntensity:.13
  }),count);
  drops.frustumCulled=false;drops.instanceMatrix.setUsage(T.DynamicDrawUsage);stage.add(drops);
  const snack=new T.Mesh(new T.SphereGeometry(.104,14,9),new T.MeshStandardMaterial({color:"#d69556",roughness:.73}));
  stage.add(snack);
  const crust=new T.MeshStandardMaterial({color:"#8e5537",roughness:.86});
  const sesame=new T.SphereGeometry(.013,7,5);
  for(let i=0;i<13;i++){
    const bit=new T.Mesh(sesame,crust), a=i*2.39996, y=.91-i*.143,r=Math.sqrt(1-y*y);
    bit.position.set(Math.cos(a)*r*.103,y*.103,Math.sin(a)*r*.103);
    bit.scale.set(.92,1,.51);bit.rotation.y=a;snack.add(bit);
  }
  const lantern=new T.PointLight("#ffd090",0,4.8,2);
  stage.add(lantern);
  const pose=new T.Object3D(),tint=new T.Color(),begin=new T.Vector3(),to=new T.Vector3(),cross=new T.Vector3(),center=new T.Vector3();
  const random=seeded(152994);
  const pattern=Array.from({length:count},()=>[random(),random(),random()]);
  const base=new T.Color(),tip=new T.Color();
  let kind="",species=null,entryStyle=null,particles=0,tracked=false;

  function clear(){
    kind="";species=null;entryStyle=null;particles=0;tracked=false;
    seed.visible=grains.visible=rad.visible=blades.visible=drops.visible=snack.visible=false;
    lantern.intensity=0;
    for(const thread of threads)thread.visible=false;
  }

  function publish(mesh,shown){
    mesh.count=shown;mesh.visible=shown>0;
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }

  function showArrival(arrival,A,B,foot,light,enemy,offer){
    const {style,age,amber}=arrival;
    const flutter=style==="leaf"||style==="swoop";
    const spore=style==="spore",rush=style==="rush",ripple=style==="ripple",sniff=style==="snack";
    const mesh=flutter?blades:ripple?drops:spore?grains:rad;
    const clock=age-(rush?.34:sniff?.45:spore?.23:.19);
    const [x,y,z]=B;
    const length=Math.hypot(A[0]-x,A[2]-z)||1;
    const dx=(A[0]-x)/length,dz=(A[2]-z)/length;
    base.set(entranceColors[style][0]);tip.set(entranceColors[style][1]);
    if(sniff&&offer&&amber>.05){
      snack.position.set(...offer);
      snack.position.y+=.027;snack.rotation.set(.52,age*1.6,.35);
      snack.scale.set(amber,amber*.61,amber*.97);snack.visible=true;
      tracked=true;
    }
    let shown=0;
    for(const [i,[u,v,w]] of pattern.entries()){
      if(light&&i>=14||sniff&&i>=11)break;
      const t=clock-u*(flutter?.19:.115);
      if(t<0||t>.57)continue;
      const a=i*2.399+t*(flutter?v*2.8:1.7);
      const spread=.13+v*.14+t*(ripple?2.44+v*.92:flutter?1.35+v*2.24:.83+v*1.04);
      const scatter=rush?t*(1.0+v*3.2):style==="swoop"?t*1.55:0;
      const origin=sniff&&offer?offer:B;
      const rise=sniff?origin[1]-foot+(.56+w*.42)*t-3.2*t*t:
        spore?.62+t*(.44+w*1.55):Math.max(.05,(style==="swoop"?y-foot+.10:.12)+(w*1.73+.49)*t-3.43*t*t);
      pose.position.set(origin[0]+Math.cos(a)*spread-dx*scatter,foot+rise,origin[2]+Math.sin(a)*spread-dz*scatter);
      pose.rotation.set(w*TAU+t*8.5,a+t*3.6,flutter?v*TAU+t*7:v*TAU);
      const size=(flutter?.104+w*.168:sniff?.025+w*.055:ripple?.051+w*.092:.041+w*.098)*(1-smooth(.16,.55,t));
      pose.scale.set(size,flutter?size*1.85:ripple?size*(1.75+t):size*.70,size);
      pose.updateMatrix();mesh.setMatrixAt(shown,pose.matrix);
      mesh.setColorAt(shown,tint.copy(base).lerp(tip,.14+v*.71));shown++;
    }
    publish(mesh,shown);
    kind="arrival";species=enemy;entryStyle=style;particles=shown;
  }

  function curl(age,start,end,fade,refused,light,settled){
    const [sx,sy,sz]=start,[ex,ey,ez]=end;
    begin.set(sx,sy,sz);to.set(ex,ey,ez);
    cross.set(ez-sz,0,sx-ex).normalize();
    const lead=refused?.55:.81;
    const progress=smooth(.09,lead,age);
    const sway=Math.sin(progress*PI);
    center.copy(begin).lerp(to,progress).addScaledVector(cross,sway*.14);
    center.y+=sway*(refused?.44:.36);
    seed.position.copy(center);seed.rotation.set(age*2.6,age*5.1,age*.81);
    seed.scale.setScalar((.76+.24*Math.sin(age*10.4)**2)*smooth(.07,.25,age)*fade);
    seed.visible=fade>.02&&progress>0&&!settled;
    lantern.position.copy(center);lantern.intensity=light?0:8.1*fade*progress*(settled?.47:1);
    lantern.color.set(refused?"#c3ab86":"#ffd69b");
    shell.emissiveIntensity=.54+fade*progress*.41;

    for(const [i,thread] of threads.entries()){
      const sign=i?-1:1,tail=clamp(progress-(settled?.41:.34),0,1);
      const output=thread.geometry.attributes.position;
      const gleam=(settled?.32:.80)*fade*smooth(.03,.28,age);
      thread.visible=!light&&gleam>.031&&progress-tail>.02;
      if(!thread.visible)continue;
      const path=refused?.32:.30;
      for(let j=0;j<29;j++){
        const u=j/28,t=blend(tail,progress,u),arch=Math.sin(t*PI);
        const coil=Math.sin(t*TAU*1.43+age*2.2+i*PI)*arch*path
          +sign*.06;
        const x=blend(sx,ex,t)+cross.x*coil,z=blend(sz,ez,t)+cross.z*coil;
        const y=blend(sy,ey,t)+arch*(settled?.40:.36)+Math.cos(t*TAU+i*PI)*arch*.12;
        const width=Math.sin(u*PI)*(.051+i*.013);
        output.setXYZ(j,x-cross.x*width,y-width,z-cross.z*width);
        output.setXYZ(j+29,x+cross.x*width,y+width,z+cross.z*width);
      }
      output.needsUpdate=true;
      thread.material.uniforms.tint.value.copy(refused?dust:i?mint:gold);
      thread.material.uniforms.opacity.value=gleam;
    }

    let drawn=0;
    const drifting=refused?age-.47:age-.55;
    for(const [i,[u,v,w]] of pattern.entries()){
      if(light&&i>=14)break;
      const show=smooth(u*.28,.34+u*.32,age)*fade;
      if(show<.06)continue;
      const a=i*2.399+age*(refused?3.6:5.1);
      const flight=refused?.21+Math.max(0,drifting)*(1.53+v):.15+v*.42+Math.max(0,drifting)*.44;
      const lift=refused?drifting*(.44+w*.19)-Math.max(0,drifting*drifting)*1.36:
        (w-.22)*.45+Math.max(0,drifting)*(.44+u*.34);
      pose.position.set(center.x+Math.cos(a)*flight,Math.max(ey-.18,center.y+lift+Math.sin(a)*.079),
        center.z+Math.sin(a)*flight);
      pose.rotation.set(a,w*TAU+age*7.6,v*TAU);
      const size=(.025+u*.052)*show;
      pose.scale.set(size,size*(.86+w),size);
      pose.updateMatrix();grains.setMatrixAt(drawn,pose.matrix);
      grains.setColorAt(drawn,tint.copy(refused?dust:i%3?gold:mint).lerp(cream,v*.67));drawn++;
    }
    publish(grains,drawn);
    particles=drawn;
  }

  function draw({arrival,enemy,attempt,refused,joined,elapsed,A,B,footB,offer,still,light}){
    clear();
    if(still)return;
    if(arrival&&!attempt&&!joined)showArrival(arrival,A,B,footB,light,enemy,offer);
    if(!attempt&&!joined)return;
    const age=joined?Math.max(0,elapsed):attempt.age;
    const fade=joined?1-smooth(.45,1.63,age):1-smooth(refused?.53:.93,refused?.93:1.48,age);
    if(fade<.02)return;
    kind=joined?"joined":refused?"refused":"recruit";
    const end=[B[0],Math.max(footB+.35,B[1]-.21),B[2]];
    if(joined)curl(age+.25,A,end,fade,false,light,true);
    else curl(age,offer??A,end,fade,refused,light,false);
  }

  clear();
  return {draw,clear,get report(){return {kind,species,entryStyle,particles,snack:tracked};}};
}
