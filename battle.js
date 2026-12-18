"use strict";

const GUARDIAN_COUNTERS = {
  gForest: { effect: "sporeGust", title: "포자 돌개", windup: "우산장로가 갓 아래에서 포자를 모아요!", color: "#dfd393" },
  gForge: { effect: "forgeSlam", title: "모루 내려치기", windup: "황동 등껍질이 집게를 들어 올려요!" },
  gPier: { effect: "tideSweep", title: "너울 밀어치기", windup: "깊은물 집게가 두 집게 사이로 물을 끌어모아요!", color: "#98e8ef" },
  gMarket: { effect: "lanternGust", title: "달빛 날갯짓", windup: "달등불 큰나방이 날개를 치켜들고 빛을 모아요!", color: "#ffce97" },
  gValley: { effect: "springStep", title: "샘물 내딛기", windup: "옹달샘 뿔사슴이 앞발을 들어 반격을 준비해요!", color: "#a5e8df" },
  gGarden: { effect: "petalGale", title: "꽃바람 돌개", windup: "꽃갓 왕관새가 꼬리깃을 펼쳐 꽃잎을 모아요!", color: "#efb1c6" }
};

const GUARDIAN_FINISHERS = {
  gForest:"천 개의 포자 우산",
  gForge:"용광로 낙인",
  gPier:"쌍너울의 포옹",
  gMarket:"달등의 행렬",
  gValley:"일곱 샘의 기둥",
  gGarden:"꽃비의 나선",
  gCastle:"쌍월 개벽",
  gRidge:"고개를 가르는 바람",
  gJangyard:"달옹기 파편진",
  gObservatory:"별자리 낙화"
};

const GUARDIAN_PHASE_TWO = {
  gForest:{color:"#dba9ec",finisher:["균사 폭풍","sporeGust",8,true],moves:[["뿌리 교차치기","double",3],["갓 밑의 매복","sporeGust",2]]},
  gForge:{color:"#ffc06e",finisher:["연쇄 모루 폭쇄","forgeSlam",9,true],moves:[["화구 돌진","ember",5],["집게의 잔타","double",3],["달군 망치","forgeSlam",4]]},
  gPier:{color:"#85e9ef",finisher:["해일의 감옥","tideSweep",7,true],moves:[["엇갈린 집게","double",4],["역류 밀치기","hit",5]]},
  gMarket:{color:"#ffb58c",finisher:["낙등 회랑","lanternGust",7,true],moves:[["뒷날개 교란","double",3],["등불 급강하","ember",4],["그림자 흩날리기","inkWave",3]]},
  gValley:{color:"#a9eecc",finisher:["물기둥의 연쇄","springStep",8,true],moves:[["벼랑 박차기","hit",5],["물안개 쌍걸음","double",4]]},
  gGarden:{color:"#f7aecb",finisher:["꽃갓 대폭풍","petalGale",8,true],moves:[["겹꽃잎 사선","double",4],["씨앗 소용돌이","lanternGust",2]]},
  gCastle:{color:"#d5b9ff",finisher:["흑백월 합일","glassFall",9,true],moves:[["흑광 쌍참","double",5],["성주의 반월","ivoryArc",4],["달유리 낙진","inkWave",3]]},
  gRidge:{color:"#ffe19a",finisher:["태풍의 눈","inkWave",9,true],moves:[["바람 뿔 돌진","ember",5],["고갯마루 쌍풍","double",4]]},
  gJangyard:{color:"#f1b58d",finisher:["달옹기 붕괴","ivoryArc",8,true],moves:[["옹기 쌍파문","double",4],["발효열 진동","forgeSlam",4],["깨진 항아리 밀치기","hit",5]]},
  gObservatory:{color:"#b6deff",finisher:["혜성 십자낙하","glassFall",10,true],moves:[["별무리 교차","double",5],["수평선 파문","inkWave",4],["새벽 혜성 돌진","ember",5]]}
};

function guardianPhase(b,pending=0) {
  return b?.guardian ? (b.enemyHp+pending)*2<=b.max?2:1 : 0;
}

function nextGuardianAttack(b) {
  const pattern=GUARDIAN_PHASE_TWO[b.enemy];
  if(!pattern||guardianPhase(b)!==2)return null;
  const index=(b.phaseAttacks??0)%(1+pattern.moves.length);
  return index===0?pattern.finisher:pattern.moves[index-1];
}

function shownCastleSeals(b) {
  if (!b?.castle) return 0;
  const pending = b.phase === "feedback" && (b.seal === 2 || b.seal === 4)
    && b.move === "shield" && QUESTION_BY_ID.get(b.question)?.answer === b.choice;
  return b.seal - Number(pending);
}

function attackFlightText(effect,partner,pending) {
  if (effect.effect === "double") {
    if (effect.follow && pending < effect.amount) return "첫 타격 성공! 두 번째 잎날이 날아가요.";
    if (partner === "pebble") return "자갈집게가 첫 잎날을 펼쳐요.";
  }
  if (effect.effect === "water" && partner === "current") return effect.inFlight?"물결이 상대를 향해 날아가요.":"물결해달이 앞발로 물을 모아요.";
  if (effect.effect === "ember" && partner === "acorn") return "불씨도토리가 불씨를 모아 뛰어들어요.";
  return "공격이 날아가고 있어요.";
}

function shownGardenSeals(battle,opening) {
  return battle?.garden ? Math.max(0,battle.seal-Number(Boolean(opening))) : 0;
}

function companionLevel(xp) {
  return 1 + Math.floor(xp / 58);
}

function companionMax(key, xp) {
  return SPECIES[key].hp + Math.min(12, companionLevel(xp) - 1) * 5;
}

function giveExperience(state, amount) {
  const unit = state.crew[state.active];
  const previous = companionMax(state.active, unit.xp);
  unit.xp += amount;
  const current = companionMax(state.active, unit.xp);
  if (unit.hp > 0) unit.hp = Math.min(current, unit.hp + current - previous);
  return current > previous;
}

const CHALLENGE_WARDS = [.72, .36];

function challengeWardHealth(b) {
  if (!b.challenge || !b.guardian || b.garden || b.castle || b.expedition) return 0;
  const step = CHALLENGE_WARDS[b.wards ?? 0];
  return step ? Math.ceil(b.max * step) : 0;
}

function counterDamage(b, base, missed) {
  if (!b.challenge || base === 0) return base;
  return base + (b.guardian ? 3 : 2) + (missed ? 3 : 0);
}

function createBattle(state, io) {
  const fight = () => state.battle;

  function start(enemy, field, x, z) {
    if (fight() || !state.active) return;
    state.encounters += 1;
    const garden = enemy.guardian && field.id === "garden";
    const castle = enemy.guardian && field.id === "castle";
    const expedition = enemy.guardian && field.tier ? field.id : null;
    const due = !enemy.guardian
      ? reviewQueue(state).filter(q => state.history[q.id].due <= state.encounters)
        .sort((a,b) => state.history[a.id].due - state.history[b.id].due)[0]
      : null;
    const challenge = state.difficulty === "challenge";
    const baseHealth = SPECIES[enemy.key].hp;
    const max = challenge && !(garden || castle || expedition)
      ? Math.ceil(baseHealth * (enemy.guardian ? 1.20 : 1.08))
      : baseHealth;
    state.battle = {
      enemy: enemy.key, guardian: Boolean(enemy.guardian), garden, castle, expedition, challenge,
      advanced: challenge || Boolean(field.tier), spawn: enemy.id,
      area: field.area, guardArea: enemy.guardian ? field.boss.area : null,
      origin: { x: x * .6 + enemy.x * .4, z: z * .6 + enemy.z * .4 },
      enemyHp: max, max, turns: 0, seal: 0, streak: 0, guard: false, guardUsed: false,
      reviewId: due?.id ?? null, used: [], phase: "choose", log: `${SPECIES[enemy.key].name}가 나타났어요!`
    };
    io.save();
    io.sound("encounter");
    io.refresh();
  }

  function offered(b) {
    if (b.reviewId) return ["review"];
    if (b.expedition) return ["water","leaf","ember","heal"];
    if (b.guard || b.garden || b.castle) return companionLevel(state.crew[state.active].xp) >= 2 ? ["shield","heal"] : ["shield"];
    const choices = ["local", "water", "leaf"];
    if (companionLevel(state.crew[state.active].xp) >= 2) choices.push("ember", "heal");
    if (!b.guardian && !state.crew[b.enemy] && b.enemyHp <= Math.ceil(b.max * .51)) choices.push("recruit");
    return choices;
  }

  function choose(moveId) {
    const b = fight();
    if (!b || b.phase !== "choose" || io.counterPending?.() || !offered(b).includes(moveId)) return;
    const advanced=b.advanced||guardianPhase(b)===2;
    let question;
    if (moveId === "review") {
      question = QUESTION_BY_ID.get(b.reviewId);
      b.reviewId = null;
    } else if (moveId === "shield" && b.garden) {
      const menu = MENU_SEALS[b.seal][1];
      const topic = QUESTION_BY_ID.get(menu[0]).topic;
      const harder = advanced ? ADVANCED_BY_AREA.menu.filter(id => QUESTION_BY_ID.get(id).topic === topic) : [];
      question = nextQuestion(state, "menu", b.used, harder.length ? harder : menu);
    } else if (moveId === "shield" && b.castle) {
      const area = CASTLE_TRIALS[b.seal];
      question = nextQuestion(state, area, b.used, advanced ? ADVANCED_BY_AREA[area] : null);
    } else {
      const trial = b.expedition ? expeditionStance(b.expedition,b.seal) : null;
      const area = trial?.area ?? (moveId === "shield" ? b.guardArea : MOVES[moveId].area ?? b.area);
      question = nextQuestion(state, area, b.used, advanced ? ADVANCED_BY_AREA[area] : null);
    }
    b.move = moveId;
    b.question = question.id;
    b.questionAdvanced=advanced||Boolean(question.advanced);
    b.choice = null;
    b.used = [...b.used.slice(-5), question.id];
    b.phase = "question";
    io.save();
    io.refresh();
  }

  function answer(choice) {
    const b = fight();
    if (!b || b.phase !== "question" || !Number.isInteger(choice) || choice < 0 || choice > 3) return;
    const question = QUESTION_BY_ID.get(b.question);
    const correct = choice === question.answer;
    const move = MOVES[b.move];
    recordAnswer(state, question.id, correct);
    b.choice = choice;
    b.streak = correct ? (b.streak ?? 0) + 1 : 0;
    b.phase = "feedback";
    b.outcome = null;
    b.expeditionGuard = false;
    const player = state.crew[state.active];
    const trial = b.expedition ? expeditionStance(b.expedition,b.seal) : null;

    if (!correct) {
      const refused = b.move === "recruit";
      b.log = refused ? "야생 생물이 물러났어요. 해설을 읽고 다시 시도할 수 있어요." : "기술이 나가지 않았어요. 해설을 읽고 다시 도전해요.";
      io.effect("friend", refused ? "recruitRefused" : "miss", "#b6a69b");
      io.sound(refused ? "recruitRefused" : "miss");
    } else {
      b.log = `${move.name}!`;
      let dealt = 0;
      if (b.move === "recruit") {
        b.outcome = "joined";
        b.log = `${SPECIES[b.enemy].name}가 당신에게 다가왔어요!`;
      } else if (b.move === "heal") {
        const old = player.hp;
        player.hp = Math.min(companionMax(state.active, player.xp), player.hp + move.power);
        b.log = `동료의 체력이 ${player.hp - old}만큼 회복됐어요.`;
      } else {
        const bonus = SPECIES[state.active].move === b.move ? 5 : 0;
        const streakBonus = b.streak >= 3 ? 4 : 0;
        const expeditionMatch = trial && b.move === trial.move;
        let damage = move.power + bonus + streakBonus + Math.min(10, companionLevel(player.xp) - 1) * 2;
        if (trial) {
          const remainder = b.enemyHp - Math.ceil(b.max*(trial.total-b.seal-1)/trial.total);
          damage = expeditionMatch ? remainder : Math.max(0,Math.min(12,remainder-1));
        } else if (b.garden) {
          damage = b.enemyHp - Math.ceil(b.max*(MENU_SEALS.length-b.seal-1)/MENU_SEALS.length);
        } else if (b.castle) damage = 20;
        const nextWard = b.guard ? 0 : challengeWardHealth(b);
        dealt = Math.min(Math.max(0,b.enemyHp - nextWard), damage);
        if(guardianPhase(b)===1&&dealt>=b.enemyHp)dealt=b.enemyHp-Math.floor(b.max/2);
        b.enemyHp -= dealt;
        if (trial) {
          if (expeditionMatch) {
            b.seal += 1;
            b.expeditionGuard = true;
            b.log = `${trial.name} 돌파! 시련 ${b.seal}/${trial.total} · 다음 반격 피해 감소`;
          } else {
            b.log = `정답! ${damage ? damage+" 피해를 줬지만 " : ""}봉인을 깨려면 ${MOVES[trial.move].name}이 필요해요.`;
          }
        } else if (b.garden || b.castle) {
          b.seal += 1;
          b.log = `봉인 ${b.seal} / ${b.castle ? CASTLE_TRIALS.length : MENU_SEALS.length} 해제!`;
        } else if (b.move === "shield") {
          b.guard = false;
          b.log = `방어가 깨졌어요! ${dealt} 피해`;
        } else {
          b.log = `${move.name}! ${b.move === "leaf" ? "두 번 연속으로 " : ""}${dealt} 피해${streakBonus ? " · 연속 정답 보너스" : ""}`;
        }
        if (b.enemyHp <= 0) b.outcome = "won";
      }
      if (giveExperience(state, 12)) b.log += " 동료 레벨이 올랐어요!";
      if (b.castle && b.move === "shield") {
        const stance = castleStance(b.seal - 1);
        io.effect("friend", "sealPulse", stance.ink, dealt);
        io.sound(b.seal === CASTLE_TRIALS.length ? "sealFinal" : "sealPulse");
      } else if (b.garden && b.move === "shield") {
        io.effect("friend", "gardenBloom", "#ffd3a5", dealt);
        io.sound("gardenBloom");
      } else if (b.expeditionGuard) {
        io.effect("friend","sealPulse",trial.ink,dealt,move.effect);
        io.sound("sealPulse");
      } else {
        io.effect("friend", move.effect, move.color, dealt);
        io.sound(move.effect);
      }
    }
    io.save();
    io.refresh();
  }

  function counterFX(b,effect,color,damage,sound=effect) {
    let finisher;
    if(b.guardian&&damage>0){
      const attack=b.guardianAttacks??0;
      b.guardianAttacks=attack+1;
      if(attack%3===0&&GUARDIAN_FINISHERS[b.enemy]){
        finisher=b.enemy;
        b.log=`${GUARDIAN_FINISHERS[finisher]}! 내 동료가 ${damage} 피해를 받았어요.`;
      }
    }
    io.effect("enemy",effect,color,damage,undefined,finisher);
    io.sound(sound);
  }

  function phaseTwoCounter(b,player,missed,[name,effect,extra,finisher]) {
    const trial=b.expedition?expeditionStance(b.expedition,b.seal):null;
    const base=trial?.power??(b.castle?castleStance(b.seal).power:b.garden?8+b.seal%3:12);
    const raw=base+extra+(missed?4:0);
    const damage=counterDamage(b,b.expeditionGuard?Math.ceil(raw*.62):raw,missed);
    b.phaseAttacks=(b.phaseAttacks??0)+1;
    player.hp=Math.max(0,player.hp-damage);
    b.phase=player.hp>0?"choose":"lost";
    b.log=`${name}! 내 동료가 ${damage} 피해를 받았어요.${b.expeditionGuard?" (봉인 돌파로 감소)":""}`;
    io.effect("enemy",effect,GUARDIAN_PHASE_TWO[b.enemy].color,damage,undefined,finisher?b.enemy:undefined,2,name);
    io.sound(effect);
  }

  function enemyTurn() {
    const b = fight();
    const player = state.crew[state.active];
    const missed = b.choice !== QUESTION_BY_ID.get(b.question).answer;
    const wardHealth = b.challenge ? challengeWardHealth(b) : b.guardUsed ? 0 : b.max * .69;
    const raiseWard=b.guardian&&!b.garden&&!b.castle&&!b.expedition&&!b.guard&&wardHealth>0&&b.enemyHp<=wardHealth;
    const attack=nextGuardianAttack(b);
    b.turns += 1;
    if (attack&&!raiseWard) {
      phaseTwoCounter(b,player,missed,attack);
    } else if (b.expedition) {
      const trial = expeditionStance(b.expedition,b.seal);
      const damage = b.expeditionGuard ? Math.ceil(trial.power / 2) : counterDamage(b, trial.power + (missed ? 7 : 3), missed);
      player.hp = Math.max(0,player.hp-damage);
      b.phase = player.hp > 0 ? "choose" : "lost";
      b.log = `${trial.name} 반격 · ${damage} 피해${b.expeditionGuard ? " (봉인 돌파로 감소)" : ""}`;
      const fx = b.expedition === "ridge" ? "inkWave" : b.expedition === "jangyard" ? "ivoryArc" : "glassFall";
      counterFX(b,fx,trial.ink,damage);
    } else if (b.castle) {
      const stance = castleStance(b.seal);
      const changesStance = (b.seal === 2 || b.seal === 4) && b.move === "shield" && !missed;
      const damage = changesStance ? 0 : counterDamage(b, stance.power + (missed ? 4 : 0), missed);
      player.hp = Math.max(0, player.hp - damage);
      b.phase = player.hp > 0 ? "choose" : "lost";
      b.log = changesStance ? `성주가 ${stance.name} 자세를 취해요. 다음 시련에 대비하세요.`
        : `성주의 ${stance.counter}! 동료가 ${damage} 피해를 받았어요.`;
      counterFX(b,changesStance?"stanceShift":stance.attack,stance.ink,damage,changesStance?"stanceShift":stance.chime);
    } else if (raiseWard) {
      if (b.challenge && b.wards === 1) {
        const index = CASTLE_TRIALS.indexOf(b.guardArea);
        b.guardArea = CASTLE_TRIALS[(index + 2) % CASTLE_TRIALS.length];
      }
      b.guard = true;
      b.guardUsed = true;
      b.wards = (b.wards ?? 0) + 1;
      b.log = `${SPECIES[b.enemy].name}가 방어 자세를 취했어요. ${AREA_LABELS[b.guardArea]} 문제로 풀 수 있어요.`;
      b.phase = "choose";
      io.sound("shield");
    } else {
      const base = b.garden ? 6 + (b.seal % 3) : b.guardian ? (b.turns % 3 ? 12 : 18) : (b.turns % 3 ? 8 : 13);
      const damage = counterDamage(b, base, missed);
      const counter = GUARDIAN_COUNTERS[b.enemy];
      player.hp = Math.max(0, player.hp - damage);
      b.log = `${SPECIES[b.enemy].name}의 ${counter?.title ?? "반격"}! 내 동료가 ${damage} 피해를 받았어요.`;
      b.phase = player.hp > 0 ? "choose" : "lost";
      const effect = counter?.effect ?? "hit";
      counterFX(b,effect,counter?.color??(b.garden?"#f2bbce":"#ffc092"),damage);
    }
    io.save();
    io.refresh();
  }

  function advance() {
    const b = fight();
    if (!b || b.phase !== "feedback") return;
    if (b.outcome === "won" || b.outcome === "joined") {
      if (b.outcome === "joined") {
        state.crew[b.enemy] = { xp: 0, hp: companionMax(b.enemy, 0) };
      }
      const first = b.guardian && !state.cleared.includes(state.field);
      const reward = first ? (b.expedition ? 24 + FIELDS[state.field].tier*8 : 17) : 5;
      if (b.guardian && !state.cleared.includes(state.field)) state.cleared.push(state.field);
      const grown = giveExperience(state, b.guardian ? 58 : 32);
      state.coins += reward;
      b.phase = b.outcome;
      b.log = `${reward} 잎코인과 ${b.guardian ? 58 : 32} 경험치를 얻었어요.${grown ? " 동료가 한 단계 성장했어요!" : ""}`;
      if (b.castle) b.log += " 월영성의 여섯 시련을 모두 통과했어요!";
      else if (b.expedition === "observatory") b.log += " 별솥 전당의 여섯 시련을 모두 마쳤어요!";
      else if (b.expedition && state.cleared.includes("ridge") && state.cleared.includes("jangyard")) b.log += " 별솥 전당으로 가는 길이 열렸어요!";
      else if (b.guardian && state.cleared.length === REGIONS.length) b.log += " 모든 지역의 우두머리를 이겼어요!";
      io.save();
      io.sound(b.phase === "joined" ? "welcome" : "win");
      io.refresh();
      return;
    }
    enemyTurn();
  }

  function potion() {
    const b = fight();
    const player = state.crew[state.active];
    if (!b || b.phase !== "choose" || io.counterPending?.() || !state.items.potion || player.hp >= companionMax(state.active, player.xp)) return;
    state.items.potion -= 1;
    player.hp = Math.min(companionMax(state.active, player.xp), player.hp + 42);
    b.log = "회복차로 체력을 채웠어요.";
    io.effect("friend", "heal", "#f8bbd6");
    io.sound("heal");
    io.save();
    io.refresh();
  }

  function end(mode = "finish") {
    const b = fight();
    if (!b) return;
    const allowed = mode === "village" ? ["choose","question"] : mode === "retreat" ? ["choose"] : ["won","joined","lost"];
    if (!allowed.includes(b.phase)) return;
    const lost = b.phase === "lost";
    if (!lost) io.cooldown(b.spawn, mode === "finish" ? 36 : 6);
    state.battle = null;
    if (lost || mode === "village") {
      io.travel("village");
      if (lost) io.toast("마을에서 회복했어요. 경험치와 학습 기록은 이어집니다.");
    } else {
      io.save();
      if (b.castle && b.phase === "won" && !state.flags.castleCurtain) io.finale();
      else io.refresh();
    }
  }

  function meter(key, level, health, max, kind) {
    const name = SPECIES[key].name;
    const recent = io.impact();
    const hit = recent?.side === (kind === "friend" ? "enemy" : "friend");
    const waiting = hit && recent.pending > 0;
    const displayed = waiting ? Math.min(max,health+recent.pending) : health;
    const portrait = portraitMarkup(key, kind === "friend" ? companionLevel(state.crew[key].xp) : 1);
    return `<div class="battler ${kind}">${portrait}<div class="battler-body">
      <div class="battler-top"><strong>${html(name)}</strong><span class="level">${html(level)}</span></div>
      <div class="meter-line"><span>HP</span><div class="meter${displayed <= max * .25 ? " low" : ""}${kind==="enemy"&&fight()?.guardian?" guardian-meter":""}" role="progressbar"
        aria-label="${html(name)} 체력" aria-valuenow="${displayed}" aria-valuemin="0" aria-valuemax="${max}"
        style="--health:${displayed/max*100}%"><i></i></div></div>
      <small${waiting ? ` data-health-at-impact="${health}"` : ""}>${displayed} / ${max}</small></div></div>`;
  }

  function deck() {
    const b = fight();
    if (!b) return "";
    const unit = state.crew[state.active];
    const question = QUESTION_BY_ID.get(b.question);
    const enemy = SPECIES[b.enemy];
    const nextSeal = b.castle ? AREA_LABELS[CASTLE_TRIALS[b.seal]] : b.garden ? MENU_SEALS[b.seal]?.[0] : "";
    const stance = b.castle ? castleStance(shownCastleSeals(b)) : null;
    const trial = b.expedition ? expeditionStance(b.expedition,b.seal) : null;
    const impact = io.impact();
    const phase=guardianPhase(b,impact?.side==="friend"?impact.pending:0);
    const counterPending=Boolean(io.counterPending?.());
    const opening = b.garden && impact?.effect === "gardenBloom" && impact.pending > 0;
    const casting = !opening && impact?.side === "friend" && impact.pending > 0;
    const gardenSeals = shownGardenSeals(b,opening);
    const lights = stance ? `<div class="trials" style="--stance:${stance.ink}">
      <span class="trial-stance">${stance.name}</span><span class="trial-lights" aria-label="시련 ${b.seal}개 완료">${CASTLE_TRIALS.map((area,i) => `<i class="${i < b.seal ? "lit" : i === b.seal ? "current" : ""}" style="--jewel:${CASTLE_LAMPS[i]}" title="${AREA_LABELS[area]}"></i>`).join("")}</span></div>` : "";
    const battleLabel = trial ? "등불 원정 결전" : b.castle ? "월영성 결전" : b.guardian ? "지역 우두머리" : "야생 조우";
    const bloomProgress = b.garden ? `<div class="garden-progress" data-garden-progress role="progressbar" aria-label="꽃봉인 해제" aria-valuemin="0" aria-valuemax="${MENU_SEALS.length}" aria-valuenow="${gardenSeals}">
      <span data-garden-count aria-hidden="true">${gardenSeals} / ${MENU_SEALS.length}</span>
      <span class="garden-buds" aria-hidden="true">${MENU_SEALS.map(([label],i)=>`<i class="${i<gardenSeals?"lit":""}" title="${html(label)}"></i>`).join("")}</span></div>` : "";
    const difficulty = b.challenge ? '<span class="badge warn">도전 난이도</span>' : "";
    const bar = `<div class="battle-bar"><span class="badge">${battleLabel}</span>
      ${difficulty}
      ${trial ? `<span class="badge">${Math.min(b.seal+1,trial.total)}/${trial.total} · ${AREA_LABELS[trial.area]}</span>` : ""}
      ${nextSeal ? `<span class="badge">${b.garden ? html(nextSeal) : `시련 ${b.seal+1}/${CASTLE_TRIALS.length} · ${nextSeal}`}</span>` : b.guard ? `<span class="badge warn">${AREA_LABELS[b.guardArea]} 방어</span>` :
      b.streak >= 2 ? `<span class="badge streak">${b.streak} 연속 정답</span>` : ""}</div>`;
    const moveButtons = () => offered(b).map(id => {
      const move = MOVES[id];
      const castleStrike = stance && id === "shield";
      const gardenStrike = b.garden && id === "shield";
      const name = castleStrike ? "빛 가르기" : gardenStrike ? "꽃봉인 풀기" : move.name;
      const effective = trial && id === trial.move;
      const detail = effective ? "약점 기술 · 봉인 돌파" : trial && id !== "heal" ? "정답이면 견제 피해" : castleStrike || gardenStrike ? `${nextSeal} 문제 · 정답이면 봉인 해제` : move.description;
      return `<button type="button" class="move ${id}${effective ? " effective" : ""}" data-act="move" data-value="${id}"${counterPending?' disabled data-guardian-lock':""} style="--move:${move.color}">
        <span class="move-icon" aria-hidden="true">${move.mark}</span><span><strong>${name}</strong><small>${detail}</small></span></button>`;
    }).join("");

    let content;
    if (b.phase === "choose") {
      const guardianCounter = GUARDIAN_COUNTERS[b.enemy];
      const finisher=impact?.pending>0&&impact.finisher&&(impact.guardianPhase===2?GUARDIAN_PHASE_TWO[b.enemy]?.finisher[0]:GUARDIAN_FINISHERS[impact.finisher]);
      const incoming=counterPending&&impact?.attackName;
      const windingUp=Boolean(finisher||incoming||(guardianCounter&&impact?.effect===guardianCounter.effect&&impact.pending>0));
      const plan=phase===2?nextGuardianAttack(b):null;
      content = `${bar}<h2 tabindex="-1" data-battle-focus>${b.reviewId ? "복습할 문제가 돌아왔어요" : trial?.name ?? "기술을 골라요"}</h2>
        ${trial ? `<p class="weakness-tip">${trial.tip}</p>` : ""}
        <p${windingUp?' class="counter-windup" data-counter-windup aria-live="polite"':""}>${finisher?`전용 필살기 · ${html(finisher)}`:incoming?`공격 준비 · ${html(incoming)}`:windingUp?guardianCounter.windup:html(b.log)}</p>
        ${plan?`<p class="guardian-plan">다음 반격 <strong>${html(plan[0])}</strong></p>`:""}
        <div class="move-grid" style="margin-top:8px">${moveButtons()}</div>
        <div class="battle-actions">${state.items.potion && unit.hp < companionMax(state.active,unit.xp) ? `<button type="button" class="btn small" data-act="potion"${counterPending?' disabled data-guardian-lock':""}>회복차 사용 · ${state.items.potion}개</button>` : ""}
        ${control("물러나기", "retreat", "", "small ghost")}</div>`;
    } else if (b.phase === "question" || b.phase === "feedback") {
      const move = MOVES[b.move];
      const name = stance && b.move === "shield" ? "빛 가르기" : b.garden && b.move === "shield" ? "꽃봉인 풀기" : move.name;
      const recruit = b.move === "recruit";
      const result = b.outcome === "joined" ? "정답! 야생 생물이 다가와요" :
        b.choice === question.answer ? "정답! 기술이 나갔어요" : recruit ? "오답 · 생물이 물러났어요" : "오답 · 해설을 확인해요";
      const heading = `<div class="battle-bar"><span class="duel-tech" style="--move:${move.color}">
        <span aria-hidden="true">${move.mark}</span>${name} · ${(b.questionAdvanced??(b.advanced||question.advanced))?"심화 연습문제":"연습문제"}</span>
        <span class="badge">${AREA_LABELS[question.stage]}</span>${questionTypeBadge(question)}${difficulty}</div>`;
      const context = questionContext(question);
      const attackLog = opening ? "봉인에 빛이 다가가요." :
        casting ? attackFlightText(impact,state.active,impact.pending) : html(b.log);
      content = b.phase === "question"
        ? `${heading}<h2 tabindex="-1" data-battle-focus>${html(question.prompt)}</h2>
          <div class="duel-question">${context}${optionsFor(question,"answer")}</div>`
        : `${heading}<h2 tabindex="-1" data-battle-focus>${result}</h2>
          ${explainQuestion(question,b.choice)}<p class="battle-log"${opening ? ' data-garden-result aria-live="polite"' : casting ? ' data-attack-result aria-live="polite"' : ""}>${attackLog}</p>
          <div class="duel-feedback-controls">
            <div class="battle-actions">${control(b.outcome === "joined" ? "동료로 맞이하기" : b.outcome ? "결과 확인" : "확인 · 다음 턴", "advance", "", "gold")}</div>
            <details class="review-answers"><summary>문제와 보기 다시 보기</summary><p>${html(question.prompt)}</p>
            ${context}${optionsFor(question,"",b.choice)}</details>
          </div>`;
    } else {
      const title = b.phase === "won" ? "전투에서 이겼어요!" : b.phase === "joined" ? `${enemy.name}가 동료가 됐어요` : "동료가 지쳤어요";
      content = `${bar}<h2 tabindex="-1" data-battle-focus>${title}</h2><p>${html(b.log)}</p>
        <div class="actions">${control(b.phase === "lost" ? "마을에서 회복" : "탐험 계속하기", "battle-end", "", "gold")}</div>`;
    }
    const stage = html(FIELDS[state.field].name);
    const retreatHome = ["choose", "question"].includes(b.phase)
      ? `<button type="button" class="duel-home" data-act="retreat-home" title="전투에서 물러나 마을에서 모든 동료를 회복해요">마을 회복</button>` : "";
    const material = b.phase === "question" && question.context;
    const surface = `<section class="fieldbook" aria-label="전투 수첩">
      <div class="battle-deck">${lights}${bloomProgress}${content}</div>
      <div class="fieldbook-binding" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="fieldbook-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div></section>`;
    const newCompanion = b.phase === "joined" ? state.crew[b.enemy] : null;
    const enemyLevel = newCompanion ? "새 동료" : trial?.name ?? stance?.name ?? (b.guardian ? "수호 생물" : "야생 생물");
    return `<div class="duel-stage">
      <div class="duel-location"><span aria-hidden="true">✦</span><strong>${stage}</strong>${phase?`<span class="guardian-phase" data-guardian-phase="${phase}" role="status">${phase}페이즈</span>`:""}</div>
      <div class="duel-tools">${retreatHome}<button type="button" class="duel-sound" data-act="sound" aria-label="전투 소리" aria-pressed="${state.sound}">${state.sound ? "소리 켜짐" : "소리 꺼짐"}</button></div>
      ${meter(state.active, `Lv. ${companionLevel(unit.xp)}`, unit.hp, companionMax(state.active,unit.xp),"friend")}
      ${meter(b.enemy,enemyLevel,newCompanion?.hp ?? b.enemyHp,newCompanion ? companionMax(b.enemy,newCompanion.xp) : b.max,"enemy")}
      </div>
      <div class="battle-dock${stance || trial ? " castle-duel" : ""}" data-phase="${b.phase}"
        ${material ? "data-material" : ""}${stance || trial ? ` style="--stance:${(trial ?? stance).ink}"` : ""}>${surface}</div>`;
  }

  return { start, choose, answer, advance, potion, end, deck };
}
