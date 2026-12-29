// Superioridades e inferioridades, deducidas de las expulsiones y del reloj. Sin pantalla.
import { ACTIONS, isPlayGoal, sortedEvents } from './model.js';
import { rulesOf } from './rules.js';

// Expulsiones que dejan al equipo con uno menos durante 18 o 20 s. Con agresión o sin sustitución
// dura mucho más: no se cuentan solas, pero se pueden apuntar a mano.
const SHORT = new Set(['excl', 'defDisc', 'defSub']);
export const isExclusion = (type) => ACTIONS[type].rel === 'won' && type !== 'penFoul';
/** Cómo acabó: lo que se elige a mano en la expulsión (`adv`). Sin elegir, lo calcula la app. */
export const ENDS = { goal: 'Gol', pen: 'Penalti provocado', none: 'Sin gol', skip: 'No cuenta' };
const TOGETHER = 2; // segundos: dos expulsiones casi a la vez se compensan

/** Segundos de juego entre dos acciones. Lo que falta de expulsión sigue en la parte siguiente. */
const elapsed = (m, a, b) => (b.period - a.period) * m.periodSeconds + a.t - b.t;

/**
 * ¿Esta acción acaba la superioridad de `up`? Reglamento RFEN 2026, 10.5.2: 18 s, un gol de
 * cualquiera, o que el equipo del expulsado recupere el balón o saque él. Que recupera el balón se
 * sabe porque hace algo que solo se hace con él, o porque el otro lo pierde o tira fuera.
 * Una parada, un palo o un bloqueo no la acaban: el rechace puede ser de cualquiera.
 */
function ending(e, up) {
  const a = ACTIONS[e.type];
  if (e.team === up) {
    if (a.shot === 'goal') return a.penalty ? 'pen' : 'goal';
    return a.shot === 'out' || a.rel === 'won' || ['loss', 'counter', 'steal'].includes(e.type) ? 'none' : null;
  }
  if (e.type === 'penFoul') return 'pen';
  return a.shot || ['loss', 'counter', 'steal', 'timeout'].includes(e.type) ? 'none' : null;
}

/** Lo que calcula la app: Map expulsión -> { end: 'goal', 'pen', 'none' o 'skip', by: la acción que la acaba }. */
function guess(m, list) {
  const out = new Map();
  const taken = new Set(); // un gol cuenta en una sola superioridad, la última que empezó
  const span = rulesOf(m).exclusion;
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i];
    if (!isExclusion(x.type)) continue;
    const up = 1 - x.team;
    const near = (e) => e !== x && isExclusion(e.type) && Math.abs(elapsed(m, x, e)) <= TOGETHER;
    // La tercera falta puede estar apuntada dos veces: como expulsión y como definitiva.
    const twice = x.type !== 'excl' && x.player && list.some((e) => near(e) && e.type === 'excl' && e.team === x.team && e.player === x.player);
    if (!SHORT.has(x.type) || twice || list.some((e) => near(e) && e.team === up)) { out.set(x, { end: 'skip' }); continue; }
    let end = 'none';
    let by = null;
    for (const e of list.slice(i + 1)) {
      if (elapsed(m, x, e) > span) break;
      const how = ending(e, up);
      if (!how) continue;
      if (how !== 'none' && !taken.has(e)) { taken.add(e); end = how; by = e; }
      break;
    }
    out.set(x, { end, by });
  }
  return out;
}

/** Una por expulsión: [{ ev, up, end, auto }]. `up` = equipo con uno más; `auto` = lo que calcula la app. */
export function advantages(m) {
  const list = sortedEvents(m);
  const auto = guess(m, list);
  return list.filter((e) => auto.has(e)).map((ev) => ({ ev, up: 1 - ev.team, end: ev.adv || auto.get(ev).end, auto: auto.get(ev).end, by: auto.get(ev).by }));
}

/**
 * Goles que llevan la marca en las listas: Map gol -> 'superioridad' o 'inferioridad'.
 * `own` = equipo que se sigue, o null si son los dos (entonces se dice desde quien marca).
 */
export function powerGoals(m, own = null) {
  const out = new Map();
  const list = sortedEvents(m);
  for (const { ev, up, end, auto, by } of advantages(m)) {
    if (end !== 'goal') continue;
    // Corregida a mano: es el siguiente gol de jugada de quien tenía uno más, si llega poco después.
    const goal = auto === 'goal' ? by : list.slice(list.indexOf(ev) + 1).find((e) => e.team === up && isPlayGoal(e.type) && elapsed(m, ev, e) <= 60);
    if (goal && !out.has(goal)) out.set(goal, own === null || own === up ? 'superioridad' : 'inferioridad');
  }
  return out;
}

const side = () => ({ n: 0, goals: 0, pens: 0 });
/** Recuento de un equipo en uno o varios partidos ({ m, i }): `up` con uno más, `down` con uno menos. */
export function powerOf(sides) {
  const r = { up: side(), down: side() };
  for (const { m, i } of sides) {
    for (const x of advantages(m)) {
      if (x.end === 'skip') continue;
      const s = x.up === i ? r.up : r.down;
      s.n++;
      if (x.end === 'goal') s.goals++;
      if (x.end === 'pen') s.pens++;
    }
  }
  return r;
}

/** Goles y tiros por parte: [{ goals, shots }]. `mine` elige qué tiros cuentan en cada partido. */
export function byPeriod(sides, mine = (e, { i }) => e.team === i) {
  const out = Array.from({ length: Math.max(0, ...sides.map(({ m }) => m.periods)) }, () => ({ goals: 0, shots: 0 }));
  for (const s of sides) {
    for (const e of s.m.events) {
      const { shot } = ACTIONS[e.type];
      if (!shot || !mine(e, s)) continue;
      out[e.period - 1].shots++;
      if (shot === 'goal') out[e.period - 1].goals++;
    }
  }
  return out;
}

/** Goles de contraataque a favor y en contra. */
export function fastGoals(sides) {
  const r = [0, 0];
  for (const { m, i } of sides) for (const e of m.events) if (e.fast) r[e.team === i ? 0 : 1]++;
  return r;
}
