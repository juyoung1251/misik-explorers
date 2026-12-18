import * as T from "three";
import { TAU, seeded } from "./visual.mjs";

const corners=[[-.42,-.5],[.42,-.5],[.5,-.42],[.5,.42],[.42,.5],[-.42,.5],[-.5,.42],[-.5,-.42]];
let slate;

function cutStone(){
  const positions=[],uvs=[];
  const point=(i,r,y)=>[corners[i][0]*r,y,corners[i][1]*r];
  function triangle(a,b,c){
    for(const p of [a,b,c]){
      positions.push(...p);
      uvs.push(p[0]+.5,p[2]+.5);
    }
  }
  for(let i=0;i<corners.length;i++){
    const j=(i+1)%corners.length;
    const top=point(i,.928,.5),next=point(j,.928,.5);
    const edge=point(i,1,.19),other=point(j,1,.19);
    const foot=point(i,.978,-.5),end=point(j,.978,-.5);
    triangle([0,.5,0],next,top);
    triangle(top,next,edge);triangle(next,other,edge);
    triangle(edge,other,foot);triangle(other,end,foot);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  mesh.setAttribute("uv",new T.Float32BufferAttribute(uvs,2));
  mesh.computeVertexNormals();
  return mesh;
}

function slateMaterial(){
  const canvas=document.createElement("canvas");
  const tile=128,slots=4;
  canvas.width=canvas.height=tile*slots;
  const context=canvas.getContext("2d");
  const image=context.createImageData(tile,tile);
  const rand=seeded(985603);
  for(let slot=0;slot<slots*slots;slot++){
    const phase=TAU*rand(),twist=.25+rand()*.67;
    const direction=TAU*slot/12;
    const u=Math.cos(direction),v=Math.sin(direction);
    for(let y=0,i=0;y<tile;y++)for(let x=0;x<tile;x++,i+=4){
      const across=x*u+y*v,along=y*u-x*v;
      const band=across*.063+Math.sin(along*.073+phase)*twist+Math.sin(along*.163+phase)*.21;
      const layers=Math.sin(band)+.38*Math.sin(band*3.23+phase)+.18*Math.cos(along*.18-across*.21);
      const seam=Math.max(0,Math.sin(band*1.1+.15))**26;
      const mineral=Math.sin(x*.088+y*.059+phase)*Math.cos(y*.108-x*.064)*.5;
      const value=211+layers*8+seam*16+mineral*19+(rand()-.50)*12;
      image.data[i]=value*.987;
      image.data[i+1]=value;
      image.data[i+2]=value*1.012;
      image.data[i+3]=255;
    }
    context.putImageData(image,(slot%slots)*tile,Math.floor(slot/slots)*tile);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.024,roughness:.56,metalness:.06});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
      #ifdef USE_INSTANCING
      vec2 tileKey=instanceMatrix[3].xz;
      float slot=floor(fract(sin(dot(tileKey,vec2(127.1,64.2)))*43758.5453)*16.);
      vec2 tileIndex=vec2(mod(slot,4.),floor(slot/4.));
      vMapUv=(tileIndex+vMapUv*.928+.036)*.25;
      vBumpMapUv=(tileIndex+vBumpMapUv*.928+.036)*.25;
      #endif`);
  };
  return material;
}

export function courtTiles(root,colors){
  slate??={geometry:cutStone(),material:slateMaterial()};
  const rows=18,cols=21;
  const paving=new T.InstancedMesh(slate.geometry,slate.material,rows*cols);
  const stamp=new T.Object3D(),rand=seeded(34231);
  for(let row=0,n=0;row<rows;row++)for(let col=0;col<cols;col++,n++){
    const border=row===0||row===rows-1||col===0||col===cols-1;
    const z=(row-7.5)*.869,x=(col-10)*.842;
    stamp.position.set(x,-.050+rand()*.010,z);
    stamp.scale.set(.839,.126,.866);
    stamp.rotation.y=rand()<.50?0:Math.PI;
    stamp.updateMatrix();
    paving.setMatrixAt(n,stamp.matrix);
    const shade=border?((row+col)%4===0?"#acac94":"#839597"):colors[Math.floor(rand()*colors.length)];
    paving.setColorAt(n,new T.Color(shade));
  }
  paving.receiveShadow=true;
  root.add(paving);
}

export function courtPines(root,add,height){
  const positions=[],colors=[],indices=[];
  const around=14,rand=seeded(712395);
  const needles=["#426b6e","#305853","#42726a","#5e8175"].map(c=>new T.Color(c));
  const rings=[[.02,.085],[.12,.56],[.27,.51],[.46,.35],[.68,.225],[.94,.099],[1.04,.005]];
  for(let layer=0;layer<5;layer++){
    const start=positions.length/3;
    const spread=1-layer*.142,base=.22+layer*.145;
    for(let row=0;row<rings.length;row++){
      const [lift,radius]=rings[row];
      for(let i=0;i<=around;i++){
        const angle=i*TAU/around+layer*.514;
        const fan=.82+Math.sin(angle*5+layer)*.14+Math.sin(angle*9-layer*.82)*.08;
        const width=radius*spread*fan;
        const droop=(.5+Math.cos(angle*5+layer)*.5)*(row===1?.075:.026)*spread;
        positions.push(Math.cos(angle)*width+layer*.018,base+lift*(.35-layer*.028)-droop,Math.sin(angle)*width);
        const colour=needles[Math.min(3,Math.floor(row*.66))].clone();
        colour.multiplyScalar(.87+fan*.22+Math.cos(angle*3)*.04);
        colors.push(colour.r,colour.g,colour.b);
        if(i===around||row===rings.length-1)continue;
        const k=start+row*(around+1)+i;
        indices.push(k,k+around+1,k+1,k+1,k+around+1,k+around+2);
      }
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  mesh.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});
  const canopy=new T.InstancedMesh(mesh,material,44);
  const stamp=new T.Object3D();
  const tints=["#a6b6c7","#92b4ad","#a2bdbc","#7b9b9d"].map(c=>new T.Color(c));
  for(let i=0;i<canopy.count;i++){
    const side=i<22?-1:1,j=i%22;
    const x=side*(j<4?10.10+rand()*2.30:13.2+rand()*24),z=5.1-rand()*35;
    const y=height(x,z),size=2.1+rand()*4.25;
    stamp.position.set(x,y,z);
    stamp.rotation.set(.028,rand()*TAU,(rand()-.5)*.095);
    stamp.scale.set(size*(.84+rand()*.31),size,size*(.84+rand()*.24));
    stamp.updateMatrix();
    canopy.setMatrixAt(i,stamp.matrix);
    canopy.setColorAt(i,tints[i%tints.length]);
    add("trunk",x,y+size*.35,z,size*.083,size*.71,size*.077,"#51474f",{finish:"wood",shadow:false});
  }
  canopy.receiveShadow=true;
  canopy.userData.geometry=canopy.userData.material=true;
  root.add(canopy);
}
