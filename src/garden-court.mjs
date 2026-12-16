import * as T from "three";
import { PI, TAU, batches, joint, put, seeded, smooth } from "./visual.mjs";
import { gardenPavilion } from "./garden-pavilion.mjs";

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

function inlaidStone(root,height,center,total) {
  const points=[],indices=[],uv=[],rows=24,columns=160;
  for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
    const angle=col/columns*TAU,radius=.001+row/rows*4.73;
    const a=Math.cos(angle)*radius,b=Math.sin(angle)*radius;
    const x=center.x+a/.75,z=center.z+b/1.12;
    points.push(x,height(x,z)+.047+.028*smooth(4.73,4.44,radius),z);
    uv.push(a,b);
    const i=row*(columns+1)+col;
    if(row<rows&&col<columns)indices.push(i,i+1,i+columns+1,i+1,i+columns+2,i+columns+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
  const stone=new T.MeshStandardMaterial({roughness:.78,side:T.DoubleSide});
  const lampCount={value:0},tick={value:0},seals={value:total};
  stone.customProgramCacheKey=()=>"flower-court-porcelain";
  stone.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{lampCount,tick,seals});
    shader.vertexShader="varying vec2 stonePoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      stonePoint=uv;
    `);
    shader.fragmentShader=`uniform float lampCount,tick,seals;
      varying vec2 stonePoint;
      float pebbles(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*32541.17);}
      float clayNoise(vec2 p){
        vec2 id=floor(p),t=fract(p);t=t*t*(3.-2.*t);
        return mix(mix(pebbles(id),pebbles(id+vec2(1,0)),t.x),
          mix(pebbles(id+vec2(0,1)),pebbles(id+vec2(1,1)),t.x),t.y);
      }
      float lineAt(float distance,float width){
        float aa=max(.004,fwidth(distance)*.61);
        return 1.-smoothstep(width-aa,width+aa,distance);
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=stonePoint;
      float r=length(p),heading=atan(p.y,p.x);
      float noise=clayNoise(p*5.2);
      vec2 brick=p*vec2(1.46,2.02);
      brick.x+=mod(floor(brick.y),2.)*.5;
      vec2 cell=fract(brick);
      vec2 gaps=min(cell,1.-cell);
      float grout=lineAt(min(gaps.x,gaps.y)+noise*.012,.026);
      float rim=lineAt(min(gaps.x,gaps.y),.081);
      vec3 celadon=mix(vec3(.108,.153,.128),vec3(.304,.361,.281),noise);
      vec3 ceramic=mix(vec3(.224,.180,.135),vec3(.571,.404,.251),noise);
      float grain=clayNoise(p*41.);
      float brickTone=.86+.29*pebbles(floor(brick));
      vec3 face=mix(ceramic*brickTone,celadon,smoothstep(3.40,3.57,r));
      float cloud=.5+.5*cos(p.x*10.1-p.y*6.2+(noise-.5)*5.8+grain*.22);
      face*=.91+grain*.16+pow(cloud,27.)*.137;
      face*=1.-grout*.56+rim*(1.-grout)*.12;
      float spoke=heading*seals;
      float petals=abs(r-(1.33+.50*cos(spoke)));
      float lace=abs(r-(2.51+.12*cos(spoke*2.)));
      float band=min(abs(r-3.42),abs(r-4.263));
      float metal=max(lineAt(band,.026),max(lineAt(petals,.031),lineAt(lace,.024)));
      float inlay=max(lineAt(abs(r-3.66),.010),lineAt(abs(r-4.425),.018));
      float angle=(heading+3.1415926)/3.1415926*(seals-1.);
      float index=floor(angle+.5);
      float stem=abs(angle-index);
      float stamp=length(vec2(stem*.89,r-3.93));
      float button=lineAt(stamp,.114)*step(p.y,.016);
      float light=step(index+.55,lampCount)*button;
      float path=step(index+.55,lampCount)*step(p.y,0.)*lineAt(stem,.022)*
        smoothstep(3.48,3.62,r)*(1.-smoothstep(3.75,3.91,r));
      face=mix(face,vec3(.61,.38,.155),metal*.83);
      face=mix(face,vec3(.245,.437,.365),inlay*.83);
      face=mix(face,vec3(.37,.239,.159),button*.89);
      face=mix(face,vec3(.85,.52,.274),light*.94+path*.65);
      face*=.82+.18*(1.-smoothstep(4.49,4.74,r));
      diffuseColor.rgb*=face;
    `).replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      float pulse=.76+.16*cos(tick*2.1-index*.62);
      totalEmissiveRadiance+=vec3(1.,.58,.25)*(light*pulse*.41+path*.25);
    `);
  };
  const mesh=new T.Mesh(geometry,stone);
  mesh.receiveShadow=true;mesh.userData={geometry:true,material:true};root.add(mesh);
  return {lampCount,tick};
}

export function blossomTree(add,height,x,z,size,spin,rand) {
  const ground=height(x,z),measure=(dx,dy,dz)=>[x+dx*size,ground+dy*size,z+dz*size];
  const branch=(from,to,width,tint)=>{
    const [a,b,c]=from,[d,e,f]=to,dx=d-a,dy=e-b,dz=f-c,length=Math.hypot(dx,dy,dz);
    add("trunk",(a+d)*.5,(b+e)*.5,(c+f)*.5,width*size,length,width*size,tint,
      {pitch:Math.atan2(dz,dy),tilt:-Math.asin(dx/length),finish:"wood"});
  };
  const bark="#543d3e",twig="#80555d",flowerTones=["#a95374","#c66a8e","#dd879f","#efabb5","#f3c8bd"];
  const base=measure(0,-.04,0),fork=measure(-.087,.43,.047),crown=measure(.056,.70,.017);
  branch(base,measure(-.03,.23,.025),.228,bark);
  branch(measure(-.03,.23,.025),fork,.188,bark);
  branch(fork,crown,.138,bark);
  for(let i=0;i<5;i++){
    const a=spin+i*TAU/5;
    branch(measure(-.016,.130,.027),measure(Math.cos(a)*.287,-.011,Math.sin(a)*.267),.080+i%2*.016,bark);
  }
  for(let i=0;i<6;i++) {
    const angle=spin+i*TAU/6+(rand()-.5)*.3,spread=.26+rand()*.16;
    const from=i%2?fork:crown;
    const outer=measure(Math.cos(angle)*spread,.79+rand()*.22,Math.sin(angle)*spread);
    branch(from,outer,i%2?.066:.080,bark);
    for(let j=0;j<3;j++) {
      const a=angle+(j-1)*.89,reach=(.083+rand()*.13)*size;
      const tip=[outer[0]+Math.cos(a)*reach,outer[1]+(.057+rand()*.12)*size,outer[2]+Math.sin(a)*reach];
      branch(outer,tip,.034,twig);
      for(let k=0;k<8;k++){
        const r=(.029+rand()*.20)*size,theta=k*2.399+angle,volume=.068+rand()*.073;
        const px=tip[0]+Math.cos(theta)*r,pz=tip[2]+Math.sin(theta)*r,py=tip[1]+(rand()-.49)*r*.91;
        add("rock",px,py,pz,size*volume*1.38,size*volume*.74,size*volume*1.21,
          flowerTones[Math.min(3,(i+j+k)%flowerTones.length)],{turn:theta,shadow:k<4});
        for(let l=0;l<3;l++){
          const a=theta+l*2.399,petal=size*(.020+rand()*.050),reach=size*volume*.64;
          add("dart",px+Math.cos(a)*reach,py+petal*.63,pz+Math.sin(a)*reach,petal*1.17,petal*1.79,petal*1.74,
            flowerTones[2+(k+l)%3],{turn:a,tilt:.94+Math.sin(a)*.62,finish:"herb",shadow:false});
        }
      }
    }
  }
}

function fallingPetals(root,center,height,total){
  const ambient=26,burst=25,count=ambient+burst,random=seeded(381654);
  const material=new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68,sheen:.49,
    sheenColor:"#efbbca",sheenRoughness:.59});
  const mesh=new T.InstancedMesh(petalShape(),material,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.userData={geometry:true,material:true};root.add(mesh);
  const seeds=Array.from({length:count},()=>Array.from({length:5},random));
  const transform=new T.Object3D(),rose=new T.Color("#d981a1"),cream=new T.Color("#f7d1ab"),tint=new T.Color();
  for(let i=0;i<count;i++)mesh.setColorAt(i,tint.copy(rose).lerp(cream,seeds[i][3]));
  let activeBefore=0,burstAt=-3,burstX=0,burstZ=0,visible=0;
  return {
    get count(){return visible;},
    update(active,time,still){
      if(active!==activeBefore){
        if(active>activeBefore&&!still){
          const turn=PI+(active-1)/Math.max(1,total-1)*PI;
          burstX=center.x+Math.cos(turn)*4.59;
          burstZ=center.z-.78+Math.sin(turn)*2.41;
          burstAt=time;
        } else if(active<activeBefore)burstAt=-3;
        activeBefore=active;
      }
      const age=time-burstAt,drifting=age>=0&&age<1.47&&!still;
      visible=still?0:ambient+(drifting?burst:0);mesh.count=visible;mesh.visible=visible>0;
      for(let i=0;i<visible;i++){
        const [u,v,w,s,t]=seeds[i];
        let x,y,z,size;
        if(i<ambient){
          const phase=(time*(.071+t*.083)+u)%1;
          x=center.x+(v-.5)*18+.52*Math.sin(time*1.1+w*TAU)+phase*1.38;
          z=center.z+(w-.39)*14+.50*Math.cos(s*TAU+time*.83);
          y=height(x,z)+.17+(1-phase)*(4.7+s*2.6);
          size=(.076+s*.153)*smooth(.01,.12,phase)*(1-smooth(.78,1,phase));
        } else {
          const t=age/1.47,a=i*2.399+u*.62,spread=.22+t*(.79+v*2.7);
          x=burstX+Math.cos(a)*spread;z=burstZ+Math.sin(a)*spread;
          y=height(x,z)+.64+t*(2.79+w*2.31)-t*t*(2.19+v);
          size=(.095+s*.196)*smooth(0,.14,t)*(1-smooth(.63,1,t));
        }
        transform.position.set(x,y,z);
        transform.rotation.set(w*TAU+time*(1.14+t),time*.74+u*TAU,s*TAU+time*(.63+v));
        transform.scale.setScalar(size);
        transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

function pavilionGrove(add,height,center,random){
  const grove=["#375449","#48604b","#527557","#687d59","#758661"];
  const z=center.z-11.83;
  for(const side of [-1,1]){
    for(let i=0;i<13;i++){
      const x=center.x+side*(1.74+i*.89),base=height(x,z),h=.63+random()*.13;
      add("box",x,base+h*.32,z,.87,h*.68,.52,i%3?"#777d6d":"#8d8876",{finish:"stone"});
      add("box",x,base+h*.80,z,.91,.155,.63,i%2?"#778177":"#929583",{finish:"stone"});
      add("box",x,base+h,z,.904,.099,.71,"#5f716c",{finish:"stone"});
      if(i%4===0)add("trunk",x-.31,base+h*.6,z,.34,h*1.33,.57,"#988c77",{finish:"stone"});
    }
  }
  for(let i=0;i<31;i++){
    const band=i<14?-11.75:-16.81,slot=i<14?i-6.5:i-22.0;
    const x=center.x+slot*(i<14?1.90:2.29)+(random()-.5)*1.3;
    const z=center.z+band-random()*4.73,y=height(x,z);
    const trunk=3.09+random()*3.1,lean=(random()-.5)*.31;
    const size=1.05+random()*1.39;
    add("trunk",x+lean*.38,y+trunk*.36,z,.31+trunk*.048,trunk*.86,.34,"#6d5543",{tilt:lean,finish:"wood"});
    for(let j=0;j<8;j++){
      const az=j*2.399,spread=(.34+.66*random())*size;
      const depth=trunk*(.64+.32*random());
      const px=x+Math.cos(az)*spread+lean*depth*.40,pz=z+Math.sin(az)*spread;
      const s=size*(.84+random()*.64);
      add("rock",px,y+depth,pz,s*1.61,s*.83,s*1.27,grove[(i+j)%grove.length],
        {turn:az,tilt:random()*.38,shadow:false});
      for(let k=0;k<3;k++){
        const turn=az+k*2.399,edge=spread*(.46+random()*.43);
        add("dart",px+Math.sin(turn)*edge,y+depth+random()*.52,pz+Math.cos(turn)*edge,
          s*.61,s*.66,s*.55,grove[(i+j+k+2)%grove.length],{turn,tilt:.88,finish:"herb",shadow:false});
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
  const floor=inlaidStone(garden,height,center,total);
  const drift=fallingPetals(garden,center,height,total);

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

  gardenPavilion(garden,height,center.x-.22,center.z-6.68);
  for(const [x,z,size,turn] of [[-6.85,-4.94,4.21,.73],[7.05,-6.11,4.84,1.84],
    [-9.92,-8.36,4.51,.98],[9.37,-9.8,4.93,1.35]]){
    blossomTree(add,height,center.x+x,center.z+z,size,turn,random);
  }
  pavilionGrove(add,height,center,random);
  for(const side of [-1,1])for(let i=0;i<45;i++) {
    const x=side*(4.83+random()*4.15),z=center.z+3.32-random()*10.5,y=height(x,z),stem=.15+random()*.51;
    add("trunk",x,y+stem*.46,z,.023,stem,.027,"#58734d",{finish:"wood",shadow:false});
    const tint=paperColors[i%paperColors.length];
    for(let j=0;j<3;j++) {
      const a=j*TAU/3+i*.38;
      add("orb",x+Math.sin(a)*.082,y+stem,z+Math.cos(a)*.081,.172,.094,.168,tint,{shadow:false});
    }
  }
  for(const side of [-1,1])for(let i=0;i<23;i++){
    const a=.901+i*.12,x=center.x+side*(5.88+Math.sin(a)*1.51+random()*.96);
    const z=center.z+2.69-i*.45+random()*.49,y=height(x,z);
    const size=.28+.61*random();
    add("rock",x,y+size*.26,z,size*1.71,size*.84,size*1.38,i%3?"#516b49":"#6d7953",{turn:i*.77,shadow:i%3===0});
    for(let j=0;j<7;j++){
      const a=j*2.399,r=.21+random()*.84,px=x+Math.cos(a)*size*r,pz=z+Math.sin(a)*size*r;
      const shade=paperColors[(i+j*3)%paperColors.length];
      add("dart",px,y+size*(.61+random()*.27),pz,.21,.165,.21,shade,{turn:a,tilt:.61,finish:"herb",shadow:false});
      add("dart",px,y+size*.22,pz,.33,.31,.36,j%2?"#749261":"#537148",{turn:a+.7,finish:"herb",shadow:false});
    }
  }
  flush();
  const pose=new T.Object3D(),bract=new T.Object3D();
  let visibleBlooms=0;
  return {time:clocks,get blooms(){return visibleBlooms;},get report(){return {lit:floor.lampCount.value,petals:drift.count};},
    update(quality,ratio,frame){
    const active=frame?.gardenSeals??0;
    floor.lampCount.value=active;
    floor.tick.value=frame?.still?0:clocks.value;
    drift.update(active,clocks.value,Boolean(frame?.still||quality==="light"));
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
