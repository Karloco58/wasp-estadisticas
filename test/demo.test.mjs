import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, byTime, capStatus, normalizeMatch, score, spotZones, stats } from '../js/model.js';
import { careers, normalizeTeam, sidesOf } from '../js/squad.js';
import { demoMatch, demoTeams, isPristineDemo, linkDemo } from '../js/demo.js';

test('el partido demo acaba 8-11 y tiene goles de los dos en las cuatro partes', () => {
  const m = demoMatch();
  assert.deepEqual(score(m), [8, 11]);
  assert.deepEqual([1, 2, 3, 4].map((p) => score(m, p)), [[2, 3], [1, 3], [3, 2], [2, 3]]);
  assert.equal(m.finished, true);
  assert.deepEqual([...m.events].sort(byTime), m.events);
});

test('el partido demo pasa la revisión de ficheros sin perder nada', () => {
  const m = demoMatch();
  assert.deepEqual(normalizeMatch(JSON.parse(JSON.stringify(m))), m);
  assert.equal(isPristineDemo(m), true);
  for (const e of m.events) {
    const a = ACTIONS[e.type];
    if (!a.team) assert.ok(e.player, e.id);
    if (a.rel) assert.ok(e.rel, e.id);
    if (a.pos) assert.ok(e.pos, e.id);
    if (a.spot) assert.ok(e.spot, e.id);
  }
});

test('el partido demo enseña de todo y es coherente', () => {
  const m = demoMatch();
  const types = new Set(m.events.map((e) => e.type));
  for (const t of ['goal', 'save', 'out', 'post', 'block', 'penGoal', 'penSave', 'penMiss', 'excl', 'penFoul', 'loss', 'counter', 'steal', 'yellow', 'timeout']) assert.ok(types.has(t), t);
  for (const team of [0, 1]) assert.ok(spotZones(m.events.filter((e) => e.team === team)).every((z) => z.shots), `zonas ${team}`);
  assert.equal(stats(m).keepers[0].size, 2);
  // Nadie sigue jugando después de su tercera falta personal.
  const fouls = {};
  for (const e of m.events) {
    for (const id of [e.player, e.rel]) assert.ok(!(fouls[id] >= 3), `${id} en ${e.id}`);
    if (ACTIONS[e.type].personal) fouls[e.player] = (fouls[e.player] || 0) + 1;
  }
  assert.equal(capStatus(m, 1, 'demob3').out, true);
});

test('los equipos del demo dan fichas de jugador y se enlazan a un demo antiguo ya editado', () => {
  const m = demoMatch();
  const teams = demoTeams();
  assert.deepEqual(teams.map(normalizeTeam), teams);
  teams.forEach((t, i) => {
    const by = careers(t, sidesOf(t, [m]));
    assert.equal([...by.values()].flat().reduce((n, r) => n + r.s.goals, 0), [8, 11][i]);
  });
  const old = demoMatch();
  old.teams.forEach((s) => { s.ref = null; s.players.forEach((p) => { p.ref = null; }); });
  old.teams[0].players[4].name = 'Otra persona';
  linkDemo(old);
  assert.equal(old.teams[0].players[4].ref, null);
  assert.equal(old.teams[0].players[4].name, 'Otra persona');
  assert.equal(old.teams[1].players[9].ref, m.teams[1].players[9].ref);
});
