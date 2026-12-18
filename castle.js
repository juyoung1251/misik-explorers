"use strict";

const CASTLE_PLACES = [
  { name: "달맞이 다리", note: "다리를 건너 쌍회랑으로 들어가요." },
  { name: "쌍회랑", note: "왼쪽은 흑광, 오른쪽은 백은 봉인이에요." },
  { name: "달유리 대전", note: "달 문양 앞에서 월영 성주에게 말을 걸어요." }
];

const CASTLE_STANCES = [
  { name:"흑광 장막", counter:"그림자 파문", ink:"#a995ec", bright:"#ecd7ff", attack:"inkWave", chime:"inkWave", power:8 },
  { name:"백은 반월", counter:"달칼날", ink:"#91dccd", bright:"#e1ffef", attack:"ivoryArc", chime:"ivoryArc", power:10 },
  { name:"달유리 공명", counter:"별무리 낙하", ink:"#f8bf75", bright:"#fff1b2", attack:"glassFall", chime:"glassFall", power:13 }
];

const CASTLE_LAMPS = ["#f4b165","#88ddca","#be9fe7","#ee8889","#f6d382","#a2d391"];

function castleStance(seals) {
  return CASTLE_STANCES[Math.min(2, Math.floor(seals / 2))];
}

function castlePlace(z) {
  return CASTLE_PLACES[z > 5.65 ? 0 : z > -8.1 ? 1 : 2];
}

function castleElevation(z) {
  return Math.min(.80, Math.max(0, Math.floor((-z - 8.05) / .59) + 1) * .20);
}

function castleAnnex(x,z) {
  return FIELDS.castle.outlook.rooms.some(([left,back,right,front])=>x>=left&&x<=right&&z>=back&&z<=front);
}

function castleBoundary(x, z, flags) {
  const side = Math.abs(x);
  if (z > 6.05 && side > 3.42) return "다리 난간을 따라 북쪽으로 가요.";
  if (side > 10.38) return castleAnnex(x,z)?"":"회랑 가장자리예요.";
  if (z <= -8.1 && z > -10.65) {
    if (!(flags.inkSeal && flags.ivorySeal)) return "흑광·백은 회랑의 봉인을 풀면 성문이 열려요.";
    if (side > 2.75) return "가운데 계단으로 올라가요.";
  }
  return "";
}

function buildCastle(prop, arena = false) {
  const cream = "#d4c7a0", trim = "#a98a54", shade = "#64685f", charcoal = "#243d3e";
  const stone = ["#bcb89f", "#d5cbb1", "#e2d6b9", "#cdc6ae", "#c5c4af", "#dbceb1"];
  const box = (x,y,z,w,h,d,color,turn) => prop("box",x,y,z,w,h,d,color,turn);
  const disk = (x,y,z,w,h,d,color) => prop("disk",x,y,z,w,h,d,color);

  function floor(x,z,width,depth,top,pattern = stone) {
    box(x,top-.36,z,width,.68,depth,shade);
    box(x,top-.115,z,width+.09,.18,depth+.09,trim);
    box(x,top-.065,z,width,.13,depth,"#6b726b");
    const cols = Math.ceil(width / 1.04), rows = Math.ceil(depth / 1.04);
    const dx = width / cols, dz = depth / rows;
    for (let i=0;i<cols;i+=1) for (let j=0;j<rows;j+=1) {
      const px = x-width/2+(i+.5)*dx, pz = z-depth/2+(j+.5)*dz;
      const color = pattern[(i*7+j*11+i*j*3+rows)%pattern.length];
      box(px,top+.012,pz,dx-.036,.028,dz-.038,color);
      if ((i+j)%4 === 0) box(px-dx*.17,top+.029,pz+dz*.13,dx*.27,.009,.031,"#eee1bd",.41);
    }
  }

  function ledge(x,z,length,along,base) {
    const width = along ? .38 : length;
    const depth = along ? length : .38;
    box(x,base+.055,z,width,.11,depth,"#ece0a5");
    box(x,base+.125,z,width*.80,.04,depth*.97,trim);
    const count = Math.floor(length/1.12);
    for (let i=0;i<count;i+=1) {
      const p = (i-(count-1)/2)*1.12;
      box(x+(along?0:p),base+.153,z+(along?p:0),.17,.018,.17,"#765c3a",Math.PI/4);
    }
  }

  function column(x,z,base,height,weight = 1) {
    for (const [y,size,h,color] of [[.11,1.31,.22,shade],[.25,1.23,.14,trim],[.39,1.1,.18,cream],
      [height-.46,1.07,.17,cream],[height-.24,1.21,.22,trim],[height-.075,1.36,.15,cream]]) {
      box(x,base+y,z,size*weight,h,size*weight,color);
    }
    prop("trunk",x,base+height*.53,z,.88*weight,height-.60,.88*weight,"#b1b7a0");
    for (let i=0;i<8;i+=1) {
      const a=i*Math.PI/4;
      box(x+Math.cos(a)*.40*weight,base+height*.53,z+Math.sin(a)*.40*weight,.064,height-.88,.064,i<4?"#d6ceb1":"#8a9c8f");
    }
  }

  function lamp(x,z,base) {
    disk(x,base+.13,z,.60,.21,.60,trim);
    prop("trunk",x,base+.53,z,.14,.86,.14,"#7a6248");
    disk(x,base+.99,z,.61,.16,.61,trim);
    disk(x,base+1.085,z,.49,.06,.49,"#403b3c");
  }

  function window(x,y,z,r,warm) {
    const glass = warm ? ["#7c554b","#b27961","#d7ac75"] : ["#274652","#497a7c","#83aaa2"];
    prop("window",x,y,z,r*2.28,r*2.28,1,trim);
    prop("window",x,y,z+.026,r*2.15,r*2.15,1,"#29383e");
    prop("window",x,y,z+.039,r*2,r*2,1,glass[0]);
    for (let i=0;i<8;i+=1) {
      const a = i*Math.PI/4;
      prop("window",x+Math.sin(a)*r*.57,y+Math.cos(a)*r*.57,z+.049+i*.003,r*.46,r*.46,1,i%2?glass[1]:glass[2]);
    }
    box(x,y,z+.079,r*1.84,.064,.045,trim);
    box(x,y,z+.079,.064,r*1.84,.045,trim);
    prop("window",x,y,z+.11,r*.67,r*.67,1,"#ead4a0");
    prop("window",x+r*.12,y+r*.10,z+.13,r*.54,r*.54,1,glass[0]);
  }

  function rearWall(z,base) {
    box(0,base+3.74,z,25,7.6,.66,"#50645d");
    for (let row=0;row<9;row+=1) {
      const y=base+.38+row*.83;
      box(0,y,z+.345,25,.055,.045,"#334b49");
      for (let i=-7;i<=7;i+=1) box(i*1.67+(row%2)*.82,y+.41,z+.346,.047,.78,.043,"#415954");
    }
    for (const x of [-9.8,-5.2,5.2,9.8]) {
      column(x,z+.68,base,6.6,.84);
      box(x,base+6.68,z+.61,1.46,.14,.91,"#8b896c");
    }
    box(0,base+.39,z+.49,25,.48,.42,"#718779");
    box(0,base+6.99,z+.48,25,.26,.33,cream);
    window(0,base+4.17,z+.49,2.54,true);
    window(-7.5,base+4.02,z+.50,1.43,false);
    window(7.5,base+4.02,z+.50,1.43,false);
    for (const x of [-3.52,3.52]) {
      box(x,base+3.85,z+.55,1.11,2.94,.13,x<0?"#4e566b":"#885359");
      box(x,base+5.30,z+.66,1.47,.13,.18,trim);
      prop("window",x,base+4.03,z+.64,.51,.57,1,"#e7c387");
      box(x,base+2.44,z+.654,1.05,.08,.056,trim);
    }
  }

  function runner(z,length,base,width) {
    box(0,base+.036,z,width,.027,length,"#6c4755");
    for (const x of [-width*.45,width*.45]) {
      box(x,base+.054,z,.082,.017,length,"#d2a964");
      box(x*.91,base+.057,z,.033,.013,length,"#bc8272");
    }
    for (let i=-Math.floor(length/2)+1;i<length/2;i+=1) {
      box(0,base+.06,z+i,.35,.018,.35,"#a77166",Math.PI/4);
      box(0,base+.072,z+i,.14,.013,.14,"#e3be83",Math.PI/4);
    }
  }

  function moonFloor(z,base) {
    for (const [size,y,color] of [[5.61,.038,shade],[5.48,.053,trim],[5.28,.068,charcoal],[5.02,.083,"#779184"],[4.86,.096,"#485e5d"]]) {
      disk(0,base+y,z,size,.015,size,color);
    }
    for (let i=0;i<8;i+=1) {
      const a = i*Math.PI/4;
      box(Math.cos(a)*2.08,base+.113,z+Math.sin(a)*2.08,.25,.017,.25,"#debb7c",a);
    }
    disk(0,base+.121,z,1.82,.02,1.82,"#ecce90");
    disk(.28,base+.135,z-.15,1.54,.019,1.54,"#485e5d");
  }

  box(0,-2.06,0,67,.9,75,"#203335");
  if (arena) {
    floor(0,.7,27,19,0);
    rearWall(-8.5,0);
    floor(0,-5.98,18,2.65,.22,["#78817d","#8f9687","#9b9e8d"]);
    runner(-3.95,3.2,.22,3.4);
    moonFloor(-.38,0);
    for (const x of [-5.75,5.75]) lamp(x,-4.85,.22);
    return;
  }

  floor(0,10.65,7.28,9.2,0);
  floor(0,-.91,21.7,14.31,0);
  floor(13.35,1.55,5.12,3.40,0,["#9eaaa6","#bfc4ae","#a9b6b1","#c8c2a3"]);
  floor(21.51,-.61,11.28,11.36,0,["#acb7ad","#b4bcae","#ccd0b5","#9dacaa"]);
  ledge(13.39,-.15,5.28,false,0);
  ledge(13.39,3.26,5.28,false,0);
  ledge(27.14,-.61,11.34,true,0);
  ledge(21.56,-6.28,11.18,false,0);
  ledge(21.56,5.06,11.18,false,0);
  ledge(15.96,-3.16,6.12,true,0);
  ledge(15.96,4.14,1.76,true,0);
  for(const z of [-.15,3.25])for(const x of [11.55,14.49])column(x,z,0,2.85,.61);
  for (const x of [-1,1]) {
    const side=x*3.60;
    ledge(side,10.64,9.17,true,0);
    if(x<0)ledge(x*10.75,-.93,14.06,true,0);
    else {
      ledge(10.75,-4.05,7.72,true,0);
      ledge(10.75,4.68,2.89,true,0);
    }
    ledge(x*7.28,6.12,6.94,false,0);
    for (const z of [7.25,10.7,13.87]) {
      box(side,.39,z,.35,.77,.40,cream);
      box(side,.82,z,.48,.11,.48,trim);
    }
    box(side,.50,10.59,.13,.105,6.54,trim);
    for (const z of [4.33,-.6,-5.04]) column(x*10.17,z,0,3.72,.61);
    for (const z of [7.02,-4.8]) lamp(x*(z>0?3.25:9.4),z,0);
    for (const z of [12.0,8.6,4.9,.35,-4.6]) {
      if(x>0&&z===.35)continue;
      box(x*13.35,-.59,z,1.90,2.28,1.92,"#2e4a4b");
      box(x*13.35,.60,z,2.23,.14,2.18,"#4f6660");
    }
    const altar = x < 0 ? "#554e72" : "#88795c";
    disk(x*7.7,.09,-6.1,3.13,.15,2.55,trim);
    disk(x*7.7,.18,-6.1,2.96,.065,2.37,charcoal);
    disk(x*7.7,.23,-6.1,2.45,.053,1.95,altar);
    for (const offset of [-.75,.75]) box(x*7.7+offset,.268,-6.1,.25,.035,.25,cream,Math.PI/4);
    box(x*7.7,.32,-6.1,.57,.26,.59,cream,Math.PI/4);
    box(x*7.7,.49,-6.1,.46,.08,.47,trim,Math.PI/4);
    for (const z of [-9.1,-10.1]) {
      box(x*5.64,-.63,z,4.74,1.54,1.06,"#304b4a");
      box(x*5.64,.19,z,4.91,.11,1.11,"#58716b");
    }
    column(x*3.0,-8.27,0,3.08,.68);
    ledge(x*3.0,-9.40,2.53,true,.26);
  }
  runner(10.3,8.61,0,2.85);
  moonFloor(2.62,0);
  for (let step=0;step<4;step+=1) {
    const z=-8.345-step*.59, top=(step+1)*.20;
    floor(0,z,6.22,.59,top);
    box(0,top-.012,z+.265,6.27,.062,.075,trim);
    runner(z,.54,top,2.85);
  }
  floor(0,-14.9,21.73,9.05,.80);
  runner(-13.39,5.80,.80,2.85);
  moonFloor(-14.6,.80);
  for (const x of [-1,1]) {
    ledge(x*10.78,-14.93,8.96,true,.8);
    ledge(x*6.96,-10.49,7.43,false,.80);
    lamp(x*4.96,-13.3,.80);
    column(x*9.98,-14.8,.80,3.7,.75);
  }
  rearWall(-19.04,.8);
}

function castleStory(kind, flags) {
  if (kind === "challenge") return [
    ["서리", "이곳의 달유리는 답이 울릴 때마다 빛이 달라져요. 성주는 그 빛을 보고 탐험가가 걸어온 길을 읽죠."],
    ["월영 성주", "흑광과 백은을 지나 여기까지 왔군. 이제 여섯 영역의 문답으로 네 동료와 이 대전을 밝혀 다오."]
  ];
  if (kind === "ending") return [
    ["월영 성주", "여섯 번째 답이 울렸다. 이 성에 오래 머물던 어둠도 이제 걷히는구나."],
    ["서리", "대전의 달유리가 맑아졌어요. 오늘 틀렸던 답도 수첩에 남으니, 마을에서 천천히 돌아봐요."]
  ];
  if (flags.castleCurtain) return [["서리", "대전에는 여섯 빛깔이 모두 남아 있어요. 성주를 다시 만나거나 마을로 돌아갈 수 있어요."]];
  return [
    ["서리", "어서 와요. 나는 이곳의 달유리를 돌보는 성지기 서리예요."],
    ["서리", "왼쪽 흑광 회랑과 오른쪽 백은 회랑의 문답을 풀어 보세요. 두 빛이 모이면 가운데 계단이 열려요."]
  ];
}
