import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/model.js';
import { header } from '../tools/build-sw.mjs';

const T0 = 1_800_000_000_000;
const match = (o = {}) => M.createMatch({ names: ['Alfa', 'Beta'], now: T0, ...o });
const p = (m, team, cap) => m.teams[team].players.find((x) => x.cap === cap).id;

test('el reloj cuenta atrás, se para, se corrige y no baja de cero', () => {
  const m = match();
  M.startClock(m, T0);
  assert.equal(M.fmtTime(M.remaining(m, T0 + 10_000)), '7:50');
  M.setClock(m, M.remaining(m, T0 + 10_000) - 10, T0 + 10_000);
  assert.equal(M.remaining(m, T0 + 20_000), 450);
  M.stopClock(m, T0 + 20_000);
  assert.equal(M.remaining(m, T0 + 99_000), 450);
  M.startClock(m, T0);
  assert.equal(M.remaining(m, T0 + 9e6), 0);
});

test('lee tiempos escritos a mano', () => {
  assert.equal(M.parseTime('5:42'), 342);
  assert.equal(M.parseTime('8'), 480);
  assert.equal(M.parseTime('735'), 455);
  assert.equal(M.parseTime('0735'), 455);
  assert.equal(M.parseTime('575'), null);
  assert.equal(M.parseTime('5:75'), null);
  assert.equal(M.parseTime('hola'), null);
});

test('al pasar a la segunda mitad se gira el campo una sola vez', () => {
  const m = match();
  const seen = [m.swapped];
  for (const n of [2, 3, 4]) { M.goToPeriod(m, n); seen.push(m.swapped); }
  assert.deepEqual(seen, [false, false, true, true]);
  assert.equal(m.clock.remaining, 480);
});

test('un tiro parado suma al jugador y al portero que estaba en ese momento', () => {
  const m = match();
  M.addEvent(m, { type: 'save', team: 0, player: p(m, 0, 7), period: 1, t: 400 });
  M.addEvent(m, { type: 'goal', team: 0, player: p(m, 0, 7), period: 2, t: 100 });
  M.addEvent(m, { type: 'penSave', team: 0, player: p(m, 0, 7), period: 2, t: 301 });
  M.changeKeeper(m, 1, p(m, 1, 13), 2, 300);
  const s = M.stats(m);
  assert.deepEqual(s.keepers[1].get(p(m, 1, 1)), { saves: 2, conceded: 0, penSaves: 1 });
  assert.deepEqual(s.keepers[1].get(p(m, 1, 13)), { saves: 0, conceded: 1, penSaves: 0 });
  const me = s.players[0].get(p(m, 0, 7));
  assert.equal(me.shots, 3); assert.equal(me.goals, 1); assert.equal(me.saved, 2); assert.equal(me.penShots, 1);
});

test('un gol recibido apuntado desde el portero sube al rival y cuenta como encajado', () => {
  const m = match({ only: 0 });
  const mirror = M.BUTTONS.keeper.filter((b) => M.ACTIONS[b.type].shot === 'goal');
  assert.deepEqual(mirror.map((b) => [b.type, b.mirror]), [['goal', true], ['penGoal', true]]);
  for (const b of mirror) M.addEvent(m, { type: b.type, team: 1, player: null });
  assert.deepEqual(M.score(m), [0, 2]);
  assert.equal(M.stats(m).keepers[0].get(p(m, 0, 1)).conceded, 2);
  assert.equal(M.stats(m).teams[1].penGoals, 1);
});

test('exclusiones y penaltis provocados van con quien los provoca', () => {
  const m = match();
  M.addEvent(m, { type: 'excl', team: 1, player: p(m, 1, 4), rel: p(m, 0, 9) });
  M.addEvent(m, { type: 'penFoul', team: 1, player: p(m, 1, 4), rel: p(m, 0, 9) });
  const s = M.stats(m);
  assert.equal(s.players[0].get(p(m, 0, 9)).exclWon, 1);
  assert.equal(s.players[0].get(p(m, 0, 9)).penWon, 1);
  assert.deepEqual(M.capStatus(m, 1, p(m, 1, 4)), { fouls: 2, out: false });
  M.addEvent(m, { type: 'excl', team: 1, player: p(m, 1, 4) });
  assert.equal(M.capStatus(m, 1, p(m, 1, 4)).out, true);
});

test('un tiro bloqueado cuenta una vez: tiro para uno, bloqueo para el otro, nada para el portero', () => {
  const m = match();
  M.addEvent(m, { type: 'block', team: 0, player: p(m, 0, 7), rel: p(m, 1, 5) });
  const s = M.stats(m);
  assert.equal(s.players[0].get(p(m, 0, 7)).shots, 1);
  assert.equal(s.players[0].get(p(m, 0, 7)).blocked, 1);
  assert.equal(s.players[1].get(p(m, 1, 5)).blocks, 1);
  assert.equal(s.players[1].get(p(m, 1, 5)).exclWon, 0);
  assert.equal(s.teams[1].blocks, 1);
  assert.equal(s.keepers[1].size, 0);
});

test('todos los botones llevan a una acción que existe', () => {
  for (const b of Object.values(M.BUTTONS).flat()) assert.ok(b.step ? M.BUTTONS[b.step] : M.ACTIONS[b.type], b.label);
});

test('se abren los partidos guardados con la versión anterior', () => {
  const m = match();
  for (const type of Object.keys(M.ACTIONS)) if (!['block', 'counter'].includes(type)) M.addEvent(m, { type, team: 0, player: p(m, 0, 7), at: T0 });
  const [back] = M.parseFile(JSON.stringify({ ...m, version: 1 }));
  assert.deepEqual(back.events, m.events);
  assert.equal(back.version, M.VERSION);
});

test('la contrafalta es un dato aparte: ni balón perdido ni falta personal', () => {
  const m = match();
  M.addEvent(m, { type: 'counter', team: 0, player: p(m, 0, 7) });
  const s = M.stats(m).players[0].get(p(m, 0, 7));
  assert.equal(s.counter, 1); assert.equal(s.loss, 0);
  assert.equal(M.capStatus(m, 0, p(m, 0, 7)).fouls, 0);
});

test('la contrafalta provocada cuenta para los dos', () => {
  const m = match({ only: 0 });
  M.addEvent(m, { type: 'counter', team: 1, rel: p(m, 0, 5) });
  M.addEvent(m, { type: 'counter', team: 1 }); // sin saber quién la provoca
  const s = M.stats(m);
  assert.equal(s.players[0].get(p(m, 0, 5)).counterWon, 1);
  assert.equal(s.teams[0].counterWon, 2); assert.equal(s.teams[0].counter, 0); assert.equal(s.teams[0].exclWon, 0);
  assert.equal(s.teams[1].counter, 2);
  assert.deepEqual(M.parseFile(M.serializeMatch(m))[0].events, m.events);
});

test('piscina: ataque a la derecha y defensa a la izquierda para los dos equipos', () => {
  const m = match();
  M.addEvent(m, { type: 'goal', team: 1, player: p(m, 1, 7), pos: { x: 0.1, y: 0.25 } });
  M.addEvent(m, { type: 'steal', team: 1, player: p(m, 1, 7), pos: { x: 0.9, y: 0.5 } });
  M.addEvent(m, { type: 'excl', team: 0, player: p(m, 0, 3), rel: p(m, 1, 7), pos: { x: 0.2, y: 0.5 } });
  M.addEvent(m, { type: 'block', team: 0, player: p(m, 0, 3), rel: p(m, 1, 7), pos: { x: 0.8, y: 0.5 } });
  M.addEvent(m, { type: 'yellow', team: 1, player: p(m, 1, 7) });
  const own = M.fieldItems(m, 1, p(m, 1, 7));
  assert.deepEqual(own.map((x) => [x.side, x.group]), [['attack', 'shot'], ['defence', 'steal'], ['attack', 'won'], ['defence', 'stop']]);
  assert.deepEqual(own[0].pos, { x: 0.9, y: 0.75 });
  for (const it of own) assert.equal(it.pos.x > 0.5, it.side === 'attack');
  assert.deepEqual(M.fieldItems(m, 0, p(m, 0, 3)).map((x) => [x.side, x.group]), [['defence', 'foul'], ['attack', 'shot']]);
  assert.deepEqual(M.fieldItems(m, 1).filter((x) => x.side === 'rival').map((x) => x.mark), ['block']);
});

test('un tiro desde campo propio tiene su zona', () => {
  const m = match();
  M.addEvent(m, { type: 'goal', team: 0, pos: { x: 0.05, y: 0.5 } });
  assert.deepEqual(M.shotZones(m.events)[7], { goals: 1, shots: 1 });
});

test('un solo equipo a la vista, salvo que haya jugadores del otro apuntados', () => {
  const m = match({ only: 0 });
  M.addEvent(m, { type: 'goal', team: 1 });
  M.addEvent(m, { type: 'excl', team: 1, rel: p(m, 0, 5) });
  assert.equal(M.onlyTeam(m), 0);
  M.addEvent(m, { type: 'steal', team: 1, player: p(m, 1, 5) });
  assert.equal(M.onlyTeam(m), null);
  assert.equal(M.onlyTeam(match()), null);
});

test('zonas de la portería: arriba y abajo, izquierda, centro y derecha', () => {
  const m = match();
  M.addEvent(m, { type: 'goal', team: 0, spot: { x: 0.1, y: 0.1 } });
  M.addEvent(m, { type: 'penSave', team: 0, spot: { x: 0.9, y: 0.9 } });
  M.addEvent(m, { type: 'save', team: 0 });
  const z = M.spotZones(m.events);
  assert.deepEqual(z[0], { goals: 1, saves: 0, shots: 1 });
  assert.deepEqual(z[5], { goals: 0, saves: 1, shots: 1 });
  assert.equal(z.reduce((n, x) => n + x.shots, 0), 2);
  const [back] = M.parseFile(M.serializeMatch(m));
  assert.deepEqual(back.events[0].spot, { x: 0.1, y: 0.1 });
});

test('dos porteros con el mismo gorro: cada acción va con quien estaba', () => {
  const m = match();
  m.teams[1].players.push({ id: 'suplente', cap: 1, name: 'Suplente' });
  const first = p(m, 1, 1);
  const early = M.addEvent(m, { type: 'steal', team: 1, player: first, period: 1, t: 300 });
  const late = M.addEvent(m, { type: 'steal', team: 1, player: first, period: 3, t: 300 });
  M.changeKeeper(m, 1, 'suplente', 3, 480);
  assert.equal(early.player, first);
  assert.equal(late.player, 'suplente');
  assert.equal(M.capList(m, 1).filter((x) => x.cap === 1).length, 1);
});

test('marcador, códigos del acta y posición vista por quien ataca', () => {
  const m = match();
  M.addEvent(m, { type: 'goal', team: 0, player: null, pos: { x: 0.8, y: 0.25 } });
  M.addEvent(m, { type: 'penGoal', team: 1, player: null });
  assert.deepEqual(M.score(m), [1, 1]);
  const codes = Object.values(M.ACTIONS).map((a) => a.code).filter(Boolean);
  assert.deepEqual([...new Set(codes)].sort((a, b) => a - b), Array.from({ length: 13 }, (_, i) => i + 1));
  const a = M.attackPos(m.events[0]);
  assert.ok(Math.abs(a.d - 5) < 1e-9); assert.equal(a.s, 0.25);
  assert.deepEqual(M.flipPos(M.flipPos({ x: 0.75, y: 0.25 }, true), true), { x: 0.75, y: 0.25 });
  assert.deepEqual(M.shotZones(m.events)[0], { goals: 1, shots: 1 });
});

test('un partido compartido vuelve igual, con el reloj parado', () => {
  const m = match();
  M.addEvent(m, { type: 'excl', team: 1, player: p(m, 1, 4), rel: p(m, 0, 9), pos: { x: 0.1, y: 0.2 }, note: 'ñ', at: T0 });
  M.startClock(m, T0);
  const [back] = M.parseFile(M.serializeMatch(m, T0 + 30_000));
  assert.equal(back.clock.running, false);
  assert.equal(back.clock.remaining, 450);
  assert.deepEqual(back.events, m.events);
  assert.deepEqual(back.teams, m.teams);
  assert.equal(M.parseFile(M.serializeBackup([m, match()])).length, 2);
});

test('un fichero ajeno o manipulado no cuela', () => {
  assert.throws(() => M.parseFile('hola'), /No se puede leer/);
  assert.throws(() => M.parseFile('{"a":1}'), /no es un partido/);
  assert.throws(() => M.parseFile('null'), /no es un partido/);
  const m = match();
  assert.throws(() => M.parseFile(JSON.stringify({ ...m, version: 99 })), /más nueva/);
  m.id = '"><img src=x>';
  m.events = [{ type: 'constructor', team: 0 }, { type: 'goal', team: 7 }, null, { type: 'goal', team: 0, player: 'nadie', period: 99, t: -5 }];
  const [ok] = M.parseFile(JSON.stringify(m));
  assert.match(ok.id, /^[a-z0-9]+$/);
  assert.equal(ok.events.length, 1);
  assert.equal(ok.events[0].player, null);
  assert.equal(ok.events[0].period, 4);
});

test('nombre de fichero sin acentos ni símbolos', () => {
  const m = match({ names: ['Atlético Ñu', ''] });
  assert.match(M.fileName(m), /^wasp-\d{4}-\d\d-\d\d-atletico-nu-equipo-b\.txt$/);
});

test('sw.js está al día (si falla: npm run build)', () => {
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes(header));
});
