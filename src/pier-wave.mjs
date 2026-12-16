import * as T from "three";
import { PI, TAU, blend, clamp, seeded, smooth } from "./visual.mjs";

export const TIDE_RELEASE=.302;
const span=43,section=27;
const roll=new T.CatmullRomCurve3([
  [-1.12,.012],[-.88,.068],[-.60,.192],[-.35,.508],[-.207,.937],[-.084,1.118],
  [.130,1.172],[.334,1.062],[.466,.875],[.478,.713]
].map(([x,y])=>new T.Vector3(x,y,0)));
const curl=Array.from({length:section},(_,i)=>roll.getPoint(i/(section-1)));

function surgeMesh(parent){
  const position=new T.BufferAttribute(new Float32Array(span*section*3),3).setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  for(let i=0;i<span;i++)for(let j=0;j<section;j++){
    const k=i*section+j;
    uv.push(i/(span-1),j/(section-1));
    if(i+1<span&&j+1<section)index.push(k,k+section,k+1,k+1,k+section,k+section+1);
  }
  geometry.setAttribute("position",position);geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("normal",new T.BufferAttribute(new Float32Array(span*section*3),3).setUsage(T.DynamicDrawUsage));
  geometry.setIndex(index);
  const flow={value:0},survival={value:0};
  function material(transmitted){
    const m=new T.MeshPhysicalMaterial({color:transmitted?"#cff6ed":"#459899",transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true,roughness:.20,transmission:transmitted?.83:0,ior:1.333,thickness:.47,
      attenuationColor:"#54b9c8",attenuationDistance:1.15,clearcoat:.51,clearcoatRoughness:.22});
    m.customProgramCacheKey=()=>"pier-breaking-water";
    m.onBeforeCompile=shader=>{
      shader.uniforms.surgeTime=flow;shader.uniforms.surgeFade=survival;
      shader.vertexShader="varying vec2 surgeUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nsurgeUV=uv;");
      shader.fragmentShader="varying vec2 surgeUV;uniform float surgeTime,surgeFade;\n"+
        shader.fragmentShader.replace("#include <color_fragment>",`
          #include <color_fragment>
          vec2 st=surgeUV;
          float twist=sin(st.x*30.9+st.y*16.7-surgeTime*19.3);
          float veins=sin(st.x*121.+st.y*62.+twist*1.9+surgeTime*24.)*cos(st.x*81.-st.y*101.+surgeTime*19.);
          float small=pow(.5+.5*sin(st.x*92.+sin(st.y*54.)+st.y*81.-surgeTime*32.),7.);
          float broken=.037*sin(st.x*73.+surgeTime*12.)+.023*sin(st.x*171.-surgeTime*17.);
          float cap=smoothstep(.71,.94,st.y+broken);
          float rake=pow(.5+.5*sin(st.x*55.-st.y*34.+twist*1.15-surgeTime*21.),7.);
          float lip=clamp(cap*(.71+.25*veins)+rake*cap*.54+small*.16,0.,.99);
          float edge=smoothstep(0.,.14,st.x)*(1.-smoothstep(.86,1.,st.x))*smoothstep(.0,.23,st.y);
          diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.30,.68,.78),vec3(.78,.94,.91),.18+lip*.79);
          diffuseColor.a*=surgeFade*edge*(.59+lip*.41);
        `).replace("#include <roughnessmap_fragment>",`
          #include <roughnessmap_fragment>
          roughnessFactor+=lip*.31;
        `).replace("#include <emissivemap_fragment>",`
          #include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(.44,.72,.71)*lip*.86;
        `).replace("#include <transmission_fragment>",`
          #include <transmission_fragment>
          #ifdef USE_TRANSMISSION
            totalDiffuse=mix(totalDiffuse,diffuseColor.rgb*.69,lip*.76);
            material.transmissionAlpha=1.;
          #endif
        `);
    };
    return m;
  }
  const glass=new T.Mesh(geometry,material(true)),lite=new T.Mesh(geometry,material(false));
  for(const m of [glass,lite]){m.renderOrder=5;m.visible=false;m.frustumCulled=false;parent.add(m);}
  return {glass,lite,hide(){glass.visible=lite.visible=false;},
    draw(age,x,y,z,dx,dz,width,lift,power,light){
      for(let i=0;i<span;i++){
        const u=i/(span-1),lane=u*2-1,side=lane*width;
        const crest=Math.sin(u*PI)**.64*(.91+.10*Math.cos(u*7.8)+.09*Math.sin(u*31.+age*15.));
        for(let j=0;j<section;j++){
          const v=j/(section-1),profile=curl[j];
          const breakline=Math.sin(u*79.+age*24.)*.035*v**3;
          const ahead=profile.x*(.74+lift*.24)-Math.abs(lane)**2*.26+.12*lift*lane+breakline;
          const height=(profile.y+.037*Math.sin(u*34+v*6-age*16)*v)*crest*lift;
          position.setXYZ(i*section+j,x+dx*ahead-dz*side,y+height,z+dz*ahead+dx*side);
        }
      }
      position.needsUpdate=true;geometry.computeVertexNormals();
      flow.value=age;survival.value=power;
      glass.visible=!light;lite.visible=light;
    }};
}

function seaSpray(parent){
  const capacity=124,random=seeded(37921);
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshPhysicalMaterial({
    color:"#a9d5dd",roughness:.26,clearcoat:.76,clearcoatRoughness:.13,
    emissive:"#92d8db",emissiveIntensity:.19
  }),capacity);
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);
  const seeds=Array.from({length:capacity},()=>[random(),random(),random(),random()]);
  const transform=new T.Object3D(),velocity=new T.Vector3(),up=new T.Vector3(0,1,0),color=new T.Color();
  const water=new T.Color("#5496a4"),foam=new T.Color("#e7fbef");
  return {
    clear(){mesh.count=0;mesh.visible=false;},
    draw(age,release,contact,origin,target,dx,dz,progress,spread,lift,light){
      const count=light?34:capacity,after=age-contact;
      let written=0;
      for(let i=0;i<count;i++){
        const [a,b,c,d]=seeds[i],lane=d*2-1;
        let x,y,z,size,along,side,vertical;
        if(after<0){
          const elapsed=age-release-a*.131;
          if(elapsed<0||i%3===0)continue;
          const point=clamp(progress-c*.26,0,1);
          along=.051+c*.33;
          side=lane*spread*(.57+b*.36);
          x=blend(origin[0],target[0],point)+dx*along-dz*side;
          z=blend(origin[2],target[2],point)+dz*along+dx*side;
          vertical=lift*(.71+(1-Math.abs(lane))*.39);
          y=blend(origin[1],target[1],point)+vertical+Math.sin(elapsed*7.4)*(.06+.20*c);
          size=(.017+c*.045)*smooth(.011,.085,elapsed);
        }else{
          const t=after-a*.091,life=.35+b*.30;
          if(t<0||t>=life)continue;
          along=(.43+c*2.52)*t;
          side=lane*(.22+.76*c+(.81+a*1.54)*t);
          x=target[0]+dx*along-dz*side;z=target[2]+dz*along+dx*side;
          const bounce=1.19+c*2.22;
          y=target[1]+.26+d*.53+bounce*t-5.68*t*t;
          if(y<target[1])continue;
          vertical=bounce-11.36*t;
          size=(.014+c*b*.081)*(1-smooth(life*.48,life,t));
        }
        if(size<.005)continue;
        transform.position.set(x,y,z);
        velocity.set(dx*1.12-dz*lane*.74,vertical,dz*1.12+dx*lane*.74);
        transform.quaternion.setFromUnitVectors(up,velocity.normalize());
        transform.scale.set(size,size*(1.04+b*1.72),size*.83);
        transform.updateMatrix();
        mesh.setMatrixAt(written,transform.matrix);
        mesh.setColorAt(written,color.copy(water).lerp(foam,.41+d*.59));
        written++;
      }
      mesh.count=written;mesh.visible=written>0;mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    },
    get count(){return mesh.count;}
  };
}

export function pierWave(parent){
  const crest=surgeMesh(parent),wash=surgeMesh(parent),spray=seaSpray(parent);
  let event,origin,reach,phase="",wetTrack=null;
  function clear(){crest.hide();wash.hide();spray.clear();phase="";wetTrack=null;}
  function draw(fx,age,contact,source,target,sockets,light){
    const after=age-contact;
    if(event!==fx){event=fx;origin=reach=null;}
    if(age<TIDE_RELEASE){phase="gather";return;}
    if(!origin)origin=sockets?.length===2
      ?[(sockets[0][0]+sockets[1][0])*.5,source[1],(sockets[0][2]+sockets[1][2])*.5]
      :source;
    if(!reach)reach=target;
    const deltaX=reach[0]-origin[0],deltaZ=reach[2]-origin[2],span=Math.hypot(deltaX,deltaZ)||1;
    const dx=deltaX/span,dz=deltaZ/span;
    const progress=clamp((age-TIDE_RELEASE)/(contact-TIDE_RELEASE),0,1)**1.31;
    const spilling=smooth(0,.32,after);
    const width=.46+progress*.96+spilling*.35;
    const lift=(.24+.88*progress)*smooth(TIDE_RELEASE,TIDE_RELEASE+.071,age)*(1-smooth(.049,.354,after));
    const front=progress+spilling*.24;
    const power=smooth(TIDE_RELEASE,TIDE_RELEASE+.047,age)*(1-smooth(.075,.40,after));
    phase=after<0?"surge":after<.37?"contact":after<.73?"drain":"";
    if(power>.015)crest.draw(age,origin[0]+deltaX*front,blend(origin[1],reach[1],progress),
      origin[2]+deltaZ*front,dx,dz,width,lift,power,light);
    const secondFace=power*smooth(.41,.54,age)*(1-smooth(.11,.39,after));
    if(!light&&secondFace>.08){
      const tail=Math.max(0,front-.31);
      wash.draw(age-.081,origin[0]+deltaX*tail,Math.min(origin[1],reach[1])+.022,
        origin[2]+deltaZ*tail,dx,dz,width*1.26,lift*.48,secondFace*.65,true);
    }
    spray.draw(age,TIDE_RELEASE,contact,origin,reach,dx,dz,progress,width,lift,light);
    wetTrack={started:fx.time,origin,dx,dz,reach:span*front,width};
  }
  return {draw,clear,get wetTrack(){return wetTrack;},
    get report(){return {phase,crest:crest.glass.visible||crest.lite.visible,refracting:crest.glass.visible,drops:spray.count};}};
}
