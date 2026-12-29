// Tabla de estadísticas por jugador, la misma en un partido y en el total del equipo.
import { pct } from './model.js';
import { byPeriod, powerOf } from './power.js';

const COLS = [
  ['Goles', (s) => s.goals], ['Tiros', (s) => s.shots], ['Efectividad', (s) => pct(s.goals, s.shots)], ['Penaltis', (s) => (s.penShots ? `${s.penGoals}/${s.penShots}` : 0)],
  ['Se lo paran', (s) => s.saved], ['Se lo bloquean', (s) => s.blocked], ['Al palo', (s) => s.post], ['Fuera', (s) => s.out],
  ['Asistencias', (s) => s.assists], ['Goles contraataque', (s) => s.fastGoals],
  ['Provoca exp.', (s) => s.exclWon], ['Provoca pen.', (s) => s.penWon], ['Pierde balón', (s) => s.loss], ['Contrafalta', (s) => s.counter],
  ['Roba balón', (s) => s.steal, 'first'], ['Bloquea', (s) => s.blocks], ['Provoca contraf.', (s) => s.counterWon], ['Expulsado', (s) => s.excl], ['Hace penalti', (s) => s.penFoul],
  ['Exp. definitiva', (s) => s.definitive, 'first'], ['Amarilla', (s) => s.yellow], ['Roja', (s) => s.red],
];

/**
 * rows: [{ head, s, lead }], con head en HTML ya preparado. leads: títulos de las columnas previas.
 * La última fila se destaca como total.
 */
export function statsTable(rows, leads = [], key = 'players') {
  const zero = (v) => (v === 0 || v === '–' ? 'z' : '');
  return `<div class="scroll-x" data-scroll="${key}"><table class="tb sticky"><thead>
    <tr class="groups-h"><th></th>${leads.map(() => '<th></th>').join('')}<th colspan="14">Ataque</th><th colspan="5" class="first">Defensa</th><th colspan="3" class="first">Sanciones</th></tr>
    <tr><th></th>${leads.map((l) => `<th>${l}</th>`).join('')}${COLS.map(([l, , first = '']) => `<th class="${first}">${l}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(({ head, s, lead = [] }) => `<tr><th>${head}</th>${lead.map((v) => `<td>${v}</td>`).join('')}${COLS.map(([, f, first = '']) => { const v = f(s); return `<td class="${first} ${zero(v)}">${v}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function keeperTable(rows) {
  return `<div class="scroll-x"><table class="tb"><thead><tr><th></th><th>Paradas</th><th>Goles recibidos</th><th>% de paradas</th><th>Penaltis parados</th></tr></thead><tbody>
    ${rows.map(({ head, k }) => `<tr><th>${head}</th><td>${k.saves}</td><td>${k.conceded}</td><td><b>${pct(k.saves, k.saves + k.conceded)}</b></td><td>${k.penSaves}</td></tr>`).join('')}</tbody></table></div>`;
}

/** Efectividad en cada parte. rows: [{ head, list }], con list = [{ goals, shots }] por parte. */
export function periodTable(rows) {
  const cell = ({ goals, shots }) => `<td class="${shots ? '' : 'z'}">${pct(goals, shots)}${shots ? `<small>${goals}/${shots}</small>` : ''}</td>`;
  const total = (list) => list.reduce((a, x) => ({ goals: a.goals + x.goals, shots: a.shots + x.shots }), { goals: 0, shots: 0 });
  return `<div class="scroll-x"><table class="tb by-part"><thead><tr><th></th>${rows[0].list.map((_, i) => `<th>${i + 1}ª</th>`).join('')}<th>Total</th></tr></thead>
    <tbody>${rows.map(({ head, list }) => `<tr><th>${head}</th>${list.map(cell).join('')}${cell(total(list))}</tr>`).join('')}</tbody></table></div>`;
}

/** Superioridades. rows: [[título, { n, goals, pens }]]. */
export const powerTable = (rows) => `<div class="scroll-x"><table class="tb tight power"><thead><tr><th></th><th>Veces</th><th>Acaban en gol</th><th>Acaban en penalti</th><th>% de gol</th></tr></thead>
  <tbody>${rows.map(([l, p]) => `<tr><th>${l}</th>${[p.n, p.goals, p.pens].map((v) => `<td class="${v ? '' : 'z'}">${v}</td>`).join('')}<td class="${p.n ? '' : 'z'}"><b>${pct(p.goals, p.n)}</b></td></tr>`).join('')}</tbody></table></div>`;
export const POWER_NOTE = 'Es una estimación con las expulsiones apuntadas y el reloj: termina al cumplirse el tiempo, si hay gol o si el equipo del expulsado recupera el balón.';

/** Las dos tarjetas de un equipo, sumando uno o varios partidos. */
export function teamCards(sides) {
  const { up, down } = powerOf(sides);
  return `<div class="duo"><section class="card"><h2>Superioridad e inferioridad</h2>${powerTable([['Con uno más', up], ['Con uno menos', down]])}<p class="hint">Con uno menos, los goles son los que recibís. ${POWER_NOTE} Se corrige tocando la expulsión en cada partido.</p></section>
    <section class="card"><h2>Efectividad por parte</h2>${periodTable([{ head: 'A favor', list: byPeriod(sides) }, { head: 'Del rival', list: byPeriod(sides, (e, { i }) => e.team !== i) }])}<p class="hint">Goles de todos los tiros, penaltis incluidos.</p></section></div>`;
}
