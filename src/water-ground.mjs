import * as T from "three";
import { TAU, smooth } from "./visual.mjs";

const slots=14, spokes=24;

export function waterGround(parent){
  const geometry=new T.BufferGeometry(),indices=[],uv=[];
  const positions=new T.BufferAttribute(new Float32Array(slots*(spokes+1)*2*3),3).setUsage(T.DynamicDrawUsage);
  const strength=new T.BufferAttribute(new Float32Array(positions.count),1).setUsage(T.DynamicDrawUsage);
  for(let ring=0;ring<slots;ring++)for(let i=0;i<=spokes;i++){
    uv.push(0,i/spokes,1,i/spokes);
    const at=(ring*(spokes+1)+i)*2;
    if(i<spokes)indices.push(at,at+1,at+2,at+1,at+3,at+2);
  }
  geometry.setAttribute("position",positions);
  geometry.setAttribute("rippleStrength",strength);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const rim=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`attribute float rippleStrength;
      varying vec2 wave; varying float weight; varying vec3 eye;
      void main(){
        wave=uv;weight=rippleStrength;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=p.xyz;gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 wave; varying float weight; varying vec3 eye;
      void main(){
        float theta=wave.y*6.2831853;
        float width=(wave.x-.54)*2.;
        float breakUp=.66+.23*sin(theta*5.+weight*5.)+.11*cos(theta*9.);
        float crest=exp(-width*width*9.);
        float edge=pow(1.-clamp(normalize(-eye).y,0.,1.),1.3);
        vec3 water=mix(vec3(.09,.36,.50),vec3(.57,.86,.93),crest*(.55+edge*.40));
        gl_FragColor=vec4(water,weight*breakUp*(crest*.74+max(0.,1.-abs(width))*.23));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,rim);
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=6;parent.add(mesh);
  let shown=0;

  function clear(){mesh.visible=false;shown=0;}

  function draw(after,impacts,terrain,light){
    shown=0;
    const limit=light?6:slots;
    for(const {x,z,at,size,heading} of impacts){
      if(shown===limit)break;
      const age=after-at;
      if(age<0||age>.33)continue;
      const fade=smooth(0,.027,age)*(1-smooth(.10,.33,age))*size;
      if(fade<.02)continue;
      const radius=.030+(age**.73)*(.35+size*.59);
      const breadth=.012+size*.026;
      for(let i=0;i<=spokes;i++){
        const angle=i/spokes*TAU,phase=angle-heading;
        const wobble=1+.13*Math.cos(phase)*Math.cos(phase)+.07*Math.cos(phase*3+.72);
        for(let band=0;band<2;band++){
          const reach=(radius+band*breadth)*wobble;
          const px=x+Math.cos(angle)*reach,pz=z+Math.sin(angle)*reach;
          const at=(shown*(spokes+1)+i)*2+band;
          positions.setXYZ(at,px,terrain(px,pz)+.049,pz);
          strength.setX(at,fade*.88);
        }
      }
      shown++;
    }
    geometry.setDrawRange(0,shown*spokes*6);
    positions.needsUpdate=strength.needsUpdate=shown>0;
    mesh.visible=shown>0;
  }
  return {clear,draw,get count(){return shown;}};
}
