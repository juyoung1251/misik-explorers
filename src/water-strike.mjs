import * as T from "three";
import { PI, TAU, blend, clamp, seeded, smooth } from "./visual.mjs";

export const WATER_RELEASE=.263;
const rings=43, sides=16, strides=sides+1;

function waterJet(parent) {
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  const position=new T.BufferAttribute(new Float32Array(rings*strides*3),3).setUsage(T.DynamicDrawUsage);
  const normal=new T.BufferAttribute(new Float32Array(rings*strides*3),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<rings;i++)for(let j=0;j<=sides;j++){
    const k=i*strides+j;
    uv.push(i/(rings-1),j/sides);
    if(i+1<rings&&j<sides)index.push(k,k+strides,k+1,k+1,k+strides,k+strides+1);
  }
  geometry.setAttribute("position",position);
  geometry.setAttribute("normal",normal);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);

  const age={value:0},fade={value:1};
  function material(refract){
    const surface=new T.MeshPhysicalMaterial({color:refract?"#defaff":"#3684a1",roughness:refract?.125:.26,
      transmission:refract?.92:0,ior:1.333,thickness:.31,attenuationDistance:.84,
      attenuationColor:"#66d7ec",clearcoat:.72,clearcoatRoughness:.12,specularIntensity:.91,
      transparent:!refract,depthWrite:refract,side:T.FrontSide});
    surface.customProgramCacheKey=()=>"water-jet-skin";
    surface.onBeforeCompile=shader=>{
      shader.uniforms.jetTime=age;
      shader.uniforms.jetFade=fade;
      shader.vertexShader="varying vec2 jetCoord;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\njetCoord=uv;");
      shader.fragmentShader="varying vec2 jetCoord;\nuniform float jetTime,jetFade;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 st=jetCoord;
        float drift=st.x*34.-jetTime*54.;
        float billow=sin(drift+sin(st.y*31.4159)*1.4);
        float roll=sin(st.y*56.5487+drift*.74+billow*1.18);
        float bubbles=pow(max(0.,roll),12.)*pow(.5+.5*sin(drift*2.81+st.y*43.9823),7.);
        float filament=pow(max(0.,sin(st.y*37.6991+drift*.71+.64*sin(drift*.91))),15.);
        float noseFoam=smoothstep(.70,.98,st.x)*smoothstep(.36,.90,billow);
        float aeration=clamp(bubbles*.73+filament*.36+noseFoam*.38,0.,.85);
        diffuseColor.rgb*=mix(vec3(.78,.94,.99),vec3(1.),.51+billow*.27);
        diffuseColor.a*=jetFade;
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor+=aeration*.29;
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.48,.79,.92)*aeration*.59*jetFade;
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
      const fadeOut=1-smooth(.096,.254,clock.after);
      for(let i=0;i<rings;i++){
        const t=i/(rings-1),p=blend(tail,lead,t),center=centers[i];
        tangent.subVectors(centers[Math.min(rings-1,i+1)],centers[Math.max(0,i-1)]).normalize();
        across.crossVectors(tangent,up).normalize();
        vertical.crossVectors(across,tangent).normalize();
        const swell=Math.sin(PI*t)**.71;
        const neck=smooth(0,.24,p);
        const pulse=.92+.15*Math.sin(p*19-clock.age*34)+.07*Math.sin(p*43-clock.age*48);
        const width=(.018+(.081+swell*.138)*neck*pulse)*Math.sqrt(fadeOut);
        const tip=blend(1,.105,smooth(.82,1,t)),wake=blend(tail>.012?.18:.65,1,smooth(0,.18,t));
        for(let j=0;j<=sides;j++){
          const theta=j/sides*TAU;
          const thick=width*tip*wake*(1+.17*Math.sin(theta*3+p*27-clock.age*26)+.088*Math.cos(theta*5-p*42));
          radial.copy(across).multiplyScalar(Math.cos(theta)).addScaledVector(vertical,Math.sin(theta)*.77);
          const k=i*strides+j;
          position.setXYZ(k,center.x+radial.x*thick,center.y+radial.y*thick,center.z+radial.z*thick);
          radial.normalize();
          normal.setXYZ(k,radial.x,radial.y,radial.z);
        }
      }
      position.needsUpdate=normal.needsUpdate=true;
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
        float lip=1.-smoothstep(.014,.059,abs(torn-.91));
        float holes=smoothstep(.37,.81,cell)*smoothstep(.47,.88,film.y)*smoothstep(.017,.18,elapsed);
        float sheet=(1.-smoothstep(.92,1.015,torn))*(1.-holes);
        float fringe=pow(max(0.,vein),10.)*smoothstep(.33,1.,film.y);
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
        vec3 v=normalize(-eye);
        float rim=pow(1.-abs(dot(n,v)),3.1);
        float flash=pow(abs(dot(reflect(-normalize(vec3(-.57,.76,.32)),n),v)),19.);
        vec3 water=mix(vec3(.054,.31,.45),vec3(.75,.94,.99),clamp(rim*.65+lip*.48+fringe*.44+flash*.83,0.,1.));
        float breadth=smoothstep(.004,.22,film.x)*(1.-smoothstep(.83,1.,film.x));
        float fall=(1.-smoothstep(.17,.42,elapsed))*smoothstep(.0,.028,elapsed);
        gl_FragColor=vec4(water,fall*breadth*sheet*(.16+rim*.39+lip*.42+fringe*.18+flash*.24));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const film=new T.Mesh(geometry,material);film.visible=false;film.frustumCulled=false;film.renderOrder=5;
  parent.add(film);
  return {
    clear(){film.visible=false;},
    draw(after,point,dx,dz){
      if(after<0||after>=.42)return;
      const [x,y,z]=point,spread=.082+after*4.30-after*after*4.21;
      for(let side=0;side<2;side++)for(let i=0;i<spokes;i++) {
        const u=i/(spokes-1),sign=side===0?-1:1;
        const aim=sign*(.30+u*1.48),lobe=Math.sin(u*PI)**.62;
        const rib=.91+.11*Math.sin(i*1.54+after*10),crown=.91+1.87*lobe+.26*Math.sin(i*1.12);
        for(let j=0;j<ribs;j++){
          const v=j/(ribs-1),arc=spread*v*rib*(.57+lobe*.63);
          const front=-Math.cos(aim)*arc,wing=Math.sin(aim)*arc;
          const height=v*(.045+after*crown-after*after*5.1)+v*(1-v)*.19;
          positions.setXYZ((side*spokes+i)*ribs+j,x+front*dx-wing*dz,y+height,z+front*dz+wing*dx);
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
  return {
    clear(){mesh.visible=false;mesh.count=0;},
    draw(path,age,after,lead,point,dx,dz,ground,light){
      let written=0;
      const amount=light?36:count;
      for(let i=0;i<amount;i++){
        const [u,v,w,b]=seeds[i];
        let size,stretch;
        if(after<0){
          if(lead<=.03||i%5>1)continue;
          const p=lead-u*.50;
          if(p<.04)continue;
          const gap=.086+.26*v+.024*Math.sin(age*39.+i);
          const orbit=i*2.39996+age*13.+u*4.6;
          path(p,shape.position);
          shape.position.x-=dz*Math.cos(orbit)*gap;
          shape.position.y+=Math.sin(orbit)*gap;
          shape.position.z+=dx*Math.cos(orbit)*gap;
          size=(.010+w*.032)*smooth(.035,.39,lead);
          stretch=1.58+w*1.46;
          velocity.set(dx,.44*Math.cos(p*PI)+Math.sin(orbit)*.49,dz);
        }else{
          const t=after-u*.073,life=.38+b*.285;
          if(t<0||t>life)continue;
          const theta=(i%2?-1:1)*(.18+u*1.88),speed=1.12+3.03*v;
          const back=(.13-Math.cos(theta))*speed,fan=Math.sin(theta)*speed;
          const vx=back*dx-fan*dz,vz=back*dz+fan*dx,vy=.58+w*2.65-b*.38;
          const [x,y,z]=point;
          const height=y+vy*t-5.1*t*t;
          if(height<ground+.018)continue;
          shape.position.set(x+vx*t,height,z+vz*t);
          size=(.010+v*w*.063)*(1-smooth(life*.55,life,t));
          stretch=1.12+v*.64+Math.min(1.36,5*t*t);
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
    get count(){return mesh.count;}
  };
}

export function waterStrike(parent) {
  const jet=waterJet(parent),film=brokenSheets(parent),drops=waterDrops(parent);
  let event=null,origin=null,impact=null,stage="";
  const aim=[0,0,0];
  function clear(){jet.clear();film.clear();drops.clear();stage="";}
  function draw(fx,age,contact,source,target,ground,pawCast,light) {
    const release=pawCast?WATER_RELEASE:.17,after=age-contact;
    if(event!==fx){event=fx;origin=impact=null;}
    if(age>=release&&!origin)origin=source;
    if(after>=0&&!impact)impact=target;
    const [sx,sy,sz]=origin??source,[tx,ty,tz]=impact??target;
    const distance=Math.hypot(tx-sx,tz-sz)||1;
    const dx=(tx-sx)/distance,dz=(tz-sz)/distance;
    const lead=clamp((age-release)/(contact-release),0,1)**1.19;
    const tail=smooth(release+.046,contact+.238,age);
    aim[0]=tx;aim[1]=ty;aim[2]=tz;
    const path=(p,point)=>{
      const arch=Math.sin(p*PI),sway=arch*Math.sin(p*4.8)*.24;
      return point.set(blend(sx,tx,p)-dz*sway,blend(sy,ty,p)+arch*(pawCast?.40:.32),blend(sz,tz,p)+dx*sway);
    };
    stage=age<release?"gather":after<0?"flight":after<.42?"contact":after<.74?"dripping":"";
    jet.draw({age,after},tail,lead,path,light);
    if(!light)film.draw(after,aim,dx,dz);
    drops.draw(path,age,after,lead,aim,dx,dz,ground,light);
  }
  return {draw,clear,get report(){return {stage,stream:jet.active,refracting:jet.refracting,droplets:drops.count,sheets:film.active};}};
}
