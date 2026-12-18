import * as T from "three";
import { PI, TAU, blend, seeded, smooth } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const lichens=[[-1.05,.42,.33,.13],[.91,.66,.30,.13],[1.74,.64,.24,.09],
  [-2.01,.60,.28,.15],[2.64,.42,.27,.13],[.08,.34,.41,.10],[-.42,.83,.18,.055]];
let stoneGeometry,lichenGeometry,ridgeGeometry,stoneSurface,lichenSurface,ridgeSurface;

function shellAt(angle,r,out){
  const c=Math.cos(angle),s=Math.sin(angle);
  const fan=1+.075*Math.sin(angle*3+.48)+.043*Math.cos(angle*5-r*7.5);
  const slope=(1-r*r)**.74;
  const x=s*r*(.707-.019*c)*fan-.080*slope;
  const z=-c*r*(.663+.047*s)*fan+.112;
  const y=.443+.509*slope+.071*r*Math.sin(angle+.36)
    +.036*Math.sin(angle*5-r*9)*r+.020*Math.cos(angle*11-r*4)*r*r;
  return out.set(x,y,z);
}

function crust(angle,r){
  let cover=0;
  for(const [at,d,range,reach] of lichens){
    const turn=Math.atan2(Math.sin(angle-at),Math.cos(angle-at));
    const s=Math.hypot(turn/range,(r-d)/reach)+.15*Math.sin(angle*47.+r*31)+.13*Math.cos(angle*31.-r*43.);
    cover=Math.max(cover,1-smooth(.54,1.06,s));
  }
  return cover;
}

function createShell(){
  const position=[],color=[],uv=[],index=[],rows=37,sectors=94,stride=sectors+1;
  const rock=new T.Color("#4b574f"),silt=new T.Color("#9a9e85"),ferrous=new T.Color("#77644a"),
    dark=new T.Color("#393c36"),algae=new T.Color("#7d8843"),tone=new T.Color();
  const p=new T.Vector3();
  for(let row=0;row<=rows;row++)for(let column=0;column<=sectors;column++){
    const at=column/sectors,a=at*TAU,t=row/rows,outer=row>rows-4;
    const r=Math.max(.001,Math.min(1,row/(rows-4)));
    shellAt(a,r,p);
    if(outer){
      const edge=(row-rows+4)/4,round=1-.065*edge*edge;
      p.x*=round;p.z=.112+(p.z-.112)*round;p.y-=.085*edge;
    }
    position.push(p.x,p.y,p.z);uv.push(at,t);
    const dune=Math.sin(p.y*50+p.x*15+p.z*4+Math.sin(a*6.)*.59);
    const ledge=smooth(.35,.99,r);
    const crest=.5+.5*Math.sin(a*3+r*6.7+.8*Math.cos(a*5));
    tone.copy(rock).lerp(silt,.28+crest*.42+(.5+.5*dune)*.16);
    tone.lerp(ferrous,ledge*(.18+.15*Math.cos(a*2-.9)));
    tone.lerp(algae,crust(a,r)*.71);
    if(outer)tone.lerp(dark,.24+(row-rows+4)*.12);
    color.push(tone.r,tone.g,tone.b);
    if(row<rows&&column<sectors){
      const i=row*stride+column;
      index.push(i,i+1,i+stride,i+1,i+stride+1,i+stride);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const {normal}=geometry.attributes,other=new T.Vector3();
  for(let row=0;row<=rows;row++){
    const first=row*stride,last=first+sectors;
    p.fromBufferAttribute(normal,first).add(other.fromBufferAttribute(normal,last)).normalize();
    normal.setXYZ(first,p.x,p.y,p.z);normal.setXYZ(last,p.x,p.y,p.z);
  }
  return geometry;
}

function rockMaterial(){
  const stone=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.74,clearcoat:.13,clearcoatRoughness:.73});
  stone.customProgramCacheKey=()=>"pebble-river-stone";
  stone.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 grainPosition;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ngrainPosition=position;");
    shader.fragmentShader=`
      varying vec3 grainPosition;
      vec3 rockHash(vec3 p){
        p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yxz+19.19);
        return fract((p.xxy+p.yzz)*p.zyx);
      }
      float rockNoise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        float a=mix(rockHash(i).x,rockHash(i+vec3(1,0,0)).x,f.x);
        float b=mix(rockHash(i+vec3(0,1,0)).x,rockHash(i+vec3(1,1,0)).x,f.x);
        float c=mix(rockHash(i+vec3(0,0,1)).x,rockHash(i+vec3(1,0,1)).x,f.x);
        float d=mix(rockHash(i+vec3(0,1,1)).x,rockHash(i+vec3(1,1,1)).x,f.x);
        return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 p=grainPosition;
      float quartz=rockNoise(p*31.),aggregate=rockNoise(p*17.),lichen=rockNoise(p*6.7);
      float layer=p.y+.103*p.x-.091*p.z+lichen*.072+quartz*.011;
      float band=.5+.5*cos(layer*94.+aggregate*1.37);
      float seam=1.-smoothstep(.002,.016,abs(layer-.744)+quartz*.005);
      float drift=1.-smoothstep(.001,.011,abs(layer-.810-.057*p.x)+quartz*.008);
      float hand=1.-smoothstep(.22,1.18,length(fwidth(p))*71.);
      float crystals=pow(max(0.,quartz*.8+aggregate*.2),6.);
      diffuseColor.rgb*=.76+aggregate*.37+band*.17+(quartz-.5)*hand*.27;
      vec3 mineral=mix(vec3(.38,.333,.213),vec3(.67,.60,.45),aggregate);
      diffuseColor.rgb=mix(diffuseColor.rgb,mineral,(seam+drift*.51)*.70);
      diffuseColor.rgb+=vec3(.11,.103,.073)*crystals*.76*hand;
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(lichen-.5)*.26-quartz*.13-seam*.07,.52,.99);
    `);
  };
  return dappledMaterial(stone);
}

function createLichens(){
  const rng=seeded(574822),positions=[],colors=[],indices=[];
  const p=new T.Vector3(),wood=new T.Color("#3e522f"),green=new T.Color("#87924d"),
    lime=new T.Color("#b1ac62"),tint=new T.Color();
  for(const [angle,r,width,depth] of lichens)for(let i=0;i<32;i++){
    const spin=i*2.39996,offset=Math.sqrt(rng());
    const a=angle+Math.sin(spin)*offset*width,q=r+Math.cos(spin)*offset*depth;
    shellAt(a,q,p);
    const span=.012+rng()*.023,up=.010+rng()*.023,length=6,tone=rng();
    const start=positions.length/3;
    positions.push(p.x,p.y+up*.57,p.z);
    tint.copy(wood).lerp(green,.66+tone*.27);colors.push(tint.r,tint.g,tint.b);
    for(let j=0;j<=length;j++){
      const jAngle=j/length*TAU+spin;
      const edge=span*(.83+.25*Math.sin(jAngle*3+i));
      positions.push(p.x+Math.cos(jAngle)*edge,p.y+up*(.47+.35*Math.cos(jAngle+i*.1)),p.z+Math.sin(jAngle)*edge*.80);
      tint.copy(green).lerp(lime,tone*.50+.15*Math.cos(jAngle));
      colors.push(tint.r,tint.g,tint.b);
      if(j<length)indices.push(start,start+j+2,start+j+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

function createQuartzRidges(){
  const positions=[],colors=[],indices=[];
  const p=new T.Vector3(),shale=new T.Color("#797968"),quartz=new T.Color("#c4baa0"),mica=new T.Color("#b89c71"),tint=new T.Color();
  const seams=[
    {at:-1.71,turn:.89,from:.40,to:.98,width:.036},
    {at:-.79,turn:-.42,from:.60,to:.96,width:.041},
    {at:.77,turn:.66,from:.36,to:.93,width:.052},
    {at:1.30,turn:.30,from:.59,to:.99,width:.034},
    {at:2.74,turn:.84,from:.40,to:.94,width:.048},
    {at:-2.7,turn:-.45,from:.51,to:.91,width:.029}
  ];
  const length=26;
  for(const [i,{at,turn,from,to,width}] of seams.entries()){
    const start=positions.length/3;
    for(let j=0;j<=length;j++){
      const t=j/length,r=blend(from,to,t);
      const a=at+turn*t+.047*Math.sin(t*23+i)+.038*Math.sin(t*11);
      const span=width*Math.sin(t*PI)**.45*(.71+.29*Math.cos(t*44+i));
      for(const side of [-1,0,1]){
        shellAt(a+span*side,r,p);
        positions.push(p.x,p.y+(1-Math.abs(side))*(.010+.009*Math.sin(t*PI))+.0038,p.z);
        tint.copy(shale).lerp(i%3===0?mica:quartz,(side===0?.84:.49)*(.78+.22*Math.sin(t*17+i)));
        colors.push(tint.r,tint.g,tint.b);
      }
      if(j<length)for(let lane=0;lane<2;lane++){
        const n=start+j*3+lane;
        indices.push(n,n+1,n+3,n+1,n+4,n+3);
      }
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  mesh.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

export function pebbleShell(body){
  stoneGeometry??=createShell();
  lichenGeometry??=createLichens();
  ridgeGeometry??=createQuartzRidges();
  stoneSurface??=rockMaterial();
  lichenSurface??=dappledMaterial(new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide}));
  ridgeSurface??=dappledMaterial(new T.MeshPhysicalMaterial({vertexColors:true,roughness:.58,clearcoat:.27,side:T.DoubleSide}));
  const carapace=new T.Mesh(stoneGeometry,stoneSurface),lichen=new T.Mesh(lichenGeometry,lichenSurface);
  carapace.name="Stratified river stone";
  carapace.castShadow=carapace.receiveShadow=true;
  lichen.receiveShadow=true;
  const quartz=new T.Mesh(ridgeGeometry,ridgeSurface);
  quartz.name="Raised quartz seams";quartz.receiveShadow=true;
  carapace.add(quartz,lichen);body.add(carapace);
  return carapace;
}
