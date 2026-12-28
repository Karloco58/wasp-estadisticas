import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as Q from '../js/squad.js';

const game = (names, day) => M.createMatch({ names, now: 1_800_000_000_000 + day * 864e5 });
const at = (m, i, cap) => m.teams[i].players.find((p) => p.cap === cap);
const named = (m, i, list) => { for (const [cap, name] of list) at(m, i, cap).name = name; };
const goal = (m, team, player, type = 'goal') => M.addEvent(m, { type, team, player: player.id });

test('las estadísticas siguen a la persona aunque cambie de gorro y de lado', () => {
  const a = game(['Alfa', 'Beta'], 0);
  named(a, 0, [[1, 'Leo'], [5, 'Marta Gil'], [9, 'Iris']]);
  goal(a, 0, at(a, 0, 5)); goal(a, 0, at(a, 0, 5), 'out');
  const team = Q.teamFromSide(a.teams[0]);
  assert.equal(team.players.length, 3);

  const b = game(['Gamma', ''], 7);
  assert.deepEqual(Q.applyLineup(b, 1, team, [a]), []);
  assert.equal(at(b, 1, 5).name, 'Marta Gil');
  assert.equal(b.teams[1].players.length, 15);
  // Marta pasa al 7 e Iris al 5.
  at(b, 1, 7).cap = 99; at(b, 1, 5).cap = 7; at(b, 1, 9).cap = 5;
  goal(b, 1, at(b, 1, 7)); goal(b, 1, at(b, 1, 5)); goal(b, 0, at(b, 0, 3), 'save');

  const all = [b, a];
  const by = Q.careers(team, Q.sidesOf(team, all));
  const marta = team.players.find((p) => p.name === 'Marta Gil');
  const leo = team.players.find((p) => p.name === 'Leo');
  assert.equal(by.get(marta.id).length, 2);
  assert.deepEqual([Q.sum(by.get(marta.id)).s.goals, Q.sum(by.get(marta.id)).s.shots], [2, 3]);
  assert.equal(Q.sum(by.get(leo.id)).k.saves, 1);
  marta.cap = 5;
  Q.updateCaps(team, all, a);
  assert.equal(marta.cap, 5, 'un partido viejo no pisa el número');
  Q.updateCaps(team, all, b);
  assert.equal(marta.cap, 7);
  assert.equal(at(a, 0, 5).name, 'Marta Gil');
});

test('es otro jugador: los datos van con quien jugó, y nadie sale dos veces', () => {
  const a = game(['Alfa', 'Beta'], 0);
  named(a, 0, [[5, 'Marta'], [6, 'Iris']]);
  const team = Q.teamFromSide(a.teams[0]);
  const b = game(['', 'X'], 1);
  Q.applyLineup(b, 0, team, [a]);
  assert.equal(Q.assign(team, b.teams[0], at(b, 0, 5), { name: 'iris' }), null);
  Q.assign(team, b.teams[0], at(b, 0, 5), { name: 'Nora' });
  goal(b, 0, at(b, 0, 5));
  const by = Q.careers(team, Q.sidesOf(team, [a, b]));
  assert.equal(by.get(team.players.find((p) => p.name === 'Marta').id).length, 0);
  assert.equal(by.get(team.players.find((p) => p.name === 'Nora').id).length, 1);
  assert.equal(at(a, 0, 5).name, 'Marta');
  // En el siguiente partido, el 5 es de quien lo llevó por última vez.
  const c = game(['', 'Y'], 2);
  assert.deepEqual(Q.applyLineup(c, 0, team, [a, b]), ['Marta']);
  assert.equal(at(c, 0, 5).name, 'Nora');
});

test('propone quién es quién en partidos antiguos', () => {
  const a = game(['Alfa', 'Beta'], 0);
  named(a, 0, [[2, 'Ana'], [5, 'Martín Gil'], [6, 'Iris López'], [7, 'Iris Sanz']]);
  const team = Q.teamFromSide(a.teams[0]);
  const old = game(['alfa', 'Z'], -5);
  named(old, 0, [[3, 'MARTIN GIL'], [4, 'ana'], [8, 'Iris'], [9, 'Nueva']]);
  goal(old, 0, at(old, 0, 11));
  const pairs = Q.proposePairs(team, old, 0);
  const who = Object.fromEntries(pairs.map((x) => [x.player.cap, Q.person(team, x.choice)?.name ?? x.choice]));
  assert.deepEqual(who, { 3: 'Martín Gil', 4: 'Ana', 8: 'new', 9: 'new', 11: '' });
  Q.applyPairs(team, old, 0, pairs);
  assert.equal(at(old, 0, 3).name, 'Martín Gil');
  assert.equal(at(old, 0, 11).ref, null);
  assert.equal(team.players.length, 6);
  // Al volver a abrirlo respeta lo confirmado y no inventa jugadores.
  assert.ok(Q.proposePairs(team, old, 0).every((x) => x.choice !== 'new'));
  Q.unlink(old.teams[0]);
  assert.equal(Q.sidesOf(team, [old]).length, 0);
});

test('dos porteros con el mismo número entran juntos si ya lo compartían', () => {
  const a = game(['Alfa', 'Beta'], 0);
  named(a, 0, [[1, 'Leo'], [2, 'Ana']]);
  a.teams[0].players.push({ id: 'segundo', cap: 1, name: 'Bruno', ref: null });
  const team = Q.teamFromSide(a.teams[0]);
  const b = game(['', 'X'], 1);
  assert.deepEqual(Q.applyLineup(b, 0, team, [a]), []);
  assert.equal(b.teams[0].players.filter((p) => p.cap === 1).length, 2);
  assert.equal(M.findPlayer(b, 0, b.teams[0].keepers[0].player).name, 'Leo');
});

test('los enlaces sobreviven al fichero, y otro dispositivo recupera el mismo equipo', () => {
  const a = game(['Alfa', 'Beta'], 0);
  named(a, 0, [[5, 'Marta']]);
  const team = Q.teamFromSide(a.teams[0]);
  const text = M.serializeBackup([a], [team]);
  const [back] = M.parseFile(text);
  assert.equal(back.teams[0].ref, team.id);
  assert.deepEqual(Q.normalizeTeam(M.rawTeams(text)[0]), team);
  const again = Q.teamFromSide(back.teams[0]);
  assert.equal(again.id, team.id);
  assert.equal(again.players[0].id, team.players[0].id);
  assert.equal(Q.normalizeTeam({ format: 'otro' }), null);
  assert.equal(Q.normalizeTeam({ ...team, players: [{ id: '<b>', name: 'x' }, null] }).players.length, 0);
});
