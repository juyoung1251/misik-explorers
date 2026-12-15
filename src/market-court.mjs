import * as T from "three";
import { batches, joint, seeded } from "./visual.mjs";

export function marketCourt(root,height) {
  const court=joint(root,0,0,0),{add,flush}=batches(court),random=seeded(23719);
  const lights=[],lanterns=[],clock={value:0};
  const outline=[[0,-.31],[.10,-.31],[.145,-.27],[.212,-.21],[.247,-.09],[.254,.03],
    [.24,.16],[.192,.26],[.128,.305],[.106,.325],[0,.325]];
  const paper=new T.LatheGeometry(outline.map(([x,y])=>new T.Vector2(x,y)),28);
  const lanternPaint=new T.ShaderMaterial({uniforms:{clock},
    vertexShader:`varying vec2 lanternUV;
      void main(){lanternUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying vec2 lanternUV;
      void main(){
        vec2 uv=lanternUV;float ribs=pow(.5+.5*cos(uv.x*87.9646),8.);
        float seam=smoothstep(.021,.038,abs(uv.y-.5));
        float bands=pow(.5+.5*cos(uv.y*85.),9.);
        float glow=.95+.042*sin(clock*4.6)+.032*sin(clock*13.7);
        float fibers=sin(uv.x*551.+sin(uv.y*351.)*1.8)*sin(uv.y*229.);
        vec3 dye=mix(vec3(.68,.093,.027),vec3(1.,.47,.17),pow(1.-abs(uv.y-.5)*1.59,.65));
        dye=mix(dye,vec3(1.,.85,.52),(1.-seam)*.72);
        gl_FragColor=vec4(dye*glow*(1.-ribs*.26-bands*.14+fibers*.028),1.);
        #include <colorspace_fragment>
      }`});
  const cord=new T.MeshStandardMaterial({color:"#5e3846",roughness:.94});
  const stone=["#656072","#787187","#6f657e","#625b73","#8a7c85"];
  for(let row=0;row<21;row++)for(let col=0;col<12;col++) {
    const x=(col-5.75+row%2*.36)*.84,z=-4-row*.81;
    if(Math.abs(x)>3.91&&z>-10.35 || Math.hypot(x,z+12.8)>9.32)continue;
    const y=height(x,z);
    add("box",x,y-.028,z,.817,.104,.786,stone[(random()*stone.length)|0],{finish:"stone",turn:(random()-.5)*.023,shadow:false});
  }
  for(const [row,z] of [-3.3,-7.5,-11.8,-15.9,-19.8,-23.5].entries()) {
    const elevation=(x)=>3.82+Math.abs(x)**1.8*.027+Math.sin(x*.62+row)*.04;
    const anchors=[];
    for(let i=0;i<=8;i++) {
      const x=(i-4)*1.26;
      anchors.push(new T.Vector3(x,elevation(x),z));
      const group=joint(court,x,elevation(x)-.352,z);
      const lamp=new T.Mesh(paper,lanternPaint);
      if(row===0&&i===0)lamp.userData={geometry:true,material:true};
      group.add(lamp);
      const knob=new T.Mesh(new T.CylinderGeometry(.075,.087,.075,12),cord);
      knob.position.y=-.34;knob.userData.geometry=true;group.add(knob);
      lanterns.push({group,phase:row*1.04+i*.89});
    }
    const line=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(anchors),26,.017,5,false),cord);
    line.userData={geometry:true,material:row===0};court.add(line);
    for(const side of [-1,1]) {
      const x=side*5.16,y=height(x,z),top=elevation(x);
      add("trunk",x,(y+top)*.5,z,.186,top-y,.186,"#684550",{finish:"wood"});
      add("disk",x,y+.12,z,.38,.26,.38,"#827184",{finish:"stone"});
    }
  }

  for(const [side,z,color,shade] of [[-1,-15.8,"#796183","#a7839c"],[1,-15.8,"#697188","#b18b97"],[-1,-21.2,"#805466","#c08f72"],[1,-22.6,"#67526c","#b2848a"]]) {
    const x=side*5.1,y=height(x,z);
    for(const dx of [-1.68,1.68])for(const dz of [-1.07,1.07])add("box",x+dx,y+1.18,z+dz,.168,2.42,.16,"#694c5e",{finish:"wood"});
    for(let i=0;i<9;i++) {
      const dx=(i-4)*.394;
      add("box",x+dx,y+2.44,z,.400,.093,2.39,i%2?color:shade,{pitch:-.13,finish:"fabric"});
      add("box",x+dx,y+2.24,z+1.17,.396,.283,.043,i%2?color:shade,{finish:"fabric"});
    }
    add("box",x,y+.66,z+.54,3.45,1.02,.88,"#785c68",{finish:"wood"});
    add("box",x,y+1.20,z+.54,3.60,.16,1.02,"#a78070",{finish:"wood"});
    for(let i=0;i<5;i++) {
      add("bowl",x+(i-2)*.57,y+1.38,z+.53,.43,.20,.36,i%2?"#c48a62":"#827683",{finish:"stone"});
      for(let j=0;j<4;j++)add("orb",x+(i-2)*.57+(j-1.5)*.087,y+1.50,z+.54+(random()-.5)*.15,.113,.087,.113,i%2?"#c89b62":"#ac9a75",{shadow:false});
    }
  }
  for(const [x,z,w] of [[-9.4,-26.2,5.5],[8.3,-27.9,6.4],[-4.8,-30.9,5.1],[11.9,-31.7,6.7]]) {
    const y=height(x,z);
    add("box",x,y+1.36,z,w,2.75,2.73,"#564660",{finish:"wood"});
    for(const side of [-1,1]) {
      add("box",x,y+2.96,z+.77*side,w+.48,.17,1.85,"#3c3c5d",{finish:"stone",pitch:side*.35});
      add("box",x,y+2.67,z+1.59*side,w+.73,.091,.15,"#62516b",{finish:"wood"});
    }
    for(let i=1;i<5;i++) {
      const window=x+(i-2.5)*w/5;
      add("box",window,y+1.32,z+1.381,.62,.76,.057,i%3?"#9c704d":"#606072",{finish:i%3?"glow":"wood",shadow:false});
      add("box",window,y+1.32,z+1.419,.056,.78,.066,"#695163",{finish:"wood"});
    }
  }
  const gateZ=-26.4,gateBase=height(0,gateZ);
  for(const side of [-1,1]) {
    add("box",side*2.47,gateBase+1.91,gateZ,.31,3.68,.35,"#755764",{finish:"wood"});
    add("box",side*2.47,gateBase+.20,gateZ,.62,.38,.64,"#827086",{finish:"stone"});
  }
  add("box",0,gateBase+3.61,gateZ,5.81,.33,.55,"#8d6570",{finish:"wood"});
  for(const side of [-1,1]) {
    add("box",0,gateBase+4.06,gateZ+side*.54,6.42,.165,1.44,"#5b4d70",{pitch:side*.49,finish:"stone"});
    add("box",0,gateBase+3.79,gateZ+side*1.11,6.66,.092,.18,"#8e6c7b",{finish:"wood"});
  }
  flush();
  for(const [i,[x,z]] of [[-3.7,-11.5],[4.1,-15.1],[-1.2,-19.8]].entries()) {
    const light=new T.PointLight(i%2?"#ffd1a0":"#ffac70",12,8.4,1.7);
    light.position.set(x,2.64,z);court.add(light);lights.push(light);
  }
  return {time:clock,update(quality){
    for(const {group,phase} of lanterns)group.rotation.z=quality==="light"?0:Math.sin(clock.value*.94+phase)*.052;
    for(const [i,light] of lights.entries())light.intensity=12+1.20*Math.sin(clock.value*4.82+i)+.36*Math.cos(clock.value*11.2+i*2);
  }};
}
