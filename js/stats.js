// Estadísticas de un partido: resumen, jugadores, campo y cronología.
import {
  ACTIONS, findPlayer, hasActivity, keeperOf, pct, playerOrder, score, shotZones, sortedEvents, spotZones, stats, teamName,
} from './model.js';
import { saveMatch } from './store.js';
import { shareMatch } from './share.js';
import { editEvent, editSettings } from './edit.js';
import { cap, capOf, eventRow, eventText, playerLabel } from './parts.js';
import { goalView, halfPool, mark, pool } from './pool.js';
import { esc, icon } from './ui.js';

const TABS = [['resumen', 'Resumen'], ['jugadores', 'Jugadores'], ['campo', 'Campo'], ['porteria', 'Portería'], ['acciones', 'Acciones']];
const MAPS = {
  shot: ['Tiros', (e) => ACTIONS[e.type].shot],
  foul: ['Expulsiones y penaltis hechos', (e) => ACTIONS[e.type].rel === 'won'],
  counter: ['Contrafaltas', (e) => e.type === 'counter'],
  loss: ['Balones perdidos', (e) => e.type === 'loss'],
  steal: ['Balones robados', (e) => e.type === 'steal'],
};

export function statsView(m, { render, go }) {
  let tab = 'resumen';
  let team = m.only ?? 0;
  let player = '';
  let map = 'shot';
  let zones = false;
  let picked = null;
  const commit = () => { saveMatch(m); render(); };
  const names = [teamName(m, 0), teamName(m, 1)];

  const key = (type, text) => `<span><svg viewBox="-1 -1 2 2" aria-hidden="true">${mark(type, 0, 0, 0.7)}</svg>${text}</span>`;
  const zonePick = () => `<div class="seg" role="group" aria-label="Forma de verlo"><button type="button" data-act="zones" data-v="" aria-pressed="${!zones}">Puntos</button><button type="button" data-act="zones" data-v="1" aria-pressed="${zones}">Zonas</button></div>`;
  const pickedLine = (ev) => `<p class="picked">${esc(eventText(m, ev))} <button type="button" class="link" data-act="edit" data-id="${ev.id}">Editar</button></p>`;
  const teamPick = () => `<div class="seg" role="group" aria-label="Equipo">${names.map((n, i) => `<button type="button" data-act="team" data-v="${i}" aria-pressed="${team === i}">${esc(n)}</button>`).join('')}</div>`;

  function summary(st) {
    const [a, b] = st.teams;
    const sum = (i, k) => [...st.keepers[i].values()].reduce((n, x) => n + x[k], 0);
    const saves = [sum(0, 'saves'), sum(1, 'saves')];
    const received = [saves[0] + sum(0, 'conceded'), saves[1] + sum(1, 'conceded')];
    const rows = [
      ['Goles', a.goals, b.goals], ['Tiros', a.shots, b.shots],
      ['Acierto en el tiro', pct(a.goals, a.shots), pct(b.goals, b.shots), a.shots ? a.goals / a.shots : 0, b.shots ? b.goals / b.shots : 0, 1],
      ['Paradas', saves[0], saves[1]],
      ['Acierto del portero', pct(saves[0], received[0]), pct(saves[1], received[1]), received[0] ? saves[0] / received[0] : 0, received[1] ? saves[1] / received[1] : 0, 1],
      ['Tiros al palo', a.post, b.post], ['Tiros fuera', a.out, b.out], ['Tiros bloqueados al rival', a.blocks, b.blocks],
      ['Goles de penalti', `${a.penGoals}/${a.penShots}`, `${b.penGoals}/${b.penShots}`, a.penGoals, b.penGoals],
      ['Expulsiones de 20 s', a.excl, b.excl], ['Penaltis hechos', a.penFoul, b.penFoul],
      ['Exp. definitivas', a.definitive, b.definitive],
      ['Balones robados', a.steal, b.steal], ['Balones perdidos', a.loss, b.loss], ['Contrafaltas', a.counter, b.counter],
    ];
    const bar = (v, max, side) => `<span class="bar-t ${side}"><i class="${side}" style="width:${max ? Math.round((100 * v) / max) : 0}%"></i></span>`;
    return `<section class="card"><h2>Goles por parte</h2><div class="scroll-x"><table class="tb"><thead><tr><th></th>${Array.from({ length: m.periods }, (_, i) => `<th>${i + 1}ª</th>`).join('')}<th>Total</th></tr></thead>
        <tbody>${[0, 1].map((i) => `<tr><th>${cap(i, '')}${esc(names[i])}</th>${Array.from({ length: m.periods }, (_, p) => `<td>${score(m, p + 1)[i]}</td>`).join('')}<td><b>${score(m)[i]}</b></td></tr>`).join('')}</tbody></table></div></section>
      <section class="card"><h2>Comparación</h2><div class="cmp"><div class="cmp-h"><span>${cap(0, '')}${esc(names[0])}</span><span>${esc(names[1])}${cap(1, '')}</span></div>
        ${rows.map(([l, va, vb, na = va, nb = vb, max = Math.max(na, nb)]) => `<div class="cmp-r"><b>${va}</b>${bar(na, max, 'a')}<span>${l}</span>${bar(nb, max, 'b')}<b>${vb}</b></div>`).join('')}</div>
        ${m.only === null ? '' : `<p class="hint">Solo se han tomado datos completos de ${esc(names[m.only])}.</p>`}</section>`;
  }

  function playersTab(st) {
    const cols = [
      ['Goles', (s) => s.goals], ['Tiros', (s) => s.shots], ['Acierto', (s) => pct(s.goals, s.shots)], ['Penaltis', (s) => (s.penShots ? `${s.penGoals}/${s.penShots}` : 0)],
      ['Se lo paran', (s) => s.saved], ['Se lo bloquean', (s) => s.blocked], ['Al palo', (s) => s.post], ['Fuera', (s) => s.out],
      ['Provoca exp.', (s) => s.exclWon], ['Provoca pen.', (s) => s.penWon], ['Pierde balón', (s) => s.loss], ['Contrafalta', (s) => s.counter],
      ['Roba balón', (s) => s.steal, 'first'], ['Bloquea', (s) => s.blocks], ['Expulsado', (s) => s.excl], ['Hace penalti', (s) => s.penFoul],
      ['Exp. definitiva', (s) => s.definitive, 'first'], ['Amarilla', (s) => s.yellow], ['Roja', (s) => s.red],
    ];
    const line = (head, s) => `<tr><th>${head}</th>${cols.map(([, f, first = '']) => { const v = f(s); return `<td class="${first} ${v === 0 || v === '–' ? 'z' : ''}">${v}</td>`; }).join('')}</tr>`;
    const list = playerOrder(m, team).filter((p) => p.name || hasActivity(st.players[team].get(p.id)));
    const ks = [...st.keepers[team]];
    return `${teamPick()}
      ${ks.length ? `<section class="card"><h2>Porteros</h2><div class="scroll-x"><table class="tb"><thead><tr><th></th><th>Paradas</th><th>Goles recibidos</th><th>Acierto</th><th>Penaltis parados</th></tr></thead><tbody>
        ${ks.map(([id, k]) => `<tr><th>${cap(team, findPlayer(m, team, id).cap, true)}${esc(findPlayer(m, team, id).name)}</th><td>${k.saves}</td><td>${k.conceded}</td><td><b>${pct(k.saves, k.saves + k.conceded)}</b></td><td>${k.penSaves}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
      <section class="card"><h2>Jugadores</h2>${list.length || hasActivity(st.unknown[team]) ? `<div class="scroll-x" data-scroll="players"><table class="tb sticky"><thead><tr class="groups-h"><th></th><th colspan="12">Ataque</th><th colspan="4" class="first">Defensa</th><th colspan="3" class="first">Sanciones</th></tr><tr><th></th>${cols.map(([l, , first = '']) => `<th class="${first}">${l}</th>`).join('')}</tr></thead><tbody>
        ${list.map((p) => line(`${capOf(m, team, p.id)}${esc(p.name)}`, st.players[team].get(p.id))).join('')}
        ${hasActivity(st.unknown[team]) ? line(`${cap(team, '?')}Sin número`, st.unknown[team]) : ''}
        ${line('Total', st.teams[team])}</tbody></table></div>` : '<p class="hint">Aún no hay acciones de este equipo.</p>'}
        <button type="button" class="ghost" data-act="players">${icon('pencil-simple')}Poner nombres, gorros y porteros</button></section>`;
  }

  function fieldTab() {
    const mine = m.events.filter((e) => e.team === team && MAPS[map][1](e) && (!player || e.player === player));
    const placed = mine.filter((e) => e.pos);
    const shots = map === 'shot';
    const goals = mine.filter((e) => ACTIONS[e.type].shot === 'goal').length;
    const label = (e) => eventText(m, e);
    const chosen = placed.find((e) => e.id === picked);
    return `<div class="filters">${teamPick()}
        <select name="player" aria-label="Jugador"><option value="">Todos los jugadores</option>${playerOrder(m, team).filter((p) => p.name || m.events.some((e) => e.team === team && e.player === p.id)).map((p) => `<option value="${p.id}" ${p.id === player ? 'selected' : ''}>${esc(playerLabel(m, team, p.id))}</option>`).join('')}</select>
        <select name="map" aria-label="Qué mostrar">${Object.entries(MAPS).map(([k, [l]]) => `<option value="${k}" ${k === map ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${shots ? zonePick() : ''}</div>
      <section class="card map">${shots ? `<p class="lead"><b>${goals}</b> ${goals === 1 ? 'gol' : 'goles'} de <b>${mine.length}</b> ${mine.length === 1 ? 'tiro' : 'tiros'} (${pct(goals, mine.length)})</p>` : `<p class="lead"><b>${mine.length}</b> en total</p>`}
        ${shots ? halfPool({ shots: placed, zones: zones ? shotZones(placed) : null, label }) : pool({ names, events: placed, label })}
        ${shots && !zones ? `<div class="legend">${key('goal', 'Gol')}${key('save', 'Parado')}${key('block', 'Bloqueado')}${key('post', 'Palo')}${key('out', 'Fuera')}</div>` : ''}
        ${chosen && !(shots && zones) ? pickedLine(chosen) : ''}
        <p class="hint">${zones && shots ? 'Goles y tiros por zona, dentro y fuera de los 6 metros. ' : placed.length ? 'Toca una marca para ver la jugada. ' : ''}${mine.length - placed.length ? `${mine.length - placed.length} sin sitio marcado${shots ? ' (los penaltis no lo piden)' : ''}.` : ''}</p></section>`;
  }

  // La portería que defiende el equipo elegido: qué para y por dónde le meten.
  function goalTab() {
    const against = m.events.filter((e) => e.team === 1 - team && ACTIONS[e.type].spot);
    const ids = [...new Set(against.map((e) => keeperOf(m, e)))].filter(Boolean);
    const mine = against.filter((e) => !player || keeperOf(m, e) === player);
    const placed = mine.filter((e) => e.spot);
    const saves = mine.filter((e) => ACTIONS[e.type].shot === 'save').length;
    const label = (e) => eventText(m, e);
    const chosen = !zones && placed.find((e) => e.id === picked);
    return `<div class="filters">${teamPick()}
        <select name="player" aria-label="Portero"><option value="">Todos los porteros</option>${ids.map((id) => `<option value="${id}" ${id === player ? 'selected' : ''}>${esc(playerLabel(m, team, id))}</option>`).join('')}</select>
        ${zonePick()}</div>
      <section class="card map"><h2>Portería de ${esc(names[team])}</h2><p class="lead"><b>${saves}</b> ${saves === 1 ? 'parada' : 'paradas'} de <b>${mine.length}</b> ${mine.length === 1 ? 'tiro' : 'tiros'} a puerta (${pct(saves, mine.length)})</p>
        ${goalView({ events: placed, zones: zones ? spotZones(placed) : null, label })}
        ${zones ? '' : `<div class="legend">${key('goal', 'Gol')}${key('save', 'Parado')}</div>`}
        ${chosen ? pickedLine(chosen) : ''}
        <p class="hint">Vista de frente, como la ve quien tira. ${zones ? 'Porcentaje de paradas en cada zona. ' : ''}${mine.length - placed.length ? `${mine.length - placed.length} sin sitio marcado.` : ''}</p></section>`;
  }

  function html() {
    const st = stats(m);
    const [a, b] = score(m);
    const body = { resumen: () => summary(st), jugadores: () => playersTab(st), campo: fieldTab, porteria: goalTab,
      acciones: () => `<section class="card"><h2>Todas las acciones</h2>${m.events.length ? `<ol class="log">${sortedEvents(m).map((e) => eventRow(m, e)).join('')}</ol>` : '<p class="hint">Aún no hay acciones.</p>'}</section>` }[tab]();
    return `<div class="page"><header class="bar">
        <button type="button" class="ghost sq" data-act="home" aria-label="Volver a los partidos">${icon('arrow-left')}</button>
        <div class="score"><span class="tn">${esc(names[0])}</span><b>${a}<i>-</i>${b}</b><span class="tn">${esc(names[1])}</span></div>
        <div class="tools"><button type="button" class="ghost sq" data-act="settings" aria-label="Ajustes del partido">${icon('gear-six')}</button>
        <button type="button" class="ghost" data-act="live">${icon('pencil-simple')}<span>Tomar datos</span></button>
        <button type="button" class="primary" data-act="share">${icon('share-network')}<span>Compartir partido</span></button></div></header>
      <nav class="tabs" aria-label="Secciones">${TABS.map(([k, l]) => `<button type="button" data-act="tab" data-v="${k}" aria-current="${tab === k}">${l}</button>`).join('')}</nav>
      <main class="stats ${tab}">${body}</main></div>`;
  }

  const acts = {
    home: () => go(''),
    live: () => { if (m.finished) { m.finished = false; saveMatch(m); } go(`p/${m.id}`); },
    share: () => shareMatch(m),
    players: () => go(`p/${m.id}/equipos`),
    settings: () => editSettings(m, () => { names[0] = teamName(m, 0); names[1] = teamName(m, 1); commit(); }),
    tab: (el) => { tab = el.dataset.v; player = ''; picked = null; render(); window.scrollTo(0, 0); },
    team: (el) => { team = Number(el.dataset.v); player = ''; picked = null; render(); },
    zones: (el) => { zones = Boolean(el.dataset.v); render(); },
    mark: (el) => { picked = el.dataset.id; render(); },
    edit: (el) => editEvent(m, m.events.find((x) => x.id === el.dataset.id), commit),
  };
  return {
    title: 'Estadísticas',
    html,
    act: (name, el) => acts[name]?.(el),
    change: (el) => { if (el.name === 'player') player = el.value; if (el.name === 'map') map = el.value; picked = null; render(); },
  };
}
