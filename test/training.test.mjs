import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFile, rawTeams, rawTrainings, serializeBackup } from '../js/model.js';
import { addKeeper, addShot, bestAndWorst, createTraining, keeperKey, keepersIn, normalizeTraining, rateOf, shotsBy, tally } from '../js/training.js';

const session = (names = ['Ana', 'Leo', 'Noa']) => createTraining({ keepers: names.map((name) => ({ name })), now: 1000 });

test('fuera y palo no cuentan en el acierto ni guardan sitio', () => {
  const t = session();
  const k = t.keepers[0].id;
  addShot(t, { type: 'save', keeper: k, spot: { x: 0.1, y: 0.1 } });
  addShot(t, { type: 'goal', keeper: k });
  addShot(t, { type: 'out', keeper: k, spot: { x: 0.5, y: 0.5 } });
  addShot(t, { type: 'post', keeper: k });
  const r = tally(t.shots);
  assert.equal(rateOf(r), 50);
  assert.deepEqual([r.target, r.total], [2, 4]);
  assert.equal(t.shots[2].spot, null);
  assert.equal(rateOf(tally([])), null);
});

test('mejor y peor zona solo con tres tiros o más', () => {
  const z = (goals, saves) => ({ goals, saves, shots: goals + saves });
  assert.deepEqual(bestAndWorst([z(0, 2), z(2, 0), z(0, 0)]), { best: null, worst: null });
  const { best, worst } = bestAndWorst([z(1, 3), z(3, 1), z(0, 2), z(2, 2)]);
  assert.deepEqual([best.i, worst.i], [0, 1]);
});

test('el mismo portero se reconoce entre sesiones', () => {
  const a = session(['Ana']);
  const b = session([' ANA ', 'Leo']);
  b.createdAt = 2000;
  addShot(b, { type: 'save', keeper: b.keepers[0].id });
  const list = keepersIn([b, a]);
  assert.equal(list.length, 2);
  assert.equal(shotsBy(b, list[0].key).length, 1);
  assert.equal(addKeeper(a, { name: 'ana' }), null);
  assert.equal(keeperKey({ name: 'Otra', ref: 'abcd' }), 'abcd');
});

test('un fichero dañado se limpia y uno ajeno se rechaza', () => {
  const t = session();
  addShot(t, { type: 'save', keeper: t.keepers[0].id, spot: { x: 9, y: -1 } });
  t.shots.push({ type: 'save', keeper: 'nadie' }, { type: 'raro', keeper: t.keepers[0].id }, null);
  const n = normalizeTraining(JSON.parse(JSON.stringify(t)));
  assert.equal(n.shots.length, 1);
  assert.deepEqual(n.shots[0].spot, { x: 1, y: 0 });
  assert.equal(normalizeTraining({ format: 'otro' }), null);
  assert.equal(normalizeTraining({ ...t, version: 99 }), null);
});

test('la copia lleva los entrenamientos y las antiguas siguen valiendo', () => {
  const t = session();
  const copy = serializeBackup([], [], [t]);
  assert.equal(rawTrainings(copy).length, 1);
  assert.deepEqual(rawTeams(copy), []);
  assert.equal(rawTrainings(serializeBackup([], [])).length, 0);
  assert.equal(rawTrainings(JSON.stringify(t)).length, 1);
  assert.deepEqual(parseFile(JSON.stringify(t)), []);
});
