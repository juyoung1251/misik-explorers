import * as T from "three";
import { batches,seeded,smooth,TAU } from "./visual.mjs";

const profile=[
  [-31,9.8,"#5d5b67","#94817a"],
  [-49,14.9,"#424b66","#76758f"],
  [-71,20.4,"#383f5a","#6e6b8e"]
];

function ridgeStone(layer){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
  material.customProgramCacheKey=()=>"forge-ridge-bedding-"+layer;
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 ridgeSite;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nridgeSite=position;");
    shader.fragmentShader=`
      varying vec3 ridgeSite;
      float screeHash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.10371);q+=dot(q,q.yzx+31.4);
        return fract((q.x+q.y)*q.z);
      }
      float screeNoise(vec2 p){
        vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(screeHash(k),screeHash(k+vec2(1.,0.)),f.x),
          mix(screeHash(k+vec2(0.,1.)),screeHash(k+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 p=ridgeSite;
      vec2 crag=vec2(p.x*.66+p.z*.37,p.y+p.x*.119-p.z*.09);
      float plate=screeNoise(crag*.67),pebble=screeNoise(crag*2.2);
      float broken=crag.y*4.3+plate*2.8+pebble*.53;
      float band=.5+.5*sin(broken);
      float fault=pow(.5+.5*cos(broken*1.21+pebble*.81),8.);
      float resolved=1.-smoothstep(.26,2.3,fwidth(broken));
      vec3 cliffNormal=normalize(cross(dFdx(p),dFdy(p)));
      float sunCrest=smoothstep(.12,.96,cliffNormal.y)*(.34+.66*plate);
      diffuseColor.rgb*=.80+plate*.20+pebble*.17+band*.094-fault*.15*resolved;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.36,1.12,.91),sunCrest*.63);
    `);
  };
  return material;
}

function ridgePoint(x,v,depth,rise,layer,target){
  const split=layer*.78,shoulder=Math.cos(x*.143+split)*.21+Math.sin(x*.084+split*1.3)*.17;
  const rib=(.5+.5*Math.cos(x*.51-.7+layer))*Math.cos(x*.22+layer)*.13;
  const terraces=Math.sin(x*.63+v*3.6)*.084+Math.sin(x*.31-v*6.7)*.079;
  const valley=(1-smooth(.4,11,Math.abs(x-6.8)))*(.036+layer*.054);
  const crest=rise*(.66+shoulder+rib-valley-.08*Math.cos(x*.057));
  const spine=Math.sin(v*2.7)**1.06;
  const erosion=Math.sin(v*19.1+x*.16)*.032+Math.sin(x*.79-v*9.2)*.016;
  return target.set(x+Math.sin(v*4.3+x*.064)*1.91,
    -3.9+spine*(crest+5.8)+rise*erosion*spine,
    depth-v*(18+layer*2.7)+Math.cos(x*.108+v*2.4)*3.29+terraces*11.5);
}

function ridgeMesh(depth,rise,shadow,sun,layer){
  const n=114,rows=31,position=[],color=[],indices=[];
  const base=new T.Color(shadow),peak=new T.Color(sun),tint=new T.Color(),point=new T.Vector3();
  for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
    const v=j/rows,x=(i-n/2)*1.38;
    ridgePoint(x,v,depth,rise,layer,point);
    position.push(point.x,point.y,point.z);
    const warm=smooth(.11,.89,v)*(.61+.32*Math.sin(x*.118+layer));
    const diffuse=.93+.12*Math.cos(x*.321-v*7)+.066*Math.sin(v*24.2+x*.123);
    tint.copy(base).lerp(peak,warm).multiplyScalar(diffuse);
    color.push(tint.r,tint.g,tint.b);
    if(j<rows&&i<n){
      const a=j*(n+1)+i;
      indices.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,ridgeStone(layer));mesh.name="Stratified forge ridgeline";
  mesh.userData={geometry:true,material:true};
  return mesh;
}

export function forgeRidges(root){
  const mountains=profile.map(([depth,rise,shadow,sun],layer)=>ridgeMesh(depth,rise,shadow,sun,layer));
  root.add(...mountains);
  const random=seeded(703711),{add,flush}=batches(root),location=new T.Vector3();
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),hits=[];
  mountains[0].updateWorldMatrix(true,false);
  const pines=34;
  for(let i=0;i<pines;i++){
    const side=i%2?1:-1,x=side*(7+random()*28),v=.20+random()*.65;
    ridgePoint(x,v,profile[0][0],profile[0][1],0,location);
    const {x:px,z}=location,base=.83+random()*2.11,lean=(random()-.5)*.29;
    location.y+=4;
    ray.set(location,down);
    hits.length=0;
    ray.intersectObject(mountains[0],false,hits);
    const y=(hits[0]?.point.y??location.y-4)-.24-base*.18;
    add("trunk",px,y+base*.50,z,base*.145,base*1.04,base*.145,"#332f38",{tilt:lean,finish:"wood",shadow:false});
    for(let row=0;row<4;row++){
      const spread=base*(.76-row*.123),rise=base*(.57+row*.158),jitter=(random()-.5)*spread*.22;
      add("cone",px+jitter+rise*lean*.28,y+rise,z+jitter,spread,base*(.52-row*.060),spread*.81,
        row%2?"#394849":"#435650",{turn:random()*TAU,shadow:false});
    }
  }
  flush();
  return {ridges:profile.length,pines};
}
