import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { PI, TAU, batches, joint, mat, put, seeded, smooth, windClock } from "./visual.mjs";
import { DEW_WATER_LEVEL, dewPond } from "./dew-pond.mjs";
import { dappledMaterial } from "./dew-light.mjs";
import { dewGround } from "./dew-ground.mjs";
import { addLeafSprays } from "./dew-leaf-sprays.mjs";
import { stoneMoss } from "./dew-moss.mjs";
import woodlandAtlas from "../assets/dew-forest-materials.webp";

export const DEW_ENCOUNTER_Z = -13;
const trail = [[0,16],[.23,8],[-.75,2],[-2.3,-4],[-4.4,-8.9],[-4.95,-13.6],[-6.35,-21.1],[-9.43,-30]];
const treasureTrail = [[-2.3,-4],[-5.9,-5.7],[-8.7,-5.1],[-11,-7.2],[-12.3,-11]];

function walkDistance(x,z,points) {
  let nearest=Infinity;
  for(let i=1;i<points.length;i++) {
    const [ax,az]=points[i-1], [bx,bz]=points[i];
    const dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    nearest=Math.min(nearest,Math.hypot(x-ax-dx*t,z-az-dz*t));
  }
  return nearest;
}

function trailDistance(x,z) {
  return Math.min(walkDistance(x,z,trail),walkDistance(x,z,treasureTrail)*1.42);
}

function waterDist(x,z,pond) {
  return Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz);
}

export function forestHeight(field,x,z) {
  const dist=waterDist(x,z,field.pond);
  const clearing=Math.hypot(x*.57,(z+13)*.42);
  const uneven=.18*Math.sin(x*.61+z*.17)+.18*Math.cos(z*.43-x*.11)+.14*Math.sin(z*.66+x*.36);
  const hillside=(Math.sin(x*.31+z*.12)*.36+.52)*smooth(5,18,Math.abs(x))+
    (Math.cos(z*.19+x*.2)*.50+.47)*smooth(16,37,-z);
  return uneven*(.36+.64*smooth(2.9,8.0,clearing))+hillside
    - .61*(1-smooth(.72,1.12,dist));
}

const woodlandTileSize=512;

function paintTexture(kind) {
  const surface=document.createElement("canvas");
  // The atlas can decode after the first frame. Keep GPU texture storage the
  // same size when the temporary pixels are replaced by the final artwork.
  surface.width=surface.height=woodlandTileSize;
  const ctx=surface.getContext("2d");
  ctx.save();
  ctx.scale(woodlandTileSize/256,woodlandTileSize/256);
  const rand=seeded(kind==="bark"?515119:33181);
  ctx.fillStyle=kind==="bark"?"#a58a70":"#a8a28d";
  ctx.fillRect(0,0,256,256);
  if(kind==="bark") {
    for(let i=0;i<300;i++) {
      const x=rand()*270-6, y=rand()*277-20,w=.5+rand()*4,h=13+rand()*131;
      ctx.strokeStyle=["#524238a8","#c2a17da2","#7962499c","#e0ba8d52"][i%4];
      ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+rand()*7-3,y+h*.32,x+rand()*8-4,y+h*.72,x+rand()*6-3,y+h);
      ctx.stroke();
    }
  } else {
    for(let i=0;i<4600;i++) {
      ctx.fillStyle=["#534e383b","#dad4ab54","#bca47f52","#e8dcb339","#5a654b42"][i%5];
      ctx.fillRect(rand()*256,rand()*256,.5+rand()*5,1+rand()*4);
    }
    for(let i=0;i<600;i++) {
      const x=rand()*256,y=rand()*256;
      ctx.strokeStyle=i%2?"#e0d2b55e":"#59644c6c";
      ctx.lineWidth=.8;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*4-2,y-1-rand()*4);ctx.stroke();
    }
  }
  ctx.restore();
  const tex=new T.CanvasTexture(surface);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  return tex;
}

let sharedTextures;
export function forestTextures() {
  if(sharedTextures)return sharedTextures;
  const tiles={bark:paintTexture("bark"),stone:paintTexture("soil"),soil:paintTexture("soil"),moss:paintTexture("soil")};
  const raw=new Image();
  let ready=false;
  raw.addEventListener("load",()=>{
    const width=raw.naturalWidth/2,height=raw.naturalHeight/2;
    const quadrants=Object.values(tiles);
    for(let i=0;i<quadrants.length;i++) {
      const tile=quadrants[i],canvas=tile.image;
      const ctx=canvas.getContext("2d"),x=i%2*width,y=Math.floor(i/2)*height;
      ctx.drawImage(raw,x+2,y+2,width-4,height-4,0,0,woodlandTileSize,woodlandTileSize);
      tile.needsUpdate=true;
    }
    ready=true;
  },{once:true});
  raw.src=woodlandAtlas;
  sharedTextures={...tiles,get ready(){return ready;}};
  return sharedTextures;
}

const forestNoise=`
  varying vec3 dewPosition;
  float dewNoise(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    vec4 q=fract(vec4(dot(i,vec2(.1031,.11369)))*7.721+vec4(0.,.79384,.87784,1.67168));
    vec4 h=fract((q*q+q*14.31)*7.357);
    return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
  }
`;
const closeFoliage=`
  float distanceToLens=length(vViewPosition);
  float leafReveal=smoothstep(.92,1.90,distanceToLens);
  float pixelThreshold=fract(dot(floor(gl_FragCoord.xy),vec2(.7548777,.5698403)));
  if(leafReveal<pixelThreshold)discard;
`;

function forestSurface(material,key,fragment,maps={}) {
  material.customProgramCacheKey=()=>`dew-${key}`;
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 dewPosition;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",`#include <worldpos_vertex>
      vec4 dewPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        dewPoint=instanceMatrix*dewPoint;
      #endif
      dewPosition=(modelMatrix*dewPoint).xyz;`);
    for(const [name,map] of Object.entries(maps))shader.uniforms[name]={value:map};
    const samplers=Object.keys(maps).map(name=>`uniform sampler2D ${name};`).join("\n");
    shader.fragmentShader=forestNoise+samplers+"\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>\n${fragment}`);
  };
  return dappledMaterial(material,"dewPosition");
}

function treeTube(state,controls,radii,phase,steps=9,sides=9,old=false) {
  const curve=new T.CatmullRomCurve3(controls.map(p=>new T.Vector3(...p)));
  const frames=curve.computeFrenetFrames(steps,false);
  const length=curve.getLength();
  const {positions,uv,indices}=state,first=positions.length/3;
  for(let i=0;i<=steps;i++) {
    const t=i/steps, p=curve.getPointAt(t), n=frames.normals[i], b=frames.binormals[i];
    const r=Math.max(.016,radii[1]+(radii[0]-radii[1])*Math.pow(1-t,old?1.10:1.32));
    if(state.seams){
      const edge=first+i*(sides+1);
      state.seams.push([edge,edge+sides]);
    }
    for(let k=0;k<=sides;k++) {
      const a=k/sides*TAU, lobes=1+.11*Math.sin(a*3+phase+t*3)+.085*Math.cos(a*5-phase);
      const seam=a*11.+Math.sin(t*11.4+a*3.0)*.67+phase;
      const bark=old?.079*Math.sin(a*9-t*5+phase)*Math.cos(t*14+a)+.041*Math.sin(a*15+t*11)
        -.054*Math.max(0,Math.cos(seam))**6:0;
      const rx=Math.cos(a)*r*(lobes+bark),ry=Math.sin(a)*r*(lobes+bark);
      positions.push(p.x+n.x*rx+b.x*ry,p.y+n.y*rx+b.y*ry,p.z+n.z*rx+b.z*ry);
      uv.push(k/sides*2+phase*.08,t*length*.40);
      if(i===steps||k===sides)continue;
      const j=first+i*(sides+1)+k;
      indices.push(j,j+1,j+sides+1,j+1,j+sides+2,j+sides+1);
    }
  }
}

function branchMesh(state,material) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(state.positions,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(state.uv,2));geometry.setIndex(state.indices);
  geometry.computeVertexNormals();
  if(state.seams){
    const normals=geometry.attributes.normal,left=new T.Vector3(),right=new T.Vector3();
    for(const [first,last] of state.seams){
      left.fromBufferAttribute(normals,first).add(right.fromBufferAttribute(normals,last)).normalize();
      normals.setXYZ(first,left.x,left.y,left.z);normals.setXYZ(last,left.x,left.y,left.z);
    }
  }
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;mesh.userData={geometry:true,material:true};
  return mesh;
}

function bunchedLeaves() {
  const facets=new T.IcosahedronGeometry(1,2);
  facets.deleteAttribute("normal");facets.deleteAttribute("uv");
  const shape=mergeVertices(facets);
  facets.dispose();
  const pos=shape.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const n=1+.101*Math.sin(x*10+y*12+z*7.3)+.076*Math.cos(x*12-z*9.0);
    pos.setXYZ(i,x*n,y*n,z*n);
  }
  shape.computeVertexNormals();
  return shape;
}

function canopyLeaf(){
  const geometry=new T.BufferGeometry(),position=[],uv=[],index=[];
  const ribs=8;
  for(let row=0;row<=ribs;row++){
    const t=row/ribs;
    const width=.433*Math.sin(PI*t**.84)**.81*(.96+.053*Math.cos(t*PI*6));
    for(let column=-1;column<=1;column++){
      const sweep=.062*Math.sin(t*PI*.70);
      position.push(width*column+sweep,.104*Math.sin(t*PI*.64)+width*(1-column*column)*.132,t);
      uv.push((column+1)*.5,t);
      if(row<ribs&&column<1){
        const i=row*3+column+1;
        index.push(i,i+3,i+1,i+1,i+3,i+4);
      }
    }
  }
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  return geometry;
}

function leafGeometry() {
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",new T.Float32BufferAttribute([0,0,0, -.4,.045,.33, -.31,.090,.66, 0,.14,1,
    .31,.12,.66,.4,.055,.33,0,.15,.51],3));
  shape.setIndex([6,1,0,6,2,1,6,3,2,6,4,3,6,5,4,6,0,5]);
  shape.setAttribute("uv",new T.Float32BufferAttribute([.5,0,0,.33,.09,.66,.5,1,.91,.66,1,.33,.5,.51],2));
  shape.computeVertexNormals();
  return shape;
}

function instances(root,geometry,material,rows,{shadow=false,receive=true}={}) {
  const render=new T.InstancedMesh(geometry,material,rows.length);
  const pose=new T.Object3D(),color=new T.Color();
  rows.forEach(([x,y,z,sx,sy,sz,turn,pitch,tilt,tint],i)=>{
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(pitch,turn,tilt);pose.updateMatrix();
    render.setMatrixAt(i,pose.matrix);render.setColorAt(i,color.set(tint));
  });
  render.castShadow=shadow;render.receiveShadow=receive;
  render.userData={geometry:true,material:true};
  render.computeBoundingSphere();root.add(render);
}

function shelfMushrooms(root,point) {
  const caps=[],gills=[];
  for(const [i,[cx,cy,cz,w,d,tilt]] of [[.58,1.91,.58,.30,.18,-.19],[.95,1.56,.48,.44,.24,-.22],
    [.81,1.31,.59,.37,.21,-.13],[.55,1.02,.63,.26,.16,.19],[.43,.55,1.05,.31,.19,-.09],
    [1.18,.58,.48,.42,.27,.11],[1.35,.46,.36,.27,.18,.16],[-.30,.82,.75,.24,.14,.26]].entries()){
    const [x,y,z]=point([cx,cy,cz]);
    caps.push([x,y,z,w,w*.70,d,.21+i*.62,.08-i*.013,tilt,i%3?"#a67fa0":"#b886a8"]);
    gills.push([x,y-.01,z,w,w*.55,d,.21+i*.62,.08-i*.013,tilt,"#e0c29b"]);
  }
  const shape=rows=>new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),25);
  const top=shape([[0,.046],[.87,.017],[.97,.067],[1.0,.11],[.92,.175],[.68,.27],[.28,.37],[.04,.39],[0,.40]]);
  const base=shape([[0,-.153],[.44,-.104],[.86,-.040],[.97,.012],[.96,.097],[.80,.067]]);
  const cap=dappledMaterial(new T.MeshStandardMaterial({roughness:.67,color:"#fff5e8"}));
  const underside=new T.MeshStandardMaterial({roughness:.88});
  underside.defines={USE_UV:""};
  underside.onBeforeCompile=shader=>shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
    float channels=.77+.23*cos(vUv.x*150.796+saturate(vUv.y)*1.23);
    diffuseColor.rgb*=channels;`);
  instances(root,top,cap,caps);
  instances(root,base,dappledMaterial(underside),gills);
}

function oldClearingTree(root,field,x,z,{bark,moss},obstacles) {
  const y=forestHeight(field,x,z)-.12;
  const wood={positions:[],uv:[],indices:[],seams:[]};
  const point=([dx,h,dz])=>[x+dx,y+h,z+dz];
  const random=seeded(197342);
  const limbs=[];
  function limb(path,start,tip,phase,steps,sides){
    limbs.push(path);
    treeTube(wood,path.map(point),[start,tip],phase,steps,sides,true);
  }
  const trunk=[[-.10,-.20,.14],[.04,.44,.13],[.17,1.25,-.02],[.54,2.23,-.34],[.47,3.36,-.48],
    [.12,4.29,-.86],[.43,5.75,-1.16],[.95,7.02,-1.48],[1.65,7.92,-1.76]];
  limb(trunk,1.01,.065,2.36,48,33);
  limb([[.39,2.32,-.38],[.79,2.97,-.29],[1.67,3.55,.04],[2.68,3.93,.15],[4.11,4.10,.06],
    [5.34,4.42,-.29],[6.56,4.84,-.79],[7.23,5.36,-1.10]],.56,.047,1.84,44,27);
  limb([[.24,3.64,-.69],[-.37,4.11,-1.46],[-.93,4.68,-2.61],[-1.62,5.49,-3.54],[-1.72,6.67,-4.34]],.31,.032,4.32,28,20);
  limb([[1.56,3.47,-.01],[2.02,4.11,-.22],[2.91,4.58,-.92],[3.59,5.27,-1.81],[3.74,5.69,-2.22]],.234,.032,5.47,24,17);
  limb([[3.82,4.02,.08],[4.42,4.28,.65],[5.32,4.49,1.36],[6.10,4.89,1.43]],.172,.027,3.37,18,15);
  limb([[5.41,4.43,-.32],[6.02,4.80,-.60],[6.42,5.27,-.72]],.115,.018,.79,15,12);
  limb([[.31,1.66,.10],[.49,1.92,.58],[.35,2.33,.86],[.18,2.48,.82]],.181,.035,.25,14,16);
  const roots=[[-1.64,.98],[-1.32,-1.13],[-.16,1.74],[.85,1.30],[1.36,-1.79],[.95,-.72],[1.71,-.16]];
  for(const [i,[rx,rz]] of roots.entries()){
    const ground=([px,pz])=>forestHeight(field,x+px,z+pz)-y;
    const mid=[rx*.61,rz*.55];
    limb([[.08,.72,.03],[rx*.23,.43,rz*.25],[mid[0],ground(mid)+.075,mid[1]],[rx,ground([rx,rz])-.12,rz]],
      .33+(i%3)*.042,.025,i+.52,18,16);
  }
  for(let i=0;i<4;i++){
    const [ax,ay,az]=point(trunk[i]),[bx,by,bz]=point(trunk[i+1]),spread=.97-i*.09;
    obstacles.push([(ax+bx)*.5,ay-.04,(az+bz)*.5,spread+Math.abs(ax-bx)*.5,spread+Math.abs(az-bz)*.5,by-ay+.09]);
  }
  const barkMaterial=forestSurface(new T.MeshStandardMaterial({color:"#f6dcba",map:bark,bumpMap:bark,bumpScale:.19,roughness:.91}),"old-tree",`
    vec3 p=dewPosition;
    vec2 grain=vec2(p.x*.93+p.z*.61+p.y*.18,p.y);
    float striae=dewNoise(grain*vec2(17.0,1.24)+dewNoise(grain*vec2(4.8,.72))*.38);
    float ridges=dewNoise(grain*vec2(7.9,1.29)+p.z*.73);
    vec3 patina=texture2D(oldTreeMoss,grain*vec2(.77,.95)).rgb;
    float stained=smoothstep(.47,.78,dewNoise(p.xz*4.31+p.y*vec2(1.96,-2.84)))*(1.-smoothstep(.52,2.18,p.y));
    diffuseColor.rgb*=mix(vec3(.72,.68,.60),vec3(1.64,1.48,1.25),ridges*.57+striae*.43);
    diffuseColor.rgb=mix(diffuseColor.rgb,patina*1.19,stained*.83);`,{oldTreeMoss:moss});
  root.add(branchMesh(wood,barkMaterial));

  const leaves=[],tufts=[];
  const palette=["#4d6639","#5b783f","#71934d","#84a157","#b9aa68","#454f35"];
  for(const [i,path] of limbs.slice(0,7).entries()){
    const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...point(p))));
    for(let bunch=0;bunch<5;bunch++){
      const p=curve.getPointAt(.40+bunch*.142);
      const spread=.32+random()*.44;
      for(let j=0;j<33;j++){
        const a=j*2.399963+random()*.29,reach=spread*(.19+Math.sqrt(random())*1.63);
        const lift=spread*(random()-.65)*.64,size=.088+random()*.246;
        leaves.push([p.x+Math.sin(a)*reach,p.y+lift,p.z+Math.cos(a)*reach,size*1.18,size,size*1.58,
          a+random()*.73,-.59+random()*1.19,(random()-.48)*1.16,palette[(i+j+bunch)%palette.length]]);
      }
    }
  }
  for(const [i,[rx,rz]] of roots.entries())for(let j=0;j<17;j++){
    const t=.18+.60*random(),px=x+rx*t+(random()-.5)*.44,pz=z+rz*t+(random()-.5)*.41;
    const y=forestHeight(field,px,pz)+.06+(1-t)*.14;
    const size=.040+random()*.118;
    tufts.push([px,y,pz,size*1.53,size*.59,size*1.16,random()*TAU,random()*.39,random()*.29,palette[(j+i)%palette.length]]);
  }
  const leafMaterial=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.77});
  leafMaterial.defines={USE_UV:""};
  leafMaterial.onBeforeCompile=shader=>{
    shader.uniforms.branchWind=windClock;
    shader.vertexShader="uniform float branchWind;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz,vec2(1.29,-.81));
      transformed.x+=sin(branchWind*2.15+phase)*position.z*position.z*.12;
      transformed.y+=cos(branchWind*1.76+phase)*position.z*.14;`);
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      ${closeFoliage}
      float stem=1.-smoothstep(.007,.031,abs(vUv.x-.5));
      float ribs=pow(.5+.5*cos((vUv.y-abs(vUv.x-.5)*.49)*69.),10.);
      float leafEdge=smoothstep(.17,.50,abs(vUv.x-.5));
      float wax=.5+.5*sin(vUv.y*35.+vUv.x*13.);
      diffuseColor.rgb*=mix(vec3(.81,.91,.83),vec3(1.23,1.16,1.00),vUv.y)+vec3(.19,.17,.08)*stem+
        vec3(.10,.09,.045)*ribs+leafEdge*vec3(.124,.10,.038)*wax;`);
  };
  instances(root,canopyLeaf(),dappledMaterial(leafMaterial),leaves,{shadow:true});
  instances(root,new T.IcosahedronGeometry(.72,1),dappledMaterial(new T.MeshStandardMaterial({roughness:.96})),tufts);
  shelfMushrooms(root,point);
}

function trees(root,field,{bark,moss},rand,obstacles,forest) {
  const branches={positions:[],uv:[],indices:[],seams:[]},deepBranches={positions:[],uv:[],indices:[]};
  const crowns=[],baseSprays=[],looseSprays=[];
  const barkMaterial=forestSurface(new T.MeshStandardMaterial({color:"#f4dfc8",map:bark,bumpMap:bark,bumpScale:.125,roughness:.98}),"bark",`
    vec3 p=dewPosition;
    vec2 q=vec2(p.x*.93+p.z*.61+p.y*.084,p.y);
    float r=dewNoise(q*vec2(19.,1.14)+dewNoise(q*vec2(5.9,1.13))*.61);
    float fiber=dewNoise(q*vec2(82.,10.));
    float spores=dewNoise(p.xz*4.31+p.y*vec2(1.62,-2.88));
    float damp=(1.-smoothstep(.52,2.11,p.y))*smoothstep(.35,.72,spores);
    vec3 mossFiber=texture2D(trunkMoss,vec2(q.x*.73,q.y*.88)).rgb;
    diffuseColor.rgb*=mix(.99,1.53,r)*mix(.83,1.18,fiber);
    diffuseColor.rgb=mix(diffuseColor.rgb,mossFiber*1.14*(1.+fiber*.39),damp*.76);`,{trunkMoss:moss});
  function bough([x,y,z],width,style,edge=false) {
    const turn=rand()*TAU;
    const values={x,y,z,style,tint:edge?(style%2?"#b5cbd1":"#adbdc7"):"#f9efc9"};
    baseSprays.push({...values,width:width*3.0,length:width*1.63,turn,pitch:.14+rand()*.20,roll:(rand()-.5)*1.10});
    baseSprays.push({...values,x:x+(rand()-.5)*width*.66,y:y+(rand()-.46)*width*.76,z:z+(rand()-.5)*width*.63,
      width:width*2.8,length:width*1.66,turn:turn+1.58,pitch:.32+rand()*.42,roll:(rand()-.5)*.97});
    looseSprays.push({...values,x:x+(rand()-.46)*width*.94,y:y+width*.43,z:z+(rand()-.47)*width*.89,
      width:width*2.28,length:width*1.43,turn:turn+3.21,pitch:.64+rand()*.37,roll:(rand()-.5)*1.41});
  }
  function groveTree(x,z,s,sign,custom) {
    const y=forestHeight(field,x,z)-.06;
    const point=(dx,dy,dz)=>[x+dx*s*sign,y+dy*s,z+dz*s];
    const major=custom?.43:.27;
    const wander=(rand()-.5)*.76;
    const trailTop=custom?1.57:wander;
    const spine=[point(0,0,0),point(-.22,.82,.21),point(.13,2.03,.06),
      point(trailTop*.50,3.40,-.18),point(trailTop,4.27,-.52),point(trailTop*1.27,5.74,-.82)];
    treeTube(branches,spine,
      [major*s,.041*s],x+z,custom?24:12,custom?22:10);
    for(let i=0;i<5;i++) {
      const a=i*TAU/5+x;
      treeTube(branches,[point(.03,.41,0),point(Math.sin(a)*.48,.19,Math.cos(a)*.48),
        point(Math.sin(a)*1.07,-.03,Math.cos(a)*.99)],
        [(custom?.22:.13)*s,.016*s],a,6,7);
    }
    for(let i=0;i<4;i++) {
      const [ax,ay,az]=spine[i],[bx,by,bz]=spine[i+1];
      const radius=major*s*(1.02-i*.18);
      obstacles.push([(ax+bx)*.5,ay-.05,(az+bz)*.5,
        Math.abs(ax-bx)*.5+radius,Math.abs(az-bz)*.5+radius,by-ay+.10]);
    }
    const eight=custom?8:4;
    for(let i=0;i<eight;i++) {
      const a=i*2.399+.31*sign, reach=custom?1.95+rand()*1.02:1.13+rand()*.84;
      const start=2.48+i*.24, up=custom?.72+rand()*.72:.98+rand()*.83;
      const tip=point(Math.cos(a)*reach+(custom?.92:wander),start+up,Math.sin(a)*reach);
      treeTube(branches,[point(custom?.44:wander*.4,start,0),point(Math.cos(a)*reach*.60+(custom?.66:0),start+up*.55,Math.sin(a)*reach*.53),tip],
        [(custom?.196:.105)*s,.027*s],a,custom?9:6,custom?9:7);
      const limb=tip;
      for(let cluster=0;cluster<4;cluster++) {
        const width=(.32+rand()*.42)*s;
        const cx=limb[0]+(rand()-.5)*1.46*s,cy=limb[1]+rand()*.75*s,cz=limb[2]+(rand()-.5)*1.34*s;
        const tint=forest[(i+cluster)%forest.length];
        const rotation=rand()*TAU;
        crowns.push([cx,cy+.10,cz,width*.87,width*.34,width*.78,rotation,rand()*.28,rand()*.31,tint]);
        bough([cx,cy-.042,cz],width*(1.12+rand()*.19),(i+cluster)%4);
      }
    }
  }

  for(const [x,z,s,sign,old] of field.forestTrees){
    if(old)oldClearingTree(root,field,x,z,{bark,moss},obstacles);
    else groveTree(x,z,s,sign,s>1.68);
  }
  const nearBase=baseSprays.splice(0),nearLoose=looseSprays.splice(0);
  function distantTree(x,z,i,layer){
    const soil=forestHeight(field,x,z)-.13;
    const old=i%4===0;
    const scale=(old?.93:.56)+rand()*.95;
    const turn=rand()*TAU,c=Math.cos(turn),s=Math.sin(turn);
    const crook=(rand()-.38)*(old?2.23:1.31),a=x-z;
    const here=(dx,h,dz)=>[x+scale*(dx*c-dz*s),soil+scale*h,z+scale*(dx*s+dz*c)];
    const tap=(old?.51:.28)*scale;
    const center=[here(0,0,0),here(.12,.78,.20),here(-.21,2.04,.089),
      here(crook*.28,3.27,.12),here(crook*.70,4.46,-.29),here(crook,5.71,-.63),here(crook*1.36,6.88,-.39)];
    treeTube(deepBranches,center,[tap,.032],a,old?18:13,old?11:8);
    if(layer===0){
      for(const side of [-1,1])treeTube(deepBranches,[here(.03,.45,.02),here(side*.39,.19,.43),here(side*.87,-.015,.68)],
        [tap*.57,.018],a+side,7,7);
    }
    for(let branch=0;branch<(old?6:4);branch++){
      const elevation=2.92+branch*.46;
      const direction=branch*2.399+rand()*.64;
      const length=(old?2.35:1.41)+rand()*1.35;
      const dx=Math.sin(direction)*length,dz=Math.cos(direction)*length;
      const rising=(old?.94:1.23)+rand()*1.05;
      const fork=.33+branch*.10;
      const limb=here(crook*fork+dx,elevation+rising,dz);
      treeTube(deepBranches,[here(crook*fork,elevation,-.19),
        here(crook*fork+dx*.43,elevation+rising*.31,dz*.34),here(crook*fork+dx*.76,elevation+rising*.61,dz*.72),limb],
        [tap*(.32-.018*branch),.019],a+branch,8,7);
      const twig=here(crook*fork+dx*.75,elevation+rising*.88+.46,dz*.49);
      treeTube(deepBranches,[here(crook*fork+dx*.54,elevation+rising*.40,dz*.45),twig],
        [tap*.106,.015],a-branch,5,6);
      bough(limb,(.58+rand()*.44)*scale,(i+branch+layer)%4,layer>0);
      bough(twig,(.48+rand()*.36)*scale,(i+branch+1)%4,layer>0);
    }
    bough(center[6],(.86+rand()*.24)*scale,(i+layer)%4,layer>0);
  }
  let deepTrees=0;
  for(const [layer,count,back,width] of [[0,17,-22.4,54],[1,21,-31.2,64],[2,25,-43.0,72]]){
    for(let i=0;i<count;i++){
      const x=((i+.38+rand()*.24)/count-.50)*width;
      const z=back+(rand()-.56)*(layer===0?3.36:7.21);
      if(layer===0&&x>-2.8&&x<1.9)continue;
      distantTree(x,z,i,layer);
      deepTrees++;
    }
  }
  for(const [layer,count,left,back,width] of [[0,28,-26,-20.1,52],[1,24,-31,-25.6,60],[2,19,-34,-35.8,68]]){
    for(let i=0;i<count;i++){
      const x=left+width*(i+rand()*.82)/count,z=back-rand()*(3.2+layer*1.15);
      if(layer===0&&Math.abs(x+.6)<2.53)continue;
      const y=forestHeight(field,x,z),s=.76+rand()*1.29;
      const sway=(rand()-.5)*s*.72,offset=(rand()-.5)*s*.73;
      const crown=[x+sway,y+s*(.92+rand()*.43),z+offset];
      if(layer<2)treeTube(deepBranches,[[x,y-.07,z],[x+sway*.62,y+s*.53,z+offset*.43],crown],
        [s*.085,.017],x+z,6,6);
      bough(crown,s*(.45+rand()*.23),(i+layer)%4,true);
      bough([x+sway*.75,y+s*.63,z+offset+s*.20],s*.51,(i+1)%4,true);
    }
  }
  root.add(branchMesh(branches,barkMaterial));
  const deepBark=forestSurface(new T.MeshStandardMaterial({color:"#879193",map:bark,roughness:.96}),"deep-trunks",`
    vec3 p=dewPosition;
    float streak=dewNoise(vec2(p.x*3.7+p.z*2.2,p.y*.57))*1.17;
    float baseFade=smoothstep(.21,3.8,p.y);
    diffuseColor.rgb*=mix(vec3(.72,.86,.90),vec3(1.10,1.17,1.15),streak)*mix(.82,1.19,baseFade);
  `);
  const backwood=branchMesh(deepBranches,deepBark);
  backwood.castShadow=false;backwood.receiveShadow=false;root.add(backwood);
  const canopy=forestSurface(new T.MeshStandardMaterial({roughness:.95}),"crown",`${closeFoliage}
    vec3 p=dewPosition; vec2 q=p.xz+p.y*vec2(.70,-.44);
    float canopy=dewNoise(q*5.08)*.58+dewNoise(q*16.11)*.42;
    diffuseColor.rgb*=mix(vec3(.60,.75,.84),vec3(1.42,1.44,1.02),canopy);
  `);
  instances(root,bunchedLeaves(),canopy,crowns,{shadow:true});
  const foreground=addLeafSprays(root,[...nearBase,...nearLoose],true);
  const background=addLeafSprays(root,[...baseSprays,...looseSprays]);
  const frontLimit=foreground.count,backLimit=background.count;
  return {
    update(quality,scale) {
      const light=quality==="light"||scale<.80;
      foreground.count=light?nearBase.length:frontLimit;
      background.count=light?baseSprays.length:backLimit;
    },
    get report(){return {trees:deepTrees,sprays:foreground.count+background.count,total:frontLimit+backLimit};}
  };
}

function fern(leaves,x,y,z,size,turn,rand) {
  for(let frond=0;frond<6;frond++) {
    const a=turn+frond*TAU/6+rand()*.29;
    const vx=Math.sin(a), vz=Math.cos(a);
    const extent=size*(.55+rand()*.42);
    const lift=size*(.34+rand()*.22);
    for(let node=1;node<=6;node++) {
      const t=node/6, dist=extent*t;
      const Y=y+lift*Math.sin(t*PI*.76);
      const r=size*(.086+Math.sin(t*PI)*.108);
      for(const side of [-1,1]) leaves.push([x+vx*dist,Y,z+vz*dist,r,r,1.65*r,a+side*(1.14-t*.34),-.18,side*.31,
        node%3===0?"#9aa366":node%2?"#52763e":"#708b4a"]);
    }
  }
}

function undergrowth(root,field) {
  const rand=seeded(99831),points=[],colors=[],indices=[];
  const shadow=new T.Color("#263e26"),green=new T.Color("#769258"),straw=new T.Color("#b3aa70");
  const hue=new T.Color(),bladeColor=new T.Color();
  for(let i=0;i<3100;i++) {
    const near=i<1550;
    const x=(rand()-.50)*(near?19:50),z=near?-20+rand()*15:-38+rand()*53;
    const path=trailDistance(x,z),bank=waterDist(x,z,field.pond);
    const arena=Math.hypot(x,(z+13)*.88);
    if(bank<.94 || path<.45 || (arena<3.1&&rand()<.87))continue;
    const fleck=.54+.22*Math.sin(x*1.12+z*.85)+.15*Math.sin(z*2.29-x*2.14);
    if(rand()>fleck)continue;
    const length=.07+rand()*(near?.26:.34),y=forestHeight(field,x,z)-.02;
    bladeColor.copy(green).lerp(straw,rand()*.72);
    for(let j=0;j<7;j++) {
      const a=j*2.399+rand(),spread=rand()*length*.48;
      const dx=Math.cos(a),dz=Math.sin(a),sx=x+dx*spread,sz=z+dz*spread;
      const h=length*(.44+rand()*.91),width=(.008+rand()*.020)*(near?1:1.48);
      const k=points.length/3, lean=h*(.19+rand()*.51);
      points.push(sx-dz*width,y,sz+dx*width,sx+dz*width,y,sz-dx*width,
        sx+dx*lean*.35-dz*width*.69,y+h*.56,sz+dz*lean*.35+dx*width*.69,
        sx+dx*lean*.35+dz*width*.69,y+h*.56,sz+dz*lean*.35-dx*width*.69,
        sx+dx*lean,y+h,sz+dz*lean);
      for(const light of [0,.12,.56,.70,.98]) {hue.copy(shadow).lerp(bladeColor,light);colors.push(hue.r,hue.g,hue.b);}
      indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(points,3));
  mesh.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  mesh.setIndex(indices);mesh.computeVertexNormals();
  const blades=new T.Mesh(mesh,dappledMaterial(new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.94})));
  blades.receiveShadow=true;blades.userData={geometry:true,material:true};root.add(blades);
}

function patches(root,field,{stone,moss},leaves,duelCover) {
  const {add,flush}=batches(root);
  const rand=seeded(942077);
  const planted=[[-4.95,-6.98,1.29],[-6.13,-9.43,1.31],[-6.85,-12.5,1.06],[-5.47,-14.4,1.10],
    [5.18,-7.39,1.32],[6.39,-9.03,1.20],[8.84,-10.88,1.09],[2.64,-9.11,.71],[8.12,-14.78,1.0],
    [-9.7,-6.2,1.12],[-10.3,-8.7,.88],[-5.2,-19.1,.95],[-4.3,-22.8,.7],[2.51,-18.9,.86]];
  for(const [x,z,s] of planted) fern(leaves,x,forestHeight(field,x,z),z,s,rand()*TAU,rand);
  for(let i=0;i<115;i++) {
    const x=(rand()-.5)*41,z=12-rand()*44;
    if(trailDistance(x,z)<1.72||waterDist(x,z,field.pond)<1.07||Math.hypot(x,(z+13)*.91)<4.66) continue;
    fern(leaves,x,forestHeight(field,x,z),z,.57+rand()*.76,rand()*TAU,rand);
  }
  const {x:cx,z:cz,rx,rz}=field.pond;
  const stoneRows=[];
  for(let i=0;i<24;i++) {
    const a=i/24*TAU+rand()*.08;
    const notch=i%5===1?-.074:i%7===3?.062:0;
    const x=cx+Math.cos(a)*rx*(.99+rand()*.09+notch),z=cz+Math.sin(a)*rz*(.97+rand()*.11+notch);
    const s=.29+rand()*.37;
    const narrow=i%4===2;
    stoneRows.push([x,forestHeight(field,x,z)+s*.15,z,s*(narrow?1.16:1.55),s*(i%6===0?.98:.66),s*(narrow?1.19:1.46),
      rand()*TAU,.09,.17,i%4?"#727d6d":"#908f7b"]);
  }
  for(const [x,z,w,h,d] of [[-5.76,-9.70,1.38,1.26,1.64],[-4.64,-10.45,.8,.62,.63],[-6.83,-15.30,1.6,1.20,1.70],
    [-3.65,-18.9,1.71,2.09,1.55],[-4.82,-18.58,1.35,1.39,1.47],[-6.11,-19.61,1.78,1.48,1.68],
    [4.36,-8.7,.90,.6,.685],[7.15,-14.56,1.5,1.30,1.29],[6.36,-14.85,1.06,.67,.96],
    [-9.64,-8.71,1.34,.78,1.33],[4.20,-19.70,1.16,1.07,1.22],[7.62,-19.93,1.87,1.17,1.99],
    [7.98,-22.21,1.72,1.63,1.98],[9.18,-19.61,1.33,1.53,1.71],[2.99,-22.23,1.26,.98,1.57]]) {
    const y=forestHeight(field,x,z)+h*.27;
    stoneRows.push([x,y,z,w,h,d,rand()*TAU,.19,.18,"#879389"]);
    const radius=Math.max(w,d)*.69;
    duelCover.push([x,y-h*.31,z,radius,radius,h*.99]);
  }
  const rock=new T.IcosahedronGeometry(.70,3);
  const rockPos=rock.attributes.position,rockColors=[];
  const low=new T.Color("#7f8b8f"),lichen=new T.Color("#b2ba7f"),tan=new T.Color("#d4c9b3"),tone=new T.Color();
  for(let i=0;i<rockPos.count;i++) {
    const x=rockPos.getX(i),y=rockPos.getY(i),z=rockPos.getZ(i);
    const layers=y*Math.cos(.28)+x*Math.sin(.28)+z*.19;
    const strata=.044*Math.sin(layers*22.+Math.sin(z*6.4)*.48);
    const rough=1+.17*Math.sin(x*7+z*11)*Math.cos(y*13-z*4)+.067*Math.sin(x*21-y*27+z*17)+strata;
    rockPos.setXYZ(i,x*rough,Math.max(-.34,y*rough+strata*.54),z*rough);
    rock.attributes.uv.setXY(i,(x+z*.57)*1.91,(y+z*.42)*1.61);
    tone.copy(low).lerp(tan,.28+.19*Math.sin(z*9.1+x*7.1));
    tone.lerp(lichen,smooth(.15,.62,y+.22*Math.sin(x*7.0+z*6.0)));
    rockColors.push(tone.r,tone.g,tone.b);
  }
  rock.setAttribute("color",new T.Float32BufferAttribute(rockColors,3));rock.computeVertexNormals();
  const normals=rock.attributes.normal, normal=new T.Vector3(),radial=new T.Vector3();
  for(let i=0;i<normals.count;i++) {
    radial.fromBufferAttribute(rockPos,i).normalize();
    normal.fromBufferAttribute(normals,i).lerp(radial,.44).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  const gravel=seeded(581233);
  for(let i=0;i<155;i++) {
    const x=(gravel()-.51)*17,z=-17+gravel()*13,bank=waterDist(x,z,field.pond);
    if(bank<.94)continue;
    const s=.022+Math.pow(gravel(),3)*.18;
    stoneRows.push([x,forestHeight(field,x,z)+s*.17,z,s*1.57,s*.62,s*1.18,gravel()*TAU,.13,.19,i%3?"#899184":"#ab9882"]);
  }
  const weathered=forestSurface(new T.MeshStandardMaterial({vertexColors:true,bumpMap:stone,bumpScale:.034,roughness:.93}),"stone",`
    vec3 p=dewPosition;
    vec2 q=p.xz+p.y*vec2(.64,-.28);
    float grains=dewNoise(q*12.54)*.70+dewNoise(q*47.80)*.30;
    float lich=dewNoise(q*6.31+p.y*.70)*.70+grains*.30;
    vec3 facing=normalize(cross(dFdx(p),dFdy(p)));
    vec3 axes=pow(abs(facing),vec3(5.));axes/=dot(axes,vec3(1.));
    vec3 cragColor=texture2D(crag,p.zy*.92).rgb*axes.x+texture2D(crag,p.xz*.92).rgb*axes.y+texture2D(crag,p.xy*.92).rgb*axes.z;
    vec3 colonies=texture2D(cragMoss,q*1.37).rgb;
    float beds=dot(p,vec3(.36,.90,.31))+dewNoise(p.xz*2.9)*.23;
    float mica=dewNoise(q*79.1);
    float clayVein=sin(beds*33.4+dewNoise(p.xz*5.4)*.75);
    float crack=(1.-smoothstep(.019,.155,abs(clayVein)))*smoothstep(.36,.68,lich);
    float iron=(1.-smoothstep(.024,.31,abs(sin(beds*11.78+.85))))*.33;
    float basin=length((p.xz-vec2(${cx.toFixed(3)},${cz.toFixed(3)}))/vec2(${rx.toFixed(3)},${rz.toFixed(3)}));
    float damp=(1.-smoothstep(.031,.32,p.y-(${DEW_WATER_LEVEL.toFixed(3)})+.06*(lich-.50)))*(1.-smoothstep(.94,1.22,basin));
    diffuseColor.rgb=mix(diffuseColor.rgb,cragColor*mix(.90,1.48,grains),.78);
    diffuseColor.rgb*=mix(vec3(.93,.98,1.04),vec3(1.16,1.07,.94),iron+grains*.18);
    diffuseColor.rgb*=1.-crack*.28+smoothstep(.79,.96,mica)*.12;
    diffuseColor.rgb=mix(diffuseColor.rgb,colonies*vec3(.94,1.23,.82),smoothstep(.40,.89,axes.y)*smoothstep(.29,.72,lich)*.88);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.65,.68),damp);`,{crag:stone,cragMoss:moss});
  const compileStone=weathered.onBeforeCompile;
  weathered.onBeforeCompile=function(shader,renderer){
    compileStone.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.39,damp);`);
  };
  instances(root,rock,weathered,stoneRows,{shadow:true});
  const carpet=stoneMoss(root,rock,stoneRows);
  for(const [x,z] of [[-5.41,-10.8],[-6.10,-12.2],[-5.89,-15.4],[-8.11,-6.5],[-9.31,-5.65],[-10.81,-7.1],[-3.85,-17.8],[5.83,-14.76]]) {
    for(let i=0;i<7;i++){
      const px=x+rand()*1.13-.56,pz=z+rand()*1.02-.51,y=forestHeight(field,px,pz);
      const size=.14+rand()*.45,cap=i%4===0?"#b9744c":i%4===1?"#a36f88":"#786290";
      add("trunk",px,y+size*.27,pz,size*.24,size*.56,size*.23,"#c9b38b",{finish:"wood",shadow:false});
      add("orb",px,y+size*.554,pz,size*.89,size*.195,size*.79,"#dbc0a0",{shadow:false});
      add("sphere",px,y+size*.65,pz,size*.92,size*.34,size*.82,cap,{turn:rand()*TAU,tilt:(rand()-.5)*.36,shadow:false});
    }
  }
  flush();
  return carpet;
  undergrowth(root,field);
}

function thickets(root,field,leaves,duelCover) {
  const rand=seeded(21409),lumps=[];
  const sites=[[-8.4,-11.3],[-6.92,-13.1],[-5.84,-16.68],[-4.52,-17.38],[-3.29,-18.71],[-8.5,-19.5],
    [-7.62,-23.8],[-2.38,-23.10],[-.6,-21.38],[1.73,-20.9],[4.50,-20.4],[5.51,-19.70],
    [6.47,-17.28],[6.09,-15.49],[8.88,-16.5],[9.91,-16.70],[8.07,-11.87],[11.51,-13.96],[5.32,-6.70],[-6.18,-7.6]];
  const shades=["#304536","#3f5834","#526c3e","#647943","#5f744f","#3f6447"];
  for(const [x,z] of sites) {
    const size=.64+rand()*.60;
    const start=lumps.length;
    for(let i=0;i<13;i++) {
      const a=i*2.399,r=Math.sqrt(rand())*size*1.48;
      const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,py=forestHeight(field,px,pz);
      if(waterDist(px,pz,field.pond)<1.08||trailDistance(px,pz)<.80)continue;
      const h=(.20+rand()*.49)*size,s=(.26+rand()*.43)*size;
      lumps.push([px,py+h*.44,pz,s*1.62,h,s*1.20,a,rand()*.31,rand()*.31,shades[i%shades.length]]);
      for(let j=0;j<15;j++) {
        const theta=j*2.399,spread=Math.sqrt(rand())*s*.89,leaf=.06+rand()*.17;
        leaves.push([px+Math.cos(theta)*spread,py+h*(.58+rand()*.54),pz+Math.sin(theta)*spread,
          leaf,leaf,leaf*1.53,theta,rand()*.98-.39,(rand()-.50)*.89,shades[(j+i)%shades.length]]);
      }
    }
    const cluster=lumps.slice(start);
    if(cluster.length){
      const left=Math.min(...cluster.map(([x,,,w])=>x-w*.72));
      const right=Math.max(...cluster.map(([x,,,w])=>x+w*.72));
      const back=Math.min(...cluster.map(([, ,z,,,d])=>z-d*.78));
      const front=Math.max(...cluster.map(([, ,z,,,d])=>z+d*.78));
      const bottom=Math.min(...cluster.map(([,y,,,h])=>y-h*.47));
      const top=Math.max(...cluster.map(([,y,,,h])=>y+h*.83));
      duelCover.push([(left+right)*.5,bottom,(back+front)*.5,(right-left)*.5,(front-back)*.5,top-bottom]);
    }
    for(let i=0;i<3;i++){
      const px=x+(rand()-.5)*1.46,pz=z+(rand()-.5)*1.46;
      if(waterDist(px,pz,field.pond)>1.09)fern(leaves,px,forestHeight(field,px,pz),pz,size*(.73+rand()*.67),rand()*TAU,rand);
    }
  }
  const foliage=forestSurface(new T.MeshStandardMaterial({roughness:.96}),"thickets",`${closeFoliage}
    vec2 q=dewPosition.xz+dewPosition.y*vec2(.67,-.91);
    float leaves=dewNoise(q*9.14)*.61+dewNoise(q*32.32)*.39;
    diffuseColor.rgb*=mix(vec3(.46,.61,.68),vec3(1.43,1.55,1.01),smoothstep(.19,.79,leaves));`);
  instances(root,bunchedLeaves(),foliage,lumps);
}

function oldArch(root,field,{stone,moss},obstacles,leaves) {
  const x=9.43,z=-17.94,y=forestHeight(field,x,z)-.08;
  const arch=joint(root,x,y,z);
  const turn=-.32;
  arch.rotation.y=turn;
  const mortar=forestSurface(new T.MeshStandardMaterial({color:"#a5b2a0",map:stone,bumpMap:stone,bumpScale:.052,roughness:.98}),"arch-stone",`
    vec3 pos=dewPosition;
    float stained=dewNoise(pos.xz*2.3+vec2(pos.y*3.2,-pos.y));
    float fine=dewNoise(pos.xy*22.7+pos.z*8.1);
    float mossPatch=smoothstep(.44,.77,stained+fine*.14)*(1.-smoothstep(2.3,3.7,pos.y)*.29);
    vec3 spores=texture2D(archMoss,dewPosition.xy*vec2(1.9,1.2)+dewPosition.z*.61).rgb;
    float mineral=sin(pos.y*64.+pos.x*27.+sin(pos.x*17.)*1.21);
    diffuseColor.rgb*=.83+fine*.33+mineral*.068;
    diffuseColor.rgb=mix(diffuseColor.rgb,spores*.80,mossPatch*.79);
  `,{archMoss:moss});
  const inner=1.05,outer=1.53,spring=1.60;
  const bevel={steps:1,depth:.55,bevelThickness:.045,bevelSize:.038,bevelSegments:2,curveSegments:5};
  function masonry(outline,x,y,z,keystone=false) {
    const mesh=new T.Mesh(new T.ExtrudeGeometry(new T.Shape(outline.map(([px,py])=>new T.Vector2(px,py))),bevel),mortar);
    mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;
    if(keystone)mesh.scale.set(1.01,1.04,1.23);
    mesh.userData={geometry:true,material:arch.children.length===0};arch.add(mesh);
  }
  let i=0;
  for(const side of [-1,1]) {
    const pier=side*(inner+outer)*.5;
    const foot=side*1.32;
    obstacles.push([x+Math.cos(turn)*foot,y,z-Math.sin(turn)*foot,.34,.52,1.72]);
    for(const [level,width,height] of [[0,.73,.38],[.35,.50,.46],[.79,.53,.43],[1.2,.52,.39]]) {
      const w=width/2,j=(i%3-1)*.025;
      masonry([[-w+.046,0],[w-.012,.008],[w,height-.065],[w-.06,height],[-w+.025,height-.012],[-w,.068]],
        pier+j,level,-.29+(i++%2)*.027);
    }
  }
  for(let block=0;block<9;block++) {
    const a=(block+.05)*PI/9,b=(block+.95)*PI/9;
    const edge=outer+(block===4?.11:.025*Math.sin(block*3));
    const outline=[[a,inner],[(a+b)*.5,inner-.019],[b,inner],[b,edge-.04],[(a+b)*.5,edge],[a,edge-.021]]
      .map(([angle,radius])=>[Math.cos(angle)*radius,Math.sin(angle)*radius]);
    masonry(outline,0,spring,-.29-(block===4?.052:0),block===4);
  }
  const random=seeded(28215);
  for(const [dx,dz,scale] of [[-1.60,.45,.57],[1.61,.29,.46],[1.07,.94,.53]]) {
    const fx=x+dx,fz=z+dz;
    fern(leaves,fx,forestHeight(field,fx,fz),fz,scale,random()*TAU,random);
  }
}

export function buildDewForest(root,field) {
  const rand=seeded(145330),obstacles=[],duelCover=[],leaves=[];
  const textures=forestTextures();
  const floor=dewGround(root,{
    center:DEW_ENCOUNTER_Z,soil:textures.soil,moss:textures.moss,
    height:(x,z)=>forestHeight(field,x,z),path:trailDistance,bank:(x,z)=>waterDist(x,z,field.pond)
  });
  const crowns=["#3a583e","#4a6646","#658350","#849653","#a5a356","#738452","#34594d"];
  const canopy=trees(root,field,textures,rand,obstacles,crowns);
  const carpet=patches(root,field,textures,leaves,duelCover);
  thickets(root,field,leaves,duelCover);
  oldArch(root,field,textures,obstacles,leaves);
  const foliage=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.81});
  foliage.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 leaflet;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nleaflet=uv;");
    shader.fragmentShader="varying vec2 leaflet;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      ${closeFoliage}
      float feather=abs(leaflet.x-.5);
      float line=1.-smoothstep(.018,.067,feather);
      float veins=pow(.5+.5*sin((leaflet.y-feather*.53)*79.),14.)*.25;
      diffuseColor.rgb*=mix(vec3(.70,.79,.72),vec3(1.37,1.37,1.10),leaflet.y)+line*.25+veins;
      `);
  };
  instances(root,leafGeometry(),dappledMaterial(foliage),leaves);
  const pond=dewPond(root,field.pond,(x,z)=>forestHeight(field,x,z));
  return {
    waterClocks:[pond.time],obstacles,duelObstacles:[...obstacles,...duelCover],landmarks:[],pond,floor,canopy,
    get hasWoodlandAtlas(){return textures.ready;},get mossBlades(){return carpet.count;},
    update(quality,scale,frame){canopy.update(quality,scale);carpet.update(quality,scale);pond.update(quality,scale,frame);},
    dispose() {pond.dispose();}
  };
}
