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
  gForest: { name: "숲의 우산장로", model: "mushroom", color: "#886baf", pale: "#f6dcba", detail: "#ceb9fa", hp: 104, guardian: true, note: "이슬숲의 수호 생물." },
  gForge: { name: "황동 등껍질", model: "beetle", color: "#ad674a", pale: "#ffca80", detail: "#fa9c58", hp: 110, guardian: true, note: "불씨 작업장의 수호 생물." },
  gPier: { name: "깊은물 집게", model: "crab", color: "#528aaf", pale: "#b2e6e3", detail: "#92a9ff", hp: 112, guardian: true, note: "푸른 부두의 수호 생물." },
  gMarket: { name: "달등불 큰나방", model: "moth", color: "#b1638c", pale: "#ffd9ab", detail: "#ffb478", hp: 109, guardian: true, note: "달빛시장의 수호 생물." },
  gValley: { name: "옹달샘 뿔사슴", model: "goat", color: "#667e9c", pale: "#cce3e3", detail: "#a6dcc2", hp: 116, guardian: true, note: "옹달샘 계곡의 수호 생물." },
  gGarden: { name: "꽃갓 왕관새", model: "bird", color: "#b86c87", pale: "#ffd4cc", detail: "#f9c771", hp: 126, guardian: true, note: "열한 가지 한식 조리의 봉인을 지키는 생물." },
  moonFawn: { name: "은달사슴", model: "goat", color: "#677f9d", pale: "#e6edf0", detail: "#acbaf5", hp: 74, move: "water", note: "백은 회랑에서 달빛을 모아요." },
  sootMoth: { name: "흑등나방", model: "moth", color: "#68507a", pale: "#c5acd9", detail: "#f4b77e", hp: 69, move: "local", note: "흑광 회랑의 등불을 따라 날아요." },
  gCastle: { name: "월영 성주", model: "regent", color: "#403452", pale: "#f2dfc4", detail: "#e9b875", hp: 120, guardian: true, note: "흑광과 백은의 봉인을 함께 지키는 성채의 수호 생물." }
};

const STARTERS = ["current", "pebble", "acorn"];
const VILLAGE = {
  id: "village", name: "바람솥 마을", number: "마을", sky: "#adc8c0", grass: "#6a8959", path: "#b59f78", trees: "#527255", accent: "#edc37c",
  goal: "동료를 만나고 지도를 열어 떠날 지역을 골라요.",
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
    { kind: "exam", x: 6, z: 3, label: "시험 정류장", action: "모의고사 열기" }
  ]
};

const REGIONS = [
  {
    id: "forest", name: "이슬숲", area: "hygiene", number: "01", sky: "#a0c7bb", grass: "#638b59", path: "#a6966d", trees: "#426a50", accent: "#d9bc75",
    goal: "풀숲을 살피고, 버섯이 줄지은 길에서 작은 보물함을 찾아요.",
    props: [["grove",-9,1],["grove",9,-8],["grove",-12,-10],["grove",12,3],["mushrooms",-7,-6],["mushrooms",-9,-1],["mushrooms",-11,-4],["rock",4,-10],["pond",11,-4,5,3],["flowers",3,5]],
    wild: [{ key:"sprig",x:3,z:1,mode:"hide" }, { key:"spore",x:-8,z:-5,mode:"hide" }, { key:"sprig",x:7,z:-6,mode:"roam" }],
    points: [{ kind:"chest",x:-11,z:-7,label:"버섯길 보물함",action:"보물함 열기" }],
    boss: { key:"gForest",x:0,z:-13,area:"safety" }
  },
  {
    id: "forge", name: "불씨 작업장", area: "safety", number: "02", sky: "#ccaa86", grass: "#aa8061", path: "#bd9773", trees: "#827953", accent: "#ffaf72",
    goal: "김이 잦아들 때 작업 통로를 건너 증기뿔이의 문을 열어요.",
    props: [["house",-9,-7],["forge",7,-8],["rock",8,0],["rock",-7,0],["forge",-11,-3],["fence",8,-11],["fence",-6,4],["lantern",-3,3],["lantern",3,3],["crate",7,-6]],
    wild: [{ key:"soot",x:4,z:1,mode:"chase" }, { key:"soot",x:-7,z:-5,mode:"chase" }, { key:"valve",x:3,z:-8,mode:"roam", flag:"rescue" }],
    points: [{ kind:"rescue",x:0,z:-9,label:"증기뿔이의 문",action:"빗장 열고 구출" }],
    steam: [{x:0,z:1,w:4},{x:0,z:-4,w:4}],
    boss: { key:"gForge",x:1,z:-14,area:"ingredients" }
  },
  {
    id: "pier", name: "푸른 부두", area: "ingredients", number: "03", sky: "#9fc8d0", grass: "#79a6a5", path: "#b0ad83", trees: "#5d8e84", accent: "#9de0e4",
    goal: "물가의 해초와 바위 곁 생물을 찾아요. 물이 빠지면 모래 샛길이 열려요.",
    props: [["grove",-12,-4],["rock",6,-4],["rock",10,-9],["pier",8,2],["pier",9,-6],["pond",13,0,10,9],["pier",-6,-4],["lantern",-6,-5],["flowers",-4,2]],
    wild: [{ key:"kelp",x:4,z:1,mode:"roam" }, { key:"shell",x:6,z:-5,mode:"roam" }, { key:"shell",x:13,z:-11,mode:"tide" }],
    points: [{ kind:"tideChest",x:13,z:-13,label:"조개 모래톱",action:"밀물의 상자 조사" }],
    boss: { key:"gPier",x:-2,z:-13,area:"buying" }
  },
  {
    id: "market", name: "달빛시장", area: "buying", number: "04", sky: "#a3a3bd", grass: "#786d89", path: "#a08c9d", trees: "#616881", accent: "#ffd087",
    goal: "상인에게 마른 표고를 구해 주고, 간식으로 낯가리는 생물을 불러 봐요.",
    props: [["stall",-6,-3],["stall",6,-3],["stall",-8,-8],["stall",7,-9],["lantern",-3,1],["lantern",3,1],["lantern",-3,-5],["lantern",3,-5],["lantern",-2,-12],["lantern",2,-12],["grove",-12,-3],["crate",-7,-6]],
    wild: [{ key:"pouch",x:5,z:0,mode:"lure" }, { key:"moth",x:-4,z:-3,mode:"roam" }, { key:"moth",x:4,z:-9,mode:"roam" }],
    points: [{ kind:"merchant",x:-5,z:-1,label:"달소쿠리 상인",action:"상인의 부탁·상점" },{ kind:"ingredient",x:8,z:-8,label:"마른 표고 묶음",action:"마른 표고 줍기" }],
    boss: { key:"gMarket",x:0,z:-13,area:"basics" }
  },
  {
    id: "valley", name: "옹달샘 계곡", area: "basics", number: "05", sky: "#abbfcf", grass: "#7d9b89", path: "#8faaa0", trees: "#527b76", accent: "#9adfda",
    goal: "돌기둥 사이 갈림길과 폭포 뒤쪽의 숨은 길을 살펴요.",
    props: [["grove",-13,-8],["grove",13,4],["rock",-4,-1],["rock",5,-3],["rock",-6,-8],["rock",8,-9],["rock",12,-12],["falls",6,-14],["pond",6,-11,7,4],["flowers",-5,3],["lantern",-2,-12]],
    wild: [{ key:"finch",x:-5,z:1,mode:"roam" }, { key:"finch",x:4,z:-4,mode:"hide" }, { key:"stream",x:7,z:-17,mode:"hidden" }],
    points: [{ kind:"waterfall",x:9,z:-12,label:"폭포 옆 틈새",action:"폭포 뒤로 들어가기" }],
    boss: { key:"gValley",x:-5,z:-14,area:"menu" }
  },
  {
    id: "garden", name: "한상차림 정원", area: "menu", number: "06", sky: "#d1bac6", grass: "#929969", path: "#c4a98c", trees: "#847a92", accent: "#f7bdad",
    goal: "정원 가장 안쪽에서 열한 가지 한식 조리 봉인을 차례로 풀어요.",
    props: [["blossom",-8,-5],["blossom",8,-5],["blossom",-12,-10],["blossom",12,-10],["blossom",-6,-13],["blossom",6,-14],["flowers",-5,3],["flowers",5,3],["garden",-8,-3],["garden",8,-3],["pond",-10,-7,5,4],["lantern",2,-10],["lantern",-2,-10]],
    wild: [{ key:"petal",x:-6,z:0,mode:"hide" },{ key:"basket",x:4,z:-5,mode:"chase" },{ key:"petal",x:7,z:-9,mode:"lure" }],
    points: [{ kind:"chest",x:-9,z:2,label:"꽃잎 보물함",action:"보물함 열기" }],
    boss: { key:"gGarden",x:0,z:-15,area:"menu" }
  },
  {
    id: "castle", name: "월영성", area: "basics", number: "성채", sky: "#535177", grass: "#35394b", path: "#74768c", trees: "#42445f", accent: "#e8b885",
    goal: "쌍회랑의 두 봉인을 풀고 달유리 대전에서 성주를 만나요.",
    props: [],
    wild: [{ key:"sootMoth",x:-7.5,z:-3,mode:"roam" },{ key:"moonFawn",x:8,z:-4,mode:"roam" }],
    points: [{kind:"keeper",x:2.75,z:6.25,label:"성지기 서리",action:"서리와 대화하기"},
      {kind:"seal", seal:"ink", area:"safety", x:-7.7,z:-6.1,label:"흑광 회랑",action:"흑광 봉인 풀기"},
      {kind:"seal", seal:"ivory", area:"basics", x:7.7,z:-6.1,label:"백은 회랑",action:"백은 봉인 풀기"}],
    boss: { key:"gCastle",x:0,z:-14,area:"menu" }
  }
];

const FIELDS = Object.fromEntries([VILLAGE, ...REGIONS].map(region => [region.id, region]));
