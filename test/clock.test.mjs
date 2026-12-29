import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as R from '../js/rules.js';

const T0 = 1e12;
const at = (s) => T0 + s * 1000;
const waits = R.normalizeWaits(null);
const start = (rules = 'federado') => { const m = M.createMatch({ rules }); M.startClock(m, T0); return m; };
/** El momento de un toque, como lo guarda la pantalla. */
const touch = (m, s) => ({ period: m.period, left: M.remaining(m, at(s)), at: at(s), auto: M.waitLeft(m, at(s)) ? m.clock.auto : 0 });
const record = (m, type, s, done = s + 1, w = waits) => R.clockAfter(m, type, touch(m, s), w, at(done));
const left = (m, s) => M.remaining(m, at(s));

test('gol: se para en el toque y arranca solo a los 20 s', () => {
  const m = start();
  record(m, 'goal', 30, 33);
  assert.equal(left(m, 33), 450);
  assert.equal(M.waitLeft(m, at(33)), 17);
  assert.equal(left(m, 50), 450);
  assert.equal(left(m, 60), 440); // sin que nadie mire la pantalla
  assert.equal(M.settleClock(m, at(60)), true);
  assert.equal(M.settleClock(m, at(60)), false);
  assert.equal(left(m, 70), 430);
});

test('la espera sobrevive a guardar y volver a abrir, y el fichero compartido sale parado', () => {
  const m = start();
  record(m, 'goal', 30);
  const back = M.normalizeMatch(JSON.parse(JSON.stringify(m)));
  assert.equal(left(back, 60), 440);
  const [shared] = M.parseFile(M.serializeMatch(m, at(60)));
  assert.equal(shared.clock.remaining, 440);
  assert.equal(M.clockOn(shared), false);
});

test('otra acción durante la espera: cuenta desde la última, sin acortar una más larga', () => {
  const m = start();
  record(m, 'excl', 10);
  record(m, 'penFoul', 13);
  assert.equal(M.waitLeft(m, at(14)), 19);
  assert.equal(left(m, 14), 470);
  const b = start();
  record(b, 'timeout', 10);
  record(b, 'red', 20);
  assert.equal(M.waitLeft(b, at(21)), 49);
  record(b, 'steal', 22);
  assert.equal(M.waitLeft(b, at(23)), 47);
});

test('si arranca entre el toque y la acción, vuelve al momento del toque', () => {
  const m = start();
  record(m, 'excl', 10);
  const from = touch(m, 14);
  M.settleClock(m, at(16));
  R.clockAfter(m, 'goal', from, waits, at(18));
  assert.equal(left(m, 18), 470);
  assert.equal(M.waitLeft(m, at(18)), 16);
});

test('penalti fallado o parado durante la espera: el reloj ya corre', () => {
  for (const type of ['penMiss', 'penSave']) {
    const m = start();
    record(m, 'penFoul', 10);
    record(m, type, 20, 21);
    assert.equal(m.clock.running, true);
    assert.equal(left(m, 25), 466);
  }
});

test('parado a mano no arranca solo, tampoco al apuntar algo', () => {
  const m = start();
  record(m, 'goal', 10);
  M.stopClock(m, at(12));
  record(m, 'excl', 15);
  assert.equal(left(m, 500), 470);
  const fresh = M.createMatch({ rules: 'federado' });
  record(fresh, 'goal', 5);
  assert.equal(M.clockOn(fresh), false);
});

test('fin de la parte: ni se para antes ni arranca la siguiente', () => {
  const m = start();
  const from = touch(m, 479);
  R.clockAfter(m, 'goal', from, waits, at(482));
  assert.equal(left(m, 482), 0);
  assert.equal(M.clockOn(m), false);
  const b = start();
  record(b, 'goal', 100);
  M.goToPeriod(b, 2);
  assert.equal(left(b, 500), 480);
});

test('poner el tiempo durante la espera no la quita', () => {
  const m = start();
  record(m, 'goal', 30);
  M.setClock(m, 320, at(35));
  assert.equal(left(m, 40), 320);
  assert.equal(left(m, 55), 315);
  M.setClock(m, 0, at(56));
  assert.equal(M.clockOn(m), false);
});

test('amateur no se para; con el arranque quitado se queda parado; esperas revisadas', () => {
  const m = start('amateur');
  for (const t of ['goal', 'excl', 'penMiss', 'timeout']) record(m, t, 5);
  assert.equal(left(m, 30), 450);
  const b = start();
  assert.equal(record(b, 'goal', 10, 12, { ...waits, on: false }), true);
  assert.equal(left(b, 300), 470);
  assert.deepEqual(R.normalizeWaits({ goal: 25.4, excl: -3, timeout: 9999, penFoul: 'x' }), { on: true, goal: 25, excl: 0, penFoul: 20, out: 15, timeout: 300 });
  for (const t of ['defDisc', 'defSub', 'brutal', 'red']) { const c = start(); record(c, t, 0, 0); assert.equal(M.waitLeft(c, at(0)), 15, t); }
});
