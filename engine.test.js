const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');

test('not yorumlama: kas grubu, olumsuzlama ve "kolay" içindeki "kol"', () => {
  const r = (t) => E.noteRate(t);
  assert.deepEqual(r('Göğüs günü çok zorladı'), { pats: ['push'], rate: 4 });
  assert.equal(r('Antrenman çok kolaydı'), null);                         // kas grubu yok
  assert.deepEqual(r('Kollarım zordu').pats, ['arms']);                   // gerçek "kol"
  assert.equal(r('Göğüs günü zor değildi').rate, 1);
  assert.equal(r('Bacak günü hiç zorlamadı').rate, 1);
  assert.equal(r('Sırt günü kolay değildi').rate, 3);
  assert.equal(r('Omuz günü ağır değildi').rate, 1);
  assert.equal(r(''), null);
});

test('toparlanma haftasından sonra setler adapte edilmiş değerine döner', () => {
  const p = { lvl: 1, goal: 'gain', days: 3, eq: 1, limits: [] };
  const S = { profile: p, avoid: [], weeks: [E.ask(() => E.llm.plan(p), () => E.buildWeek(p, 1, []), p, [], 1)] };
  for (let n = 1; n < 5; n++) {
    const last = S.weeks.at(-1);
    last.days.forEach(d => { d.fb = { status: 'done', rate: 2, pain: [], note: '' }; });
    S.weeks.push(E.ask(() => E.llm.revise(S), () => E.nextWeek(S), p, [], n + 1, last));
  }
  const w3 = S.weeks[2], w4 = S.weeks[3], w5 = S.weeks[4];
  assert.ok(w4.deload);
  const sets = w => w.days.flatMap(d => d.ex.map(x => x.sets));
  assert.deepEqual(sets(w5), sets(w3));                                     // deload öncesi hâline dönüyor
  assert.ok(sets(w4).every((s, i) => s <= sets(w3)[i]));
});
