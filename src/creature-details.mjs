import { joint, put, TAU } from "./visual.mjs";
import { model, paint, stitch, swell } from "./character-craft.mjs";
import { taperedDetail } from "./sculpted-detail.mjs";

const tip=[[0,.018,.014],[.026,.038,.035],[.078,.045,.036],[.13,.026,.023],[.152,.004,.008]];
const drop=[[-.051,.003,.006],[-.036,.022,.016],[-.012,.028,.019],[.021,.019,.015],[.042,.006,.009]];

function leaf(parent,point,tilt,finish="#a99d67"){
  const branch=joint(parent,...point);
  branch.rotation.set(...tilt);
  model(branch,"etched leaf tip",tip,[0,0,0],finish,"glaze",{around:22});
  taperedDetail(branch,[[0,.014,-.012],[.004,.065,-.037],[.001,.125,-.024]],[.003,.006,.001],
    paint("brass","#d1bc89"),13).castShadow=false;
}

function buckle(parent,x,y,z,color,size=.088){
  const clasp=joint(parent,x,y,z);
  put(clasp,"ring",0,0,0,size,size*1.11,.64,paint("brass","#ab8863"),{cast:false});
  put(clasp,"jewel",0,0,-.008,size*.49,size*.63,size*.37,paint("glaze",color),{cast:false});
}

export function creatureDetails(body,groups,key){
  switch(key){
    case "sprig":
      for(const side of [-1,1])for(let i=0;i<2;i++){
        leaf(body,[side*(.269-i*.040),.60-i*.073,-.148],
          [-.89,-side*.63,side*(1.02+i*.26)],i?"#63875a":"#90a366");
      }
      break;
    case "spore":
      for(let i=0;i<8;i++){
        const a=i*TAU/8+.21;
        const fringe=joint(groups.crown,.599*Math.sin(a),.061,-.455*Math.cos(a));
        fringe.rotation.set(.24*Math.cos(a),-a,-.28*Math.sin(a));
        model(fringe,"hanging dew fringe",drop,[0,-.056,0],i%2?"#c3cab7":"#ddb995","glaze",{around:21});
      }
      break;
    case "pouch":
      for(const side of [-1,1]){
        const sack=groups.pouch.basket;
        const strap=joint(sack,side*.240,-.110,.281);
        strap.rotation.y=side*.78;
        for(let i=0;i<3;i++)leaf(strap,[side*.005,-.047+i*.050,-.002],[-.90,.07,side*(.43+i*.15)],"#84a89c");
      }
      buckle(groups.pouch.basket,0,-.064,.401,"#8bad98",.105);
      break;
    case "soot":
      for(const {node,side} of groups.soot.case){
        for(let i=0;i<4;i++){
          const flare=joint(node,side*(.329-i*.040),.129+i*.045,-.108+i*.123);
          flare.rotation.set(.57,-side*.31,side*.47);
          model(flare,"soot beetle copper scales",tip,[0,0,0],i%2?"#8d6652":"#a97b57","brass",{around:19});
        }
      }
      break;
    case "gForest":
      for(const side of [-1,1]){
        const crown=groups.crown;
        leaf(crown,[side*.58,.23,.32],[-.20,-side*.73,side*1.05],"#b4bc77");
        leaf(crown,[side*.49,.30,.28],[-.29,side*.44,-side*.76],"#99a663");
      }
      break;
    case "gForge":
      for(const {node,side} of groups.forge.plates){
        const guard=joint(node,side*.235,.501,-.149);
        guard.rotation.set(.63,0,side*.62);
        for(let i=0;i<3;i++){
          const x=(i-1)*.052;
          taperedDetail(guard,[[x,-.084,0],[x,-.021,-.013],[x+side*.028,.047,-.015],[x+side*.052,.097,-.006]],
            [.011,.015,.013,.003],paint("brass",i===1?"#f7cd84":"#a86c41"),16);
        }
      }
      break;
    case "gPier":
      for(const {branch,side,rank} of groups.reef.fans){
        const pearl=joint(branch,side*(.081+rank*.007),.164,-.090);
        model(pearl,"tapered shell pearls",drop,[0,0,0],"#c8f1d5","glaze",{around:20}).scale.set(.97,.97,.85);
      }
      break;
    case "gMarket":
      for(const side of [-1,1]){
        const glow=joint(groups.head,side*.124,.190,.012);
        glow.rotation.set(.56,0,-side*.49);
        for(let i=0;i<2;i++)leaf(glow,[side*.026*i,.006+i*.063,0],[.29,.18,-side*.75],"#f0bf8b");
      }
      break;
    case "gValley":
      for(const side of [-1,1]){
        const neck=joint(body,side*.202,1.355,-.610);
        neck.rotation.y=-side*.60;
        leaf(neck,[0,-.090,.016],[1.06,-side*.27,side*.82],"#9fd4d8");
        leaf(neck,[0,.012,0],[.48,side*.62,-side*.71],"#a1bea9");
      }
      break;
    case "gGarden":
      for(const side of [-1,1]){
        leaf(groups.head,[side*.171,.166,.016],[.59,-side*.67,-side*.78],"#d4ae73");
        leaf(groups.head,[side*.184,.139,.052],[.84,side*.44,-side*.97],"#e1bbb6");
      }
      break;
    case "gCastle":
      for(const {mantle,side} of groups.moonRegent.mantle){
        const rank=joint(mantle,side*.082,.043,-.029);
        buckle(rank,-side*.009,.015,-.035,"#b0c4de",.121);
        stitch(rank,[[-side*.053,-.010,-.026],[0,-.073,-.055],[side*.057,-.113,-.023]],.010,"#c3ab82","brass");
      }
      break;
    case "gRidge":
      for(const side of [-1,1]){
        const braid=joint(body,side*.207,1.355,-.643);
        braid.rotation.set(.31,-side*.48,side*.27);
        taperedDetail(braid,[[0,.016,.013],[side*.020,-.060,-.018],[side*.024,-.194,-.006],[side*.016,-.258,.019]],
          [.018,.022,.015,.002],paint("fur","#ead7af"));
      }
      break;
  }
}
