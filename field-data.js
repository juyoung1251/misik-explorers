"use strict";

const AREA_LABELS = {
  hygiene: "음식 위생관리", safety: "음식 안전관리", ingredients: "음식 재료관리",
  buying: "음식 구매관리", basics: "한식 기초 조리실무", menu: "한식 메뉴 조리"
};

const MENU_SEALS = [
  ["rice","밥"], ["porridge","죽"], ["soup","국·탕"], ["stew","찌개"],
  ["jeon","전·적"], ["raw","생채·회"], ["simmer","조림·초"], ["grill","구이"],
  ["seasoned","숙채"], ["stir","볶음"], ["kimchi","김치"]
].map(([topic,label]) => [label, STUDY_QUESTIONS.filter(q=>q.stage==="menu" && q.topic===topic).map(q=>q.id)]);

const CASTLE_TRIALS = ["hygiene", "safety", "ingredients", "buying", "basics", "menu"];

const MOVES = {
  local: { name: "탐험 일격", description: "이 지역 문제 · 균형 잡힌 공격", effect: "hit", power: 24, color: "#c4f096", mark: "✦" },
  water: { name: "물결치기", description: "위생 문제 · 안정적인 공격", area: "hygiene", effect: "water", power: 26, color: "#a4eaf9", mark: "≈" },
  leaf: { name: "잎날 회전", description: "재료 문제 · 두 번 공격", area: "ingredients", effect: "double", power: 28, color: "#c8ef79", mark: "✧" },
  ember: { name: "불씨 돌진", description: "한식 메뉴 문제 · 강한 공격", area: "menu", effect: "ember", power: 37, level: 2, color: "#ffa176", mark: "◆" },
  heal: { name: "회복 숨결", description: "이 지역 문제 · 체력 회복", effect: "heal", power: 34, level: 2, color: "#f8bbd6", mark: "+" },
  shield: { name: "방어 깨기", description: "지정된 영역 문제 · 방어 해제", effect: "break", power: 26, color: "#f9d58c", mark: "◇" },
  review: { name: "복습 일격", description: "전에 틀린 문제 · 맞히면 공격", effect: "hit", power: 29, color: "#fae2a6", mark: "↺" },
  recruit: { name: "동료로 영입", description: "정답을 맞히면 도감에 등록", effect: "recruit", color: "#f5cf83", mark: "✿" }
};

const SPECIES = {
  current: { name: "물결해달", model: "otter", color: "#419e99", pale: "#b5e5d2", detail: "#f1be7d", hp: 86, move: "water", note: "물이 흐르는 곳을 좋아하는 차분한 동료." },
  pebble: { name: "자갈집게", model: "crab", color: "#bb7358", pale: "#f3b17b", detail: "#9fc38b", hp: 104, move: "leaf", note: "넓은 조약돌 등껍질 덕분에 체력이 높아요." },
  acorn: { name: "불씨도토리", model: "seed", color: "#e27543", pale: "#ffd288", detail: "#b95038", hp: 92, move: "local", note: "작은 열매 아래에 따뜻한 빛을 품고 있어요." },
  spore: { name: "우산버섯", model: "mushroom", color: "#b96070", pale: "#f7ce9f", detail: "#f2a9a0", hp: 48, move: "leaf", note: "이슬숲의 버섯길에서 조용히 숨어 지내요." },
  sprig: { name: "이슬잎토끼", model: "rabbit", color: "#91a95c", pale: "#e7e3b0", detail: "#668b53", hp: 54, move: "leaf", note: "키 큰 풀 사이를 뛰어다니는 잎귀 생물." },
  soot: { name: "그을돌이", model: "beetle", color: "#87615b", pale: "#f2b48a", detail: "#ffc66e", hp: 58, move: "local", note: "기계 소리가 나면 호기심에 달려와요." },
  valve: { name: "증기뿔이", model: "goat", color: "#a79683", pale: "#f2ddc6", detail: "#dba05a", hp: 66, move: "local", note: "증기가 쉬는 틈에만 통로를 건너요." },
  kelp: { name: "꼬마해초", model: "fish", color: "#53a984", pale: "#b9ebae", detail: "#48bdbc", hp: 58, move: "water", note: "파도 대신 물길의 작은 물결을 따라가요." },
  shell: { name: "밤조개", model: "snail", color: "#a493ba", pale: "#e5c8cb", detail: "#d7a878", hp: 65, move: "water", note: "물이 빠지면 조개껍데기처럼 빛이 나요." },
  pouch: { name: "보따리너구", model: "otter", color: "#a07662", pale: "#f3c891", detail: "#70a399", hp: 62, move: "local", note: "시장의 마른 버섯 향을 아주 잘 알아요." },
  moth: { name: "등불나방", model: "moth", color: "#e1a652", pale: "#ffe0a0", detail: "#c37b51", hp: 56, move: "local", note: "해 질 녘 등불 가까이에서 날개를 펼쳐요." },
  stream: { name: "안개지느러미", model: "fish", color: "#6589bb", pale: "#c6e5e9", detail: "#c5a4dd", hp: 70, move: "water", note: "폭포 뒤 골짜기에만 몸을 드러내는 희소한 생물." },
  finch: { name: "솔방울새", model: "bird", color: "#c68f5d", pale: "#fbddaa", detail: "#739d75", hp: 64, move: "leaf", note: "샛길 위의 돌기둥에 둥지를 만들어요." },
  petal: { name: "꽃무늬달팽", model: "snail", color: "#d087a2", pale: "#f8cfce", detail: "#9f87bd", hp: 68, move: "leaf", note: "정원의 꽃잎과 함께 천천히 움직여요." },
  basket: { name: "밥풀새", model: "bird", color: "#d1ad73", pale: "#fff0cb", detail: "#c58170", hp: 62, move: "local", note: "쌀알을 닮은 머리 깃이 움직일 때마다 흔들려요." },
  gForest: { name: "우산장로", model: "mushroom", color: "#8e6598", pale: "#ead5b2", detail: "#c8a8d2", hp: 104, guardian: true, note: "이슬 연못 곁의 오래된 버섯 우산 아래에서 숲을 지켜요." },
  gForge: { name: "황동 등껍질", model: "beetle", color: "#ad674a", pale: "#ffca80", detail: "#fa9c58", hp: 110, guardian: true, note: "불씨 작업장의 수호 생물." },
  gPier: { name: "깊은물 집게", model: "crab", color: "#528aaf", pale: "#b2e6e3", detail: "#92a9ff", hp: 112, guardian: true, note: "푸른 부두의 수호 생물." },
  gMarket: { name: "달등불 큰나방", model: "moth", color: "#b1638c", pale: "#ffd9ab", detail: "#ffb478", hp: 109, guardian: true, note: "달빛시장의 수호 생물." },
  gValley: { name: "옹달샘 뿔사슴", model: "goat", color: "#667e9c", pale: "#cce3e3", detail: "#a6dcc2", hp: 116, guardian: true, note: "옹달샘 계곡의 수호 생물." },
  gGarden: { name: "꽃갓 왕관새", model: "bird", color: "#b86c87", pale: "#ffd4cc", detail: "#f9c771", hp: 126, guardian: true, note: "열한 가지 한식 조리의 봉인을 지키는 생물." },
  moonFawn: { name: "은달사슴", model: "goat", color: "#677f9d", pale: "#e6edf0", detail: "#acbaf5", hp: 74, move: "water", note: "백은 회랑에서 달빛을 모아요." },
  sootMoth: { name: "흑등나방", model: "moth", color: "#68507a", pale: "#c5acd9", detail: "#f4b77e", hp: 69, move: "local", note: "흑광 회랑의 등불을 따라 날아요." },
  gCastle: { name: "월영 성주", model: "regent", color: "#403452", pale: "#f2dfc4", detail: "#e9b875", hp: 120, guardian: true, note: "흑광과 백은의 봉인을 함께 지키는 성채의 수호 생물." },
  gustFinch: { name:"솔바람 솔개",model:"bird",color:"#b56c58",pale:"#f6d4ac",detail:"#8eb4c6",hp:84,move:"leaf",note:"바위 사이를 타고 부는 바람에 올라타요." },
  jarCrab: { name:"옹기집게",model:"crab",color:"#765a70",pale:"#e8ad7e",detail:"#75c6a3",hp:91,move:"water",note:"숨어들기 좋은 작은 옹기를 등껍질처럼 지고 다녀요." },
  cometFox: { name:"별빛꼬리",model:"rabbit",color:"#57619e",pale:"#f5e5be",detail:"#e5a9cb",hp:96,move:"ember",note:"비탈에 찍힌 발자국이 잠시 별처럼 반짝여요." },
  gRidge: { name:"바람갈기 수호자",model:"goat",color:"#916451",pale:"#f5c28a",detail:"#c5e6d1",hp:126,guardian:true,note:"고개의 종소리를 조율하는 수호자예요." },
  gJangyard: { name:"달옹기 장로",model:"crab",color:"#63476c",pale:"#ffcc9b",detail:"#80dfb4",hp:156,guardian:true,note:"수백 개 옹기에 한 가지씩 다른 향을 담아요." },
  gObservatory: { name:"별솥 지기",model:"regent",color:"#303b7c",pale:"#d6f5e5",detail:"#cf9ee7",hp:228,guardian:true,note:"별의 궤도를 따라 여섯 가지 시련을 돌려요." }
};

const STARTERS = ["current", "pebble", "acorn"];
const VILLAGE = {
  id: "village", name: "바람솥 마을", number: "마을", sky: "#adc8c0", grass: "#6a8959", path: "#b59f78", trees: "#527255", accent: "#edc37c",
  goal: "동료를 만나고 지도를 열어 떠날 지역을 골라요.",
  bounds:{left:-22,right:37,back:-24,front:17},
  outlook:{name:"물레 과수원",note:"마을 뒤 낮은 담을 돌면 물레방아와 돌담 과수원이 나와요.",site:[29.4,-5.2],entrance:[14.2,1.6],
    path:[[4.2,5.4],[10.2,3.4],[14.2,1.6],[19.3,1.7],[24.1,1.0],[28.9,-1.3],[29.4,-5.2],[28.3,-9.2],[28.7,-11.8],[26,-13.2],[23,-12.7],[18,-11.1],[13.8,-9.5],[9.1,-10.4]],
    pool:{x:24.4,z:-5.2,rx:3.0,rz:3.6,level:.25},blockers:[[25.2,-9.5,1.72]]},
  props: [
    ["house",-9,-7],["house",6,-8],["house",12,-5],["house",-13,1],
    ["tree",-10,5],["tree",-15,-8],["tree",11,6],["tree",13,-11],["tree",2,-13],
    ["lantern",3,1],["lantern",-3,1],["lantern",5,-3],["lantern",-6,-3],
    ["garden",10,1],["garden",-6,4],["crate",8,-6],["crate",-8,-4],["fence",-6,-10],["fence",6,4]
  ],
  points: [
    { kind: "care", x: -4, z: -2, label: "온돌 쉼터", action: "체력 회복" },
    { kind: "portal", x: 0, z: -6, label: "탐험 게시판", action: "지역 지도 열기" },
    { kind: "crew", x: 5, z: -2, label: "동료 우리", action: "동료 교체·도감" },
    { kind: "study", x: -6, z: 3, label: "학습 정류장", action: "오답·약점 확인" },
    { kind: "exam", x: 6, z: 3, label: "시험 정류장", action: "모의고사 열기" },
    { kind: "chest", flag:"outlook:village",x:29.4,z:-5.2,label:"과수원 보물함",action:"과수원 보물함 열기" }
  ]
};

const REGIONS = [
  {
    id: "forest", name: "이슬숲", area: "hygiene", number: "01", sky: "#a0c7bb", grass: "#638b59", path: "#a6966d", trees: "#426a50", accent: "#d9bc75",
    goal: "풀숲을 살피고, 버섯이 줄지은 길에서 작은 보물함을 찾아요.",
    bounds:{left:-37,right:25,front:17,back:-32},
    outlook:{name:"달이끼 샛숲",note:"이끼 등잔과 뿌리 아치 사이에 우산버섯이 숨어 있어요.",site:[-31,-20.8],
      path:[[-5.9,-5.7],[-11,-7.2],[-16,-9],[-19,-13],[-24,-16],[-29,-17],[-31,-21],[-27,-26],[-20,-25],[-14,-20],[-10.3,-15.2],[-8.9,-13.6],[-4.95,-13.6]],
      pool:{x:-26.3,z:-20.9,rx:3.1,rz:2.5,level:.48}},
    pond:{x:5.37,z:-10.45,rx:2.78,rz:2.67},
    forestTrees:[[-6.2,-11.98,2.26,1,true],[-9.0,-15.6,1.29,1],[-8.8,-5.21,1.06,-1],[-12.4,-8.92,1.22,1],
      [8.6,-14.22,1.74,-1],[9.79,-5.57,1.21,1],[10.8,-20.4,1.31,-1],[4.20,-22.96,1.18,1],
      [-4.64,-21.16,.97,-1],[-8.5,-22.44,1.18,1],[-6.9,4.81,1.30,1],[5.72,4.52,1.04,-1],
      [-6.23,-.10,1.07,1],[5.87,-3.34,1.11,1],[-1.85,-24.41,1.26,1],[10.4,.43,1.12,-1],
      [-17.8,-6.2,1.10,-1],[-21.1,-11.0,1.41,1],[-25.3,-13.2,1.17,-1],[-33.1,-14.8,1.42,1],
      [-34.1,-23.5,1.26,-1],[-30.6,-27.8,1.48,1],[-24.6,-29.7,1.21,-1],[-16.6,-24.2,1.24,1]],
    route:[[0,14],[.23,8],[-.75,2],[-2.3,-4],[-5.9,-5.7],[-11,-7.2],[-4.4,-8.9],[-4.95,-13.6],[0,-13]],
    props: [["grove",-9,1],["grove",9,-8],["grove",-12,-10],["grove",12,3],["mushrooms",-7,-6],["mushrooms",-9,-1],["mushrooms",-11,-4],["rock",7.15,-14.56],["pond",5.37,-10.45,5.56,5.34],["flowers",3,5]],
    wild: [{ key:"sprig",x:3,z:1,mode:"hide" }, { key:"spore",x:-8,z:-5,mode:"hide" }, { key:"sprig",x:7,z:-6,mode:"roam" },{key:"spore",x:-28.8,z:-24.55,mode:"hide"}],
    points: [{ kind:"chest",x:-11,z:-7,label:"버섯길 보물함",action:"보물함 열기" },{kind:"chest",flag:"outlook:forest",x:-31.2,z:-20.8,label:"달이끼 보물함",action:"달이끼 보물함 열기"}],
    boss: { key:"gForest",x:0,z:-13,area:"safety" }
  },
  {
    id: "forge", name: "불씨 작업장", area: "safety", number: "02", sky: "#ccaa86", grass: "#aa8061", path: "#bd9773", trees: "#827953", accent: "#ffaf72",
    goal: "김이 잦아들 때 작업 통로를 건너 증기뿔이의 문을 열어요.",
    bounds:{left:-38,right:23,back:-31,front:16},
    outlook:{name:"잿빛 수로",note:"서쪽 작업대 뒤에서 오래된 수차와 뜨거운 굴뚝을 찾아요.",site:[-30.5,-16.8],entrance:[-13.4,2.5],
      path:[[-4.1,4.4],[-9.3,3.9],[-13.4,2.5],[-18.4,-1.9],[-22.5,-6.3],[-26,-8.6],[-30,-12],[-30.5,-16.8],[-30.8,-21.7],[-26.1,-25],[-19.7,-24],[-15.3,-19.7],[-12.2,-16],[-8.6,-14.4]],
      pool:{x:-25.6,z:-16.5,rx:2.93,rz:4.62,level:.22},blockers:[[-24.0,-21.35,2.0]]},
    props: [["house",-9,-7],["forge",7,-8],["rock",8,0],["rock",-7,0],["forge",-11,-3],["fence",8,-11],["fence",-6,4],["lantern",-3,3],["lantern",3,3],["crate",7,-6]],
    wild: [{ key:"soot",x:4,z:1,mode:"chase" }, { key:"soot",x:-7,z:-5,mode:"chase" }, { key:"valve",x:3,z:-8,mode:"roam", flag:"rescue" },{key:"soot",x:-28.2,z:-23.3,mode:"hide"}],
    points: [{ kind:"rescue",x:0,z:-9,label:"증기뿔이의 문",action:"빗장 열고 구출" },{kind:"chest",flag:"outlook:forge",x:-30.5,z:-16.8,label:"수로 보물함",action:"수로 보물함 열기"}],
    steam: [{x:0,z:1,w:4},{x:0,z:-4,w:4}],
    boss: { key:"gForge",x:1,z:-14,area:"ingredients",canopy:{halfWidth:5.18,front:3.08} }
  },
  {
    id: "pier", name: "푸른 부두", area: "ingredients", number: "03", sky: "#9fc8d0", grass: "#79a6a5", path: "#b0ad83", trees: "#5d8e84", accent: "#9de0e4",
    goal: "물가의 해초와 바위 곁 생물을 찾아요. 물이 빠지면 모래 샛길이 열려요.",
    bounds:{left:-38,right:21,back:-26,front:16},
    outlook:{name:"조개바람 잔교",note:"서쪽 모래길 끝의 나무 잔교를 건너 등대 아래를 살펴봐요.",site:[-30.2,-22.2],entrance:[-12.5,3.6],
      path:[[-4,3],[-8.5,4.6],[-12.5,3.6],[-16.6,1.6],[-21.4,-2.4],[-27,-6],[-30.2,-11.2],[-30.2,-16.55],[-30.2,-22.2]],
      deck:{x:-30.2,z:-18.45,width:3.84,depth:10.5,level:.43}},
    props: [["grove",-12,-4],["rock",6,-4],["rock",10,-9],["pier",8,2],["pier",9,-6],["pond",13,0,10,9],["pier",-6,-4],["lantern",-6,-5],["flowers",-4,2]],
    wild: [{ key:"kelp",x:4,z:1,mode:"roam" }, { key:"shell",x:6,z:-5,mode:"roam" }, { key:"shell",x:13,z:-11,mode:"tide" },{key:"shell",x:-32.6,z:-13.8,mode:"roam"}],
    points: [{ kind:"tideChest",x:13,z:-13,label:"조개 모래톱",action:"밀물의 상자 조사" },{kind:"chest",flag:"outlook:pier",x:-30.2,z:-22.2,label:"등대지기 보물함",action:"등대지기 보물함 열기"}],
    boss: { key:"gPier",x:-2,z:-13,area:"buying" }
  },
  {
    id: "market", name: "달빛시장", area: "buying", number: "04", sky: "#a3a3bd", grass: "#786d89", path: "#a08c9d", trees: "#616881", accent: "#ffd087",
    goal: "상인에게 마른 표고를 구해 주고, 간식으로 낯가리는 생물을 불러 봐요.",
    bounds:{left:-23,right:39,back:-30,front:17},
    outlook:{name:"비단등 골목",note:"가게 뒤 비단 휘장을 돌아가면 색색의 등불 아래 뒷골목이 이어져요.",site:[31.0,-14.4],entrance:[13.2,-1.4],
      path:[[4.5,2.6],[9.3,1.4],[13.2,-1.4],[18.4,-4.0],[23.3,-7.1],[28.2,-9.6],[31.0,-14.4],[32.2,-19.2],[28.1,-23.1],[22.8,-24.2],[16.4,-20.3],[11.1,-15.8]],
      terrace:{x:30.6,z:-14.9,rx:5.6,rz:6.5,level:1.23},
      blockers:[[27.45,-14.9,1.6],[34.1,-17.0,1.63],[27.2,-19.8,1.57]]},
    props: [["stall",-6,-3],["stall",6,-3],["stall",-8,-8],["stall",7,-9],["lantern",-3,1],["lantern",3,1],["lantern",-3,-5],["lantern",3,-5],["grove",-12,-3],["crate",-7,-6]],
    wild: [{ key:"pouch",x:5,z:0,mode:"lure" }, { key:"moth",x:-4,z:-3,mode:"roam" }, { key:"moth",x:4,z:-9,mode:"roam" },{key:"moth",x:30.3,z:-20.9,mode:"hide"}],
    points: [{ kind:"merchant",x:-5,z:-1,label:"달소쿠리 상인",action:"상인의 부탁·상점" },{ kind:"ingredient",x:8,z:-8,label:"마른 표고 묶음",action:"마른 표고 줍기" },{kind:"chest",flag:"outlook:market",x:31,z:-14.4,label:"비단등 보물함",action:"비단등 보물함 열기"}],
    boss: { key:"gMarket",x:0,z:-13,area:"basics" }
  },
  {
    id: "valley", name: "옹달샘 계곡", area: "basics", number: "05", sky: "#abbfcf", grass: "#7d9b89", path: "#8faaa0", trees: "#527b76", accent: "#9adfda",
    goal: "돌기둥 사이 갈림길과 폭포 뒤쪽의 숨은 길을 살펴요.",
    bounds:{left:-38,right:22,front:17,back:-32},
    outlook:{name:"물안개 벼랑",note:"서쪽 오솔길을 따라 내려가면 세 갈래 폭포와 돌등을 만나요.",site:[-29.2,-17.1],
      path:[[-5,1],[-10.5,0],[-16,-3],[-21,-7],[-26,-10],[-29,-13],[-30,-19],[-30,-23.3],[-27.4,-26.5],[-21.2,-26.5],[-14,-22],[-9,-17],[-6,-13]],
      pool:{x:-23.8,z:-17.2,rx:3.7,rz:4.5,level:.80},blockers:[[-23.85,-22.4,1.87],[-25.9,-21.9,1.23]]},
    props: [["grove",-13,-8],["grove",13,4],["rock",-4,-1],["rock",5,-3],["rock",-6,-8],["rock",8,-9],["rock",12,-12],["falls",6,-14],["pond",6,-11,7,4],["flowers",-5,3],["lantern",-11.67,-12.0]],
    wild: [{ key:"finch",x:-5,z:1,mode:"roam" }, { key:"finch",x:4,z:-4,mode:"hide" }, { key:"stream",x:7,z:-17,mode:"hidden" },{key:"stream",x:-28.8,z:-21.4,mode:"roam"}],
    points: [{ kind:"waterfall",x:9,z:-12,label:"폭포 옆 틈새",action:"폭포 뒤로 들어가기" },{kind:"chest",flag:"outlook:valley",x:-29.2,z:-17.1,label:"물안개 보물함",action:"물안개 보물함 열기"}],
    boss: { key:"gValley",x:-5,z:-14,area:"menu" }
  },
  {
    id: "garden", name: "한상차림 정원", area: "menu", number: "06", sky: "#d1bac6", grass: "#929969", path: "#c4a98c", trees: "#847a92", accent: "#f7bdad", sealCount: MENU_SEALS.length,
    goal: "정원 가장 안쪽에서 열한 가지 한식 조리 봉인을 차례로 풀어요.",
    bounds:{left:-23,right:39,front:17,back:-31},
    outlook:{name:"겹꽃 물정원",note:"분홍 꽃길 끝에서 연꽃 연못과 작은 정자를 찾아요.",site:[33,-14.35],
      path:[[5,3],[11,2],[16,-.5],[21,-3],[25,-7],[29,-9.8],[33,-13],[31.45,-15.3],[31.0,-17.6],[31.3,-19.45],[28,-22],[22,-22],[16,-20],[11,-17],[7,-12]],
      pool:{x:27.4,z:-14.9,rx:3.45,rz:3.18,level:.38},blockers:[[34.5,-19.3,2.67]]},
    props: [["blossom",-8,-5],["blossom",8,-5],["blossom",-12,-10],["blossom",12,-10],["blossom",-6.8,-14],["blossom",6.9,-14.9],["flowers",-5,3],["flowers",5,3],["garden",-8,-3],["garden",8,-3],["pond",-10,-7,5,4],["lantern",4,-9],["lantern",-4,-9]],
    wild: [{ key:"petal",x:-6,z:0,mode:"hide" },{ key:"basket",x:4,z:-5,mode:"chase" },{ key:"petal",x:7,z:-9,mode:"lure" },{key:"petal",x:29,z:-20.4,mode:"roam"}],
    points: [{ kind:"chest",x:-9,z:2,label:"꽃잎 보물함",action:"보물함 열기" },{kind:"chest",flag:"outlook:garden",x:33,z:-14.35,label:"겹꽃 보물함",action:"겹꽃 보물함 열기"}],
    boss: { key:"gGarden",x:0,z:-15,area:"menu" }
  },
  {
    id: "castle", name: "월영성", area: "basics", number: "성채", sky: "#535177", grass: "#35394b", path: "#74768c", trees: "#42445f", accent: "#e8b885",
    goal: "쌍회랑의 두 봉인을 풀고 달유리 대전에서 성주를 만나요.",
    bounds:{left:-12,right:28.5,back:-20,front:14.8},
    outlook:{name:"달그림자 별궁",note:"백은 쪽 돌문을 지나 달무늬 창과 연못이 있는 별궁까지 걸어요.",site:[23.1,-4.05],entrance:[9.65,1.58],
      path:[[5,2.25],[9.65,1.58],[12.4,1.58],[16.3,1.45],[20,.35],[23.7,-1.60],[23.1,-4.05],[19.0,-3.95],[16.6,-.8],[13.7,1.46],[9.65,1.58]],
      rooms:[[10.35,-.15,16.2,3.25],[15.9,-6.3,27.15,5.05]],blockers:[[19.66,-1.4,1.02]]},
    props: [],
    wild: [{ key:"sootMoth",x:-7.5,z:-3,mode:"roam" },{ key:"moonFawn",x:8,z:-4,mode:"roam" },{key:"moonFawn",x:25.0,z:2.7,mode:"roam"}],
    points: [{kind:"keeper",x:2.75,z:6.25,label:"성지기 서리",action:"서리와 대화하기"},
      {kind:"seal", seal:"ink", area:"safety", x:-7.7,z:-6.1,label:"흑광 회랑",action:"흑광 봉인 풀기"},
      {kind:"seal", seal:"ivory", area:"basics", x:7.7,z:-6.1,label:"백은 회랑",action:"백은 봉인 풀기"},
      {kind:"chest",flag:"outlook:castle",x:23.1,z:-4.05,label:"별궁 보물함",action:"별궁 보물함 열기"}],
    boss: { key:"gCastle",x:0,z:-14,area:"menu" }
  },
  {
    id:"ridge",name:"솔바람 고개",number:"08",area:"buying",tier:1,
    sky:"#d7ae89",grass:"#a99a62",path:"#d2ab80",trees:"#716c5c",accent:"#ffd49b",
    bounds:{left:-24,right:41,front:18,back:-35},entry:14,
    outlook:{name:"바람종 벼랑",note:"동쪽 억새 사이로 올라가 큰 풍경이 걸린 돌문을 찾아요.",site:[33.25,-16.15],entrance:[15.6,2.5],
      path:[[2.9,8.1],[8.1,6.0],[15.6,2.5],[20.2,-1.6],[26.0,-5.9],[30.4,-10.2],[33.25,-16.15],[34.7,-21.5],[30.9,-27.0],[26,-28.3],[21.5,-24.0],[16.6,-20.8],[9.2,-16.7]],
      rise:{x:33,z:-18,height:3.4,radius:13.6},blockers:[[35.9,-19.3,1.3]]},
    route:[[0,16],[-6.6,8],[-3.6,4],[-2.8,-1],[4,-7],[6,-14],[0,-22]],
    goal:"서낭종 두 개를 울려 길잡이의 노래를 완성해요.",
    trail:{sequence:["ridge-south","ridge-north"],hint:"입구 작은 종 → 고개 큰 종"},
    props:[["grove",-12,8],["rock",5,9],["ridgeGrass",-8,2],["ridgeGrass",10,-4],["lantern",3,5],["ridgeArch",0,-26.7],["ridgeCliff",-11,-16],["ridgeCliff",13,-14],["ridgeCliff",14,-22],["ridgeGrass",-9,-11],["flowers",6,3],["rock",-8,-12]],
    points:[
      {kind:"routeMark",mark:"ridge-south",x:-6.6,z:8,label:"입구 작은 종",action:"작은 종 울리기"},
      {kind:"routeMark",mark:"ridge-north",x:6,z:-14,label:"고개 큰 종",action:"큰 종 울리기"},
      {kind:"chest",x:-14,z:-9,label:"바람길 보물함",action:"보물함 열기"},
      {kind:"chest",flag:"outlook:ridge",x:33.25,z:-16.15,label:"바람종 보물함",action:"바람종 보물함 열기"}
    ],
    wild:[{key:"gustFinch",x:8,z:3,mode:"roam"},{key:"finch",x:-11,z:-5,mode:"hide"},{key:"gustFinch",x:34.4,z:-24.2,mode:"roam"}],
    boss:{key:"gRidge",x:0,z:-22,area:"buying"}
  },
  {
    id:"jangyard",name:"옹기 달뜰",number:"09",area:"ingredients",tier:2,
    sky:"#746181",grass:"#725c65",path:"#976f60",trees:"#634e69",accent:"#ffd29d",
    bounds:{left:-41,right:25,front:18,back:-36},entry:14,
    outlook:{name:"매화 가마터",note:"옹기 담장 뒤 오솔길 끝에 붉은 가마와 겹겹의 장독이 보여요.",site:[-35.1,-18.5],entrance:[-15.8,1.0],
      path:[[-7.5,5.7],[-12.0,3.5],[-15.8,1.0],[-20.8,-3.7],[-26.25,-7.1],[-31.0,-12],[-35.1,-18.5],[-35.2,-23.3],[-30.3,-27.25],[-23.3,-28],[-17.7,-24.2],[-12.8,-19.6],[-8.9,-15]],
      blockers:[[-32.9,-21.3,1.57],[-29.15,-22.5,1.57]]},
    route:[[0,16],[0,9],[-9,4],[0,1],[9,-2],[1,-7],[-5,-12],[0,-22]],
    goal:"매화, 물결, 달 순서로 문양 옹기를 조사해요.",
    trail:{sequence:["jar-plum","jar-wave","jar-moon"],hint:"매화 → 물결 → 달"},
    props:[["jarCourt",-9,4],["jarCourt",9,-2],["jarCourt",-5,-12],["jarCourt",10,-13],["jarCourt",-13,-4],["jarCourt",3,8],["stall",-7,8],["stall",7,8],["lantern",-2,9],["lantern",2,9],["lantern",-5,-9],["lantern",5,-10],["ridgeArch",0,-26.7]],
    points:[
      {kind:"routeMark",mark:"jar-plum",x:-9,z:4,label:"매화 옹기",action:"매화 옹기 조사"},
      {kind:"routeMark",mark:"jar-wave",x:9,z:-2,label:"물결 옹기",action:"물결 옹기 조사"},
      {kind:"routeMark",mark:"jar-moon",x:-5,z:-12,label:"달 옹기",action:"달 옹기 조사"},
      {kind:"chest",x:12,z:-15,label:"옹기뜰 보물함",action:"보물함 열기"},
      {kind:"chest",flag:"outlook:jangyard",x:-35.1,z:-18.5,label:"가마터 보물함",action:"가마터 보물함 열기"}
    ],
    wild:[{key:"jarCrab",x:12,z:5,mode:"roam"},{key:"sootMoth",x:-12,z:-8,mode:"hide"},{key:"jarCrab",x:-32,z:-25.2,mode:"roam"}],
    boss:{key:"gJangyard",x:0,z:-22,area:"ingredients"}
  },
  {
    id:"observatory",name:"별솥 전당",number:"10",area:"menu",tier:3,
    sky:"#344d87",grass:"#40567a",path:"#779caf",trees:"#3a567b",accent:"#d7f8de",
    bounds:{left:-26,right:43,front:19,back:-35},entry:15,
    outlook:{name:"달마루 전망대",note:"전당 동쪽 비탈을 오르면 달의 궤도를 살피는 청동 관측기가 보여요.",site:[35.5,-21.4],
      path:[[8,-9],[12,-10.25],[17.5,-9.5],[24,-10],[28,-13],[33,-16],[36,-20],[33.5,-21.4],[33.25,-25.3],[30,-28],[23,-26],[17,-23],[11,-20]],
      rise:{x:34.6,z:-21.5,height:4.25,radius:12.5},blockers:[[35.9,-24.1,1.82]]},
    route:[[0,17],[-6,8],[-8,4],[0,-4],[8,-9],[3,-16],[0,-24]],
    goal:"별등 두 개를 켜고 전당에서 여섯 영역의 결전에 도전해요.",
    trail:{sequence:["star-west","star-east"],hint:"서쪽 별등 → 동쪽 별등"},
    requires:["ridge","jangyard"],
    props:[["starPlinth",-8,4],["starPlinth",8,-9],["starPlinth",-10,-14],["starPlinth",11,-18],["ridgeCliff",-16,-15],["ridgeCliff",15,-16],["pond",-13,1,8,6],["pond",12,-6,8,6],["lantern",-2,11],["lantern",2,11]],
    points:[
      {kind:"routeMark",mark:"star-west",x:-8,z:4,label:"서쪽 별등",action:"서쪽 별등 밝히기"},
      {kind:"routeMark",mark:"star-east",x:8,z:-9,label:"동쪽 별등",action:"동쪽 별등 밝히기"},
      {kind:"chest",flag:"outlook:observatory",x:35.5,z:-21.4,label:"달마루 보물함",action:"달마루 보물함 열기"}
    ],
    wild:[{key:"cometFox",x:-12,z:7,mode:"roam"},{key:"cometFox",x:14,z:-16,mode:"hide"},{key:"cometFox",x:33.6,z:-24.2,mode:"roam"}],
    boss:{key:"gObservatory",x:0,z:-24,area:"menu"}
  }
];

const FIELDS = Object.fromEntries([VILLAGE, ...REGIONS].map(region => [region.id, region]));

const chestFlag = (field, point) => point.flag ?? "chest:" + field.id;

const outlookFlag = field => "trailSeen:" + field.id;
const outlookVisible = (field,flags) => Boolean(field.outlook && (!field.outlook.entrance || flags[outlookFlag(field)] || flags["outlook:"+field.id]));

const EXPEDITION_STYLES = {
  ridge:[
    ["솔바람 장막","leaf","buying",9,"바람을 따라 잎날 회전으로 맞서면 피해를 줄일 수 있어요.","#ffd095"],
    ["돌벼랑 울림","water","safety",11,"물결치기로 울림을 눌러요.","#97e4df"],
    ["노을의 질주","ember","menu",13,"불씨 돌진으로 마지막 장막을 돌파해요.","#ffa779"]
  ],
  jangyard:[
    ["잠든 옹기","water","ingredients",10,"물결치기로 옹기 겉의 기운을 흩뜨려요.","#99e4e0"],
    ["매화 메아리","leaf","hygiene",12,"잎날 회전으로 메아리의 결을 맞춰요.","#edb4d6"],
    ["발효의 숨","ember","basics",14,"불씨 돌진으로 기운이 응집되기 전에 끊어요.","#ffb383"],
    ["달빛 항아리","water","buying",15,"물결치기로 마지막 파문을 가라앉혀요.","#bad9ff"]
  ],
  observatory:[
    ["첫별 점화","water","hygiene",10,"물결치기로 별등의 숨결을 잠재워요.","#91e4e6"],
    ["혜성의 궤도","leaf","safety",11,"잎날 회전으로 혜성이 그린 궤도를 끊어요.","#b3dbc2"],
    ["솥의 반월","ember","ingredients",12,"불씨 돌진으로 반월의 빛을 가로질러요.","#ffb07e"],
    ["별무리 교차","leaf","buying",13,"잎날 회전으로 교차하는 별의 방향을 바꿔요.","#aee0ba"],
    ["밤의 수평선","water","basics",14,"물결치기로 정면 파동을 눌러요.","#accaee"],
    ["새벽의 일격","ember","menu",16,"불씨 돌진이 새벽의 마지막 봉인을 깨뜨려요.","#ffe6a1"]
  ]
};

function expeditionStance(id,round) {
  const stages=EXPEDITION_STYLES[id];
  if(!stages) return null;
  const [name,move,area,power,tip,ink]=stages[Math.min(round,stages.length-1)];
  return {name,move,area,power,tip,ink,total:stages.length};
}

function routeProgress(field,flags) {
  return field.trail ? Math.min(field.trail.sequence.length, Math.max(0, Math.floor(Number(flags["trail:" + field.id]) || 0))) : 0;
}
