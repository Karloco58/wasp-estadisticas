import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as R from '../js/rules.js';

const shoot = (m, text) => { m.shootout = [...text].map((c, i) => ({ team: i % 2, player: null, result: c === 'g' ? 'goal' : 'out' })); return m; };
import * as Q from '../js/squad.js';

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

test('federado: 13 gorros, el 1 y el 13 de porteros; amateur, 15 y uno solo', () => {
  const m = M.createMatch({ rules: 'federado' });
  assert.deepEqual(m.teams.map((t) => t.players.length), [13, 13]);
  const cap = (id) => M.findPlayer(m, 0, id).cap;
  assert.deepEqual([...R.keeperIds(m, 0)].map(cap).sort((a, b) => a - b), [1, 13]);
  M.changeKeeper(m, 0, m.teams[0].reserve, 3, 480);
  assert.deepEqual([...R.keeperIds(m, 0, 3, 100)].map(cap).sort((a, b) => a - b), [1, 13]);
  assert.deepEqual(M.normalizeMatch(JSON.parse(JSON.stringify(m))), m);
  const a = M.createMatch();
  assert.equal(a.teams[0].players.length, 15);
  assert.equal(R.keeperIds(a, 0).size, 1);
});

test('un partido federado guardado antes conserva sus 15 jugadores', () => {
  const old = M.createMatch({ rules: 'federado', caps: 15 });
  old.teams.forEach((t) => { delete t.reserve; });
  const back = M.normalizeMatch(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(back.teams.map((t) => t.players), old.teams.map((t) => t.players));
  assert.equal(R.keeperIds(back, 0).size, 1);
});

test('plantilla en federado: el 14 entra si hace falta y nunca hay más de 14', () => {
  const make = (caps) => { const t = Q.createTeam('X'); caps.forEach((c) => Q.addPerson(t, `J${c}`, c)); return t; };
  const go = (team) => { const m = M.createMatch({ rules: 'federado' }); const out = Q.applyLineup(m, 0, team, []); return [out, M.playerOrder(m, 0).map((p) => p.cap), m]; };
  const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
  assert.deepEqual(go(make([1, 5, 9])).slice(0, 2), [[], upTo(13)]);
  assert.deepEqual(go(make([1, 14])).slice(0, 2), [[], upTo(14)]);
  assert.deepEqual(go(make(upTo(15))).slice(0, 2), [['J15'], upTo(14)]);
  const team = make([1, 4, 13]);
  team.players[1].keeper = true;
  const m = go(team)[2];
  assert.equal(M.findPlayer(m, 0, m.teams[0].reserve).cap, 4);
});

test('si empieza el suplente, el 1 pasa a ser el suplente', () => {
  const m = M.createMatch({ rules: 'federado' });
  const [one, thirteen] = [m.teams[0].keepers[0].player, m.teams[0].reserve];
  M.changeKeeper(m, 0, thirteen, 1, 480);
  assert.equal(M.keeperAt(m, 0, 1, 480), thirteen);
  assert.equal(m.teams[0].reserve, one);
  assert.equal(R.keeperIds(m, 0).size, 2);
});
