"use strict";

const PRACTICE_QUESTIONS = [...STUDY_QUESTIONS, ...ADVANCED_QUESTIONS, ...VARIETY_QUESTIONS];
const QUESTION_BY_ID = new Map(PRACTICE_QUESTIONS.map(question => [question.id, question]));
const QUESTIONS_BY_AREA = Object.fromEntries(Object.keys(AREA_LABELS).map(area => [
  area, [...STUDY_QUESTIONS, ...VARIETY_QUESTIONS].filter(question => question.stage === area)
]));
const ADVANCED_BY_AREA = Object.fromEntries(Object.keys(AREA_LABELS).map(area => [
  area, [...ADVANCED_QUESTIONS, ...VARIETY_QUESTIONS].filter(question => question.stage === area).map(question => question.id)
]));
const PRACTICE_BY_TYPE = Object.fromEntries(Object.keys(PRACTICE_TYPES).map(type=>[
  type, VARIETY_QUESTIONS.filter(question=>question.type===type)
]));

function html(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function control(label, action, value = "", style = "") {
  return `<button type="button" class="btn ${style}" data-act="${action}"${value !== "" ? ` data-value="${html(value)}"` : ""}>${html(label)}</button>`;
}

function sheetHead(eyebrow, title, copy = "", close = true) {
  return `<div class="sheet-head"><div><span class="kicker">${html(eyebrow)}</span><h1 tabindex="-1" data-heading>${html(title)}</h1>
    ${copy ? `<p>${html(copy)}</p>` : ""}</div>
    ${close ? '<button type="button" class="close" data-act="close" aria-label="닫기">×</button>' : ""}</div>`;
}

function questionSources(question) {
  return `<details class="sources"><summary>공식 출처</summary><ul>${question.sources.map(id => {
    const source = STUDY_SOURCES[id];
    return `<li><a href="${html(source.url)}" target="_blank" rel="noopener noreferrer">${html(source.name)}</a></li>`;
  }).join("")}</ul></details>`;
}

function explainQuestion(question, choice) {
  const correct = choice === question.answer;
  return `<div class="feedback${correct ? "" : " bad"}"><strong>${correct ? "정답이에요" : `정답은 ${question.answer + 1}번 · ${html(question.options[question.answer])}`}</strong>
    <p>${html(question.explanation)}</p>${questionSources(question)}</div>`;
}

function questionTypeBadge(question) {
  const type = PRACTICE_TYPES[question.type];
  return type ? `<span class="badge question-type"><span aria-hidden="true">${type.mark}</span> ${type.name}</span>` : "";
}

function questionContext(question) {
  const card = question.context;
  if (!card) return "";
  if (!card.columns) return `<dl class="question-card prompt-cards" aria-label="${html(card.title)}">
    ${card.rows.map(([mark, text])=>`<div><dt>${html(mark)}</dt><dd>${html(text)}</dd></div>`).join("")}</dl>`;
  return `<div class="question-card question-log"><table>
    <caption>${html(card.title)}</caption>
    <thead><tr>${card.columns.map(col=>`<th scope="col">${html(col)}</th>`).join("")}</tr></thead>
    <tbody>${card.rows.map(([label,...cells])=>`<tr><th scope="row">${html(label)}</th>${cells.map(cell=>`<td>${html(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}

function optionText(question, option) {
  if (question.type !== "order") return `<span>${html(option)}</span>`;
  return `<span class="order-answer">${option.split(" → ").map(html).join('<span class="order-arrow"> → </span>')}</span>`;
}

function optionsFor(question, action, choice = null) {
  return `<div class="answers">${question.options.map((option, index) => {
    const name = `<span class="answer-num">${index + 1}</span>${optionText(question, option)}`;
    if (choice === null) return `<button type="button" class="answer" data-act="${action}" data-value="${index}">${name}</button>`;
    const status = index === question.answer ? " correct" : index === choice ? " wrong" : "";
    return `<div class="answer static${status}">${name}${index === question.answer ? '<span class="badge">정답</span>' : index === choice ? '<span class="badge warn">내 답</span>' : ""}</div>`;
  }).join("")}</div>`;
}

function recordAnswer(state, id, correct) {
  const record = state.history[id] ?? { attempts: 0, correct: 0, pending: false, due: 0 };
  record.attempts += 1;
  record.correct += Number(correct);
  record.pending = !correct;
  record.due = correct ? 0 : state.encounters + 2;
  state.history[id] = record;
}

function reviewQueue(state) {
  return PRACTICE_QUESTIONS.filter(question => state.history[question.id]?.pending);
}

function nextQuestion(state, area, recentlyUsed, restricted = null) {
  const all = restricted ? restricted.map(id => QUESTION_BY_ID.get(id)) : QUESTIONS_BY_AREA[area];
  const candidates = all.filter(question => !recentlyUsed.includes(question.id));
  const available = candidates.length ? candidates : all;
  const minimumAttempts = Math.min(...available.map(question => state.history[question.id]?.attempts ?? 0));
  const leastSeen = available.filter(question => (state.history[question.id]?.attempts ?? 0) === minimumAttempts);
  const lastType = QUESTION_BY_ID.get(recentlyUsed.at(-1))?.type;
  const variety = leastSeen.filter(question => question.type !== lastType);
  const pool = variety.length ? variety : leastSeen;
  return pool[Math.floor(Math.random() * pool.length)];
}

function shuffleQuestions(ids) {
  const shuffled = [...ids];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function examQuestions(mode) {
  if (mode !== "mixed") return shuffleQuestions(STUDY_QUESTIONS.map(q=>q.id));
  const types = shuffleQuestions(Object.keys(PRACTICE_TYPES));
  const ids = Object.keys(AREA_LABELS).flatMap((area,index)=>{
    const standard = shuffleQuestions(STUDY_QUESTIONS.filter(q=>q.stage===area).map(q=>q.id));
    const selected = types.slice(index % 2 * 3, index % 2 * 3 + 3);
    return [...standard.slice(0,-selected.length), ...VARIETY_QUESTIONS.filter(q=>q.stage===area && selected.includes(q.type)).map(q=>q.id)];
  });
  return shuffleQuestions(ids);
}

function createLearning(state, io) {
  let review = null;

  function statistics(ids) {
    const records = ids.map(id => state.history[id]).filter(Boolean);
    const attempts = records.reduce((sum,record)=>sum+record.attempts,0);
    const hits = records.reduce((sum,record)=>sum+record.correct,0);
    return {
      attempts, hits, coverage:records.length, pending:records.filter(record=>record.pending).length,
      percentage:attempts ? Math.round(hits*100/attempts) : null
    };
  }

  function trainingCards() {
    return `<section class="training-board" aria-labelledby="training-heading">
      <div class="training-head"><h2 id="training-heading">유형별 훈련</h2><p>원하는 유형을 골라 시간 제한 없이 6문제를 풀어요.</p></div>
      <div class="training-grid">${Object.entries(PRACTICE_TYPES).map(([type,info])=>{
        const stats = statistics(PRACTICE_BY_TYPE[type].map(q=>q.id));
        const progress = stats.attempts ? `정답률 ${stats.percentage}% · ${stats.coverage}/6문제` : "6문제 · 첫 도전";
        return `<button type="button" class="training-card" data-act="study-drill" data-value="${type}">
          <span class="training-mark" aria-hidden="true">${info.mark}</span>
          <strong>${info.name}</strong><span class="training-help">${info.hint}</span>
          <small>${progress}</small></button>`;
      }).join("")}</div></section>`;
  }

  function study() {
    const total = statistics(PRACTICE_QUESTIONS.map(q=>q.id));
    const pending = reviewQueue(state);
    return `${sheetHead("마을 정류장", "학습 기록", "틀린 문제는 오답노트에서 풀거나 이후 전투에서 다시 만나요.")}
    <div class="study-summary">
      <div><strong>${total.coverage} / ${PRACTICE_QUESTIONS.length}</strong><span>풀어 본 연습문제</span></div>
      <div><strong>${total.attempts ? `${total.percentage}%` : "—"}</strong><span>전체 정답률</span></div>
      <div><strong>${pending.length}개</strong><span>다시 풀 문제</span></div>
    </div>
    ${trainingCards()}
    <h2 class="study-section-title">영역별 정답률</h2>
    <div class="study-grid">${Object.entries(AREA_LABELS).map(([area, name]) => {
      const ids = PRACTICE_QUESTIONS.filter(q=>q.stage===area).map(q=>q.id);
      const stats = statistics(ids);
      return `<div class="stat-row"><strong>${name}<span>${stats.attempts ? `${stats.percentage}%` : "아직 안 품"}</span></strong>
        <progress class="progress" max="100" value="${stats.percentage ?? 0}" aria-label="${name} 정답률"></progress>
        <span>${stats.pending ? `복습 ${stats.pending}개` : `${stats.coverage}/${ids.length}문제`}</span></div>`;
    }).join("")}</div>
    <div class="study-items"><h2>오답노트</h2>
    ${pending.length ? `<div class="actions">${control("틀린 문제 다시 풀기", "study-start", "", "gold")}</div>
      ${pending.map(question => `<details><summary>${html(question.prompt)}</summary>${questionContext(question)}<p>${html(question.explanation)}</p>${questionSources(question)}</details>`).join("")}`
      : '<p class="muted">다시 풀 문제가 생기면 여기에 보여요.</p>'}</div>`;
  }

  function studyPractice() {
    if (!review || !review.ids[review.index]) return study();
    const question = QUESTION_BY_ID.get(review.ids[review.index]);
    const area = review.type ? PRACTICE_TYPES[review.type].name : "오답노트";
    return `${sheetHead(`${area} · ${review.index + 1}/${review.ids.length}`, review.type ? "유형별 훈련" : "오답 다시 풀기")}
      <div class="battle-bar"><span class="badge">연습문제 · ${AREA_LABELS[question.stage]}</span>${questionTypeBadge(question)}</div>
      <h2>${html(question.prompt)}</h2>
      ${questionContext(question)}
      <div class="study-items">${optionsFor(question, "study-answer", review.choice)}</div>
      ${review.choice !== null ? `${explainQuestion(question, review.choice)}
        <div class="actions">${control(review.index + 1 < review.ids.length ? "다음 문제" : review.type ? "훈련 결과 보기" : "학습 기록 보기", "study-next", "", "gold")}</div>` : ""}`;
  }

  function trainingResult() {
    if (!review?.type) return study();
    const length = review.ids.length;
    const missed = length-review.hits;
    return `${sheetHead(PRACTICE_TYPES[review.type].name, `${review.hits}/${length}문제 정답`,
      missed ? `틀린 ${missed}문제는 오답노트에서 다시 풀 수 있어요.` : "이번 훈련에서 모든 문제를 맞혔어요.")}
      <div class="actions">${control("학습 기록으로", "study", "", "gold")}${control("같은 유형 다시 풀기", "study-drill", review.type)}
      ${missed ? control("오답 다시 풀기", "study-start", review.type) : ""}</div>`;
  }

  function examLobby() {
    return `${sheetHead("마을 시험 정류장", "60문항 모의고사", "60분 동안 4개 보기 중 하나를 골라요. 36개 이상 맞히면 목표 점수인 60점에 도달해요.")}
      <p class="muted">혼합형에는 표·순서 등을 푸는 새 유형 18문제가 나와요. 시간은 게임을 닫아도 계속 흘러요.</p>
      <div class="actions">${state.exam ? control("시험 이어 풀기", "exam-resume", "", "gold") :
        control("혼합형 60분 시험 시작", "exam-start", "mixed", "gold")+control("기본형 60분 시험 시작", "exam-start", "classic")}
      ${state.lastExam ? control(`최근 시험 결과 · ${examScore(state.lastExam)}점`, "exam-score") : ""}</div>`;
  }

  function answered(exam) {
    return Object.keys(exam.answers).length;
  }

  function examScore(result) {
    return (result.correct * 100 / result.ids.length).toLocaleString("ko-KR", { maximumFractionDigits: 1 });
  }

  function examRun(confirming = false) {
    if (!state.exam) return state.lastExam ? examResult() : examLobby();
    const exam = state.exam;
    const id = exam.ids[exam.index];
    const question = QUESTION_BY_ID.get(id);
    const open = exam.ids.length - answered(exam);
    return `${sheetHead(exam.mode === "mixed" ? "혼합형 CBT 연습" : "기본형 CBT 연습", "60문항 모의고사")}
      <div class="exam-status"><span class="badge">연습문제 · ${exam.index + 1} / ${exam.ids.length}</span>${questionTypeBadge(question)}<span id="exam-answered">응답 ${answered(exam)}개</span>
        <span class="exam-clock" id="exam-clock" aria-label="시험 남은 시간">${formatTime(exam.deadline)}</span></div>
      ${confirming ? `<div class="feedback"><strong>지금 시험을 제출할까요?</strong><p>${open ? `아직 답을 고르지 않은 ${open}문제는 오답 처리돼요.` : "모든 문제에 답했어요."}</p>
        <div class="actions">${control("계속 풀기", "exam-resume")}${control("제출하고 점수 보기", "exam-submit", "", "gold")}</div></div>` : ""}
      <fieldset class="exam-field" ${confirming ? "disabled" : ""}><legend>${html(question.prompt)}</legend>
      ${questionContext(question)}
      <div class="answers">${question.options.map((option, index) => `<label class="answer-option">
        <input type="radio" name="exam-answer" value="${index}" data-question="${id}"${exam.answers[id] === index ? " checked" : ""}>
        <span class="answer"><span class="answer-num">${index + 1}</span>${optionText(question, option)}</span></label>`).join("")}</div>
      </fieldset>
      <div class="actions">${exam.index ? control("이전 문제", "exam-number", exam.index - 1) : ""}
        ${exam.index + 1 < exam.ids.length ? control("다음 문제", "exam-number", exam.index + 1, "gold") : ""}
        ${control("시험 제출", "exam-confirm")}</div>
      <div class="num-grid" aria-label="문제 번호">${exam.ids.map((questionId, index) =>
        `<button type="button" data-act="exam-number" data-value="${index}"${exam.answers[questionId] !== undefined ? ' class="done"' : ""}${exam.index === index ? ' aria-current="step"' : ""} aria-label="${index + 1}번 문제">${index + 1}</button>`).join("")}</div>`;
  }

  function examResult() {
    if (!state.lastExam) return examLobby();
    const result = state.lastExam;
    const passed = result.correct * 100 >= result.ids.length * 60;
    return `${sheetHead("모의고사 결과", `${examScore(result)}점 · ${passed ? "목표 달성" : "복습하고 다시 도전"}`,
      `${result.timedOut ? "시간이 끝나 자동으로 제출됐어요. " : ""}정답 ${result.correct}/${result.ids.length} · 미응답 ${result.ids.length - answered(result)}개`)}
      <div class="actions">${control("오답노트 열기", "study", "", "gold")}${control("시험 메뉴로", "exam")}</div>
      <div class="study-items"><h2>문제별 해설</h2>
        ${result.ids.map((id, index) => {
          const question = QUESTION_BY_ID.get(id);
          const choice = result.answers[id];
          const right = choice === question.answer;
          return `<details><summary>${index + 1}번 · ${right ? "정답" : choice === undefined ? "미응답" : "오답"} · ${html(question.prompt)}</summary>
            ${questionContext(question)}${optionsFor(question, "", choice ?? -1)}${explainQuestion(question, choice)}</details>`;
        }).join("")}</div>`;
  }

  function formatTime(deadline) {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function finishExam(timedOut) {
    if (!state.exam) return;
    const exam = state.exam;
    let correct = 0;
    exam.ids.forEach(id => {
      const right = exam.answers[id] === QUESTION_BY_ID.get(id).answer;
      correct += Number(right);
      recordAnswer(state, id, right);
    });
    state.lastExam = { ...exam, correct, timedOut };
    state.exam = null;
    io.save();
    if (io.panel().startsWith("exam")) io.open("exam-score");
    else io.toast("시험 시간이 끝나 자동으로 제출됐어요.");
  }

  function tick() {
    if (!state.exam) return;
    if (state.exam.deadline <= Date.now()) {
      finishExam(true);
      return;
    }
    const clock = document.getElementById("exam-clock");
    if (clock) clock.textContent = formatTime(state.exam.deadline);
  }

  function changeAnswer(event) {
    const input = event.target;
    if (!state.exam || input.name !== "exam-answer") return;
    if (state.exam.deadline <= Date.now()) {
      finishExam(true);
      return;
    }
    const id = state.exam.ids[state.exam.index];
    if (input.dataset.question !== id) return;
    state.exam.answers[id] = Number(input.value);
    io.save();
    document.getElementById("exam-answered").textContent = `응답 ${answered(state.exam)}개`;
    document.querySelector('.num-grid [aria-current="step"]')?.classList.add("done");
  }

  function action(name, value) {
    if (name === "study-start" || name === "study-drill") {
      const type = Object.hasOwn(PRACTICE_TYPES,value) ? value : null;
      if (name === "study-drill" && !type) return;
      const drill = name === "study-drill";
      const questions = drill ? PRACTICE_BY_TYPE[type] : reviewQueue(state).filter(q=>!type || q.type===type);
      const ids = questions.map(q=>q.id);
      review = { ids:drill ? shuffleQuestions(ids) : ids, index:0, choice:null, type:drill ? type : null, hits:0 };
      if (review.ids.length) io.open("study-practice");
    } else if (name === "study-answer" && review?.ids[review.index] && review.choice === null && io.panel()==="study-practice") {
      const question = QUESTION_BY_ID.get(review.ids[review.index]);
      const choice = Number(value);
      if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) return;
      review.choice = choice;
      const right = choice === question.answer;
      review.hits += Number(right);
      recordAnswer(state, question.id, right);
      io.save();
      io.open("study-practice");
    } else if (name === "study-next" && review && review.choice !== null) {
      review.index += 1;
      review.choice = null;
      io.open(review.index < review.ids.length ? "study-practice" : review.type ? "study-drill-result" : "study");
    } else if (name === "exam-start") {
      if (!state.exam) {
        const mode = value === "mixed" ? "mixed" : "classic";
        state.exam = { ids: examQuestions(mode), mode, deadline: Date.now() + 3600000, index: 0, answers: {} };
        io.save();
      }
      io.open("exam-run");
    } else if (name === "exam-resume" || name === "exam-confirm" || name === "exam-score") {
      io.open(({ "exam-resume":"exam-run", "exam-confirm":"exam-confirm", "exam-score":"exam-score" })[name]);
    } else if (name === "exam-number" && state.exam) {
      const index = Number(value);
      if (Number.isInteger(index) && state.exam.ids[index]) {
        state.exam.index = index;
        io.save();
        io.open("exam-run");
      }
    } else if (name === "exam-submit") {
      finishExam(Boolean(state.exam && state.exam.deadline <= Date.now()));
    }
  }

  return {
    tick, action, changeAnswer,
    views: { study, "study-practice": studyPractice, "study-drill-result": trainingResult, exam: examLobby, "exam-run": examRun,
      "exam-confirm": () => examRun(true), "exam-score": examResult }
  };
}
