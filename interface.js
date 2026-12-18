"use strict";

const FIELD_TEMPER = {
  village:{ high:"#70a8aa", low:"#f1cfa8", fog:"#b0c1a9", sun:"#ffd8a0", grass:"#8eb16a" },
  forest:{ high:"#5caaa7", low:"#d5d3a4", fog:"#97bca4", sun:"#fae9af", grass:"#6faa74" },
  forge:{ high:"#826e8e", low:"#f8b179", fog:"#c6967f", sun:"#ffd19b", grass:"#b5936d" },
  pier:{ high:"#67acca", low:"#d2e5e9", fog:"#a8d7d0", sun:"#eddeb5", grass:"#9bceb7" },
  market:{ high:"#3c3c67", low:"#d48aa4", fog:"#9d86a6", sun:"#f7bf9b", grass:"#9f89a1" },
  valley:{ high:"#6d8ea9", low:"#d5e0dc", fog:"#acc9ca", sun:"#e2e8bf", grass:"#83b6a1" },
  garden:{ high:"#9886b5", low:"#f4c8bd", fog:"#cdb8c5", sun:"#f9d5a5", grass:"#b6b88a" },
  castle:{ high:"#172939", low:"#395457", fog:"#536664", sun:"#f0ddb2", grass:"#758274" },
  ridge:{ high:"#738caf", low:"#edba8e", fog:"#bca795", sun:"#ffe3ad", grass:"#b8a26e" },
  jangyard:{ high:"#3c355f", low:"#c17b7e", fog:"#937b85", sun:"#ffcb9c", grass:"#95736d" },
  observatory:{ high:"#18274b", low:"#5a779a", fog:"#657f9c", sun:"#c5ecff", grass:"#668591" }
};

const FIELD_MARKS = { village:"⌂", forest:"✿", forge:"△", pier:"≈", market:"◇", valley:"✦", garden:"✤", castle:"♜", ridge:"⌁", jangyard:"❃", observatory:"✧" };

function difficultyOptions(state) {
  const challenge = state.difficulty === "challenge";
  return `<fieldset class="difficulty-options"><legend>전투 난이도</legend>
    <button type="button" class="btn" data-act="difficulty" data-value="standard" aria-pressed="${!challenge}">기본</button>
    <button type="button" class="btn" data-act="difficulty" data-value="challenge" aria-pressed="${challenge}">도전</button>
    <span>${state.battle ? "다음 전투부터 적용" : challenge ? "심화 문제 · 수호자 방어 강화" : "기본 문제와 반격"}</span></fieldset>`;
}

function titleScreen(state) {
  const count = state.cleared.length;
  return `<div class="title-screen">
    <div class="title-frame">
      <div class="title-kicker"><span aria-hidden="true">✦</span><span>한식조리기능사 필기 어드벤처</span></div>
      <h1 tabindex="-1" data-heading>미식 생물<br><span>탐험대</span></h1>
      <p class="title-chapter"><span aria-hidden="true">◆</span> 등불 원정 <span aria-hidden="true">◆</span></p>
      <div class="title-actions">
        ${control(state.active ? "탐험 이어서" : "새 탐험 시작", "begin", "", "gold title-start")}
        ${control("조작 방법", "help", "", "title-help")}
      </div>
      ${difficultyOptions(state)}
      <p class="title-record">${state.active
        ? `${html(SPECIES[state.active].name)} Lv. ${companionLevel(state.crew[state.active].xp)} · 우두머리 ${count}/${REGIONS.length} 완료`
        : "필드를 탐험하고, 연습문제를 맞혀 동료와 싸워요."}</p>
    </div>
    <span class="title-location"><span aria-hidden="true">♜</span> 월영성 · 바람솥 왕국</span>
  </div>`;
}

function helpScreen(state) {
  return `${sheetHead("탐험 수첩", "조작 방법")}
    <dl class="help-list">
      <div><dt><kbd>WASD</kbd> 또는 방향키</dt><dd>필드에서 이동해요. 화면의 화살표도 사용할 수 있어요.</dd></div>
      <div><dt><kbd>Shift</kbd></dt><dd>누른 채 움직이면 달려요.</dd></div>
      <div><dt><kbd>Q</kbd> <kbd>R</kbd> <kbd>C</kbd></dt><dd>시점을 왼쪽·오른쪽으로 돌려요. C는 기본 시점이에요. 마우스로 필드를 끌어도 돌아가요.</dd></div>
      <div><dt><kbd>E</kbd> <kbd>M</kbd></dt><dd>E는 대화와 조사, M은 지도예요.</dd></div>
      <div><dt><kbd>1</kbd>–<kbd>4</kbd></dt><dd>전투의 보기 번호를 고를 수 있어요. 정답이어야 내 동료의 기술이 나가요.</dd></div>
      <div><dt>마을에서 회복</dt><dd>탐험 중 마을로 돌아가거나 전투에서 물러나면 모든 동료의 체력이 돌아와요.</dd></div>
    </dl>${difficultyOptions(state)}`;
}

const fieldMapBackdrops = new WeakMap();

function paintFieldMapBase(canvas, field, flags, wind, x, z, ux, uz) {
  const ctx = canvas.getContext("2d");
  const w=canvas.width,h=canvas.height;
  ctx.fillStyle = "#162438";
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = "#27374b";
  for (let row=0;row<h;row+=10) for (let col=(row%20)/2;col<w;col+=10) ctx.fillRect(col,row,1,1);
  ctx.strokeStyle = "#80949c38";
  ctx.lineWidth = 1;
  for (let ring=0;ring<6;ring+=1) {
    ctx.beginPath();
    ctx.ellipse(w*.53,h*.52,30+ring*18,16+ring*11,-.3,0,Math.PI*2);
    ctx.stroke();
  }
  if (field.id === "castle") {
    for (const [left,top,right,bottom] of [[-3.62,6.15,3.62,15],[-10.80,-8.06,10.80,6.15],[-3.05,-10.42,3.05,-8.06],[-10.8,-19.40,10.8,-10.42]]) {
      ctx.fillStyle="#536663";ctx.strokeStyle="#b8a681";ctx.lineWidth=1.45;
      ctx.fillRect(x(left),z(top),x(right)-x(left),z(bottom)-z(top));
      ctx.strokeRect(x(left),z(top),x(right)-x(left),z(bottom)-z(top));
    }
    const canvasScale = (ux+uz)/2;
    ctx.strokeStyle="#c5ac7e";ctx.lineWidth=1.55;
    for (const [px,pz,r] of [[0,2.62,2.8],[0,-14.6,2.8],[-7.7,-6.1,1.6],[7.7,-6.1,1.6]]) {
      ctx.beginPath();ctx.ellipse(x(px),z(pz),r*ux,r*uz,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.fillStyle = flags.inkSeal && flags.ivorySeal ? "#87bbac" : "#d1847d";
    ctx.fillRect(x(-2.8),z(-8.15),canvasScale*5.6,3);
  }
  const route = field.id === "castle"
    ? [[0,14],[0,7],[0,1],[-7.7,-6.1],[0,1],[7.7,-6.1],[0,1],[0,-16]]
    : field.route ?? [[0,14],[0,7],[-1,2],[1,-4],[0,-10],[0,-18]];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if(outlookVisible(field,flags)){
    const {deck,rooms}=field.outlook;
    ctx.fillStyle="#738b927d";
    if(deck)ctx.fillRect(x(deck.x-deck.width*.5),z(deck.z-deck.depth*.5),deck.width*ux,deck.depth*uz);
    for(const [left,back,right,front] of rooms??[])ctx.fillRect(x(left),z(back),(right-left)*ux,(front-back)*uz);
    ctx.beginPath();
    field.outlook.path.forEach(([px,pz],i) => i ? ctx.lineTo(x(px),z(pz)) : ctx.moveTo(x(px),z(pz)));
    ctx.lineWidth=9;ctx.strokeStyle="#0e1826";ctx.stroke();
    ctx.lineWidth=3.4;ctx.strokeStyle=field.accent;ctx.stroke();
    const pool=field.outlook.pool;
    if(pool){
      ctx.fillStyle="#5d9eb5a0";ctx.beginPath();
      ctx.ellipse(x(pool.x),z(pool.z),pool.rx*ux,pool.rz*uz,0,0,Math.PI*2);ctx.fill();
    }
    const [px,pz]=field.outlook.site;
    ctx.fillStyle=flags["outlook:"+field.id]?"#84e2c3":field.accent;
    ctx.font="bold 14px sans-serif";
    ctx.fillText(flags["outlook:"+field.id]?"✓":"◆",x(px)-6,z(pz)+5);
  }
  ctx.beginPath();
  route.forEach(([px,pz],i) => i ? ctx.lineTo(x(px),z(pz)) : ctx.moveTo(x(px),z(pz)));
  ctx.strokeStyle = "#0e1826";ctx.lineWidth = 12;ctx.stroke();
  ctx.strokeStyle = field.accent+"85";ctx.lineWidth = 4;ctx.stroke();
  if (field.id === "ridge") {
    ctx.fillStyle = wind ? "#edaa7070" : "#b2e2c251";
    ctx.fillRect(x(-10.6),z(-1.57),21.2*ux,1.91*uz);
  }
  for (const [kind,px,pz,width,depth] of field.props) {
    if (kind === "pond") {
      ctx.fillStyle = "#56849b70";
      ctx.beginPath();
      ctx.ellipse(x(px),z(pz),width*ux*.5,depth*uz*.5,0,0,Math.PI*2);
      ctx.fill();
    } else if (["house","stall","keep","tower","wall","bastion","forge"].includes(kind)) {
      const size = kind === "keep" ? 27 : 12;
      ctx.fillStyle = "#bac2d16b";ctx.fillRect(x(px)-size/2,z(pz)-4,size,8);
    } else if (["grove","tree","blossom"].includes(kind)) {
      ctx.fillStyle = "#709a9170";ctx.fillRect(x(px)-3,z(pz)-3,6,6);
    }
  }
  for (const place of field.points) {
    if (place.seal && flags[place.seal+"Seal"]) continue;
    if (["chest","tideChest"].includes(place.kind) && (place.flag || flags[chestFlag(field,place)])) continue;
    if (place.kind === "routeMark") {
      const done = field.trail.sequence.indexOf(place.mark) < routeProgress(field,flags);
      ctx.fillStyle = done ? "#84e2c3" : field.accent;
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(done ? "✓" : "◆",x(place.x)-5,z(place.z)+5);
      continue;
    }
    ctx.fillStyle = field.accent;
    ctx.fillRect(x(place.x)-2,z(place.z)-2,5,5);
  }
}

function drawFieldMap(canvas, field, player, fauna, flags, wind) {
  const ctx=canvas.getContext("2d");
  const w=canvas.width,h=canvas.height;
  const {left=-20,right=20,front=15,back=-21}=field.bounds??{};
  const ux=w/(right-left+4),uz=h/(front-back+4);
  const x=value=>Math.round((value-left+2)*ux),z=value=>Math.round((value-back+2)*uz);
  let key=`${outlookVisible(field,flags)}:${Boolean(flags["outlook:"+field.id])}:${routeProgress(field,flags)}`;
  if(field.id==="ridge")key+=wind?":wind":":calm";
  if(field.id==="castle")key+=flags.inkSeal&&flags.ivorySeal?":open":":closed";
  for(const point of field.points){
    if(point.seal)key+=flags[point.seal+"Seal"]?"1":"0";
    else if(!point.flag&&(point.kind==="chest"||point.kind==="tideChest"))key+=flags[chestFlag(field,point)]?"1":"0";
  }
  let layer=fieldMapBackdrops.get(canvas);
  if(!layer){
    layer={canvas:document.createElement("canvas")};
    fieldMapBackdrops.set(canvas,layer);
  }
  const background=layer.canvas;
  if(layer.field!==field||layer.key!==key||background.width!==w||background.height!==h){
    if(background.width!==w)background.width=w;
    if(background.height!==h)background.height=h;
    paintFieldMapBase(background,field,flags,wind,x,z,ux,uz);
    layer.field=field;layer.key=key;
  }
  ctx.drawImage(background,0,0);
  for (const wild of fauna) {
    if (!wild.visible) continue;
    ctx.fillStyle = wild.guardian ? "#e9aa93" : "#b3ecaa";
    const size = wild.guardian ? 7 : 3;
    ctx.fillRect(x(wild.x)-size/2,z(wild.z)-size/2,size,size);
  }
  ctx.save();
  ctx.translate(x(player.x),z(player.z));
  ctx.rotate(-player.turn);
  ctx.fillStyle = "#fff1bf";ctx.strokeStyle="#142033";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);ctx.lineTo(0,3);ctx.lineTo(-6,6);ctx.closePath();
  ctx.stroke();ctx.fill();
  ctx.restore();
  ctx.fillStyle="#ece5cc";ctx.font="bold 17px monospace";ctx.fillText("N",w-22,22);
}

function portraitMarkup(key, level = 1) {
  if (typeof DUEL_PORTRAIT_ATLAS !== "undefined") {
    const {columns,rows,slots} = DUEL_PORTRAIT_ATLAS;
    const variant = level >= 6 ? key+"-6" : level >= 3 ? key+"-3" : key;
    const portrait = Object.hasOwn(slots,variant) ? variant : key;
    if (Object.hasOwn(slots,portrait)) {
      const tile = slots[portrait];
      const x = tile%columns/Math.max(1,columns-1)*100;
      const y = Math.floor(tile/columns)/Math.max(1,rows-1)*100;
      return `<span class="creature-portrait" data-portrait="${portrait}" aria-hidden="true"
        style="--portrait-grid:${columns*100}% ${rows*100}%;--portrait-tile:${x}% ${y}%;--portrait-ink:${SPECIES[key].detail}"></span>`;
    }
  }
  return spriteMarkup(key);
}

function spriteMarkup(key, className = "") {
  return `<span class="pixel-badge ${className}" style="--creature:${SPECIES[key].pale}">
    <canvas width="38" height="34" data-sprite="${key}" aria-hidden="true"></canvas></span>`;
}

function paintSprites(root) {
  for (const canvas of root.querySelectorAll("canvas[data-sprite]:not([data-painted])")) {
    const spec = SPECIES[canvas.dataset.sprite];
    if (!spec) continue;
    paintCreature(canvas,spec);
    canvas.dataset.painted = "";
  }
}

function paintCreature(canvas, spec) {
  const c = canvas.getContext("2d");
  const ink = "#212237";
  const primary = spec.color, pale = spec.pale, trim = spec.detail;
  function shape(color, vertices) {
    // Clip a pixel mask by testing cell centers, with crisp one-pixel corners.
    c.fillStyle=color;
    for (let y=0;y<34;y+=1) for (let x=0;x<38;x+=1) {
      let inside=false;
      for (let i=0,j=vertices.length-1;i<vertices.length;j=i++) {
        const [xi,yi]=vertices[i], [xj,yj]=vertices[j];
        if ((yi>y)!==(yj>y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside;
      }
      if (inside) c.fillRect(x,y,1,1);
    }
  }
  function block(color,x,y,w,h) { c.fillStyle=color;c.fillRect(x,y,w,h); }
  function eye(x,y) { block(ink,x,y,3,4);block("#ffeed4",x,y,1,1); }
  const model = spec.model;
  if (model === "crab" || model === "beetle") {
    shape(ink,[[5,21],[2,13],[5,7],[10,7],[14,12],[22,11],[26,7],[33,7],[36,13],[32,23],[30,28],[25,30],[11,30],[6,28]]);
    shape(primary,[[7,21],[5,14],[6,10],[10,10],[14,15],[25,15],[29,10],[32,10],[33,15],[30,23],[27,27],[12,28],[7,25]]);
    shape(pale,[[13,15],[17,12],[23,13],[27,17],[27,21],[14,20]]);
    block(trim,6,12,5,5);block(trim,28,12,5,5);eye(14,19);eye(23,19);
  } else if (model === "seed" || model === "mushroom") {
    const acute = model === "seed";
    shape(ink,acute ? [[20,2],[23,7],[29,11],[33,17],[30,22],[28,28],[22,31],[14,31],[8,27],[7,21],[5,17],[10,11],[16,6]]
      : [[10,6],[15,3],[24,3],[31,6],[36,14],[34,20],[27,20],[27,26],[22,31],[16,31],[10,27],[10,20],[4,20],[2,15]]);
    shape(primary,[[12,8],[19,acute?4:5],[25,8],[30,11],[33,16],[30,20],[8,20],[5,15]]);
    shape(pale,[[11,19],[27,18],[28,23],[24,28],[14,28],[10,25]]);
    block(trim,14,10,4,3);block(trim,24,12,4,3);eye(14,21);eye(22,21);
  } else if (["bird","fish","moth","snail"].includes(model)) {
    const wing = model === "bird" || model === "moth";
    shape(ink,wing ? [[2,10],[9,8],[14,13],[18,6],[24,5],[30,9],[33,14],[36,19],[30,22],[26,28],[19,31],[13,28],[5,24]]
      : [[2,14],[8,15],[12,10],[20,6],[28,8],[33,12],[36,19],[33,27],[28,30],[12,29],[7,25],[4,24]]);
    shape(primary,[[5,15],[12,16],[16,11],[22,8],[28,10],[33,15],[34,21],[29,26],[25,28],[12,27],[6,22]]);
    shape(pale,wing ? [[5,12],[9,11],[15,17],[15,24],[10,23],[6,19]] : [[19,18],[28,16],[33,19],[31,25],[23,27],[16,25]]);
    block(trim,32,18,4,3);eye(24,14);
  } else {
    const rabbit = model === "rabbit" || model === "goat";
    shape(ink,[[8,13],[6,8],[7,rabbit?2:5],[13,rabbit?1:4],[17,10],[22,10],[25,rabbit?2:4],[31,rabbit?1:5],[32,10],[30,15],[32,24],[28,30],[23,32],[14,32],[9,29],[6,23]]);
    shape(primary,[[9,13],[8,7],[12,5],[15,13],[23,13],[27,5],[30,6],[29,13],[29,24],[26,28],[16,31],[10,27],[8,23]]);
    shape(pale,[[12,17],[16,14],[24,15],[28,20],[26,26],[22,29],[14,27],[10,23]]);
    block(trim,9,25,5,3);block(trim,25,25,5,3);eye(13,17);eye(22,17);
    block(ink,17,22,4,2);
  }
  block("#dfbbac",18,24,2,1);
}
