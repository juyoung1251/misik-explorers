import * as T from "three";
import { PI, TAU, batches, joint, mat, seeded, smooth } from "./visual.mjs";

function rockFinish(){
  const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
  finish.customProgramCacheKey=()=>"pier-laminated-sandstone";
  finish.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 stoneSite;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",`
      #include <worldpos_vertex>
      stoneSite=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader=`
      varying vec3 stoneSite;
      float cliffGrain(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec4 v=fract(dot(i,vec2(.1031,.11369))*7.721+vec4(0.,.79384,.87784,1.67168));
        v=fract((v*v+v*14.31)*7.357);
        return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 w=stoneSite;
      vec2 layer=vec2(w.y+w.x*.14+w.z*.13,w.x*.63-w.z*.54);
      float large=cliffGrain(layer*2.68),medium=cliffGrain(layer*9.);
      float shell=layer.x*15.2+sin(layer.y*3.1)*.61+large*4.44;
      float thin=pow(.5+.5*cos(shell),9.);
      float band=pow(.5+.5*cos(shell*.31-.47+medium*.56),4.);
      float detail=1.-smoothstep(.33,2.7,fwidth(shell));
      vec3 grain=normalize(cross(dFdx(w),dFdy(w)));
      float moss=smoothstep(.35,.89,grain.y)*smoothstep(.39,.72,large*.74+medium*.26);
      float wet=(1.-smoothstep(.02,.64,w.y+(large-.5)*.26));
      diffuseColor.rgb*= .77+large*.27+medium*.16-thin*.20*detail+band*.21;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.244,.101),moss*.68);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.61,.64),wet*.72);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.47,wet*.69);
    `);
  };
  return finish;
}

function seaArch(root,x,z,rise,width,turn) {
  const parent=joint(root,x,0,z);parent.rotation.y=turn;
  const blue=new T.Color("#54656a"),slate=new T.Color("#88908a"),tan=new T.Color("#ada690"),shade=new T.Color();
  const position=[],colors=[],indices=[],length=64,around=30;
  for(let i=0;i<=length;i++){
    const t=i/length,a=PI*t;
    const coreX=-Math.cos(a)*width,coreY=-.69+Math.sin(a)**.91*rise;
    const coreZ=Math.sin(a*1.71)*.70+Math.cos(a*3.6)*.41;
    const tangentX=Math.sin(a)*width,tangentY=Math.cos(a)*rise;
    const span=Math.hypot(tangentX,tangentY);
    const dx=-tangentY/span,dy=tangentX/span;
    const crown=Math.sin(a)**.73;
    const radius=1.02+.81*(1-crown)+.19*Math.sin(t*13.2)+.14*Math.cos(t*6.0);
    for(let j=0;j<=around;j++){
      const loop=j/around*TAU;
      const rough=1+.143*Math.sin(loop*3+a*1.5)+.089*Math.cos(loop*6-a*6.2)+.053*Math.sin(loop*10+a*11.);
      const step=.069*Math.cos(loop*13+t*48.7)+.064*Math.cos(loop*7.3-t*18.);
      const offset=Math.cos(loop)*radius*rough+step,y=coreY+dy*offset;
      position.push(coreX+dx*offset,y,coreZ+Math.sin(loop)*radius*(.69+.16*crown)*rough);
      shade.copy(blue).lerp(slate,smooth(.45,3.9,y)*.81).lerp(tan,(.28+.28*Math.cos(a*5+loop*5.0))*smooth(1.,4.5,y));
      shade.multiplyScalar(.88+.16*Math.cos(loop-.47)+.111*Math.sin(a*12.3));
      colors.push(shade.r,shade.g,shade.b);
      if(i<length&&j<around){
        const n=i*(around+1)+j;
        indices.push(n,n+1,n+around+1,n+1,n+around+2,n+around+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  // The cut faces of the underside use the same layered stone as its crest.
  const material=rockFinish();material.side=T.DoubleSide;
  const arch=new T.Mesh(geometry,material);arch.name="Wave-cut sandstone arch";
  arch.userData={geometry:true,material:true};parent.add(arch);
}

function windPine(root,add,x,y,z,size,lean){
  const tree=joint(root,x,y,z);
  const trunk=points=>{
    const roots=points.map(([x,y,z])=>new T.Vector3(x*size,y*size,z*size));
    const line=new T.CatmullRomCurve3(roots);
    const woody=new T.Mesh(new T.TubeGeometry(line,14,.068*size,8),mat("#514f40","wood"));
    woody.userData.geometry=true;tree.add(woody);
  };
  trunk([[0,0,0],[.17,.47,-.06],[.29,.86,-.117],[.65*lean,1.62,-.14],[.90*lean,1.86,-.10]]);
  for(const [a,b,c,n] of [[.26,.94,-.09,.49],[.48,1.27,-.21,.51],[.57,1.58,-.09,.57],[.91,1.85,-.13,.45]]){
    trunk([[a*.78*lean,b-.23,c],[a*lean,b-.07,c],[ (a+.39)*lean,b+.052,c-.022]]);
    for(let i=0;i<5;i++){
      const turn=i*2.399,width=n*(.82+.18*Math.sin(i+.35));
      add("rock",x+size*((a+.29)*lean+Math.cos(turn)*n*.45),y+(b+Math.sin(i+1)*.10)*size,z+(c+Math.sin(turn)*n*.41)*size,
        size*width*1.66,size*width*.69,size*width*1.24,i%3===0?"#869873":i%3===1?"#657e60":"#496951",
        {turn,shadow:false});
    }
  }
}

function tidalLedges(root,columns){
  const position=[],color=[],indices=[],sides=36,rings=10;
  const dark=new T.Color("#4e676c"),warm=new T.Color("#b8a789"),green=new T.Color("#7c8967"),tint=new T.Color();
  for(const [group,[x,z,width,rise,depth,turn]] of columns.entries()){
    const offset=position.length/3,cos=Math.cos(turn),sin=Math.sin(turn);
    for(let row=0;row<=rings;row++)for(let edge=0;edge<=sides;edge++){
      const t=row/rings,a=edge/sides*TAU;
      const wall=1+t*.053-smooth(.52,1,t)*.98;
      const stratified=.068*Math.sin(a*2+group)+.16*Math.sin(a*3+group*.78)+.074*Math.cos(a*7+.6);
      const shelf=.096*Math.sin(t*28.+a*.62)+.045*Math.sin(a*11+t*15.1);
      const bevel=(wall+shelf*(1-t))*Math.max(.17,1+stratified);
      const xx=(Math.cos(a)*bevel+t*.106)*width,zz=(Math.sin(a)*bevel+t*.049)*depth;
      const y=-.45+rise*(t+.049*Math.sin(a*2+t*3.)*Math.sin(t*PI)+.028*Math.sin(a*7+t*9.2));
      position.push(x+xx*cos-zz*sin,y,z+xx*sin+zz*cos);
      const band=.5+.5*Math.cos(t*28+a*.63);
      tint.copy(dark).lerp(warm,smooth(.075,.88,t)*(.79+.2*band));
      tint.lerp(green,smooth(.57,.94,t)*(.38+.28*Math.cos(a*4+group)));
      tint.multiplyScalar(.93+.095*Math.cos(a*5+t*5)+band*.06);
      color.push(tint.r,tint.g,tint.b);
      if(row<rings&&edge<sides){
        const n=offset+row*(sides+1)+edge;
        indices.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=rockFinish();material.side=T.DoubleSide;
  const rock=new T.Mesh(geometry,material);rock.receiveShadow=true;
  rock.userData={geometry:true,material:true};root.add(rock);
}

function seaGrass(root,terrain){
  const random=seeded(912780),p=[],uv=[],colors=[],indices=[];
  const dark=new T.Color("#526944"),sun=new T.Color("#aba46d"),tint=new T.Color();
  const plants=[[-8.79,-10.29,1.1],[-8.26,-12.17,1.05],[-8.93,-13.1,.82],[-7.90,-17.91,.83],
    [-4.95,-18.12,.88],[-.86,-18.48,.79],[2.2,-17.80,1.17],[5.65,-14.05,.97],[5.35,-15.67,1.12],[7.18,-16.92,.85],
    [6.15,-12.19,.72],[7.7,-14.4,.79]];
  for(const [cx,cz,size] of plants)for(let i=0;i<29;i++){
    const rootX=cx+(random()-.5)*.68,rootZ=cz+(random()-.5)*.59;
    const y=terrain(rootX,rootZ)-.028,a=random()*TAU,dx=Math.cos(a),dz=Math.sin(a);
    const height=(.27+random()*.51)*size,lean=(.22+random()*.22)*size;
    const width=(.023+random()*.016)*size,start=p.length/3;
    for(let row=0;row<=6;row++){
      const t=row/6,spread=width*(.82+.53*Math.sin(t*PI))*(1-t*.96),curve=lean*t*t;
      tint.copy(dark).lerp(sun,t*.68+(i%5)*.032);
      for(const s of [-1,1]){
        p.push(rootX+dx*curve-dz*spread*s,y+Math.sin(t*1.58)*height,rootZ+dz*curve+dx*spread*s);
        uv.push(s,t);
        colors.push(tint.r,tint.g,tint.b);
      }
      if(row<6){const i=start+row*2;indices.push(i,i+1,i+2,i+1,i+3,i+2);}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const clock={value:0};
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93});
  material.customProgramCacheKey=()=>"pier-salt-grass";
  material.onBeforeCompile=shader=>{
    shader.uniforms.coastWind=clock;
    shader.vertexShader="uniform float coastWind;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      float angle=position.x*.84+position.z*.72;
      transformed.x+=(sin(angle+coastWind*2.4)-sin(angle))*uv.y*uv.y*.061;
      transformed.z+=(cos(angle*.72+coastWind*1.9)-cos(angle*.72))*uv.y*.053;
    `);
  };
  const grass=new T.Mesh(geo,material);grass.receiveShadow=true;
  grass.userData={geometry:true,material:true};root.add(grass);
  return {clock,tufts:plants.length};
}

export function pierCoast(root,height){
  const {add,flush}=batches(root),random=seeded(467202);
  seaArch(root,6.05,-35.0,5.92,5.17,-.20);
  tidalLedges(root,[[-12.9,-31.1,5.71,4.17,4.2,-.18],[-9.7,-29.9,3.86,3.36,3.25,.49],
    [-16.1,-32.6,4.89,3.43,4.72,.31],[21.2,-34.0,4.35,3.17,3.9,-.40],
    [23.8,-33.3,4.12,2.87,3.72,.60],[.83,-35.0,2.91,1.56,2.30,-.24],[11.2,-34.0,2.01,1.08,2.15,.41]]);
  for(const [x,y,z,size,lean] of [[-12.4,3.56,-31.0,1.0,1],[-9.51,2.79,-29.79,.91,1],[-15.6,2.83,-32.5,.72,.74],
    [21.52,2.58,-33.84,.87,1],[24.15,2.35,-33.23,.76,.76]]){
    windPine(root,add,x,y,z,size,lean);
  }
  for(const [x,z,space] of [[-10.5,-29.8,5.8],[21.3,-32.4,5.2],[5.5,-16.72,1.2],[-8.8,-15.2,1.3]]){
    for(let i=0;i<17;i++){
      const px=x+(random()-.5)*space*1.9,pz=z+(random()-.5)*space*.72;
      const size=space*(.036+random()*.12),floor=Math.max(-.14,height(px,pz));
      add("rock",px,floor+size*.22,pz,size*1.34,size*.89,size,i%3===0?"#a1997f":"#627777",
        {turn:random()*TAU,finish:"stone",shadow:space<2});
    }
  }
  flush();
  const vegetation=seaGrass(root,height);
  return {update(time){vegetation.clock.value=time;},report:{arches:1,coastPines:5,grassClumps:vegetation.tufts}};
}
