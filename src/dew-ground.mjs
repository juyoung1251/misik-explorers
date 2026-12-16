import * as T from "three";
import { PI, TAU, clamp, seeded, smooth } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const spreadDirection=new T.Vector2(.78,.62).normalize();
const emptyContact=()=>new T.Vector4(0,0,1,1);
const activeFor=2.8;

function clearingTrack(x,z,center){
  const depth=z-center;
  const bend=-1.09-depth*.29+.43*Math.sin(depth*.52);
  const lane=Math.hypot((x-bend)*.76,Math.max(0,depth-5.35,-5.36-depth)*1.64);
  const opening=Math.hypot((x+.01)*.63,(depth+.16)*1.22)+.19*Math.sin(x*2.4+depth*1.20);
  return Math.min(lane,opening+.43);
}

const groundOcclusion=`
  uniform vec4 forestContacts[3], forestFootprints[3];
  float forestShade(vec2 p){
    float transmission=1.;
    for(int i=0;i<3;i++){
      vec4 actor=forestContacts[i],foot=forestFootprints[i];
      vec2 delta=p-actor.xy;
      float height=foot.w;
      vec2 closest=vec2(delta.x*foot.y-delta.y*foot.x,
        delta.x*foot.x+delta.y*foot.y);
      vec2 sole=closest/actor.zw;
      float tight=exp(-dot(sole,sole)*2.2)*.57;
      vec2 offset=delta-vec2(.78,.62)*(.24+height*.45+actor.z*.19);
      offset=vec2(dot(offset,vec2(.78,.62)),dot(offset,vec2(-.62,.78)));
      vec2 trail=offset/vec2(actor.z*(1.39+height*.38),actor.w*(.89+height*.48));
      float penumbra=exp(-dot(trail,trail)*1.46)*.44;
      float opacity=min(.70,(tight*(1.-smoothstep(.11,.72,height))+penumbra)*foot.z);
      transmission*=1.-opacity;
    }
    return transmission;
  }
`;

const floorNoise=`
  float fieldHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float fieldNoise(vec2 p){
    vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(fieldHash(i),fieldHash(i+vec2(1.,0.)),f.x),
      mix(fieldHash(i+vec2(0.,1.)),fieldHash(i+vec2(1.)),f.x),f.y);
  }
`;

function clearingSurface(root,terrain,uniforms){
  const geometry=new T.PlaneGeometry(88,88,148,140);
  geometry.rotateX(-PI/2);
  const position=geometry.attributes.position,site=[];
  const center=terrain.center;
  for(let i=0;i<position.count;i++){
    const u=position.getX(i)/44,v=position.getZ(i)/44;
    // Spend most of the terrain samples where the player can see the forest floor up close.
    const x=(u*.37+Math.sign(u)*Math.abs(u)**2.5*.63)*44;
    const z=(v*.37+Math.sign(v)*Math.abs(v)**2.5*.63)*44+center;
    const path=terrain.path(x,z),bank=terrain.bank(x,z);
    const clearing=Math.hypot(x*.87,(z-center)*.74);
    const edge=(1-smooth(5.2,10.7,clearing))*.55;
    site.push((1-smooth(.31,1.61,path))*.92,bank,edge);
    position.setXYZ(i,x,terrain.height(x,z)-.021,z);
    geometry.attributes.uv.setXY(i,x*.48,z*.48);
  }
  geometry.setAttribute("site",new T.Float32BufferAttribute(site,3));
  geometry.computeVertexNormals();
  const paint=new T.MeshStandardMaterial({bumpMap:terrain.soil,bumpScale:.035,roughness:.91});
  paint.customProgramCacheKey=()=>"dew-clearing-earth";
  paint.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=`attribute vec3 site;varying vec3 groundSite,groundPoint;
      `+shader.vertexShader.replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
        groundSite=site;groundPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=`varying vec3 groundSite,groundPoint;
      uniform sampler2D forestSoil,forestMoss;
      uniform vec4 forestSplash;uniform vec2 forestSplashDirection;
      ${floorNoise+groundOcclusion}
      `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 p=groundPoint.xz;
        float broad=fieldNoise(p*.91)*.59+fieldNoise(p*2.13+2.8)*.41;
        float small=fieldNoise(p*7.3+vec2(1.,-1.))*.64+fieldNoise(p*23.7)*.36;
        float angularStone=fieldNoise(vec2(p.x*38.1-p.y*13.62,p.y*35.7+p.x*9.0));
        float terrestrial=groundSite.x*(.90+.10*small);
        float ruts=terrestrial+(1.-groundSite.z)*.10;
        float membrane=(.31+broad*.45+small*.22)*(1.-ruts*.91)+groundSite.z*.13;
        float strands=smoothstep(.46,.71,membrane+fieldNoise(p*15.8)*.098);
        float forestEdge=smoothstep(.87,1.16,groundSite.y);
        vec3 clay=texture2D(forestSoil,p*vec2(.38,.41)).rgb*mix(.80,1.17,small);
        float clayWarm=smoothstep(.31,.76,broad)*(.4+.6*groundSite.z);
        vec3 dusty=mix(clay*vec3(.94,.90,.70),clay*vec3(1.31,1.21,.94),clayWarm);
        vec3 green=texture2D(forestMoss,p*.53).rgb;
        vec3 moss=mix(green*vec3(.74,.92,.59),green*vec3(1.20,1.28,.76),membrane);
        vec3 earth=mix(dusty,moss,strands*forestEdge*.92);
        earth=mix(earth,vec3(.117,.144,.117)*(.77+small*.54),1.-forestEdge);
        float loamSpecks=smoothstep(.70,.98,angularStone)*smoothstep(.27,.65,small);
        earth+=vec3(.062,.049,.020)*loamSpecks*(.77+terrestrial*.46);
        vec2 incoming=p-forestSplash.xy;
        float bow=dot(incoming,forestSplashDirection);
        float sprayDistance=length(vec2(bow*.69,dot(incoming,vec2(-forestSplashDirection.y,forestSplashDirection.x))));
        float age=forestSplash.z,amplitude=forestSplash.w;
        float spreading=.22+.72*smoothstep(0.,.52,age);
        float scatter=fieldNoise(incoming*18.7);
        float soaked=amplitude*(1.-smoothstep(1.18,2.80,age))*(1.-smoothstep(spreading*.38,spreading, sprayDistance+scatter*.19));
        float spray=smoothstep(.64,.88,scatter)*smoothstep(.052,.20,age)*(1.-smoothstep(.16,.61,age));
        soaked=max(soaked,amplitude*spray*.61*(1.-smoothstep(.38,1.48,abs(sprayDistance-spreading*.79))));
        soaked*=forestEdge;
        vec3 grounded=mix(vec3(.42,.45,.49),vec3(1.),forestShade(p));
        diffuseColor.rgb*=mix(earth,earth*vec3(.50,.66,.68)+vec3(.007,.024,.029),soaked*.91)*grounded;
      `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.32,soaked);
      `);
  };
  const floor=new T.Mesh(geometry,dappledMaterial(paint,"groundPoint"));
  floor.receiveShadow=true;
  floor.userData={geometry:true,material:true};
  root.add(floor);
}

function grassFan(){
  const random=seeded(4220),positions=[],uv=[],indices=[];
  for(let blade=0;blade<5;blade++){
    const angle=blade*2.399+random(),s=Math.sin(angle),c=Math.cos(angle),offset=.14+random()*.18;
    const x=c*offset,z=s*offset,height=.48+random()*.49,width=.058+random()*.068;
    const curl=.30+random()*.31;
    for(let row=0;row<=4;row++){
      const t=row/4,lean=curl*t*t;
      const spread=width*(1-t**1.14)+.003;
      const base=positions.length/3;
      for(const side of [-1,0,1]){
        const arch=side===0?Math.sin(t*PI)*.065:0;
        positions.push(x+c*lean+side*s*spread,t*height+arch,z+s*lean-side*c*spread);
        uv.push((side+1)*.5,t);
      }
      if(row<4)indices.push(base,base+1,base+3,base+1,base+4,base+3,
        base+1,base+2,base+4,base+2,base+5,base+4);
    }
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  shape.setIndex(indices);shape.computeVertexNormals();
  return shape;
}

function clearingTufts(root,terrain,uniforms) {
  const rand=seeded(767414),places=[];
  const colonies=[[-4.25,-10.24,2.11,2.29,248],[1.86,-9.09,2.19,1.53,170],
    [-3.31,-14.52,2.55,1.45,225],[.38,-15.60,3.22,1.17,201],[2.16,-12.16,1.12,1.82,144],
    [4.80,-13.25,1.71,.88,123],[-1.04,-10.52,1.32,1.64,141]];
  for(const [cx,cz,rx,rz,count] of colonies)for(let i=0;i<count;i++){
    const angle=i*2.39996,scatter=Math.sqrt(rand()),x=cx+Math.cos(angle)*rx*scatter,z=cz+Math.sin(angle)*rz*scatter;
    const path=terrain.path(x,z),bank=terrain.bank(x,z);
    if(bank<.99||path<.53&&rand()<.89)continue;
    const n=.37+.29*Math.sin(x*4.61+z*3.92)+.20*Math.sin(x*7.81-z*5.1);
    if(rand()<n*.60)continue;
    const height=(.069+rand()*.180)*(.43+.57*smooth(.45,1.57,path))*(.63+.37*smooth(.10,1,scatter));
    places.push([x,z,height,angle]);
  }
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.85});
  material.customProgramCacheKey=()=>"dew-rippling-tufts";
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=`uniform float meadowClock,meadowStill;
      uniform vec4 forestContacts[3],forestFootprints[3],forestGust,forestSplash;
      uniform vec2 forestGustStart;
      varying vec3 meadowPoint;varying vec2 blade;
      `+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
        blade=uv;
        vec2 base=instanceMatrix[3].xz;
        float weight=blade.y*blade.y;
        float wind=sin(meadowClock*2.02+dot(base,vec2(1.83,.84)))*.040;
        float ripples=0.;vec2 push=vec2(wind,wind*.58);
        float pressed=0.;
        for(int i=0;i<3;i++){
          vec2 delta=base-forestContacts[i].xy;
          float nearFoot=1.-smoothstep(.13,.59+forestContacts[i].z*.24,length(delta));
          float pressure=nearFoot*forestFootprints[i].z*(1.-smoothstep(.056,.48,forestFootprints[i].w));
          pressed=max(pressed,pressure);
          push+=normalize(delta+vec2(.0001))*pressure*.084;
        }
        if(meadowStill<.5){
          vec2 gustSpan=forestGust.xy-forestGustStart;
          vec2 gustDir=normalize(gustSpan+vec2(.0001));
          vec2 air=base-forestGustStart;
          float head=dot(air,gustDir)-smoothstep(.17,.56,forestGust.z)*length(gustSpan);
          float crosswind=abs(dot(air,vec2(-gustDir.y,gustDir.x)));
          float gust=forestGust.w*exp(-head*head*2.2-crosswind*crosswind*1.6)*
            smoothstep(.045,.23,forestGust.z)*(1.-smoothstep(.51,.86,forestGust.z));
          vec2 spray=base-forestSplash.xy;
          float water=forestSplash.w*smoothstep(.0,.07,forestSplash.z)*(1.-smoothstep(.16,.57,forestSplash.z));
          float shore=length(spray)-forestSplash.z*3.8;
          ripples=water*exp(-shore*shore*5.0);
          push+=gustDir*gust*.115+normalize(spray+vec2(.0001))*ripples*.070;
        }
        vec2 ax=instanceMatrix[0].xz,bx=instanceMatrix[2].xz;
        transformed.xz+=vec2(dot(push,ax)/dot(ax,ax),dot(push,bx)/dot(bx,bx))*weight;
        transformed.y*=1.-max(pressed*.58,ripples*.27)*weight;
      `).replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
        meadowPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=`varying vec3 meadowPoint;varying vec2 blade;
      ${groundOcclusion}
      `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float fiber=1.-smoothstep(.016,.091,abs(blade.x-.49));
        float sun=smoothstep(.22,1.,blade.y);
        float grounding=forestShade(meadowPoint.xz);
        vec3 grass=mix(vec3(.40,.49,.29),vec3(1.19,1.11,.76),sun);
        diffuseColor.rgb*=grass*(.59+.41*grounding)+fiber*.017*sun;
      `);
  };
  const tufts=new T.InstancedMesh(grassFan(),dappledMaterial(material,"meadowPoint"),places.length);
  const pose=new T.Object3D(),olive=new T.Color("#505d30"),firstLight=new T.Color("#9da452"),tone=new T.Color();
  places.forEach(([x,z,h,angle],i)=>{
    const y=terrain.height(x,z)-.021;
    pose.position.set(x,y,z);
    pose.rotation.set((rand()-.5)*.18,angle,(rand()-.5)*.23);
    const width=.12+h*.86;
    pose.scale.set(width,h,width*(.85+rand()*.32));pose.updateMatrix();
    tufts.setMatrixAt(i,pose.matrix);
    tufts.setColorAt(i,tone.copy(olive).lerp(firstLight,.16+rand()*.82));
  });
  tufts.receiveShadow=true;
  tufts.userData={geometry:true,material:true};
  tufts.computeBoundingSphere();root.add(tufts);
  return places.length;
}

function fallenLeaves(root,terrain,uniforms){
  const shape=new T.BufferGeometry(),positions=[],uv=[],indices=[];
  const segments=8;
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    const edge=(i%2?.92:1.05)*.38*Math.sin(t*PI)**.78;
    for(let side=-1;side<=1;side++){
      const curve=(side*side*.092+.049)*Math.sin(t*PI)+t**4*.126;
      positions.push(Math.sin(t*3.4)*.094+edge*side,curve,t);
      uv.push((side+1)*.5,t);
      if(i<segments&&side<1){
        const a=i*3+side+1;
        indices.push(a,a+3,a+1,a+1,a+3,a+4);
      }
    }
  }
  shape.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));shape.setIndex(indices);
  shape.computeVertexNormals();
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.84});
  material.customProgramCacheKey=()=>"dew-floor-leaf-litter";
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=`varying vec3 litterPoint;varying vec2 leaflet;
      `+shader.vertexShader.replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
        leaflet=uv;litterPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=`varying vec3 litterPoint;varying vec2 leaflet;
      ${groundOcclusion}
      `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float rim=abs(leaflet.x-.50);
        float stem=1.-smoothstep(.013,.067,rim);
        float veins=pow(.5+.5*cos((leaflet.y-rim*.63)*87.),13.)*(1.-smoothstep(.17,.50,rim));
        float light=.84+.23*leaflet.y+stem*.104+veins*.11-rim*.20;
        diffuseColor.rgb*=light*(.56+.44*forestShade(litterPoint.xz));
      `);
  };
  const rand=seeded(252677),count=980;
  const leaves=new T.InstancedMesh(shape,dappledMaterial(material,"litterPoint"),count);
  const pose=new T.Object3D(),tone=new T.Color();
  const dyes=["#a8874f","#ba9c59","#866644","#66814c","#584c30","#9b693e","#737b42"];
  let placed=0;
  for(let i=0;i<count*2&&placed<count;i++){
    const local=i%7<5;
    const x=(rand()-.54)*(local?20:40),z=terrain.center+(rand()-.49)*(local?16:37);
    const path=terrain.path(x,z),bank=terrain.bank(x,z);
    if(bank<1.02||path<.68&&rand()<.71)continue;
    const height=terrain.height(x,z),angle=rand()*TAU,sine=Math.sin(angle),cosine=Math.cos(angle);
    const pitch=(terrain.height(x+sine*.24,z+cosine*.24)-height)/.24;
    const roll=(terrain.height(x+cosine*.24,z-sine*.24)-height)/.24;
    const scale=.043+rand()**2*.14;
    pose.position.set(x,height-.014,z);
    pose.rotation.set(-Math.atan(pitch),angle,Math.atan(roll),"YXZ");
    pose.scale.set(scale*(.66+rand()*.60),scale,scale);
    pose.updateMatrix();leaves.setMatrixAt(placed,pose.matrix);
    leaves.setColorAt(placed++,tone.set(dyes[i%dyes.length]).multiplyScalar(.66+rand()*.41));
  }
  leaves.count=placed;leaves.receiveShadow=true;
  leaves.userData={geometry:true,material:true};
  leaves.computeBoundingSphere();root.add(leaves);
}

export function dewGround(root,terrain){
  const {path:oldTrail,center}=terrain;
  terrain={...terrain,path:(x,z)=>Math.min(oldTrail(x,z),clearingTrack(x,z,center))};
  const points=[emptyContact(),emptyContact(),emptyContact()];
  const footprints=points.map(()=>new T.Vector4());
  const splash=new T.Vector4(),direction=new T.Vector2(1,0),gust=new T.Vector4(),gustStart=new T.Vector2();
  const clock={value:0},motion={value:0};
  const uniforms={
    forestSoil:{value:terrain.soil},forestMoss:{value:terrain.moss},
    forestContacts:{value:points},forestFootprints:{value:footprints},
    forestSplash:{value:splash},forestSplashDirection:{value:direction},
    forestGust:{value:gust},forestGustStart:{value:gustStart},
    meadowClock:clock,meadowStill:motion
  };
  clearingSurface(root,terrain,uniforms);
  const tufts=clearingTufts(root,terrain,uniforms);
  fallenLeaves(root,terrain,uniforms);
  let splashTime=-Infinity,splashStrength=0,settled=0;
  return {
    soak(target,source,time,force){
      splash.x=target[0];splash.y=target[2];
      direction.set(target[0]-source[0],target[2]-source[2]);
      if(direction.lengthSq()<1e-7) direction.copy(spreadDirection);else direction.normalize();
      splashTime=time;splashStrength=clamp(force,.27,1);
    },
    update(time,still,hero,ally,rival,duel) {
      motion.value=Number(still);
      clock.value=still?0:time;
      splash.z=clamp(time-splashTime,0,activeFor);
      splash.w=time-splashTime<activeFor?splashStrength:0;
      settled=0;
      for(const [i,actor] of [hero,ally,rival].entries()){
        const shadow=actor?.contactShadow;
        if(!shadow||!actor.root.visible){footprints[i].z=0;continue;}
        const {x,y,z}=actor.root.position,angle=actor.root.rotation.y,scale=actor.root.scale.x;
        if(terrain.bank(x,z)<.88){footprints[i].z=0;continue;}
        const jump=duel&&i>0&&duel.hostile===(i===2)?duel.pose.lift:0;
        const gap=Math.max(0,y-terrain.height(x,z)-.06)+jump;
        const width=shadow.scale.x*scale*.66,depth=shadow.scale.y*scale*.66;
        points[i].set(x,z,Math.max(.15,width),Math.max(.15,depth));
        footprints[i].set(Math.sin(angle),Math.cos(angle),
          (.43+shadow.material.opacity*1.19)*(1-smooth(.08,.88,gap)*.48),gap);
        settled++;
      }
      gust.w=0;
      if(!still&&duel?.pose.element==="sporeGust"&&duel.pose.age<.86&&duel.hostile){
        gust.set(duel.A[0],duel.A[2],duel.pose.age,1);
        gustStart.set(duel.B[0],duel.B[2]);
      }
    },
    get report(){return {tufts,contacts:settled,wet:splash.w>0,gust:gust.w>0};}
  };
}
