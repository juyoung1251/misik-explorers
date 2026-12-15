import * as T from "three";
import { PI, TAU, batches, joint, mat, put, seeded, smooth } from "./visual.mjs";

const paperColors=["#dab5bd","#d5c2df","#f2bf96","#e6aeb8","#d5c5a1","#c3b8df","#e6a2ab","#eab58d","#c5d3ad","#e0abc5","#df8ba4"];

function petalShape() {
  const positions=[],colors=[],uv=[],indices=[];
  const dark=new T.Color("#b48b9b"),mid=new T.Color("#ecd6dc"),tip=new T.Color("#fff0e8"),tone=new T.Color();
  const rows=13,columns=9;
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++) {
    const t=i/rows,side=j/columns*2-1;
    const outline=Math.sin(t*PI*.955)**.73*(.30+.20*t);
    const x=side*outline,y=t*.67;
    const z=.14*Math.sin(t*PI)+(.081*side*side)*Math.sin(t*PI)+.066*t*t;
    positions.push(x,y,z);uv.push(j/columns,t);
    const vein=Math.pow(Math.max(0,Math.cos(side*16.6-t*.82)),6);
    tone.copy(dark).lerp(mid,smooth(.02,.66,t)).lerp(tip,smooth(.60,.98,t)*.64+vein*.12);
    colors.push(tone.r,tone.g,tone.b);
    const n=i*(columns+1)+j;
    if(i<rows&&j<columns)indices.push(n,n+1,n+columns+1,n+1,n+columns+2,n+columns+1);
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  shape.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  shape.setAttribute("uv",new T.Float32BufferAttribute(uv,2));shape.setIndex(indices);shape.computeVertexNormals();
  return shape;
}

function inlaidStone(root,height,center) {
  const points=[],indices=[],uv=[],colors=[];
  const tone=new T.Color(),inlay=new T.Color("#dcb888"),rows=79,columns=110;
  for(let iz=0;iz<=rows;iz++)for(let ix=0;ix<=columns;ix++) {
    const x=center.x+(ix/columns-.5)*13.6,z=center.z+(iz/rows-.5)*9.6;
    const px=(x-center.x)*.75,pz=(z-center.z)*1.12;
    const radius=Math.hypot(px,pz),angle=Math.atan2(pz,px);
    const petal=Math.abs(radius-(1.92+.60*Math.cos(angle*11)));
    const border=Math.min(Math.abs(radius-3.41),Math.abs(radius-4.26),petal);
    const band=1-smooth(.017,.102,border);
    const warm=Math.cos(angle*11)*.5+.5;
    tone.set(radius<3.41?"#aba093":"#705d72");
    tone.multiplyScalar(.95+Math.sin(ix*.31+iz*.44)*.04+warm*.072).lerp(inlay,band*.87);
    points.push(x,height(x,z)+.067,z);colors.push(tone.r,tone.g,tone.b);uv.push(x*.42,z*.42);
    const k=iz*(columns+1)+ix;
    if(iz<rows&&ix<columns&&radius<4.70)indices.push(k,k+columns+1,k+1,k+1,k+columns+1,k+columns+2);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=mat("#eee0d4","stone").clone();material.vertexColors=true;material.bumpMap=material.map;material.bumpScale=.022;
  const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;mesh.userData={geometry:true,material:true};root.add(mesh);
}

export function blossomTree(add,height,x,z,size,spin,rand) {
  const ground=height(x,z),measure=(dx,dy,dz)=>[x+dx*size,ground+dy*size,z+dz*size];
  const branch=(from,to,width,tint)=>{
    const [a,b,c]=from,[d,e,f]=to,dx=d-a,dy=e-b,dz=f-c,length=Math.hypot(dx,dy,dz);
    add("trunk",(a+d)*.5,(b+e)*.5,(c+f)*.5,width*size,length,width*size,tint,
      {pitch:Math.atan2(dz,dy),tilt:-Math.asin(dx/length),finish:"wood"});
  };
  const bark="#694858",twig="#835866",flowerTones=["#c76591","#df82ab","#f4a9c2","#fdc0cc","#b45f92"];
  const base=measure(0,-.04,0),fork=measure(-.087,.43,.047),crown=measure(.056,.70,.017);
  branch(base,fork,.194,bark);
  branch(fork,crown,.138,bark);
  for(let i=0;i<6;i++) {
    const angle=spin+i*TAU/6+(rand()-.5)*.3,spread=.26+rand()*.16;
    const from=i%2?fork:crown;
    const outer=measure(Math.cos(angle)*spread,.79+rand()*.22,Math.sin(angle)*spread);
    branch(from,outer,i%2?.066:.080,bark);
    for(let j=0;j<3;j++) {
      const a=angle+(j-1)*.89,reach=(.083+rand()*.13)*size;
      const tip=[outer[0]+Math.cos(a)*reach,outer[1]+(.057+rand()*.12)*size,outer[2]+Math.sin(a)*reach];
      branch(outer,tip,.034,twig);
      for(let k=0;k<12;k++){
        const r=(.024+rand()*.185)*size,theta=k*2.399+angle,volume=.076+rand()*.079;
        add("rock",tip[0]+Math.cos(theta)*r,tip[1]+(rand()-.48)*r*.94,tip[2]+Math.sin(theta)*r,
          size*volume*(1.1+rand()*.21),size*volume*.64,size*volume,
          flowerTones[(i+j+k)%flowerTones.length],{turn:theta,shadow:k<6});
      }
    }
  }
}

export function gardenCourt(root,height,center,total) {
  const garden=joint(root,0,0,0),{add,flush}=batches(garden),random=seeded(84061);
  const clocks={value:0},lights=[];
  const palette=paperColors.map(value=>new T.Color(value));
  const sides=7;
  const petals=new T.InstancedMesh(petalShape(),new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,
    roughness:.67,sheen:.62,sheenColor:"#e8a6c2",sheenRoughness:.72}),total*sides);
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);petals.frustumCulled=false;petals.castShadow=true;petals.receiveShadow=true;
  petals.userData={geometry:true,material:true};garden.add(petals);
  inlaidStone(garden,height,center);

  for(let i=0;i<total;i++) {
    const angle=PI+i/Math.max(1,total-1)*PI;
    const x=center.x+Math.cos(angle)*5.49,z=center.z-1.02+Math.sin(angle)*2.81,y=height(x,z);
    const color=palette[i%palette.length];
    const base=joint(garden,x,y+(.47+i%2*.092),z);
    const glow=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.08,roughness:.49});
    const seed=put(base,"orb",0,.101,0,.26,.22,.26,glow,{cast:false,receive:false});seed.userData.material=true;
    lights.push({base,seed,open:0});
    add("disk",x,y+.065,z,.73,.135,.71,"#a39883",{finish:"stone"});
    add("trunk",x,y+.276,z,.422,.45,.418,"#8d8777",{finish:"stone"});
    add("bowl",x,base.position.y-.065,z,.58,.14,.58,"#736355",{finish:"metal"});
    for(let j=0;j<sides;j++)petals.setColorAt(i*sides+j,color);
  }

  const pavilionZ=center.z-7.20,base=height(0,pavilionZ);
  add("box",0,base+.20,pavilionZ,5.37,.36,2.93,"#ac9987",{finish:"stone"});
  add("box",0,base+.06,pavilionZ+1.72,5.66,.172,.55,"#b5a48c",{finish:"stone"});
  for(const side of [-1,1])for(const along of [-1,1]) {
    add("trunk",side*2.23,base+1.75,pavilionZ+along*.97,.22,2.93,.235,"#86596a",{finish:"wood"});
    add("disk",side*2.23,base+.37,pavilionZ+along*.97,.37,.24,.37,"#ba9484",{finish:"stone"});
    add("box",side*2.23,base+2.86,pavilionZ+along*.97,.44,.21,.28,"#80766c",{finish:"wood"});
  }
  for(const side of [-1,1]) {
    add("box",0,base+3.56,pavilionZ+side*.80,6.21,.144,1.98,"#666783",{pitch:side*.46,finish:"stone"});
    add("box",0,base+3.08,pavilionZ+side*1.68,6.48,.077,.174,"#ab7e76",{finish:"wood"});
    for(let i=0;i<24;i++)add("rail",(i-11.5)*.250,base+3.57,pavilionZ+side*.852,.052,1.91,.072,"#80748e",{pitch:PI/2+side*.46,finish:"stone"});
  }
  add("box",0,base+3.98,pavilionZ,6.19,.166,.242,"#8b758b",{finish:"wood"});
  add("box",0,base+2.84,pavilionZ+1.06,4.91,.21,.21,"#514956",{finish:"wood"});
  add("box",0,base+2.97,pavilionZ+1.11,5.12,.088,.24,"#be807b",{finish:"wood"});
  for(let i=0;i<15;i++) {
    const x=(i-7)*.317;
    add("box",x,base+2.7,pavilionZ+.99,.151,.14,.14,i%3===0?"#dfae97":"#688479",{finish:"wood"});
  }
  for(const side of [-1,1]) {
    add("box",side*1.65,base+.86,pavilionZ-.82,1.39,.067,.15,"#86596a",{finish:"wood"});
    add("box",side*1.65,base+.54,pavilionZ-.82,1.39,.086,.14,"#86596a",{finish:"wood"});
    for(let i=0;i<6;i++)add("box",side*(1.06+i*.229),base+.70,pavilionZ-.82,.060,.31,.073,
      i%2?"#ae8575":"#c29a85",{finish:"wood"});
  }
  for(const x of [-1.73,1.73]) {
    add("orb",x,base+2.69,pavilionZ+.75,.36,.40,.36,"#ffc389",{finish:"glow",shadow:false});
    add("disk",x,base+2.93,pavilionZ+.75,.31,.09,.31,"#875b72",{finish:"wood"});
  }
  for(const side of [-1,1])for(let i=0;i<45;i++) {
    const x=side*(4.83+random()*4.15),z=center.z+3.32-random()*10.5,y=height(x,z),stem=.15+random()*.51;
    add("trunk",x,y+stem*.46,z,.023,stem,.027,"#58734d",{finish:"wood",shadow:false});
    const tint=paperColors[i%paperColors.length];
    for(let j=0;j<3;j++) {
      const a=j*TAU/3+i*.38;
      add("orb",x+Math.sin(a)*.082,y+stem,z+Math.cos(a)*.081,.172,.094,.168,tint,{shadow:false});
    }
  }
  flush();
  const pose=new T.Object3D(),bract=new T.Object3D();
  let visibleBlooms=0;
  return {time:clocks,get blooms(){return visibleBlooms;},update(quality,ratio,frame){
    const active=frame?.gardenSeals??0;
    const step=frame?.still?1:Math.min(1,(frame?.dt??0)*7.9);
    visibleBlooms=0;
    for(const [i,item] of lights.entries()) {
      const {base,seed}=item;
      const target=i<active?1:0;
      item.open+=(target-item.open)*step;
      if(item.open>.78)visibleBlooms++;
      const open=item.open;
      seed.material.emissiveIntensity=.09+open*(1.04+(quality==="light"?0:Math.sin(clocks.value*2.2+i)*.094));
      seed.scale.set(.26+open*.11,.22+open*.12,.26+open*.11);
      for(let j=0;j<sides;j++) {
        pose.position.copy(base.position);pose.rotation.y=j*TAU/sides+i*.58;
        bract.position.set(0,.028,.038);bract.rotation.set(-.24-open*1.02,0,0);
        bract.scale.setScalar(.75+open*.29);
        pose.updateMatrix();bract.updateMatrix();
        petals.setMatrixAt(i*sides+j,pose.matrix.multiply(bract.matrix));
      }
    }
    petals.instanceMatrix.needsUpdate=true;
  }};
}
