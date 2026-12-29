import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { advantages, applyByHand, byPeriod, fastGoals, openPower, powerGoals, powerLeft, powerOf } from '../js/power.js';
import { demoMatch, seasonMatches } from '../js/demo.js';

/** 'B excl 300 | A goal 290 | 2 A goal 470': parte opcional, equipo, acción y segundos que quedan. */
function play(text, rules = 'federado') {
  const m = M.createMatch({ rules });
  text.split('|').forEach((x, n) => {
    const w = x.trim().split(' ');
    const period = /^\d$/.test(w[0]) ? Number(w.shift()) : 1;
    M.addEvent(m, { team: w[0] === 'A' ? 0 : 1, type: w[1], period, t: Number(w[2]), at: n, player: m.teams[w[0] === 'A' ? 0 : 1].players[Number(w[3] || 5)].id });
  });
  return m;
}
const ends = (text, rules) => advantages(play(text, rules)).map((x) => `${'AB'[x.up]} ${x.end}`);

test('dura 18 s en federado y 20 en amateur', () => {
  assert.deepEqual(ends('B excl 300 | A goal 282'), ['A goal']);
  assert.deepEqual(ends('B excl 300 | A goal 281'), ['A none']);
  assert.deepEqual(ends('B excl 300 | A goal 280', 'amateur'), ['A goal']);
  assert.deepEqual(ends('B excl 300 | A goal 279', 'amateur'), ['A none']);
});
test('sigue en la parte siguiente con lo que le quedaba', () => {
  assert.deepEqual(ends('B excl 5 | 2 A goal 468'), ['A goal']);
  assert.deepEqual(ends('B excl 5 | 2 A goal 466'), ['A none']);
});
test('acaba si el equipo del expulsado marca o recupera el balón', () => {
  for (const x of ['B goal', 'B save', 'B steal', 'B loss', 'B timeout', 'A loss', 'A counter', 'A out', 'B penSave']) assert.deepEqual(ends(`B excl 300 | ${x} 295 | A goal 290`), ['A none'], x);
});
test('no acaba con una parada, un palo, un bloqueo o un tiempo muerto propio', () => {
  for (const x of ['A save', 'A post', 'A block', 'A timeout', 'B yellow']) assert.deepEqual(ends(`B excl 300 | ${x} 295 | A goal 290`), ['A goal'], x);
});
test('el penalti va aparte del gol', () => {
  assert.deepEqual(ends('B excl 300 | B penFoul 295 | A penGoal 295'), ['A pen']);
  assert.deepEqual(ends('B excl 300 | A penGoal 295'), ['A pen']);
});
test('dos expulsiones a la vez se compensan; más tarde, cada una cuenta', () => {
  assert.deepEqual(ends('B excl 300 | A excl 300 | A goal 290'), ['B skip', 'A skip'].reverse());
  assert.deepEqual(ends('B excl 300 | A excl 290 | B goal 280'), ['A none', 'B goal']);
});
test('con dos expulsados del mismo equipo el gol cuenta una sola vez', () => {
  assert.deepEqual(ends('B excl 300 5 | B excl 292 6 | A goal 288'), ['A none', 'A goal']);
});
test('la tercera falta apuntada también como definitiva cuenta una vez; agresión, a mano', () => {
  assert.deepEqual(ends('B excl 300 | B defSub 300 | A goal 290'), ['A goal', 'A skip']);
  assert.deepEqual(ends('B defSub 300 | A goal 290'), ['A goal']);
  assert.deepEqual(ends('B brutal 300 | A goal 290'), ['A skip']);
});
test('lo corregido a mano manda y se conserva en el fichero', () => {
  const m = play('B excl 300 | A goal 290 | A excl 200');
  m.events[0].adv = 'none';
  m.events[2].adv = 'skip';
  const [back] = M.parseFile(M.serializeMatch(m));
  assert.deepEqual(back.events.map((e) => e.adv), ['none', undefined, 'skip']);
  assert.deepEqual(powerOf([{ m: back, i: 0 }]), { up: { n: 1, goals: 0, pens: 0 }, down: { n: 0, goals: 0, pens: 0 } });
});
test('contraataque y asistencia suman a quien toca y sobreviven al fichero', () => {
  const m = play('A goal 300 5 | A goal 200 5 | B goal 100');
  const id = m.teams[0].players[8].id;
  Object.assign(m.events[0], { fast: true, assist: id });
  m.events[2].fast = true;
  const [back] = M.parseFile(M.serializeMatch(m));
  const st = M.stats(back);
  assert.equal(st.players[0].get(id).assists, 1);
  assert.equal(st.players[0].get(m.teams[0].players[5].id).fastGoals, 1);
  assert.equal(st.teams[0].assists, 1);
  assert.deepEqual(fastGoals([{ m: back, i: 0 }]), [1, 1]);
});
test('un fichero no cuela asistencias a uno mismo, a otro equipo ni en un penalti', () => {
  const m = play('A goal 300 5 | A goal 290 5 | A penGoal 280 5 | A save 270 5');
  const [me, , other] = [m.teams[0].players[5].id, 0, m.teams[0].players[6].id];
  [me, m.teams[1].players[6].id, other, other].forEach((x, n) => Object.assign(m.events[n], { assist: x, fast: n > 1, adv: 'goal' }));
  for (const e of M.normalizeMatch(m).events) assert.ok(!('assist' in e) && !('fast' in e) && !('adv' in e));
});
test('un partido de una versión anterior se abre igual y ya da sus superioridades', () => {
  const m = play('B excl 300 | A goal 290');
  m.version = 3;
  assert.deepEqual(powerOf([{ m: M.normalizeMatch(m), i: 0 }]).up, { n: 1, goals: 1, pens: 0 });
});
test('efectividad por parte, y cuadra con el marcador en las demos', () => {
  assert.deepEqual(byPeriod([{ m: play('A goal 300 | A out 200 | 2 A save 100 | 2 B goal 90'), i: 0 }]), [{ goals: 1, shots: 2 }, { goals: 0, shots: 1 }, { goals: 0, shots: 0 }, { goals: 0, shots: 0 }]);
  for (const m of [demoMatch(), ...seasonMatches()]) assert.deepEqual(byPeriod([{ m, i: 0 }]).map((x) => x.goals), [1, 2, 3, 4].map((p) => M.score(m, p)[0]));
});
test('el gol en superioridad se marca en la lista, y en inferioridad si lo recibe quien se sigue', () => {
  const tags = (m, own) => m.events.map((e) => powerGoals(m, own).get(e) || '');
  // El ejemplo de Carlos: cuatro goles y la expulsión a 7:59, y gol a 7:52.
  const his = play('A goal 479 6 | A goal 479 7 | A goal 479 11 | A goal 479 6 | B excl 479 | A goal 472 11');
  assert.deepEqual(tags(his, 0), ['', '', '', '', '', 'superioridad']);
  assert.deepEqual(powerOf([{ m: his, i: 0 }]).up, { n: 1, goals: 1, pens: 0 });
  assert.deepEqual(tags(play('A excl 300 | B goal 290'), 0), ['', 'inferioridad']);
  assert.deepEqual(tags(play('A excl 300 | B goal 290'), null), ['', 'superioridad']);
  assert.deepEqual(tags(play('B excl 300 | A penGoal 290'), 0), ['', '']);
});
test('la marca del gol sigue lo corregido a mano', () => {
  const m = play('B excl 300 | A goal 290');
  m.events[0].adv = 'none';
  assert.equal(powerGoals(m, 0).size, 0);
  const late = play('B excl 300 | A goal 279');
  assert.equal(powerGoals(late, 0).size, 0);
  late.events[0].adv = 'goal';
  assert.equal(powerGoals(late, 0).get(late.events[1]), 'superioridad');
});
test('superioridad dicha en el gol: sin expulsión apuntada suma una, con ella no se cuenta dos veces', () => {
  const up = (m) => powerOf([{ m, i: 0 }]).up;
  const m = play('A goal 290 | A goal 100');
  m.events[0].power = 'yes';
  assert.deepEqual(up(m), { n: 1, goals: 1, pens: 0 });
  assert.equal(powerGoals(m, 0).get(m.events[0]), 'superioridad');
  assert.deepEqual(M.parseFile(M.serializeMatch(m))[0].events.map((e) => e.power), ['yes', undefined]);
  // Luego se acuerda de la expulsión, aunque con la hora mal puesta.
  M.addEvent(m, { type: 'excl', team: 1, period: 1, t: 330, at: 9 });
  assert.deepEqual(up(m), { n: 1, goals: 1, pens: 0 });
  // Y en contra: gol recibido con uno menos.
  const r = play('B goal 290');
  r.events[0].power = 'yes';
  assert.deepEqual(powerOf([{ m: r, i: 0 }]).down, { n: 1, goals: 1, pens: 0 });
});
test('quitarla en el gol deja la expulsión sin gol, y manda lo último que se diga', () => {
  const up = (m) => powerOf([{ m, i: 0 }]).up;
  const m = play('B excl 300 | A goal 290');
  const [x, g] = m.events;
  applyByHand(m, g, () => { g.power = 'no'; });
  assert.deepEqual(up(m), { n: 1, goals: 0, pens: 0 });
  assert.equal(powerGoals(m, 0).size, 0);
  applyByHand(m, g, () => { g.power = 'yes'; });
  assert.deepEqual(up(m), { n: 1, goals: 1, pens: 0 });
  applyByHand(m, x, () => { x.adv = 'none'; });
  assert.deepEqual([up(m).goals, g.power], [0, null]);
  applyByHand(m, g, () => { g.power = 'yes'; });
  assert.deepEqual([up(m).goals, x.adv], [1, null]);
  applyByHand(m, g, () => { g.power = null; });
  assert.deepEqual(up(m), { n: 1, goals: 1, pens: 0 });
});
/** Segundos que se ven al lado del reloj con `t` segundos por jugar. */
const shown = (m, t, period = 1, own = 0) => { m.period = period; m.clock = { running: false, remaining: t, startedAt: 0 }; const x = openPower(m, own); return x && powerLeft(m, x.ev); };
test('la cuenta atrás va con el reloj del partido y sigue en la parte siguiente', () => {
  const m = play('B excl 300');
  assert.deepEqual([300, 299.4, 299, 282.5, 282, 281.9, 281].map((t) => shown(m, t)), [18, 18, 17, 1, 0, 0, null]);
  const late = play('B excl 5');
  assert.deepEqual([shown(late, 0), shown(late, 480, 2), shown(late, 467, 2), shown(late, 466, 2)], [13, 13, 0, null]);
  assert.equal(shown(play('4 B excl 5'), 0, 4), null);
});
test('lo que se ve y lo que se cuenta coinciden en cada segundo', () => {
  for (let left = 300; left > 275; left -= 0.1) {
    const seen = shown(play('B excl 300'), left) !== null;
    assert.equal(powerGoals(play(`B excl 300 | A goal ${Math.ceil(left)}`), 0).size === 1, seen, String(left));
  }
});
test('desaparece al cerrarse antes, y no sale en inferioridad ni si se corrige', () => {
  for (const x of ['A goal', 'A loss', 'A counter', 'A out', 'B steal', 'B goal', 'B penFoul']) assert.equal(shown(play(`B excl 300 | ${x} 295`), 294), null, x);
  for (const x of ['A save', 'A post', 'A timeout']) assert.equal(shown(play(`B excl 300 | ${x} 295`), 294), 12, x);
  assert.equal(shown(play('A excl 300'), 295), null);
  const m = play('B excl 300');
  m.events[0].adv = 'skip';
  assert.equal(shown(m, 295), null);
  // Otra expulsión del rival: manda la última.
  assert.equal(shown(play('B excl 300 5 | B excl 290 6'), 289), 17);
});
