import * as T from "three";
import { TAU, blend, smooth } from "./visual.mjs";

const hem=.183,collar=1.232;
const rows=44,sectors=96,columns=sectors+1;
let pattern;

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

function cloakMotion(angle,height,wind,recoil,out){
  const skirt=1-smooth(hem,1.06,height);
  const side=Math.sin(angle),front=Math.cos(angle);
  const frontSweep=.5+.5*front;
  const panel=.76+.24*Math.sin(angle*4+.62);
  const opening=wind*skirt*panel,weight=recoil*skirt;
  out.x+=side*(opening*.12+weight*.060)+weight*.078;
  out.y+=opening*(.105+.096*frontSweep)+weight*(.063-.118*frontSweep);
  out.z-=front*(opening*.083-weight*.080)+weight*.079;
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
  const position=[],color=[],uv=[],index=[],wind=[],recoil=[];
  const p=new T.Vector3(),d=new T.Vector3(),shade=new T.Color();
  for(let row=0;row<=rows;row++){
    const t=row/rows,height=blend(hem,collar,t);
    for(let column=0;column<=sectors;column++){
      const u=column/sectors,angle=TAU*u;
      clothPoint(profile,angle,height,p);
      position.push(p.x,p.y,p.z);
      cloakMotion(angle,height,1,0,d.set(0,0,0));wind.push(d.x,d.y,d.z);
      cloakMotion(angle,height,0,1,d.set(0,0,0));recoil.push(d.x,d.y,d.z);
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
  geometry.morphAttributes.position=[wind,recoil].map(delta=>new T.Float32BufferAttribute(delta,3));
  geometry.morphAttributes.normal=[wind,recoil].map(delta=>{
    const shape=new T.BufferGeometry();
    shape.setAttribute("position",new T.Float32BufferAttribute(position.map((x,i)=>x+delta[i]),3));
    shape.setIndex(geometry.index);rebuildNormals(shape);
    const result=shape.attributes.normal,base=geometry.attributes.normal.array;
    for(let i=0;i<base.length;i++)result.array[i]-=base[i];
    return result;
  });
  return geometry;
}

export function elderMantle(parent,material,profile,tint){
  pattern??=cloakGeometry(profile,tint);
  const mesh=new T.Mesh(pattern,material);
  mesh.name="Elder's lined leaf mantle";
  mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  return {mesh,point(angle,height,out){
    clothPoint(profile,angle,height,out);
    const [wind,recoil]=mesh.morphTargetInfluences;
    return cloakMotion(angle,height,wind,recoil,out);
  },pose(wind,recoil){
    mesh.morphTargetInfluences[0]=wind;
    mesh.morphTargetInfluences[1]=recoil;
  },get report(){
    return {wind:mesh.morphTargetInfluences[0],recoil:mesh.morphTargetInfluences[1]};
  }};
}
