import * as T from "three";
import { PI, batches, joint, mat, seeded, smooth } from "./visual.mjs";
import { curvedTileRoof } from "./garden-pavilion.mjs";
import { forgeWorkshopSurface, furnaceFire } from "./forge-materials.mjs";
import { forgeMistTexture } from "./forge-court.mjs";

const masonry=["#655350","#725953","#543f43","#8a6255","#7e6358"];
const slate=["#65676d","#827971","#50545d","#938377"];
const cedar="#5b3835",trim="#a37958",endGrain="#4e3738";
const plaster="kilnPlaster",brick="emberBrick",wood="cedarGrain";
const materialFor=finish=>[plaster,brick,wood].includes(finish)?forgeWorkshopSurface(finish):mat("#ffffff",finish);

function timberHall(parent,open,distant,random){
  const {add,flush}=batches(parent,materialFor);
  const box=(x,y,z,w,h,d,tone,finish=wood,pitch=0)=>add("box",x,y,z,w,h,d,tone,{finish,pitch});
  for(const side of [-1,1])for(let i=0;i<7;i++){
    const x=(i-3)*.51,z=side*1.39;
    box(x,.115,z,.512,.26+(random()-.5)*.038,.205,slate[(i+side+4)%4],brick);
    box(side*1.68,.117,(i-3)*.434,.19,.251,.435,slate[(i+side+6)%4],brick);
  }
  box(0,.107,0,3.17,.24,2.62,"#625454",brick);
  for(const side of [-1,1]){
    box(side*1.55,1.19,0,.17,1.92,2.62,open?"#8a6d5f":"#a28367",plaster);
    box(side*1.66,.44,0,.085,.167,2.80,endGrain);
    for(const z of [-1.29,0,1.28]){
      box(side*1.60,1.20,z,.18,2.11,.187,cedar);
      box(side*1.60,.239,z,.26,.24,.27,"#6e625d",brick);
    }
    box(side*1.59,1.98,0,.17,.171,2.78,trim);
  }
  box(0,1.19,-1.22,3.25,1.93,.18,"#856a58",plaster);
  box(0,1.96,-1.32,3.41,.156,.205,cedar);
  for(const side of [-1,1]){
    box(0,2.03,side*1.40,3.62,.191,.232,endGrain);
    box(0,2.113,side*1.50,3.67,.069,.107,trim);
    for(let i=0;i<11;i++)box((i-5)*.317,2.061,side*1.52,.088,.091,.369,i%3===0?trim:cedar,wood,side*.21);
    for(let i=0;i<5;i++) {
      const h=.073+(.55-Math.abs(i-2)*.195);
      box(side*1.669,2.12+h*.37,(i-2)*.465,.154,h,.467,i%2?"#664541":"#76534d");
    }
  }
  if(!open){
    for(const side of [-1,1]){
      box(side*1.09,1.16,1.23,1.08,1.92,.117,"#ba9776",plaster);
      box(side*1.06,1.28,1.31,.80,.76,.083,"#66524b");
      box(side*1.06,1.28,1.36,.69,.637,.034,"#eab576", "glow");
      for(let i=0;i<5;i++)box(side*1.06+(i-2)*.122,1.28,1.391,.028,.65,.029,cedar);
      for(const dy of [-.245,.035,.245])box(side*1.06,1.28+dy,1.40,.708,.025,.035,cedar);
    }
    for(let i=0;i<6;i++)box((i-2.5)*.151,.895,1.288,.147,1.47,.121,i%3===0?"#6e514a":cedar);
    for(const y of [.41,1.31])box(0,y,1.376,.94,.078,.043,endGrain);
    add("ring",.275,.94,1.406,.123,.123,.121,"#c49063",{finish:"metal"});
  }
  flush();
  const roof=joint(parent,0,.12,0);
  roof.scale.set(.502,.625,.788);
  const tints=open?["#4f4d59","#383640","#827172"]:["#6c665f","#3c414b","#977c6e"];
  curvedTileRoof(roof,tints,["#453f48",cedar,"#706058"],distant);
}

function stoneKiln(parent,clock,heat,variant,random){
  const {add,flush}=batches(parent,materialFor);
  const box=(x,y,z,w,h,d,tone,finish=brick,tilt=0)=>add("box",x,y,z,w,h,d,tone,{finish,tilt});
  box(0,.11,.03,2.09,.32,1.73,"#655453");
  box(0,.76,-.54,1.79,1.28,.33,"#554247");
  box(0,1.62,-.14,1.81,.46,1.12,"#76615e");
  for(const side of [-1,1])for(let row=0;row<4;row++)for(let run=0;run<3;run++){
    const z=-.54+run*.541+(row%2?.048:-.048);
    box(side*.742,.31+row*.292,z,.353,.288,.522,masonry[(row+run+(side+1))%masonry.length]);
  }
  for(let i=0;i<=12;i++){
    const a=.085+(PI-.17)*i/12;
    box(Math.cos(a)*.696,.742+Math.sin(a)*.579,.620,.187+random()*.024,.256,.359,
      masonry[(i+variant)%masonry.length],brick,a-PI/2);
  }
  box(0,.27,.596,1.49,.216,.63,"#574744");
  for(let i=0;i<4;i++)box((i-1.5)*.235,.414,.722,.071,.215,.057,"#493b3d","metal");
  const cx=variant%2?.24:-.32;
  for(let row=0;row<11;row++){
    const ty=1.57+row*.228,tones=masonry[(row+variant)%masonry.length];
    box(cx,ty,-.478,row%2?.663:.681,.222,row%2?.602:.635,tones);
    for(const side of [-1,1])box(cx+side*.169+(row%2?.013:-.013),ty,-.147,.326,.218,.075,masonry[(row+variant+(side+2))%masonry.length]);
  }
  box(cx,4.021,-.475,.802,.165,.753,"#4e3c44");
  box(cx,4.118,-.475,.779,.055,.724,"#675454");
  box(cx,4.147,-.475,.527,.024,.495,"#392b33");
  const fire=furnaceFire(clock,heat);
  fire.scale.set(1.27,1.12,1);
  fire.position.set(0,.289,.558);
  parent.add(fire);
  for(let i=0;i<12;i++){
    const x=(random()-.5)*1.35,sz=.121+random()*.112;
    add("pebble",x,.327+random()*.066,.651+random()*.202,sz,sz*.71,sz,i%3?"#a96946":"#ec9960",
      {finish:i%3?"stone":"glow",shadow:false});
  }
  flush();
}

function toolBench(parent,variant){
  const {add,flush}=batches(parent,materialFor);
  const x=variant%2?.83:-.80,z=.81;
  add("box",x,.84,z,.99,.16,.52,"#855741",{finish:wood});
  for(const side of [-1,1])for(const along of [-1,1])add("box",x+side*.399,.409,z+along*.183,.108,.78,.111,cedar,{finish:wood});
  add("box",x,.355,z,.923,.093,.414,endGrain,{finish:wood});
  add("box",x-.112,1.00,z,.346,.239,.292,"#56545a",{finish:"metal"});
  add("box",x-.061,1.13,z,.651,.107,.246,"#93847b",{finish:"metal"});
  add("cone",x+.285,1.14,z,.227,.338,.205,"#797780",{tilt:-PI/2,finish:"metal"});
  for(let i=0;i<7;i++){
    const ax=x-.28+(i%3)*.252,ay=.49+(i-i%3)*.052;
    add("trunk",ax,ay,z+.03,.215,.414,.203,i%2?trim:"#986249",{pitch:PI*.5,finish:wood});
  }
  for(let i=0;i<6;i++){
    add("box",x+.77,.087+i*.13,z-.10,.135,.12,.44,i%2?"#8c5744":trim,{turn:i%2?.43:-.26,finish:wood});
  }
  flush();
}

function ridgelines(root){
  const random=seeded(70211);
  for(const [layer,z,amplitude,color] of [[0,-35,10.4,"#76535d"],[1,-51,17.7,"#70566a"],[2,-66,21.3,"#64526f"]]){
    const positions=[],shades=[],faces=[];
    const tint=new T.Color(color).multiplyScalar(.91);
    const count=59;
    for(let i=0;i<count;i++){
      const x=(i-29)*2.45,crest=(.38+.22*Math.cos(i*.39+layer)+.26*Math.sin(i*.131+layer*2)**2+random()*.27)*amplitude;
      const shelf=z+Math.sin(i*.43)*3.1+random()*1.8;
      positions.push(x,-1.8,shelf+2.2,x+random()*.52,crest*.53,shelf+.91,x,crest,shelf-.38,x,-3.8,shelf-4.5);
      for(let j=0;j<4;j++){
        const value=(.82+random()*.19)*(j===2?1.12:1);
        shades.push(tint.r*value,tint.g*value,tint.b*value);
      }
      if(i+1<count)for(let j=0;j<3;j++){
        const a=i*4+j,b=a+4;
        faces.push(a,b,a+1,b,b+1,a+1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(shades,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
    const mountain=new T.Mesh(geo,mat);
    mountain.userData={geometry:true,material:true};root.add(mountain);
  }
}

export function forgeDistrict(root,height,field){
  const time={value:0},heat={value:1},fires=[],smoke=[];
  const layout=field.props.filter(([kind])=>kind==="house"||kind==="forge")
    .map(([kind,x,z])=>[kind,x,z,1]).concat([["forge",-9.31,-19,1.18],["forge",8.55,-21.6,1.15],["house",11.32,-24.11,.95]]);
  ridgelines(root);
  for(const [i,[kind,x,z,scale]] of layout.entries()){
    const base=height(x,z),ward=joint(root,x,base,z),open=kind==="forge";
    ward.scale.setScalar(scale);
    const rand=seeded(18223+i*1091);
    timberHall(ward,open,i>=3,rand);
    if(open){
      const forge=joint(ward,i%2?.38:-.40,0,.208);
      stoneKiln(forge,time,heat,i,rand);
      toolBench(ward,i);
      if(i<3){
        const light=new T.PointLight("#ff8f46",15,5.7,1.82);
        light.position.set(x+(i%2?.38:-.4),base+.91,z+1.62);root.add(light);
        fires.push(light);
        for(let j=0;j<6;j++){
          const material=new T.SpriteMaterial({map:forgeMistTexture(),color:j<2?"#534254":"#8a7580",
            transparent:true,depthWrite:false,opacity:0});
          const puff=new T.Sprite(material);
          puff.userData.material=true;root.add(puff);
          smoke.push({puff,x:x+(i%2?.62:-.72),y:base+4.16,z:z-.26,shift:(j/6+i*.18)%1});
        }
      }
    }
  }
  const marks=batches(root);
  const brakeLights=[];
  for(const {z} of field.steam){
    for(const side of [-1,1]){
      const edge=side*2.14,y=height(edge,z);
      for(let i=0;i<4;i++)marks.add("box",edge,y+.034,z+(i-1.5)*.162,.51,.107,.092,i%2?"#b78b4d":"#53474c",{turn:.43*side,finish:"metal"});
      const mat=new T.MeshStandardMaterial({color:"#502b24",emissive:"#ff7d36",emissiveIntensity:0});
      const eye=new T.Mesh(new T.BoxGeometry(.146,.045,.226),mat);
      eye.position.set(edge+side*.202,y+.094,z+.32);
      eye.userData={geometry:true,material:true};root.add(eye);brakeLights.push(mat);
    }
  }
  marks.flush();
  let pulse=0,signal=0;
  return {heat,update(quality,scale,frame){
    const t=frame.still?0:frame.time;
    time.value=t;
    signal=Number(frame.steamActive);
    for(const eye of brakeLights)eye.emissiveIntensity=signal?(.52+.26*Math.sin(t*8.5)**2):.04;
    for(const [i,{puff,x,y,z,shift}] of smoke.entries()){
      const life=(shift+t*.242)%1;
      puff.visible=(quality!=="light"&&scale>=.78)||i%2===0;
      puff.position.set(x+life*life*1.95+Math.sin(life*6.1+i*.4)*life*.23,y+life*2.71,z-life*.63);
      puff.scale.set(.43+life*1.73,.59+life*1.52,1);
      puff.material.rotation=life*.91+shift;
      puff.material.opacity=(.32+pulse*.17)*smooth(0,.18,life)*(1-smooth(.45,1,life));
    }
  },react(pose,still){
    pulse=!still&&(pose?.element==="forgeSlam"||pose?.element==="ember")?pose.contact:0;
    const t=time.value;
    heat.value=.89+.105*Math.sin(t*4.6)**2+pulse*.75;
    for(const [i,lamp] of fires.entries())lamp.intensity=10.2+Math.sin(t*7.3+i*1.7)*1.7+pulse*18.5;
  },get report(){return {workshops:layout.length,litHearths:fires.length,steamWarning:Boolean(signal),flare:pulse};}};
}
