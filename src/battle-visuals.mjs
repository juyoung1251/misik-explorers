import * as T from "three";
import { PI, TAU, clamp, blend, seeded, smooth } from "./visual.mjs";
import { leafCuts } from "./leaf-cuts.mjs";

const styles={
  water: { contact:.46, duration:1.20, tint:"#6ae9ff", core:"#dcfcff", rim:"#278ae7", weight:1.0 },
  double: { contact:.385, follow:.59, duration:1.18, tint:"#aeeb77", core:"#f0ffd6", rim:"#3b9359", weight:.87 },
  ember: { contact:.53, duration:1.28, tint:"#ff9b4a", core:"#ffedb6", rim:"#bf3c36", weight:1.24 },
  forgeSlam: { contact:.56, duration:1.32, tint:"#f4ad62", core:"#ffe5b9", rim:"#ae5839", weight:1.15 },
  tideSweep: { contact:.62, duration:1.36, tint:"#8cdeec", core:"#e8fbf7", rim:"#328ea8", weight:1.06 },
  lanternGust: { contact:.58, duration:1.32, tint:"#ffd49a", core:"#fff1cf", rim:"#b778b2", weight:.96 },
  springStep: { contact:.59, duration:1.28, tint:"#97dfd6", core:"#e6ffef", rim:"#42969b", weight:1.10 },
  sporeGust: { contact:.56, duration:1.32, tint:"#d7cb8b", core:"#fff0b2", rim:"#bd96cd", weight:.90 },
  gardenBloom: { contact:.445, duration:1.18, tint:"#ffc889", core:"#fff4d3", rim:"#dc7791", weight:.88 },
  petalGale: { contact:.61, duration:1.32, tint:"#f5a8cd", core:"#ffe8d9", rim:"#b75d97", weight:.97 },
  hit: { contact:.33, duration:.94, tint:"#e5c6a0", core:"#fff4d7", rim:"#a66c48", weight:.69 },
  break: { contact:.40, duration:1.10, tint:"#f5d07e", core:"#ffefce", rim:"#b88957", weight:1.0 },
  sealPulse: { contact:.40, duration:1.18, tint:"#e4cea2", core:"#fff4db", rim:"#9778c7", weight:1.08 },
  inkWave: { contact:.36, duration:1.20, tint:"#9fc4df", core:"#dbe9f2", rim:"#795eaf", weight:.95 },
  ivoryArc: { contact:.43, duration:1.19, tint:"#d9e1fa", core:"#fff7df", rim:"#a49fdc", weight:.97 },
  glassFall: { contact:.51, duration:1.24, tint:"#cfd6ff", core:"#eef2ff", rim:"#a28deb", weight:1.14 },
  heal: { contact:.42, duration:1.24, tint:"#a9f3ca", core:"#eeffe6", rim:"#509d8a", weight:.82 },
  recruit: { contact:.56, duration:1.48, tint:"#f1d196", core:"#fff1cf", rim:"#b77a53", weight:.62 },
  recruitRefused: { contact:.27, duration:.93, tint:"#c6ad85", core:"#e4d0ad", rim:"#8b7877", weight:.34 },
  stanceShift: { contact:.31, duration:.93, tint:"#b9b4e4", core:"#eee3fc", rim:"#8176b9", weight:.68 },
  miss: { contact:0, duration:.60, tint:"#8b9492", core:"#bcc2ba", rim:"#665e61", weight:0 }
};
const neutral={live:false,age:0,charge:0,forward:0,lift:0,strike:0,hurt:0,flinch:0,counterweight:0,recover:0,twist:0,camera:0,contact:0,orbit:0,bank:0,look:0,firstCut:0,secondCut:0,cutRecoil:0,lateral:0,landing:0};
export const SPRING_PLANT=.442;
const WATER_RELEASE=.263;

const movements={
  water:{step:.51,rise:.14,twist:.25,withdraw:.19,orbit:.24},
  double:{step:.77,rise:.31,twist:.84,withdraw:.21,orbit:.55},
  ember:{step:1.42,rise:.49,twist:.34,withdraw:.36,orbit:.49},
  forgeSlam:{step:1.84,rise:.04,twist:.11,withdraw:.16,orbit:.32},
  tideSweep:{step:.78,rise:.05,twist:.53,withdraw:.24,orbit:.40},
  lanternGust:{step:.59,rise:.54,twist:.49,withdraw:.18,orbit:.44},
  springStep:{step:1.26,rise:.37,twist:.20,withdraw:.14,orbit:.31},
  sporeGust:{step:.24,rise:.04,twist:.18,withdraw:.09,orbit:.31},
  gardenBloom:{step:.72,rise:.24,twist:.31,withdraw:.14,orbit:.35},
  petalGale:{step:.62,rise:.63,twist:.56,withdraw:.16,orbit:.51},
  inkWave:{step:.42,rise:.08,twist:.28,withdraw:.21,orbit:.30},
  ivoryArc:{step:.90,rise:.24,twist:.66,withdraw:.19,orbit:.43},
  glassFall:{step:.32,rise:.10,twist:.31,withdraw:.15,orbit:.28},
  hit:{step:.95,rise:.19,twist:.28,withdraw:.14,orbit:.22},
  break:{step:.86,rise:.28,twist:.38,withdraw:.15,orbit:.33}
};

export function impactDelay(effect) {
  return Math.round((styles[effect]??styles.hit).contact*1000);
}

export function followImpactDelay(effect) {
  return Math.round((styles[effect]?.follow??0)*1000);
}

function beat(t,start,end) {
  return Math.sin(clamp((t-start)/(end-start),0,1)*PI);
}

export function combatPose(fx,time,still) {
  if(!fx)return neutral;
  const age=time-fx.time, element=fx.element??fx.effect, style=styles[element]??styles.hit;
  if(age<0||age>=style.duration)return neutral;
  if(still)return {...neutral,live:true,age,element,contact:beat(age,style.contact,style.contact+.18)};
  if(element==="recruit"||element==="recruitRefused")return {...neutral,live:true,age,element};
  if(element==="miss") return {...neutral,live:true,age,element,recover:beat(age,.012,.47),twist:-beat(age,.01,.43)*.34};
  const self=["heal","stanceShift","recruit"].includes(element);
  const power=style.weight;
  const motion=movements[element]??movements.hit;
  const first=beat(age,style.contact,style.contact+.36);
  const second=style.follow?beat(age,style.follow,style.follow+.26):0;
  const contact=Math.max(beat(age,style.contact,style.contact+.19),second*.68);
  const flinch=Math.max(beat(age,style.contact,style.contact+.14),style.follow?beat(age,style.follow,style.follow+.13)*.79:0);
  const back=style.follow??style.contact;
  const counterweight=beat(age,back+.105,back+.415);
  const forge=element==="forgeSlam",tide=element==="tideSweep",spring=element==="springStep",spores=element==="sporeGust";
  const charge=forge?smooth(.036,.27,age)*(1-smooth(.34,style.contact,age)):
    tide?smooth(.043,.245,age)*(1-smooth(.28,.51,age)):
      spring?smooth(.048,.24,age)*(1-smooth(.29,SPRING_PLANT,age)):
        spores?smooth(.035,.20,age)*(1-smooth(.24,.42,age)):beat(age,.001,style.contact*.73);
  const surge=(smooth(style.contact*.40,style.contact*.92,age)-smooth(style.contact+.06,style.duration-.06,age));
  const aim=smooth(.015,style.contact*.73,age)*(1-smooth(style.contact+.04,style.contact+.49,age));
  const followThrough=smooth(style.contact-.025,style.contact+.09,age)*(1-smooth(style.contact+.15,style.duration-.07,age));
  const firstCut=element==="double"?beat(age,style.contact-.135,style.contact+.135):0;
  const secondCut=element==="double"?beat(age,style.follow-.125,style.follow+.155):0;
  const cutRecoil=element==="double"?beat(age,style.contact,style.contact+.18)-
    beat(age,style.follow,style.follow+.23)*1.11:0;
  const lateral=(firstCut*.54-secondCut*.58)*power;
  const ember=element==="ember";
  const otterWater=element==="water"?{
    cup:smooth(.028,.156,age)*(1-smooth(.216,.336,age)),
    push:smooth(.176,.284,age)*(1-smooth(.412,.785,age)),
    brace:beat(age,.41,.88)
  }:null;
  const landing=spring?beat(age,SPRING_PLANT-.012,.635):ember||forge?beat(age,style.contact-.028,style.contact+.22):0;
  const advance=forge?smooth(.32,style.contact,age)*(1-smooth(.68,1.29,age)):
    tide?smooth(.28,.48,age)*(1-smooth(.57,1.18,age)):
    spring?smooth(.188,SPRING_PLANT,age)*(1-smooth(.568,1.19,age)):
    ember?smooth(.15,style.contact,age)*(1-smooth(style.contact+.11,style.duration-.06,age)):surge;
  const strike=forge?smooth(.36,style.contact,age)*(1-smooth(.62,1.04,age)):
    tide?smooth(.33,.47,age)*(1-smooth(.53,.99,age)):Math.max(surge*.83,secondCut*.91);
  const forward=self?0:(advance*motion.step-charge*motion.withdraw+secondCut*.19)*power;
  return {
    live:true,age,element,charge,forward,
    lift:ember?beat(age,.185,style.contact+.019)*.67:
      spring?beat(age,.115,SPRING_PLANT)*.42:(self?.14:motion.rise)*surge,
    strike:self?0:strike,
    hurt:self?0:Math.max(first,second*.68)*power,flinch:self?0:flinch,counterweight:self?0:counterweight,
    recover:beat(age,style.contact+.12,style.duration),twist:element==="double"?firstCut*motion.twist-secondCut*.81:surge*motion.twist,
    camera:self?0:.19*aim+.44*followThrough+contact*.45*power,contact,
    orbit:self?0:motion.orbit*(aim-.67*followThrough),bank:self?0:(contact-second*.45)*motion.orbit,
    look:self?0:followThrough*.61+contact*.26,firstCut,secondCut,cutRecoil,lateral,landing,otterWater
  };
}

const packetCount=48;
const waveSteps=38;
const waterSides=12;

function ribbon(parent) {
  const geom=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(waveSteps*6),3).setUsage(T.DynamicDrawUsage);
  const uv=[],idx=[];
  for(let i=0;i<waveSteps;i++) {
    const t=i/(waveSteps-1),k=i*2;
    uv.push(t,0,t,1);
    if(i+1<waveSteps)idx.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  geom.setAttribute("position",pos);
  geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(idx);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{color:{value:new T.Color()},hot:{value:new T.Color()},strength:{value:0},drift:{value:0},kind:{value:0}},
    vertexShader:"varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`
      varying vec2 q;uniform vec3 color, hot;uniform float strength, drift, kind;
      void main() {
        float edge=1.-smoothstep(.14,.51,abs(q.y-.50));
        float stripe=pow(max(0.,1.0-abs(q.y-.50)*2.0),3.);
        float current=.45+.55*smoothstep(-.52,.68,sin(q.x*36.+sin(q.y*11.)*2.-drift*18.));
        float fade=smoothstep(0.,.28,q.x)*(1.-smoothstep(.89,1.,q.x));
        float etched=pow(max(0.,sin(q.x*65.+abs(q.y-.5)*20.-drift*24.)),3.5);
        float sharp=1.-smoothstep(.05,.22,abs(q.y-.71));
        float flame=sin(q.x*19.+q.y*5.+sin(q.x*42.-drift*31.)*1.4-drift*24.);
        float burning=smoothstep(.06,.70,flame)*.42+.56;
        if(kind>.5&&kind<1.5) {
          edge*=.60+etched*.17+sharp*.43;
          stripe=max(stripe*.76,sharp*.88);
        } else if(kind>1.5) {
          edge*=burning;
          stripe*=.45+etched*.45;
        }
        gl_FragColor=vec4(mix(color,hot,stripe*.92),strength*edge*fade*mix(current,1.,stripe));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geom,mat);
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=5;
  parent.add(mesh);
  return {mesh,pos,uniforms:mat.uniforms};
}

function currentMesh(parent) {
  const geo=new T.BufferGeometry(),uv=[],indices=[];
  const stride=waterSides+1;
  const position=new T.BufferAttribute(new Float32Array(waveSteps*stride*3),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<waveSteps;i++)for(let j=0;j<=waterSides;j++) {
    const k=i*stride+j;uv.push(i/(waveSteps-1),j/waterSides);
    if(i<waveSteps-1&&j<waterSides)indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
  }
  geo.setAttribute("position",position);
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,toneMapped:false,
    uniforms:{flow:{value:0},strength:{value:0}},
    vertexShader:`varying vec2 wave;varying vec3 viewPoint;
      void main(){wave=uv;vec4 v=modelViewMatrix*vec4(position,1.);viewPoint=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 wave;varying vec3 viewPoint;uniform float flow,strength;
      void main(){
        vec3 normal=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
        float rim=pow(1.-clamp(abs(dot(normal,normalize(-viewPoint))),0.,1.),2.2);
        float caustic=sin(wave.x*38.+wave.y*22.+sin(wave.y*25.+wave.x*9.)-flow*43.);
        float ripples=sin(wave.x*59.-wave.y*31.-flow*31.);
        float filaments=pow(max(0.,caustic*.68+ripples*.32),5.);
        float froth=pow(wave.x,5.)*.40+.24*pow(.5+.5*sin(wave.y*38.+wave.x*61.-flow*28.),7.);
        vec3 deep=mix(vec3(.012,.10,.28),vec3(.027,.35,.50),.47+.29*caustic);
        vec3 milk=mix(deep,vec3(.60,.88,.96),.18*rim+clamp(filaments*.68+froth*.56,0.,.8));
        gl_FragColor=vec4(milk,strength*(.63+filaments*.23+rim*.07));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=4;
  parent.add(mesh);
  return {mesh,position};
}

function waterFan(parent) {
  const spokes=28,ribs=7;
  const vertices=new Float32Array(2*spokes*ribs*3);
  const position=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
  const uv=[],indices=[];
  for(let wing=0;wing<2;wing++)for(let i=0;i<spokes;i++)for(let j=0;j<ribs;j++) {
    const k=(wing*spokes+i)*ribs+j;
    uv.push(i/(spokes-1),j/(ribs-1));
    if(i+1<spokes&&j+1<ribs)indices.push(k,k+1,k+ribs,k+1,k+ribs+1,k+ribs);
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",position);shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));shape.setIndex(indices);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    uniforms:{strength:{value:0},age:{value:0}},
    vertexShader:`varying vec2 sheet;varying vec3 viewPoint;
      void main(){sheet=uv;vec4 v=modelViewMatrix*vec4(position,1.);viewPoint=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 sheet;varying vec3 viewPoint;uniform float age,strength;
      void main(){
        float v=sheet.y,u=sheet.x;
        vec3 n=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
        float fresnel=pow(1.-clamp(abs(dot(n,normalize(-viewPoint))),0.,1.),2.1);
        float comb=sin(u*53.+sin(u*19.+age*5.)*1.7+v*9.8);
        float porous=pow(.5+.5*sin(v*60.+u*78.+age*19.),8.)*smoothstep(.54,1.,v);
        float edge=smoothstep(.61,.96,v)*(.32+comb*.24)+fresnel*.39;
        float outflow=1.-smoothstep(.85+comb*.093,1.,v);
        float tips=smoothstep(.015,.22,u)*(1.-smoothstep(.81,1.,u));
        vec3 water=mix(vec3(.017,.18,.36),vec3(.65,.91,.97),clamp(edge+porous*.40,0.,.82));
        gl_FragColor=vec4(water,strength*tips*outflow*(.48+edge*.42));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(shape,material);
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=6;parent.add(mesh);
  return {mesh,draw(after,x,y,z,dx,dz) {
    if(after<0||after>.43)return;
    const open=1-Math.exp(-after*13),radius=.13+open*.96;
    const rise=.15+open*.62,gravity=after*after*3.8;
    for(let wing=0;wing<2;wing++)for(let i=0;i<spokes;i++) {
      const u=i/(spokes-1),swell=Math.sin(u*PI)**.61;
      const side=wing?1:-1,theta=side*(.16+u*1.37);
      const along=Math.cos(theta),across=Math.sin(theta);
      for(let j=0;j<ribs;j++){
        const v=j/(ribs-1),fan=radius*v*(.53+swell*.58);
        const away=fan*(.23-along*.89),toSide=fan*across;
        const crown=v*(rise*(.38+swell*.66)+.085*Math.sin(u*38.4+after*16)*v)-gravity*v;
        position.setXYZ((wing*spokes+i)*ribs+j,x+dx*away-dz*toSide,y+crown,z+dz*away+dx*toSide);
      }
    }
    position.needsUpdate=true;
    mesh.visible=true;
    material.uniforms.age.value=after;
    material.uniforms.strength.value=(1-smooth(.19,.43,after))*smooth(0,.046,after);
  }};
}

function haloMaterial() {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{tint:{value:new T.Color()},power:{value:0},time:{value:0}},
    vertexShader:"varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`
      varying vec2 q;uniform vec3 tint;uniform float power,time;
      void main(){
        vec2 p=q-.5;float r=length(p),a=atan(p.x,p.y);
        float halo=pow(max(0.,1.-2.*r),2.65);
        float rings=(1.-smoothstep(.014,.043,abs(r-.258)))*(.62+.38*sin(a*7.+time*10.));
        float streak=pow(max(.0,cos(a*6.+time*.5)),14.)*(1.-smoothstep(.11,.49,r));
        gl_FragColor=vec4(tint,power*(halo*.77+rings*.26+streak*.32));
        #include <colorspace_fragment>
      }`
  });
}

function circleMaterial() {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{tint:{value:new T.Color()},intensity:{value:0},offset:{value:0}},
    vertexShader:"varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`
      varying vec2 q;uniform vec3 tint;uniform float intensity,offset;
      void main(){
        vec2 p=q-.5;float r=length(p),a=atan(p.y,p.x);
        float rim=1.-smoothstep(.005,.034,abs(r-.425+.009*sin(a*8.+offset)));
        float rivulet=(1.-smoothstep(.007,.026,abs(r-.366)))*(.54+.46*sin(a*14.+offset));
        float ticks=(1.-smoothstep(.025,.059,abs(r-.419)))*pow(max(0.,sin(a*19.+offset*.12)),11.);
        gl_FragColor=vec4(tint,intensity*(rim*.76+rivulet*.45+ticks*.42));
        #include <colorspace_fragment>
      }`
  });
}

function motes(parent) {
  const geom=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(packetCount*3),3).setUsage(T.DynamicDrawUsage);
  const weight=new T.BufferAttribute(new Float32Array(packetCount),1).setUsage(T.DynamicDrawUsage);
  const visible=new T.BufferAttribute(new Float32Array(packetCount),1).setUsage(T.DynamicDrawUsage);
  geom.setAttribute("position",position);
  geom.setAttribute("weight",weight);
  geom.setAttribute("visibleWeight",visible);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{tint:{value:new T.Color()},core:{value:new T.Color()},kind:{value:0}},
    vertexShader:`attribute float weight,visibleWeight;varying float glow;
      void main(){glow=visibleWeight;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(weight*88./max(1.0,-p.z),1.,37.);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float glow;uniform vec3 tint,core;uniform float kind;
      void main(){vec2 q=(gl_PointCoord-.5)*vec2(1.,kind>1.5?.79:1.0);float d=length(q);
      float triangle=(1.-smoothstep(.31,.5,abs(q.x)+abs(q.y)*.75));
      float body=(1.-smoothstep(.22,.49,d));float hot=1.-smoothstep(.016,.24,d);
      gl_FragColor=vec4(mix(tint,core,hot),glow*(kind>.5&&kind<1.5?triangle:body));
      #include <colorspace_fragment>
      }`
  });
  const points=new T.Points(geom,material);
  points.frustumCulled=false;points.visible=false;points.renderOrder=6;
  parent.add(points);
  const rand=seeded(41962);
  const seeds=Array.from({length:packetCount},()=>[rand(),rand(),rand()]);
  return {points,position,weight,visible,seeds,uniforms:material.uniforms};
}

function atlas(element) {
  if (element==="double") return 1;
  if (element==="ember") return 2;
  return 0;
}

function flowerSquall(parent) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute([
    0,0,-.62,-.37,.035,-.13,-.48,.068,.28,-.31,.075,.52,-.10,.041,.56,
    .08,.032,.43,.28,.080,.55,.45,.076,.28,.33,.029,-.15,0,.19,.06
  ],3));
  geometry.setIndex([9,1,0,9,2,1,9,3,2,9,4,3,9,5,4,9,6,5,9,7,6,9,8,7,9,0,8]);
  geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({color:"#fff0e3",roughness:.62,emissive:"#b64a75",
    emissiveIntensity:.28,side:T.DoubleSide});
  const mesh=new T.InstancedMesh(geometry,material,54);
  mesh.visible=false;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);
  const random=seeded(73194);
  const grains=Array.from({length:54},()=>[random(),random(),random()]);
  const petal=new T.Object3D(),shadeA=new T.Color(),shadeB=new T.Color(),shade=new T.Color();
  return {
    clear(){mesh.visible=false;},
    draw(age,contact,source,target,floor,sockets,gale,light) {
      const [tx,ty,tz]=target;
      const distance=Math.hypot(tx-source[0],tz-source[2])||1;
      const nx=(tz-source[2])/distance,nz=(source[0]-tx)/distance;
      shadeA.set(gale?"#d66c9c":"#f7a174");
      shadeB.set(gale?"#fff4e2":"#fff0bb");
      let count=0;
      for(let i=0;i<(light?23:54);i++) {
        const [u,v,w]=grains[i];
        const wing=(i%2?1:-1),angle=i*2.399963;
        const [sx,sy,sz]=(gale?sockets?.[i%2]:null)??source;
        const cast=(gale?.12:.18)+u*.12;
        const after=age-contact-v*.048;
        if(age<cast||after>.65)continue;
        const fade=1-smooth(.26,.65,after);
        if(after>0) {
          const radius=after*(1.54+u*2.92);
          const drift=Math.sin(age*12+w*TAU)*after*.21;
          petal.position.set(tx+Math.cos(angle)*radius+nx*drift,
            Math.max(floor+.055,ty+(v-.40)*.38+after*(w*2.3+.48)-after*after*2.3),
            tz+Math.sin(angle)*radius+nz*drift);
        } else {
          const t=clamp((age-cast)/(contact-cast),0,1),arch=Math.sin(t*PI);
          const roll=angle+wing*t*(gale?8.8:5.2);
          const offset=(gale?wing*1.03:wing*.49)+Math.cos(roll)*(.16+v*.51);
          petal.position.set(blend(sx,tx,t)+nx*arch*offset,
            blend(sy,ty,t)+arch*(.38+Math.sin(roll)*(.19+u*.56)),
            blend(sz,tz,t)+nz*arch*offset);
        }
        const size=(.087+w*.126)*fade*smooth(cast,cast+.085,age);
        petal.rotation.set(angle+age*(4+v*6),v*TAU+age*7*wing,w*TAU+age*5);
        petal.scale.set(size,size,size*(.87+v*.58));
        petal.updateMatrix();
        mesh.setMatrixAt(count,petal.matrix);
        mesh.setColorAt(count,shade.copy(shadeA).lerp(shadeB,v));
        count++;
      }
      mesh.count=count;mesh.visible=count>0;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  };
}

function elementalPieces(parent) {
  const count=44;
  const waterMaterial=new T.MeshPhysicalMaterial({color:"#9addf7",emissive:"#17668c",emissiveIntensity:.22,
    roughness:.13,metalness:.06,clearcoat:.82});
  const emberMaterial=new T.MeshStandardMaterial({color:"#ffc387",emissive:"#ff511a",emissiveIntensity:.91,roughness:.47});
  const options={
    water:new T.InstancedMesh(new T.IcosahedronGeometry(.54,1),waterMaterial,count),
    ember:new T.InstancedMesh(new T.OctahedronGeometry(.52,0),emberMaterial,count)
  };
  for(const mesh of Object.values(options)) {
    mesh.frustumCulled=false;mesh.visible=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(mesh);
  }
  const transform=new T.Object3D(),color=new T.Color(),lighter=new T.Color();
  const up=new T.Vector3(0,1,0),velocity=new T.Vector3();
  const rand=seeded(50116);
  const pattern=Array.from({length:count},()=>[rand(),rand(),rand()]);
  return {
    clear(){for(const mesh of Object.values(options))mesh.visible=false;},
    draw(element,age,first,source,target,floor,light) {
      const mesh=options[element];
      if(!mesh)return;
      const [sx,sy,sz]=source,[tx,ty,tz]=target;
      const water=element==="water";
      const length=Math.hypot(tx-sx,tz-sz)||1,dx=(tx-sx)/length,dz=(tz-sz)/length;
      lighter.set(water?"#f0fbff":"#ffc08e");
      let drawn=0;
      for(let i=0;i<(light?19:count);i++) {
        const [u,v,w]=pattern[i];
        const burst=age-first-.055*u;
        const visibleLife=(water?.44:.61)+w*.17;
        const pre=age-first;
        if(water&&burst<0||pre<-.25||burst>visibleLife)continue;
        const angle=i*2.399;
        const fade=1-smooth(.28,visibleLife,burst);
        const size=(water?.031+v*.061:.037+v*.067)*fade;
        if(water) {
          const fanAngle=(i%2?1:-1)*(.19+u*1.53);
          const drift=.17-Math.cos(fanAngle),splay=Math.sin(fanAngle),speed=1.33+w*2.39;
          const vx=(dx*drift-dz*splay)*speed,vz=(dz*drift+dx*splay)*speed,vy=.57+v*2.03;
          const y=ty+vy*burst-4.72*burst*burst;
          if(y<floor+.022)continue;
          transform.position.set(tx+vx*burst,y+(w-.5)*.065,tz+vz*burst);
          transform.quaternion.setFromUnitVectors(up,velocity.set(vx,vy-burst*9.44,vz).normalize());
        } else if(burst>=0) {
          const flight=burst*(.87+u*2.01);
          const hop=(.38+v*1.59)*burst-1.892*burst*burst;
          transform.position.set(tx+Math.sin(angle)*flight,Math.max(floor+.045,ty+hop+(w-.48)*.43),tz+Math.cos(angle)*flight);
        } else {
          const progress=smooth(-.25,-.002,pre);
          const curl=(.61+u*.37)*Math.sin(progress*PI);
          transform.position.set(blend(sx,tx,progress)+Math.sin(angle+progress*4.)*curl,
            blend(sy,ty,progress)+Math.cos(angle)*curl+Math.sin(progress*PI)*.42,
            blend(sz,tz,progress)+Math.cos(angle+progress*4.)*curl);
        }
        if(!water)transform.rotation.set(angle+age*8.,w*TAU+age*5.,v*TAU+age*6.6);
        transform.scale.set(size,size*(water?1.50+w*.65:1.44),size*(water?.78:1.));
        transform.updateMatrix();
        color.set(water?"#589dd3":"#df662e").lerp(lighter,v*.81);
        mesh.setMatrixAt(drawn,transform.matrix);mesh.setColorAt(drawn,color);drawn++;
      }
      mesh.count=drawn;mesh.visible=drawn>0;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  };
}

export function guardWard(parent) {
  const mesh=new T.Mesh(new T.SphereGeometry(1,48,28),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{tint:{value:new T.Color()},time:{value:0},power:{value:0}},
    vertexShader:`varying vec2 wardUV;varying vec3 surfaceNormal,eye;
      void main(){
        wardUV=uv;vec4 view=modelViewMatrix*vec4(position,1.);
        surfaceNormal=normalize(normalMatrix*normal);eye=normalize(-view.xyz);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec2 wardUV;varying vec3 surfaceNormal,eye;
      uniform vec3 tint;uniform float time,power;
      void main(){
        vec2 uv=wardUV;
        float fresnel=pow(1.-abs(dot(normalize(surfaceNormal),normalize(eye))),3.6);
        float arc=1.-smoothstep(.004,.035,abs(fract(uv.y*4.8-time*.45+uv.x*.22)-.52));
        float panel=pow(abs(sin((uv.x+.5*uv.y)*49.)),22.);
        float pulse=smoothstep(.08,.36,uv.y)*(1.-smoothstep(.76,.96,uv.y));
        gl_FragColor=vec4(tint,mix(.015,.59,fresnel)*power*pulse+arc*panel*power*.23);
        #include <colorspace_fragment>
      }`
  }));
  mesh.visible=false;mesh.renderOrder=4;parent.add(mesh);
  let power=0;
  return {
    hide(){power=0;mesh.visible=false;},
    draw(active,target,floor,radius,tint,frame){
      power=blend(power,Number(active),frame.still?1:Math.min(1,frame.dt*(active?5.6:9.1)));
      mesh.visible=power>.014;
      if(!mesh.visible)return;
      mesh.position.set(target[0],floor+radius*.79,target[2]);
      mesh.scale.set(radius,radius*.94,radius*.78);
      mesh.material.uniforms.tint.value.set(tint);
      mesh.material.uniforms.time.value=frame.still?0:frame.time;
      mesh.material.uniforms.power.value=power;
    }
  };
}

function wardSplinters(parent) {
  const pane=new T.BufferGeometry();
  pane.setAttribute("position",new T.Float32BufferAttribute([-.53,-.22,0, -.20,.52,.018, .28,.43,.016, .61,-.13,0,
    .17,-.55,.021, 0,-.040,.15],3));
  pane.setAttribute("uv",new T.Float32BufferAttribute([0,.27,.30,1,.70,.89,1,.33,.58,0,.50,.50],2));
  pane.setIndex([0,1,5,1,2,5,2,3,5,3,4,5,4,0,5]);pane.computeVertexNormals();
  const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{tint:{value:new T.Color()},glow:{value:0}},
    vertexShader:`varying vec2 plateUV;varying vec3 viewNormal,view;
      void main(){
        mat4 transform=modelViewMatrix*instanceMatrix;
        vec4 p=transform*vec4(position,1.);
        plateUV=uv;viewNormal=normalize(mat3(transform)*normal);view=normalize(-p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform vec3 tint;uniform float glow;varying vec2 plateUV;varying vec3 viewNormal,view;
      void main(){
        vec2 p=plateUV;float glint=pow(1.-abs(dot(normalize(viewNormal),normalize(view))),2.2);
        float crease=1.-smoothstep(.01,.26,abs(p.x-p.y+.20));
        float edge=smoothstep(.30,.58,length(p-.5));
        gl_FragColor=vec4(mix(tint,vec3(.98,.96,.75),glint*.56),glow*(.22+.44*glint+.26*edge+.19*crease));
        #include <colorspace_fragment>
      }`
  });
  const count=34,mesh=new T.InstancedMesh(pane,material,count),pose=new T.Object3D();
  const rand=seeded(710724);
  const scatter=Array.from({length:count},(_,i)=>[i*2.399,(rand()-.50)*1.64,.14+rand()*.26,rand(),rand()-.50]);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=6;parent.add(mesh);
  return {
    clear(){mesh.visible=false;},
    draw(x,y,z,radius,after,tint,light){
      if(after<0||after>.71)return;
      const flight=smooth(0,.66,after);
      mesh.count=light?14:count;
      for(let i=0;i<mesh.count;i++) {
        const [angle,lane,size,rate,roll]=scatter[i];
        const shell=Math.sqrt(Math.max(.10,1-lane*lane))*.67*radius;
        const travel=shell+flight*(.62+rate*1.66);
        pose.position.set(x+Math.cos(angle)*travel,y+radius*(.66+lane*.66)+Math.sin(after*4.8)*(.24+rate*.27)-after*after*.86,
          z+Math.sin(angle)*travel*.78);
        pose.rotation.set(lane*.53+after*(rate-.42)*5.3,PI/2-angle+after*(roll+.21)*3.56,roll+after*(.56+rate)*3.1);
        pose.scale.setScalar(size*(1.-flight*.62));pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      }
      mesh.visible=true;mesh.instanceMatrix.needsUpdate=true;
      material.uniforms.tint.value.copy(tint);
      material.uniforms.glow.value=(1-flight)**1.65;
    }
  };
}

function tideCrest(parent) {
  const width=32,ridge=13;
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  const position=new T.BufferAttribute(new Float32Array(width*ridge*3),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<width;i++)for(let j=0;j<ridge;j++) {
    uv.push(i/(width-1),j/(ridge-1));
    const k=i*ridge+j;
    if(i+1<width&&j+1<ridge)index.push(k,k+1,k+ridge,k+1,k+ridge+1,k+ridge);
  }
  geometry.setAttribute("position",position);geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);
  const material=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,
    uniforms:{clock:{value:0},strength:{value:0},spring:{value:0}},
    vertexShader:`varying vec2 uvCrest;varying vec3 viewPoint;
      void main(){uvCrest=uv;vec4 v=modelViewMatrix*vec4(position,1.);viewPoint=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 uvCrest;varying vec3 viewPoint;uniform float clock,strength,spring;
      void main(){
        float u=uvCrest.x,v=uvCrest.y;
        vec3 n=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
        float facing=clamp(abs(dot(n,normalize(-viewPoint))),0.,1.);
        float current=sin(u*39.+v*21.-clock*21.+sin(u*18.-v*16.)*2.1);
        float glint=pow(max(.0,current),5.)*(.25+.25*cos(v*29.-clock*17.));
        float ragged=.068*sin(u*71.+clock*9.)+.038*sin(u*115.-clock*8.);
        float crest=smoothstep(.65,.88,v+ragged);
        float foam=clamp(crest*(.62+.25*current)+glint,0.,1.);
        vec3 body=mix(vec3(.018,.15,.28),vec3(.039,.45,.53),.45+current*.19+(1.-facing)*.23);
        body=mix(body,vec3(.075,.42,.38),spring*.64);
        vec3 white=mix(vec3(.70,.91,.93),vec3(.70,.99,.86),spring);
        float edge=smoothstep(0.,.23,u)*(1.-smoothstep(.77,1.,u))*smoothstep(0.,.23,v);
        gl_FragColor=vec4(mix(body,white,foam),strength*edge*(.75+.23*foam));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=6;parent.add(mesh);
  return {mesh,draw(origin,target,age,contact,spring=false) {
    const show=(spring?smooth(SPRING_PLANT,SPRING_PLANT+.044,age):smooth(.315,.405,age))*
      (1-smooth(contact+.05,contact+(spring?.23:.29),age));
    if(show<.025)return;
    const progress=spring?smooth(SPRING_PLANT,contact,age):smooth(.302,contact+.03,age);
    const spread=spring?.34+progress*.67:.24+1.35*progress;
    const [sx,sy,sz]=origin,[ex,ey,ez]=target;
    const length=Math.hypot(ex-sx,ez-sz)||1,dx=(ex-sx)/length,dz=(ez-sz)/length;
    const x=blend(sx,ex,progress),z=blend(sz,ez,progress),y=blend(sy,ey,progress);
    for(let i=0;i<width;i++) {
      const u=i/(width-1),side=(2*u-1)*spread;
      const crown=Math.sin(u*PI)**.74*(spring?.70+.30*Math.cos((u-.23)*PI*3.19)**2:1);
      for(let j=0;j<ridge;j++) {
        const v=j/(ridge-1),curl=.49-1.11*Math.sin(v*PI*.96)+v*.19;
        const wake=(curl-(1-crown)*.27)*(.68+progress*.46)*(spring?.64:1);
        const top=(Math.sin(v*PI*.72)*(.58+crown*.94)*(.36+progress*.67)+Math.sin(u*37-age*18)*.12*v*v)*(spring?.49:1);
        position.setXYZ(i*ridge+j,x+dx*wake-dz*side,y+top,z+dz*wake+dx*side);
      }
    }
    position.needsUpdate=true;mesh.visible=true;
    material.uniforms.clock.value=age;material.uniforms.strength.value=show;material.uniforms.spring.value=Number(spring);
  }};
}

function forgeDebris(parent) {
  const cap=46,dustCount=22;
  const sparkMaterial=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const sparks=new T.InstancedMesh(new T.CylinderGeometry(.004,.015,.28,6),sparkMaterial,cap);
  sparks.frustumCulled=false;sparks.visible=false;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);sparks.renderOrder=6;
  const ashGeo=new T.BufferGeometry(),position=new T.Float32BufferAttribute(new Float32Array(dustCount*3),3);
  const dim=new T.Float32BufferAttribute(new Float32Array(dustCount),1);
  ashGeo.setAttribute("position",position);ashGeo.setAttribute("dim",dim);
  const ash=new T.Points(ashGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute float dim;varying float opacity;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);opacity=dim;gl_PointSize=7.+max(0.,(160.-dim*200.)/max(.6,-p.z));gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float opacity;
      void main(){vec2 uv=gl_PointCoord-.5;float r=length(uv);
        float cloud=1.-smoothstep(.08,.5,r+.028*sin(uv.x*24.)*sin(uv.y*22.));
        gl_FragColor=vec4(.64,.41,.27,opacity*cloud);}` }));
  ash.frustumCulled=false;ash.visible=false;ash.renderOrder=5;
  parent.add(ash,sparks);
  const random=seeded(27533),pattern=Array.from({length:cap},()=>[random(),random(),random()]);
  const transform=new T.Object3D(),speed=new T.Vector3(),up=new T.Vector3(0,1,0);
  const hot=new T.Color("#ffd195"),smolder=new T.Color("#d26732"),tone=new T.Color();
  return {
    clear(){ash.visible=sparks.visible=false;},
    draw([x,y,z],after,dx,dz,light){
      if(after<0||after>.68)return;
      const count=light?15:cap;
      let visible=0;
      for(let i=0;i<count;i++) {
        const [u,v,w]=pattern[i],t=after-u*.049,a=i*2.399;
        if(t<0||t>.36+w*.23)continue;
        const f=.55+v*2.8,vx=Math.cos(a)*f+dx*.66,vz=Math.sin(a)*f+dz*.66,vy=.70+w*2.08;
        const py=y+.045+vy*t-4.6*t*t;
        if(py<y+.015)continue;
        transform.position.set(x+vx*t,py,z+vz*t);
        transform.quaternion.setFromUnitVectors(up,speed.set(vx,vy-9.2*t,vz).normalize());
        transform.scale.setScalar((.41+v*.53)*(1-smooth(.25,.56,t)));
        transform.updateMatrix();
        sparks.setMatrixAt(visible,transform.matrix);
        sparks.setColorAt(visible,tone.copy(hot).lerp(smolder,smooth(.09,.43,t)));
        visible++;
      }
      sparks.count=visible;sparks.visible=visible>0;
      sparks.instanceMatrix.needsUpdate=true;
      if(sparks.instanceColor)sparks.instanceColor.needsUpdate=true;
      sparkMaterial.opacity=1-smooth(.23,.64,after);
      if(light)return;
      for(let i=0;i<dustCount;i++) {
        const a=i*2.4,[u,v,w]=pattern[i],t=Math.max(0,after-u*.08),radius=t*(.6+2.1*w);
        position.setXYZ(i,x+Math.cos(a)*radius+dx*t*.46,y+.07+v*t*.91,z+Math.sin(a)*radius+dz*t*.46);
        dim.setX(i,smooth(0,.11,t)*(1-smooth(.16,.58,t))*(.085+v*.056));
      }
      ash.visible=true;position.needsUpdate=dim.needsUpdate=true;
    }
  };
}

function sporeFlight(parent) {
  const count=64,random=seeded(672243);
  const seeds=Array.from({length:count},()=>[random(),random(),random()]);
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({
    color:"#ffffff",emissive:"#766340",emissiveIntensity:.36,roughness:.64
  }),count);
  dust.instanceMatrix.setUsage(T.DynamicDrawUsage);dust.frustumCulled=false;
  const spot=new T.Object3D(),hue=new T.Color(),gold=new T.Color("#f2dc88"),lilac=new T.Color("#c890c2");
  const warm=new T.Color("#ddcd87"),violet=new T.Color("#ad7ac3"),core=new T.Color("#fff5c4");
  const streams=[ribbon(parent),ribbon(parent),ribbon(parent)];
  parent.add(dust);
  let stage="";
  function clear(){
    dust.count=0;dust.visible=false;stage="";
    for(const strand of streams)strand.mesh.visible=false;
  }
  clear();
  function draw(age,contact,sockets,from,to,nx,nz,targetFloor,light) {
    const [x,y,z]=to,wind=.204;
    const flight=contact-wind;
    const after=age-contact;
    let written=0;
    for(let i=0;i<(light?26:count);i++){
      const [u,v,w]=seeds[i],side=i%2?1:-1;
      const source=sockets?.[i%2]??from;
      const swirl=i*2.399963+age*(4.2+w*7);
      const delay=.036+u*.094;
      if(age<delay)continue;
      const approach=(age-wind-v*.079)/(flight-v*.079);
      const t=clamp(approach,0,1),arc=Math.sin(PI*t);
      const orbit=(.19+v*.37)*(1-t)+arc*(.32+w*.51);
      const offset=Math.cos(swirl)*orbit+side*.40*arc;
      const lifted=Math.sin(swirl)*orbit*.53+(v-.24)*arc*.49;
      let px=blend(source[0],x,t)+nx*offset;
      let py=blend(source[1],y,t)+lifted;
      let pz=blend(source[2],z,t)+nz*offset;
      let presence=smooth(delay,delay+.075,age);
      if(after>=0){
        const puff=(.19+v*1.23)*smooth(0,.51,after);
        const bearing=i*2.39996+after*w;
        px=x+Math.cos(bearing)*puff;
        pz=z+Math.sin(bearing)*puff;
        py=Math.max(targetFloor+.14,y+after*(.73+v*1.70)-2.2*after*after+(w-.5)*puff*.72);
        presence*=1-smooth(.25,.62+w*.11,after);
      }
      const size=(.019+w*.031)*presence*(i%5===0?1.45:1);
      if(size<.004)continue;
      spot.position.set(px,py,pz);
      spot.scale.set(size,size*(.82+v*.77),size*.70);
      spot.rotation.set(swirl,age*3+i,swirl*.8);
      spot.updateMatrix();dust.setMatrixAt(written,spot.matrix);
      dust.setColorAt(written++,hue.copy(gold).lerp(lilac,side>0?.18+w*.32:.39+w*.57));
    }
    dust.count=written;dust.visible=written>0;
    dust.instanceMatrix.needsUpdate=true;
    if(dust.instanceColor)dust.instanceColor.needsUpdate=true;
    if(written)stage=after>=0?"contact":age>=wind?"flight":"gather";
    if(light)return;
    const head=smooth(wind,contact,age),tail=smooth(wind+.11,contact+.22,age);
    if(head-tail<=.031)return;
    const fade=smooth(wind,wind+.14,age)*(1-smooth(contact,contact+.22,age));
    for(const [i,strand] of streams.entries()){
      const source=sockets?.[i%2]??from;
      const lane=i===2?.13:i===0?1:-1;
      for(let j=0;j<waveSteps;j++){
        const s=j/(waveSteps-1),t=blend(tail,head,s),bow=Math.sin(PI*t);
        const angle=t*TAU*1.12+age*11.8+i*2.13;
        const shift=bow*(Math.cos(angle)*.54+lane*.53);
        const px=blend(source[0],x,t)+nx*shift,pz=blend(source[2],z,t)+nz*shift;
        const py=blend(source[1],y,t)+bow*(Math.sin(angle)*.42+.23+i*.114);
        const size=Math.sin(PI*s)*(.17+i*.047);
        strand.pos.setXYZ(j*2,px-size*nx*.49,py-size,pz-size*nz*.49);
        strand.pos.setXYZ(j*2+1,px+size*nx*.49,py+size,pz+size*nz*.49);
      }
      strand.pos.needsUpdate=true;strand.mesh.visible=true;
      strand.uniforms.color.value.copy(i===1?violet:warm);
      strand.uniforms.hot.value.copy(core);
      strand.uniforms.kind.value=1;strand.uniforms.strength.value=fade*(i===2?.46:.72);
      strand.uniforms.drift.value=age;
    }
  }
  return {clear,draw,get report(){return {stage,particles:dust.count};}};
}

function waterCharge(parent) {
  const vessel=new T.Group();
  const lens=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{age:{value:0},opacity:{value:0}},
    vertexShader:`varying vec3 vObject;
      varying vec3 vToEye;
      varying vec3 vNormal;
      void main(){
        vec4 at=modelViewMatrix*vec4(position,1.);
        vObject=position;vNormal=normalize(normalMatrix*normal);vToEye=-at.xyz;
        gl_Position=projectionMatrix*at;
      }`,
    fragmentShader:`varying vec3 vObject;
      varying vec3 vToEye;
      varying vec3 vNormal;
      uniform float age;
      uniform float opacity;
      void main(){
        vec3 n=normalize(vNormal),v=normalize(vToEye);
        float edge=pow(1.-max(0.,dot(n,v)),2.35);
        float shine=pow(max(0.,dot(reflect(-normalize(vec3(-.58,.79,.60)),n),v)),32.);
        float phi=atan(vObject.z,vObject.x);
        float stream=sin(13.*vObject.y+phi*2.+1.9*cos(vObject.x*4.+vObject.z*3.)-age*38.);
        float foam=pow(max(0.,stream),6.)*(.23+.77*sin(vObject.x*31.+phi*6.)*.5);
        vec3 deep=mix(vec3(.015,.12,.30),vec3(.082,.47,.67),.5+.5*stream);
        vec3 color=mix(deep,vec3(.61,.93,1.),edge*.68+foam*.29)+shine*vec3(1.,1.,.95);
        gl_FragColor=vec4(color,opacity*clamp(.56+edge*.35+shine*.44,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshPhysicalMaterial({
    color:"#9cddf8",emissive:"#1673a4",emissiveIntensity:.28,roughness:.16,clearcoat:.8
  }),12);
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.frustumCulled=false;
  const point=new T.Object3D();
  lens.renderOrder=4;
  vessel.add(lens,drops);parent.add(vessel);
  vessel.visible=false;
  return {clear(){vessel.visible=false;},draw(age,press,source,alongX,alongZ){
    const strength=smooth(.048,.163,age)*(1-smooth(WATER_RELEASE-.027,WATER_RELEASE+.056,age));
    if(strength<.015)return;
    const radius=(.099+.143*press)*Math.sqrt(strength);
    vessel.position.set(source[0],source[1],source[2]);
    lens.scale.set(radius*1.13,radius*.93,radius);
    lens.material.uniforms.age.value=age;
    lens.material.uniforms.opacity.value=strength;
    for(let i=0;i<drops.count;i++) {
      const spin=i*2.39996+age*(i%2?7.2:10.1);
      const orbit=radius+(.065+i%4*.035)*(1-press*.35);
      const side=Math.cos(spin)*orbit;
      const front=Math.sin(spin*1.3)*orbit*.53;
      const size=(.014+i%3*.0045)*strength;
      point.position.set(alongZ*side+alongX*front,Math.sin(spin)*orbit,alongZ*front-alongX*side);
      point.rotation.set(spin,0,spin-.20);
      point.scale.set(size,size*1.92,size);
      point.updateMatrix();
      drops.setMatrixAt(i,point.matrix);
    }
    drops.instanceMatrix.needsUpdate=true;
    vessel.visible=true;
  },get visible(){return vessel.visible;}};
}

export function battleSpectacle(parent) {
  const arrows=Array.from({length:4},()=>ribbon(parent));
  const current=currentMesh(parent);
  const gathering=waterCharge(parent);
  const spores=sporeFlight(parent);
  const cuts=leafCuts(parent);
  const splash=waterFan(parent);
  const breaker=tideCrest(parent);
  const fragments=elementalPieces(parent);
  const blossoms=flowerSquall(parent);
  const brokenWard=wardSplinters(parent);
  const ironDust=forgeDebris(parent);
  const floor=Array.from({length:3},()=>{
    const disk=new T.Mesh(new T.PlaneGeometry(1,1),circleMaterial());
    disk.rotation.x=-PI/2;disk.visible=false;disk.renderOrder=5;
    parent.add(disk);
    return disk;
  });
  const halo=new T.Mesh(new T.PlaneGeometry(1,1),haloMaterial());
  halo.visible=false;halo.renderOrder=7;
  parent.add(halo);
  const dots=motes(parent);
  const tower=new T.PointLight("#ffffff",0,7,1.8);
  parent.add(tower);
  const color=new T.Color(),core=new T.Color(),rim=new T.Color(),aim=new T.Vector3();
  let lastGroundStrike,groundCenter,lastTide,waveOrigin,lastWater,releasedAt,springStage="",waterStage="";
  function clear(){
    for(const arrow of arrows)arrow.mesh.visible=false;
    for(const surface of floor)surface.visible=false;
    halo.visible=dots.points.visible=current.mesh.visible=splash.mesh.visible=breaker.mesh.visible=false;
    gathering.clear();
    spores.clear();
    cuts.clear();
    fragments.clear();
    blossoms.clear();
    brokenWard.clear();
    ironDust.clear();
    springStage=waterStage="";
    tower.intensity=0;
  }

  function draw(fx,pose,source,target,sourceFloor,targetFloor,camera,{still,light,wardRadius,contactAnchored,sockets,strikeGround}) {
    clear();
    if(!pose.live||!fx)return;
    const {age,element,charge,contact}=pose;
    const style=styles[element]??styles.hit;
    const liquid=element==="water",leaves=element==="double",fire=element==="ember",slam=element==="forgeSlam",tide=element==="tideSweep";
    const lantern=element==="lanternGust";
    const spring=element==="springStep";
    const gale=element==="petalGale",bloom=element==="gardenBloom",spore=element==="sporeGust";
    const groundStrike=slam||spring;
    const flameWake=fire&&sockets?.length;
    const self=["heal","recruit","stanceShift"].includes(element);
    const pawCast=liquid&&sockets?.length===2&&!still;
    if(pawCast){
      if(lastWater!==fx){lastWater=fx;releasedAt=null;}
      if(age>=WATER_RELEASE&&!releasedAt)releasedAt=source;
      waterStage=age<WATER_RELEASE?"gather":age<style.contact?"flight":age<style.contact+.35?"contact":"";
    }
    const [sx,sy,sz]=pawCast&&releasedAt?releasedAt:source;
    let [ex,ey,ez]=target;
    if(self)[ex,ey,ez]=source;
    color.set(fx.element||["water","double","ember","heal"].includes(element)?style.tint:fx.color||style.tint);
    core.set(style.core);rim.set(style.rim);
    const distance=Math.hypot(ex-sx,ez-sz)||1;
    const perpendicularX=(ez-sz)/distance,perpendicularZ=-(ex-sx)/distance;
    if(pawCast&&!light) {
      const cup=pose.otterWater?.cup??0;
      gathering.draw(age,Math.max(cup,charge*.72),source,-perpendicularZ,perpendicularX);
      const stream=smooth(.058,.158,age)*(1-smooth(.234,.311,age));
      for(let i=0;i<2&&stream>.025;i++){
        const arrow=arrows[i],hand=sockets[i],side=i?1:-1;
        for(let j=0;j<waveSteps;j++){
          const t=j/(waveSteps-1),arch=Math.sin(t*PI);
          const swing=arch*(.074+side*.14*Math.cos(t*3.8-age*13.5))*stream;
          const width=arch*.051*(1+.33*Math.sin(t*7.-age*28.));
          const x=blend(hand[0],source[0],t)+perpendicularX*swing;
          const y=blend(hand[1],source[1],t)+side*arch*.14;
          const z=blend(hand[2],source[2],t)+perpendicularZ*swing;
          arrow.pos.setXYZ(j*2,x,y-width,z);
          arrow.pos.setXYZ(j*2+1,x+perpendicularX*width*.70,y+width,z+perpendicularZ*width*.70);
        }
        arrow.mesh.visible=true;arrow.pos.needsUpdate=true;
        arrow.uniforms.color.value.copy(color);arrow.uniforms.hot.value.copy(core);
        arrow.uniforms.kind.value=0;arrow.uniforms.strength.value=stream*.96;arrow.uniforms.drift.value=age;
      }
    }
    if(liquid&&!contactAnchored) {
      ex=blend(ex,sx,.13);ey=blend(ey,sy,.13);ez=blend(ez,sz,.13);
    }
    const first=style.contact,after=age-first, follow=style.follow??first;
    if(leaves&&!still)cuts.draw(fx,age,first,follow,source,[ex,ey,ez],targetFloor,sockets,light);
    if(spore&&!still)spores.draw(age,first,sockets,source,[ex,ey,ez],perpendicularX,perpendicularZ,targetFloor,light);
    if(groundStrike&&lastGroundStrike!==fx){lastGroundStrike=fx;groundCenter=null;}
    const groundAfter=age-(spring?SPRING_PLANT:first);
    if(groundStrike&&groundAfter>=0&&!groundCenter)groundCenter=strikeGround??[ex,targetFloor+.040,ez];
    if(slam&&groundCenter&&!still)ironDust.draw(groundCenter,after,-perpendicularZ,perpendicularX,light);
    if(spring&&!still){
      springStage=age<SPRING_PLANT?"gather":age<first?"surge":after<.41?"contact":"";
      if(groundCenter){
        breaker.draw(groundCenter,[ex,targetFloor+.07,ez],age,first,true);
        const [x,y,z]=after<0?groundCenter:[ex,targetFloor,ez];
        const burstClock=after<0?SPRING_PLANT:first;
        if(!light)splash.draw(age-burstClock,x,y+.20,z,-perpendicularZ,perpendicularX);
        fragments.draw("water",age,burstClock,source,[x,y+.27,z],y,light);
      }
    }
    if(tide&&lastTide!==fx){lastTide=fx;waveOrigin=null;}
    if(tide&&!still) {
      const left=sockets?.[0]??source,right=sockets?.[1]??source;
      const gathered=[(left[0]+right[0])*.5,(left[1]+right[1])*.5,(left[2]+right[2])*.5];
      if(age>=.302&&!waveOrigin)waveOrigin=[gathered[0],sourceFloor+.062,gathered[2]];
      if(waveOrigin)breaker.draw(waveOrigin,[ex,targetFloor+.068,ez],age,first);
      if(!light)splash.draw(after,ex,Math.min(ey,targetFloor+.96),ez,-perpendicularZ,perpendicularX);
      if(age<.38)for(let i=0;i<2;i++) {
        const arrow=arrows[i],from=i?right:left;
        const strength=smooth(.065,.230,age)*(1-smooth(.31,.38,age));
        if(strength<.025)continue;
        for(let j=0;j<waveSteps;j++) {
          const u=j/(waveSteps-1),arc=Math.sin(u*PI),sway=arc*Math.sin(age*21+u*4+i*PI)*.12;
          const x=blend(from[0],gathered[0],u)+perpendicularX*sway;
          const z=blend(from[2],gathered[2],u)+perpendicularZ*sway;
          const y=blend(from[1],gathered[1],u)+arc*.31,edge=arc*.104;
          arrow.pos.setXYZ(j*2,x,y-edge,z);
          arrow.pos.setXYZ(j*2+1,x,y+edge,z);
        }
        arrow.pos.needsUpdate=true;arrow.mesh.visible=true;
        arrow.uniforms.color.value.copy(color);arrow.uniforms.hot.value.copy(core);
        arrow.uniforms.kind.value=0;arrow.uniforms.drift.value=age;arrow.uniforms.strength.value=strength*.64;
      }
    }
    if(!still&&element!=="miss"){
      if(gale||bloom)blossoms.draw(age,first,source,[ex,ey,ez],targetFloor,sockets,gale,light);
      if(!spring)fragments.draw(tide?"water":element,age,first,source,[ex,tide?Math.min(ey,targetFloor+.98):ey,ez],targetFloor,light);
      if(element==="break")brokenWard.draw(ex,targetFloor,ez,wardRadius,after,color,light);
      if(liquid&&!light){
        const launch=smooth(pawCast?WATER_RELEASE:.14,first,age),trailing=smooth(pawCast?.36:.34,first+.285,age);
        splash.draw(after,ex,ey,ez,-perpendicularZ,perpendicularX);
        if(launch-trailing>.006) {
          current.mesh.visible=true;
          for(let i=0;i<waveSteps;i++) {
            const t=i/(waveSteps-1),p=blend(trailing,launch,t);
            const arc=Math.sin(p*PI),sway=Math.sin(p*5.1)*arc*(pawCast?.57:.36);
            const x=blend(sx,ex,p)+perpendicularX*sway, z=blend(sz,ez,p)+perpendicularZ*sway;
            const y=blend(sy,ey,p)+arc*(pawCast?.66:.52);
            const width=(.038+(pawCast?.27:.22)*Math.sin(t*PI*.86))*(.64+.36*launch)*smooth(0,.19,p)+.021;
            for(let j=0;j<=waterSides;j++) {
              const a=j/waterSides*TAU;
              const radius=width*(1.+.18*Math.sin(a*3.+p*28.-age*25.)+(pawCast?.12:0)*Math.sin(a*2.+p*14.));
              const side=Math.cos(a)*radius;
              current.position.setXYZ(i*(waterSides+1)+j,x+perpendicularX*side,y+Math.sin(a)*radius*.80,z+perpendicularZ*side);
            }
          }
          current.position.needsUpdate=true;
          current.mesh.material.uniforms.flow.value=age;
          current.mesh.material.uniforms.strength.value=1-smooth(.075,.25,after);
        }
      }
      const n=groundStrike||tide||spore||leaves?0:light?2:liquid?0:flameWake?3:4;
      for(let i=0;i<n;i++) {
        const arrow=arrows[i];
        arrow.uniforms.kind.value=lantern||gale||bloom?1:fire?2:0;
        if(flameWake) {
          const drive=smooth(.16,.31,age)*(1-smooth(first+.05,first+.34,age));
          if(drive<.026)continue;
          const [tipX,tipY,tipZ]=sockets[0],lane=i-1;
          const length=(.64+drive*1.38)*(i===1?1:.79);
          for(let j=0;j<waveSteps;j++) {
            const t=j/(waveSteps-1),bent=t*t;
            const billow=Math.sin(t*8.1-age*22+i*.61)*t*.19;
            const side=lane*t*(.27+bent*.41)+billow;
            const x=tipX+perpendicularZ*length*t+perpendicularX*side;
            const z=tipZ-perpendicularX*length*t+perpendicularZ*side;
            const y=Math.max(sourceFloor+.17,tipY-.06-t*(.47+lane*.22)-bent*.30+billow*.31);
            const edge=Math.sin(t*PI)**.61*(i===1?.33:.22)*drive;
            arrow.pos.setXYZ(j*2,x-perpendicularX*edge*.65,y-edge,z-perpendicularZ*edge*.65);
            arrow.pos.setXYZ(j*2+1,x+perpendicularX*edge*.65,y+edge,z+perpendicularZ*edge*.65);
          }
          arrow.pos.needsUpdate=true;arrow.mesh.visible=true;
          arrow.uniforms.color.value.copy(i===1?color:rim);
          arrow.uniforms.hot.value.copy(core);
          arrow.uniforms.strength.value=drive*(i===1?.98:.77);
          arrow.uniforms.drift.value=age;
          continue;
        }
        const end=first;
        const swing=lantern||gale?(sockets?.[i%2]??source):source;
        const cast=lantern||gale?.25+i*.017:end*.43+i*.014,travel=end-cast;
        const head=clamp((age-cast)/travel,0,1.08);
        const tail=clamp((age-cast-.20)/travel,0,1.08);
        const fade=1-smooth(end+.036,end+.23,age);
        const projectile=element!=="glassFall"&&element!=="inkWave"&&!self;
        const spray=liquid&&after>=i*.013&&after<.39;
        arrow.mesh.visible=spray||projectile&&head-tail>.032&&fade>.02;
        if(!arrow.mesh.visible)continue;
        if(spray) {
          const wave=smooth(i*.013,.39,after),flare=1-Math.exp(-5.1*wave);
          const angle=Math.atan2(perpendicularX,-perpendicularZ)+(i?1:-1)*1.84;
          for(let j=0;j<waveSteps;j++) {
            const t=j/(waveSteps-1),a=angle+(t-.40)*1.48;
            const spread=(.10+flare*1.04)*(.64+t*.45);
            const x=ex+Math.cos(a)*spread,z=ez+Math.sin(a)*spread;
            const ridge=.10+(.43+flare*.17)*Math.sin(t*PI)-wave*.42;
            const y=Math.max(targetFloor+.085,ey+ridge-(i%2)*.42),edge=(1.0-wave)*.15*Math.sin(t*PI);
            arrow.pos.setXYZ(j*2,x,y-edge,z);
            arrow.pos.setXYZ(j*2+1,x+Math.cos(a)*edge*.85,y+edge,z+Math.sin(a)*edge*.85);
          }
          arrow.pos.needsUpdate=true;
          arrow.uniforms.color.value.copy(i%2?rim:color);
          arrow.uniforms.hot.value.copy(core);
          arrow.uniforms.strength.value=(1-wave)**1.42*.49;
          arrow.uniforms.drift.value=age;
          continue;
        }
        for(let j=0;j<waveSteps;j++) {
          const t=j/(waveSteps-1),f=blend(tail,head,t),path=clamp(f,0,1);
          const arc=Math.sin(path*PI);
          const bend=gale?arc*(i%2?-1.35:1.51)*Math.cos(path*PI*.73):lantern?arc*(i%2?-.83:.99):
            Math.sin(path*TAU*.85+i*.92)*arc*(liquid?.52:.35);
          const width=Math.sin(t*PI)**.70*(i<2?.24:.11)*(liquid?1.62:fire?1.12:lantern||gale?1.53:.84);
          const lift=arc*(gale?1.25-i*.29:lantern?.90:fire?.91:liquid?.39:.48);
          const x=blend(swing[0],ex,path)+perpendicularX*bend,z=blend(swing[2],ez,path)+perpendicularZ*bend;
          const y=blend(swing[1],ey,path)+lift+(i-1.5)*.056;
          arrow.pos.setXYZ(j*2,x-perpendicularX*width*.43,y-width,z-perpendicularZ*width*.43);
          arrow.pos.setXYZ(j*2+1,x+perpendicularX*width*.43,y+width,z+perpendicularZ*width*.43);
        }
        arrow.pos.needsUpdate=true;
        arrow.uniforms.color.value.copy((lantern||gale?i%2===1:i%3===2)?rim:color);
        arrow.uniforms.hot.value.copy(core);
        arrow.uniforms.strength.value=fade*(liquid?.67:i<2?.92:.54);
        arrow.uniforms.drift.value=age;
      }
    }
    for(let i=0;i<floor.length;i++) {
      const lag=(element==="double"&&i===2?follow-first:0)+i*.065;
      const progress=clamp((after-lag)/(.54+i*.05),0,1);
      const ring=floor[i];
      ring.visible=element!=="miss"&&(after>lag&&progress<1||i===0&&charge>.12&&!still);
      if(!ring.visible)continue;
      const charging=after<0;
      const width=charging?1.03+charge*.76:.76+progress*(tide?4.16:liquid?3.28:groundStrike?4.91:2.95);
      const floorCenter=groundStrike&&!charging&&groundCenter?groundCenter:charging?[sx,sourceFloor,sz]:[ex,targetFloor,ez];
      ring.position.set(floorCenter[0],floorCenter[1]+.048+i*.012,floorCenter[2]);
      ring.scale.setScalar(width);
      ring.material.uniforms.tint.value.copy(i%2?rim:color);
      ring.material.uniforms.intensity.value=charging?charge*.37:(1-progress)**1.44*(still?.55:liquid?.46:.82);
      ring.material.uniforms.offset.value=age*3.2+i*.81;
    }
    const peak=Math.max(contact,style.follow?beat(age,style.follow-.015,style.follow+.18):0);
    halo.visible=peak>.025&&element!=="miss"&&!still&&!liquid&&!groundStrike&&!tide;
    if(halo.visible) {
      halo.position.set(ex,ey,ez);
      halo.quaternion.copy(camera.quaternion);
      halo.scale.setScalar(1.21+peak*.83);
      halo.material.uniforms.tint.value.copy(core).lerp(color,.26);
      halo.material.uniforms.power.value=peak*(leaves?.24:light?.39:spore?.38:flameWake?.51:.67);
      halo.material.uniforms.time.value=age;
    }
    if(!still&&element!=="miss"){
      dots.points.visible=true;
      dots.uniforms.tint.value.copy(color);
      dots.uniforms.core.value.copy(core);
      dots.uniforms.kind.value=atlas(element);
      for(let i=0;i<packetCount;i++) {
        const [u,v,w]=dots.seeds[i],a=i*2.399,uLag=u*.10;
        let px,py,pz,alpha,weight;
        if(age<first) {
          const t=clamp((age-uLag)/(first*.87),0,1),scatter=(1-t)*(.44+v*.53);
          const found=age>=uLag&&i<(light?15:27);
          px=sx+Math.cos(a+t*3.5)*scatter;py=sy+Math.sin(a+t*4.2)*scatter*.68;pz=sz+Math.sin(a+t*3.5)*scatter;
          if(element==="glassFall") {px=ex+Math.cos(a)*scatter*1.25;py=ey+2.9*(1-t)+u*.65;pz=ez+Math.sin(a)*scatter;}
          alpha=found?Math.sin(t*PI)*.62:0;
          weight=.30+v*.77;
        } else {
          const second=element==="double"&&i%2;
          const local=age-(second?follow:first)-uLag*.62;
          const life=.39+v*.27,t=clamp(local/life,0,1);
          const spread=t*(.57+v*1.63), bounce=element==="water"?1.51:element==="ember"?.91:.98;
          px=ex+Math.cos(a)*spread;
          py=Math.max(targetFloor+.06,ey+(bounce*t-(bounce+.44)*t*t)*(1.31+w*.69)+(v-.38)*.28);
          pz=ez+Math.sin(a)*spread*.80;
          alpha=!groundStrike&&local>0&&local<life&&i<(light?25:packetCount)?(1-t)**1.65*(liquid||tide?.22:.88):0;
          weight=(.48+w*.74)*(1-.56*t);
        }
        dots.position.setXYZ(i,px,py,pz);dots.weight.setX(i,weight);dots.visible.setX(i,alpha);
      }
      dots.position.needsUpdate=dots.weight.needsUpdate=dots.visible.needsUpdate=true;
      aim.set(ex,ey+.21,ez);
      if(after<0)aim.set(sx,sy,sz);
      else if(liquid)aim.set(ex+perpendicularZ*.67,ey+.38,ez-perpendicularX*.67);
      else if(groundStrike&&groundCenter)aim.set(groundCenter[0],groundCenter[1]+(spring?.74:.45),groundCenter[2]);
      tower.position.copy(aim);
      tower.color.copy(color);
      tower.intensity=liquid||tide||spring||spore||leaves?peak*(light?5:11)+charge*8:
        peak*(light?20:lantern?30:flameWake?42:slam?38:74)+charge*(light?9:26);
    }
  }
  return {draw,clear,get waterGathering(){return gathering.visible;},
    get waterCast(){return {stage:waterStage,stream:current.mesh.visible};},get sporeGust(){return spores.report;},
    get leafCuts(){return cuts.report;},get springStep(){return {stage:springStage,wave:breaker.mesh.visible&&springStage!==""};}};
}
