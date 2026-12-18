import * as T from "three";
import { PI, TAU, batches, joint, mat, put, seeded, smooth, tube, windClock } from "./visual.mjs";
import { water } from "./landscapes.mjs";
import { trackDistance } from "./outlook-ground.mjs";
import { gorgeStone } from "./river-gorge.mjs";
import { outlookLandmarks } from "./outlook-landmarks.mjs";

const finishes={stone:{finish:"stone"},wood:{finish:"wood"},metal:{finish:"metal"},glow:{finish:"glow",shadow:false}};
const stones=["#82918a","#7e929a","#908d92","#686d80"];
const colors={
  village:{ground:"#777658",walk:"#b09d7e",pool:["#40686a","#a3c6ae"],plants:["#628455","#829957","#a49e5d"],light:"#f5ca92"},
  forge:{ground:"#696371",walk:"#a78b7b",pool:["#51495c","#a8878c"],plants:["#6e6f5b","#888066","#9b876c"],light:"#f4ba85"},
  pier:{ground:"#7e8987",walk:"#bdab92",plants:["#688e82","#85a397","#9a9e7e"],light:"#cfe4cb"},
  market:{ground:"#6c627d",walk:"#a38182",plants:["#687b75","#837e71","#968889"],light:"#f4ba9a"},
  castle:{ground:"#658087",walk:"#b3baa4",plants:["#648186","#839991","#91a59b"],light:"#b6dcea"},
  ridge:{ground:"#91856d",walk:"#b6aa8f",plants:["#988759","#ba9c6a","#bca176"],light:"#ffdcad"},
  jangyard:{ground:"#806172",walk:"#ad8678",plants:["#857061","#978170","#a38577"],light:"#f3b795"},
  forest:{ground:"#637253",walk:"#ac9269",pool:["#1f524c","#82bd9d"],plants:["#537f54","#527d65","#84965c"],light:"#bee7a1"},
  valley:{ground:"#687c75",walk:"#a7a99a",pool:["#225768","#87c1c7"],plants:["#547a70","#769e84","#9ca875"],light:"#bae8dc"},
  garden:{ground:"#998a69",walk:"#d7ab91",pool:["#3d6774","#f0c1ac"],plants:["#618966","#889955","#b19a74"],light:"#ffce9c"},
  observatory:{ground:"#556378",walk:"#919dac",plants:["#4e7279","#5b7c8a","#768d98"],light:"#b4ddef"}
};

function rocks(add,x,y,z,w,h,d,rand,palette=stones){
  for(let i=0;i<4;i++){
    const level=i/4, spread=1-level*.32;
    add("rock",x+(rand()-.5)*w*.31,y+h*(level*.85+.11),z+(rand()-.5)*d*.29,
      w*spread,h*(.57-level*.12),d*spread,palette[i],{...finishes.stone,turn:rand()*TAU,pitch:.08+rand()*.32,tilt:(rand()-.5)*.18});
  }
}

function lantern(add,x,y,z,shade,small=false){
  const s=small?.58:1;
  add("box",x,y+.075*s,z,.51*s,.15*s,.53*s,"#838e85",finishes.stone);
  add("trunk",x,y+.53*s,z,.18*s,.96*s,.18*s,"#596061",finishes.stone);
  add("box",x,y+1.08*s,z,.40*s,.44*s,.40*s,shade,finishes.glow);
  for(const dx of [-.205,.205])for(const dz of [-.205,.205]){
    add("box",x+dx*s,y+1.08*s,z+dz*s,.048*s,.45*s,.048*s,"#72554b",finishes.wood);
  }
  add("box",x,y+.85*s,z,.50*s,.079*s,.50*s,"#7b6657",finishes.wood);
  add("roof",x,y+1.33*s,z,.59*s,.18*s,.59*s,"#607179",{...finishes.stone,turn:PI/4});
  add("jewel",x,y+1.48*s,z,.112*s,.17*s,.112*s,shade,finishes.metal);
}

function trail(add,field,height,rand,art){
  const {path,site,pool,deck}=field.outlook;
  let march=0;
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i];
    const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz),theta=Math.atan2(dx,dz);
    if(Math.abs((ax+bx)*.5)<12.5)continue;
    for(let slot=1;slot<Math.ceil(length/.71);slot++){
      const along=slot*.71/length,offset=(slot%2===0?-1:1)*(.45+rand()*.73);
      const x=ax+dx*along+offset*dz/length,z=az+dz*along-offset*dx/length;
      if(deck&&z<deck.z+deck.depth*.50+.18)continue;
      const y=height(x,z),width=.48+rand()*.56;
      const pitch=-Math.atan2(height(x+dx*.05,z+dz*.05)-y,length*.05);
      if(field.id!=="forest"||slot%3!==1){
        add("rock",x,y-.012,z,width,.19+rand()*.092,.62*width,art.walk,
          {...finishes.stone,turn:theta+rand()*.62,pitch,shadow:false});
      }
      if(march++%13===0){
        const sign=offset<0?-1:1;
        const lx=x+sign*dz/length*1.30,lz=z-sign*dx/length*1.30;
        if(!pool||Math.hypot((lx-pool.x)/pool.rx,(lz-pool.z)/pool.rz)>1.39)lantern(add,lx,height(lx,lz),lz,art.light,true);
      }
    }
  }
  for(let i=0;i<265;i++){
    const x=site[0]+(rand()-.5)*26,z=site[1]+(rand()-.5)*24;
    if(deck&&z<-18.0)continue;
    if(x<field.bounds.left-4||x>field.bounds.right+4||trackDistance(x,z,path)<1.68)continue;
    if(pool&&Math.hypot((x-pool.x)/pool.rx,(z-pool.z)/pool.rz)<1.13)continue;
    const y=height(x,z),size=.19+rand()*.52;
    if(i%4===0){
      add("rock",x,y+.04,z,size*1.42,size*.71,size,art.ground,{...finishes.stone,turn:rand()*TAU,shadow:false});
    }else{
      for(let blade=0;blade<3;blade++)add("dart",x,y,z,size*.73,size*(.71+rand()*.69),size,
        art.plants[(i+blade)%3],{finish:"herb",turn:rand()*TAU,shadow:false});
    }
  }
}

function shoreline(add,pool,height,rand,art){
  const {x,z,rx,rz}=pool;
  for(let i=0;i<38;i++){
    const a=i*TAU/38,spread=1.05+rand()*.14;
    const sx=x+Math.cos(a)*rx*spread,sz=z+Math.sin(a)*rz*spread;
    const size=.32+rand()*.71;
    add("rock",sx,height(sx,sz)+size*.08,sz,size,size*(.30+rand()*.23),size*.71,art.ground,
      {...finishes.stone,turn:a+PI/2,shadow:i%5===0});
    if(i%2===0){
      const tx=x+Math.cos(a)*rx*1.28,tz=z+Math.sin(a)*rz*1.28;
      for(let j=0;j<4;j++)add("dart",tx+(rand()-.5)*.47,height(tx,tz),tz+(rand()-.5)*.35,
        .28,.43+rand()*.58,.47,art.plants[j%3],{finish:"herb",turn:rand()*TAU,shadow:false});
    }
  }
}

function woodland(root,add,field,height,rand,art){
  const {x,z}=field.outlook.pool;
  const archX=-28.9,archZ=-17.35,archY=height(archX,archZ);
  const gate=joint(root,archX,archY,archZ);
  gate.rotation.y=-.68;
  const bark=mat("#514a3d","wood");
  for(const side of [-1,1]){
    const points=[[side*2.75,-.19,.20],[side*2.42,1.52,.12],[side*1.84,3.0,-.14],[side*.86,3.74,-.29],[0,4.04,-.44]];
    for(let i=1;i<points.length;i++)tube(gate,points[i-1],points[i],.56-(i-1)*.085,bark);
    for(let i=0;i<8;i++){
      const curve=side*(2.35-i*.24),base=1.45+i*.32;
      put(gate,"rock",curve,base+.38,.21,1.14,.30,.69,art.plants[i%3],{finish:"stone",turn:rand()*TAU,cast:false});
      put(gate,"rock",curve,base+.61,.13,.50,.26,.38,"#8ca66d",{finish:"stone",cast:false});
    }
    put(gate,"jewel",side*1.06,3.40,.29,.22,.37,.22,"#baa862",{finish:"glow",cast:false});
  }
  for(let n=0;n<31;n++){
    const a=n*2.399,r=.94+rand()*.89;
    const px=x+Math.cos(a)*3.55*r,pz=z+Math.sin(a)*2.85*r;
    if(trackDistance(px,pz,field.outlook.path)<1.5)continue;
    const py=height(px,pz),t=rand();
    const shades=t>.55?["#286764","#a9d2a1","#b0e0bf"]:["#5b7794","#bf9bc1","#cfc0d9"];
    for(let j=0;j<4;j++){
      const mx=px+(rand()-.5)*.90,mz=pz+(rand()-.5)*.72;
      const cap=.21+rand()*.49,h=.19+rand()*.48;
      add("trunk",mx,py+h*.42,mz,cap*.26,h,cap*.25,shades[1],finishes.stone);
      add("orb",mx,py+h,mz,cap,cap*.49,cap*.87,shades[0],{...finishes.stone,turn:t*PI});
      add("disk",mx,py+h-.038,mz,cap*.86,.048,cap*.76,shades[2],finishes.glow);
    }
  }
  lantern(add,-32.5,height(-32.5,-21.3),-21.3,"#bfdbaa");
  lantern(add,-30.9,height(-30.9,-19.1),-19.1,"#bfdbaa");
}

function fallingWater(root,x,y,z,width,drop){
  const geometry=new T.PlaneGeometry(width,drop,1,1);
  const material=new T.ShaderMaterial({
    uniforms:{clock:windClock},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float clock;varying vec2 v;
      void main(){
        float sway=sin(v.y*9.+clock*1.04)*.030+sin(v.y*19.-clock*.86)*.013;
        float u=v.x+sway;
        float edge=smoothstep(.015,.14,u)*(1.-smoothstep(.82,.98,u));
        float filaments=.56+.26*sin(u*62.+sin(v.y*22.+clock)*.94)+.18*sin(u*131.-v.y*4.7);
        float rip=pow(.5+.5*sin(u*45.+v.y*33.+clock*11.),3.);
        float foam=1.-smoothstep(.0,.26,v.y);
        vec3 c=mix(vec3(.14,.36,.43),vec3(.72,.91,.91),filaments*.72+rip*.16+foam*.19);
        gl_FragColor=vec4(c,edge*(.46+filaments*.44)*smoothstep(0.,.07,v.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const stream=new T.Mesh(geometry,material);
  stream.position.set(x,y+drop*.5,z);
  stream.userData={geometry:true,material:true};
  root.add(stream);
}

function gorge(root,add,field,height,rand,art){
  const pool=field.outlook.pool;
  const {x,z,level,rz}=pool;
  const bank=z-rz*.87;
  const slate=["#657482","#778c8b","#849798","#6f8988"];
  const ledges=[];
  for(const [i,peak] of [3.1,3.6,4.52,5.25,4.03,3.7,3.25].entries()){
    const px=x+(i-3)*1.85,pz=bank-1.73-.35*Math.sin(i*.76);
    ledges.push([px,level+peak*.38,pz,1.48+rand()*.42,peak*.72,1.34+rand()*.37,
      rand()*.41-.20,.02+rand()*.13,.1-rand()*.20,slate[i%4]]);
    ledges.push([px+(rand()-.50)*.74,level+peak*.81,pz-.92,1.59,.78+rand()*.68,1.90,
      rand()*TAU,.17,rand()*.13,slate[(i+1)%4]]);
    if(i<2||i>4)ledges.push([px,level+.49,pz+1.8,1.11,1.25,1.38,rand()*TAU,.18,.07,slate[1]]);
  }
  gorgeStone(root,ledges);
  for(const [offset,drop,width,depth] of [[-2.03,3.94,1.22,-.17],[.03,4.92,1.78,-.24],[1.83,3.51,1.17,-.25]]){
    const baseZ=bank+depth;
    for(let i=0;i<2;i++)fallingWater(root,x+offset,level+.09,baseZ+i*.13,width*(1-i*.13),drop*(1-i*.078));
    add("box",x+offset,level+drop+.005,baseZ-.38,width*.95,.042,.91,"#779dae",{...finishes.stone,shadow:false});
    add("ring",x+offset,level+.023,baseZ+.39,width*1.26,width*.76,.24,"#b7ece5",{...finishes.glow,pitch:-PI/2});
  }
  for(const [lx,lz] of [[-28.2,-12.7],[-28.25,-16.2],[-29.85,-19.5],[-25.4,-23.9]])lantern(add,lx,height(lx,lz),lz,art.light);
}

function bloom(add,x,z,size,height,rand){
  const y=height(x,z);
  add("trunk",x,y+size*.47,z,size*.105,size*.94,size*.115,"#6a4d4d",{...finishes.wood,tilt:.10});
  const tints=["#ab687f","#d48398","#edaaaf","#f7c5bd","#ecacc2"];
  for(let i=0;i<15;i++){
    const angle=i*2.399,dist=(.18+rand()*.53)*size;
    const px=x+Math.sin(angle)*dist,pz=z+Math.cos(angle)*dist,py=y+size*(.85+rand()*.39)-dist*.19;
    const wide=size*(.38+rand()*.38);
    add("rock",px,py,pz,wide,wide*.69,wide*.91,tints[i%5],{turn:angle,tilt:rand()*.29,pitch:rand()*.41,shadow:i%4===0});
    add("orb",px+wide*.15,py+wide*.23,pz+.038,wide*.72,wide*.45,wide*.64,tints[(i+2)%5],{turn:angle,shadow:false});
  }
}

function pavilion(root,add,height){
  const x=34.5,z=-19.3,y=height(x,z);
  const pavilion=joint(root,x,y,z);
  const count=8,angle=TAU/count;
  add("disk",x,y+.07,z,5.46,.46,5.48,"#a68e84",finishes.stone);
  add("disk",x,y+.27,z,5.17,.24,5.17,"#c2ac93",finishes.stone);
  const nearPoint=1.93;
  for(let i=0;i<count;i++){
    const theta=angle*i+.39,px=x+Math.cos(theta)*nearPoint,pz=z+Math.sin(theta)*nearPoint;
    add("disk",px,y+.43,pz,.56,.18,.56,"#a39281",finishes.stone);
    add("trunk",px,y+1.65,pz,.266,2.29,.27,"#9c5549",finishes.wood);
    add("box",px,y+2.72,pz,.44,.34,.44,"#4f7a73",{...finishes.wood,turn:-theta});
    add("jewel",px,y+2.04,pz,.15,.23,.15,"#deb77f",finishes.glow);
  }
  const profile=[[2.96,2.68],[2.72,2.77],[2.42,2.85],[1.81,3.11],[1.13,3.64],[.55,4.28],[.17,4.65]];
  const n=48,positions=[],tints=[],indices=[];
  const lacquer=new T.Color("#424f6b"),patina=new T.Color("#688084");
  const ridgePoint=(theta,r,level)=>[Math.cos(theta)*r,level+Math.pow(.5+.5*Math.cos((theta-.39)*8),5)*smooth(.46,2.90,r)*.44,Math.sin(theta)*r];
  for(let j=0;j<profile.length;j++)for(let i=0;i<=n;i++){
    const theta=i*TAU/n+.39;
    positions.push(...ridgePoint(theta,...profile[j]));
    const c=lacquer.clone().lerp(patina,(i%3===0?.58:.19)+j*.026);
    tints.push(c.r,c.g,c.b);
    if(i===n||j===profile.length-1)continue;
    const k=j*(n+1)+i;
    indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
  }
  const roof=new T.BufferGeometry();
  roof.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  roof.setAttribute("color",new T.Float32BufferAttribute(tints,3));
  roof.setIndex(indices);roof.computeVertexNormals();
  const surface=new T.Mesh(roof,new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.12,side:T.DoubleSide}));
  surface.castShadow=surface.receiveShadow=true;
  surface.userData={material:true,geometry:true};pavilion.add(surface);
  for(let i=0;i<count;i++){
    const theta=.39+i*angle;
    for(let j=1;j<profile.length;j++)tube(pavilion,ridgePoint(theta,...profile[j-1]),ridgePoint(theta,...profile[j]),.039,"#b09876","metal");
  }
  add("disk",x,y+4.658,z,.49,.15,.49,"#bda477",finishes.metal);
  add("jewel",x,y+4.96,z,.28,.61,.28,"#b78e61",finishes.metal);
}

function garden(root,add,field,height,rand,art){
  for(const [x,z,size] of [[20.8,-7.0,2.97],[23.0,-8.9,3.16],[36.9,-7.0,2.96],[37.7,-12.0,3.44],[38.6,-17.3,3.80],
    [37.0,-24.1,3.3],[30.3,-25.3,3.45],[23.6,-24.4,3.33],[21.3,-18.4,2.98],[21.5,-12.1,3.01]])bloom(add,x,z,size,height,rand);
  pavilion(root,add,height);
  const {x,z,level,rx,rz}=field.outlook.pool;
  for(let i=0;i<20;i++){
    const theta=2.399*i,r=.30+rand()*.53;
    const lx=x+Math.cos(theta)*rx*r,lz=z+Math.sin(theta)*rz*r;
    add("disk",lx,level+.035,lz,.41+rand()*.43,.033,.36+rand()*.48,"#719569",{turn:theta,shadow:false});
    if(i%2===0)for(let j=0;j<5;j++){
      const a=j*TAU/5+i;
      add("orb",lx+Math.cos(a)*.116,level+.092,lz+Math.sin(a)*.116,.30,.124,.165,j%2?"#f4b7c3":"#ffe2ce",
        {turn:a,tilt:-.22,shadow:false});
    }
  }
  for(const [lx,lz] of [[30.3,-12.0],[31.6,-15.4],[32.9,-17.9],[30.7,-20.7],[22.5,-21.8]])lantern(add,lx,height(lx,lz),lz,art.light);
}

function brassSight(root,add,height,rand,art){
  const x=35.9,z=-24.1,y=height(x,z);
  const pale="#bba480",copper="#886850";
  const skyWatch=joint(root,x,y+.35,z);
  add("disk",x,y+.11,z,3.5,.52,3.50,"#77879f",finishes.stone);
  add("disk",x,y+.30,z,3.07,.24,3.08,"#9c9e9d",finishes.stone);
  put(skyWatch,"disk",0,.18,0,1.98,.34,1.98,copper,{finish:"metal"});
  put(skyWatch,"trunk",0,.73,0,.72,1.24,.72,pale,{finish:"metal"});
  for(const side of [-1,1]){
    put(skyWatch,"trunk",side*.91,1.57,0,.23,2.14,.24,pale,{finish:"metal",tilt:side*-.21});
    put(skyWatch,"jewel",side*.72,2.66,0,.19,.32,.23,"#c8d8cf",{finish:"glow"});
  }
  const axis=joint(skyWatch,0,2.44,0);
  put(axis,"ring",0,0,0,2.76,2.76,.96,pale,{finish:"metal",pitch:-.51});
  put(axis,"ring",0,0,0,2.50,2.50,.82,"#d4b587",{finish:"metal",turn:1.30,pitch:.22});
  put(axis,"ring",0,0,0,2.20,2.20,.62,"#9ec6d1",{finish:"metal",pitch:PI/2});
  put(axis,"jewel",0,0,0,.46,.72,.46,"#add9e8",{finish:"glow",cast:false});
  for(let i=0;i<24;i++){
    const a=i*TAU/24,lx=x+Math.sin(a)*1.36,lz=z+Math.cos(a)*1.36;
    add("box",lx,y+.439,lz,.048,.016,i%6===0?.24:.14,pale,{...finishes.metal,turn:a,shadow:false});
  }
  for(const [lx,lz] of [[30.0,-14.4],[33,-17],[37.8,-19.4],[38.1,-23.8],[35.3,-26.5],[31.5,-27.4]]){
    lantern(add,lx,height(lx,lz),lz,art.light);
  }
  for(let i=0;i<16;i++){
    const a=.23+i*TAU/16,r=6.7+rand()*2.6,lx=x+Math.cos(a)*r,lz=z+Math.sin(a)*r;
    if(lx<38&&lz>-29)continue;
    rocks(add,lx,height(lx,lz)-1.16,lz,1.7+rand()*2,1.2+rand()*3.5,2.3,rand,["#515d78","#65738c","#798ba0","#596a86"]);
  }
  return axis;
}

function drifting(root,id,site,color){
  const rand=seeded(81503),count=36,coords=[];
  const geometry=new T.BufferGeometry();
  for(let i=0;i<count;i++)coords.push((rand()-.5)*13,rand()*3.8,(rand()-.5)*11);
  geometry.setAttribute("position",new T.Float32BufferAttribute(coords,3));
  const tint={forest:"#bce191",valley:"#aadbdc",garden:"#f4bac6",observatory:"#b1d9f4"}[id]??color;
  const material=new T.ShaderMaterial({
    uniforms:{clock:windClock,tint:{value:new T.Color(tint)},petal:{value:Number(id==="garden")}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,petal;varying float glint;
      void main(){
        vec3 p=position;float seed=dot(position,vec3(.59,.42,.65));
        p.x+=sin(clock*.37+seed)*.98;p.z+=cos(clock*.39+seed)*.61;p.y+=sin(clock*.69+seed)*.48;
        if(petal>.5)p.y=mod(p.y-clock*.37,4.0);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;gl_PointSize=clamp((39.+petal*28.)/-eye.z,1.,8.);
        glint=.35+.54*pow(.5+.5*sin(clock*1.7+seed*1.9),2.);
      }`,
    fragmentShader:`
      uniform vec3 tint;uniform float petal;varying float glint;
      void main(){
        vec2 p=(gl_PointCoord-.5)*vec2(1.+petal*.72,1.);
        float body=1.-smoothstep(.08,.51,length(p));
        gl_FragColor=vec4(tint*mix(1.54,1.09,petal),body*glint);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const points=new T.Points(geometry,material);
  points.position.set(...site);
  points.userData={geometry:true,material:true};
  root.add(points);
  return points;
}

export function buildOutlook(parent,field,height){
  if(!field.outlook)return null;
  const root=joint(parent),{add,flush}=batches(root,undefined,12);
  root.name=field.outlook.name;
  const art=colors[field.id],rand=seeded(457333+field.id.length*257);
  const {pool,site,entrance}=field.outlook;
  if(field.id!=="castle")trail(add,field,height,rand,art);
  if(entrance&&field.id!=="castle"){
    const [x,z]=entrance;
    lantern(add,x-1.48,height(x-1.48,z),z,art.light,true);
    lantern(add,x+1.48,height(x+1.48,z),z,art.light,true);
  }
  let axis,clock;
  if(pool){
    shoreline(add,pool,height,rand,art);
    clock=water(root,pool.x,pool.level,pool.z,pool.rx*1.99,pool.rz*1.99,art.pool);
  }
  if(field.id==="forest")woodland(root,add,field,height,rand,art);
  if(field.id==="valley")gorge(root,add,field,height,rand,art);
  if(field.id==="garden")garden(root,add,field,height,rand,art);
  if(field.id==="observatory")axis=brassSight(root,add,height,rand,art);
  const landmark=outlookLandmarks[field.id]?.(root,add,height,rand,{...art,lantern},field);
  const motes=drifting(root,field.id,[site[0]+(pool?(pool.x-site[0])*.37:0),height(...site)+.34,site[1]],art.light);
  flush();
  return {
    update(time,light,frame){
      if(clock)clock.value=time;
      if(axis)axis.rotation.y=time*.165+.42;
      motes.visible=!light;
      landmark?.(time,light,frame);
    },
    get name(){return root.name;}
  };
}
