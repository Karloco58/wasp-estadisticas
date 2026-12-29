// Superioridades e inferioridades, deducidas de las expulsiones y del reloj. Sin pantalla.
import { ACTIONS, isPlayGoal, remaining, sortedEvents } from './model.js';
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

const LATE = 60; // segundos: hasta dónde se busca la expulsión de un gol marcado a mano
const says = (e, v) => e.power === v && isPlayGoal(e.type);

/** Goles en los que se ha dicho a mano que son en superioridad: Map expulsión -> gol, y los que no tienen expulsión. */
function told(m, list) {
  const linked = new Map();
  const loose = [];
  list.forEach((goal, i) => {
    if (!says(goal, 'yes')) return;
    const x = list.slice(0, i).reverse().find((e) => SHORT.has(e.type) && e.team !== goal.team && !linked.has(e) && elapsed(m, e, goal) <= LATE);
    if (x) linked.set(x, goal);
    else loose.push(goal);
  });
  return { linked, loose };
}

/** Lo que calcula la app: Map expulsión -> { end: 'goal', 'pen', 'none' o 'skip', by: la acción que la acaba }. */
function guess(m, list, linked) {
  const out = new Map();
  // Un gol cuenta en una sola superioridad, la última que empezó.
  const taken = new Set(list.filter((e) => says(e, 'yes')));
  const span = rulesOf(m).exclusion;
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i];
    if (!isExclusion(x.type)) continue;
    if (linked.has(x)) { out.set(x, { end: 'goal', by: linked.get(x) }); continue; }
    const up = 1 - x.team;
    const near = (e) => e !== x && isExclusion(e.type) && Math.abs(elapsed(m, x, e)) <= TOGETHER;
    // La tercera falta puede estar apuntada dos veces: como expulsión y como definitiva.
    const twice = x.type !== 'excl' && x.player && list.some((e) => near(e) && e.type === 'excl' && e.team === x.team && e.player === x.player);
    if (!SHORT.has(x.type) || twice || list.some((e) => near(e) && e.team === up)) { out.set(x, { end: 'skip' }); continue; }
    let end = 'none';
    let by = null;
    let over = false; // una acción la ha cerrado antes de tiempo
    for (const e of list.slice(i + 1)) {
      if (elapsed(m, x, e) > span) break;
      const how = ending(e, up);
      if (!how) continue;
      over = true;
      if (how !== 'none' && !taken.has(e) && !says(e, 'no')) { taken.add(e); end = how; by = e; }
      break;
    }
    out.set(x, { end, by, open: !over });
  }
  return out;
}

/**
 * Las superioridades: [{ ev, up, end, auto, by, manual }]. `ev` es la expulsión, o el propio gol si se ha
 * dicho a mano y no hay expulsión apuntada. `up` = equipo con uno más; `auto` = lo que calcula la app.
 */
export function advantages(m) {
  const list = sortedEvents(m);
  const { linked, loose } = told(m, list);
  const auto = guess(m, list, linked);
  return list.filter((e) => auto.has(e) || loose.includes(e)).map((ev) => {
    if (loose.includes(ev)) return { ev, up: ev.team, end: 'goal', auto: 'goal', by: ev, manual: true };
    const { end, by, open = false } = auto.get(ev);
    const hand = linked.has(ev); // lo dicho en el gol manda sobre lo dicho en la expulsión
    return { ev, up: 1 - ev.team, end: hand ? end : ev.adv || end, auto: end, by, manual: hand || Boolean(ev.adv), open: open && !ev.adv };
  });
}

/**
 * Segundos que le quedan a una superioridad con el reloj de ahora; null si ha terminado. Usa el segundo
 * entero que se apunta en cada acción: mientras se vea un número, 0 incluido, un gol cuenta.
 */
export function powerLeft(m, ev, now = Date.now()) {
  const gone = elapsed(m, ev, { period: m.period, t: Math.ceil(remaining(m, now)) });
  const over = m.finished || (m.period === m.periods && remaining(m, now) <= 0);
  return over || gone < 0 || gone > rulesOf(m).exclusion ? null : rulesOf(m).exclusion - gone;
}
/** La superioridad que se está jugando, { ev, up }, o null. Solo la del equipo `own`, si se sigue a uno. */
export const openPower = (m, own = null, now = Date.now()) =>
  advantages(m).filter((x) => x.open && (own === null || x.up === own) && powerLeft(m, x.ev, now) !== null).at(-1) || null;

/** Goles en superioridad: Map gol -> la superioridad de la que salen. */
export function goalLinks(m) {
  const out = new Map();
  const list = sortedEvents(m);
  for (const x of advantages(m)) {
    if (x.end !== 'goal') continue;
    // Corregida a mano: es el siguiente gol de jugada de quien tenía uno más, si llega poco después.
    const goal = x.auto === 'goal' ? x.by : list.slice(list.indexOf(x.ev) + 1).find((e) => e.team === x.up && isPlayGoal(e.type) && !says(e, 'no') && !out.has(e) && elapsed(m, x.ev, e) <= LATE);
    if (goal) out.set(goal, x);
  }
  return out;
}

/**
 * Lo que dicen las listas: Map gol -> 'superioridad' o 'inferioridad'.
 * `own` = equipo que se sigue, o null si son los dos (entonces se dice desde quien marca).
 */
export const powerGoals = (m, own = null) => new Map([...goalLinks(m)].map(([g, { up }]) => [g, own === null || own === up ? 'superioridad' : 'inferioridad']));

/** Aplica un cambio hecho a mano en `ev`. Si contradice lo dicho antes en su gol o en su expulsión, manda lo último. */
export function applyByHand(m, ev, change) {
  const pairs = [...goalLinks(m)];
  change();
  pairs.push(...goalLinks(m));
  for (const [goal, { ev: x }] of pairs) {
    if (goal === ev && x !== ev) x.adv = null;
    if (x === ev && goal !== ev) goal.power = null;
  }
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
