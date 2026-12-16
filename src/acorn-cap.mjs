import * as T from "three";
import { PI, TAU, seeded, smooth } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const rows=31,columns=84;
const bark=new T.Color("#603528"),ochre=new T.Color("#a65738"),honey=new T.Color("#cc8955");
let dome,scales;

function cupPoint(angle,t,out){
  const a=angle+.031*Math.sin(t*4.3+angle*5);
  const wide=Math.sin((.47+.53*t)*PI)**.72;
  const scallop=1+(.051*Math.cos(a*7+t*12)+.027*Math.sin(a*13-t*11))*(1-t);
  const rim=.020*Math.sin(a*5+.46)*(1-smooth(.11,.55,t));
  return out.set(Math.sin(a)*wide*.475*scallop-.041*t*t,
    .736+.322*t+.020*Math.cos(a-.72)*(1-t)+rim,
    .032-Math.cos(a)*wide*.424*scallop+.034*t);
}

function geometry(position,color,uv,indices){
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(position,3));
  mesh.setAttribute("color",new T.Float32BufferAttribute(color,3));
  mesh.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  mesh.setIndex(indices);mesh.computeVertexNormals();
  return mesh;
}

function capDome(){
  const position=[],color=[],uv=[],indices=[],p=new T.Vector3(),dye=new T.Color();
  for(let row=0;row<=rows;row++)for(let i=0;i<=columns;i++){
    const t=row/rows,u=i/columns,a=u*TAU;
    cupPoint(a,Math.min(.9998,t),p);
    position.push(p.x,p.y,p.z);uv.push(u,t);
    const annual=.5+.5*Math.cos(a*12.+t*29.1+Math.sin(a*5+t*14)*.94);
    dye.copy(bark).lerp(ochre,.42+.42*annual).lerp(honey,.11*t);
    dye.multiplyScalar(.80+.20*smooth(0,.18,t));color.push(dye.r,dye.g,dye.b);
    if(row<rows&&i<columns){
      const k=row*(columns+1)+i;
      indices.push(k,k+columns+1,k+1,k+1,k+columns+1,k+columns+2);
    }
  }
  const mesh=geometry(position,color,uv,indices),{normal}=mesh.attributes,other=new T.Vector3();
  for(let row=0;row<=rows;row++){
    const k=row*(columns+1),last=k+columns;
    p.fromBufferAttribute(normal,k).add(other.fromBufferAttribute(normal,last)).normalize();
    normal.setXYZ(k,p.x,p.y,p.z);normal.setXYZ(last,p.x,p.y,p.z);
  }
  return mesh;
}

function overlappingScales(){
  const rings=[[.115,23],[.277,21],[.446,18],[.600,15],[.743,12],[.866,9],[.935,7]];
  const rng=seeded(452740),position=[],color=[],uv=[],indices=[];
  const p=new T.Vector3(),dye=new T.Color();
  const length=9,edges=8,stride=edges+1;
  for(const [ring,[t,count]] of rings.entries())for(let i=0;i<count;i++){
    const a=(i+.5*(ring%2))/count*TAU;
    const width=TAU/count*(.57+rng()*.131);
    const bend=(rng()-.5)*width*.25;
    const span=.095+rng()*.047;
    const n=position.length/3,sun=.27+rng()*.58;
    for(let j=0;j<=length;j++)for(let l=0;l<=edges;l++){
      const v=j/length,u=l/edges,edge=u*2-1;
      const taper=.11+.89*Math.sin(v*PI*.91)**.62;
      const at=a+edge*width*taper+bend*v*v;
      const level=Math.max(.006,Math.min(.998,t+(v-.55)*span*2.45+(Math.abs(edge)*.084*v)));
      cupPoint(at,level,p);
      const crest=Math.max(0,1-edge*edge)**.65*Math.sin(v*PI)**.67;
      const lay=.006+crest*(.025+(ring%3)*.007);
      const up=.25+level*.62;
      p.x+=Math.sin(at)*lay*(1-up);p.z-=Math.cos(at)*lay*(1-up);
      p.y+=lay*up;
      position.push(p.x,p.y,p.z);uv.push(u,v);
      dye.copy(bark).lerp(ochre,.43+sun*.35+.19*crest);
      dye.lerp(honey,(.22+.49*v)*sun*(.47+.53*crest));
      dye.multiplyScalar(.83+.17*smooth(.25,.97,v)+.06*Math.cos(edge*9.+v*11.));
      color.push(dye.r,dye.g,dye.b);
      if(j<length&&l<edges){
        const k=n+j*stride+l;
        indices.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
      }
    }
  }
  return geometry(position,color,uv,indices);
}

function barkFinish(heat,detail){
  const surface=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.79,clearcoat:.09,clearcoatRoughness:.60,
    side:detail?T.DoubleSide:T.FrontSide});
  surface.customProgramCacheKey=()=>detail?"acorn-overlap-fibers":"acorn-cup-bark";
  surface.onBeforeCompile=shader=>{
    shader.uniforms.capWarmth=heat;
    shader.vertexShader="varying vec2 acornCupUV;\nvarying vec3 acornCupPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nacornCupUV=uv;acornCupPoint=position;");
    shader.fragmentShader=(detail?"#define ACORN_SCALES\n":"")+"varying vec2 acornCupUV;\nvarying vec3 acornCupPoint;\nuniform float capWarmth;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 bark=acornCupUV;
        float vein=.012*sin(bark.y*14.)+.005*sin(bark.y*32.);
        float grain=sin((bark.x+vein)*244.+.62*sin(bark.y*35.));
        float bundles=cos(bark.x*49.+bark.y*7.+sin(bark.y*14.)*.69);
        float fiber=1.-smoothstep(.39,2.08,fwidth(bark.x)*244.);
        float piping=1.-smoothstep(.021,.069,abs(bark.x-.5+vein));
        float growth=.5+.5*sin(bark.y*83.+3.1*sin(bark.x*4.7));
        float edge=1.-smoothstep(.02,.21,bark.y);
        #ifdef ACORN_SCALES
          edge*=.70;
        #else
          edge*=.20;
          piping*=.17;
        #endif
        float colorWash=.78+bundles*.113+grain*.076*fiber+growth*.11+piping*.15;
        diffuseColor.rgb*=colorWash-edge*.21;
        float toasted=smoothstep(.78,1.05,acornCupPoint.y);
        float veins=pow(.5+.5*sin(acornCupPoint.x*74.+acornCupPoint.z*51.+growth*1.17),8.);
        float liveFill=capWarmth*toasted*(.27+veins*.65)*(1.-bark.y*.33);
      `).replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.58,.167,.035)*liveFill*.42;
      `);
  };
  return dappledMaterial(surface);
}

export function acornCap(parent){
  dome??=capDome();
  scales??=overlappingScales();
  const warmth={value:0};
  const cup=new T.Mesh(dome,barkFinish(warmth,false)),plates=new T.Mesh(scales,barkFinish(warmth,true));
  cup.name="Acorn cup";plates.name="Overlapping acorn scales";
  cup.castShadow=plates.castShadow=true;
  cup.receiveShadow=plates.receiveShadow=true;
  cup.userData.material=plates.userData.material=true;
  cup.add(plates);parent.add(cup);
  return {cup,warmth,scales:105};
}
