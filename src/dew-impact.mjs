import * as T from "three";
import { blend, seeded, smooth, TAU } from "./visual.mjs";
import { cloakRunoff } from "./dew-runoff-film.mjs";

const soak={value:new T.Vector3()};
const mark={value:new T.Vector3()};
const localFromWorld={value:new T.Matrix4()};

export function wetWoodlandCoat(material) {
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+"-woodland-runoff";
  material.onBeforeCompile=function(shader,renderer) {
    compile.call(this,shader,renderer);
    Object.assign(shader.uniforms,{woodlandSoak:soak,woodlandMark:mark,woodlandLocal:localFromWorld});
    shader.fragmentShader=`
      uniform vec3 woodlandSoak;
      uniform vec3 woodlandMark;
      uniform mat4 woodlandLocal;
    `+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      float wetCoat=0.,wetBeads=0.;
      if(woodlandSoak.x>.002){
        vec3 stain=(woodlandLocal*vec4(dewWorldPosition,1.)).xyz-woodlandMark;
        float age=woodlandSoak.y;
        float radius=(.14+.26*smoothstep(.008,.29,age))*woodlandSoak.z;
        float side=length(stain.xz);
        float pattern=sin(stain.x*39.7+sin(stain.z*31.3+stain.y*4.)*.59)*
          cos(stain.z*32.3+sin(stain.x*29.3+stain.y*4.7)*.46);
        vec3 core=stain+vec3(0.,.044,0.);
        float bloom=1.-smoothstep(.38,1.,length(core*vec3(1.,1.32,1.))/radius);
        float channel=pow(.5+.5*pattern,3.1);
        float run=1.-smoothstep(.17,.83,side/(radius*(.62+channel*.70)));
        run*=smoothstep(-.06,.09,-stain.y)*(1.-smoothstep(.11,.51+channel*.37+age*.13,-stain.y));
        float grain=.79+.21*sin(stain.y*74.1+stain.x*41.3)*sin(stain.z*81.7-stain.x*17.);
        wetCoat=min(1.,woodlandSoak.x*max(bloom,run*.87)*grain);
        wetBeads=wetCoat*pow(channel,2.)*(.33+.67*pow(.5+.5*sin(stain.y*71.+age*18.+pattern*4.1),5.));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.65,.76),wetCoat);
        roughnessFactor=mix(roughnessFactor,.19,wetCoat*.80+wetBeads*.20);
      }
    `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(.21,.42,.53)*wetBeads*.15;
    `);
  };
}

export function woodlandRunoff(parent) {
  const count=34,random=seeded(89539);
  const film=cloakRunoff(parent);
  const seeds=Array.from({length:count},()=>[random(),random(),random(),random()]);
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,9,6),new T.MeshPhysicalMaterial({
    color:"#aed9e1",roughness:.124,clearcoat:.92,clearcoatRoughness:.11,
    emissive:"#377991",emissiveIntensity:.091
  }),count);
  drops.frustumCulled=false;drops.visible=false;drops.count=0;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(drops);
  const bead=new T.Object3D(),spot=new T.Vector3(),origin=new T.Vector3();
  let started=-Infinity,receiver=null,volume=0,hemDrops=0;

  function hit(actor,point,source,time,force) {
    receiver=actor.cloak?.mesh??actor.body;
    const contact=film.paint(actor.cloak,source,point);
    if(contact)spot.copy(contact);else spot.set(...point);
    receiver.worldToLocal(spot);
    started=time;volume=force;
  }
  function clear() {
    soak.value.set(0,0,1);drops.visible=false;drops.count=0;receiver=null;
    hemDrops=0;film.clear();
  }
  function draw(time,terrain,light,still) {
    if(!receiver)return;
    const age=time-started;
    if(still||age>=2.52){clear();return;}
    const strength=smooth(0,.061,age)*(1-smooth(.71,2.52,age))*Math.min(1.24,volume*1.11);
    soak.value.set(strength,age,Math.max(.81,volume));
    mark.value.copy(spot);
    receiver.updateWorldMatrix(true,false);
    localFromWorld.value.copy(receiver.matrixWorld).invert();
    film.draw(age,strength,light);
    let shown=0;
    hemDrops=0;
    for(let i=0;i<(light?15:count);i++) {
      const [start,u,v,w]=seeds[i];
      const slips=i%3===0&&film.hem(i,origin);
      const t=age-(slips?blend(.63,1.29,start):blend(.225,.985,start));
      if(t<0||t>.66)continue;
      const angle=u*TAU,side=.11+v*.20;
      if(!slips){
        origin.set(spot.x+Math.sin(angle)*side,spot.y-.13-w*.14,spot.z+Math.cos(angle)*side*.64);
        receiver.localToWorld(origin);
      }
      const y=origin.y-t*(slips?.18:.32+v*.21)-4.65*t*t;
      if(y<=terrain(origin.x,origin.z)+.045)continue;
      const size=((slips?.025:.016)+u*v*.026)*smooth(0,.038,t)*(1-smooth(.36,.66,t));
      bead.position.set(origin.x+Math.sin(angle)*t*.25,y,origin.z+Math.cos(angle)*t*.21);
      bead.scale.set(size,size*(1.20+t*2.5),size*.91);
      bead.updateMatrix();drops.setMatrixAt(shown++,bead.matrix);
      if(slips)hemDrops++;
    }
    drops.count=shown;drops.visible=shown>0;drops.instanceMatrix.needsUpdate=true;
  }

  return {hit,clear,draw,get report(){return {strength:soak.value.x,drops:drops.count,channels:film.paths,sheets:film.shown,hemDrops};}};
}
