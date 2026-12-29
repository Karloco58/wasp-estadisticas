// Reglamentos y tanda de penaltis. Sin pantalla: se puede probar con `node --test`.
import { ACTIONS, keeperAt } from './model.js';

/**
 * `exclusion`: segundos de expulsión; `realTime`: el reloj se para en las interrupciones;
 * `shootout`: el empate se deshace a penaltis. Las categorías (cadete, infantil…) serían entradas
 * nuevas con sus partes y minutos; hoy se cambian a mano al crear el partido.
 * `caps`: gorros que salen al crear el partido; `maxCaps`: los que admite como mucho;
 * `twoKeepers`: el portero suplente sale en rojo desde el principio.
 * Federado: reglamento de waterpolo de la RFEN, febrero de 2026 (arts. 2.2.2, 4.1, 4.2, 4.4.2 y 10.5.2.1).
 */
export const RULES = {
  amateur: { label: 'Amateur', periods: 4, minutes: 8, exclusion: 20, realTime: false, shootout: false, caps: 15, maxCaps: 15, twoKeepers: false },
  federado: { label: 'Federado', periods: 4, minutes: 8, exclusion: 18, realTime: true, shootout: true, caps: 13, maxCaps: 14, twoKeepers: true },
};
export const rulesOf = (m) => RULES[m.rules] || RULES.amateur;

/** Porteros de un equipo, los que se pintan en rojo: quien está en la portería, quien empezó y el suplente. */
export function keeperIds(m, team, period = m.period, t = m.periodSeconds) {
  const side = m.teams[team];
  const now = keeperAt(m, team, period, t);
  return new Set(rulesOf(m).twoKeepers && side.reserve ? [now, side.keepers[0].player, side.reserve] : [now]);
}

/** Nombre de la acción en este partido: la expulsión dura distinto según el reglamento. */
export const actionLabel = (m, type) => (type === 'excl' ? `Expulsión ${rulesOf(m).exclusion} s` : ACTIONS[type].label);

/** ¿Esta acción para el reloj? El penalti lo para al pitarse; si se falla, el juego ya ha seguido. */
export function stopsClock(m, type) {
  const a = ACTIONS[type];
  return rulesOf(m).realTime && Boolean(a.shot === 'goal' || a.out || a.team || a.personal);
}

/* ---------- Tanda de penaltis ---------- */

// Va aparte de `events`: así no suma en el marcador del partido ni en los datos de nadie.
export const SHOTS = { goal: 'Gol', save: 'Parado', out: 'Fallado' };
const ROUNDS = 5;

export const shootoutScore = (m) => [0, 1].map((i) => m.shootout.filter((s) => s.team === i && s.result === 'goal').length);
/** Le toca al otro equipo; al empezar, al que se diga. */
export const nextTeam = (m, first = 0) => (m.shootout.length ? 1 - m.shootout.at(-1).team : first);

/** Quién ha ganado la tanda, o null: cinco por equipo y luego de uno en uno. */
export function shootoutWinner(m) {
  const goals = shootoutScore(m);
  const taken = [0, 1].map((i) => m.shootout.filter((s) => s.team === i).length);
  if (goals[0] === goals[1]) return null;
  const lead = goals[0] > goals[1] ? 0 : 1;
  const total = Math.max(ROUNDS, ...taken);
  return goals[lead] > goals[1 - lead] + total - taken[1 - lead] ? lead : null;
}
export const shootoutText = (m) => (m.shootout.length ? `${shootoutScore(m).join('-')} en penaltis` : '');
