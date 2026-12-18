import * as T from "three";
import { PI, TAU, blend, clamp, smooth } from "./visual.mjs";

const theaters={
  gForest:      {form:"spores",   title:"canopy",    colors:["#f5db9e","#cfa3e1","#aee0b0"],length:1.12},
  gForge:       {form:"forge",    title:"hammer",    colors:["#ffc177","#ff8542","#fdf0b7"],length:1.17},
  gPier:        {form:"surf",     title:"tide",      colors:["#a6f7ed","#4db9d5","#f9f9e4"],length:1.14},
  gMarket:      {form:"lanterns", title:"lantern",   colors:["#ffc178","#f6a8cd","#fff4c7"],length:1.32},
  gValley:      {form:"springs",  title:"bounding",  colors:["#9bc4e7","#bcfff1","#e1dcaa"],length:1.15},
  gGarden:      {form:"petals",   title:"flourish",  colors:["#fa9bbc","#eca2d3","#ffddaf"],length:1.26},
  gCastle:      {form:"moons",    title:"procession",colors:["#a2a5f0","#fff1c9","#98deee"],length:1.19},
  gRidge:       {form:"wind",     title:"gust",      colors:["#f6e5ab","#a4d6de","#dcc7a0"],length:1.17},
  gJangyard:    {form:"pottery",  title:"spiral",    colors:["#de9373","#f6d593","#b6aedd"],length:1.21},
  gObservatory: {form:"stars",    title:"orbit",     colors:["#b4d8ff","#fff4cf","#a4ece3"],length:1.46}
};

const secondForms={
  gForest:{shape:"crown",colors:["#d39dee","#9fdaad","#ffdaa3"]},
  gForge:{shape:"anvil",colors:["#ffad60","#f5593f","#fff1b9"]},
  gPier:{shape:"cage",colors:["#b9fff2","#2aabda","#a9caff"]},
  gMarket:{shape:"drift",colors:["#ffbf91","#d790df","#fff2ad"]},
  gValley:{shape:"fountains",colors:["#99ffde","#8edaff","#fff0b2"]},
  gGarden:{shape:"vortex",colors:["#ff9ad1","#f1bad8","#ffdb9d"]},
  gCastle:{shape:"eclipse",colors:["#e8d8ff","#a19bef","#fff1b5"]},
  gRidge:{shape:"cyclone",colors:["#ffe59d","#d3fff6","#efb688"]},
  gJangyard:{shape:"rupture",colors:["#f6aa7a","#d27c84","#fddeaa"]},
  gObservatory:{shape:"cross",colors:["#a9d9ff","#d7caff","#ffefa4"]}
};

const crest=(age,a,b)=>Math.sin(clamp((age-a)/(b-a),0,1)*PI);

export function guardianOpening(id,age){
  const theme=theaters[id];
  if(!theme||age<0||age>=theme.length)return null;
  const t=age/theme.length,rest=1-smooth(.42,.98,t);
  const last=crest(t,.39,.95);
  let move=0,side=0,lift=0,turn=0,bank=0,bow=0,display=0,step=0;
  switch(theme.form){
    case "spores":lift=crest(t,0,.63)*.13;display=crest(t,.05,.86);bow=last*.23;step=last*.33;break;
    case "forge":move=-rest*.80;bow=crest(t,.10,.64)*.44-last*.24;step=crest(t,.31,.76)*.90;lift=crest(t,.15,.51)*.14;break;
    case "surf":side=.98*rest;lift=crest(t,.06,.58)*.42;turn=-rest*.52;bank=last*.25;display=crest(t,.26,.86);break;
    case "lanterns":move=-rest*.80;side=-rest*.79;lift=(1-smooth(.08,.84,t))*1.05;turn=rest*.55;bank=-crest(t,.07,.81)*.54;display=.68*rest+last*.25;break;
    case "springs":move=-rest*1.27;lift=crest(t,.02,.40)*.66+crest(t,.44,.78)*.26;bow=-last*.24;step=crest(t,.40,.83);break;
    case "petals":side=rest*.89;lift=crest(t,0,.75)*.78;turn=rest*1.14;bank=crest(t,.10,.78)*.45;display=crest(t,.10,.94);break;
    case "moons":move=-rest*.81;turn=-rest*.71;bow=-last*.24;step=.56*crest(t,0,.42)+.53*crest(t,.45,.85);break;
    case "wind":move=-rest*.88;side=-rest*.81;lift=crest(t,.18,.54)*.36;turn=-rest*.61;bow=last*.33;step=last*.79;break;
    case "pottery":side=rest*.71;turn=rest*1.37;bow=crest(t,.11,.48)*.29;bank=-last*.34;display=last*.64;break;
    case "stars":move=-rest*.38;lift=(1-smooth(.073,.89,t))*.93;turn=rest*.78;bow=-last*.15;display=crest(t,.02,.92);break;
  }
  return {form:theme.form,name:theme.title,t,move,side,lift,turn,bank,bow,display,step,
    camera:rest*.32+last*.15};
}

const grains=[new T.IcosahedronGeometry(1,0),new T.OctahedronGeometry(1),new T.TetrahedronGeometry(1)];
const spark=new T.MeshBasicMaterial({color:"#ffffff",toneMapped:false,transparent:true,opacity:.91,depthWrite:false});
const maxGrains=88,links=24;

function rail(parent){
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array((links+1)*6),3).setUsage(T.DynamicDrawUsage);
  const uv=[],indices=[];
  for(let i=0;i<=links;i++){
    uv.push(i/links,0,i/links,1);
    if(i<links){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
  }
  geometry.setAttribute("position",positions);geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms:{ink:{value:new T.Color()},visibility:{value:0},time:{value:0}},
    transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:"varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform vec3 ink;uniform float visibility,time;varying vec2 st;void main(){float spine=pow(1.-abs(2.*st.y-1.),2.6);float edge=smoothstep(0.,.14,st.x)*(1.-smoothstep(.79,1.,st.x));float weave=.72+.28*sin(st.x*34.-time*16.+abs(2.*st.y-1.)*5.);gl_FragColor=vec4(ink*(.68+spine*1.19),visibility*edge*(.14+spine*.67)*weave);}\n"
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=4;
  parent.add(mesh);
  return {mesh,positions,uniforms:material.uniforms};
}

function swarm(parent,geometry){
  const mesh=new T.InstancedMesh(geometry,spark,maxGrains);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=4;
  parent.add(mesh);
  return mesh;
}

function coordinates(form,u,spin,seed,t,travel,range){
  const a=spin+t*TAU,side=seed>.5?1:-1;
  switch(form){
    case "spores":
      return [range*travel+Math.cos(a)*(.62+t*1.26),.22+u*.93+t*.62,Math.sin(a)*(.31+t*.92)];
    case "forge":
      return [range*travel+u*t*1.48,Math.max(.039,Math.sin(PI*t)*(.19+u*.69)),Math.sin(spin)*t*(.56+u*1.45)];
    case "surf":
      return [range*travel+.86*(u-.46),.19+Math.sin(spin)*.20+(.16+seed*.63)*Math.sin(t*PI),side*(.38+u*.88)*(1-t*.28)];
    case "lanterns":
      return [range*travel+Math.cos(a*.76)*(.66+u*.44),.57+Math.sin(a*.74)*.51+u*.51,Math.sin(a*.79)*(.89+u*.57)];
    case "springs": {
      const step=Math.floor(travel*7)/6;
      return [range*step+Math.cos(a)*.32,.12+Math.sin(PI*(travel*7%1))*(.88+u*.81),Math.sin(a)*(.33+u*.32)];
    }
    case "petals":
      return [range*travel+Math.cos(a*1.24)*(.35+u*.62),.32+u*.89+Math.sin(a*.82)*.36,Math.sin(a*1.24)*(.56+u*.72)];
    case "moons":
      return [range*travel+Math.cos(spin)*t*.64,.29+(1-t)**1.9*(.87+u*.90),side*(.83-u*.69)];
    case "wind":
      return [range*travel+Math.cos(a*.65)*.57,.31+u*.67+Math.sin(a)*.19,Math.sin(a*.78)*(1.07-u*.35)];
    case "pottery":
      return [range*travel+Math.cos(a)*(.24+t*.94),Math.sin(PI*t)*(.58+u*1.12)+.13,Math.sin(a)*(.37+t*1.13)];
    case "stars":
      return [range*(.45+travel*.64)+Math.cos(spin)*(.29+u*.95),.036+(1-t)**2.2*(1.32+u*2.2),Math.sin(spin)*(.39+u*.91)];
    default:return [0,0,0];
  }
}

function ribbonPoint(form,u,layer,age,range,course,casterFloor,targetFloor){
  const side=layer%2===0?-1:1,phase=age*7-u*5;
  const stream=clamp(course+(u-.55)*.42,0,1.1)*range;
  switch(form){
    case "spores":return [stream,.44+Math.sin(u*PI)*.45+layer*.12,side*Math.sin(u*3.6-age*6)*(.41+u*.82)];
    case "forge":return [range*course+Math.cos(u*TAU)*(.27+age*1.64+layer*.39),.054+Math.sin(u*PI)*.094,Math.sin(u*TAU)*(.28+age*1.13+layer*.32)];
    case "surf":return [stream+.32*Math.sin(u*PI),Math.sin(u*PI)*(.59+layer*.16)+.23,side*(.21+u*1.11)];
    case "lanterns":return [stream,.52+Math.sin(u*TAU+age*6)*.48+(layer-1)*.18,Math.cos(u*TAU+age*7+side)*(.43+u*.65)];
    case "springs":return [stream,.09+Math.abs(Math.sin(layer*1.12+u*PI*2))*.51,side*Math.sin(u*PI)*.79];
    case "petals":return [stream,.85+Math.sin(phase+layer*1.46)*.43,Math.cos(phase+layer*1.56)*(.33+.95*u)];
    case "moons":return [stream-.24,1.16+Math.sin((u-.11)*PI)*1.32-(u*.68),side*(.19+(.87-.54*u)*Math.sin(u*PI))];
    case "wind":return [stream,.37+.68*Math.sin(phase+layer)*Math.sin(u*PI),Math.sin(phase+layer*1.47)*(.32+.95*u)];
    case "pottery":return [range*(course-.22)+Math.cos(u*TAU+phase)*(.39+age*.65),.15+u*.99,Math.sin(u*TAU+phase)*(.43+age*.90+layer*.14)];
    case "stars":{
      const constellation=[[-.87,1.66],[0,.94],[.53,1.74],[.98,.88],[.21,.26],[-.45,.72]];
      const i=Math.min(constellation.length-2,Math.floor(u*(constellation.length-1))),g=u*(constellation.length-1)-i;
      return [range*(layer*.14+course*.77)+blend(constellation[i][0],constellation[i+1][0],g)*.7,
        blend(constellation[i][1],constellation[i+1][1],g)*(1.12-age*.73)+.12,
        -1.05+u*2.10+side*layer*.22];
    }
    default:return [range*u,blend(casterFloor,targetFloor,u),0];
  }
}

function phaseRibbon(style,u,lane,t,range,course,point) {
  const direction=lane%2?1:-1,remaining=1-course;
  const angle=u*TAU+t*6+lane*.92;
  switch(style){
    case "crown":return [range*course+.84*Math.cos(angle),.32+(u+remaining)*.68,1.13*Math.sin(angle)*(.45+course*.88)];
    case "anvil":return [range*(course-.19+lane*.09)+u*1.22,.11+.64*Math.sin(u*PI)**2,.92*direction*(1-u)];
    case "cage":return [range*course+.76*Math.cos(angle),.17+Math.sin(u*PI)*(1.04+lane*.17),direction*(.91+u*.29)+Math.sin(angle)*.47];
    case "drift":return [point[0]+.51*Math.sin(angle),.24+(1-u)*(1.19+lane*.20),1.17*Math.cos(angle)*(.48+u*.54)];
    case "fountains":return [range*(course-.29+lane*.13)+.61*Math.cos(u*PI),.14+(1-remaining*.69)*Math.sin(u*PI)*(1.45+lane*.11),direction*.66*Math.sin(u*TAU)];
    case "vortex":return [point[0]+Math.cos(angle)*.37,.20+u*(1.12+lane*.20),Math.sin(angle)*(.93+u*.55)];
    case "eclipse":return [range*course+direction*Math.cos(u*PI)*1.25,.36+Math.sin(u*PI)*(1.65-.19*lane),direction*Math.cos(u*PI)*1.22];
    case "cyclone":return [range*course+.72*Math.cos(angle),.11+u*(.89+lane*.16),1.13*Math.sin(angle)*(.52+u*.55)];
    case "rupture":return [range*(course-.13)+.92*Math.cos(angle),.12+Math.sin(u*PI)*(.84+.14*lane),1.12*Math.sin(angle)*(.56+u*.48)];
    case "cross":return [range*course+(u-.57)*(2.83+.19*lane),.26+(1-u)*(2.19+lane*.22),direction*(u-.48)*(2.26+lane*.13)];
    default:return point;
  }
}

export function guardianTheater(parent){
  const trails=Array.from({length:4},()=>rail(parent));
  const flares=grains.map(geometry=>swarm(parent,geometry));
  const transform=new T.Object3D(),color=new T.Color();
  const light=new T.PointLight("#ffffff",0,7,2);
  parent.add(light);
  let report=null;
  function clear(){
    report=null;light.intensity=0;
    for(const trail of trails)trail.mesh.visible=false;
    for(const flare of flares){flare.visible=false;flare.count=0;}
  }
  function draw(duel,fx,frame,terrain,lightMode){
    clear();
    if(!duel||frame.still)return;
    const opening=duel.guardianArrival;
    const shift=!fx?.finisher&&frame.guardianRise>=0&&frame.guardianRise<.76;
    const id=fx?.finisher??(opening||shift?frame.battle.enemy:null);
    const theme=theaters[id];
    if(!theme)return;
    const second=shift||fx?.guardianPhase===2?secondForms[id]:null;
    const colors=second?.colors??theme.colors;
    const age=shift?frame.guardianRise:fx?.finisher?frame.time-fx.time:opening.t*theme.length;
    const contact=shift?.24:fx?.finisher?fx.delay*.001:theme.length*.68;
    if(age<0||age>contact+.73)return;
    const isOpening=Boolean(opening&&!fx?.finisher);
    const ignition=shift?crest(age,0,.76):isOpening?crest(age,0,theme.length):smooth(.018,contact*.66,age)*(1-smooth(contact+.23,contact+.64,age));
    if(ignition<.015)return;
    const after=age-contact,course=smooth(.05,contact+.035,age),flash=crest(age,contact,contact+.27);
    const {A,B}=duel,range0=Math.hypot(A[0]-B[0],A[2]-B[2])||1;
    const dx=(A[0]-B[0])/range0,dz=(A[2]-B[2])/range0;
    const range=shift?.1:isOpening?.85:range0;
    const pieces=lightMode?38:second?84:72,railCount=lightMode?2:(second||theme.form==="stars")?4:3;
    const primary=theme.form==="forge"||theme.form==="pottery"?2:theme.form==="moons"||theme.form==="stars"?1:0;
    const counts=[0,0,0];
    for(let i=0;i<pieces;i++){
      const seed=(i*.61803398875)%1;
      const u=(i*.7548776662)%1,spin=i*2.399963,lag=.025+seed*.31;
      const t=clamp((age-lag)/(.47+u*.47),0,1);
      if(t<=0||t>=1)continue;
      const travel=course*(.54+u*.49)*smooth(.018,.42,t);
      const particle=coordinates(theme.form,u,spin,seed,t,travel,range);
      const [along,h,side]=shift?
        [Math.cos(spin)*(u+t*1.23),.18+t*(.56+u*.96),Math.sin(spin)*(u+t*1.23)]:
        second?[particle[0],particle[1]+.31*Math.sin(t*PI),particle[2]*1.28]:particle;
      const x=B[0]+dx*along-dz*side,z=B[2]+dz*along+dx*side;
      const y=terrain(x,z)+h+(isOpening?.057:0);
      const growth=(.048+.071*seed)*Math.max(.15,ignition)*(1-smooth(.75,1,t))*.85;
      transform.position.set(x,y,z);
      transform.rotation.set(spin+age*5,spin*.8+age*3,spin*.7+t*7);
      const shape=i%4===0?(primary+1)%3:primary;
      transform.scale.set(growth*(theme.form==="petals"?1.42:.76),growth*(theme.form==="stars"?1.78:theme.form==="pottery"?.98:.65),growth*(theme.form==="petals"?.40:1));
      transform.updateMatrix();
      const mesh=flares[shape],j=counts[shape]++;
      mesh.setMatrixAt(j,transform.matrix);
      mesh.setColorAt(j,color.set(colors[i%3]).multiplyScalar(1+flash*.66));
    }
    for(const [i,mesh] of flares.entries()){
      mesh.count=counts[i];mesh.visible=counts[i]>0;
      if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
    }
    for(let j=0;j<railCount;j++){
      const trail=trails[j],width=(theme.form==="surf"?.29:theme.form==="forge"?.123:.115)*ignition;
      for(let i=0;i<=links;i++){
        const u=i/links,base=ribbonPoint(theme.form,u,j,age,range,course,duel.footB,duel.footA);
        const a=u*TAU+age*3+j*.7,ring=.29+age*(1.4+j*.42);
        const [along,h,side]=shift?[Math.cos(a)*ring,.15+age*(.32+j*.31),Math.sin(a)*ring]:
          second?phaseRibbon(second.shape,u,j,age,range,course,base):base;
        const x=B[0]+along*dx-side*dz,z=B[2]+along*dz+side*dx;
        const y=terrain(x,z)+h;
        const span=width*(.18+.82*Math.sin(u*PI));
        trail.positions.setXYZ(i*2,x+dz*span*.30,y-span,z-dx*span*.30);
        trail.positions.setXYZ(i*2+1,x-dz*span*.30,y+span,z+dx*span*.30);
      }
      trail.positions.needsUpdate=true;trail.mesh.visible=true;
      trail.uniforms.ink.value.set(colors[j%3]);
      trail.uniforms.visibility.value=ignition*(isOpening?.73:.88);
      trail.uniforms.time.value=age;
    }
    const focus=shift?0:course*.83;
    light.position.set(blend(B[0],A[0],focus),blend(duel.footB,duel.footA,focus)+1.08,blend(B[2],A[2],focus));
    light.intensity=(ignition*(lightMode?2:6)+flash*11)*(isOpening?.53:1);
    light.color.set(colors[0]);
    report={id,form:shift?"phase-change":second?.shape??theme.form,phase:shift?"transition":isOpening?"entrance":after<0?"windup":"impact",
      strands:railCount,motes:counts.reduce((sum,n)=>sum+n,0),worldX:light.position.x};
  }
  return {draw,clear,get report(){return report;}};
}
