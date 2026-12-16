import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PI, TAU, joint, seeded } from "./visual.mjs";
import { emberVolume } from "./ember-volume.mjs";
import { furnaceFire } from "./forge-materials.mjs";

const fired=new T.Color("#996453"),ash=new T.Color("#66515a"),red=new T.Color("#a87050");
let portal,lining,masonry;

function stones(){
  const random=seeded(492801),pieces=[],color=new T.Color(),count=17;
  for(let i=0;i<count;i++){
    const a=(i+.033)/count*PI,b=(i+.967)/count*PI;
    const radius=.83+random()*.023,outer=radius+.236+random()*.096;
    const shape=new T.Shape();
    shape.absellipse(0,0,outer,outer*.943,a,b,false,0);
    shape.lineTo(Math.cos(b)*radius,Math.sin(b)*radius*.96);
    shape.absellipse(0,0,radius,radius*.96,b,a,true,0);
    shape.closePath();
    const base=new T.ExtrudeGeometry(shape,{depth:.26+random()*.048,bevelEnabled:true,bevelThickness:.014,
      bevelSize:.013,bevelSegments:2,curveSegments:3});
    base.translate(0,1.16,-.065+random()*.056);
    if(i===Math.floor(count/2)){
      for(let v=0;v<base.attributes.position.count;v++){
        const at=base.attributes.position;
        at.setY(v,at.getY(v)+Math.max(0,at.getY(v)-2.075)*.52);
        at.setZ(v,at.getZ(v)+.023);
      }
      base.computeVertexNormals();
    }
    color.copy(ash).lerp(fired,.29+random()*.52).lerp(red,random()*.28);
    const tints=new Float32Array(base.attributes.position.count*3);
    for(let v=0;v<tints.length;v+=3){tints[v]=color.r;tints[v+1]=color.g;tints[v+2]=color.b;}
    base.setAttribute("color",new T.BufferAttribute(tints,3));
    pieces.push(base);
  }
  const ring=mergeGeometries(pieces);
  for(const piece of pieces)piece.dispose();
  return ring;
}

function clayTunnel(){
  const position=[],color=[],indices=[],n=35,len=13;
  const gold=new T.Color("#73505a"),soot=new T.Color("#25232b"),tone=new T.Color();
  for(let row=0;row<=len;row++)for(let i=0;i<=n;i++){
    const t=row/len,a=i/n*PI;
    const bend=1+.035*Math.sin(a*13+t*7)+.060*Math.sin(a*7+t*9);
    position.push(Math.cos(a)*.844*bend,1.157+Math.sin(a)*.785*bend,-.87+1.072*t);
    const deposit=(.5+.5*Math.cos(t*46.4+Math.sin(a*21.)*.58))*.13;
    tone.copy(soot).lerp(gold,.24+t*.45+deposit+t*.16*Math.cos(a*4.));
    color.push(tone.r,tone.g,tone.b);
    if(row<len&&i<n){
      const p=row*(n+1)+i;
      indices.push(p,p+n+1,p+1,p+1,p+n+1,p+n+2);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

function refractory(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
  material.customProgramCacheKey=()=>"refractory-soot-stone";
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 hearthSite;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nhearthSite=position;");
    shader.fragmentShader="varying vec3 hearthSite;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 q=hearthSite;
      float grains=sin(q.x*134.+q.y*170.)*cos(q.y*111.+q.z*127.);
      float slag=pow(.5+.5*cos(q.y*86.+q.x*45.+q.z*81.),10.);
      float overall=sin(q.x*23.4+q.z*37.+sin(q.y*38.)*1.45)*cos(q.y*25.+q.z*11.2);
      float fine=1.-smoothstep(.41,2.3,length(fwidth(q))*159.);
      float radius=length(vec2(q.x,(q.y-1.16)/.96));
      float dust=(1.-smoothstep(.85,1.11,radius))*(.58+.42*sin(q.x*13.4+q.y*18.));
      diffuseColor.rgb*=.91+overall*.106+grains*.13*fine-slag*.18*fine-dust*.39;
    `);
  };
  return material;
}

export function forgeHearth(root,x,y,z,size,time,heat,variant){
  portal??=stones();lining??=clayTunnel();masonry??=refractory();
  const hearth=joint(root,x,y,z);hearth.scale.setScalar(size);
  const wedge=new T.Mesh(portal,masonry),shroud=new T.Mesh(lining,masonry);
  wedge.castShadow=wedge.receiveShadow=true;
  shroud.receiveShadow=true;
  hearth.add(wedge,shroud);
  const backing=furnaceFire(time,heat);
  backing.position.set(0,.50,-.37);
  backing.scale.set(1.62,1.49,1);
  hearth.add(backing);
  const flame=Array.from({length:3},(_,index)=>{
    const ember=emberVolume(hearth);
    const bias=(index-1)*.35;
    ember.mesh.position.set(bias,.72+(index===1?.12:0),.023+(index%2)*.05);
    ember.mesh.scale.set(.39,.73+(index===1?.36:.03),.43);
    ember.mesh.renderOrder=6;
    ember.uniforms.seed.value=variant*2.86+index*4.71;
    return ember;
  });
  const sootMouth=new T.Mesh(new T.PlaneGeometry(1.51,.61),new T.MeshStandardMaterial({color:"#35252a",roughness:1}));
  sootMouth.position.set(0,.708,-.724);
  sootMouth.userData={geometry:true,material:true};hearth.add(sootMouth);
  return {update(quality){
    let volume=0;
    for(const [i,{mesh,uniforms}] of flame.entries()){
      const t=time.value,throb=.92+.11*Math.sin(t*(3.1+i*.63)+variant+i);
      mesh.visible=quality!=="light"||i===1;
      if(mesh.visible)volume++;
      mesh.rotation.z=.04*Math.sin(t*3.87+i*.83+variant)-.11*(i-1);
      mesh.scale.y=(.72+(i===1?.34:.03))*throb*(.89+heat.value*.19);
      uniforms.clock.value=t;uniforms.heat.value=.66+heat.value*.39;
      uniforms.billow.value=.21+.11*Math.sin(t*2.8+i*TAU/3);
    }
    return volume;
  }};
}
