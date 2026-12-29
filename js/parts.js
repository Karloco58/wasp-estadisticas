// Piezas de pantalla que se repiten.
import { ACTIONS, SPOT_NAMES, findPlayer, fmtTime, keeperAt, keeperOf, spotZone, teamName } from './model.js';
import { actionLabel } from './rules.js';
import { esc, icon } from './ui.js';

/** Gorro: blanco el equipo A, azul el B y rojo el portero, como en el agua. */
export const cap = (team, text, keeper = false, extra = '') => `<span class="cap ${keeper ? 'gk' : team ? 'b' : 'a'} ${extra}">${esc(text)}</span>`;

export function capOf(m, team, id, ev = null) {
  const p = id && findPlayer(m, team, id);
  if (!p) return cap(team, '?');
  return cap(team, p.cap, ev && keeperAt(m, team, ev.period, ev.t) === id);
}
export function playerLabel(m, team, id) {
  const p = id && findPlayer(m, team, id);
  if (!p) return 'Sin número';
  return p.name ? `${p.cap} ${p.name}` : `Nº ${p.cap}`;
}
export function eventText(m, ev) {
  const a = ACTIONS[ev.type];
  // De un rival que no se sigue nunca se sabe el gorro: no hace falta repetirlo.
  const who = a.team || (!ev.player && m.only === 1 - ev.team) ? teamName(m, ev.team) : `${teamName(m, ev.team)}, ${playerLabel(m, ev.team, ev.player)}`;
  let text = `${ev.period}ª ${fmtTime(ev.t)} · ${actionLabel(m, ev.type)} · ${who}`;
  if (a.rel && ev.rel) text += `. ${a.rel === 'block' ? 'Lo bloquea' : 'La provoca'} ${playerLabel(m, 1 - ev.team, ev.rel)}`;
  if (a.shot === 'save') text += `. Portero: ${playerLabel(m, 1 - ev.team, keeperOf(m, ev))}`;
  if (ev.fast) text += '. De contraataque';
  if (ev.assist) text += `. Asistencia de ${playerLabel(m, ev.team, ev.assist)}`;
  if (ev.spot) text += `. Va ${SPOT_NAMES[spotZone(ev.spot)]}`;
  return text;
}

/** `power`: 'superioridad' o 'inferioridad' si el gol llega así (powerGoals). */
export function eventRow(m, ev, power = '') {
  const a = ACTIONS[ev.type];
  let extra = '';
  if (a.rel && ev.rel) extra = `<small>${a.rel === 'block' ? 'bloquea' : 'provoca'}</small>${capOf(m, 1 - ev.team, ev.rel, ev)}`;
  else if (a.shot === 'save') extra = `<small>para</small>${capOf(m, 1 - ev.team, keeperOf(m, ev), ev)}`;
  if (ev.assist) extra = `<small>pase</small>${capOf(m, ev.team, ev.assist, ev)}`;
  return `<li><button type="button" class="ev ${a.tone}" data-act="edit" data-id="${ev.id}" aria-label="Editar: ${esc(eventText(m, ev))}${power ? `. Gol en ${power}` : ''}">
    <span class="ev-t">${ev.period}ª ${fmtTime(ev.t)}</span>
    ${a.team ? cap(ev.team, '') : capOf(m, ev.team, ev.player, ev)}
    <span class="ev-l">${icon(a.icon)}<span>${esc(a.short || a.label)}${ev.fast || power ? ` <em class="how">${[power && `<b>${power}</b>`, ev.fast && 'contraataque'].filter(Boolean).join(', ')}</em>` : ''}${ev.note ? ` <em>${esc(ev.note)}</em>` : ''}</span></span>
    <span class="ev-x">${extra}${ev.pos ? icon('map-pin') : ''}</span></button></li>`;
}
