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
  const blades=new T.InstancedMesh(new T.OctahedronGeometry(.5,0),new T.MeshStandardMaterial({
    color:"#ffffff",roughness:.67
  }),count);
  blades.frustumCulled=false;blades.instanceMatrix.setUsage(T.DynamicDrawUsage);stage.add(blades);
  const leafGreen=new T.Color("#537e49"),leafGold=new T.Color("#c9d68f"),pollen=new T.Color("#df9b8d");
  const lantern=new T.PointLight("#ffd090",0,4.8,2);
  stage.add(lantern);
  const pose=new T.Object3D(),tint=new T.Color(),begin=new T.Vector3(),to=new T.Vector3(),cross=new T.Vector3(),center=new T.Vector3();
  const random=seeded(152994);
  const pattern=Array.from({length:count},()=>[random(),random(),random()]);
  let kind="",species=null,particles=0;

  function clear(){
    kind="";species=null;particles=0;seed.visible=grains.visible=rad.visible=blades.visible=false;lantern.intensity=0;
    for(const thread of threads)thread.visible=false;
  }

  function publish(mesh,shown){
    mesh.count=shown;mesh.visible=shown>0;
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }

  function arrival(age,A,B,footA,footB,light){
    const clock=age-.14;
    if(clock<0||clock>.59)return;
    let shown=0;
    for(const [i,[u,v,w]] of pattern.entries()){
      if(light&&i>=14)break;
      const elapsed=clock-u*.11;
      if(elapsed<0)continue;
      const point=i%2?A:B,ground=i%2?footA:footB;
      const angle=i*2.399,speed=1.07+v*1.64;
      const size=(.042+w*.077)*(1-smooth(.16,.55,elapsed));
      pose.position.set(point[0]+Math.cos(angle)*elapsed*speed,ground+Math.max(.028,(.34+w*.51)*elapsed-1.24*elapsed*elapsed),
        point[2]+Math.sin(angle)*elapsed*speed);
      pose.rotation.set(w*TAU+elapsed*8.1,u*TAU,v*TAU);
      pose.scale.set(size,size*.68,size);
      pose.updateMatrix();rad.setMatrixAt(shown,pose.matrix);
      rad.setColorAt(shown,tint.copy(dust).lerp(cream,v*.41));shown++;
    }
    publish(rad,shown);
    kind="arrival";particles=shown;
  }

  function forestArrival(age,B,foot,light,entrance){
    const leaf=entrance==="sprig";
    const mesh=leaf?blades:grains;
    const clock=age-(leaf?.26:.19);
    if(clock<0||clock>.61)return;
    let shown=0;
    for(const [i,[u,v,w]] of pattern.entries()){
      if(light&&i>=13)break;
      const elapsed=clock-u*(leaf?.24:.14);
      if(elapsed<0)continue;
      const angle=i*2.399+elapsed*(leaf?v*2.7:1.7);
      const spread=leaf?.12+elapsed*(1.12+v*2.6):.28+v*.29+elapsed*(.67+v);
      const rise=leaf?Math.max(.04,.14+(1.14+w*2)*elapsed-3.2*elapsed*elapsed):.76+elapsed*(.44+w*1.42)+.16*w;
      const size=(leaf?.061+w*.11:.023+w*.065)*(1-smooth(.25,.59,elapsed));
      pose.position.set(B[0]+Math.cos(angle)*spread,foot+rise,B[2]+Math.sin(angle)*spread);
      pose.rotation.set(w*TAU+elapsed*7,angle+elapsed*3.2,v*TAU);
      pose.scale.set(size,leaf?size*2.05:size,leaf?size*.23:size);
      pose.updateMatrix();mesh.setMatrixAt(shown,pose.matrix);
      mesh.setColorAt(shown,tint.copy(leaf?leafGreen:pollen).lerp(leaf?leafGold:cream,.21+v*.67));shown++;
    }
    publish(mesh,shown);
    kind="arrival";species=entrance;particles=shown;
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

  function draw({intro,entrance,attempt,refused,joined,elapsed,A,B,footA,footB,offer,still,light}){
    clear();
    if(still)return;
    if(intro!==null&&!attempt&&!joined){
      if(entrance)forestArrival(intro,B,footB,light,entrance);
      else arrival(intro,A,B,footA,footB,light);
    }
    if(!attempt&&!joined)return;
    const age=joined?Math.max(0,elapsed):attempt.age;
    const fade=joined?1-smooth(.45,1.63,age):1-smooth(refused?.53:.93,refused?.93:1.48,age);
    if(fade<.02)return;
    kind=joined?"joined":refused?"refused":"recruit";
    const end=[B[0],Math.max(footB+.35,B[1]-.21),B[2]];
    if(joined)curl(age+.25,A,end,fade,false,light,true);
    else curl(age,offer??A,end,fade,refused,light,false);
  }

  return {draw,clear,get report(){return {kind,species,particles};}};
}
