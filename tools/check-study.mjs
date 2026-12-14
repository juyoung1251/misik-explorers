import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const bank=await readFile(new URL("../exam-data.js",import.meta.url),"utf8");
const field=await readFile(new URL("../field-data.js",import.meta.url),"utf8");
const {questions,links,menu,areas,trials}=vm.runInNewContext(bank+field+
  ";({questions:STUDY_QUESTIONS,links:STUDY_SOURCES,menu:MENU_SEALS,areas:AREA_LABELS,trials:CASTLE_TRIALS})");
assert.equal(questions.length,60);
assert.equal(new Set(questions.map(q=>q.id)).size,60);
assert.equal(new Set(questions.map(q=>q.prompt)).size,60);
assert.equal(menu.length,11);
assert.equal(trials.length,6);
const byId=new Map(questions.map(q=>[q.id,q]));
for(const question of questions) {
  assert.match(question.id,/^kr-/);
  assert.equal(question.options.length,4);
  assert.equal(new Set(question.options).size,4);
  assert.ok(Number.isInteger(question.answer)&&question.answer>=0&&question.answer<=3);
  assert.ok(question.prompt.trim()&&question.explanation.trim()&&question.sources.length);
  assert.ok(areas[question.stage]);
  for(const source of question.sources) assert.match(links[source].url,/^https:\/\//);
}
for(const area of trials) assert.ok(questions.some(q=>q.stage===area));
const garden=menu.flatMap(([,items])=>items);
assert.ok(menu.every(([,items])=>items.length>0));
assert.equal(garden.length,new Set(garden).size);
assert.equal(garden.length,questions.filter(q=>q.stage==="menu").length);
assert.ok(garden.every(id=>byId.get(id).stage==="menu"));
console.log("한식 문제 60개, 출처·해설, 성채 여섯 영역, 정원 열한 시련 확인");
