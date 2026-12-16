import * as T from "three";
import { PI, TAU, blend, smooth } from "./visual.mjs";

function film(root,steps,layers,fragment){
  const position=new T.Float32BufferAttribute(new Float32Array((steps+1)*layers*6),3).setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry(),uv=[],indices=[];
  for(let layer=0;layer<layers;layer++)for(let i=0;i<=steps;i++){
    const u=i/steps,corner=(layer*(steps+1)+i)*2;
    uv.push(u,0,u,1);
    if(i<steps)indices.push(corner,corner+2,corner+1,corner+1,corner+2,corner+3);
  }
  geometry.setAttribute("position",position);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
  const uniforms={fade:{value:0},clock:{value:0}};
  const material=new T.ShaderMaterial({uniforms,fragmentShader:fragment,depthWrite:false,transparent:true,side:T.DoubleSide,
    vertexShader:"varying vec2 sheet;void main(){sheet=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"});
  const mesh=new T.Mesh(geometry,material);
  mesh.renderOrder=8;mesh.frustumCulled=false;mesh.visible=false;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  return {mesh,geometry,position,uniforms};
}

const plumeSteps=35,ringSteps=64;
const airShader=`
  varying vec2 sheet;uniform float fade,clock;
  void main(){
    float curve=.042*sin(sheet.x*37.-clock*33.)+.078*cos(sheet.x*62.+clock*27.+sheet.y*3.);
    float side=sheet.y-.5+curve;
    float clip=1.-smoothstep(.12,.49,abs(side));
    float streak=pow(.5+.5*cos(sheet.x*64.-sheet.y*34.-clock*61.),5.);
    float curl=pow(.5+.5*sin(sheet.x*28.-sheet.y*13.+clock*39.),4.);
    float trim=smoothstep(0.,.17,sheet.x)*(1.-smoothstep(.84,1.,sheet.x));
    float heat=clamp(streak*.33+curl*.46+(1.-2.*abs(side))*.43,0.,1.);
    vec3 flame=mix(vec3(1.40,.133,.023),vec3(2.02,1.06,.24),heat);
    flame=mix(flame,vec3(3.24,2.24,1.33),pow(heat,4.0)*.82);
    gl_FragColor=vec4(flame,trim*clip*fade*(.28+streak*.41+curl*.26));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const groundShader=`
  varying vec2 sheet;uniform float fade,clock;
  void main(){
    float angle=sheet.x*6.283185;
    float rag=.069*sin(angle*17.-clock*19.)+.071*sin(angle*8.7+sheet.y*3.);
    float burning=1.-smoothstep(.016,.23,abs(sheet.y-.63+rag));
    float bands=pow(.5+.5*cos(angle*26.+clock*24.+sheet.y*14.3),4.);
    float broken=.27+.73*smoothstep(-.54,.36,cos(angle*7.+clock*12.)+.37*sin(angle*22.));
    float smoke=(1.-smoothstep(.16,.73,abs(sheet.y-.45+rag)))*.28;
    vec3 color=mix(vec3(.185,.077,.048),vec3(2.41,1.00,.25),burning*(.52+.48*bands));
    gl_FragColor=vec4(color,(smoke+burning*.66)*broken*fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function emberTrails(root){
  const flame=film(root,plumeSteps,2,airShader),ring=film(root,ringSteps,1,groundShader);
  const cinders=ring.mesh.material;
  cinders.polygonOffset=true;cinders.polygonOffsetFactor=-1;
  ring.mesh.renderOrder=5;

  function air(age,drive,from,tip,dx,dz,light){
    if(drive<.046||age<.223)return;
    const layers=light?1:2;
    const [sx,sy,sz]=from,[x,y,z]=tip;
    const fade=smooth(.223,.335,age)*drive;
    for(let layer=0;layer<layers;layer++)for(let i=0;i<=plumeSteps;i++){
      const u=i/plumeSteps,step=(1-u)*(.71+layer*.18),spiral=u*PI*(2.1+layer*.30)-age*18.7+layer*PI;
      const arch=Math.sin(u*PI),bend=arch*(.21+step*.36),side=arch*Math.cos(spiral)*bend;
      const up=arch*Math.sin(spiral)*(.25+step*.34);
      const px=blend(x,sx,step)+dz*side,pz=blend(z,sz,step)-dx*side;
      const py=blend(y+.085,sy+.19,step)+up+.17*arch*(1-layer*.25);
      const width=(.096+step*.16)*arch*(1-layer*.25);
      const v=(layer*(plumeSteps+1)+i)*2;
      flame.position.setXYZ(v,px+dz*width*.69,py-width,pz-dx*width*.69);
      flame.position.setXYZ(v+1,px-dz*width*.69,py+width,pz+dx*width*.69);
    }
    flame.geometry.setDrawRange(0,layers*plumeSteps*6);
    flame.position.needsUpdate=true;flame.mesh.visible=true;
    flame.uniforms.fade.value=fade*.84;flame.uniforms.clock.value=age;
  }

  function ground(after,x,z,y,dx,dz,terrain){
    if(after<0||after>.48)return;
    const ramp=smooth(.006,.064,after),fade=ramp*(1-smooth(.16,.48,after));
    if(fade<.022)return;
    const spread=.23+smooth(.003,.42,after)*1.42;
    for(let i=0;i<=ringSteps;i++){
      const a=i/ringSteps*TAU,along=Math.cos(a),across=Math.sin(a);
      const rose=1+.084*Math.sin(a*7.-after*9.)+.064*Math.cos(a*11.+after*11.);
      const radius=spread*rose;
      for(let lane=0;lane<2;lane++){
        const edge=radius+lane*(.28+radius*.25);
        const px=x+(dx*along*.91+dz*across)*edge,pz=z+(dz*along*.91-dx*across)*edge;
        const floor=terrain?terrain(px,pz):y;
        ring.position.setXYZ(i*2+lane,px,floor+.084+.044*lane,pz);
      }
    }
    ring.position.needsUpdate=true;ring.mesh.visible=true;ring.uniforms.fade.value=fade;
    ring.uniforms.clock.value=after;
  }

  return {air,ground,clear(){
    flame.mesh.visible=ring.mesh.visible=false;
  },get report(){
    return {plume:flame.mesh.visible,ring:ring.mesh.visible};
  }};
}
