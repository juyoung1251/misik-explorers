import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { PI, TAU, batches, joint, mat, put, seeded, smooth } from "./visual.mjs";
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

function paintTexture(kind) {
  const surface=document.createElement("canvas");
  surface.width=surface.height=256;
  const ctx=surface.getContext("2d");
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
      canvas.width=canvas.height=512;
      const ctx=canvas.getContext("2d"),x=i%2*width,y=Math.floor(i/2)*height;
      ctx.drawImage(raw,x+2,y+2,width-4,height-4,0,0,512,512);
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
  return material;
}

function makeGround(root,field,{soil,moss}) {
  const ground=new T.PlaneGeometry(88,88,148,140);
  ground.rotateX(-PI/2);ground.translate(0,0,-12);
  const pos=ground.attributes.position,uv=ground.attributes.uv;
  const shade=new T.Color("#4c653c"),leaf=new T.Color("#80955b"),dirt=new T.Color("#bea781"),
    rock=new T.Color("#687160"),colors=[];
  const color=new T.Color();
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),d=trailDistance(x,z),water=waterDist(x,z,field.pond);
    const clearing=(1-smooth(3.2,6.6,Math.hypot(x,(z+12.8)*.88)));
    const mottled=.50+.22*Math.sin(x*.77+z*.39)+.16*Math.sin(z*1.72-x*1.32)+.09*Math.cos(z*3.21+x*1.73);
    const tracks=(1-smooth(.47,1.69,d))*.91;
    color.copy(shade).lerp(leaf,mottled).lerp(dirt,Math.max(tracks,clearing*(.40+mottled*.26)));
    color.lerp(rock,(1-smooth(.91,1.22,water))*.64);
    pos.setY(i,forestHeight(field,x,z)-.027);
    uv.setXY(i,x/3.70,z/3.70);
    colors.push(color.r,color.g,color.b);
  }
  ground.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const paint=forestSurface(new T.MeshStandardMaterial({map:soil,bumpMap:soil,bumpScale:.054,vertexColors:true,roughness:.97}),"floor",`
    vec2 p=dewPosition.xz;
    float loam=.43*dewNoise(p*1.44)+.28*dewNoise(p*5.7)+.21*dewNoise(p*17.4)+.10*dewNoise(p*48.5);
    float sand=dewNoise(vec2(p.x*47.3+p.y*12.,p.y*39.2));
    float lichen=smoothstep(.54,.69,loam)*smoothstep(.32,.63,dewNoise(p*.94));
    float canopy=dewNoise(p*2.01+vec2(p.y*.65,0.))*.69+dewNoise(p*4.31)*.31;
    float dapple=smoothstep(.39,.71,canopy)*smoothstep(-38.,-9.,p.y);
    vec3 mossColor=texture2D(groundMoss,p*.43).rgb;
    float forestFloor=smoothstep(.51,.79,loam)*.57+lichen*.43;
    diffuseColor.rgb *= mix(vec3(.95,.99,1.02),vec3(1.82,1.66,1.35),dapple)*mix(.88,1.12,sand);
    diffuseColor.rgb = mix(diffuseColor.rgb,mossColor*vec3(.92,1.12,.69)*(1.16+dapple*.47),forestFloor);`,{groundMoss:moss});
  const mesh=new T.Mesh(ground,paint);
  mesh.receiveShadow=true;mesh.userData={geometry:true,material:true};
  root.add(mesh);
}

function treeTube(state,controls,radii,phase,steps=9,sides=9) {
  const curve=new T.CatmullRomCurve3(controls.map(p=>new T.Vector3(...p)));
  const frames=curve.computeFrenetFrames(steps,false);
  const length=curve.getLength();
  const {positions,uv,indices}=state,first=positions.length/3;
  for(let i=0;i<=steps;i++) {
    const t=i/steps, p=curve.getPointAt(t), n=frames.normals[i], b=frames.binormals[i];
    const r=Math.max(.016,radii[1]+(radii[0]-radii[1])*Math.pow(1-t,1.32));
    for(let k=0;k<=sides;k++) {
      const a=k/sides*TAU, lobes=1+.11*Math.sin(a*3+phase+t*3)+.085*Math.cos(a*5-phase);
      const rx=Math.cos(a)*r*lobes,ry=Math.sin(a)*r*lobes;
      positions.push(p.x+n.x*rx+b.x*ry,p.y+n.y*rx+b.y*ry,p.z+n.z*rx+b.z*ry);
      uv.push(k/sides*2+phase*.08,t*length*.40);
      if(i===steps||k===sides)continue;
      const j=first+i*(sides+1)+k;
      indices.push(j,j+1,j+sides+1,j+1,j+sides+2,j+sides+1);
    }
  }
}

function bunchedLeaves() {
  const shape=new T.IcosahedronGeometry(1,2);
  const pos=shape.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const n=1+.13*Math.sin(x*13+y*19+z*11)+.10*Math.cos(x*17-z*13);
    pos.setXYZ(i,x*n,y*n,z*n);
  }
  shape.computeVertexNormals();
  return shape;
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

function trees(root,field,{bark,moss},rand,obstacles,detail,forest) {
  const branches={positions:[],uv:[],indices:[]}, crowns=[];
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
  function groveTree(x,z,s,sign,custom,far) {
    const y=forestHeight(field,x,z)-.06;
    const point=(dx,dy,dz)=>[x+dx*s*sign,y+dy*s,z+dz*s];
    const major=custom?.43:.27;
    const wander=(rand()-.5)*.76;
    const trailTop=custom?1.57:wander;
    const spine=[point(0,0,0),point(-.22,.82,.21),point(.13,2.03,.06),
      point(trailTop*.50,3.40,-.18),point(trailTop,4.27,-.52),point(trailTop*1.27,5.74,-.82)];
    treeTube(branches,spine,
      [major*s,.041*s],x+z,custom?24:12,custom?22:10);
    if(!far) {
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
        const tint=forest[(i+cluster+(far?2:0))%forest.length];
        const rotation=rand()*TAU;
        crowns.push([cx,cy,cz,width*1.73,width*.63,width*1.45,rotation,rand()*.28,rand()*.31,tint]);
        if(far)continue;
        for(let j=0;j<(custom?61:22);j++) {
          const a=rotation+j*2.399,radius=.30+Math.sqrt(rand())*1.65;
          const r=width*(.09+rand()*.18);
          detail.push([cx+Math.sin(a)*width*radius,cy+(rand()-.64)*width*.85,cz+Math.cos(a)*width*radius,r,r,r*1.66,
            a+rand()*1.90,(rand()-.58)*1.74,(rand()-.5)*2.15,forest[(i+j+cluster)%forest.length]]);
        }
      }
    }
  }

  for(const [x,z,s,sign] of field.forestTrees) groveTree(x,z,s,sign,s>1.68,false);
  for(let i=0;i<51;i++) {
    const z=-20-rand()*28,x=(rand()-.50)*55;
    if(Math.abs(x)<5.0&&z>-26)continue;
    groveTree(x,z,.59+rand()*1.12,i%2?1:-1,false,true);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(branches.positions,3));
  mesh.setAttribute("uv",new T.Float32BufferAttribute(branches.uv,2));mesh.setIndex(branches.indices);
  mesh.computeVertexNormals();
  const stems=new T.Mesh(mesh,barkMaterial);
  stems.castShadow=true;stems.receiveShadow=true;stems.userData={geometry:true,material:true};
  root.add(stems);
  const canopy=forestSurface(new T.MeshStandardMaterial({roughness:.95}),"crown",`
    vec3 p=dewPosition; vec2 q=p.xz+p.y*vec2(.70,-.44);
    float canopy=dewNoise(q*5.08)*.58+dewNoise(q*16.11)*.42;
    diffuseColor.rgb*=mix(vec3(.60,.75,.84),vec3(1.42,1.44,1.02),canopy);
  `);
  instances(root,bunchedLeaves(),canopy,crowns,{shadow:true});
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
  const blades=new T.Mesh(mesh,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.94}));
  blades.receiveShadow=true;blades.userData={geometry:true,material:true};root.add(blades);
}

function patches(root,field,{stone,moss},rand,leaves) {
  const {add,flush}=batches(root);
  const grass=[];
  for(let i=0;i<2840;i++) {
    const x=(rand()-.5)*47,z=15-rand()*43,d=trailDistance(x,z);
    const pool=waterDist(x,z,field.pond);
    const circle=Math.hypot(x*.68,(z+13)*.78);
    if(pool<.97||d<.63||(circle<2.15&&rand()<.75))continue;
    const y=forestHeight(field,x,z),s=.033+rand()*.115;
    grass.push([x,y-.006,z,s*1.21,s*.52,s*2.16,rand()*TAU,-.66+rand()*.53,(rand()-.5)*.55,
      ["#687143","#8f8051","#947b51","#ad9763","#594c35"][i%5]]);
  }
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
    const x=cx+Math.cos(a)*rx*(.99+rand()*.09),z=cz+Math.sin(a)*rz*(.97+rand()*.11);
    const s=.29+rand()*.37;
    stoneRows.push([x,forestHeight(field,x,z)+s*.1,z,s*1.50,s*.77,s*1.32,rand()*TAU,.09,.17,i%4?"#727d6d":"#908f7b"]);
  }
  for(const [x,z,w,h,d] of [[-5.76,-9.70,1.38,1.26,1.64],[-4.64,-10.45,.8,.62,.63],[-6.83,-15.30,1.6,1.20,1.70],
    [-3.65,-18.9,1.71,2.09,1.55],[-4.82,-18.58,1.35,1.39,1.47],[-6.11,-19.61,1.78,1.48,1.68],
    [4.36,-8.7,.90,.6,.685],[7.15,-14.56,1.5,1.30,1.29],[6.36,-14.85,1.06,.67,.96],
    [-9.64,-8.71,1.34,.78,1.33],[4.20,-19.70,1.16,1.07,1.22],[7.62,-19.93,1.87,1.17,1.99],
    [7.98,-22.21,1.72,1.63,1.98],[9.18,-19.61,1.33,1.53,1.71],[2.99,-22.23,1.26,.98,1.57]]) {
    const y=forestHeight(field,x,z)+h*.27;
    stoneRows.push([x,y,z,w,h,d,rand()*TAU,.19,.18,"#879389"]);
  }
  const rock=new T.IcosahedronGeometry(.70,3);
  const rockPos=rock.attributes.position,rockColors=[];
  const low=new T.Color("#7f8b8f"),lichen=new T.Color("#b2ba7f"),tan=new T.Color("#d4c9b3"),tone=new T.Color();
  for(let i=0;i<rockPos.count;i++) {
    const x=rockPos.getX(i),y=rockPos.getY(i),z=rockPos.getZ(i);
    const rough=1+.16*Math.sin(x*7+z*11)*Math.cos(y*13-z*4)+.055*Math.sin(x*21-y*27+z*17);
    rockPos.setXYZ(i,x*rough,Math.max(-.34,y*rough),z*rough);
    rock.attributes.uv.setXY(i,(x+z*.57)*1.91,(y+z*.42)*1.61);
    tone.copy(low).lerp(tan,.28+.19*Math.sin(z*9.1+x*7.1));
    tone.lerp(lichen,smooth(.15,.62,y+.22*Math.sin(x*7.0+z*6.0)));
    rockColors.push(tone.r,tone.g,tone.b);
  }
  rock.setAttribute("color",new T.Float32BufferAttribute(rockColors,3));rock.computeVertexNormals();
  const normals=rock.attributes.normal, normal=new T.Vector3(),radial=new T.Vector3();
  for(let i=0;i<normals.count;i++) {
    radial.fromBufferAttribute(rockPos,i).normalize();
    normal.fromBufferAttribute(normals,i).lerp(radial,.66).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  const gravel=seeded(581233);
  for(let i=0;i<155;i++) {
    const x=(gravel()-.51)*17,z=-17+gravel()*13,bank=waterDist(x,z,field.pond);
    if(bank<.94)continue;
    const s=.022+Math.pow(gravel(),3)*.18;
    stoneRows.push([x,forestHeight(field,x,z)+s*.17,z,s*1.57,s*.62,s*1.18,gravel()*TAU,.13,.19,i%3?"#899184":"#ab9882"]);
  }
  const weathered=forestSurface(new T.MeshStandardMaterial({vertexColors:true,bumpMap:stone,bumpScale:.058,roughness:.93}),"stone",`
    vec3 p=dewPosition;
    vec2 q=p.xz+p.y*vec2(.64,-.28);
    float grains=dewNoise(q*12.54)*.70+dewNoise(q*47.80)*.30;
    float lich=dewNoise(q*6.31+p.y*.70)*.70+grains*.30;
    vec3 facing=normalize(cross(dFdx(p),dFdy(p)));
    vec3 axes=pow(abs(facing),vec3(5.));axes/=dot(axes,vec3(1.));
    vec3 cragColor=texture2D(crag,p.zy*.92).rgb*axes.x+texture2D(crag,p.xz*.92).rgb*axes.y+texture2D(crag,p.xy*.92).rgb*axes.z;
    vec3 colonies=texture2D(cragMoss,q*1.37).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,cragColor*mix(1.01,1.39,grains),.86);
    diffuseColor.rgb=mix(diffuseColor.rgb,colonies*1.27,smoothstep(.45,.87,axes.y)*smoothstep(.28,.70,lich)*.86);`,{crag:stone,cragMoss:moss});
  instances(root,rock,weathered,stoneRows,{shadow:true});
  for(const [x,z] of [[-5.41,-10.8],[-6.10,-12.2],[-5.89,-15.4],[-8.11,-6.5],[-9.31,-5.65],[-10.81,-7.1],[-3.85,-17.8],[5.83,-14.76]]) {
    for(let i=0;i<7;i++){
      const px=x+rand()*1.13-.56,pz=z+rand()*1.02-.51,y=forestHeight(field,px,pz);
      const size=.14+rand()*.45,cap=i%4===0?"#b9744c":i%4===1?"#a36f88":"#786290";
      add("trunk",px,y+size*.27,pz,size*.24,size*.56,size*.23,"#c9b38b",{finish:"wood",shadow:false});
      add("orb",px,y+size*.554,pz,size*.89,size*.195,size*.79,"#dbc0a0",{shadow:false});
      add("sphere",px,y+size*.65,pz,size*.92,size*.34,size*.82,cap,{turn:rand()*TAU,tilt:(rand()-.5)*.36,shadow:false});
    }
  }
  const archX=5.50,archZ=-18.15,archY=forestHeight(field,archX,archZ);
  for(const dx of [-.99,.99]) {
    for(let step=0;step<4;step++) {
      add("box",archX+dx+(.045*Math.sin(step*2.5)),archY+.16+step*.30,archZ,.37,.295,.44,
        step%2?"#8c968a":"#6d817e",{finish:"stone",turn:step*.051,shadow:true});
    }
  }
  for(let i=0;i<9;i++) {
    const angle=i*PI/8;
    add("box",archX+Math.cos(angle)*.98,archY+1.16+Math.sin(angle)*.98,archZ,
      .315,.37,.468,i%2?"#86928a":"#a19e8c",{finish:"stone",tilt:angle-PI/2,shadow:true});
  }
  flush();
  instances(root,leafGeometry(),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.98}),grass);
  undergrowth(root,field);
}

function thickets(root,field,leaves) {
  const rand=seeded(21409),lumps=[];
  const sites=[[-8.4,-11.3],[-6.92,-13.1],[-5.84,-16.68],[-4.52,-17.38],[-3.29,-18.71],[-8.5,-19.5],
    [-7.62,-23.8],[-2.38,-23.10],[-.6,-21.38],[1.73,-20.9],[4.50,-20.4],[5.51,-19.70],
    [6.47,-17.28],[6.09,-15.49],[8.88,-16.5],[9.91,-16.70],[8.07,-11.87],[11.51,-13.96],[5.32,-6.70],[-6.18,-7.6]];
  const shades=["#304536","#3f5834","#526c3e","#647943","#5f744f","#3f6447"];
  for(const [x,z] of sites) {
    const size=.64+rand()*.60;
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
    for(let i=0;i<3;i++){
      const px=x+(rand()-.5)*1.46,pz=z+(rand()-.5)*1.46;
      if(waterDist(px,pz,field.pond)>1.09)fern(leaves,px,forestHeight(field,px,pz),pz,size*(.73+rand()*.67),rand()*TAU,rand);
    }
  }
  const foliage=forestSurface(new T.MeshStandardMaterial({roughness:.96}),"thickets",`
    vec2 q=dewPosition.xz+dewPosition.y*vec2(.67,-.91);
    float leaves=dewNoise(q*9.14)*.61+dewNoise(q*32.32)*.39;
    diffuseColor.rgb*=mix(vec3(.46,.61,.68),vec3(1.43,1.55,1.01),smoothstep(.19,.79,leaves));`);
  instances(root,bunchedLeaves(),foliage,lumps);
}

function pondWater(root,field,rand) {
  const {x,z,rx,rz}=field.pond;
  const points=[0,0,0],uv=[.5,.5],faces=[];
  for(let i=0;i<=72;i++) {
    const a=i/72*TAU,s=1+.035*Math.sin(a*5)+.018*Math.cos(a*7);
    const px=Math.cos(a)*s,pz=Math.sin(a)*s;
    points.push(px*rx,-pz*rz,0);uv.push(px*.5+.5,pz*.5+.5);
    if(i<72)faces.push(0,i+2,i+1);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute("position",new T.Float32BufferAttribute(points,3));geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(faces);
  const waterShader={
    uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},time:{value:0},reflecting:{value:0}},
    vertexShader:"varying vec3 w; varying vec2 t; varying vec4 reflected; uniform mat4 textureMatrix; void main(){t=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;reflected=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader:`
      uniform float time,reflecting;uniform sampler2D tDiffuse;varying vec3 w;varying vec2 t;varying vec4 reflected;
      void main(){
        vec2 p=w.xz;vec3 v=normalize(cameraPosition-w);
        float a=sin(p.x*3.+p.y*4.3-time*1.55), b=sin(p.x*3.44-p.y*6.17+time*.9);
        vec3 n=normalize(vec3(.075*a+.05*b,1.,.09*b-.05*a));
        vec3 r=reflect(-v,n);
        float f=pow(1.-max(.0,dot(n,v)),3.);
        float sky=smoothstep(.13,.84,r.y)*(.65+.35*sin(r.x*6.8+r.z*4.));
        float glint=pow(max(0.,dot(r,normalize(vec3(-.51,.59,-.63)))),42.);
        float spark=smoothstep(.80,.97,a*b)*smoothstep(.20,.95,cos(p.x*5.8-p.y*4.+time*.61));
        float edge=smoothstep(.389,.5,distance(t,vec2(.5)));
        float branches=smoothstep(-.1,.19,sin(r.x*20.7+r.z*7.3+sin(r.z*13.)*.93));
        vec3 c=mix(vec3(.022,.105,.11),vec3(.17,.35,.45),f*.57+sky*.40);
        c*=.72+branches*.27;
        if(reflecting>.5){
          vec2 suv=reflected.xy/reflected.w+n.xz*vec2(.033,.040)+vec2(a,b)*.006;
          vec3 mirror=texture2D(tDiffuse,clamp(suv,vec2(.002),vec2(.998))).rgb;
          c=mix(c,mirror*vec3(.62,.88,.96),.36+f*.49);
        }
        c+=vec3(.21,.38,.46)*spark*.48+vec3(.85,.70,.48)*glint*.93+vec3(.074,.124,.10)*edge;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  };
  const mesh=new Reflector(geom,{textureWidth:512,textureHeight:336,multisample:0,clipBias:.004,shader:waterShader});
  mesh.position.set(x,-.115,z);
  mesh.rotation.x=-PI/2;
  mesh.material.polygonOffset=true;
  mesh.material.polygonOffsetFactor=-2;
  mesh.userData.geometry=true;
  root.add(mesh);
  const renderReflection=mesh.onBeforeRender.bind(mesh);
  let mode="auto", resolution=1,draws=0;
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    const enabled=mode!=="light"&&resolution>.78&&renderer.extensions.has("EXT_color_buffer_float");
    mesh.material.uniforms.reflecting.value=Number(enabled);
    if(enabled&&(draws++%(mode==="high"?2:4)===0))renderReflection(renderer,scene,camera);
  };
  const {add,flush}=batches(root);
  for(const [dx,dz,s] of [[-.73,1.02,.64],[-1.10,.78,.34],[.73,-.54,.58],[1.17,.04,.38],[1.7,-.31,.48]]) {
    const a=rand()*TAU;
    add("disk",x+dx,-.090,z+dz,s,.022,s*.87,"#758f56",{turn:a,finish:"skin",shadow:false});
    add("box",x+dx,-.075,z+dz,s*.11,.012,s*.83,"#9aa363",{turn:a,shadow:false});
    for(let i=0;i<2;i++) add("orb",x+dx+(i-.50)*s*.19,-.064,z+dz+.055,s*.12,s*.098,s*.12,"#bde4ec",{finish:"eye",shadow:false});
  }
  flush();
  return {
    time:mesh.material.uniforms.time,
    update(quality,scale) { mode=quality;resolution=scale; },
    dispose() { mesh.dispose(); }
  };
}

function sunLanes(parent) {
  const lanes=joint(parent,0,0,0);
  for(const [x,y,z,wide,high,tilt,alpha] of [[-1.22,4.39,-16.61,2.24,8.12,-.43,.23],[.92,4.71,-18.35,1.13,8.6,-.44,.14],
    [5.71,4.32,-18.2,1.98,8.6,-.49,.19],[-7.23,4.72,-18.13,2.15,9.3,-.43,.17]]) {
    const paint=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{strength:{value:alpha}},
      vertexShader:"varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:`varying vec2 t;uniform float strength;
        void main(){float x=abs(t.x-.50+sin(t.y*5.)*.03);float width=mix(.52,.21,t.y);
        float b=1.-smoothstep(width*.08,width,x);float y=smoothstep(.01,.34,t.y)*(1.-smoothstep(.77,1.,t.y));
        float splinter=.72+.18*cos(t.x*36.)+.10*sin(t.x*107.+t.y*1.4);
        gl_FragColor=vec4(.96,.80,.53,b*y*splinter*strength);}`
    });
    const mesh=new T.Mesh(new T.PlaneGeometry(wide,high),paint);
    mesh.position.set(x,y,z);
    mesh.rotation.set(.19,.12,tilt);
    mesh.userData={geometry:true,material:true};
    lanes.add(mesh);
  }
  return lanes;
}

function oldArch(root,field,{stone,moss},obstacles,leaves) {
  const x=7.72,z=-20.98,y=forestHeight(field,x,z)-.08;
  const arch=joint(root,x,y,z);
  const turn=-.25;
  arch.rotation.y=turn;
  const mortar=forestSurface(new T.MeshStandardMaterial({color:"#a5b2a0",map:stone,bumpMap:stone,bumpScale:.052,roughness:.98}),"arch-stone",`
    float stained=dewNoise(dewPosition.xz*2.3+vec2(dewPosition.y*3.2,-dewPosition.y));
    float mossPatch=smoothstep(.51,.79,stained)*(1.-smoothstep(2.3,3.7,dewPosition.y)*.29);
    vec3 spores=texture2D(archMoss,dewPosition.xy*vec2(1.9,1.2)+dewPosition.z*.61).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,spores*.65,mossPatch*.68);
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
  const rand=seeded(145330),obstacles=[],leaves=[];
  const textures=forestTextures();
  makeGround(root,field,textures);
  const crowns=["#3a583e","#4a6646","#658350","#849653","#a5a356","#738452","#34594d"];
  trees(root,field,textures,rand,obstacles,leaves,crowns);
  patches(root,field,textures,rand,leaves);
  thickets(root,field,leaves);
  oldArch(root,field,textures,obstacles,leaves);
  const foliage=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.81});
  foliage.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 leaflet;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nleaflet=uv;");
    shader.fragmentShader="varying vec2 leaflet;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      float feather=abs(leaflet.x-.5);
      float line=1.-smoothstep(.018,.067,feather);
      float veins=pow(.5+.5*sin((leaflet.y-feather*.53)*79.),14.)*.25;
      diffuseColor.rgb*=mix(vec3(.70,.79,.72),vec3(1.37,1.37,1.10),leaflet.y)+line*.25+veins;
      `);
  };
  instances(root,leafGeometry(),foliage,leaves);
  const ripples=pondWater(root,field,rand);
  const shafts=sunLanes(root);
  return {
    waterClocks:[ripples.time],obstacles,landmarks:[],
    get hasWoodlandAtlas(){return textures.ready;},
    update(quality,scale) { shafts.visible=quality!=="light";ripples.update(quality,scale); },
    dispose() { ripples.dispose(); }
  };
}
