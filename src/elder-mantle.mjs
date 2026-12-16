import * as T from "three";
import { TAU, blend, smooth } from "./visual.mjs";

const hem=.183,collar=1.232;
const rows=44,sectors=96,columns=sectors+1;
let pattern,bindingPattern;
const hemLift=height=>.295*(1-smooth(hem,.68,height));

function clothPoint(profile,angle,height,out){
  profile(angle,height,out);
  const skirt=1-smooth(hem,.72,height);
  const opening=(1-smooth(.025,.31,Math.abs(Math.sin(angle*.5))));
  const scallop=Math.sin(angle*3-.86)*.041+Math.cos(angle*5+.52)*.022;
  const width=1+skirt*(.072+.051*Math.sin(angle*3+.19)-opening*.085);
  out.x*=width;
  out.z*=width;
  out.y+=skirt*(scallop+opening*.170-.036);
  return out;
}

function cloakMotion(angle,height,wind,recoil,hemSwing,gather,out){
  const skirt=1-smooth(hem,1.06,height);
  const side=Math.sin(angle),front=Math.cos(angle);
  const frontSweep=.5+.5*front;
  const panel=.76+.24*Math.sin(angle*4+.62);
  const opening=wind*skirt*panel,weight=recoil*skirt;
  out.x+=side*(opening*.12+weight*.060)+weight*.078;
  out.y+=opening*(.105+.096*frontSweep)+weight*(.063-.118*frontSweep);
  out.z-=front*(opening*.083-weight*.080)+weight*.079;
  const edge=(1-smooth(hem,.73,height))*hemSwing;
  const fold=.71+.29*Math.sin(angle*3-.61);
  out.x+=edge*(side*.11+.042)*fold;
  out.y+=edge*(.09+.122*frontSweep)*fold+hemLift(height)*gather;
  out.z-=edge*front*.098;
  return out;
}

function rebuildNormals(geometry){
  geometry.computeVertexNormals();
  const {normal}=geometry.attributes,a=new T.Vector3(),b=new T.Vector3();
  for(let row=0;row<=rows;row++){
    const first=row*columns,last=first+sectors;
    a.fromBufferAttribute(normal,first).add(b.fromBufferAttribute(normal,last)).normalize();
    normal.setXYZ(first,a.x,a.y,a.z);
    normal.setXYZ(last,a.x,a.y,a.z);
  }
}

function cloakGeometry(profile,tint){
  const position=[],color=[],uv=[],index=[],wind=[],recoil=[],swing=[],gather=[];
  const p=new T.Vector3(),d=new T.Vector3(),shade=new T.Color();
  for(let row=0;row<=rows;row++){
    const t=row/rows,height=blend(hem,collar,t);
    for(let column=0;column<=sectors;column++){
      const u=column/sectors,angle=TAU*u;
      clothPoint(profile,angle,height,p);
      position.push(p.x,p.y,p.z);
      cloakMotion(angle,height,1,0,0,0,d.set(0,0,0));wind.push(d.x,d.y,d.z);
      cloakMotion(angle,height,0,1,0,0,d.set(0,0,0));recoil.push(d.x,d.y,d.z);
      cloakMotion(angle,height,0,0,1,0,d.set(0,0,0));swing.push(d.x,d.y,d.z);
      gather.push(0,hemLift(height),0);
      tint(shade,angle,height);
      color.push(shade.r,shade.g,shade.b);
      uv.push(u*1.55,t*1.65);
      if(row<rows&&column<sectors){
        const i=row*columns+column;
        index.push(i,i+columns,i+1,i+1,i+columns,i+columns+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);rebuildNormals(geometry);
  geometry.morphTargetsRelative=true;
  const morphs=[wind,recoil,swing,gather];
  geometry.morphAttributes.position=morphs.map(delta=>new T.Float32BufferAttribute(delta,3));
  geometry.morphAttributes.normal=morphs.map(delta=>{
    const shape=new T.BufferGeometry();
    shape.setAttribute("position",new T.Float32BufferAttribute(position.map((x,i)=>x+delta[i]),3));
    shape.setIndex(geometry.index);rebuildNormals(shape);
    const result=shape.attributes.normal,base=geometry.attributes.normal.array;
    for(let i=0;i<base.length;i++)result.array[i]-=base[i];
    return result;
  });
  return geometry;
}

function rolledHem(profile){
  const points=[],uv=[],colors=[],indices=[],morphs=[[],[],[],[]];
  const base=new T.Vector3(),delta=new T.Vector3();
  const darker=new T.Color("#756249"),lighter=new T.Color("#c8a675"),tone=new T.Color();
  const sections=9,count=120,stride=count+1;
  const elevation=hem+.015;
  for(let row=0;row<sections;row++){
    const round=row/sections*TAU,h=Math.sin(round),outer=Math.cos(round);
    for(let i=0;i<=count;i++){
      const t=i/count,a=t*TAU,pleat=.0065*(1+.30*Math.cos(a*13+.5));
      clothPoint(profile,a,elevation,base);
      const radius=.012+pleat*outer;
      points.push(base.x+Math.sin(a)*radius,base.y+.019*h,base.z-Math.cos(a)*radius);
      uv.push(t*1.55,row/sections);
      const weave=.55+h*.21+.18*Math.cos(a*98+round*1.4);
      tone.copy(darker).lerp(lighter,weave);
      colors.push(tone.r,tone.g,tone.b);
      for(let action=0;action<morphs.length;action++){
        cloakMotion(a,elevation,+(action===0),+(action===1),+(action===2),+(action===3),delta.set(0,0,0));
        morphs[action].push(delta.x,delta.y,delta.z);
      }
      if(i<count){
        const first=row*stride+i,next=((row+1)%sections)*stride+i;
        indices.push(first,next,first+1,first+1,next,next+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=morphs.map(delta=>new T.Float32BufferAttribute(delta,3));
  return geometry;
}

export function elderMantle(parent,material,profile,tint,trim){
  pattern??=cloakGeometry(profile,tint);
  const mesh=new T.Mesh(pattern,material);
  mesh.name="Elder's lined leaf mantle";
  mesh.castShadow=mesh.receiveShadow=true;
  bindingPattern??=rolledHem(profile);
  const binding=new T.Mesh(bindingPattern,trim);
  binding.name="Elder mantle rolled hem";
  binding.castShadow=binding.receiveShadow=true;
  parent.add(mesh,binding);
  const probe=new T.Vector3();
  const surfaces=[mesh,binding];
  let clearance=null;
  function point(angle,height,out){
    clothPoint(profile,angle,height,out);
    const [wind,recoil,swing,gather]=mesh.morphTargetInfluences;
    return cloakMotion(angle,height,wind,recoil,swing,gather,out);
  }
  return {mesh,point,pose(wind,recoil,swing){
    clearance=null;
    for(const surface of surfaces){
      const influences=surface.morphTargetInfluences;
      influences[0]=wind;influences[1]=recoil;influences[2]=swing;
      influences[3]=0;
    }
  },fitGround(ground){
    mesh.updateWorldMatrix(true,false);
    const world=mesh.matrixWorld.elements,up=world[5];
    if(up<=.06)return;
    // The first two rows carry the rolled seam and are sampled in world space
    // after the body has taken its weight. The rest follows the garment pose.
    for(let settle=0;settle<2;settle++){
      let gather=0;
      for(const height of [hem,hem+.081])for(let i=0;i<40;i++){
        point(TAU*i/40,height,probe).applyMatrix4(mesh.matrixWorld);
        const base=ground(probe.x,probe.z),gap=probe.y-base;
        if(gap>=.047)continue;
        const incline=(ground(probe.x+world[4]*.08,probe.z+world[6]*.08)-base)/.08;
        const rise=hemLift(height)*Math.max(.30,up-incline);
        gather=Math.max(gather,(.047-gap)/rise);
      }
      if(gather<.002)break;
      for(const surface of surfaces)surface.morphTargetInfluences[3]+=gather;
    }
    clearance=Infinity;
    for(let i=0;i<40;i++){
      point(TAU*i/40,hem,probe).applyMatrix4(mesh.matrixWorld);
      clearance=Math.min(clearance,probe.y-ground(probe.x,probe.z));
    }
  },get report(){
    return {wind:mesh.morphTargetInfluences[0],recoil:mesh.morphTargetInfluences[1],hem:mesh.morphTargetInfluences[2],
      hemRise:mesh.morphTargetInfluences[3],hemClearance:clearance};
  }};
}
