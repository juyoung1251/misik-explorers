import * as T from "three";
import { PI, TAU, blend, clamp, seeded, smooth } from "./visual.mjs";
import { waterGround } from "./water-ground.mjs";

export const WATER_RELEASE=.263;
const rings=43, sides=16, strides=sides+1;

export function mantleWaterContact(){
  const local=new T.Vector3(),point=new T.Vector3(),across=new T.Vector3(),above=new T.Vector3();
  return function aim(cloak,source){
    const {mesh}=cloak;
    mesh.worldToLocal(local.set(...source));
    const yaw=Math.atan2(local.x,-local.z);
    const height=.694+.041*Math.cos(yaw);
    mesh.localToWorld(cloak.point(yaw,height,point));
    mesh.localToWorld(cloak.point(yaw+.032,height,across));
    mesh.localToWorld(cloak.point(yaw,height+.042,above));
    across.sub(point);
    const outward=above.sub(point).cross(across).normalize();
    return {point:point.addScaledVector(outward,.029).toArray(),normal:outward.toArray()};
  };
}

function waterJet(parent) {
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  const position=new T.BufferAttribute(new Float32Array(rings*strides*3),3).setUsage(T.DynamicDrawUsage);
  const normal=new T.BufferAttribute(new Float32Array(rings*strides*3),3).setUsage(T.DynamicDrawUsage);
  const flow=new T.BufferAttribute(new Float32Array(rings*strides),1).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<rings;i++)for(let j=0;j<=sides;j++){
    const k=i*strides+j;
    uv.push(i/(rings-1),j/sides);
    if(i+1<rings&&j<sides)index.push(k,k+strides,k+1,k+1,k+strides,k+strides+1);
  }
  geometry.setAttribute("position",position);
  geometry.setAttribute("normal",normal);
  geometry.setAttribute("waterFlow",flow);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);

  const age={value:0},fade={value:1};
  function material(refract){
    const surface=new T.MeshPhysicalMaterial({color:refract?"#d4f4f6":"#318da9",roughness:refract?.145:.27,
      transmission:refract?.86:0,ior:1.333,thickness:.48,attenuationDistance:.91,
      attenuationColor:"#5cb8db",clearcoat:.70,clearcoatRoughness:.135,specularIntensity:.87,
      transparent:!refract,depthWrite:refract,side:T.FrontSide});
    surface.customProgramCacheKey=()=>"water-jet-skin";
    surface.onBeforeCompile=shader=>{
      shader.uniforms.jetTime=age;
      shader.uniforms.jetFade=fade;
      shader.vertexShader="attribute float waterFlow;\nvarying vec3 jetCoord;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\njetCoord=vec3(uv,waterFlow);");
      shader.fragmentShader="varying vec3 jetCoord;\nuniform float jetTime,jetFade;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec3 st=jetCoord;
        float drift=st.z*34.-jetTime*55.;
        float billow=sin(drift+sin(st.y*31.4159)*1.4);
        float roll=sin(st.y*56.5487+drift*.74+billow*1.18);
        float bubbles=pow(max(0.,roll),12.)*pow(.5+.5*sin(drift*2.81+st.y*43.9823),7.);
        float filament=pow(max(0.,sin(st.y*37.6991+drift*.71+.64*sin(drift*.91))),15.);
        float ridge=smoothstep(.02,.64,sin(st.y*6.283+.44));
        float shoulder=smoothstep(.36,.69,st.x)*(1.-smoothstep(.89,1.,st.x));
        float beading=pow(.5+.5*cos(drift*2.7+sin(st.y*29.)*1.1),3.1);
        float crest=ridge*shoulder*(.18+.63*beading);
        float aeration=clamp(bubbles*.36+filament*.21+crest*.76,0.,.92);
        diffuseColor.rgb*=mix(vec3(.36,.76,.91),vec3(.93,1.,.99),clamp(.39+ridge*.26+billow*.15+crest*.32,0.,1.));
        diffuseColor.a*=jetFade;
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor+=aeration*.29;
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=(vec3(.39,.68,.80)*aeration*.36+vec3(.55,.79,.85)*crest*.23)*jetFade;
      `).replace("#include <transmission_fragment>",`
        #include <transmission_fragment>
        #ifdef USE_TRANSMISSION
          totalDiffuse=mix(totalDiffuse,diffuseColor.rgb*.60,aeration*.46);
          material.transmissionAlpha=jetFade;
        #endif
      `);
    };
    return surface;
  }
  const glass=new T.Mesh(geometry,material(true)),simple=new T.Mesh(geometry,material(false));
  for(const mesh of [glass,simple]){
    mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=4;
    parent.add(mesh);
  }
  const centers=Array.from({length:rings},()=>new T.Vector3());
  const tangent=new T.Vector3(),across=new T.Vector3(),vertical=new T.Vector3(),radial=new T.Vector3();
  const up=new T.Vector3(0,1,0);
  return {
    clear(){glass.visible=simple.visible=false;},
    draw(clock,tail,lead,path,light){
      if(lead-tail<.008)return;
      for(let i=0;i<rings;i++)path(blend(tail,lead,i/(rings-1)),centers[i]);
      const fadeOut=1-smooth(.064,.255,clock.after);
      for(let i=0;i<rings;i++){
        const t=i/(rings-1),p=blend(tail,lead,t),center=centers[i];
        tangent.subVectors(centers[Math.min(rings-1,i+1)],centers[Math.max(0,i-1)]).normalize();
        across.crossVectors(tangent,up).normalize();
        vertical.crossVectors(across,tangent).normalize();
        const swell=Math.sin(PI*t)**.66;
        const neck=smooth(0,.24,p);
        const pulse=.94+.17*Math.sin(p*17-clock.age*38)+.071*Math.sin(p*41-clock.age*57);
        const front=smooth(.37,.72,t)*(1-smooth(.81,1,t));
        const width=(.022+(.088+swell*.135+front*.132)*neck*pulse)*Math.sqrt(fadeOut);
        const tip=blend(1,.125,smooth(.78,1,t)),wake=blend(tail>.012?.17:.59,1,smooth(0,.23,t));
        for(let j=0;j<=sides;j++){
          const theta=j/sides*TAU;
          const curl=Math.sin(theta);
          const thick=width*tip*wake*(1+.15*Math.sin(theta*3+p*27-clock.age*29)+.082*Math.cos(theta*5-p*42));
          radial.copy(across).multiplyScalar(Math.cos(theta)*(1+.51*front)).addScaledVector(vertical,curl*(.73+.33*front)+Math.max(0,curl)**3*front*.42);
          const k=i*strides+j;
          position.setXYZ(k,center.x+radial.x*thick,center.y+radial.y*thick,center.z+radial.z*thick);
          flow.setX(k,p);
          radial.normalize();
          normal.setXYZ(k,radial.x,radial.y,radial.z);
        }
      }
      position.needsUpdate=normal.needsUpdate=flow.needsUpdate=true;
      age.value=clock.age;
      fade.value=fadeOut*(.65+.35*smooth(0,.18,lead));
      glass.visible=!light;simple.visible=light;
    },
    get active(){return glass.visible||simple.visible;},
    get refracting(){return glass.visible;}
  };
}

function brokenSheets(parent) {
  const spokes=32, ribs=9;
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  const positions=new T.BufferAttribute(new Float32Array(2*spokes*ribs*3),3).setUsage(T.DynamicDrawUsage);
  for(let side=0;side<2;side++)for(let i=0;i<spokes;i++)for(let j=0;j<ribs;j++){
    const k=(side*spokes+i)*ribs+j;
    uv.push(i/(spokes-1),j/(ribs-1));
    if(i+1<spokes&&j+1<ribs)index.push(k,k+1,k+ribs,k+1,k+ribs+1,k+ribs);
  }
  geometry.setAttribute("position",positions);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{elapsed:{value:0}},
    vertexShader:`varying vec2 film;
      varying vec3 eye;
      void main(){film=uv;vec4 p=modelViewMatrix*vec4(position,1.);eye=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 film;varying vec3 eye;uniform float elapsed;
      void main(){
        float vein=sin(film.x*78.+sin(film.x*31.4)*2.+film.y*16.-elapsed*12.);
        float cell=sin(film.x*107.+film.y*28.)*cos(film.x*25.-film.y*44.+elapsed*8.);
        float torn=film.y+.059*vein+.051*cell;
        float lip=1.-smoothstep(.012,.058,abs(torn-.91));
        float holes=smoothstep(.31,.79,cell)*smoothstep(.39,.87,film.y)*smoothstep(.042,.25,elapsed);
        float sheet=(1.-smoothstep(.92,1.015,torn))*(1.-holes);
        float fringe=pow(max(0.,vein),10.)*smoothstep(.33,1.,film.y);
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
        vec3 v=normalize(-eye);
        float rim=pow(1.-abs(dot(n,v)),3.1);
        float flash=pow(abs(dot(reflect(-normalize(vec3(-.57,.76,.32)),n),v)),19.);
        vec3 water=mix(vec3(.028,.24,.41),vec3(.70,.91,.98),clamp(rim*.63+lip*.48+fringe*.31+flash*.64,0.,1.));
        float breadth=smoothstep(.004,.22,film.x)*(1.-smoothstep(.83,1.,film.x));
        float fall=(1.-smoothstep(.21,.48,elapsed))*smoothstep(.0,.022,elapsed);
        gl_FragColor=vec4(water,fall*breadth*sheet*(.16+rim*.39+lip*.42+fringe*.18+flash*.24));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const film=new T.Mesh(geometry,material);film.visible=false;film.frustumCulled=false;film.renderOrder=5;
  parent.add(film);
  return {
    clear(){film.visible=false;},
    draw(after,point,nx,nz,glance){
      if(after<0||after>=.48)return;
      const [x,y,z]=point,spread=.062+after*6.05-after*after*6.37;
      for(let side=0;side<2;side++)for(let i=0;i<spokes;i++) {
        const u=i/(spokes-1),sign=side===0?-1:1;
        const aim=sign*(.43+u*1.13),lobe=Math.sin(u*PI)**.56;
        const rim=.86+.12*Math.sin(i*1.54+after*12);
        const shear=1+sign*glance*.32;
        const crown=(.72+2.61*lobe+.23*Math.sin(i*1.12))*shear;
        for(let j=0;j<ribs;j++){
          const v=j/(ribs-1),arc=spread*v*rim*(.53+lobe*.58)*shear;
          const front=Math.cos(aim)*arc*(.43+v*.49),wing=Math.sin(aim)*arc;
          const height=v*(.034+after*crown-after*after*5.2)+v*(1-v)*.19;
          positions.setXYZ((side*spokes+i)*ribs+j,x+front*nx-wing*nz,y+height,z+front*nz+wing*nx);
        }
      }
      positions.needsUpdate=true;material.uniforms.elapsed.value=after;film.visible=true;
    },
    get active(){return film.visible;}
  };
}

function waterDrops(parent) {
  const count=100;
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshPhysicalMaterial({
    color:"#9ddbeb",roughness:.18,clearcoat:.92,clearcoatRoughness:.12,
    emissive:"#438fb8",emissiveIntensity:.065
  }),count);
  mesh.visible=false;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);
  const random=seeded(58906),seeds=Array.from({length:count},()=>[random(),random(),random(),random()]);
  const shape=new T.Object3D(),up=new T.Vector3(0,1,0),velocity=new T.Vector3(),tint=new T.Color();
  const waterColor=new T.Color("#91c9df"),brightColor=new T.Color("#eafaff");
  let droplets=[],landings=[];

  function prepare(point,nx,nz,glance,terrain){
    const [x,y,z]=point;
    landings=[];
    droplets=seeds.map(([u,v,w,b],i)=>{
      const side=i%2?-1:1;
      const angle=side*(.34+u*1.20),speed=(1.33+3.39*v)*(1+side*glance*.22);
      const front=Math.cos(angle)*speed*.65,fan=Math.sin(angle)*speed;
      const vx=front*nx-fan*nz,vz=front*nz+fan*nx;
      const vy=.41+w*2.43-b*.55;
      const delay=u*.061,life=.42+b*.33;
      const size=.011+v*w*.074;
      const height=(t)=>y+vy*t-5.1*t*t-terrain(x+vx*t,z+vz*t)-.025;
      let land=Infinity;
      for(let to=.04,from=0;to<=life;from=to,to+=.04){
        if(height(to)>0)continue;
        for(let j=0;j<7;j++){
          const middle=(from+to)*.5;
          if(height(middle)>0)from=middle;else to=middle;
        }
        land=to;
        if(size>.024){
          landings.push({x:x+vx*land,z:z+vz*land,at:delay+land,heading:Math.atan2(vz,vx),
            size:clamp(size*13,.35,1),light:i<40});
        }
        break;
      }
      return {vx,vy,vz,delay,land,life,size};
    });
    landings.sort((a,b)=>b.size-a.size);
  }

  return {
    clear(){mesh.visible=false;mesh.count=0;},
    prepare,
    draw(path,age,after,lead,point,dx,dz,light){
      let written=0;
      const amount=light?40:count;
      for(let i=0;i<amount;i++){
        const [u,v,w,b]=seeds[i];
        let size,stretch;
        if(after<0){
          if(lead<=.03||i%5>1)continue;
          const p=lead-u*.50;
          if(p<.04)continue;
          const gap=.083+.30*v+.027*Math.sin(age*38.+i);
          const orbit=i*2.39996+age*13.+u*4.6;
          path(p,shape.position);
          shape.position.x-=dz*Math.cos(orbit)*gap;
          shape.position.y+=Math.sin(orbit)*gap;
          shape.position.z+=dx*Math.cos(orbit)*gap;
          size=(.010+w*.032)*smooth(.035,.39,lead);
          stretch=1.58+w*1.46;
          velocity.set(dx,.44*Math.cos(p*PI)+Math.sin(orbit)*.49,dz);
        }else{
          const {vx,vy,vz,delay,land,life,size:radius}=droplets[i];
          const t=after-delay;
          if(t<0||t>life||t>land)continue;
          const [x,y,z]=point;
          const height=y+vy*t-5.1*t*t;
          shape.position.set(x+vx*t,height,z+vz*t);
          size=radius*(1-smooth(life*.66,life,t));
          stretch=1.09+v*.58+Math.min(1.42,4.8*t*t);
          velocity.set(vx,vy-10.2*t,vz);
        }
        if(size<.004)continue;
        shape.quaternion.setFromUnitVectors(up,velocity.normalize());
        shape.scale.set(size,size*stretch,size*.89);
        shape.updateMatrix();
        mesh.setMatrixAt(written,shape.matrix);
        mesh.setColorAt(written,tint.copy(waterColor).lerp(brightColor,b*.85));
        written++;
      }
      mesh.count=written;mesh.visible=written>0;mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    },
    get count(){return mesh.count;},get landings(){return landings;}
  };
}

export function waterStrike(parent) {
  const jet=waterJet(parent),film=brokenSheets(parent),drops=waterDrops(parent),ripples=waterGround(parent);
  let event=null,origin=null,impact=null,stage="",front=null,surface=null;
  const aim=[0,0,0],crest=new T.Vector3(),out=new T.Vector2();
  function clear(){jet.clear();film.clear();drops.clear();ripples.clear();stage="";front=null;}
  function draw(fx,age,contact,source,target,ground,pawCast,light,terrain,normal) {
    const release=pawCast?WATER_RELEASE:.17,after=age-contact;
    if(event!==fx){event=fx;origin=impact=surface=null;}
    if(age>=release&&!origin)origin=source;
    const [sx,sy,sz]=origin??source,[tx,ty,tz]=impact??target;
    const distance=Math.hypot(tx-sx,tz-sz)||1;
    const dx=(tx-sx)/distance,dz=(tz-sz)/distance;
    const surfaceY=terrain??(()=>ground);
    if(after>=0&&!impact){
      impact=target;
      out.set(normal?.[0]??-dx,normal?.[2]??-dz).normalize();
      const glance=clamp(-dx*out.y+dz*out.x,-.89,.89);
      out.set(out.x*.68-dx*.32,out.y*.68-dz*.32).normalize();
      surface={nx:out.x,nz:out.y,glance};
      drops.prepare(impact,out.x,out.y,glance,surfaceY);
    }
    const lead=clamp((age-release)/(contact-release),0,1)**1.07;
    const tail=smooth(release+.057,contact+.258,age);
    const arc=pawCast?.66:.44;
    aim[0]=tx;aim[1]=ty;aim[2]=tz;
    const path=(p,point)=>{
      const arch=Math.sin(p*PI),sway=arch*Math.sin(p*4.42)*.29;
      return point.set(blend(sx,tx,p)-dz*sway,blend(sy,ty,p)+arch*arc,blend(sz,tz,p)+dx*sway);
    };
    stage=age<release?"gather":after<0?"flight":after<.48?"contact":after<.74?"dripping":"";
    front=path(lead,crest).toArray();
    jet.draw({age,after},tail,lead,path,light);
    if(surface&&!light)film.draw(after,aim,surface.nx,surface.nz,surface.glance);
    if(after>=0)ripples.draw(after,light?drops.landings.filter(site=>site.light):drops.landings,surfaceY,light);
    drops.draw(path,age,after,lead,aim,dx,dz,light);
  }
  return {draw,clear,get report(){return {stage,front,stream:jet.active,refracting:jet.refracting,droplets:drops.count,
    sheets:film.active,groundRings:ripples.count,glance:stage&&surface?.glance||0};}};
}
