// Equipo guardado y ficha de cada jugador, sumando todos sus partidos.
import { ACTIONS, MAX_CAPS, fieldItems, keeperOf, pct, score, teamName } from './model.js';
import { addPerson, careers, norm, person, shotsOf, sidesOf, sortedPeople, sum } from './squad.js';
import { deleteTeam, listMatches, saveTeam } from './store.js';
import { trainingCard } from './coach.js';
import { pairSheet, renamePerson } from './pair.js';
import { cap, eventText } from './parts.js';
import { MANY_SHOTS, fieldPanel, goalPanel, zonePick } from './pool.js';
import { keeperTable, periodTable, statsTable, teamCards } from './tables.js';
import { byPeriod } from './power.js';
import { openPlayerReport, reportMenu } from './report-view.js';
import { shootoutScore } from './rules.js';
import { esc, icon, sheet, toast } from './ui.js';

const day = (ms, year = true) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
const rival = ({ m, i }) => teamName(m, 1 - i);
const result = ({ m, i }) => { const r = score(m); const p = shootoutScore(m); return `${r[i]}-${r[1 - i]}${m.shootout.length ? ` (${p[i]}-${p[1 - i]} pen.)` : ''}`; };

// Partidos que se han quitado del recuento, por equipo. Vale para el equipo y sus fichas.
const excluded = new Map();
const isIn = (team, side) => !excluded.get(team.id)?.has(side.m.id);

const filterButton = (team, sides) => {
  const n = sides.filter((s) => isIn(team, s)).length;
  return `<button type="button" class="ghost" data-act="filter">${icon('list-bullets')}${n === sides.length ? `Todos los partidos (${n})` : `${n} de ${sides.length} partidos`}</button>`;
};
function filterSheet(team, sides, done) {
  const out = new Set(excluded.get(team.id));
  const s = sheet({
    title: 'Qué partidos cuentan',
    onClose: () => { excluded.set(team.id, out); done(); },
    render: () => `<div class="row"><button type="button" class="ghost" data-act="all">Todos</button><button type="button" class="ghost" data-act="none">Ninguno</button></div>
      ${[...sides].reverse().map((x) => `<label class="check"><input type="checkbox" data-id="${x.m.id}" ${out.has(x.m.id) ? '' : 'checked'}><span>${day(x.m.createdAt)} · ${esc(rival(x))} · ${result(x)}</span></label>`).join('')}
      <div class="row end"><button type="button" class="primary" data-act="close">${icon('check')}Listo</button></div>`,
    change: (el) => { if (el.checked) out.delete(el.dataset.id); else out.add(el.dataset.id); },
    act: (name) => { out.clear(); if (name === 'none') sides.forEach((x) => out.add(x.m.id)); s.paint(); },
  });
}

/* ---------- Equipo ---------- */

export function teamView(team, { render, go }) {
  let tab = team.players.length ? 'totales' : 'plantilla';
  let matches;
  let sides;
  const load = () => { matches = listMatches(); sides = sidesOf(team, matches); };
  load();
  const refresh = () => { load(); render(); };

  function totals() {
    const by = careers(team, sides.filter((s) => isIn(team, s)));
    const rows = sortedPeople(team).map((p) => ({ p, list: by.get(p.id) })).filter((r) => r.list.length).map((r) => ({ ...r, ...sum(r.list) }));
    if (!rows.length) return `${sides.length ? `<div class="filters">${filterButton(team, sides)}</div>` : ''}<section class="card"><p class="hint">Aún no hay acciones apuntadas de este equipo. Elígelo al crear un partido, o añade partidos ya guardados en la pestaña «Partidos».</p></section>`;
    const name = (p) => `<button type="button" class="link" data-act="player" data-id="${p.id}">${esc(p.name)}</button>`;
    const ks = rows.filter((r) => r.k.saves + r.k.conceded);
    return `<div class="filters">${filterButton(team, sides)}<button type="button" class="ghost" data-act="report">${icon('download-simple')}PDF y Excel</button></div>
      <section class="card"><h2>Jugadores</h2>${statsTable([...rows.map((r) => ({ head: name(r.p), lead: [r.list.length], s: r.s })), { head: 'Total', lead: [''], s: sum(rows).s }], ['Partidos'])}
        <p class="hint">Toca un nombre para ver su ficha. Cuentan los partidos en los que tiene alguna acción apuntada. Lo apuntado con «?» no sale aquí.</p></section>
      ${ks.length ? `<section class="card"><h2>Porteros</h2>${keeperTable(ks.map((r) => ({ head: name(r.p), k: r.k })))}</section>` : ''}
      ${teamCards(sides.filter((x) => isIn(team, x)))}`;
  }

  function matchList() {
    const loose = matches.flatMap((m) => [0, 1].map((i) => ({ m, i }))).filter(({ m, i }) => m.teams[i].ref !== team.id && !sides.some((s) => s.m.id === m.id));
    const same = loose.filter(({ m, i }) => norm(m.teams[i].name) === norm(team.name));
    const others = loose.filter((x) => !same.includes(x));
    return `${same.length ? `<section class="card"><h2>¿Son de este equipo?</h2><p class="hint">Se llaman igual, pero falta decir quién es quién para sumar sus datos.</p><ul class="linkers">${same.map(({ m, i }) => `<li><span>${day(m.createdAt)} · contra ${esc(teamName(m, 1 - i))}</span><button type="button" class="primary" data-act="link" data-id="${m.id}" data-i="${i}">Añadir</button></li>`).join('')}</ul></section>` : ''}
      <section class="card"><h2>Partidos del equipo</h2>${sides.length ? `<ul class="linkers">${[...sides].reverse().map((s) => `<li><button type="button" class="match" data-act="match" data-id="${s.m.id}"><span class="mt">${esc(rival(s))}</span><b>${result(s)}</b><small>${day(s.m.createdAt)}</small></button></li>`).join('')}</ul>` : '<p class="hint">Todavía ninguno.</p>'}
      ${others.length ? `<label class="add-other">Añadir otro partido guardado<select name="other"><option value="">Elige partido y equipo…</option>${others.map(({ m, i }) => `<option value="${m.id}:${i}">${day(m.createdAt)}: ${esc(teamName(m, i))} (contra ${esc(teamName(m, 1 - i))})</option>`).join('')}</select></label>` : ''}</section>`;
  }

  function squad() {
    return `<section class="card"><h2>Plantilla</h2><p class="hint">El número es el que saldrá en el próximo partido. Quita la marca de «Juega» a quien ya no esté: conserva sus estadísticas.</p>
      <ul class="players">${sortedPeople(team).map((p) => `<li><input class="num" type="number" min="0" max="99" data-f="cap" data-id="${p.id}" value="${p.cap}" aria-label="Número de ${esc(p.name)}">
        <input data-f="name" data-id="${p.id}" value="${esc(p.name)}" maxlength="40" aria-label="Nombre" autocomplete="off">
        <label class="plays"><input type="checkbox" data-f="out" data-id="${p.id}" ${p.out ? '' : 'checked'}>Juega</label>
        <button type="button" class="ghost sq" data-act="remove" data-id="${p.id}" aria-label="Quitar a ${esc(p.name)}">${icon('trash')}</button></li>`).join('')}</ul>
      <form class="add-person"><input class="num" type="number" name="cap" min="0" max="99" placeholder="Nº" aria-label="Número"><input name="name" maxlength="40" placeholder="Jugador nuevo" aria-label="Nombre" autocomplete="off"><button type="button" class="primary" data-act="add">${icon('plus')}Añadir</button></form></section>
      <section class="card"><h2>Equipo</h2><label>Nombre<input data-f="team" value="${esc(team.name)}" maxlength="40" autocomplete="off"></label>
        <div class="row"><button type="button" class="danger" data-act="delete">${icon('trash')}Borrar equipo</button></div><p class="hint">Los partidos no se borran.</p></section>`;
  }

  const html = () => `<div class="page"><header class="bar"><button type="button" class="ghost sq" data-act="home" aria-label="Volver">${icon('arrow-left')}</button><h1>${esc(team.name)}</h1></header>
    <nav class="tabs" aria-label="Secciones">${[['totales', 'Estadísticas'], ['partidos', 'Partidos'], ['plantilla', 'Plantilla']].map(([k, l]) => `<button type="button" data-act="tab" data-v="${k}" aria-current="${tab === k}">${l}</button>`).join('')}</nav>
    <main class="stats">${{ totales: totals, partidos: matchList, plantilla: squad }[tab]()}</main></div>`;

  const link = (id, i) => pairSheet(team, matches.find((m) => m.id === id), i, () => { refresh(); toast('Partido añadido al equipo'); });
  const acts = {
    home: () => go(''),
    tab: (el) => { tab = el.dataset.v; refresh(); },
    player: (el) => go(`e/${team.id}/${el.dataset.id}`),
    match: (el) => go(`p/${el.dataset.id}/datos`),
    filter: () => filterSheet(team, sides, render),
    report: () => reportMenu(team, sides.filter((x) => isIn(team, x))),
    link: (el) => link(el.dataset.id, Number(el.dataset.i)),
    add: () => {
      const form = document.querySelector('.add-person');
      const name = form.elements.name.value.trim();
      const n = Number(form.elements.cap.value);
      if (!name) { toast('Escribe el nombre.'); return; }
      if (team.players.some((p) => norm(p.name) === norm(name))) { toast(`${name} ya está en el equipo.`); return; }
      const used = new Set(team.players.filter((p) => !p.out).map((p) => p.cap));
      let c = 1;
      while (used.has(c) && c < MAX_CAPS) c++;
      addPerson(team, name, form.elements.cap.value === '' || !(n >= 0 && n <= 99) ? c : Math.round(n));
      saveTeam(team);
      render();
      document.querySelector('.add-person').elements.name.focus();
    },
    remove: (el) => {
      const p = person(team, el.dataset.id);
      if (sides.some(({ m, i }) => m.teams[i].players.some((x) => x.ref === p.id))) { toast(`${p.name} sale en algún partido. Quítale la marca de «Juega».`); return; }
      team.players = team.players.filter((x) => x !== p);
      saveTeam(team);
      render();
      toast(`${p.name} ya no está en el equipo`, { label: 'Recuperar', run: () => { team.players.push(p); saveTeam(team); render(); } });
    },
    delete: () => {
      deleteTeam(team.id);
      go('');
      setTimeout(() => toast(`${team.name} borrado`, { label: 'Recuperar', run: () => { saveTeam(team); go(`e/${team.id}`); } }), 100);
    },
  };
  function change(el) {
    if (el.name === 'other' && el.value) { const [id, i] = el.value.split(':'); el.value = ''; link(id, Number(i)); return; }
    const { f, id } = el.dataset;
    if (!f) return;
    const p = person(team, id);
    const v = el.value.trim();
    if (f === 'team') { if (v) team.name = v; else el.value = team.name; }
    if (f === 'name') {
      if (!v) el.value = p.name;
      else if (team.players.some((x) => x !== p && norm(x.name) === norm(v))) { toast(`${v} ya está en el equipo.`); el.value = p.name; } else renamePerson(team, id, v);
    }
    if (f === 'cap') { const n = Math.round(Number(v)); if (v !== '' && n >= 0 && n <= 99) p.cap = n; el.value = p.cap; }
    if (f === 'out') p.out = !el.checked;
    saveTeam(team);
  }
  return { title: team.name, html, change, act: (name, el) => acts[name]?.(el) };
}

/* ---------- Ficha de jugador ---------- */

const METRICS = {
  goals: ['Goles', (r) => r.s.goals], shots: ['Tiros', (r) => r.s.shots], rate: ['Efectividad en el tiro (%)', (r) => (r.s.shots ? Math.round((100 * r.s.goals) / r.s.shots) : null)],
  assists: ['Asistencias', (r) => r.s.assists], fastGoals: ['Goles de contraataque', (r) => r.s.fastGoals],
  exclWon: ['Expulsiones provocadas', (r) => r.s.exclWon], penWon: ['Penaltis provocados', (r) => r.s.penWon], loss: ['Balones perdidos', (r) => r.s.loss], counter: ['Contrafaltas', (r) => r.s.counter],
  steal: ['Balones robados', (r) => r.s.steal], counterWon: ['Contrafaltas provocadas', (r) => r.s.counterWon], blocks: ['Tiros bloqueados', (r) => r.s.blocks], excl: ['Veces expulsado', (r) => r.s.excl], penFoul: ['Penaltis hechos', (r) => r.s.penFoul],
  saves: ['Paradas', (r) => r.k.saves, true], conceded: ['Goles recibidos', (r) => r.k.conceded, true],
  saveRate: ['% de paradas', (r) => (r.k.saves + r.k.conceded ? Math.round((100 * r.k.saves) / (r.k.saves + r.k.conceded)) : null), true],
};

export function playerView(team, id, { render, go }) {
  const p = person(team, id);
  const sides = sidesOf(team, listMatches());
  let metric = null;
  let chosenZones = null; // sin elegir: según cuántos tiros haya
  let only = '';
  let side = '';
  let what = '';
  let picked = null;


  function chart(rows, isKeeper) {
    const [name, f] = METRICS[metric];
    const max = Math.max(1, ...rows.map((r) => f(r) ?? 0));
    return `<section class="card"><h2>Evolución</h2><select name="metric" aria-label="Qué dato ver">${Object.entries(METRICS).filter(([, x]) => !x[2] || isKeeper).map(([k, [l]]) => `<option value="${k}" ${k === metric ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div class="evo" role="img" aria-label="${name} en cada partido. Los datos están en la tabla de abajo.">${rows.map((r) => { const v = f(r); return `<div title="${day(r.m.createdAt)}, contra ${esc(rival(r))}: ${v ?? 'sin datos'}"><b>${v ?? '–'}</b><i style="height:${Math.round((110 * (v ?? 0)) / max)}px"></i><span>${day(r.m.createdAt, false)}<br>${esc(rival(r))}</span></div>`; }).join('')}</div></section>`;
  }

  function html() {
    const rows = careers(team, sides.filter((s) => isIn(team, s))).get(id);
    const { s, k } = sum(rows);
    const n = rows.length;
    const received = k.saves + k.conceded;
    metric ??= received ? 'saves' : 'goals';
    const avg = (v) => (n ? (v / n).toLocaleString('es-ES', { maximumFractionDigits: 1 }) : '–');
    const facts = [['Goles', s.goals], ['Tiros', s.shots], ['Goles de contraataque', s.fastGoals], ['Asistencias', s.assists], ['Expulsiones provocadas', s.exclWon], ['Penaltis provocados', s.penWon], ['Balones perdidos', s.loss], ['Contrafaltas', s.counter],
      ['Balones robados', s.steal], ['Contrafaltas provocadas', s.counterWon], ['Tiros bloqueados', s.blocks], ['Veces expulsado', s.excl], ['Penaltis hechos', s.penFoul], ...(received ? [['Paradas', k.saves], ['Goles recibidos', k.conceded]] : [])];
    // Para saber de qué partido es cada marca.
    const from = new Map();
    const shots = rows.flatMap((r) => shotsOf(r).map((e) => { from.set(e, r.m); return e; }));
    const against = rows.flatMap((r) => r.m.events.filter((e) => e.team === 1 - r.i && ACTIONS[e.type].spot && keeperOf(r.m, e) === r.player.id).map((e) => { from.set(e, r.m); return e; }));
    const label = (e) => `${day(from.get(e).createdAt)} · ${eventText(from.get(e), e)}`;
    const placed = shots.filter((e) => e.pos);
    const aimed = shots.filter((e) => e.spot);
    const stopped = against.filter((e) => e.spot);
    const zones = chosenZones ?? Math.max(stopped.length, placed.length, aimed.length) > MANY_SHOTS;
    const line = (e) => `<p class="picked">${esc(label(e))}</p>`;
    const items = rows.flatMap((r) => fieldItems(r.m, r.i, r.player.id));
    const itemLabel = ({ ev, m }) => `${day(m.createdAt)} · ${eventText(m, ev)}`;
    const caps = [...new Set(rows.map((r) => r.player.cap))].sort((a, b) => a - b);
    return `<div class="page"><header class="bar"><button type="button" class="ghost sq" data-act="back" aria-label="Volver al equipo">${icon('arrow-left')}</button><h1>${esc(p.name)} <small>${esc(team.name)}</small></h1></header>
      <main class="stats"><div class="filters">${filterButton(team, sides)}${n ? `<button type="button" class="ghost" data-act="report">${icon('download-simple')}Informe PDF</button>` : ''}${n ? zonePick(zones) : ''}</div>
      ${n ? `<section class="card"><div class="tiles"><div><b>${n}</b>${n === 1 ? 'partido' : 'partidos'}</div>${received ? `<div><b>${pct(k.saves, received)}</b>de paradas</div>` : ''}<div><b>${s.goals}</b>${s.goals === 1 ? 'gol' : 'goles'}</div><div><b>${pct(s.goals, s.shots)}</b>de efectividad</div><div><b>${caps.join(', ')}</b>${caps.length === 1 ? 'gorro' : 'gorros'}</div></div></section>
      <div class="duo"><section class="card"><h2>Totales</h2><table class="tb tight"><thead><tr><th></th><th>Total</th><th>Por partido</th></tr></thead><tbody>${facts.map(([l, v]) => `<tr><th>${l}</th><td class="${v ? '' : 'z'}">${v}</td><td class="${v ? '' : 'z'}">${avg(v)}</td></tr>`).join('')}</tbody></table></section>
        ${chart(rows, received > 0)}</div>
      ${s.shots ? `<section class="card"><h2>Efectividad por parte</h2>${periodTable([{ head: 'En el tiro', list: byPeriod(rows, (e, r) => e.team === r.i && e.player === r.player.id) }])}</section>` : ''}
      ${received ? `<section class="card map"><h2>En la portería</h2><p class="lead"><b>${k.saves}</b> ${k.saves === 1 ? 'parada' : 'paradas'} de <b>${received}</b> ${received === 1 ? 'tiro' : 'tiros'} a puerta (${pct(k.saves, received)})</p>${goalPanel({ events: stopped, zones, only, picked, label, note: line })}<p class="hint">Vista de frente, como la ve quien tira.${received - stopped.length ? ` ${received - stopped.length} sin sitio marcado.` : ''}</p></section>` : ''}
      ${items.length ? `<section class="card map"><h2>En la piscina</h2>${fieldPanel({ items, side, what, zones, picked, label: itemLabel, note: (it) => `<p class="picked">${esc(itemLabel(it))}</p>` })}</section>` : ''}
      ${shots.length ? `<section class="card map"><h2>A qué parte de la portería tira</h2>${goalPanel({ events: aimed, zones, only, count: 'goals', picked, label, note: line })}</section>` : ''}
      <section class="card"><h2>Partido a partido</h2>${statsTable([...rows].reverse().map((r) => ({ head: `<button type="button" class="link" data-act="match" data-id="${r.m.id}">${day(r.m.createdAt, false)} · ${esc(rival(r))}</button>`, lead: [cap(r.i, r.player.cap), result(r)], s: r.s })).concat({ head: 'Total', lead: ['', ''], s }), ['Gorro', 'Resultado'])}
        <p class="hint">Cuentan los partidos en los que tiene alguna acción apuntada.</p></section>`
      : '<section class="card"><p class="hint">No hay acciones apuntadas de este jugador en los partidos elegidos.</p></section>'}${trainingCard(team, id)}</main></div>`;
  }

  const acts = {
    back: () => go(`e/${team.id}`),
    training: (el) => go(`t/todo/${el.dataset.v}`),
    match: (el) => go(`p/${el.dataset.id}/datos`),
    filter: () => filterSheet(team, sides, render),
    report: () => openPlayerReport(team, p, sides.filter((x) => isIn(team, x))),
    zones: (el) => { chosenZones = Boolean(el.dataset.v); render(); },
    side: (el) => { side = el.dataset.v; what = ''; picked = null; render(); },
    only: (el) => { only = el.dataset.v; render(); },
    mark: (el) => { picked = el.dataset.id; render(); },
  };
  return { title: p.name, html, act: (name, el) => acts[name]?.(el), change: (el) => { if (el.name === 'metric') metric = el.value; if (el.name === 'what') { what = el.value; picked = null; } render(); } };
}
