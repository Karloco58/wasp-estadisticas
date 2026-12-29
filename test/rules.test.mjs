import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as R from '../js/rules.js';

const shoot = (m, text) => { m.shootout = [...text].map((c, i) => ({ team: i % 2, player: null, result: c === 'g' ? 'goal' : 'out' })); return m; };

test('un partido de antes se abre como amateur y sin tanda', () => {
  const old = M.createMatch();
  delete old.rules; delete old.shootout;
  const m = M.normalizeMatch(old);
  assert.equal(m.rules, 'amateur'); assert.deepEqual(m.shootout, []);
  assert.equal(R.actionLabel(m, 'excl'), 'Expulsión 20 s');
  for (const t of Object.keys(M.ACTIONS)) assert.equal(R.stopsClock(m, t), false);
});

test('federado se conserva al compartir, con su tanda limpia', () => {
  const m = M.createMatch({ rules: 'federado' });
  const id = m.teams[0].players[4].id;
  m.shootout = [{ team: 0, player: id, result: 'goal' }, { team: 1, player: id, result: 'save' }, { team: 2, result: 'goal' }, { team: 0, result: 'x' }];
  const [back] = M.parseFile(M.serializeMatch(m));
  assert.equal(back.rules, 'federado');
  assert.deepEqual(back.shootout, [{ team: 0, player: id, result: 'goal' }, { team: 1, player: null, result: 'save' }]);
  assert.equal(R.actionLabel(back, 'excl'), 'Expulsión 18 s');
});

test('en federado paran el reloj gol, expulsión, penalti y tiempo muerto', () => {
  const m = M.createMatch({ rules: 'federado' });
  for (const t of ['goal', 'penGoal', 'excl', 'penFoul', 'timeout', 'defSub', 'brutal']) assert.equal(R.stopsClock(m, t), true, t);
  for (const t of ['save', 'out', 'penSave', 'penMiss', 'steal', 'loss', 'counter', 'yellow']) assert.equal(R.stopsClock(m, t), false, t);
});

test('la tanda no toca el marcador ni las estadísticas', () => {
  const m = shoot(M.createMatch({ rules: 'federado' }), 'ggg');
  assert.deepEqual(M.score(m), [0, 0]); assert.equal(M.stats(m).teams[0].goals, 0);
  assert.deepEqual(R.shootoutScore(m), [2, 1]); assert.equal(R.nextTeam(m), 1);
});

test('quién gana la tanda: antes de cinco si ya no se alcanza, y luego de uno en uno', () => {
  const w = (t) => R.shootoutWinner(shoot(M.createMatch(), t));
  assert.equal(w(''), null); assert.equal(w('gx'), null);
  assert.equal(w('gxgxgx'), 0); assert.equal(w('gxgxg'), null);
  assert.equal(w('gggggggggx'), 0); assert.equal(w('gggggggggg'), null);
  assert.equal(w('ggggggggggg'), null); assert.equal(w('ggggggggggxg'), 1);
});
