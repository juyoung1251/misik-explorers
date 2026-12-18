import * as T from "three";
import { PI, cellAt, seeded, windClock } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const swatches=[
  ["#324933","#60753d","#9caa60","#a4a875"],
  ["#334a3c","#587a50","#8a9760","#9cb384"],
  ["#424e32","#718348","#b0a969","#cdc28a"],
  ["#344b3e","#55755a","#83946d","#a5b093"]
];
let leavesTexture;

function blade(ctx,x,y,length,wide,bend,turn,palette,rand,variant){
  ctx.save();ctx.translate(x,y);ctx.rotate(turn);
  const middle=length*.41,end=length*-.97;
  const color=ctx.createLinearGradient(-wide*.72,0,wide*.83,end*.74);
  color.addColorStop(0,palette[0]);color.addColorStop(.39,palette[1]);color.addColorStop(1,palette[2]);
  ctx.fillStyle=color;
  ctx.beginPath();ctx.moveTo(0,0);
  const notches=variant===1?3:5;
  for(const side of [-1,1]){
    for(let i=1;i<=notches*2;i++){
      const t=side<0?i/(notches*2):1-i/(notches*2);
      const width=wide*Math.sin(t*PI)**(.79+(variant===2?.28:0))*(i%2===0?.91:1.0);
      ctx.lineTo(side*width+bend*t*t,end*t);
    }
  }
  ctx.closePath();ctx.fill();
  ctx.strokeStyle=palette[3];ctx.globalAlpha=.44;ctx.lineWidth=Math.max(.55,length*.022);
  ctx.beginPath();ctx.moveTo(0,-length*.04);ctx.quadraticCurveTo(bend*.37,-middle,bend*.93,end*.93);ctx.stroke();
  ctx.globalAlpha=.19+rand()*.15;
  ctx.lineWidth=Math.max(.50,length*.014);
  for(const side of [-1,1])for(let j=1;j<5;j++){
    const t=j*.15,w=Math.sin(t*PI)**.87*wide;
    ctx.beginPath();ctx.moveTo(bend*t*t,end*t);
    ctx.quadraticCurveTo(side*w*.43+bend*t*t,end*t-length*.049,side*w*.85+bend*t*t,end*t-length*.103);
    ctx.stroke();
  }
  ctx.restore();
}

function sprig(ctx,x,y,height,width,turn,rand,palette,variant){
  ctx.save();ctx.translate(x,y);ctx.rotate(turn);
  const curl=(rand()-.5)*width*.51;
  ctx.strokeStyle=palette[0];ctx.lineWidth=1.85;
  ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(curl*.38,-height*.48,curl,-height);ctx.stroke();
  for(let j=0;j<7;j++){
    const t=.085+j*.127;
    for(const side of [-1,1]){
      const reach=(.59+Math.sin(t*PI)*.41)*(1-t*.46);
      const length=width*reach*(.65+rand()*.38);
      const rise=side*(.61+rand()*.65-t*.17);
      blade(ctx,curl*t*t,-height*t,length,length*(.176+rand()*.071),(rand()-.40)*length*.32,rise,palette,rand,variant);
    }
  }
  blade(ctx,curl,-height*.89,width*.47,width*.125,-width*.061,.17,palette,rand,variant);
  ctx.restore();
}

function canopyAtlas(){
  if(leavesTexture)return leavesTexture;
  const canvas=document.createElement("canvas");
  const tile=256;
  canvas.width=canvas.height=tile*2;
  const painter=canvas.getContext("2d");
  for(let kind=0;kind<4;kind++){
    const rand=seeded(643583+kind*589);
    const pigment=swatches[kind];
    painter.save();painter.translate(kind%2*tile,Math.floor(kind/2)*tile);
    painter.beginPath();painter.rect(3,3,tile-6,tile-6);painter.clip();
    for(const [x,y,height,width,turn] of [[122,230,145,87,-.71],[114,223,164,74,.65],
      [132,215,176,75,.13],[137,226,123,65,1.03],[99,218,115,67,-1.03],
      [157,208,116,67,.56],[92,192,96,53,-.58]]){
      sprig(painter,x+(rand()-.5)*17,y+(rand()-.5)*12,height*(.96+rand()*.12),width*(.85+rand()*.22),turn,
        rand,pigment,kind);
    }
    painter.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  leavesTexture=map;
  return map;
}

function swaySprays(shader){
  shader.uniforms.canopyMotion=windClock;
  shader.vertexShader=`attribute float variant;uniform float canopyMotion;
    `+shader.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
      vec2 swatch=vec2(mod(variant,2.),1.-floor(variant*.5));
      vMapUv=(swatch+.017+vMapUv*.966)*.5;
    `).replace("#include <begin_vertex>",`#include <begin_vertex>
      float wave=sin(canopyMotion*1.72+dot(instanceMatrix[3].xz,vec2(.79,.54)));
      float bend=(position.y+.26)*(position.y+.26);
      transformed.x+=wave*bend*.079;
      transformed.z+=(wave*.040-.092)*bend;
    `);
}

export function addLeafSprays(root,rows,shadow=false,primaryCount=rows.length){
  const material=new T.MeshStandardMaterial({map:canopyAtlas(),alphaTest:.35,side:T.DoubleSide,roughness:.86});
  material.customProgramCacheKey=()=>"dew-open-leaf-crowns";
  material.onBeforeCompile=shader=>{
    swaySprays(shader);
    shader.fragmentShader=shader.fragmentShader.replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.065,.074,.052);
    `);
  };
  const paint=dappledMaterial(material);
  const depth=shadow?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:material.map,alphaTest:material.alphaTest,side:T.DoubleSide}):null;
  if(depth){
    depth.customProgramCacheKey=()=>"dew-open-leaf-depth";
    depth.onBeforeCompile=swaySprays;
  }
  const cells=new Map(),sections=[];
  rows.forEach((row,i)=>{
    const key=cellAt(row.x,row.z,14);
    if(!cells.has(key))cells.set(key,{rows:[],primary:0});
    const cell=cells.get(key);
    cell.rows.push(row);
    if(i<primaryCount)cell.primary++;
  });
  const pose=new T.Object3D(),shade=new T.Color();
  for(const {rows:batch,primary} of cells.values()){
    const geometry=new T.PlaneGeometry(1,1,1,3);
    geometry.translate(0,.24,0);
    const slots=new T.InstancedBufferAttribute(new Float32Array(batch.length),1);
    geometry.setAttribute("variant",slots);
    const spray=new T.InstancedMesh(geometry,paint,batch.length);
    spray.matrixAutoUpdate=false;
    for(const [i,{x,y,z,width,length,turn,pitch,roll,style,tint}] of batch.entries()){
      pose.position.set(x,y,z);
      pose.rotation.set(pitch,turn,roll,"YXZ");
      pose.scale.set(width,length,length);
      pose.updateMatrix();
      spray.setMatrixAt(i,pose.matrix);spray.setColorAt(i,shade.set(tint));
      slots.setX(i,style);
    }
    if(depth)spray.customDepthMaterial=depth;
    if(depth&&!sections.length)spray.addEventListener("dispose",()=>depth.dispose());
    spray.castShadow=shadow;
    spray.receiveShadow=true;
    spray.computeBoundingSphere();
    spray.boundingSphere.radius+=.46;
    spray.userData={geometry:true,material:!sections.length};
    root.add(spray);
    sections.push({spray,primary,total:batch.length});
  }
  return {
    reduce(light){for(const {spray,primary,total} of sections)spray.count=light?primary:total;},
    set castShadow(value){for(const {spray} of sections)spray.castShadow=value;},
    get count(){return sections.reduce((sum,{spray})=>sum+spray.count,0);}
  };
}
