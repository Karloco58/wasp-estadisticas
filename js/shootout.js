// Tanda de penaltis: una fila por equipo y tres botones. Lo de aquí no suma en los datos del partido.
import { findPlayer, playerOrder, score, stopClock, teamName } from './model.js';
import { SHOTS, nextTeam, shootoutScore, shootoutWinner } from './rules.js';
import { saveMatch } from './store.js';
import { cap, playerLabel } from './parts.js';
import { esc, icon } from './ui.js';

const GLYPH = { goal: 'volleyball', save: 'hand-palm', out: 'x' };
const spoken = (m, s) => `${teamName(m, s.team)}, ${playerLabel(m, s.team, s.player)}: ${SHOTS[s.result].toLowerCase()}`;

/** Fila de lanzamientos de un equipo; `button` los hace tocables. */
function row(m, team, selected = null, button = false) {
  const shots = m.shootout.map((s, i) => ({ s, i })).filter((x) => x.s.team === team);
  return `<div class="pk-row"><span class="pk-name">${cap(team, '')}<b>${esc(teamName(m, team))}</b></span><div class="pk-shots">${shots.map(({ s, i }) => {
    const number = findPlayer(m, team, s.player)?.cap;
    const body = `${icon(GLYPH[s.result])}<small>${number ?? '?'}</small>`;
    return button ? `<button type="button" class="pk ${s.result}" data-act="pick" data-i="${i}" aria-pressed="${selected === i}" aria-label="Corregir: ${esc(spoken(m, s))}">${body}</button>`
      : `<span class="pk ${s.result}" role="img" aria-label="${esc(spoken(m, s))}">${body}</span>`;
  }).join('')}</div><b class="pk-total">${shootoutScore(m)[team]}</b></div>`;
}

/** Resumen de la tanda para las estadísticas. */
export function shootoutCard(m) {
  if (!m.shootout.length) return '';
  return `<section class="card"><h2>Tanda de penaltis</h2>${row(m, 0)}${row(m, 1)}
    <p class="hint">El número es el gorro de quien tira. No cuenta en los goles ni en los tiros de nadie.</p>
    <button type="button" class="ghost" data-act="shootout">${icon('pencil-simple')}Corregir la tanda</button></section>`;
}

export function shootoutView(m, { render, go }) {
  let first = m.only ?? 0;
  let picked = null; // lanzamiento que se está corrigiendo
  let player = '';
  const commit = () => { saveMatch(m); render(); };
  const tracked = (team) => m.only === null || m.only === team;

  function html() {
    const [a, b] = score(m);
    const shot = picked === null ? null : m.shootout[picked];
    const team = shot ? shot.team : nextTeam(m, first);
    const winner = shootoutWinner(m);
    const count = m.shootout.filter((s) => s.team === team).length + 1;
    const say = shot ? `Corregir: ${esc(teamName(m, team))}` : `Tira ${esc(teamName(m, team))} <span>${count}º penalti</span>`;
    const status = winner !== null ? `<p class="pk-win">Gana <b>${esc(teamName(m, winner))}</b> la tanda</p>` : a !== b ? '<p class="hint">Ojo: el partido no está empatado.</p>' : '';
    const known = tracked(team) ? playerOrder(m, team) : [];
    return `<div class="shootout"><header class="bar"><button type="button" class="ghost sq" data-act="back" aria-label="Volver al partido">${icon('arrow-left')}</button>
        <h1>Penaltis <small>${a}-${b} en el partido</small></h1>
        <button type="button" class="ghost sq" data-act="undo" ${m.shootout.length ? '' : 'disabled'} aria-label="Quitar el último penalti">${icon('arrow-counter-clockwise')}</button>
        <button type="button" class="${winner !== null ? 'primary' : 'ghost'}" data-act="finish">${icon('flag-checkered')}Terminar</button></header>
      <div class="pk-board">${row(m, 0, picked, true)}${row(m, 1, picked, true)}${status}</div>
      <section class="pk-now"><div class="msg"><p><b>${say}</b></p>
          ${shot ? `<div class="tools"><button type="button" class="danger" data-act="del">${icon('trash')}Borrar</button><button type="button" class="ghost" data-act="done">Listo</button></div>`
            : m.shootout.length ? '' : `<button type="button" class="ghost" data-act="swap">${icon('arrows-left-right')}Empieza el otro</button>`}</div>
        ${known.length ? `<div class="pk-caps" data-scroll="caps" role="group" aria-label="Quién tira">${known.map((p) => `<button type="button" data-act="who" data-id="${p.id}" aria-pressed="${(shot ? shot.player : player) === p.id}" aria-label="${esc(playerLabel(m, team, p.id))}"><b>${p.cap}</b>${p.name ? `<span>${esc(p.name)}</span>` : ''}</button>`).join('')}</div>` : ''}
        <div class="pk-res">${Object.entries({ goal: 'Gol', save: 'Lo paran', out: 'Lo falla' }).map(([k, l]) => `<button type="button" class="act ${k}" data-act="result" data-v="${k}" ${shot ? `aria-pressed="${shot.result === k}"` : ''}>${icon(GLYPH[k])}<span>${l}</span></button>`).join('')}</div></section></div>`;
  }

  const acts = {
    back: () => go(`p/${m.id}`),
    finish: () => { stopClock(m); m.finished = true; saveMatch(m); go(`p/${m.id}/datos`); },
    swap: () => { first = 1 - first; player = ''; render(); },
    undo: () => { m.shootout.pop(); picked = null; player = ''; commit(); },
    pick: (el) => { const i = Number(el.dataset.i); picked = picked === i ? null : i; render(); },
    done: () => { picked = null; render(); },
    del: () => { m.shootout.splice(picked, 1); picked = null; commit(); },
    who: (el) => {
      const { id } = el.dataset;
      if (picked === null) { player = player === id ? '' : id; render(); return; }
      const s = m.shootout[picked];
      s.player = s.player === id ? null : id;
      commit();
    },
    result: (el) => {
      if (picked === null) m.shootout.push({ team: nextTeam(m, first), player: player || null, result: el.dataset.v });
      else m.shootout[picked].result = el.dataset.v;
      navigator.vibrate?.(15);
      picked = null;
      player = '';
      commit();
    },
  };
  return { title: 'Penaltis', html, act: (name, el) => acts[name]?.(el) };
}
