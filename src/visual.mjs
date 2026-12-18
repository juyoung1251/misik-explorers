import * as T from "three";

export const PI = Math.PI;
export const TAU = 2 * PI;
export const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
export const blend = (a,b,t) => a+(b-a)*t;
export const smooth = (a,b,t) => {
  const x = clamp((t-a)/(b-a),0,1);
  return x*x*(3-2*x);
};

export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const plane = new T.PlaneGeometry(1,1);
const dart = new T.BufferGeometry();
const leaves=[];
for(const [x,z,height,bend] of [[-.16,.08,.80,-.25],[.016,-.10,1,.08],[.13,.14,.69,.31]]) {
  const a=[x-.038,0,z],b=[x+.034,0,z+.018];
  const c=[x+bend*.34+.060,height*.55,z+.055],d=[x+bend*.34-.046,height*.55,z+.055];
  const tip=[x+bend,height,z+.125];
  leaves.push(...a,...b,...c,...a,...c,...d,...d,...c,...tip);
}
dart.setAttribute("position",new T.Float32BufferAttribute(leaves,3));
dart.computeVertexNormals();
export const windClock={value:0};
export const shapes = {
  box:new T.BoxGeometry(1,1,1), sphere:new T.SphereGeometry(.5,20,14), orb:new T.SphereGeometry(.5,12,8),
  rock:new T.IcosahedronGeometry(.59,1), pebble:new T.DodecahedronGeometry(.58,0),
  cone:new T.ConeGeometry(.54,1,10), bowl:new T.CylinderGeometry(.51,.34,1,18),
  trunk:new T.CylinderGeometry(.41,.53,1,10), disk:new T.CylinderGeometry(.5,.5,1,40),
  roof:new T.ConeGeometry(.72,1,4), window:new T.CircleGeometry(.5,64), plane, dart,
  jewel:new T.OctahedronGeometry(.5), ring:new T.TorusGeometry(.5,.028,8,56)
};
shapes.rail = new T.CylinderGeometry(.5,.5,1,8);

const textureCache = new Map();
function grain(kind) {
  if (textureCache.has(kind)) return textureCache.get(kind);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const rand = seeded(kind.length * 1523);
  ctx.fillStyle = "#f3f1ea";
  ctx.fillRect(0,0,128,128);
  for (let i=0;i<2400;i++) {
    const x=rand()*128,y=rand()*128;
    const value=Math.round(177+rand()*78);
    ctx.fillStyle = "rgba("+value+","+value+","+value+","+(kind==="fabric"?.24:.4)+")";
    ctx.fillRect(x,y,.5+rand()*(kind==="wood"?13:6),.6+rand()*2);
  }
  if (kind==="stone") {
    for (let i=0;i<18;i++) {
      ctx.strokeStyle=i%2?"#dbd7cd66":"#ffffff95";
      const x=rand()*145-9,y=rand()*128;
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+20,y-9,x+29,y+14,x+41,y+9);ctx.stroke();
    }
  }
  if (kind==="wood") {
    for (let i=0;i<18;i++) {
      const y=i*7.5;
      ctx.strokeStyle=i%4===0?"#9d938a61":"#b6a99d40";
      ctx.beginPath(); ctx.moveTo(0,y);ctx.bezierCurveTo(32,y+3,85,y-3,128,y+1);ctx.stroke();
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  textureCache.set(kind,texture);
  return texture;
}

const mats = new Map();
export function mat(color, finish="paint") {
  const id = finish+":"+color;
  if (mats.has(id)) return mats.get(id);
  const properties = {color,roughness:.81,metalness:0};
  if (["stone","wood","fabric"].includes(finish)) properties.map=grain(finish);
  if (finish==="skin") properties.roughness=.58;
  if (finish==="eye") properties.roughness=.23;
  if (finish==="metal") { properties.roughness=.37; properties.metalness=.40; }
  if (finish==="glow") {properties.emissive=color;properties.emissiveIntensity=.83;}
  if (finish==="herb") properties.side=T.DoubleSide;
  const material=new T.MeshStandardMaterial(properties);
  if (finish==="herb") {
    material.onBeforeCompile = shader=>{
      shader.uniforms.windClock=windClock;
      shader.vertexShader="uniform float windClock;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 offset=instanceMatrix[3].xyz; transformed.x += sin(windClock*1.9+offset.x*.42+offset.z*.31)*position.y*position.y*.22; transformed.z += cos(windClock*1.22+offset.x*.37)*position.y*.08;\n#endif");
    };
  }
  mats.set(id,material);
  return material;
}

export function put(group,shape,x,y,z,w,h,d,color,settings={}) {
  const mesh=new T.Mesh(shapes[shape],typeof color==="string"?mat(color,settings.finish):color);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  if (settings.turn) mesh.rotation.y=settings.turn;
  if (settings.tilt) mesh.rotation.z=settings.tilt;
  if (settings.pitch) mesh.rotation.x=settings.pitch;
  mesh.castShadow=settings.cast ?? true;
  mesh.receiveShadow=settings.receive ?? true;
  group.add(mesh);
  return mesh;
}

export function joint(group,x=0,y=0,z=0) {
  const node=new T.Group();
  group.add(node);
  node.position.set(x,y,z);
  return node;
}

export function tube(group, a,b,r,color, finish="paint") {
  const from=new T.Vector3(...a), to=new T.Vector3(...b);
  const direction=to.clone().sub(from);
  const mid=from.addScaledVector(direction,.5);
  const result=put(group,"rail",mid.x,mid.y,mid.z,r*2,direction.length(),r*2,color,{finish});
  result.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
  return result;
}

export function cellAt(x,z,size) {
  return Math.floor(x/size)+":"+Math.floor(z/size);
}

export function batches(group,materialFor=(finish)=>mat("#ffffff",finish),cellSize=0) {
  const pool = new Map();
  const transform = new T.Object3D();
  function add(shape,x,y,z,w,h,d,color, { turn=0, pitch=0, tilt=0, finish="paint", shadow=true }={}) {
    const key=shape+":"+finish+":"+shadow;
    if (!pool.has(key)) pool.set(key,{shape,finish,shadow,items:[]});
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.rotation.set(pitch,turn,tilt);
    transform.updateMatrix();
    pool.get(key).items.push([transform.matrix.clone(),new T.Color(color)]);
  }
  function flush() {
    for(const {shape,finish,shadow,items} of pool.values()) {
      let sections=[items];
      if(cellSize&&items.length>=64){
        const cells=new Map();
        for(const item of items){
          const [matrix]=item;
          const key=cellAt(matrix.elements[12],matrix.elements[14],cellSize);
          if(!cells.has(key))cells.set(key,[]);
          cells.get(key).push(item);
        }
        sections=cells.values();
      }
      const material=materialFor(finish);
      for(const section of sections){
        const mesh=new T.InstancedMesh(shapes[shape],material,section.length);
        mesh.matrixAutoUpdate=false;
        section.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
        mesh.castShadow=shadow;
        mesh.receiveShadow=true;
        mesh.computeBoundingSphere();
        if(finish==="herb")mesh.boundingSphere.radius+=.22;
        group.add(mesh);
      }
    }
    pool.clear();
  }
  return {add,flush};
}

let shadowTexture;
export function contact(group,w,d,opacity=.31) {
  if (!shadowTexture) {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d");
    const gradient=ctx.createRadialGradient(32,32,2,32,32,31);
    gradient.addColorStop(0,"rgba(8,17,25,.94)");
    gradient.addColorStop(.44,"rgba(8,17,25,.55)");
    gradient.addColorStop(1,"rgba(8,17,25,0)");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    shadowTexture=new T.CanvasTexture(canvas);
  }
  return put(group,"plane",0,.025,0,w,d,1,new T.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),
    {pitch:-PI/2,cast:false,receive:false});
}

export function dropGroup(group) {
  group.removeFromParent();
  group.traverse(object => {
    if (object.userData.geometry) object.geometry.dispose();
    if (object.userData.material) object.material.dispose();
    if (object.isInstancedMesh) object.dispose();
  });
}
