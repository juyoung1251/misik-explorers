import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const bank=await readFile(new URL("../exam-data.js",import.meta.url),"utf8");
const field=await readFile(new URL("../field-data.js",import.meta.url),"utf8");
const {questions,advanced,links,menu,areas,trials,regions,stances}=vm.runInNewContext(bank+field+
  ";({questions:STUDY_QUESTIONS,advanced:ADVANCED_QUESTIONS,links:STUDY_SOURCES,menu:MENU_SEALS,areas:AREA_LABELS,trials:CASTLE_TRIALS,regions:REGIONS,stances:EXPEDITION_STYLES})");
assert.equal(questions.length,60);
assert.equal(advanced.length,24);
assert.ok(advanced.every(q=>q.advanced));
assert.ok(questions.every(q=>!q.advanced));
const practice=[...questions,...advanced];
assert.equal(new Set(practice.map(q=>q.id)).size,84);
assert.equal(new Set(practice.map(q=>q.prompt)).size,84);
assert.equal(regions.length,10);
assert.equal(menu.length,11);
assert.equal(trials.length,6);
const byId=new Map(questions.map(q=>[q.id,q]));
for(const question of practice) {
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
for(const area of Object.keys(areas)) assert.equal(advanced.filter(q=>q.stage===area).length,4);
const expedition=regions.filter(region=>region.tier);
assert.deepEqual(Array.from(expedition,region=>stances[region.id].length),[3,4,6]);
for(const region of expedition) {
  const marks=region.points.filter(point=>point.kind==="routeMark");
  assert.equal(marks.length,region.trail.sequence.length);
  assert.ok(region.trail.sequence.every(mark=>marks.some(point=>point.mark===mark)));
  assert.ok(stances[region.id].every(([,move,area])=>["water","leaf","ember"].includes(move)&&Object.hasOwn(areas,area)));
}
assert.equal(new Set(stances.observatory.map(([, ,area])=>area)).size,6);
console.log("한식 모의고사 60문항, 심화 24문항, 해설과 출처, 탐험 지역 10개 확인");
