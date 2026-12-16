import * as T from "three";

const bounds=new T.BoxGeometry(1,1,1);

export function emberVolume(root) {
  const eye=new T.Vector3(),worldToFlame=new T.Matrix4();
  const uniforms={eye:{value:eye},clock:{value:0},heat:{value:1},billow:{value:0},seed:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 edge;
      void main(){edge=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform vec3 eye;
      uniform float clock,heat,billow,seed;
      varying vec3 edge;
      float lobe(vec2 x,vec2 center,float r){
        return 1.-smoothstep(.34,1.,length((x-center)/r));
      }
      void main(){
        vec3 ray=normalize(edge-eye);
        vec3 safe=vec3(ray.x>=0.?1.:-1.,ray.y>=0.?1.:-1.,ray.z>=0.?1.:-1.)*max(abs(ray),vec3(.0001));
        vec3 s0=(-.5001-edge)/safe,s1=(.5001-edge)/safe;
        vec3 back=max(s0,s1);
        float stepLength=min(min(back.x,back.y),back.z)/11.;
        vec3 emitted=vec3(0.);
        float opacity=0.;
        for(int i=0;i<11;i++){
          vec3 p=edge+ray*(float(i)+.5)*stepLength;
          float h=clamp(p.y+.5,0.,1.);
          float time=clock*9.3+seed;
          float form=pow(max(0.,sin(h*3.14159)),.62);
          vec2 center=vec2(sin(h*9.6-time*.74),cos(h*6.4-time*.61))*(.024+.135*h*h);
          center.y+=h*h*billow*.14;
          float wiggle=sin(p.x*16.2+p.z*12.4+h*22.-time)*.083+sin(p.z*29.4-h*15.+time*.71)*.052;
          float core=lobe(p.xz,center,max(.028,form*(.334-h*.16)+wiggle*form));
          vec2 turn=vec2(cos(time*.48),sin(time*.48));
          float lick=lobe(p.xz,center+turn*(.12+h*.14),max(.031,form*(.13+wiggle*.13)));
          float peel=lobe(p.xz,center-turn*(.16+h*.07),max(.024,form*.12));
          float sheet=max(core,max(lick*.84,peel*.61)*smoothstep(.13,.30,h));
          float density=sheet*smoothstep(.017,.114,h)*(1.-smoothstep(.76,.98,h));
          float edgeHeat=smoothstep(.06,.81,core)*mix(.99,.32,h)+.18*wiggle;
          vec3 color=mix(vec3(1.14,.128,.016),vec3(2.65,1.06,.25),clamp(edgeHeat,.02,1.));
          color=mix(color,vec3(3.21,2.12,1.04),smoothstep(.61,.94,edgeHeat));
          float amount=1.-exp(-density*stepLength*(4.4+heat*3.8));
          emitted+=(1.-opacity)*amount*color;
          opacity+=(1.-opacity)*amount;
        }
        if(opacity<.015)discard;
        gl_FragColor=vec4(emitted/max(.015,opacity)*(.80+heat*.25),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(bounds,material);
  mesh.renderOrder=9;
  mesh.userData.material=true;
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    worldToFlame.copy(mesh.matrixWorld).invert();
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(worldToFlame);
  };
  root.add(mesh);
  return {mesh,uniforms};
}
