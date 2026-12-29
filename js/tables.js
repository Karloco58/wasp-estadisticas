// Tabla de estadísticas por jugador, la misma en un partido y en el total del equipo.
import { pct } from './model.js';

const COLS = [
  ['Goles', (s) => s.goals], ['Tiros', (s) => s.shots], ['Efectividad', (s) => pct(s.goals, s.shots)], ['Penaltis', (s) => (s.penShots ? `${s.penGoals}/${s.penShots}` : 0)],
  ['Se lo paran', (s) => s.saved], ['Se lo bloquean', (s) => s.blocked], ['Al palo', (s) => s.post], ['Fuera', (s) => s.out],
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
    <tr class="groups-h"><th></th>${leads.map(() => '<th></th>').join('')}<th colspan="12">Ataque</th><th colspan="5" class="first">Defensa</th><th colspan="3" class="first">Sanciones</th></tr>
    <tr><th></th>${leads.map((l) => `<th>${l}</th>`).join('')}${COLS.map(([l, , first = '']) => `<th class="${first}">${l}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(({ head, s, lead = [] }) => `<tr><th>${head}</th>${lead.map((v) => `<td>${v}</td>`).join('')}${COLS.map(([, f, first = '']) => { const v = f(s); return `<td class="${first} ${zero(v)}">${v}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function keeperTable(rows) {
  return `<div class="scroll-x"><table class="tb"><thead><tr><th></th><th>Paradas</th><th>Goles recibidos</th><th>% de paradas</th><th>Penaltis parados</th></tr></thead><tbody>
    ${rows.map(({ head, k }) => `<tr><th>${head}</th><td>${k.saves}</td><td>${k.conceded}</td><td><b>${pct(k.saves, k.saves + k.conceded)}</b></td><td>${k.penSaves}</td></tr>`).join('')}</tbody></table></div>`;
}
