"use strict";

const STORAGE = "bistro-wilds-save-v1";
const storageAlert = document.getElementById("save-alert");
const fieldGuide = document.getElementById("field-guide");
const chapterRibbon = document.getElementById("chapter-ribbon");
const fieldAction = document.getElementById("field-action");
const indicator = document.getElementById("indicator");
const fieldControls = document.getElementById("field-controls");
const gameRoot = document.getElementById("game");
const expeditionRoot = document.getElementById("expedition");
const minimap = document.getElementById("mini-map");
const mapStamp = document.getElementById("map-stamp");
const mapOutlook = document.getElementById("map-outlook");
const partyStatus = document.getElementById("party-status");
const battleRoot = document.getElementById("battle");
const impactRoot = document.getElementById("duel-impact");
const panelRoot = document.getElementById("panel");
const toastRoot = document.getElementById("toast");
let canvas = document.getElementById("world");
let panelBackdrop=null;
const GRAPHICS = {auto:"자동",high:"고화질",light:"가벼운 화면"};

function renewCanvas() {
  const fallback = canvas.cloneNode();
  canvas.replaceWith(fallback);
  canvas = fallback;
}
function makeRenderer(modern) {
  if (modern && globalThis.BistroWorld3D) {
    try {
      const created = BistroWorld3D.createScene(canvas,{
        species: SPECIES,starterIds: STARTERS,castleLayout: buildCastle,
        castleHeight: castleElevation,glassData: CASTLE_GLASS_DATA,materialForStance: castleStance,expeditionStance,lamps: CASTLE_LAMPS,chestFlag,
        impactAnchor(x,y) {
          if(impactRoot.hidden) return;
          impactRoot.style.setProperty("--damage-x", x+"px");
          impactRoot.style.setProperty("--damage-y", y+"px");
        }
      });
      if (created) return created;
    } catch {
      renewCanvas();
    }
  }
  try { return createFieldScene(canvas); }
  catch { renewCanvas(); return createFallbackScene(canvas); }
}
let renderer = makeRenderer(true);
gameRoot.dataset.renderer = renderer.modern ? "modern" : "light";

function defaultSave() {
  return {
    version: 1, field: "village", pos: { x: 0, z: 8.4, turn: 0 }, active: null, crew: {},
    history: {}, encounters: 0, seen: [], cleared: [], coins: 7, items: { potion: 1, snack: 1 },
    flags: {}, battle: null, exam: null, lastExam: null, sound: true, graphics: "auto", difficulty: "standard", studyEdition: STUDY_EDITION
  };
}

function readSave() {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (!raw) return defaultSave();
    const stored = JSON.parse(raw);
    if (stored.version === 1 && FIELDS[stored.field] && stored.history && stored.pos &&
      (!stored.active || SPECIES[stored.active] && stored.crew?.[stored.active])) {
      if (stored.studyEdition !== STUDY_EDITION) {
        return { ...stored, studyEdition:STUDY_EDITION, history:{}, battle:null, exam:null, lastExam:null, graphics:"auto" };
      }
      return stored;
    }
  } catch {
    storageAlert.hidden = false;
    storageAlert.textContent = "저장된 기록을 읽을 수 없어요.";
  }
  return defaultSave();
}

const state = readSave();
renderer.qualitySet?.(state.graphics);
let panelMode = "title";
let helpFrom = "";
let sealPuzzle = null;
let sceneStory = null;
const pressed = new Set();
const pad = new Map();
const player = { ...state.pos, moving: false };
let companion = { x: player.x - .93, z: player.z + 1.25 };
let cameraYaw = 0;
let cameraDrag = null;
let field, fauna, fx, nearest, recoveryScene;
let time = performance.now() / 1000;
let before = time;
let stride = time;
let bumped = -10;
let lastSave = time;
let nextHud = 0;
let toastTimeout;
let currentHud = "";
let currentIndicator = "";
let footprints = [];
let impactAnimation = null;
let queuedTurn = null;
let guardianRise = null;
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const music = createSoundtrack();
const battle = createBattle(state, {
  refresh: () => render(true), save, toast, travel,
  finale: () => openCastleStory("ending"),
  cooldown: (spawn, seconds) => {
    const entry = fauna.find(item => item.id === spawn);
    if (entry) {
      entry.waitUntil = time + seconds;
      entry.x = entry.anchorX;
      entry.z = entry.anchorZ;
    }
  },
  effect: cueEffect,
  counterPending: () => fx?.side==="enemy"&&fx.guardianPhase===2&&pendingImpact(fx,(time-fx.time)*1000)>0,
  impact: () => {
    if(!fx?.amount || time-fx.time>=1.18)return null;
    const elapsed=(time-fx.time)*1000;
    return {...fx,pending:pendingImpact(fx,elapsed)};
  },
  sound: effect => music.play(effect)
});
const learning = createLearning(state, { save, toast, open: openPanel, panel: () => panelMode });

function save() {
  state.pos = { x: player.x, z: player.z, turn: player.turn };
  try {
    localStorage.setItem(STORAGE, JSON.stringify(state));
    storageAlert.hidden = true;
  } catch {
    storageAlert.hidden = false;
    storageAlert.textContent = "이 브라우저에서 진행을 저장할 수 없어요. 일반 창에서 열어 주세요.";
  }
}

function toast(message) {
  toastRoot.textContent = message;
  toastRoot.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { toastRoot.hidden = true; }, 3000);
}

function cueEffect(side, effect, color, amount, element, finisher, phase=1, attackName) {
  const name=element ?? effect;
  const animate=!motionPreference.matches;
  const delay=animate?(renderer.modern?BistroWorld3D.impactDelay(name):effect==="glassFall"?300:210):0;
  const follow=animate&&renderer.modern&&amount>1?BistroWorld3D.followImpactDelay(name):0;
  const second=follow?Math.floor(amount/2):0;
  const departure=animate&&renderer.modern&&side==="friend"&&name==="water"&&state.active==="current"
    ?BistroWorld3D.WATER_RELEASE*1000:0;
  fx = { side, effect, color, time, amount, element, finisher, guardianPhase:phase, attackName, delay, follow, second, departure, inFlight:false, healthRemaining:amount };
  music.accent(name,delay,amount,finisher,phase);
  impactAnimation?.cancel();
  impactRoot.hidden = true;
  impactRoot.style.removeProperty("--damage-x");
  impactRoot.style.removeProperty("--damage-y");
  if (!amount || !animate) return;
  impactRoot.dataset.target = side === "enemy" ? "friend" : "enemy";
  impactRoot.style.setProperty("--impact", color);
}

function showImpactNumber(amount,seconds) {
  impactAnimation?.cancel();
  impactRoot.textContent = `−${amount}`;
  impactRoot.hidden = false;
  impactAnimation = impactRoot.animate([
    { opacity: 0, transform: "translate(-50%, 12px) scale(.68)", offset: 0 },
    { opacity: 1, transform: "translate(-50%, -5px) scale(1.09)", offset: .12 },
    { opacity: 1, transform: "translate(-50%, -18px)", offset: .60 },
    { opacity: 0, transform: "translate(-50%, -31px)", offset: 1 }
  ], { duration: seconds*1000, fill: "both" });
  impactAnimation.onfinish = () => { impactRoot.hidden = true; };
}

function advanceBattle() {
  const match=state.battle,cast=fx;
  if(match?.phase!=="feedback")return;
  const remaining=cast?.side==="friend"&&cast.amount?(cast.time-time)*1000+(cast.follow||cast.delay)+180:0;
  if(remaining<=25) {battle.advance();return;}
  if(queuedTurn===cast)return;
  queuedTurn=cast;
  setTimeout(()=>{
    if(queuedTurn===cast)queuedTurn=null;
    if(state.battle===match&&fx===cast)battle.advance();
  },remaining);
}

function pendingImpact(effect,elapsed) {
  if(elapsed<effect.delay)return effect.amount;
  if(effect.follow&&elapsed<effect.follow)return effect.second;
  return 0;
}

function finishImpactHealth() {
  if(!state.battle || !fx?.amount || fx.healthRemaining===0)return;
  const elapsed=(time-fx.time)*1000;
  const pending=pendingImpact(fx,elapsed);
  if(pending===fx.healthRemaining){
    if(fx.departure&&elapsed>=fx.departure&&!fx.inFlight){
      fx.inFlight=true;
      const attackResult=gameRoot.querySelector("[data-attack-result]");
      if(attackResult)attackResult.textContent=attackFlightText(fx,state.active,pending);
    }
    return;
  }
  const reshapes=fx.side==="friend"&&guardianPhase(state.battle,fx.healthRemaining)===1&&guardianPhase(state.battle,pending)===2;
  if(reshapes){
    guardianRise={battle:state.battle,time};
    const phase=gameRoot.querySelector("[data-guardian-phase]");
    if(phase){
      phase.dataset.guardianPhase="2";
      phase.textContent="2페이즈";
    }
    music.play("phaseRise");
  }
  if(!motionPreference.matches)showImpactNumber(fx.healthRemaining-pending,pending?.36:.65);
  fx.healthRemaining=pending;
  const target=fx.side==="enemy"?"friend":"enemy";
  const health=gameRoot.querySelector(`.battler.${target} [data-health-at-impact]`);
  const meter=health?.parentElement.querySelector("[aria-valuenow]");
  if(meter){
    const max=Number(meter.getAttribute("aria-valuemax"));
    const displayed=Math.min(max,Number(health.dataset.healthAtImpact)+pending);
    meter.setAttribute("aria-valuenow",displayed);
    meter.style.setProperty("--health",`${displayed/max*100}%`);
    meter.classList.toggle("low",displayed<=max*.25);
    health.textContent=`${displayed} / ${max}`;
    if(!pending)delete health.dataset.healthAtImpact;
    if(!motionPreference.matches) {
      const portrait=health.closest(".battler")?.querySelector(".creature-portrait");
      const direction=target==="friend"?-1:1;
      portrait?.animate([
        {transform:"none",filter:"none"},
        {transform:`translateX(${direction*3}px) rotate(${direction*4}deg)`,
          filter:"brightness(1.27) saturate(1.14)",boxShadow:`0 0 0 2px ${fx.color}`,offset:.21},
        {transform:`translateX(${direction*-1}px)`,filter:"none",offset:.67},
        {transform:"none",filter:"none"}
      ],{duration:315,easing:"cubic-bezier(.21,.54,.27,1)"});
    }
  }
  if(pending&&fx.side==="friend"&&fx.effect==="double"){
    const attackResult=gameRoot.querySelector("[data-attack-result]");
    if(attackResult)attackResult.textContent=attackFlightText(fx,state.active,pending);
  }
  if(!pending) {
    for(const button of gameRoot.querySelectorAll("[data-guardian-lock]")){
      button.disabled=false;
      delete button.dataset.guardianLock;
    }
    const attackResult=gameRoot.querySelector("[data-attack-result]");
    if(attackResult) {
      attackResult.textContent=state.battle.log;
      delete attackResult.dataset.attackResult;
    }
    const windup=gameRoot.querySelector("[data-counter-windup]");
    if(windup) {
      windup.textContent=state.battle.log;
      windup.classList.remove("counter-windup");
      delete windup.dataset.counterWindup;
    }
    if(fx.effect==="gardenBloom"&&state.battle.garden) {
      const progress=gameRoot.querySelector("[data-garden-progress]");
      const result=gameRoot.querySelector("[data-garden-result]");
      if(progress) {
        const count=state.battle.seal;
        progress.setAttribute("aria-valuenow",count);
        progress.querySelector("[data-garden-count]").textContent=`${count} / ${MENU_SEALS.length}`;
        progress.querySelectorAll(".garden-buds i").forEach((bud,index)=>bud.classList.toggle("lit",index<count));
      }
      if(result) {
        result.textContent=state.battle.log;
        delete result.dataset.gardenResult;
      }
    }
  }
}

function createSoundtrack() {
  let audio;
  let timer;
  let grains;
  let step = 0;
  let mood = "";
  const motifs = {
    village: [60, 64, 67, 72, 69, 67, 64, 62, 53, 60, 65, 69, 67, 65, 62, null],
    castle: [57, 64, 69, 71, 68, 64, 62, null, 53, 60, 65, 69, 66, 64, 62, 59],
    battle: [57, 57, 64, 65, 69, 64, 62, 64, 53, 53, 60, 62, 65, 60, 59, 56],
    throne: [50, 62, 69, 72, 65, 62, 52, 64, 71, 77, 76, 68, 57, 69, 72, 76, 74, 69, 55, 67, 74, 77, 71, 68],
    dawn: [62, null, 69, 74, 73, null, 69, 66, 67, null, 71, 76, 74, 71, 69, null],
    ridge: [57, null, 60, 64, 67, 64, null, 60, 55, 62, 67, null, 64, 62, 60, null],
    jangyard: [57, 60, null, 64, 69, 67, null, 64, 53, 60, 65, null, 69, 67, 65, null],
    observatory: [55, 62, null, 67, 74, null, 71, 69, 57, null, 64, 69, 76, 74, null, 62],
    guardian: [45, 57, 60, 64, null, 69, 65, 64, 43, 55, 62, 67, null, 71, 69, 62]
  };
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);
  const notes = {
    encounter: [392, 523.25, 659.25], hit: [212, 130], water: [470, 620, 730],
    double: [400, 590], ember: [178, 260, 119], forgeSlam: [114, 168], tideSweep: [208, 316], sporeGust: [370, 294, 233],
    lanternGust: [587.33, 440, 739.99], springStep: [180, 392], petalGale: [392, 587, 523],
    gardenBloom: [329.63, 493.88, 659.25], heal: [523, 659, 784],
    recruit: [440, 587.33, 659.25], recruitRefused: [293.66, 220], welcome: [523.25, 659.25, 783.99, 1046.50],
    break: [311, 493, 587], shield: [160, 233],
    miss: [330, 247], win: [392, 493, 587, 784],
    sealPulse: [196, 587.33, 783.99, 1174.66], sealFinal: [233.08, 349.23, 523.25, 698.46, 1046.5],
    inkWave: [164.81, 146.83, 73.42], ivoryArc: [440, 554.37, 138.59],
    glassFall: [783.99, 622.25, 415.30, 103.83], stanceShift: [293.66, 220, 349.23, 440],
    phaseRise: [130.81, 196, 277.18, 392]
  };

  function tone(frequency, at, length, peak, type) {
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = type;
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(peak, at + .035);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
    oscillator.connect(envelope);
    envelope.connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + length + .02);
  }

  function start() {
    if (!state.sound || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    if (timer) return;
    timer = setInterval(() => {
      if (!state.sound || audio.state !== "running" || document.hidden) return;
      let nextMood = "village";
      if (panelMode === "title") nextMood = "castle";
      else if (state.battle) nextMood = state.battle.castle ? "throne" : state.battle.expedition ? "guardian" : "battle";
      else if (state.field === "castle") nextMood = state.cleared.includes("castle") ? "dawn" : "castle";
      else if (field.tier) nextMood = field.id;
      if (nextMood !== mood) { mood = nextMood; step = 0; }
      const motif = motifs[mood];
      const key = motif[step % motif.length];
      const at = audio.currentTime;
      if (key !== null) tone(hz(key), at, mood === "battle" ? .19 : .33, .012, "triangle");
      if (step % 4 === 0) tone(hz((key ?? 57)-17), at, .46, .011, "sine");
      if (mood === "battle" && step % 4 === 2 && key !== null) tone(hz(key-12),at+.09,.13,.006,"square");
      if (mood === "observatory" && step % 4 === 0 && key !== null) tone(hz(key+19),at+.06,.40,.006,"sine");
      if (mood === "guardian" && step % 4 === 2 && key !== null) tone(hz(key+7),at+.07,.19,.009,"triangle");
      if (mood === "throne" && key !== null) {
        const seals = state.battle.seal;
        if (step % 3 === 0) tone(hz(key - 12), at, .42, .018, "triangle");
        if (step % 6 === 4) tone(hz(key + 12), at+.045, .21, .006, "sine");
        if (seals >= 2 && step % 6 === 1) tone(hz(key + 7), at+.055, .36, .008, "triangle");
        if (seals >= 4 && step % 3 === 2) tone(hz(key - 17), at+.11, .16, .012, "square");
      }
      step += 1;
    }, 223);
  }

  function play(effect) {
    if (!audio || !state.sound || audio.state !== "running") return;
    (notes[effect] ?? notes.hit).forEach((pitch, index) => {
      tone(pitch, audio.currentTime + index * .09, .23, .052, effect === "hit" ? "triangle" : "sine");
    });
  }

  function accent(effect,delay,impact,finisher,phase) {
    if(!audio||!state.sound||audio.state!=="running"||document.hidden||!impact)return;
    const accents={
      water:[660,2870,196],double:[910,3210,226],ember:[248,1460,102],forgeSlam:[186,2190,77],tideSweep:[360,2510,112],lanternGust:[530,3010,147],
      springStep:[390,2240,92],petalGale:[640,2710,176],gardenBloom:[720,2670,220],sporeGust:[430,2900,110],
      break:[690,2670,160],sealPulse:[524,2412,142],glassFall:[1230,3410,130],
      inkWave:[202,1100,83],ivoryArc:[529,1884,151],hit:[232,1050,118]
    };
    const [low,high,bass]=accents[effect]??accents.hit;
    if(!grains) {
      grains=audio.createBuffer(1,Math.round(audio.sampleRate*.31),audio.sampleRate);
      const data=grains.getChannelData(0);
      let seed=44413;
      for(let i=0;i<data.length;i++) {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        data[i]=seed/2147483648-1;
      }
    }
    function whoosh(when,rise,peak,length) {
      const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
      source.buffer=grains;
      filter.type="bandpass";filter.Q.value=.73;
      filter.frequency.setValueAtTime(rise?low:high,when);
      filter.frequency.exponentialRampToValueAtTime(rise?high:low,when+length);
      gain.gain.setValueAtTime(.0001,when);
      gain.gain.exponentialRampToValueAtTime(peak,when+(rise?length*.65:.022));
      gain.gain.exponentialRampToValueAtTime(.0001,when+length);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start(when);source.stop(when+length);
      source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    }
    const when=audio.currentTime+delay/1000+.014;
    const finishChords={
      gForest:[349,469,698],gForge:[87,131,174],gPier:[156,311,392],gMarket:[392,587,784],
      gValley:[262,392,523],gGarden:[329,493,659],gCastle:[147,220,330],gRidge:[110,220,311],
      gJangyard:[196,247,392],gObservatory:[293,440,740,880]
    };
    if(finisher&&delay>=280){
      const chord=finishChords[finisher]??[];
      chord.forEach((pitch,i)=>tone(phase===2?pitch*[1,.84,1.19,1.33][i]:pitch,when-.23+i*.073,.23,.025,i===0?"triangle":"sine"));
    }
    if(effect==="sporeGust"&&delay>=240) whoosh(when-.244,true,.185,.19);
    else if(effect==="tideSweep"&&delay>=240) whoosh(when-.231,true,.092,.24);
    else if(effect==="springStep"&&delay>=350) {
      tone(126,when-.148,.125,.079,"triangle");
      tone(175,when-.132,.098,.032,"sine");
      whoosh(when-.147,true,.099,.162);
    }
    else if(effect==="petalGale"&&delay>=420) {
      tone(553,when-.339,.15,.029,"sine");
      tone(738,when-.248,.13,.022,"triangle");
      whoosh(when-.232,true,.095,.214);
    }
    else if(effect==="inkWave"&&delay>=320) {
      tone(89,when-.231,.21,.037,"sine");
      whoosh(when-.197,true,.118,.213);
    }
    else if(effect==="ivoryArc"&&delay>=390) {
      tone(880,when-.191,.158,.028,"sine");
      whoosh(when-.167,true,.085,.176);
      tone(1319,when-.091,.153,.025,"triangle");
    }
    else if(effect==="glassFall"&&delay>=460) {
      tone(1174.66,when-.289,.15,.028,"sine");
      tone(1567.98,when-.181,.15,.026,"sine");
      whoosh(when-.152,true,.097,.167);
    }
    else if(effect==="water"&&delay>=400) {
      tone(432,when-.355,.12,.019,"sine");
      tone(641,when-.282,.098,.024,"sine");
      whoosh(when-.194,true,.092,.19);
    }
    else if(effect==="ember"&&delay>=400) {
      whoosh(when-.321,true,.086,.28);
      whoosh(when-.234,false,.034,.052);
      whoosh(when-.157,false,.049,.061);
    }
    else if(delay>100) whoosh(when-.102,true,.063,.122);
    whoosh(when,false,effect==="ember"?.148:.106,.23);
    tone(bass,when,.19,.088,"triangle");
    if(effect==="ember"){
      tone(157,when+.014,.119,.044,"triangle");
      whoosh(when+.056,false,.056,.043);
      whoosh(when+.126,false,.039,.049);
    }
    if(effect==="forgeSlam"){
      tone(464,when+.018,.16,.045,"triangle");
      tone(722,when+.033,.12,.028,"sine");
    }
    if(effect==="tideSweep") whoosh(when+.052,false,.067,.20);
    if(effect==="springStep") whoosh(when+.037,false,.062,.164);
    if(effect==="petalGale") whoosh(when+.063,false,.046,.179);
    if(effect==="glassFall"){
      tone(784,when+.018,.114,.049,"triangle");
      tone(1046.5,when+.079,.159,.031,"sine");
      whoosh(when+.083,false,.057,.103);
    }
    if(effect==="water") whoosh(when+.050,false,.044,.17);
    if(effect==="double"){
      whoosh(when+.198,false,.090,.16);
      tone(bass*.87,when+.197,.16,.070,"triangle");
    }
  }

  return { start, play, accent };
}

function makeFauna(region) {
  const entries = (region.wild ?? []).map((item, index) => ({
    ...item, id: region.id + ":" + index, anchorX: item.x, anchorZ: item.z,
    turn: Math.PI, visible: !item.flag && (item.mode === "roam" || item.mode === "lure"), waitUntil: 0
  }));
  if (region.boss) entries.push({
    ...region.boss, id: region.id + ":guardian", anchorX: region.boss.x, anchorZ: region.boss.z,
    turn: Math.PI, visible: true, mode: "guardian", guardian: true, waitUntil: 0
  });
  return entries;
}

function setField(id) {
  field = FIELDS[id];
  if (id === "castle") {
    if (!(state.flags.inkSeal && state.flags.ivorySeal) && player.z < -8.08) player.z = -7.84;
    const limit = player.z > 6.05 ? 3.39 : player.z <= -8.1 && player.z > -10.65 ? 2.73 : 10.35;
    if(!castleAnnex(player.x,player.z))player.x = clamp(player.x,-limit,limit);
    companion = { x: player.x - .62, z: player.z + 1.08 };
  }
  cameraYaw = 0;
  fauna = makeFauna(field);
  renderer.setField(field);
  footprints = [];
  nearest = null;
  currentHud = "";
  currentIndicator = "";
  nextHud = 0;
  chapterRibbon.replaceChildren();
  delete chapterRibbon.dataset.place;
}

function travel(id) {
  const region = FIELDS[id];
  if (!region || state.battle || !state.active) return;
  if (region.requires?.some(key => !state.cleared.includes(key))) {
    toast("솔바람 고개와 옹기 달뜰의 수호자를 먼저 물리쳐요.");
    return;
  }
  state.field = id;
  player.x = 0;
  player.z = region.entry ?? (id === "village" ? 8.4 : 10.7);
  player.turn = 0;
  player.moving = false;
  companion = { x: -.9, z: player.z + 1.2 };
  recoveryScene = null;
  if (id === "village") recover("arrival");
  clearInput();
  setField(id);
  panelMode = "";
  save();
  render();
  if (id === "village") {
    music.play("heal");
    toast("바람솥 마을에 도착했어요. 모든 동료의 체력이 회복됐어요.");
  } else toast(`${field.name} · ${AREA_LABELS[field.area]}`);
}

function recover(place) {
  let amount = 0;
  for (const [key, unit] of Object.entries(state.crew)) {
    const full = companionMax(key, unit.xp);
    amount += Math.max(0, full - unit.hp);
    unit.hp = full;
  }
  recoveryScene = { place, time, amount };
}

function selectStarter(key) {
  if (state.active || !STARTERS.includes(key)) return;
  state.active = key;
  state.crew[key] = { xp: 0, hp: companionMax(key, 0) };
  state.seen.push(key);
  save();
  closePanel();
  music.play("win");
  toast(`${SPECIES[key].name}와 탐험을 시작해요. 위의 지도에서 지역을 골라요.`);
}

function openPanel(mode) {
  clearInput();
  panelMode = mode;
  render();
  panelRoot.querySelector("[data-heading]")?.focus({ preventScroll: true });
}

function closePanel() {
  if (panelMode === "help") {
    openPanel(helpFrom);
    return;
  }
  if (!state.active && panelMode !== "title") {
    openPanel("title");
    return;
  }
  if (panelMode === "title") return;
  if (panelMode === "castle-story") sceneStory = null;
  panelMode = "";
  render();
}

function introView() {
  return `${sheetHead("바람솥 마을 · 동료 선택", "누구와 떠날까요?", "첫 동료와 월영성의 두 봉인에 도전해요. 기술을 쓰려면 문제를 맞혀야 해요.", true)}
    <div class="choice-grid">${STARTERS.map(key => `<button class="choice" type="button" data-act="starter" data-value="${key}">
      ${portraitMarkup(key)}<div class="starter-info"><strong>${SPECIES[key].name}</strong><span class="badge">${MOVES[SPECIES[key].move].name}</span><p>${SPECIES[key].note}</p></div></button>`).join("")}</div>`;
}

function mapView() {
  const castle = FIELDS.castle;
  const suggested = REGIONS.find(region => !region.tier && region.id !== "castle" && !state.cleared.includes(region.id));
  return `${sheetHead("바람솥 왕국", "탐험 지도", "지역을 선택하면 입구로 이동해요.")}
    <section class="expedition-board" aria-labelledby="expedition-title">
      <div class="expedition-cover"><h2 id="expedition-title">등불 원정</h2><p>세 지역을 탐험하고 기록표와 작업 순서가 나오는 심화 전투에 도전해요.</p></div>
      <div class="expedition-routes">${REGIONS.filter(region=>region.tier).map(region=>{
        const locked=region.requires?.some(key=>!state.cleared.includes(key));
        const cleared=state.cleared.includes(region.id);
        return `<button type="button" class="region expedition-route${state.field===region.id?" active":""}" data-act="travel" data-value="${region.id}"
          ${locked?"disabled":""} style="--region:${region.accent}"><span class="route-icon" aria-hidden="true">${FIELD_MARKS[region.id]}</span>
          <small>${cleared?"수호자 격파":locked?"고개와 달뜰 완료 후 열림":["","도전","숙련","정예"][region.tier]}</small><strong>${region.name}</strong>
          <p>${region.goal}</p></button>`;
      }).join("")}</div>
    </section>
    <button type="button" class="castle-route${state.field === "castle" ? " active" : ""}" data-act="travel" data-value="castle">
      <span class="route-icon" aria-hidden="true">♜</span><span><small>${state.cleared.includes("castle") ? "성주 격파" : "성채 결전"}</small>
      <strong>월영성</strong><span>${castle.goal}</span></span><span class="route-arrow" aria-hidden="true">↗</span>
    </button>
    <div class="region-grid">${REGIONS.filter(region => region.id !== "castle" && !region.tier).map(region => `<button type="button" class="region${state.field === region.id ? " active" : ""}"
      data-act="travel" data-value="${region.id}" style="--region:${region.accent}">
      <span class="route-icon" aria-hidden="true">${FIELD_MARKS[region.id]}</span><small>${AREA_LABELS[region.area]}${state.cleared.includes(region.id) ? " · 완료" : region === suggested ? " · 추천" : ""}</small>
      <strong>${region.name}</strong><p>${region.goal}</p></button>`).join("")}</div>
    <div class="actions">${control("마을로 돌아가 회복", "travel", "village", "gold")}</div>`;
}

function crewView() {
  const capturable = Object.keys(SPECIES).filter(key => !SPECIES[key].guardian);
  const ordered = capturable.sort((a,b) => Number(Boolean(state.crew[b])) - Number(Boolean(state.crew[a])));
  return `${sheetHead("동료 우리", "동료와 도감", `영입 ${Object.keys(state.crew).length} / ${capturable.length}종 · 마을에서 전투 동료를 교체할 수 있어요.`)}
    <div class="crew-grid">${ordered.map(key => {
      const unit = state.crew[key];
      const creature = SPECIES[key];
      if (!unit && !state.seen.includes(key)) return '<div class="crew-card locked"><span class="badge">미발견</span><strong>아직 만나지 못한 생물</strong><p>필드를 탐험해 찾아봐요.</p></div>';
      const content = `${portraitMarkup(key,unit?companionLevel(unit.xp):1)}<strong>${creature.name}</strong><p>${unit
        ? `Lv. ${companionLevel(unit.xp)} · 체력 ${unit.hp}/${companionMax(key, unit.xp)}`
        : "발견 · 체력을 낮추고 영입 문제에 도전"} </p><p>${creature.note}</p>`;
      if (!unit || key === state.active || state.field !== "village") {
        return `<div class="crew-card${key === state.active ? " active" : ""}">${content}
          ${key === state.active ? '<span class="badge">함께 탐험 중</span>' : ""}</div>`;
      }
      return `<button class="crew-card" type="button" data-act="switch" data-value="${key}">${content}<span class="badge">이 동료와 함께</span></button>`;
    }).join("")}</div>`;
}

function merchantView() {
  const status = state.flags.marketDone ? "표고를 가져다줬어요. 필요한 도구를 살 수 있어요."
    : state.flags.ingredient ? "마른 표고를 찾았군요! 건네면 잎코인과 간식을 줄게요."
    : "시장 안쪽 가게 곁에 마른 표고가 있어요. 찾아오면 답례로 간식을 줄게요.";
  return `${sheetHead("달빛시장", "달소쿠리 상점", status)}<span class="badge">잎코인 ${state.coins}개</span>
    ${!state.flags.marketDone && state.flags.ingredient ? `<div class="actions">${control("마른 표고 건네기", "deliver", "", "gold")}</div>` : ""}
    <div class="actions">${control(`회복차 구매 · 4코인 (보유 ${state.items.potion}개)`, "buy", "potion")}
      ${control(`동료 간식 구매 · 3코인 (보유 ${state.items.snack}개)`, "buy", "snack")}</div>`;
}

function buy(key) {
  if (panelMode !== "merchant" || !["potion","snack"].includes(key)) return;
  const cost = key === "potion" ? 4 : 3;
  if (state.coins < cost) return toast("잎코인이 모자라요. 전투나 부탁으로 모을 수 있어요.");
  state.coins -= cost;
  state.items[key] += 1;
  save();
  openPanel("merchant");
  toast(key === "potion" ? "회복차를 가방에 넣었어요." : "동료 간식을 가방에 넣었어요.");
}

function deliver() {
  if (!state.flags.ingredient || state.flags.marketDone || panelMode !== "merchant") return;
  state.flags.marketDone = true;
  state.coins += 9;
  state.items.snack += 1;
  save();
  music.play("win");
  openPanel("merchant");
  toast("부탁 완료! 잎코인 9개와 동료 간식을 받았어요.");
}

function sealView() {
  const { point, question, choice } = sealPuzzle;
  return `${sheetHead("월영성 · 연습문제", point.label, "정답을 맞히면 성문의 봉인 하나가 풀려요.")}
    <div class="seal-quest"><div class="battle-bar"><span class="badge">${AREA_LABELS[question.stage]}</span>${questionTypeBadge(question)}</div><h2>${html(question.prompt)}</h2>${questionContext(question)}
    ${optionsFor(question, "seal-answer", choice)}${choice === null ? "" : explainQuestion(question, choice)}
    ${choice === null ? "" : `<div class="actions">${control(choice === question.answer ? "성채로 돌아가기" : "다른 문제에 도전", choice === question.answer ? "close" : "seal-retry", "", "gold")}</div>`}</div>`;
}

function examineSeal(point) {
  if (!point || state.flags[point.seal + "Seal"]) return;
  const last = sealPuzzle?.point.seal === point.seal ? [sealPuzzle.question.id] : [];
  sealPuzzle = { point, question: nextQuestion(state, point.area, last), choice: null };
  openPanel("seal");
}

function answerSeal(choice) {
  if (panelMode !== "seal" || sealPuzzle?.choice !== null || !Number.isInteger(choice) || choice < 0 || choice > 3) return;
  sealPuzzle.choice = choice;
  const correct = choice === sealPuzzle.question.answer;
  recordAnswer(state, sealPuzzle.question.id, correct);
  if (correct) {
    state.flags[sealPuzzle.point.seal + "Seal"] = true;
    state.coins += 4;
    giveExperience(state, 15);
    music.play("break");
    toast(state.flags.inkSeal && state.flags.ivorySeal ? "두 봉인이 풀렸어요. 성문 안쪽에서 월영 성주를 만날 수 있어요." : "봉인 하나를 풀었어요.");
  } else music.play("miss");
  save();
  openPanel("seal");
}

function openCastleStory(kind, target = null) {
  clearTimeout(toastTimeout);
  toastRoot.hidden = true;
  sceneStory = { kind, target, page: 0, lines: castleStory(kind, state.flags) };
  openPanel("castle-story");
}

function castleStoryView() {
  const { page, lines, kind } = sceneStory;
  const [speaker, line] = lines[page];
  const last = page === lines.length - 1;
  const reply = last ? (kind === "challenge" ? "결전 시작" : "탐험으로 돌아가기") : "다음";
  const portrait = speaker === "서리" ? '<img src="assets/castle-keeper.png" alt="" class="story-portrait">'
    : `<div class="story-portrait story-regent" aria-hidden="true">${portraitMarkup("gCastle")}</div>`;
  return `<div class="story-chapter"><span aria-hidden="true">✦</span> ${kind === "welcome" ? "달맞이 다리" : "달유리 대전"} <span aria-hidden="true">✦</span></div>
    <div class="story-card">${portrait}<div class="story-text">
      <h2 tabindex="-1" data-heading>${speaker}</h2><p>${line}</p>
      <div class="story-actions">${kind === "challenge" && last ? control("잠시 돌아가기","close") : ""}${control(reply,"story-next","","gold")}</div>
    </div></div>`;
}

function advanceCastleStory() {
  if (panelMode !== "castle-story" || !sceneStory) return;
  if (sceneStory.page < sceneStory.lines.length - 1) {
    sceneStory.page += 1;
    openPanel("castle-story");
    return;
  }
  const {kind, target} = sceneStory;
  if (kind === "ending") {
    state.flags.castleCurtain = true;
    save();
  }
  closePanel();
  if (kind === "challenge") encounter(target);
}

const townViews = { title: () => titleScreen(state), help: () => helpScreen(state), seal: sealView, intro: introView, map: mapView, crew: crewView, merchant: merchantView, "castle-story": castleStoryView };
const areaTime = () => time % 13;
const steamActive = () => time % 5.8 < 2.9;
const lowTide = () => areaTime() > 6.0;
const range = (left, right) => Math.hypot(left.x - right.x, left.z - right.z);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const gustActive = () => time % 8.4 < 4.5;

function examineRouteMark(point) {
  const step = field.trail.sequence.indexOf(point.mark);
  const progress = routeProgress(field,state.flags);
  if (step < progress) return;
  if (step > progress) {
    toast(`순서를 확인해요. ${field.trail.hint}`);
    return;
  }
  const done = step + 1 === field.trail.sequence.length;
  state.flags["trail:" + field.id] = step + 1;
  if (done) state.items.potion += 1;
  save();
  music.play(done ? "win" : "stanceShift");
  toast(done ? "길이 열렸어요. 회복차를 얻었어요. 이제 수호자에게 도전할 수 있어요." : `${point.label} 확인!`);
}

function updateFauna(dt) {
  for (const entry of fauna) {
    if (time < entry.waitUntil || entry.flag && !state.flags[entry.flag] ||
      entry.mode === "hidden" && !state.flags.waterfall || entry.mode === "tide" && !lowTide()) {
      entry.visible = false;
      continue;
    }
    const distance = range(entry, player);
    entry.visible = entry.mode !== "hide" || distance < 4.8;
    if (!entry.visible) continue;
    if (entry.mode === "chase" && distance < 5.7 && distance > .15) {
      const dx = (player.x - entry.x) / distance;
      const dz = (player.z - entry.z) / distance;
      entry.x += dx * dt * 1.66;
      entry.z += dz * dt * 1.66;
      entry.turn = Math.atan2(-dx,-dz);
    } else if (entry.mode === "roam") {
      const phase = time * .63 + entry.anchorX;
      entry.x = entry.anchorX + Math.sin(phase) * .74;
      entry.z = entry.anchorZ + Math.cos(phase) * .44;
      entry.turn = Math.atan2(-Math.cos(phase),Math.sin(phase));
    }
    if (player.moving && distance < 1.04 && !entry.guardian && entry.mode !== "lure") {
      encounter(entry);
      return;
    }
  }
}

function getNearest() {
  const locations = field.points.filter(point => {
    if (["chest","tideChest"].includes(point.kind)) return !state.flags[chestFlag(field,point)] && (point.kind !== "tideChest" || lowTide());
    if (point.kind === "ingredient") return !state.flags.ingredient;
    if (point.kind === "rescue") return !state.flags.rescue;
    if (point.kind === "seal") return !state.flags[point.seal + "Seal"];
    if (point.kind === "routeMark") return field.trail.sequence.indexOf(point.mark) >= routeProgress(field,state.flags);
    return true;
  }).map(point => ({ ...point, distance: range(point, player) }));
  const sightings = fauna.filter(entry => entry.visible && time >= entry.waitUntil).map(entry => ({
    kind: "wild", distance: range(entry, player), label: SPECIES[entry.key].name, entry,
    action: entry.guardian ? (field.id === "castle" ? "월영 성주와 대화하기" : "우두머리에게 도전") : entry.mode === "lure" ? "간식 건네기" : "생물에게 다가가기"
  }));
  return [...locations, ...sightings].filter(item => item.distance < (item.entry?.guardian ? 3.25 : 2.65))
    .sort((a,b) => a.distance - b.distance)[0];
}

function encounter(entry) {
  if (panelMode || state.battle || time < entry.waitUntil) return;
  if (field.id === "castle" && entry.guardian && !(state.flags.inkSeal && state.flags.ivorySeal)) {
    toast("성주에게 도전하려면 양쪽 회랑의 봉인을 먼저 풀어요.");
    return;
  }
  if (entry.guardian && field.trail && routeProgress(field,state.flags) !== field.trail.sequence.length) {
    toast(`길의 표식을 먼저 조사해요. ${field.trail.hint}`);
    return;
  }
  if (!state.seen.includes(entry.key)) state.seen.push(entry.key);
  clearInput();
  clearTimeout(toastTimeout);
  toastRoot.hidden = true;
  fx = null;
  battle.start(entry, field, player.x, player.z);
}

function interact() {
  if (state.battle || panelMode || !state.active) return;
  nearest = getNearest();
  if (!nearest) return openPanel("map");
  switch (nearest.kind) {
    case "wild":
      if (field.id === "castle" && nearest.entry.guardian && state.flags.inkSeal && state.flags.ivorySeal) {
        player.turn = 0;
        openCastleStory("challenge",nearest.entry);
        break;
      }
      if (nearest.entry.mode === "lure") {
        if (!state.items.snack) return toast("간식이 필요해요. 달빛시장 상점에서 구할 수 있어요.");
        state.items.snack -= 1;
      }
      encounter(nearest.entry);
      break;
    case "chest":
    case "tideChest":
      state.flags[chestFlag(field,nearest)] = true;
      state.coins += 6;
      state.items.potion += 1;
      toast("보물 발견! 잎코인 6개와 회복차를 얻었어요.");
      music.play("win");
      save();
      break;
    case "rescue":
      if (!state.flags.forgeCrossed) return toast("김이 멈출 때 가운데 작업 통로를 북쪽으로 건너 보세요.");
      state.flags.rescue = true;
      state.coins += 4;
      toast("빗장이 열렸어요. 증기뿔이가 작업장으로 나왔어요.");
      music.play("win");
      save();
      break;
    case "waterfall":
      state.flags.waterfall = true;
      player.x = 7.6;
      player.z = -15.25;
      companion = { x: 8.6, z: -14.1 };
      toast("폭포 뒤에 안개지느러미가 숨어 있어요.");
      save();
      break;
    case "ingredient":
      state.flags.ingredient = true;
      toast("마른 표고를 주웠어요. 달소쿠리 상인에게 가져가요.");
      save();
      break;
    case "merchant": openPanel("merchant"); break;
    case "care":
      recover("shelter");
      save();
      music.play("heal");
      toast("모든 동료의 체력을 회복했어요.");
      break;
    case "portal": openPanel("map"); break;
    case "crew": openPanel("crew"); break;
    case "study": openPanel("study"); break;
    case "exam": openPanel("exam"); break;
    case "seal": examineSeal(nearest); break;
    case "routeMark": examineRouteMark(nearest); break;
    case "keeper": openCastleStory(state.cleared.includes("castle") && !state.flags.castleCurtain ? "ending" : "welcome"); break;
  }
  currentHud = "";
  renderField();
}

function blocked(x, z) {
  const pool=field.outlook?.pool;
  if(pool){
    const distance=Math.hypot((x-pool.x)/pool.rx,(z-pool.z)/pool.rz);
    const previous=Math.hypot((player.x-pool.x)/pool.rx,(player.z-pool.z)/pool.rz);
    if(distance<.98&&distance<=previous)return "연못은 돌 가장자리로 돌아가요.";
  }
  if(field.outlook?.blockers?.some(([px,pz,r])=>{
    const distance=Math.hypot(x-px,z-pz);
    return distance<r&&distance<=Math.hypot(player.x-px,player.z-pz);
  }))return "장애물 옆으로 돌아가요.";
  if (field.id === "castle") return castleBoundary(x,z,state.flags);
  if(field.id==="pier"&&x<-17&&z<-18.05){
    const {deck}=field.outlook;
    const onDeck=Math.abs(x-deck.x)<deck.width*.5-.12&&Math.abs(z-deck.z)<deck.depth*.5-.13;
    if(!onDeck)return "물가에서는 나무 잔교를 따라가요.";
  }
  if (field.pond) {
    const {x:px,z:pz,rx,rz}=field.pond;
    const pondDistance = Math.hypot((x-px)/rx,(z-pz)/rz);
    const previous = Math.hypot((player.x-px)/rx,(player.z-pz)/rz);
    if (pondDistance < .965 && pondDistance <= previous) return "연못은 돌 가장자리로 돌아가요.";
    if (field.forestTrees.some(([tx,tz,size])=>{
      const approach = Math.hypot(x-tx,z-tz);
      return approach < size*.40 && approach <= Math.hypot(player.x-tx,player.z-tz);
    })) return "나무뿌리 옆으로 돌아가요.";
  }
  if (field.id === "ridge" && gustActive() && Math.abs(x) < 10.6 && z > -1.57 && z < .34 &&
    (player.z <= -1.57 || player.z >= .34)) return "강풍이에요. 바람이 잦아들 때 건너거나 서쪽 낙엽길로 돌아가요.";
  if (field.id === "forge" && steamActive() && Math.abs(x) < 2.35 &&
    field.steam.some(vent => Math.abs(z - vent.z) <= .40)) return "뜨거운 김이 사라질 때까지 잠시 기다려요.";
  if (field.boss?.canopy) {
    const {x:cx,z:cz,canopy}=field.boss;
    const distance=(px,pz)=>Math.hypot(Math.abs(px-cx)-canopy.halfWidth,pz-cz-canopy.front);
    const next=distance(x,z);
    if(next<.50&&next<=distance(player.x,player.z))return "작업장 기둥 옆으로 돌아가요.";
  }
  if (field.id === "pier" && !lowTide() && x > 8.7 && z < -5 && z > -15) {
    const retreating = player.x > 8.7 && player.z < -5 && player.z > -15 && x < player.x;
    if (!retreating) return "밀물이에요. 물이 빠지면 모래톱으로 갈 수 있어요.";
  }
  if (field.props.some(([type, px, pz]) => ["house","rock","stall"].includes(type) &&
    Math.abs(x - px) < (type === "rock" ? .86 : 1.37) && Math.abs(z - pz) < (type === "rock" ? .76 : .99))) return "장애물 옆으로 돌아가요.";
  return "";
}

function walk(dt) {
  const down = direction => pressed.has(direction) || Array.from(pad.values()).includes(direction);
  const horizontal = Number(down("right")) - Number(down("left"));
  const vertical = Number(down("down")) - Number(down("up"));
  cameraYaw += (Number(down("orbit-right")) - Number(down("orbit-left"))) * dt * 1.9;
  if (field.id === "castle") cameraYaw = clamp(cameraYaw, -.58, .58);
  const mx = horizontal*Math.cos(cameraYaw) + vertical*Math.sin(cameraYaw);
  const mz = vertical*Math.cos(cameraYaw) - horizontal*Math.sin(cameraYaw);
  player.running = down("sprint");
  player.moving = Boolean(mx || mz);
  if (player.moving) {
    const speed = (player.running ? 8.8 : 5.35) * dt / Math.hypot(mx,mz);
    const bounds = field.bounds;
    const x = clamp(player.x + mx * speed, bounds?.left ?? -17, bounds?.right ?? 17);
    const z = clamp(player.z + mz * speed, bounds?.back ?? -18, bounds?.front ?? 13);
    const obstruction = blocked(x,z);
    player.turn = Math.atan2(-mx,-mz);
    if (!obstruction || (field.id === "castle" && (!blocked(x,player.z) || !blocked(player.x,z)))) {
      if (field.id === "forge" && Math.abs(x) < 2.35 && player.z >= -4.45 && z < -4.45 && !steamActive()) {
        state.flags.forgeCrossed = true;
      }
      if (!obstruction || !blocked(x,player.z)) player.x = x;
      if (!obstruction || !blocked(player.x,z)) player.z = z;
      if (time - stride > .19) {
        footprints.push({x, z, turn: player.turn, time});
        stride = time;
      }
    } else if (time - bumped > 1.9) {
      bumped = time;
      toast(obstruction);
    }
  }
  const turn = player.turn;
  const followX = player.x - .65*Math.cos(turn) + 1.48*Math.sin(turn);
  const followZ = player.z + .65*Math.sin(turn) + 1.48*Math.cos(turn);
  companion.x += (followX - companion.x) * Math.min(1, dt * 5.5);
  companion.z += (followZ - companion.z) * Math.min(1, dt * 5.5);
}

function discoverOutlook() {
  const outlook=field.outlook;
  if(!outlook?.entrance||outlookVisible(field,state.flags))return;
  const near=([x,z],radius)=>Math.hypot(player.x-x,player.z-z)<radius;
  if(!near(outlook.entrance,3.4)&&!near(outlook.path.at(-1),2.5)&&!near(outlook.site,5.8))return;
  state.flags[outlookFlag(field)]=true;
  music.play("stanceShift");
  toast(`숨은 길 발견! ${outlook.name}으로 이어져요.`);
  save();
}

function renderField() {
  fieldGuide.hidden = Boolean(panelMode || state.battle);
  fieldControls.hidden = Boolean(panelMode || state.battle);
  fieldControls.querySelector(".field-home").hidden = field.id === "village" || !state.active;
  expeditionRoot.hidden = !state.active || fieldGuide.hidden;
  indicator.hidden = Boolean(panelMode || state.battle || !nearest);
  chapterRibbon.hidden = field.id !== "castle" || fieldGuide.hidden;
  if (fieldGuide.hidden) return;
  const outlook = field.outlook;
  const atOutlook = outlookVisible(field,state.flags) && Math.hypot(player.x-outlook.site[0],player.z-outlook.site[1]) < 9.0;
  const palace = field.id === "castle" && !atOutlook ? castlePlace(player.z) : null;
  chapterRibbon.hidden = !palace;
  if (palace && chapterRibbon.dataset.place !== palace.name) {
    chapterRibbon.dataset.place = palace.name;
    chapterRibbon.innerHTML = `<span class="chapter-card"><small>월영성</small><strong>${palace.name}</strong></span>`;
  }
  const trailStatus = field.trail ? `${routeProgress(field,state.flags)}/${field.trail.sequence.length} · ${field.trail.hint}` : "";
  const condition = field.id === "ridge" ? `${gustActive() ? "강풍" : "지금 건널 수 있어요"} · ${trailStatus}`
    : field.trail ? trailStatus
    : field.id === "forge" ? (steamActive() ? "증기 분출 중" : "지금 통로가 열렸어요")
    : field.id === "pier" ? (lowTide() ? "썰물 · 모래톱 열림" : "밀물 · 모래톱 닫힘")
    : field.id === "castle" ? `봉인 해제 ${Number(Boolean(state.flags.inkSeal))+Number(Boolean(state.flags.ivorySeal))}/2` : "";
  const guide = `<span class="field-tag"><span aria-hidden="true">${FIELD_MARKS[field.id]}</span>${palace || atOutlook ? field.name : field.area ? AREA_LABELS[field.area] : "탐험 거점"}</span>
    <h1>${palace?.name ?? (atOutlook ? outlook.name : field.name)}</h1><p>${palace?.note ?? (atOutlook ? outlook.note : field.goal)}</p>${condition ? `<p class="scene-status">${html(condition)}</p>` : ""}`;
  if (fieldGuide.dataset.current !== guide) {
    fieldGuide.dataset.current = guide;
    fieldGuide.innerHTML = guide;
  }
  const action = nearest ? `<button type="button" data-act="interact" class="btn gold"><span class="control-mark">E</span>${html(nearest.action)}</button>`
    : field.id === "village" ? control("등불 원정 지도", "map", "", "gold") : control("지역 지도 열기", "map");
  if (action !== currentHud) {
    fieldAction.innerHTML = action;
    currentHud = action;
  }
  if (nearest?.label !== currentIndicator) {
    currentIndicator = nearest?.label;
    indicator.textContent = currentIndicator ?? "";
  }
  if (!expeditionRoot.hidden) {
    drawFieldMap(minimap, field, player, fauna, state.flags, gustActive());
    const progress=field.id==="castle"?(state.cleared.includes("castle")?"성주 격파":"월영성"):`지역 완료 ${state.cleared.length} / ${REGIONS.length}`;
    if(mapStamp.textContent!==progress)mapStamp.textContent=progress;
    mapOutlook.hidden = !outlookVisible(field,state.flags);
    if(!mapOutlook.hidden){
      const discovery=`${outlook.name} · ${state.flags["outlook:"+field.id]?"보물 발견":"샛길"}`;
      if(mapOutlook.textContent!==discovery)mapOutlook.textContent=discovery;
    }
    const unit = state.crew[state.active];
    const max = companionMax(state.active, unit.xp);
    const level = companionLevel(unit.xp);
    const party = `${portraitMarkup(state.active,level)}<div><strong>${SPECIES[state.active].name} <span>Lv. ${level}</span></strong>
      <div class="meter"><i style="width:${unit.hp/max*100}%"></i></div><small>${unit.hp}/${max} HP · 잎코인 ${state.coins}</small></div>`;
    if (partyStatus.dataset.last !== party) {
      partyStatus.dataset.last = party;
      partyStatus.innerHTML = party;
      paintSprites(partyStatus);
    }
  }
}

function render(focusBattle = false) {
  const previousMode = gameRoot.dataset.mode;
  gameRoot.dataset.mode = panelMode || (state.battle ? "battle" : "field");
  gameRoot.dataset.field = field.id;
  const contents = townViews[panelMode] ?? learning.views[panelMode];
  panelRoot.hidden = !contents;
  panelRoot.classList.toggle("starters", panelMode === "intro");
  panelRoot.classList.toggle("story-layer", panelMode === "castle-story");
  if (contents) panelRoot.innerHTML = panelMode === "title" ? contents() : `<div class="sheet" role="dialog" aria-modal="true">${contents()}</div>`;
  else panelRoot.replaceChildren();
  battleRoot.hidden = !state.battle || Boolean(panelMode);
  battleRoot.innerHTML = battle.deck();
  if (battleRoot.hidden) {
    impactAnimation?.cancel();
    impactRoot.hidden = true;
  }
  paintSprites(panelRoot);
  paintSprites(battleRoot);
  if (previousMode !== "battle" && gameRoot.dataset.mode === "battle" && !motionPreference.matches) {
    battleRoot.animate([{opacity:.23},{opacity:1}],{duration:370,easing:"ease-out"});
    if (state.battle.castle) {
      gameRoot.animate([{filter:"brightness(.42) saturate(.72)"},{filter:"brightness(1.25) saturate(1.08)",offset:.39},{filter:"none"}],{duration:640,easing:"ease-out"});
    }
  }
  if (previousMode !== panelMode) panelRoot.querySelector(".sheet")?.animate([{opacity:.4,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],{duration:210,easing:"ease-out"});
  for (const button of document.querySelectorAll("#nav button, .brand")) button.disabled = !state.active || Boolean(state.battle || panelMode);
  const soundButton = document.getElementById("sound");
  soundButton.textContent = state.sound ? "소리 켜짐" : "소리 꺼짐";
  soundButton.setAttribute("aria-pressed", String(state.sound));
  const graphicsButton = document.getElementById("graphics");
  graphicsButton.hidden = !renderer.modern;
  graphicsButton.textContent = "화질 " + (GRAPHICS[state.graphics] ?? GRAPHICS.auto);
  renderField();
  if (focusBattle) battleRoot.querySelector("[data-battle-focus]")?.focus({ preventScroll:true });
}

function clearInput() {
  pressed.clear();
  pad.clear();
  player.moving = false;
}

const KEYS = {
  w:"up",a:"left",s:"down",d:"right", arrowup:"up",arrowleft:"left",arrowdown:"down",arrowright:"right",
  "ㅈ":"up","ㅁ":"left","ㄴ":"down","ㅇ":"right", shift:"sprint", q:"orbit-left", r:"orbit-right", "ㅂ":"orbit-left", "ㄱ":"orbit-right"
};
window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (panelMode === "castle-story" && !event.repeat && (key === "e" || key === "ㄷ")) {
    event.preventDefault();
    advanceCastleStory();
    return;
  }
  if (key === "escape" && panelMode && panelMode !== "intro") {
    closePanel();
    return;
  }
  const answering = panelMode === "study-practice" || !panelMode && state.battle?.phase === "question";
  if (answering && !event.repeat && /^[1-4]$/.test(key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    if (panelMode === "study-practice") learning.action("study-answer",Number(key)-1);
    else battle.answer(Number(key) - 1);
    return;
  }
  if (panelMode || state.battle || !state.active || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = KEYS[key];
  if (direction) {
    event.preventDefault();
    pressed.add(direction);
    music.start();
  } else if ((key === "e" || key === "ㄷ") && !event.repeat) {
    event.preventDefault();
    music.start();
    interact();
  } else if ((key === "m" || key === "ㅡ") && !event.repeat) openPanel("map");
  else if (key === "c" || key === "ㅊ") cameraYaw = 0;
});
window.addEventListener("keyup", event => pressed.delete(KEYS[event.key.toLowerCase()]));
window.addEventListener("blur", clearInput);
window.addEventListener("pagehide", save);
document.addEventListener("pointerdown", event => {
  const target = event.target.closest("[data-dir]");
  if (!target || state.battle || panelMode) return;
  pad.set(event.pointerId, target.dataset.dir);
  target.setPointerCapture(event.pointerId);
  music.start();
});
for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
  document.addEventListener(type, event => {
    pad.delete(event.pointerId);
    if (cameraDrag?.id === event.pointerId) cameraDrag = null;
  });
}
function bindFieldCanvas(surface) {
  surface.addEventListener("pointerdown", event => {
    if (panelMode || state.battle || event.button > 2) return;
    cameraDrag = { id:event.pointerId, x:event.clientX };
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener("pointermove", event => {
    if (cameraDrag?.id !== event.pointerId || panelMode || state.battle) return;
    cameraYaw -= (event.clientX - cameraDrag.x) * .009;
    cameraDrag.x = event.clientX;
  });
  surface.addEventListener("contextmenu", event => event.preventDefault());
}
bindFieldCanvas(canvas);
renderer.onContextLost?.(() => {
  renewCanvas();
  renderer = makeRenderer(false);
  gameRoot.dataset.renderer = "light";
  bindFieldCanvas(canvas);
  renderer.setField(field);
  render();
  toast("가벼운 화면에서 탐험을 이어가요.");
});
document.addEventListener("change", learning.changeAnswer);

document.addEventListener("click", event => {
  const button = event.target.closest("button[data-act]");
  if (!button || button.disabled) return;
  music.start();
  const { act, value } = button.dataset;
  switch (act) {
    case "begin":
      if (state.active) { closePanelFromTitle(); } else openPanel("intro");
      break;
    case "help": helpFrom = panelMode; openPanel("help"); break;
    case "difficulty":
      if (!["standard", "challenge"].includes(value)) break;
      state.difficulty = value;
      save();
      render();
      panelRoot.querySelector(`button[data-act="difficulty"][data-value="${value}"]`)?.focus({preventScroll:true});
      break;
    case "seal-answer": answerSeal(Number(value)); break;
    case "seal-retry": examineSeal(sealPuzzle?.point); break;
    case "story-next": advanceCastleStory(); break;
    case "starter": selectStarter(value); break;
    case "map": case "crew": case "study": openPanel(act); break;
    case "exam":
      if (state.field === "village" || state.exam) openPanel(act);
      else { toast("모의고사는 마을의 시험 정류장에서 시작해요."); openPanel("map"); }
      break;
    case "travel": travel(value); break;
    case "home": travel("village"); break;
    case "close": closePanel(); break;
    case "interact": interact(); break;
    case "switch":
      if (state.field === "village" && state.crew[value]) {
        state.active = value;
        save();
        closePanel();
        toast(`${SPECIES[value].name}와 함께 탐험해요.`);
      }
      break;
    case "buy": buy(value); break;
    case "deliver": deliver(); break;
    case "sound": {
      const scroll = battleRoot.querySelector(".battle-deck")?.scrollTop;
      state.sound = !state.sound;
      music.start();
      save();
      render();
      if (scroll !== undefined) {
        battleRoot.querySelector(".battle-deck").scrollTop = scroll;
        battleRoot.querySelector(".duel-sound").focus({preventScroll:true});
      }
      break;
    }
    case "graphics": {
      const levels=Object.keys(GRAPHICS);
      state.graphics=levels[(levels.indexOf(state.graphics)+1)%levels.length];
      renderer.qualitySet?.(state.graphics);
      save();
      render();
      break;
    }
    case "move": battle.choose(value); break;
    case "answer": battle.answer(Number(value)); break;
    case "advance": advanceBattle(); break;
    case "potion": battle.potion(); break;
    case "retreat": battle.end("retreat"); break;
    case "retreat-home": battle.end("village"); break;
    case "battle-end": battle.end(); break;
    default: learning.action(act, value);
  }
});

function closePanelFromTitle() {
  panelMode = "";
  render();
}

function shouldDrawWorld() {
  if(panelMode==="title"||document.hidden){
    panelBackdrop=null;
    return false;
  }
  if(!panelMode||panelMode==="intro"||panelMode==="castle-story"){
    panelBackdrop=null;
    return true;
  }
  const width=canvas.clientWidth,height=canvas.clientHeight,ratio=window.devicePixelRatio;
  if(panelBackdrop?.canvas===canvas&&panelBackdrop.mode===panelMode&&panelBackdrop.width===width&&
    panelBackdrop.height===height&&panelBackdrop.ratio===ratio)return false;
  panelBackdrop={canvas,mode:panelMode,width,height,ratio};
  return true;
}

function loop(now) {
  time = now / 1000;
  const interval = Math.max(0, time - before);
  const dt = Math.min(.045, interval);
  before = time;
  finishImpactHealth();
  if (!panelMode && !state.battle && state.active) {
    walk(dt);
    discoverOutlook();
    updateFauna(dt);
    if (time >= nextHud) {
      nearest = getNearest();
      renderField();
      nextHud = time + .12;
    }
    if (player.moving && time - lastSave > .9) {
      lastSave = time;
      save();
    }
  }
  footprints = footprints.filter(item => time - item.time < 3.5);
  if (shouldDrawWorld()) renderer.draw({
    time, dt, interval, player,
    cameraYaw, friend: state.active ? { ...companion, key: state.active, level: companionLevel(state.crew[state.active].xp) } : null,
    intro: panelMode === "intro", story: sceneStory?.kind, battle: state.battle, fx, wild: fauna, flags: state.flags,
    guardianPhase: guardianPhase(state.battle,fx?.side==="friend"&&fx.amount?pendingImpact(fx,(time-fx.time)*1000):0),
    guardianRise: guardianRise?.battle===state.battle?time-guardianRise.time:-1,
    steamActive: steamActive(), lowTide: lowTide(), gustActive: gustActive(), routeStep: routeProgress(field,state.flags),
    castleSeals: shownCastleSeals(state.battle),
    gardenSeals: state.battle?.garden ? shownGardenSeals(state.battle,fx?.effect==="gardenBloom"&&fx.healthRemaining>0)
      : state.cleared.includes("garden") ? MENU_SEALS.length : 0,
    footprints, recovery: recoveryScene, still: motionPreference.matches
  });
  requestAnimationFrame(loop);
}

setField(state.field);
updateFauna(0);
render();
panelRoot.querySelector("[data-heading]")?.focus({ preventScroll:true });
learning.tick();
setInterval(learning.tick, 300);
requestAnimationFrame(loop);
