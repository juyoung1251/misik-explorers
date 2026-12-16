import * as T from "three";
import { PI, TAU, blend, clamp, seeded, smooth } from "./visual.mjs";

const segments=28;

function bladeShape() {
  const positions=[],uv=[],indices=[];
  const columns=9;
  for(let row=0;row<=segments;row++){
    const t=row/segments,fold=Math.sin(t*PI)**.78;
    const bend=t*t*.26,curve=.33*fold*(1-.27*t);
    for(let i=0;i<columns;i++){
      const s=i/(columns-1),edge=s*2-1;
      positions.push(bend+edge*curve*(1+.05*Math.cos(t*79)*Math.abs(edge)**3),
        (t-.78)*1.35,.092*fold*(1-edge*edge)+.082*t*t+.072*edge*t);
      uv.push(s,t);
      if(row<segments&&i<columns-1){
        const a=row*columns+i;
        indices.push(a,a+1,a+columns,a+1,a+columns+1,a+columns);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

function bladeMaterial(){
  const material=new T.MeshPhysicalMaterial({color:"#c8ea79",roughness:.51,clearcoat:.32,
    side:T.DoubleSide,emissive:"#365a19",emissiveIntensity:.40});
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 leafUv;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nleafUv=uv;");
    shader.fragmentShader="varying vec2 leafUv;\n"+shader.fragmentShader.replace("#include <color_fragment>",
      `#include <color_fragment>
      float center=abs(leafUv.x-.5)*2.;
      float stem=1.-smoothstep(.018,.061,center);
      float branches=1.-smoothstep(.023,.089,abs(fract(leafUv.y*13.-center*(.82+.6*leafUv.y))-.5));
      float tissue=sin(leafUv.y*147.+sin(leafUv.x*61.)*.38)*sin(leafUv.x*83.)*.057;
      float lightEdge=smoothstep(.83,1.,center);
      diffuseColor.rgb*=mix(vec3(.27,.48,.19),vec3(.99,1.13,.62),leafUv.y*.66+lightEdge*.34);
      diffuseColor.rgb*=mix(.74,1.15,leafUv.x)+tissue;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.90,.92,.38),stem*.94+branches*.35*(1.-stem)*(1.-lightEdge));
      diffuseColor.rgb+=vec3(.25,.32,.07)*lightEdge;
    `);
  };
  return material;
}

function windStrip(root,tint="#b9f285"){
  const geometry=new T.BufferGeometry();
  const position=new T.Float32BufferAttribute(new Float32Array((segments+1)*6),3);
  const uv=[],indices=[];
  for(let i=0;i<=segments;i++){
    uv.push(i/segments,0,i/segments,1);
    if(i<segments){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
  }
  position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position",position);geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{strength:{value:0},tint:{value:new T.Color(tint)},stamp:{value:0}},
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float strength;uniform float stamp;uniform vec3 tint;varying vec2 tex;
      void main(){
        float blade=clamp(sin(tex.x*3.14159),0.,1.);
        float edge=exp(-abs(tex.y-.76)*37.)+exp(-abs(tex.y-.27)*57.)*.25;
        float body=sin(tex.y*3.14159)*.28;
        float filaments=.67+.33*sin(tex.x*71.+tex.y*13.-stamp*29.);
        gl_FragColor=vec4(mix(tint,vec3(1.,.98,.64),edge*.58),strength*pow(blade,.62)*(body*filaments+edge*.70));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=6;root.add(mesh);
  return {mesh,position};
}

export function leafCuts(root){
  const geometry=bladeShape(),surface=bladeMaterial();
  const strokes=Array.from({length:2},(_,i)=>{
    const blade=new T.Mesh(geometry,surface);
    root.add(blade);
    return {blade,trail:windStrip(root,i?"#91ed81":"#caed83"),scar:windStrip(root,i?"#a3ee87":"#ebed8b"),
      coil:windStrip(root,i?"#75dca1":"#cee784"),from:new T.Vector3(),impact:new T.Vector3(),
      side:i?1:-1,cast:false,landed:false};
  });
  const amount=36;
  const foliage=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({
    color:"#ffffff",side:T.DoubleSide,roughness:.72,emissive:"#314a18",emissiveIntensity:.35}),amount);
  foliage.frustumCulled=false;foliage.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(foliage);
  const random=seeded(782915);
  const seeds=Array.from({length:amount},()=>[random(),random(),random()]);
  const pose=new T.Object3D();
  const forward=new T.Vector3(),sideways=new T.Vector3(),point=new T.Vector3(),next=new T.Vector3();
  const along=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix4();
  const tip=new T.Vector3(),chest=new T.Vector3(),fragmentColor=new T.Color();
  const green=new T.Color("#72a650"),gold=new T.Color("#e9c578");
  let activeEffect,flight=0,impact=0,particles=0,gather=0;

  function clear(){
    for(const {blade,trail,scar,coil} of strokes)blade.visible=trail.mesh.visible=scar.mesh.visible=coil.mesh.visible=false;
    foliage.visible=false;flight=impact=particles=gather=0;
  }

  function curve(from,to,side,t,out){
    const fold=Math.sin(t*PI),angle=fold*(side<0?1.25:.93)+t*.31;
    out.copy(from).lerp(to,t).addScaledVector(sideways,side*angle);
    out.y+=fold*(side<0?.94:.37)+(1-t)*(side<0?.06:-.14);
    return out;
  }

  function draw(effect,age,first,follow,source,target,floor,sockets,light){
    if(activeEffect!==effect){
      activeEffect=effect;
      for(const cut of strokes)cut.cast=cut.landed=false;
    }
    forward.set(target[0]-source[0],0,target[2]-source[2]).normalize();
    sideways.set(-forward.z,0,forward.x);
    for(const [i,cut] of strokes.entries()){
      const hit=i?follow:first,launch=hit-(i?.176:.204),after=age-hit;
      const {side,blade,trail,scar,coil,from}=cut;
      const pull=smooth(launch-.115,launch-.033,age)*(1-smooth(launch+.009,launch+.060,age));
      if(!light&&sockets?.[i]&&pull>.04){
        const [x,y,z]=sockets[i];
        for(let j=0;j<=segments;j++){
          const u=j/segments,arc=u*TAU*1.11-age*12.*side+i*.91;
          const reach=(.10+.29*u)*(1.04+pull*.16);
          const span=Math.cos(arc)*reach,fore=Math.sin(arc)*reach*.57;
          const rise=Math.sin(arc)*reach*.74+.12*u;
          const width=(.025+.040*u)*Math.sin(u*PI)*pull;
          point.set(x,y+rise,z).addScaledVector(sideways,span).addScaledVector(forward,fore);
          coil.position.setXYZ(j*2,point.x-sideways.x*width*.45,point.y-width,point.z-sideways.z*width*.45);
          coil.position.setXYZ(j*2+1,point.x+sideways.x*width*.45,point.y+width,point.z+sideways.z*width*.45);
        }
        coil.mesh.visible=true;coil.position.needsUpdate=true;
        coil.mesh.material.uniforms.strength.value=pull*.88;
        coil.mesh.material.uniforms.stamp.value=age;
        gather|=1<<i;
      }
      if(age>=launch&&!cut.cast){
        from.fromArray(sockets?.[i]??source);
        if(!sockets?.[i])from.addScaledVector(sideways,side*.29);
        cut.cast=true;
      }
      if(!cut.cast)continue;
      const end=next.fromArray(target).addScaledVector(forward,-.14);
      end.y+=i?.14:-.05;
      if(after>=0&&!cut.landed){cut.impact.copy(end);cut.landed=true;}
      const to=cut.landed?cut.impact:chest.copy(end);
      const t=clamp((age-launch)/(hit-launch),0,1);
      const flare=smooth(0,.29,t)*(1-smooth(.08,.31,after));
      if(flare>.025){
        for(let j=0;j<=segments;j++){
          const u=j/segments,p=blend(Math.max(.02,t-.76),t,u);
          curve(from,to,side,p,point);
          const edge=(.022+.18*Math.sin(u*PI)**.71)*flare;
          const offset=edge*side*(.81-p*.33);
          trail.position.setXYZ(j*2,point.x+sideways.x*offset,point.y-edge,point.z+sideways.z*offset);
          trail.position.setXYZ(j*2+1,point.x-sideways.x*offset,point.y+edge,point.z-sideways.z*offset);
        }
        trail.mesh.visible=true;trail.position.needsUpdate=true;
        trail.mesh.material.uniforms.strength.value=flare*(light?.69:.93);
        trail.mesh.material.uniforms.stamp.value=age;
      }
      if(age<=hit+.027&&t>.025){
        curve(from,to,side,t,point);
        curve(from,to,side,Math.min(1,t+.027),next);
        along.subVectors(next,point);
        if(along.lengthSq()<.00001)along.copy(forward);
        along.normalize();
        across.copy(sideways).multiplyScalar(side*.69);
        across.y=.72;
        normal.crossVectors(across,along).normalize();
        across.crossVectors(along,normal).normalize();
        blade.position.copy(point);
        blade.quaternion.setFromRotationMatrix(matrix.makeBasis(across,along,normal));
        const size=(.34+.68*smooth(.02,.38,t))*(i?1.08:1);
        blade.scale.set(size,size,size);
        blade.visible=true;flight|=1<<i;
      }
      const imprint=after>=0&&after<.28?(1-smooth(.036,.28,after)):0;
      if(imprint>0){
        const center=cut.impact,reach=.54+smooth(0,.15,after)*.48;
        for(let j=0;j<=segments;j++){
          const u=j/segments,x=u*2-1,shape=Math.sin(u*PI);
          tip.copy(center).addScaledVector(sideways,x*reach*side).addScaledVector(forward,-.14-shape*.23);
          tip.y=Math.max(floor+.12,center.y+(x*.67+shape*.12)*reach);
          const edge=shape*(.06+imprint*.082);
          scar.position.setXYZ(j*2,tip.x,tip.y-edge,tip.z);
          scar.position.setXYZ(j*2+1,tip.x,tip.y+edge,tip.z);
        }
        scar.mesh.visible=true;scar.position.needsUpdate=true;
        scar.mesh.material.uniforms.strength.value=imprint*(light?1.08:1.41);
        scar.mesh.material.uniforms.stamp.value=age;
        impact|=1<<i;
      }
      if(!cut.landed||after>=.66)continue;
      for(let j=0;j<(light?8:amount/2);j++){
        const [u,v,w]=seeds[i*amount/2+j],lag=u*.056,local=after-lag;
        if(local<0)continue;
        const fade=1-smooth(.28,.61,local);
        const angle=j*2.399+u*.63,fan=(.35+v*2.6)*local;
        pose.position.copy(cut.impact).addScaledVector(sideways,side*(local*.64+Math.cos(angle)*fan))
          .addScaledVector(forward,(w-.53)*fan-.18);
        pose.position.y=Math.max(floor+.09,pose.position.y+local*(.54+w*2)-local*local*3.7);
        pose.rotation.set(u*TAU+local*9,v*TAU+local*6,w*TAU-local*8);
        pose.scale.setScalar((.07+.27*w*w)*fade);
        pose.updateMatrix();foliage.setMatrixAt(particles,pose.matrix);
        foliage.setColorAt(particles,fragmentColor.copy(green).lerp(gold,v*.77));particles++;
      }
    }
    foliage.count=particles;foliage.visible=particles>0;
    foliage.instanceMatrix.needsUpdate=true;
    if(foliage.instanceColor)foliage.instanceColor.needsUpdate=true;
  }

  return {draw,clear,get report(){return {flight,impact,particles,gather};}};
}
