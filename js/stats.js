// Estadísticas de un partido: resumen, jugadores, campo y cronología.
import {
  ACTIONS, fieldItems, findPlayer, fmtTime, hasActivity, keeperOf, onlyTeam, pct, playerOrder, score, sortedEvents, stats, teamName,
} from './model.js';
import { saveMatch } from './store.js';
import { shareMatch } from './share.js';
import { editEvent, editSettings } from './edit.js';
import { cap, capOf, eventRow, eventText, playerLabel } from './parts.js';
import { ENDS, advantages, byPeriod, fastGoals, powerGoals, powerOf } from './power.js';
import { POWER_NOTE, keeperTable, periodTable, powerTable, statsTable } from './tables.js';
import { fieldPanel, goalPanel, zonePick } from './pool.js';
import { shootoutCard } from './shootout.js';
import { rulesOf, shootoutText } from './rules.js';
import { esc, icon } from './ui.js';

const TABS = [['resumen', 'Resumen'], ['jugadores', 'Jugadores'], ['campo', 'Piscina'], ['porteria', 'Portería'], ['acciones', 'Acciones']];
export function statsView(m, { render, go }) {
  let tab = 'resumen';
  let team = m.only ?? 0;
  let player = '';
  let side = ''; // piscina: '', 'attack' o 'defence'
  let what = ''; // piscina: un solo tipo de acción
  let zones = false;
  let only = '';
  let picked = null;
  let each = false; // superioridades una a una
  const commit = () => { saveMatch(m); render(); };
  const names = [teamName(m, 0), teamName(m, 1)];

  const pickedLine = (ev) => `<p class="picked">${esc(eventText(m, ev))} <button type="button" class="link" data-act="edit" data-id="${ev.id}">Editar</button></p>`;
  const teamPick = () => (onlyTeam(m) !== null ? '' : `<div class="seg" role="group" aria-label="Equipo">${names.map((n, i) => `<button type="button" data-act="team" data-v="${i}" aria-pressed="${team === i}">${esc(n)}</button>`).join('')}</div>`);

  /** Resumen de un solo equipo: del rival no se apunta casi nada y compararlo engañaría. */
  function ownNumbers(st, i) {
    const s = st.teams[i];
    const k = [...st.keepers[i].values()].reduce((x, y) => ({ saves: x.saves + y.saves, conceded: x.conceded + y.conceded, penSaves: x.penSaves + y.penSaves }), { saves: 0, conceded: 0, penSaves: 0 });
    const groups = [
      ['Ataque', [['Goles', s.goals], ['Tiros', s.shots], ['Efectividad en el tiro', pct(s.goals, s.shots)], ['Goles de penalti', `${s.penGoals}/${s.penShots}`], ['Se los paran', s.saved], ['Se los bloquean', s.blocked], ['Al palo', s.post], ['Fuera', s.out], ['Goles de contraataque', s.fastGoals], ['Asistencias', s.assists],
        ['Expulsiones provocadas', s.exclWon], ['Penaltis provocados', s.penWon], ['Balones perdidos', s.loss], ['Contrafaltas', s.counter]]],
      ['Defensa', [['Balones robados', s.steal], ['Tiros bloqueados', s.blocks], ['Contrafaltas provocadas', s.counterWon], [`Expulsiones de ${rulesOf(m).exclusion} s`, s.excl], ['Penaltis hechos', s.penFoul], ['Exp. definitivas', s.definitive]]],
      ['Portería', [['Paradas', k.saves], ['Goles recibidos', k.conceded], ['De contraataque', fastGoals([{ m, i }])[1]], ['% de paradas', pct(k.saves, k.saves + k.conceded)], ['Penaltis parados', k.penSaves]]],
    ];
    const table = ([title, rows]) => `<h2>${title}</h2><table class="tb own"><tbody>${rows.map(([l, v]) => `<tr><th>${l}</th><td class="${v === 0 || v === '–' ? 'z' : ''}">${v}</td></tr>`).join('')}</tbody></table>`;
    return `<div class="duo"><section class="card">${table(groups[0])}</section><section class="card">${table(groups[1])}${table(groups[2])}</section></div>`;
  }

  function powerCard() {
    const list = advantages(m);
    const own = onlyTeam(m);
    const { up, down } = powerOf([{ m, i: own ?? 0 }]);
    const kind = (x) => (own === null ? names[x.up] : x.up === own ? 'Con uno más' : 'Con uno menos');
    return `<section class="card"><h2>${own === null ? 'Superioridades' : 'Superioridad e inferioridad'}</h2>
      ${list.length ? `${powerTable(own === null ? [[esc(names[0]), up], [esc(names[1]), down]] : [['Con uno más', up], ['Con uno menos', down]])}
      <p class="hint">${own === null ? '' : 'Con uno menos, los goles son los que recibís. '}${POWER_NOTE}</p>
      <button type="button" class="ghost" data-act="each" aria-expanded="${each}">${icon('pencil-simple')}${each ? 'Ocultar la lista' : 'Ver y corregir una a una'}</button>
      ${each ? `<ul class="linkers powers">${list.map((x) => `<li><button type="button" class="ev" data-act="edit" data-id="${x.ev.id}"><span class="ev-t">${x.ev.period}ª ${fmtTime(x.ev.t)}</span><span class="ev-l">${esc(kind(x))}</span><b>${ENDS[x.end]}</b>${x.manual ? '<small>corregida</small>' : ''}</button></li>`).join('')}</ul>` : ''}`
      : '<p class="hint">Saldrán aquí cuando haya expulsiones apuntadas.</p>'}</section>`;
  }

  function summary(st) {
    const [a, b] = st.teams;
    const sum = (i, k) => [...st.keepers[i].values()].reduce((n, x) => n + x[k], 0);
    const saves = [sum(0, 'saves'), sum(1, 'saves')];
    const received = [saves[0] + sum(0, 'conceded'), saves[1] + sum(1, 'conceded')];
    const rows = [
      ['Goles', a.goals, b.goals], ['Tiros', a.shots, b.shots],
      ['Efectividad en el tiro', pct(a.goals, a.shots), pct(b.goals, b.shots), a.shots ? a.goals / a.shots : 0, b.shots ? b.goals / b.shots : 0, 1],
      ['Paradas', saves[0], saves[1]],
      ['% de paradas', pct(saves[0], received[0]), pct(saves[1], received[1]), received[0] ? saves[0] / received[0] : 0, received[1] ? saves[1] / received[1] : 0, 1],
      ['Tiros al palo', a.post, b.post], ['Tiros fuera', a.out, b.out], ['Tiros bloqueados al rival', a.blocks, b.blocks],
      ['Goles de penalti', `${a.penGoals}/${a.penShots}`, `${b.penGoals}/${b.penShots}`, a.penGoals, b.penGoals], ['Goles de contraataque', a.fastGoals, b.fastGoals], ['Asistencias', a.assists, b.assists],
      [`Expulsiones de ${rulesOf(m).exclusion} s`, a.excl, b.excl], ['Penaltis hechos', a.penFoul, b.penFoul],
      ['Exp. definitivas', a.definitive, b.definitive],
      ['Balones robados', a.steal, b.steal], ['Contrafaltas provocadas', a.counterWon, b.counterWon], ['Balones perdidos', a.loss, b.loss], ['Contrafaltas', a.counter, b.counter],
    ];
    const shown = onlyTeam(m) === null ? [0, 1] : [onlyTeam(m)];
    const bar = (v, max, side) => `<span class="bar-t ${side}"><i class="${side}" style="width:${max ? Math.round((100 * v) / max) : 0}%"></i></span>`;
    return `<section class="card"><h2>Goles por parte</h2><div class="scroll-x"><table class="tb"><thead><tr><th></th>${Array.from({ length: m.periods }, (_, i) => `<th>${i + 1}ª</th>`).join('')}<th>Total</th></tr></thead>
        <tbody>${[0, 1].map((i) => `<tr><th>${cap(i, '')}${esc(names[i])}</th>${Array.from({ length: m.periods }, (_, p) => `<td>${score(m, p + 1)[i]}</td>`).join('')}<td><b>${score(m)[i]}</b></td></tr>`).join('')}</tbody></table></div>
        <h2 class="next">Efectividad por parte</h2>${periodTable(shown.map((i) => ({ head: `${cap(i, '')}${esc(names[i])}`, list: byPeriod([{ m, i }]) })))}</section>
      ${shootoutCard(m)}${powerCard()}${onlyTeam(m) !== null ? ownNumbers(st, onlyTeam(m)) : `<section class="card"><h2>Comparación</h2><div class="cmp"><div class="cmp-h"><span>${cap(0, '')}${esc(names[0])}</span><span>${esc(names[1])}${cap(1, '')}</span></div>
        ${rows.map(([l, va, vb, na = va, nb = vb, max = Math.max(na, nb)]) => `<div class="cmp-r"><b>${va}</b>${bar(na, max, 'a')}<span>${l}</span>${bar(nb, max, 'b')}<b>${vb}</b></div>`).join('')}</div>
        ${m.only === null ? '' : `<p class="hint">Solo se han tomado datos completos de ${esc(names[m.only])}.</p>`}</section>`}`;
  }

  function playersTab(st) {
    const list = playerOrder(m, team).filter((p) => p.name || hasActivity(st.players[team].get(p.id)));
    const ks = [...st.keepers[team]];
    return `${teamPick()}
      ${ks.length ? `<section class="card"><h2>Porteros</h2>${keeperTable(ks.map(([id, k]) => ({ head: `${cap(team, findPlayer(m, team, id).cap, true)}${esc(findPlayer(m, team, id).name)}`, k })))}</section>` : ''}
      <section class="card"><h2>Jugadores</h2>${list.length || hasActivity(st.unknown[team]) ? statsTable([
        ...list.map((p) => ({ head: `${capOf(m, team, p.id)}${esc(p.name)}`, s: st.players[team].get(p.id) })),
        ...(hasActivity(st.unknown[team]) ? [{ head: `${cap(team, '?')}Sin número`, s: st.unknown[team] }] : []),
        { head: 'Total', s: st.teams[team] },
      ]) : '<p class="hint">Aún no hay acciones de este equipo.</p>'}
        <button type="button" class="ghost" data-act="players">${icon('pencil-simple')}Poner nombres, gorros y porteros</button></section>`;
  }

  function fieldTab() {
    const items = fieldItems(m, team, player || null);
    const active = new Set(fieldItems(m, team).flatMap(({ ev }) => (ev.team === team ? ev.player : [ev.rel, ACTIONS[ev.type].spot && keeperOf(m, ev)])));
    return `<div class="filters">${teamPick()}
        <select name="player" aria-label="Jugador"><option value="">Todos los jugadores</option>${playerOrder(m, team).filter((p) => p.name || active.has(p.id)).map((p) => `<option value="${p.id}" ${p.id === player ? 'selected' : ''}>${esc(playerLabel(m, team, p.id))}</option>`).join('')}</select></div>
      <section class="card map">${fieldPanel({ items, side, what, zones, picked, label: (it) => eventText(m, it.ev), note: (it) => pickedLine(it.ev) })}</section>`;
  }

  // La portería que defiende el equipo elegido: qué para y por dónde le meten.
  function goalTab() {
    const against = m.events.filter((e) => e.team === 1 - team && ACTIONS[e.type].spot);
    const ids = [...new Set(against.map((e) => keeperOf(m, e)))].filter(Boolean);
    const mine = against.filter((e) => !player || keeperOf(m, e) === player);
    const placed = mine.filter((e) => e.spot);
    const saves = mine.filter((e) => ACTIONS[e.type].shot === 'save').length;
    const label = (e) => eventText(m, e);
    return `<div class="filters">${teamPick()}
        <select name="player" aria-label="Portero"><option value="">Todos los porteros</option>${ids.map((id) => `<option value="${id}" ${id === player ? 'selected' : ''}>${esc(playerLabel(m, team, id))}</option>`).join('')}</select>
        ${zonePick(zones)}</div>
      <section class="card map"><h2>Portería de ${esc(names[team])}</h2><p class="lead"><b>${saves}</b> ${saves === 1 ? 'parada' : 'paradas'} de <b>${mine.length}</b> ${mine.length === 1 ? 'tiro' : 'tiros'} a puerta (${pct(saves, mine.length)})</p>
        ${goalPanel({ events: placed, zones, only, picked, label, note: pickedLine })}
        <p class="hint">Vista de frente, como la ve quien tira. ${mine.length - placed.length ? `${mine.length - placed.length} sin sitio marcado.` : ''}</p></section>`;
  }

  function log() {
    const power = powerGoals(m, onlyTeam(m));
    return `<ol class="log">${sortedEvents(m).map((e) => eventRow(m, e, power.get(e))).join('')}</ol>`;
  }

  function html() {
    const st = stats(m);
    team = onlyTeam(m) ?? team;
    const [a, b] = score(m);
    const body = { resumen: () => summary(st), jugadores: () => playersTab(st), campo: fieldTab, porteria: goalTab,
      acciones: () => `<section class="card"><h2>Todas las acciones</h2>${m.events.length ? log() : '<p class="hint">Aún no hay acciones.</p>'}</section>` }[tab]();
    return `<div class="page"><header class="bar">
        <button type="button" class="ghost sq" data-act="home" aria-label="Volver a los partidos">${icon('arrow-left')}</button>
        <div class="score"><span class="tn">${esc(names[0])}</span><b>${a}<i>-</i>${b}${m.shootout.length ? `<small class="pens">${shootoutText(m)}</small>` : ''}</b><span class="tn">${esc(names[1])}</span></div>
        <div class="tools"><button type="button" class="ghost sq" data-act="settings" aria-label="Ajustes del partido">${icon('gear-six')}</button>
        <button type="button" class="ghost" data-act="live">${icon('pencil-simple')}<span>Tomar datos</span></button>
        <button type="button" class="primary" data-act="share">${icon('share-network')}<span>Compartir partido</span></button></div></header>
      <nav class="tabs" aria-label="Secciones">${TABS.map(([k, l]) => `<button type="button" data-act="tab" data-v="${k}" aria-current="${tab === k}">${l}</button>`).join('')}</nav>
      <main class="stats ${tab}">${body}</main></div>`;
  }

  const acts = {
    home: () => go(''),
    live: () => go(`p/${m.id}`),
    shootout: () => go(`p/${m.id}/penaltis`),
    share: () => shareMatch(m),
    players: () => go(`p/${m.id}/equipos`),
    settings: () => editSettings(m, () => { names[0] = teamName(m, 0); names[1] = teamName(m, 1); commit(); }),
    tab: (el) => { tab = el.dataset.v; player = ''; picked = null; render(); window.scrollTo(0, 0); },
    team: (el) => { team = Number(el.dataset.v); player = ''; picked = null; render(); },
    each: () => { each = !each; render(); },
    zones: (el) => { zones = Boolean(el.dataset.v); render(); },
    side: (el) => { side = el.dataset.v; what = ''; picked = null; render(); },
    only: (el) => { only = el.dataset.v; render(); },
    mark: (el) => { picked = el.dataset.id; render(); },
    edit: (el) => editEvent(m, m.events.find((x) => x.id === el.dataset.id), commit),
  };
  return {
    title: 'Estadísticas',
    html,
    act: (name, el) => acts[name]?.(el),
    change: (el) => { if (el.name === 'player') player = el.value; if (el.name === 'what') what = el.value; picked = null; render(); },
  };
}
