import * as T from "three";
import { PI, TAU, clamp, seeded, smooth } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

function smoothStone(variant) {
  const geometry=new T.SphereGeometry(1,27,17),positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),a=Math.atan2(z,x);
    const seam=.033*Math.sin(x*13.1+z*8.7+y*4.6+variant*2.37);
    const contour=1+.097*Math.cos(a*3+variant*.82)+.046*Math.sin(a*5-variant*1.61)+seam;
    const flattened=Math.sign(y)*Math.abs(y)**.71;
    const shear=flattened*(.185+variant*.037);
    const cut=.82+.09*Math.cos(4.1*x-5.3*z+variant);
    positions.setXYZ(i,x*contour+shear*.25,Math.max(-.89,Math.min(cut,flattened))+seam*.9+x*.079,
      z*contour+shear*.13);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function stoneMaterial(stone,moss,time,level) {
  const material=new T.MeshPhysicalMaterial({
    roughness:.88,clearcoat:.56,clearcoatRoughness:.27,
    bumpMap:stone,bumpScale:.019
  });
  material.customProgramCacheKey=()=>"dew-burnished-shore";
  material.onBeforeCompile=shader=>{
    shader.uniforms.shoreMoss={value:moss};
    shader.uniforms.shoreTime=time;
    shader.vertexShader="varying vec3 bankPoint;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",`
      #include <worldpos_vertex>
      bankPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=`varying vec3 bankPoint;uniform sampler2D shoreMoss;uniform float shoreTime;
      float mineral(vec2 p) {
        vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
        vec4 v=fract(dot(i,vec2(.1031,.11369))*7.721+vec4(0.,.79384,.87784,1.67168));
        v=fract((v*v+v*14.31)*7.357);
        return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 p=bankPoint;
      vec3 normalHint=normalize(cross(dFdx(p),dFdy(p)));
      vec3 axis=pow(abs(normalHint),vec3(4.));axis/=max(.002,dot(axis,vec3(1.)));
      vec3 grain=texture2D(bumpMap,p.zy*.82).rgb*axis.x+texture2D(bumpMap,p.xz*.82).rgb*axis.y
        +texture2D(bumpMap,p.xy*.82).rgb*axis.z;
      vec2 q=p.xz+p.y*vec2(.68,-.43);
      float mineralNoise=mineral(q*6.9)*.69+mineral(q*26.6)*.31;
      float band=dot(p,vec3(.09,.82,.19))+mineral(q*3.41)*.108;
      float quartz=1.-smoothstep(.022,.15,abs(sin(band*54.6)));
      float bedding=pow(.5+.5*cos(band*37.1+mineral(q*14.4)*2.7),6.);
      float haze=mineral(q*4.61)*.76+mineral(q*19.44)*.24;
      float growth=smoothstep(.28,.88,normalHint.y)*smoothstep(.42,.77,haze);
      float pool=${level.toFixed(3)}+.007*sin(shoreTime*1.21+p.x*5.7+p.z*3.31);
      float damp=(1.-smoothstep(.048,.28,p.y-pool+mineralNoise*.066));
      float waterEdge=(1.-smoothstep(.009,.049,abs(p.y-pool)))*(.32+.68*mineralNoise);
      diffuseColor.rgb=mix(diffuseColor.rgb*.53,grain*vec3(1.18,1.12,1.04),.64);
      diffuseColor.rgb*=.79+mineralNoise*.37-bedding*.068+quartz*.19;
      vec3 patina=texture2D(shoreMoss,q*1.35).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,patina*vec3(1.08,1.25,.73),growth*.80);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.56,.60),damp);
      diffuseColor.rgb+=vec3(.084,.16,.17)*waterEdge;
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.27,damp*(1.-growth*.71));
    `);
    shader.fragmentShader=shader.fragmentShader.replace("#include <lights_physical_fragment>",`
      #include <lights_physical_fragment>
      material.clearcoat*=clamp(damp*.91+waterEdge*.18,.03,1.);
    `);
  };
  return dappledMaterial(material,"bankPoint");
}

function shoreline(root,pond,terrain,level,texture,time){
  const rand=seeded(869329),rows=Array.from({length:4},()=>[]),waterline=[];
  const tint=["#9a9d8b","#8d9090","#a4a28f","#818783","#ad9b84"];
  const count=31;
  for(let i=0;i<count;i++){
    if(i===6||i===14||i===25)continue;
    const a=(i+rand()*.26)*TAU/count;
    const inward=i%7===2?-.071:i%6===3?.085:0,r=.985+inward+rand()*.035;
    const x=pond.x+Math.cos(a)*pond.rx*r,z=pond.z+Math.sin(a)*pond.rz*r;
    const broad=.30+rand()*.14+Math.max(0,Math.sin(a))*.10;
    const deep=.19+rand()*.14,tall=.17+rand()*.13;
    const turn=PI-a+(rand()-.5)*.65;
    const y=Math.max(terrain(x,z),level-.095)+tall*.025;
    rows[i%4].push({x,y,z,w:broad,h:tall,d:deep,turn,pitch:(rand()-.5)*.21,roll:(rand()-.5)*.25,color:tint[i%tint.length]});
    if(y-tall<level+.026)waterline.push([x,z,broad*.87,deep*.88,Math.cos(turn),Math.sin(turn)]);
    if(i%4!==1)continue;
    for(let j=0;j<3;j++){
      const s=.064+rand()*.124,k=.903+rand()*.259,b=a+(j-1)*(.052+rand()*.063);
      const xx=pond.x+Math.cos(b)*pond.rx*k,zz=pond.z+Math.sin(b)*pond.rz*k;
      rows[(i+j+2)%4].push({x:xx,y:terrain(xx,zz)+s*.12,z:zz,w:s*1.22,h:s*.52,d:s*.94,
        turn:a+rand(),pitch:.18,roll:-.13,color:tint[(j+i+1)%tint.length]});
    }
  }
  const pose=new T.Object3D(),color=new T.Color();
  const material=stoneMaterial(texture.stone,texture.moss,time,level);
  for(const [number,stones] of rows.entries()){
    const mesh=new T.InstancedMesh(smoothStone(number),material,stones.length);
    for(const [i,{x,y,z,w,h,d,turn,pitch,roll,color:dye}] of stones.entries()){
      pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(pitch,turn,roll);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,color.set(dye));
    }
    mesh.name="Rounded waterline stones";
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.userData={geometry:true,material:number===0};
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
  return {waterline,count:rows.reduce((count,stones)=>count+stones.length,0)};
}

function foamProfile(pond,waterline){
  const size=224,data=new Uint8Array(size*size);
  const radiusX=pond.rx/.43,radiusZ=pond.rz/.43;
  for(let row=0;row<size;row++){
    const z=pond.z+((row+.5)/size-.5)*radiusZ;
    for(let column=0;column<size;column++){
      const x=pond.x+((column+.5)/size-.5)*radiusX;
      let outline=0;
      for(const [sx,sz,rx,rz,c,s] of waterline){
        const dx=x-sx,dz=z-sz;
        if(Math.abs(dx)>.67||Math.abs(dz)>.67)continue;
        const edge=Math.hypot((dx*c-dz*s)/rx,(dx*s+dz*c)/rz);
        outline=Math.max(outline,(1-smooth(.020,.197,Math.abs(edge-1.13)))*smooth(.93,1.15,edge));
      }
      data[row*size+column]=Math.round(outline*255);
    }
  }
  const texture=new T.DataTexture(data,size,size,T.RedFormat,T.UnsignedByteType);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

function bankFerns(root,pond,terrain,time){
  const rand=seeded(963750),points=[],tones=[],fold=[],stems=[],triangles=[];
  const dark=new T.Color("#2c5129"),teal=new T.Color("#567844"),light=new T.Color("#9caf50"),color=new T.Color();
  const plants=[[1.23,1.08,.71],[1.60,1.12,.64],[2.40,1.05,.59],[2.88,1.12,.49],[4.15,1.10,.61],[5.07,1.08,.69],[.49,1.072,.49]];
  function point(x,y,z,flex,phase,tint){
    points.push(x,y,z);tones.push(tint.r,tint.g,tint.b);fold.push(flex);stems.push(phase);
  }
  for(const [a,r,size] of plants){
    const cx=pond.x+Math.cos(a)*pond.rx*r,cz=pond.z+Math.sin(a)*pond.rz*r,cy=terrain(cx,cz);
    for(let frond=0;frond<5;frond++){
      const heading=a+frond*TAU/5+rand()*.33,dx=Math.cos(heading),dz=Math.sin(heading);
      const length=size*(.74+rand()*.38),rise=size*(.64+rand()*.34),phase=rand()*TAU;
      const spine=t=>[cx+dx*t**1.47*length,cy+rise*(Math.sin(t*2.10)*.85+t*.063),cz+dz*t**1.47*length];
      const stemStart=points.length/3;
      for(let row=0;row<=12;row++){
        const t=row/12,[x,y,z]=spine(t),width=.012*(1-t*.93)*size;
        for(const s of [-1,1])point(x-dz*width*s,y,z+dx*width*s,t,phase,teal);
        if(row<12){const i=stemStart+row*2;triangles.push(i,i+2,i+1,i+1,i+2,i+3);}
      }
      for(let leaf=0;leaf<10;leaf++){
        const t=.23+leaf*.073,[x,y,z]=spine(t);
        const length=size*Math.sin(PI*t)**.76*(.19+rand()*.050);
        const blade=length*(.24+rand()*.13);
        for(const s of [-1,1]){
          const start=points.length/3;
          for(let row=0;row<=5;row++){
            const u=row*.20,span=blade*(.08+.92*Math.sin(u*PI)**.77);
            const spread=length*u,advance=spread*(.39+.38*t),h=length*Math.sin(u*2.87)*.24;
            for(let lane=-1;lane<=1;lane++){
              const girth=advance+lane*span;
              const ridge=lane===0?span*.185:0;
              color.copy(dark).lerp(teal,.31+.39*t+.18*u).lerp(light,clamp((u*.29+Math.abs(lane)*.14)*t,0,1));
              point(x+dx*girth-dz*s*spread,y+h+ridge,z+dz*girth+dx*s*spread,t+u*.25,phase,color);
            }
            if(row<5)for(let lane=0;lane<2;lane++){
              const i=start+row*3+lane;
              triangles.push(i,i+3,i+1,i+1,i+3,i+4);
            }
          }
        }
      }
    }
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",new T.Float32BufferAttribute(points,3));
  shape.setAttribute("color",new T.Float32BufferAttribute(tones,3));
  shape.setAttribute("flex",new T.Float32BufferAttribute(fold,1));shape.setAttribute("bankStem",new T.Float32BufferAttribute(stems,1));
  shape.setIndex(triangles);shape.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.77});
  material.customProgramCacheKey=()=>"dew-bank-ferns";
  material.onBeforeCompile=shader=>{
    shader.uniforms.shoreTime=time;
    shader.vertexShader="uniform float shoreTime;attribute float flex,bankStem;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      transformed.x+=(sin(shoreTime*1.86+bankStem)-sin(bankStem))*flex*.045;
      transformed.z+=(cos(shoreTime*1.13+bankStem)-cos(bankStem))*flex*.037;
    `);
  };
  const ferns=new T.Mesh(shape,dappledMaterial(material));
  ferns.name="Curved bank ferns";ferns.receiveShadow=true;
  ferns.userData={material:true,geometry:true};
  root.add(ferns);
  return plants.length;
}

export function dewShore(root,pond,terrain,tiles,time,level){
  const {waterline,count}=shoreline(root,pond,terrain,level,tiles,time);
  const water=foamProfile(pond,waterline);
  const ferns=bankFerns(root,pond,terrain,time);
  return {water,count,ferns,dispose(){water.dispose();}};
}
