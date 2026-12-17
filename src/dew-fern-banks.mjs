import * as T from "three";
import { PI, TAU, seeded, windClock } from "./visual.mjs";
import { dappledMaterial } from "./dew-light.mjs";

const sites=[
  [-5.54,-10.34,1.18],[-5.15,-10.75,.96],[-6.86,-10.76,1.18],
  [-6.09,-12.78,1.22],[-5.79,-14.24,.83],[-4.60,-17.95,1.19],
  [3.10,-8.37,.85],[3.66,-7.62,1.06],[5.31,-7.43,1.11],[7.43,-8.20,1.00],
  [7.94,-11.87,1.10],[6.15,-13.65,.88],[8.04,-15.15,1.12],[8.45,-17.08,1.28],[10.99,-17.42,.86]
];

export function growFernBanks(root,ground){
  const pos=[],uv=[],color=[],flex=[],indices=[];
  const random=seeded(800162),base=new T.Color("#435e30"),sun=new T.Color("#a7b76f"),tint=new T.Color(),shade=new T.Color();
  let fronds=0,leaflets=0;
  function vertex(px,py,pz,u,v,move,tone){
    pos.push(px,py,pz);uv.push(u,v);flex.push(move);color.push(tone.r,tone.g,tone.b);
  }
  for(const [x,z,size] of sites){
    const y=ground(x,z)-.010,heading=random()*TAU;
    for(let frond=0;frond<6;frond++){
      fronds++;
      const turn=heading+frond*TAU/6+(random()-.5)*.39;
      const dx=Math.sin(turn),dz=Math.cos(turn),sideX=dz,sideZ=-dx;
      const height=size*(.33+random()*.35),reach=size*(.66+random()*.48),bend=(random()-.5)*size*.44;
      const green=base.clone().lerp(sun,.26+random()*.43);
      function spine(t){
        const lateral=Math.sin(t*PI)*bend;
        return [x+dx*reach*t+sideX*lateral,y+height*(.66*Math.sin(t*PI*.86)+t*.30),z+dz*reach*t+sideZ*lateral];
      }
      const stem=pos.length/3;
      for(let j=0;j<=18;j++){
        const t=j/18,[cx,cy,cz]=spine(t),w=size*(.013-.009*t);
        shade.copy(green).lerp(sun,.22+t*.30);
        for(const side of [-1,1]){
          vertex(cx+sideX*w*side,cy+.006,cz+sideZ*w*side,(side+1)*.50,t,t*t,shade);
        }
        if(j<18){
          const at=stem+j*2;indices.push(at,at+2,at+1,at+1,at+2,at+3);
        }
      }
      for(let node=0;node<11;node++)for(const side of [-1,1]){
        leaflets++;
        const t=.16+node*.074+(side===1?.013:0),[sx,sy,sz]=spine(t);
        const blade=pos.length/3;
        const length=size*(.244+.074*random())*Math.sin(PI*t**.67)**.72;
        const width=size*(.026+.019*random())*Math.sin(PI*t**.71)**.57;
        const curl=.26+random()*.32,angle=turn+side*(1.25-.64*t);
        const ax=Math.sin(angle),az=Math.cos(angle);
        for(let row=0;row<=7;row++){
          const v=row/7,taper=Math.sin(PI*v**.75)**.81*(1-.13*(row%2));
          const along=length*v;
          const bendOut=width*Math.sin(v*PI)*side*.78;
          for(let col=-1;col<=1;col++){
            const w=col*width*taper,crease=(1-Math.abs(col))*width*.33*Math.sin(v*PI);
            const lift=length*(curl*v-.59*v*v)+(col*side)*.012*size*v+crease;
            tint.copy(green).lerp(sun,.08+v*.35+Math.abs(col)*.17);
            vertex(sx+ax*along+az*(w+bendOut),sy+lift,sz+az*along-ax*(w+bendOut),
              (col+1)*.5,v,t*t+v*.24,tint);
            if(row<7&&col<1){
              const at=blade+row*3+col+1;
              indices.push(at,at+3,at+1,at+1,at+3,at+4);
            }
          }
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setAttribute("fernFlex",new T.Float32BufferAttribute(flex,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.75});
  material.customProgramCacheKey=()=>"dew-fern-banks";
  material.onBeforeCompile=shader=>{
    shader.uniforms.fernWind=windClock;
    shader.vertexShader="uniform float fernWind; attribute float fernFlex; varying vec2 fernBlade;\n"+
      shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
        fernBlade=uv;
        float breeze=sin(fernWind*1.60+position.x*.91-position.z*.74);
        transformed.x+=breeze*fernFlex*.046;
        transformed.z+=sin(fernWind*1.14+position.x*.54+position.z*.35)*fernFlex*.029;`);
    shader.fragmentShader="varying vec2 fernBlade;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float nearFade=smoothstep(.78,1.37,length(vViewPosition));
        if(nearFade<fract(dot(floor(gl_FragCoord.xy),vec2(.7548777,.5698403))))discard;
        float edge=abs(fernBlade.x-.5);
        float vein=1.-smoothstep(.017,.061,edge);
        float ribs=pow(.5+.5*cos((fernBlade.y-edge*.44)*64.),10.)*.14;
        diffuseColor.rgb*=.86+fernBlade.y*.17+vein*.39+ribs;`)
      .replace("#include <opaque_fragment>",`
        vec3 gardenNormal=inverseTransformDirection(normal,viewMatrix);
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        float forwardGlow=smoothstep(-.65,.72,-dot(gardenNormal,dewSunDirection));
        outgoingLight+=diffuseColor.rgb*vec3(.49,.62,.23)*dewLightAmount*(rim*.24+forwardGlow*.48)*fernBlade.y;
        #include <opaque_fragment>`);
  };
  const mesh=new T.Mesh(geometry,dappledMaterial(material));
  mesh.name="Compound banks of ferns";mesh.receiveShadow=true;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return {plants:sites.length,fronds,leaflets,triangles:indices.length/3};
}
