"use strict";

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

function createBattle(state, io) {
  const fight = () => state.battle;

  function start(enemy, field, x, z) {
    if (fight() || !state.active) return;
    state.encounters += 1;
    const garden = enemy.guardian && field.id === "garden";
    const castle = enemy.guardian && field.id === "castle";
    const due = !enemy.guardian
      ? reviewQueue(state).filter(q => state.history[q.id].due <= state.encounters)
        .sort((a,b) => state.history[a.id].due - state.history[b.id].due)[0]
      : null;
    const max = SPECIES[enemy.key].hp;
    state.battle = {
      enemy: enemy.key, guardian: Boolean(enemy.guardian), garden, castle, spawn: enemy.id,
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
    if (b.guard || b.garden || b.castle) return companionLevel(state.crew[state.active].xp) >= 2 ? ["shield","heal"] : ["shield"];
    const choices = ["local", "water", "leaf"];
    if (companionLevel(state.crew[state.active].xp) >= 2) choices.push("ember", "heal");
    if (!b.guardian && !state.crew[b.enemy] && b.enemyHp <= Math.ceil(b.max * .51)) choices.push("recruit");
    return choices;
  }

  function choose(moveId) {
    const b = fight();
    if (!b || b.phase !== "choose" || !offered(b).includes(moveId)) return;
    let question;
    if (moveId === "review") {
      question = QUESTION_BY_ID.get(b.reviewId);
      b.reviewId = null;
    } else if (moveId === "shield" && b.garden) {
      question = nextQuestion(state, "menu", b.used, MENU_SEALS[b.seal][1]);
    } else if (moveId === "shield" && b.castle) {
      question = nextQuestion(state, CASTLE_TRIALS[b.seal], b.used);
    } else {
      const area = moveId === "shield" ? b.guardArea : MOVES[moveId].area ?? b.area;
      question = nextQuestion(state, area, b.used);
    }
    b.move = moveId;
    b.question = question.id;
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
    const player = state.crew[state.active];

    if (!correct) {
      b.log = b.move === "recruit" ? "영입에 실패했어요. 야생 생물이 버티고 있어요." : "기술이 나가지 않았어요. 해설을 읽고 다시 도전해요.";
      io.effect("friend", "miss", "#b6a69b");
      io.sound("miss");
    } else {
      b.log = `${move.name}!`;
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
        const damage = b.garden ? b.enemyHp - Math.ceil(b.max*(MENU_SEALS.length-b.seal-1)/MENU_SEALS.length)
          : b.castle ? 20 : move.power + bonus + streakBonus + Math.min(10, companionLevel(player.xp) - 1) * 2;
        b.enemyHp = Math.max(0, b.enemyHp - damage);
        if (b.garden || b.castle) {
          b.seal += 1;
          b.log = `봉인 ${b.seal} / ${b.castle ? CASTLE_TRIALS.length : MENU_SEALS.length} 해제!`;
        } else if (b.move === "shield") {
          b.guard = false;
          b.log = `방어가 깨졌어요! ${damage} 피해`;
        } else {
          b.log = `${move.name}! ${b.move === "leaf" ? "두 번 연속으로 " : ""}${damage} 피해${streakBonus ? " · 연속 정답 보너스" : ""}`;
        }
        if (b.enemyHp <= 0) b.outcome = "won";
      }
      if (giveExperience(state, 12)) b.log += " 동료 레벨이 올랐어요!";
      if (b.castle && b.move === "shield") {
        const stance = castleStance(b.seal - 1);
        io.effect("friend", "sealPulse", stance.ink, 20);
        io.sound(b.seal === CASTLE_TRIALS.length ? "sealFinal" : "sealPulse");
      } else {
        io.effect("friend", move.effect, move.color);
        io.sound(move.effect);
      }
    }
    io.save();
    io.refresh();
  }

  function enemyTurn() {
    const b = fight();
    const player = state.crew[state.active];
    b.turns += 1;
    if (b.castle) {
      const stance = castleStance(b.seal);
      const missed = b.choice !== QUESTION_BY_ID.get(b.question).answer;
      const changesStance = (b.seal === 2 || b.seal === 4) && b.move === "shield" && !missed;
      const damage = changesStance ? 0 : stance.power + (missed ? 4 : 0);
      player.hp = Math.max(0, player.hp - damage);
      b.phase = player.hp > 0 ? "choose" : "lost";
      b.log = changesStance ? `성주가 ${stance.name} 자세를 취해요. 다음 시련에 대비하세요.`
        : `성주의 ${stance.counter}! 동료가 ${damage} 피해를 받았어요.`;
      io.effect("enemy", changesStance ? "stanceShift" : stance.attack, stance.ink, damage);
      io.sound(changesStance ? "stanceShift" : stance.chime);
    } else if (b.guardian && !b.garden && !b.guardUsed && b.enemyHp <= b.max * .69) {
      b.guard = true;
      b.guardUsed = true;
      b.log = `${SPECIES[b.enemy].name}가 방어 자세를 취했어요. ${AREA_LABELS[b.guardArea]} 문제로 풀 수 있어요.`;
      b.phase = "choose";
      io.sound("shield");
    } else {
      const damage = b.garden ? 6 + (b.seal % 3) : b.guardian ? (b.turns % 3 ? 12 : 18) : (b.turns % 3 ? 8 : 13);
      player.hp = Math.max(0, player.hp - damage);
      b.log = `${SPECIES[b.enemy].name}의 반격! 내 동료가 ${damage} 피해를 받았어요.`;
      b.phase = player.hp > 0 ? "choose" : "lost";
      io.effect("enemy", "hit", b.garden ? "#f2bbce" : "#ffc092");
      io.sound("hit");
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
      const reward = b.guardian && !state.cleared.includes(state.field) ? 17 : 5;
      if (b.guardian && !state.cleared.includes(state.field)) state.cleared.push(state.field);
      const grown = giveExperience(state, b.guardian ? 58 : 32);
      state.coins += reward;
      b.phase = b.outcome;
      b.log = `${reward} 잎코인과 ${b.guardian ? 58 : 32} 경험치를 얻었어요.${grown ? " 동료가 한 단계 성장했어요!" : ""}`;
      if (b.castle) b.log += " 월영성의 여섯 시련을 모두 통과했어요!";
      else if (b.guardian && state.cleared.length === REGIONS.length) b.log += " 모든 지역의 우두머리를 이겼어요!";
      io.save();
      io.sound("win");
      io.refresh();
      return;
    }
    enemyTurn();
  }

  function potion() {
    const b = fight();
    const player = state.crew[state.active];
    if (!b || b.phase !== "choose" || !state.items.potion || player.hp >= companionMax(state.active, player.xp)) return;
    state.items.potion -= 1;
    player.hp = Math.min(companionMax(state.active, player.xp), player.hp + 42);
    b.log = "회복차로 체력을 채웠어요.";
    io.effect("friend", "heal", "#f8bbd6");
    io.sound("heal");
    io.save();
    io.refresh();
  }

  function end(retreat = false) {
    const b = fight();
    if (!b || (retreat ? b.phase !== "choose" : !["won","joined","lost"].includes(b.phase))) return;
    const lost = b.phase === "lost";
    if (!lost) io.cooldown(b.spawn, retreat ? 6 : 36);
    state.battle = null;
    if (lost) {
      io.recover();
      io.travel("village");
      io.toast("마을에서 회복했어요. 경험치와 학습 기록은 이어집니다.");
    } else {
      io.save();
      if (b.castle && b.phase === "won" && !state.flags.castleCurtain) io.finale();
      else io.refresh();
    }
  }

  function meter(key, level, health, max, kind) {
    const name = SPECIES[key].name;
    const portrait = key === "gCastle" ? `<img src="assets/castle-regent.png" alt="" class="regent-icon">` : spriteMarkup(key);
    return `<div class="battler ${kind}">${portrait}<div class="battler-body">
      <div class="battler-top"><strong>${html(name)}</strong><span class="level">${html(level)}</span></div>
      <div class="meter-line"><span>HP</span><div class="meter" role="progressbar" aria-label="${html(name)} 체력" aria-valuenow="${health}" aria-valuemax="${max}"><i style="width:${health/max*100}%"></i></div></div>
      <small>${health} / ${max}</small></div></div>`;
  }

  function deck() {
    const b = fight();
    if (!b) return "";
    const unit = state.crew[state.active];
    const question = QUESTION_BY_ID.get(b.question);
    const enemy = SPECIES[b.enemy];
    const nextSeal = b.castle ? AREA_LABELS[CASTLE_TRIALS[b.seal]] : b.garden ? MENU_SEALS[b.seal]?.[0] : "";
    const stance = b.castle ? castleStance(b.seal) : null;
    const lights = stance ? `<div class="trials" style="--stance:${stance.ink}">
      <span class="trial-stance">${stance.name}</span><span class="trial-lights" aria-label="시련 ${b.seal}개 완료">${CASTLE_TRIALS.map((area,i) => `<i class="${i < b.seal ? "lit" : i === b.seal ? "current" : ""}" style="--jewel:${CASTLE_LAMPS[i]}" title="${AREA_LABELS[area]}"></i>`).join("")}</span></div>` : "";
    const bar = `<div class="battle-bar"><span class="badge">${b.castle ? "월영성 결전" : b.guardian ? "지역 우두머리" : "야생 조우"}</span>
      ${nextSeal ? `<span class="badge">시련 ${b.seal+1}/${b.castle ? CASTLE_TRIALS.length : MENU_SEALS.length} · ${nextSeal}</span>` : b.guard ? `<span class="badge warn">${AREA_LABELS[b.guardArea]} 방어</span>` :
      b.streak >= 2 ? `<span class="badge streak">${b.streak} 연속 정답</span>` : ""}</div>`;
    const moveButtons = () => offered(b).map(id => {
      const move = MOVES[id];
      const castleStrike = stance && id === "shield";
      const name = castleStrike ? "빛 가르기" : move.name;
      const detail = castleStrike ? `${nextSeal} 문제 · 정답이면 봉인 해제` : move.description;
      return `<button type="button" class="move ${id}" data-act="move" data-value="${id}" style="--move:${move.color}">
        <span class="move-icon" aria-hidden="true">${move.mark}</span><span><strong>${name}</strong><small>${detail}</small></span></button>`;
    }).join("");

    let content;
    if (b.phase === "choose") {
      content = `${bar}<h2 tabindex="-1" data-battle-focus>${b.reviewId ? "복습할 문제가 돌아왔어요" : "기술을 골라요"}</h2>
        <p>${html(b.log)}</p><div class="move-grid" style="margin-top:8px">${moveButtons()}</div>
        <div class="battle-actions">${state.items.potion && unit.hp < companionMax(state.active,unit.xp) ? control(`회복차 사용 · ${state.items.potion}개`, "potion", "", "small") : ""}
        ${control("물러나기", "retreat", "", "small ghost")}</div>`;
    } else if (b.phase === "question" || b.phase === "feedback") {
      content = `<div class="battle-bar"><span class="badge">연습문제 · ${AREA_LABELS[question.stage]}</span><span class="badge">${stance && b.move === "shield" ? "빛 가르기" : MOVES[b.move].name}</span></div>
        <h2 tabindex="-1" data-battle-focus>${html(question.prompt)}</h2>${optionsFor(question,"answer",b.choice)}
        ${b.phase === "feedback" ? `${explainQuestion(question,b.choice)}<p>${html(b.log)}</p>
        <div class="battle-actions">${control(b.outcome ? "결과 확인" : "확인 · 다음 턴", "advance", "", "gold")}</div>` : ""}`;
    } else {
      const title = b.phase === "won" ? "전투에서 이겼어요!" : b.phase === "joined" ? `${enemy.name}가 동료가 됐어요` : "동료가 지쳤어요";
      content = `${bar}<h2 tabindex="-1" data-battle-focus>${title}</h2><p>${html(b.log)}</p>
        <div class="actions">${control(b.phase === "lost" ? "마을에서 회복" : "탐험 계속하기", "battle-end", "", "gold")}</div>`;
    }
    return `${meter(state.active, `Lv. ${companionLevel(unit.xp)}`, unit.hp, companionMax(state.active,unit.xp),"friend")}
      ${meter(b.enemy,stance?.name ?? (b.guardian ? "수호 생물" : "야생 생물"),b.enemyHp,b.max,"enemy")}
      <div class="battle-dock${stance ? " castle-duel" : ""}"${stance ? ` style="--stance:${stance.ink}"` : ""}><div class="battle-deck">${lights}${content}</div></div>`;
  }

  return { start, choose, answer, advance, potion, end, deck };
}
