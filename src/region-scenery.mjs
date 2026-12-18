import * as T from "three";
import { PI, TAU, batches, joint, mat, put, seeded, smooth } from "./visual.mjs";

export const regionalLight = {
  village:{key:"#ffe8bd",rim:"#a7d9df",keyPower:7.0,rimPower:7.3},
  forge:{key:"#ffd1a4",rim:"#bccde4",keyPower:8.6,rimPower:7.4},
  pier:{key:"#ffebc9",rim:"#a2e7df",keyPower:7.9,rimPower:9.2},
  market:{key:"#ffd09a",rim:"#afbef8",keyPower:10.5,rimPower:9.8},
  valley:{key:"#fff0c8",rim:"#bbefec",keyPower:7.3,rimPower:10.6},
  garden:{key:"#ffdfbe",rim:"#f3b9da",keyPower:8.3,rimPower:8.2},
  castle:{key:"#ffe1af",rim:"#a7c5ff",keyPower:8.8,rimPower:10.2},
  ridge:{key:"#ffcd8e",rim:"#d7deec",keyPower:9.0,rimPower:7.1},
  jangyard:{key:"#ffd598",rim:"#c6b3fa",keyPower:9.8,rimPower:8.9},
  observatory:{key:"#e4eaff",rim:"#9eeadb",keyPower:7.6,rimPower:10.5}
};

const bronze="#b39569", iron="#4f595c";
const brass={finish:"metal"}, stone={finish:"stone"}, wood={finish:"wood"};
const turf={finish:"herb",shadow:false};
const jarProfile=[[0,0],[.25,0],[.28,.045],[.29,.11],[.39,.30],[.45,.56],[.43,.78],[.35,.92],
  [.29,.98],[.29,1.03],[.32,1.06],[.32,1.10],[.26,1.10],[.25,1.02],[.23,.93],[.34,.70],[.36,.51],[.27,.20],[0,.13]];
const jarShape=new T.LatheGeometry(jarProfile.map(([x,y])=>new T.Vector2(x,y)),36);
const glaze=[];
const shade=new T.Color();
const jarPositions=jarShape.attributes.position;
for(let i=0;i<jarPositions.count;i++){
  const x=jarPositions.getX(i),y=jarPositions.getY(i),z=jarPositions.getZ(i),azimuth=Math.atan2(x,z);
  const slip=.77+smooth(.29,.65,y)*.18+Math.sin(y*138+Math.sin(azimuth*6)*.61)*.055;
  const lip=smooth(.97,1.06,y),vein=.96+Math.sin(azimuth*13+y*7)*.033+Math.sin(azimuth*31-y*21)*.018;
  shade.setRGB(slip*vein+lip*.11,slip*.94*vein+lip*.088,slip*.87*vein+lip*.065);
  glaze.push(shade.r,shade.g,shade.b);
}
jarShape.setAttribute("color",new T.Float32BufferAttribute(glaze,3));
const clays=new Map();

export function clay(root,x,y,z,size,color,turn,covered){
  if(!clays.has(color))clays.set(color,new T.MeshStandardMaterial({color,vertexColors:true,roughness:.41,metalness:.075}));
  const jar=joint(root,x,y,z);
  jar.scale.setScalar(size);
  jar.rotation.y=turn;
  const body=new T.Mesh(jarShape,clays.get(color));
  body.castShadow=body.receiveShadow=true;
  jar.add(body);
  if(covered){
    put(jar,"disk",0,1.103,0,.69,.068,.69,"#6e5450",stone);
    put(jar,"trunk",0,1.164,0,.15,.090,.14,"#a17b65",stone);
  }
}

function cord(root,points,color,radius=.034){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const mesh=new T.Mesh(new T.TubeGeometry(curve,Math.max(16,points.length*3),radius,6,false),mat(color,"fabric"));
  mesh.userData.geometry=true;
  mesh.receiveShadow=true;
  root.add(mesh);
}

function flag(root,top,color,phase,pennants){
  const geometry=new T.PlaneGeometry(1,1,12,5);
  const fabric=new T.MeshStandardMaterial({color,roughness:.86,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,fabric);
  mesh.position.set(...top);
  mesh.userData.geometry=mesh.userData.material=true;
  geometry.boundingSphere=new T.Sphere(new T.Vector3(.53,-.21,0),.91);
  mesh.receiveShadow=true;
  root.add(mesh);
  pennants.push({geometry,phase});
}

function waveFlag({geometry,phase},time){
  const p=geometry.attributes.position,uv=geometry.attributes.uv;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i)-1;
    const swing=Math.sin(u*6.6-time*5.1+phase),flutter=Math.sin(u*11.2-time*7.4+phase);
    p.setXYZ(i,u*(1.28+(v+.5)*.24),v*(.45-u*.12)-u*u*.18+.046*swing*u, u*(.27*swing+.090*flutter));
  }
  p.needsUpdate=true;
  geometry.computeVertexNormals();
}

export function buildRegionalScenery(parent,field,height,{arena=false}={}){
  const {id}=field;
  if(!regionalLight[id]) return null;
  const root=joint(parent);
  const batch=batches(root),rand=seeded(9186+[...id].reduce((sum,c)=>sum+c.charCodeAt(0),0));
  let sets=0;
  const pennants=[],instruments=[];
  const add=batch.add;
  const range=(min,max)=>min+(max-min)*rand();
  function cluster(x,z,build){
    const y=height(x,z);
    sets++;
    build(x,y,z);
  }
  function slabs(x,y,z,count,colors,span=.94){
    for(let i=0;i<count;i++){
      const ox=range(-span,span),oz=range(-span*.68,span*.68),size=range(.23,.88);
      const py=height(x+ox,z+oz);
      add("rock",x+ox,Math.max(py,y-.24)+size*.14,z+oz,size,range(.23,.56)*size,size*.75,
        colors[i%colors.length],{...stone,turn:range(0,TAU),pitch:range(-.12,.18)});
    }
  }
  function planting(x,y,z,tint){
    add("disk",x,y+.085,z,1.24,.18,1.15,"#83776b",stone);
    for(let i=0;i<11;i++){
      const angle=i*2.4,rad=(i%5)*.112,px=x+Math.cos(angle)*rad,pz=z+Math.sin(angle)*rad;
      const stem=range(.22,.59);
      add("trunk",px,y+.17+stem*.40,pz,.026,stem,.028,"#64814e",{tilt:Math.sin(angle)*.18,shadow:false});
      add("dart",px,y+.17,pz,.23,stem*.83,.32,i%3?"#6d904d":"#b0b76b",{...turf,turn:angle});
      for(let k=0;k<5;k++){
        const a=k*TAU/5+angle;
        add("pebble",px+Math.cos(a)*.054,y+.16+stem*.87,pz+Math.sin(a)*.054,.104,.051,.092,
          (i+k)%4===0?"#f1d7b8":tint,{turn:-a,tilt:Math.cos(a)*.27,shadow:false});
      }
      add("orb",px,y+.19+stem*.88,pz,.084,.061,.084,"#e6a65d",{shadow:false});
    }
  }
  switch(id){
    case "village":
      for(const [x,z] of [[-6.4,1.8],[6.7,2.5],[-5.55,-4.4],[6.5,-6.2]])cluster(x,z, (x,y,z)=>planting(x,y,z,"#e6a189"));
      break;
    case "forge":
      for(const [x,z] of [[-5.10,-12.2],[7.35,-12.4],[-6.3,-4.75],[6.45,3.2]])cluster(x,z,(x,y,z)=>{
        add("box",x,y+.14,z,1.88,.28,1.25,"#54575a",stone);
        for(const dx of [-.77,.77]){
          add("box",x+dx,y+.63,z,.17,1.22,.23,"#45484d",brass);
          add("jewel",x+dx,y+1.07,z+.126,.093,.11,.065,bronze,brass);
        }
        add("box",x,y+.93,z,1.65,.12,.77,"#716359",brass);
        for(let i=0;i<5;i++){
          const px=x+(i-2)*.25;
          add("rail",px,y+.918,z,.10,1.14,.10,i%2?iron:"#85818a",{...brass,pitch:PI*.5,turn:i*.04});
        }
        add("bowl",x+.19,y+1.06,z,.74,.23,.68,"#44474f",brass);
        for(let i=0;i<13;i++){
          const a=i*2.4,r=range(.035,.26);
          add("pebble",x+.19+Math.cos(a)*r,y+range(1.16,1.25),z+Math.sin(a)*r,.16,.12,.17,
            i%4?"#5d3f3c":"#c37647",{finish:i%4?"stone":"glow",turn:a,shadow:false});
        }
        slabs(x,y,z+.91,8,["#695a53","#827265","#a58570"]);
      });
      break;
    case "pier":
      for(const [x,z] of [[-7.2,-15.3],[4.68,-15.64],[7.45,-7.4],[-6.6,-3.4]])cluster(x,z,(x,y,z)=>{
        add("trunk",x,y+.41,z,.44,.85,.47,"#645147",wood);
        add("disk",x,y+.78,z,.51,.13,.53,"#968470",wood);
        add("disk",x,y+.67,z,.49,.13,.50,"#4e6465",brass);
        const points=Array.from({length:51},(_,i)=>{
          const t=i/50,a=t*TAU*4.5,r=.15+.40*t;
          return [x-.51+Math.cos(a)*r,y+.045+.044*(1-t),z+.11+Math.sin(a)*r*.76];
        });
        cord(root,points,"#bd9d71",.029);
        add("sphere",x+.44,y+.22,z+.31,.39,.40,.39,"#c97857",{finish:"wood"});
        add("disk",x+.44,y+.22,z+.31,.401,.071,.401,"#d5cbb1",wood);
        for(let i=0;i<11;i++){
          const px=x+range(-.8,.8),pz=z+range(.40,1.05);
          add("pebble",px,height(px,pz)+.034,pz,.13,.069,.093,i%3?"#e7d7b5":"#879c98",
            {...stone,turn:range(0,TAU),shadow:false});
        }
      });
      break;
    case "market":
      for(const [x,z] of [[-5.05,-11.1],[5.8,-12.25],[-6.6,-4.5],[7.15,-5.4]])cluster(x,z,(x,y,z)=>{
        add("box",x,y+.21,z,1.56,.40,.98,"#785448",wood);
        add("box",x,y+.43,z,1.68,.11,1.08,"#a77b60",wood);
        for(const a of [-.48,0,.48]){
          const size=range(.62,.92);
          clay(root,x+a,y+.48,z-.11,size,a===0?"#99664f":"#817491",a*2,false);
          add("bowl",x+a,y+.54,z+.41,.39,.13,.29,"#a3805e",wood);
          for(let i=0;i<6;i++){
            add("orb",x+a+range(-.12,.12),y+range(.61,.67),z+range(.32,.48),.079,.069,.073,
              (i+Math.round(a*5)+4)%3?"#b55743":"#e3b269",{shadow:false});
          }
        }
        add("box",x,y+.38,z+.556,1.14,.29,.027,"#2e6972",{finish:"fabric"});
        for(let i=0;i<11;i++) add("box",x+(i-5)*.094,y+.30,z+.578,.044,.037,.010,"#dfbb88",{shadow:false});
      });
      break;
    case "valley":
      for(const [x,z] of [[-9.85,-14.9],[-.05,-15.1],[-6.70,-8.8],[3.8,-6.45]])cluster(x,z,(x,y,z)=>{
        for(let i=0;i<4;i++) add("rock",x+(i-1.5)*.17,y+.105+i*.155,z+i*.075,
          1.25-i*.18,.32-i*.03,.73-i*.08,i%2?"#87958a":"#7b8581",{...stone,turn:i*.37,pitch:.065*i});
        slabs(x,y,z+.33,12,["#7e9083","#b4aa93","#77847b"],1.17);
        for(let i=0;i<17;i++){
          const a=i*2.4,r=range(.30,1.08),px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
          add("dart",px,height(px,pz),pz,.26,range(.35,.85),.46,i%3?"#729052":"#afae77",{...turf,turn:a});
        }
      });
      break;
    case "garden":
      for(const [x,z] of [[-5.7,-13.9],[6.1,-14.3],[-4.7,-8.2],[5.0,-7.9],[-4.5,-2.2],[5.1,-2.3]])
        cluster(x,z,(x,y,z)=>{planting(x,y,z,"#dc8ca0");planting(x+(x>0?.88:-.88),y-.034,z+.63,"#e6b083");});
      break;
    case "castle":
      for(const [x,z] of arena?[[-5.85,.24],[5.76,-.45],[-6.66,-4.8],[6.55,-4.8]]:
        [[-5.58,3.8],[5.58,3.8],[-8.58,-11.42],[8.58,-11.42]])cluster(x,z,(x,y,z)=>{
        add("disk",x,y+.073,z,.89,.17,.89,"#777f7c",stone);
        add("bowl",x,y+.25,z,.63,.30,.63,"#53636e",stone);
        add("trunk",x,y+.66,z,.136,.90,.14,bronze,brass);
        add("disk",x,y+1.07,z,.52,.10,.52,"#827158",brass);
        add("sphere",x,y+1.31,z,.36,.45,.36,"#899bbd",{finish:"glow",shadow:false});
        for(let i=0;i<8;i++){
          const a=i*TAU*.125;
          add("rail",x+Math.cos(a)*.213,y+1.31,z+Math.sin(a)*.213,.023,.48,.023,bronze,brass);
        }
        add("bowl",x,y+1.58,z,.61,.19,.61,"#768b98",brass);
        add("jewel",x,y+1.745,z,.128,.22,.128,"#cead7a",brass);
      });
      break;
    case "ridge":
      for(const [x,z] of [[-5.20,-22.7],[6.22,-22.9],[-7.4,-10.1],[7.6,1.43]])cluster(x,z,(x,y,z)=>{
        add("rock",x,y+.30,z,1.10,.79,.86,"#a59378",{...stone,turn:rand()});
        add("trunk",x,y+1.35,z,.131,2.18,.139,"#765f51",wood);
        add("jewel",x,y+2.44,z,.15,.22,.15,"#dab286",brass);
        flag(root,[x+.07,y+2.28,z],"#b86e4e",x,pennants);
        flag(root,[x+.08,y+1.68,z],"#e1bd83",x+2,pennants);
        slabs(x,y,z+.48,13,["#998e72","#b2a583","#777862"]);
        for(let i=0;i<12;i++){
          const px=x+range(-1.5,1.5),pz=z+range(-1,1.9);
          add("dart",px,height(px,pz),pz,.43,range(.42,1.08),.64,i%2?"#ad9c62":"#c6ad74",{...turf,turn:range(0,TAU)});
        }
      });
      break;
    case "jangyard":
      for(const [x,z] of [[-5.36,-22.6],[5.88,-22.6],[-5.35,-4.38],[5.35,2.24]])cluster(x,z,(x,y,z)=>{
        add("disk",x,y+.062,z,2.38,.16,1.81,"#826c68",stone);
        for(let i=0;i<6;i++){
          const a=i*2.399,r=i===0?.11:range(.53,1.02);
          clay(root,x+Math.cos(a)*r,y+.15,z+Math.sin(a)*r*.62,i===0?1.56:range(.50,1.04),
            ["#83605c","#8d5d47","#6e6267","#a47357"][i%4],a,i%3!==2);
        }
        slabs(x,y,z+.84,7,["#8b766c","#a38877"]);
      });
      break;
    case "observatory":
      for(const [x,z] of [[-6.04,-24.9],[6.38,-25.45],[-5.33,-15.2],[6.63,-7.16]])cluster(x,z,(x,y,z)=>{
        add("disk",x,y+.10,z,1.55,.21,1.55,"#506a79",stone);
        add("bowl",x,y+.34,z,1.02,.34,1.02,"#758394",stone);
        add("trunk",x,y+.63,z,.24,.67,.24,"#b4a488",brass);
        const stand=joint(root,x,y+1.28,z);
        put(stand,"jewel",0,0,0,.20,.32,.20,"#a2d9ce",{finish:"glow",cast:false});
        const disks=[];
        for(let i=0;i<3;i++){
          const diameter=1.03-i*.18;
          disks.push(put(stand,"ring",0,0,0,diameter,diameter,.40,i%2?"#9eafba":"#d3b083",{...brass,cast:false}));
        }
        instruments.push({disks,phase:x*.67});
      });
      break;
  }
  batch.flush();
  let previousClock,previousLight;
  function update(time,still,light){
    const clock=still?0:time;
    if(clock===previousClock&&light===previousLight)return;
    previousClock=clock;
    previousLight=light;
    for(const [i,pennant] of pennants.entries()){
      if(!light||i%2===0)waveFlag(pennant,clock);
    }
    for(const {disks,phase} of instruments)for(const [i,ring] of disks.entries()){
      ring.rotation.set(.57+i*.75,clock*(.29-i*.09)+phase+i*.89,.24+i*.41);
    }
  }
  update(0,true,false);
  return {update,report:{region:id,sets,flags:pennants.length,instruments:instruments.length}};
}
