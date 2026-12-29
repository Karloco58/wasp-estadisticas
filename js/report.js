// Informes para imprimir o enviar: ficha de un jugador o de un portero, plantilla entera y libro de Excel.
// Aquí solo se calculan y se escriben las páginas (se puede probar con `node --test`); se ven y se
// pasan a PDF en js/report-view.js. El aspecto está en css/report.css.
import { ACTIONS, attackPos, fieldItems, keeperAt, keeperOf, pct, score, shotZones, spotZones, teamName } from './model.js';
import { shootoutScore } from './rules.js';
import { careers, shotsOf, sortedPeople, sum } from './squad.js';
import { byPeriod, fastGoals, powerOf } from './power.js';
import { isDemo } from './demo.js';
import { FIELD_MARKS, fieldMap, goalView, mark, markKey } from './pool.js';
import { esc } from './ui.js';

const LAST = 7; // partidos que caben en los gráficos y en la tabla
const ROWS = 30; // jugadores por página en el resumen del equipo
const perc = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const f1 = (v) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 });
const day = (ms, o = { day: 'numeric', month: 'short' }) => new Date(ms).toLocaleDateString('es-ES', o);
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const plural = (n, one, many) => (n === 1 ? one : many);
const rival = (r) => teamName(r.m, 1 - r.i);
const result = (r) => { const x = score(r.m); return [x[r.i], x[1 - r.i]]; };
/** 1 ganado, 0 empatado, -1 perdido. Un empate con tanda de penaltis lo decide la tanda. */
const outcome = (r) => { const [a, b] = result(r); const p = shootoutScore(r.m); return Math.sign(a - b || p[r.i] - p[1 - r.i]); };
const resultText = (r) => `${result(r).join('-')} <small>${{ 1: 'G', 0: 'E', '-1': 'P' }[outcome(r)]}${r.m.shootout.length ? ' pen.' : ''}</small>`;
const isSave = (e) => ACTIONS[e.type].shot === 'save';
const count = (list) => ({ s: list.filter(isSave).length, t: list.length });

/* ---------- Datos ---------- */

/** Tiros a puerta que recibe un portero en un partido, con las partes en las que ha estado. */
function keeperRow(r) {
  const shots = r.m.events.filter((e) => e.team === 1 - r.i && ['goal', 'save'].includes(ACTIONS[e.type].shot) && keeperOf(r.m, e) === r.player.id);
  const { keepers } = r.m.teams[r.i];
  let parts = 0;
  for (let p = 1; p <= r.m.periods; p++) if (keeperAt(r.m, r.i, p, r.m.periodSeconds) === r.player.id || keepers.some((k) => k.period === p && k.player === r.player.id)) parts++;
  return { ...r, shots, parts };
}
/** Es portero quien recibe más tiros a puerta de los que hace. */
export const isKeeper = (rows) => { const { s, k } = sum(rows); return k.saves + k.conceded > s.shots; };

/* ---------- Piezas ---------- */

const span = (rows) => {
  const [a, b] = [rows[0].m.createdAt, rows.at(-1).m.createdAt];
  const full = { day: 'numeric', month: 'long', year: 'numeric' };
  if (day(a, full) === day(b, full)) return day(b, full);
  return `${day(a, new Date(a).getFullYear() === new Date(b).getFullYear() ? { day: 'numeric', month: 'long' } : full)} a ${day(b, full)}`;
};
const fit = (text, size, room) => `${Math.max(size * 0.38, size * Math.min(1, room / text.length)).toFixed(1)}pt`;
const head = ({ kind, title, sub, cap = null, keeper = false, small = false }) => `<header class="${small ? 'small' : ''}"><div class="logo" data-shape="hex"><img src="img/avispa.png" alt=""></div>
  <div class="who"><p>${kind}</p><h1 style="font-size:${small ? fit(title, 18, 28) : fit(title, 32, 15)}">${esc(title)}</h1><p class="sub">${sub}</p></div>
  ${cap === null ? '' : `<div class="num ${keeper ? 'gk' : ''}" data-shape="hex"><b>${cap}</b><small>gorro</small></div>`}</header>`;
const foot = (demo) => `<footer><span>WASP Estadísticas</span>${demo ? '<span class="demo">Demo: jugadores, partidos y datos inventados</span>' : ''}<span class="pn"></span></footer>`;
const sheetHtml = (header, body, demo) => `<section class="pg">${header}<main>${body}</main>${foot(demo)}</section>`;
const tilesHtml = (list) => `<div class="tiles">${list.map(([v, l, x]) => `<div><b${String(v).length > 6 ? ' class="long"' : ''}>${v}</b><span>${l}</span>${x ? `<small>${x}</small>` : ''}</div>`).join('')}</div>`;
const highlights = (list) => `<div class="hi" data-shape="cut">${list.map(([t, x]) => `<div><h3>${t}</h3><p>${x}</p></div>`).join('')}</div>`;
const lastNote = (n) => (n > LAST ? ` <small>Últimos ${LAST} de ${n}</small>` : '');
/** Una columna por partido: lo bueno abajo, en oscuro, y el resto encima. */
function evolution(rows, get, height, extra = () => '') {
  const list = rows.slice(-LAST).map((r) => ({ r, ...get(r) }));
  const max = Math.max(1, ...list.map((x) => x.t));
  return `<div class="evo">${list.map(({ r, s, t }) => `<div><span class="lab"><b>${s}</b> de ${t}</span><div class="col" style="height:${((height * t) / max).toFixed(2)}mm">${t - s ? `<i class="miss" style="flex:${t - s}"></i>` : ''}${s ? `<i class="gol" style="flex:${s}"></i>` : ''}</div><small><b>${esc(cut(rival(r), list.length > 6 ? 11 : 15))}</b><br>${day(r.m.createdAt)}${extra(r)}</small></div>`).join('')}</div>`;
}
const keyOf = (type, text) => `<span><svg viewBox="-1 -1 2 2">${mark(type, 0, 0, 0.7)}</svg>${text}</span>`;
/** Los dos dibujos de la portería: tiro a tiro y por zonas, con el recuento en grande. */
const goalParts = (events, key) => {
  const own = key === 'goals';
  // goalView pone en grande el porcentaje; con pocos tiros engaña, así que aquí manda «2 de 3».
  const zones = goalView({ zones: spotZones(events), count: key }).replace(/(spot-n"[^>]*>)([^<]*)(<\/text>\s*<text class="spot-p"[^>]*>)([^<]*)/g, (_, a, big, b, small) => (small ? a + small + b + big : a + big + b + small));
  return [`<section><h2>${own ? 'A qué parte de la portería tira' : 'A qué parte le tiran'}</h2>${goalView({ events })}<div class="legend">${keyOf('goal', 'Gol')}${keyOf('save', own ? 'Parado' : 'Parada')}</div></section>`,
    `<section><h2>${own ? 'Goles' : 'Paradas'} por zona</h2><div class="zones">${zones}</div><p class="note">${own ? 'Vista de frente, como la ve quien tira.' : 'Vista desde quien tira: la derecha del dibujo es la izquierda de quien está en la portería.'}</p></section>`];
};
/** Mapa del campo con la leyenda de lo que sale en él. */
function field(title, items, empty) {
  const placed = items.filter((x) => x.pos);
  const missing = items.length - placed.length;
  return `<section><h2>${title}</h2>${fieldMap({ items: placed, })}
    <div class="legend">${Object.keys(FIELD_MARKS).map((k) => [k, placed.filter((x) => x.mark === k).length]).filter(([, n]) => n).map(([k, n]) => markKey(k, `${FIELD_MARKS[k]} (${n})`)).join('')}</div>
    ${!items.length ? `<p class="note">${empty}</p>` : missing ? `<p class="note">${missing} sin sitio en el campo${items.some((x) => ACTIONS[x.ev.type].penalty) ? ', penaltis incluidos' : ''}.</p>` : ''}</section>`;
}
/** Efectividad por parte: una fila por serie, con el recuento a la vista porque suele haber pocos tiros. */
const partsTable = (rows) => {
  const cell = ({ goals, shots }) => (shots ? `${pct(goals, shots)} <small>${goals} de ${shots}</small>` : '–');
  const all = (list) => list.reduce((a, x) => ({ goals: a.goals + x.goals, shots: a.shots + x.shots }), { goals: 0, shots: 0 });
  return table(['', ...rows[0][1].map((_, i) => `${i + 1}ª parte`), 'Total'], rows.map(([l, list]) => [l, ...list.map(cell), cell(all(list))]));
};
const meeting = `<section class="talk"><h2>Para la reunión</h2><div>${['Qué hace bien', 'Qué va a trabajar', 'Objetivo y fecha'].map((t) => `<div><h3>${t}</h3><hr><hr><hr></div>`).join('')}</div></section>`;
const table = (cols, rows, total = null) => `<table${cols.length > 13 ? ' class="many"' : ''}><thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => tr(r)).join('')}</tbody>${total ? `<tfoot>${tr(total)}</tfoot>` : ''}</table>`;
const tr = ([h, ...cells], cls = '') => `<tr class="${cls}"><th>${h}</th>${cells.map((v) => `<td class="${v === 0 ? 'z' : ''}">${v}</td>`).join('')}</tr>`;
const matchHead = (r) => `${esc(cut(rival(r), 16))} <small>${day(r.m.createdAt)}</small>`;
const totalName = (n) => (n > LAST ? `Total (${n} partidos)` : 'Total');
const NOTE = 'G: ganado. E: empatado. P: perdido.';

/* ---------- Jugador de campo ---------- */

const ZONES = ['de cerca por la izquierda', 'de cerca por el centro', 'de cerca por la derecha', 'de lejos por la izquierda', 'de lejos por el centro', 'de lejos por la derecha', 'desde su campo por la izquierda', 'desde su campo por el centro', 'desde su campo por la derecha'];
const PER_MATCH = [['Goles', 'goals'], ['Tiros', 'shots'], ['Asistencias', 'assists'], ['Goles de contraataque', 'fastGoals'], ['Expulsiones provocadas', 'exclWon'], ['Balones robados', 'steal'], ['Tiros bloqueados', 'blocks'], ['Contrafaltas provocadas', 'counterWon']];
const LESS = [['Balones perdidos', 'loss'], ['Contrafaltas', 'counter'], ['Expulsiones recibidas', 'excl']];
const COLS = [['Goles', (s) => s.goals], ['Tiros', (s) => s.shots], ['Efectividad', (s) => pct(s.goals, s.shots)], ['Asist.', (s) => s.assists], ['Goles contraat.', (s) => s.fastGoals], ['Provoca exp.', (s) => s.exclWon], ['Provoca pen.', (s) => s.penWon], ['Pierde balón', (s) => s.loss], ['Hace contraf.', (s) => s.counter],
  ['Roba balón', (s) => s.steal], ['Bloquea', (s) => s.blocks], ['Provoca contraf.', (s) => s.counterWon], ['Expulsado', (s) => s.excl], ['Hace penalti', (s) => s.penFoul]];
const FEW = 'Aún hay pocos tiros con el sitio marcado para decirlo.';

function playerPages(team, p, rows, others, demo) {
  const { s } = sum(rows);
  const n = rows.length;
  const mates = sum(others).s;
  const mn = others.length;
  const shots = rows.flatMap(shotsOf);
  const zones = shotZones(shots).map((z, i) => ({ ...z, i }));
  const part = (list) => list.reduce((a, z) => ({ g: a.g + z.goals, t: a.t + z.shots }), { g: 0, t: 0 });
  const near = part(zones.slice(0, 3));
  const far = part(zones.slice(3));
  const best = zones.filter((z) => z.shots >= 3 && z.goals).sort((a, b) => b.goals / b.shots - a.goals / a.shots || b.shots - a.shots)[0];
  const half = Math.floor(n / 2);
  const [a, b] = [sum(rows.slice(0, half)).s, sum(rows.slice(half)).s];
  const farWorse = far.g / far.t <= near.g / near.t;
  const [low, high] = farWorse ? [far, near] : [near, far];
  const words = ['Desde más de 6 metros', 'De 6 metros o menos'];
  const pages = [];
  const header = (small) => head({ kind: 'Informe individual', title: p.name, sub: `${esc(team.name)} · ${span(rows)}`, cap: p.cap, small });
  const top = Math.max(0.1, ...[...PER_MATCH, ...LESS].flatMap(([, k]) => [s[k] / n, mn ? mates[k] / mn : 0]));
  const bars = (list) => list.map(([l, k]) => `<div class="cr"><span>${l}</span><div class="track"><i style="width:${((100 * s[k]) / n / top).toFixed(1)}%"></i>${mn ? `<u style="left:${((100 * mates[k]) / mn / top).toFixed(1)}%"></u>` : ''}</div><b>${f1(s[k] / n)}</b><em>${mn ? f1(mates[k] / mn) : '–'}</em></div>`).join('');
  pages.push(sheetHtml(header(false), `${tilesHtml([[n, plural(n, 'partido', 'partidos')], [s.goals, plural(s.goals, 'gol', 'goles')], [pct(s.goals, s.shots), 'efectividad en el tiro', mates.shots ? `resto del equipo: ${pct(mates.goals, mates.shots)}` : ''], [s.exclWon + s.penWon, 'expulsiones y penaltis provocados'], [s.steal + s.blocks, 'balones robados y tiros bloqueados']])}
    ${highlights([
    ['Su mejor zona', best ? `<b>${best.goals} de ${best.shots}</b> tirando ${ZONES[best.i]}.` : FEW],
    ['Dónde le cuesta', near.t >= 3 && far.t >= 3 ? `${words[farWorse ? 0 : 1]} lleva <b>${low.g} de ${low.t}</b>. ${words[farWorse ? 1 : 0]}, ${high.g} de ${high.t}.` : FEW],
    ['Cómo evoluciona', n >= 4 && a.shots && b.shots ? `En los ${half} primeros partidos marcó <b>${a.goals} de ${a.shots}</b> tiros. En los ${n - half} últimos, <b>${b.goals} de ${b.shots}</b>.` : 'Hacen falta al menos 4 partidos con tiros para comparar.'],
  ])}
    <section><h2>${mn ? 'Comparación con el resto del equipo' : 'Por partido'}</h2><p class="lead">${mn ? 'Veces por partido. La barra es su media; la raya, la del resto de jugadores de campo en los partidos en los que participan.' : 'Veces por partido. Aún no hay datos de más jugadores para comparar.'}</p>
      <div class="cmp"><div class="cr ch"><span></span><div></div><b>Su media</b><em>Resto</em></div>${bars(PER_MATCH)}<h4>Aquí, cuanto menos, mejor</h4>${bars(LESS)}</div></section>
    <section><h2>Goles y tiros en cada partido${lastNote(n)}</h2><div class="legend l2"><span><i class="gol"></i>Goles</span><span><i class="miss"></i>Tiros sin gol</span></div>${evolution(rows, (r) => ({ s: r.s.goals, t: r.s.shots }), 25)}</section>`, demo));

  const items = rows.flatMap((r) => fieldItems(r.m, r.i, r.player.id));
  const shotItems = items.filter((x) => x.side === 'attack' && ACTIONS[x.ev.type].shot);
  const def = items.filter((x) => x.side === 'defence');
  const aimed = shots.filter((e) => e.spot);
  pages.push(sheetHtml(header(true), `<div class="duo">${field('Desde dónde tira <small>Ataca hacia la derecha</small>', shotItems, 'Sin tiros apuntados.')}${field('Dónde defiende <small>Su portería, a la izquierda</small>', def, 'Sin acciones de defensa apuntadas.')}</div>
    ${aimed.length ? `<div class="duo">${goalParts(aimed, 'goals').join('')}</div>` : ''}
    ${shots.length ? `<section class="parts"><h2>Efectividad por parte</h2><div>${byPeriod(rows, (e, r) => e.team === r.i && e.player === r.player.id).map(({ goals, shots: t }, i) => `<p>${i + 1}ª parte <b>${pct(goals, t)}</b>${t ? ` <small>${goals} de ${t}</small>` : ''}</p>`).join('')}</div></section>` : ''}
    <section><h2>Partido a partido <small>${NOTE}</small>${lastNote(n)}</h2>${table(['Partido', 'Resultado', ...COLS.map(([l]) => l)], rows.slice(-LAST).map((r) => [matchHead(r), resultText(r), ...COLS.map(([, f]) => f(r.s))]), [totalName(n), '', ...COLS.map(([, f]) => f(s))])}</section>${meeting}`, demo));
  return pages;
}

/* ---------- Portero ---------- */

// Lados dichos desde quien está en la portería, al revés que en el dibujo.
const SIDE = ['Arriba a su derecha', 'Arriba al centro', 'Arriba a su izquierda', 'Abajo a su derecha', 'Abajo al centro', 'Abajo a su izquierda'];
const near6 = (l) => l.filter((e) => e.pos && attackPos(e).d <= 6);
const far6 = (l) => l.filter((e) => e.pos && attackPos(e).d > 6);
const pens = (l) => l.filter((e) => ACTIONS[e.type].penalty);

function keeperPages(team, p, raw, others, demo) {
  const rows = raw.map(keeperRow);
  const all = rows.flatMap((r) => r.shots);
  const rest = others.map(keeperRow).flatMap((r) => r.shots);
  const n = rows.length;
  const parts = rows.reduce((a, r) => a + r.parts, 0);
  const [T, O, P] = [count(all), count(rest), count(pens(all))];
  const zones = spotZones(all).map((z, i) => ({ ...z, i })).filter((z) => z.shots >= 3).sort((a, b) => b.saves / b.shots - a.saves / a.shots || b.shots - a.shots);
  const [best, worst] = zones.length > 1 ? [zones[0], zones.at(-1)] : [];
  const half = Math.floor(n / 2);
  const [a, b] = [rows.slice(0, half), rows.slice(half)].map((l) => count(l.flatMap((r) => r.shots)));
  const header = (small) => head({ kind: 'Informe individual de portería', title: p.name, sub: `${esc(team.name)} · ${span(rows)}`, cap: p.cap, keeper: true, small });
  const cell = (x) => (x.t ? `<b>${perc(x.s, x.t)}%</b> <small>${x.s} de ${x.t}</small>` : '–');
  const bars = [['Todos los tiros a puerta', (l) => l], ['Desde 6 metros o menos', near6], ['Desde más de 6 metros', far6], ['Penaltis', pens]].map(([l, f]) => {
    const [x, y] = [count(f(all)), count(f(rest))];
    return `<div class="cr"><span>${l}</span><div class="track"><i style="width:${perc(x.s, x.t)}%"></i>${y.t ? `<u style="left:${perc(y.s, y.t)}%"></u>` : ''}</div><p>${cell(x)}</p><p class="o">${cell(y)}</p></div>`;
  }).join('');
  const few = 'Aún hay pocos tiros con el sitio de la portería marcado para decirlo.';
  const line = (list, k) => { const [x, y] = [count(list), count(pens(list))]; return [k, x.t, x.s, x.t - x.s, pct(x.s, x.t), y.t ? `${y.s} de ${y.t}` : '–']; };
  const aimed = all.filter((e) => e.spot);
  const items = rows.flatMap((r) => { const mine = new Set(r.shots); return fieldItems(r.m, r.i, r.player.id).filter((x) => mine.has(x.ev) && x.side === 'rival'); });
  return [sheetHtml(header(false), `${tilesHtml([[n, plural(n, 'partido', 'partidos'), `${parts} ${plural(parts, 'parte', 'partes')} en la portería`], [T.s, plural(T.s, 'parada', 'paradas')], [pct(T.s, T.t), 'de los tiros a puerta parados', O.t ? `resto de porteros: ${pct(O.s, O.t)}` : ''], [T.t - T.s, plural(T.t - T.s, 'gol recibido', 'goles recibidos')], P.t ? [`${P.s} de ${P.t}`, 'penaltis parados'] : ['–', 'penaltis parados', 'ninguno a puerta']])}
    ${highlights([
    ['Donde más para', best ? `${SIDE[best.i]}: <b>${best.saves} de ${best.shots}</b>.` : few],
    ['Donde más le marcan', worst ? `${SIDE[worst.i]}: para <b>${worst.saves} de ${worst.shots}</b>.` : few],
    ['Cómo evoluciona', n >= 4 && a.t && b.t ? `En los ${half} primeros partidos paró <b>${a.s} de ${a.t}</b>. En los ${n - half} últimos, <b>${b.s} de ${b.t}</b>.` : 'Hacen falta al menos 4 partidos para comparar.'],
  ])}
    <section><h2>${O.t ? 'Comparación con el resto de porteros' : 'Porcentaje de paradas'}</h2><p class="lead">Tiros a puerta que acaban en parada.${O.t ? ' La barra es su porcentaje; la raya, el del resto de porteros del equipo.' : ' Aún no hay datos de más porteros para comparar.'}</p>
      <div class="cmp k"><div class="cr ch"><span></span><div></div><p>Sus datos</p><p class="o">Resto</p></div>${bars}</div></section>
    <section><h2>Paradas y goles en cada partido${lastNote(n)}</h2><div class="legend l2"><span><i class="gol"></i>Paradas</span><span><i class="miss"></i>Goles recibidos</span></div>${evolution(rows, (r) => count(r.shots), 42, (r) => `<br>${r.parts} ${plural(r.parts, 'parte', 'partes')}`)}</section>`, demo),
  sheetHtml(header(true), `<div class="duo"><div>${field('Desde dónde le tiran', items, 'Sin tiros a puerta apuntados.')}<p class="note">Solo tiros a puerta. La portería que defiende es la de la izquierda.</p></div><div class="stack">${aimed.length ? goalParts(aimed, 'saves').join('') : ''}</div></div>
    <section><h2>Partido a partido <small>${NOTE}</small>${lastNote(n)}</h2>${table(['Partido', 'Resultado', 'Partes', 'Tiros a puerta', 'Paradas', 'Goles recibidos', '% de paradas', 'Penaltis parados'], rows.slice(-LAST).map((r) => [matchHead(r), resultText(r), ...line(r.shots, r.parts)]), [totalName(n), '', ...line(all, parts)])}</section>${meeting}`, demo)];
}

/* ---------- Informes ---------- */

const numbered = (pages) => pages.map((h, i) => h.replace('<span class="pn"></span>', `<span>${i + 1} de ${pages.length}</span>`));

const demoOnly = (sides) => sides.length > 0 && sides.every((x) => isDemo(x.m));
const active = (team, sides) => { const by = careers(team, sides); return { by, people: sortedPeople(team).filter((p) => by.get(p.id).length) }; };

function personPages(team, p, sides, { by, people }) {
  const rows = by.get(p.id);
  const keeper = isKeeper(rows);
  const others = people.filter((x) => x !== p && isKeeper(by.get(x.id)) === keeper).flatMap((x) => by.get(x.id));
  return (keeper ? keeperPages : playerPages)(team, p, rows, others, demoOnly(sides));
}
/** Informe de una persona, como lista de páginas en HTML. Sin partidos apuntados, lista vacía. */
export function playerReport(team, id, sides) {
  const data = active(team, sides);
  const p = data.people.find((x) => x.id === id);
  return p ? numbered(personPages(team, p, sides, data)) : [];
}

/** Página del equipo: superioridades, efectividad por parte y contraataques. */
function teamPage(team, used, sub, demo) {
  const { up, down } = powerOf(used);
  const [mine, theirs] = [byPeriod(used), byPeriod(used, (e, { i }) => e.team !== i)];
  const fast = fastGoals(used);
  const assists = used.flatMap(({ m, i }) => m.events.filter((e) => e.team === i && e.assist)).length;
  const goals = used.reduce((n, x) => n + result(x)[0], 0);
  const of = (p) => `<b>${p.goals}</b> de ${p.n}`;
  const also = (n, what) => (n ? ` ${n === 1 ? 'Otra acabó' : `Otras ${n} acabaron`} en ${what}.` : '');
  const list = used.slice(-LAST);
  const col = (get) => `<div class="evo">${list.map((x) => { const p = get(powerOf([x])); return `<div><span class="lab"><b>${p.goals}</b> de ${p.n}</span><div class="col" style="height:${((38 * p.n) / Math.max(1, ...list.map((y) => get(powerOf([y])).n))).toFixed(2)}mm">${p.n - p.goals ? `<i class="miss" style="flex:${p.n - p.goals}"></i>` : ''}${p.goals ? `<i class="gol" style="flex:${p.goals}"></i>` : ''}</div><small><b>${esc(cut(rival(x), 10))}</b><br>${day(x.m.createdAt)}</small></div>`; }).join('')}</div>`;
  const cell = (p) => (p.n ? `${p.goals} de ${p.n}` : '–');
  return sheetHtml(head({ kind: 'Informe de equipo', title: team.name, sub, small: true }), `${tilesHtml([
    [pct(up.goals, up.n), 'de las superioridades acaban en gol', `${up.goals} de ${up.n}`], [pct(down.goals, down.n), 'de las inferioridades acaban en gol del rival', `${down.goals} de ${down.n}`],
    [fast[0], plural(fast[0], 'gol de contraataque', 'goles de contraataque')], [fast[1], plural(fast[1], 'gol recibido de contraataque', 'goles recibidos de contraataque')], [assists, plural(assists, 'gol con asistencia', 'goles con asistencia'), `de ${goals} a favor`]])}
    <section><h2>Efectividad por parte</h2>${partsTable([['A favor', mine], ['Del rival', theirs]])}<p class="note">Goles de todos los tiros apuntados, penaltis incluidos.</p></section>
    <div class="duo"><section><h2>Con uno más${lastNote(used.length)}</h2>${col((p) => p.up)}<div class="legend"><span><i class="gol"></i>Acaban en gol</span><span><i class="miss"></i>Sin gol</span></div><p class="note">${of(up)} en total.${also(up.pens, 'penalti provocado')}</p></section>
      <section><h2>Con uno menos${lastNote(used.length)}</h2>${col((p) => p.down)}<div class="legend"><span><i class="gol"></i>Gol del rival</span><span><i class="miss"></i>Sin gol</span></div><p class="note">${of(down)} en total.${also(down.pens, 'penalti en contra')}</p></section></div>
    <section><h2>Partido a partido <small>${NOTE}</small>${lastNote(used.length)}</h2>${table(['Partido', 'Resultado', 'Goles con uno más', 'Goles recibidos con uno menos', 'Goles de contraataque', 'Recibidos de contraataque', 'Asistencias'], list.map((x) => { const p = powerOf([x]); const f = fastGoals([x]); return [matchHead(x), resultText(x), cell(p.up), cell(p.down), ...f, x.m.events.filter((e) => e.team === x.i && e.assist).length]; }), [totalName(used.length), '', cell(up), cell(down), ...fast, assists])}</section>
    <p class="note fill">Las superioridades son una estimación hecha con las expulsiones apuntadas y el reloj. Terminan al cumplirse el tiempo de expulsión, cuando hay gol o cuando el equipo del expulsado recupera el balón. Los goles de penalti no cuentan como gol en superioridad.</p>`, demo);
}

/** Toda la plantilla: resumen del equipo y después la ficha de cada uno. */
export function squadReport(team, sides) {
  const data = active(team, sides);
  const { by, people } = data;
  if (!people.length) return [];
  const used = sides.filter((x) => people.some((p) => by.get(p.id).some((r) => r.m === x.m)));
  const won = used.map(result);
  const tally = [1, 0, -1].map((o) => used.filter((x) => outcome(x) === o).length);
  const field = people.filter((p) => !isKeeper(by.get(p.id)));
  const keepers = people.filter((p) => isKeeper(by.get(p.id)));
  const sub = `${span(used.map((x) => ({ m: x.m })))}`;
  const demo = demoOnly(sides);
  const line = (p) => { const rows = by.get(p.id); return [`<i class="n">${p.cap}</i>${esc(cut(p.name, 22))}`, rows.length, ...COLS.map(([, f]) => f(sum(rows).s))]; };
  const pages = [];
  for (let i = 0; i === 0 || i < field.length; i += ROWS) {
    const first = i === 0;
    const last = i + ROWS >= field.length;
    pages.push(sheetHtml(head({ kind: 'Informe de equipo', title: team.name, sub, small: !first }), `${first ? tilesHtml([[used.length, plural(used.length, 'partido', 'partidos')], [tally[0], plural(tally[0], 'ganado', 'ganados')], [tally[1], plural(tally[1], 'empatado', 'empatados')], [tally[2], plural(tally[2], 'perdido', 'perdidos')], [`${won.reduce((a, [x]) => a + x, 0)}-${won.reduce((a, [, x]) => a + x, 0)}`, 'goles a favor y en contra']]) : ''}
      ${field.length ? `<section><h2>Jugadores de campo</h2>${table(['Jugador', 'Partidos', ...COLS.map(([l]) => l)], field.slice(i, i + ROWS).map(line), last ? ['Total', '', ...COLS.map(([, f]) => f(sum(field.flatMap((p) => by.get(p.id))).s))] : null)}</section>` : ''}
      ${last && keepers.length ? `<section><h2>Porteros</h2>${table(['Portero', 'Partidos', 'Tiros a puerta', 'Paradas', 'Goles recibidos', '% de paradas', 'Penaltis parados'], keepers.map((p) => { const { k } = sum(by.get(p.id)); return [`<i class="n">${p.cap}</i>${esc(cut(p.name, 22))}`, by.get(p.id).length, k.saves + k.conceded, k.saves, k.conceded, pct(k.saves, k.saves + k.conceded), k.penSaves]; }))}</section>` : ''}<p class="note fill">Cuentan los partidos en los que cada uno tiene alguna acción apuntada. Detrás va la ficha de cada jugador.</p>`, demo));
  }
  pages.push(teamPage(team, used, sub, demo));
  for (const p of people) pages.push(...personPages(team, p, sides, data));
  return numbered(pages);
}

/* ---------- Excel ---------- */

const rate = (a, b) => (b ? { pct: a / b } : null);
const X_COLS = [['Goles', (s) => s.goals], ['Tiros', (s) => s.shots], ['Efectividad', (s) => rate(s.goals, s.shots)], ['Goles de penalti', (s) => s.penGoals], ['Penaltis tirados', (s) => s.penShots], ['Tiros parados', (s) => s.saved], ['Tiros que le bloquean', (s) => s.blocked], ['Al palo', (s) => s.post], ['Fuera', (s) => s.out], ['Asistencias', (s) => s.assists], ['Goles de contraataque', (s) => s.fastGoals],
  ['Provoca expulsión', (s) => s.exclWon], ['Provoca penalti', (s) => s.penWon], ['Pierde balón', (s) => s.loss], ['Contrafaltas', (s) => s.counter], ['Roba balón', (s) => s.steal], ['Bloquea tiro', (s) => s.blocks], ['Provoca contrafalta', (s) => s.counterWon],
  ['Expulsado', (s) => s.excl], ['Hace penalti', (s) => s.penFoul], ['Exp. definitiva', (s) => s.definitive], ['Amarillas', (s) => s.yellow], ['Rojas', (s) => s.red]];
const K_COLS = [['Tiros a puerta recibidos', (k) => k.saves + k.conceded], ['Paradas', (k) => k.saves], ['Goles recibidos', (k) => k.conceded], ['% de paradas', (k) => rate(k.saves, k.saves + k.conceded)], ['Penaltis parados', (k) => k.penSaves]];
const wide = (first) => [...first, ...X_COLS.map(() => 11)];

/** Hojas del libro de Excel, para js/xlsx.js. */
export function squadSheets(team, sides) {
  const { by, people } = active(team, sides);
  const rows = people.map((p) => ({ p, list: by.get(p.id), ...sum(by.get(p.id)) }));
  const ks = rows.filter((r) => r.k.saves + r.k.conceded);
  const all = rows.flatMap((r) => r.list.map((x) => ({ ...x, p: r.p }))).sort((a, b) => b.m.createdAt - a.m.createdAt || a.player.cap - b.player.cap);
  const note = `${demoOnly(sides) ? 'Demo: datos inventados. ' : ''}Cuentan los partidos en los que cada uno tiene alguna acción apuntada.`;
  const T = rows.length ? sum(rows) : null;
  const games = [...new Set(all.map((r) => r.m))].map((m) => ({ m, i: m.teams.findIndex((t) => t.ref === team.id) }));
  const parts = Math.max(0, ...games.map(({ m }) => m.periods));
  const line = (list) => {
    const { up, down } = powerOf(list);
    const periods = [byPeriod(list), byPeriod(list, (e, { i }) => e.team !== i)];
    return [up.n, up.goals, up.pens, rate(up.goals, up.n), down.n, down.goals, down.pens, rate(down.goals, down.n), ...fastGoals(list),
      ...periods.flatMap((p) => Array.from({ length: parts }, (_, n) => (p[n] ? [p[n].goals, p[n].shots, rate(p[n].goals, p[n].shots)] : [null, null, null])).flat())];
  };
  const heads = ['Superioridades', 'Acaban en gol', 'Acaban en penalti', '% de gol', 'Inferioridades', 'Acaban en gol del rival', 'Acaban en penalti en contra', '% de gol del rival', 'Goles de contraataque', 'Goles recibidos de contraataque',
    ...['', ' del rival'].flatMap((who) => Array.from({ length: parts }, (_, n) => [`Goles${who} ${n + 1}ª parte`, `Tiros${who} ${n + 1}ª parte`, `Efectividad${who} ${n + 1}ª parte`]).flat())];
  return [
    { name: 'Totales', title: `${team.name}: totales por jugador`, note, freeze: 2, head: ['Gorro', 'Jugador', 'Partidos', 'Goles por partido', ...X_COLS.map(([l]) => l)], widths: wide([8, 24, 10, 11]),
      rows: rows.map(({ p, list, s }) => [p.cap, p.name, list.length, { avg: s.goals / list.length }, ...X_COLS.map(([, f]) => f(s))]), total: T && ['', 'Total', '', '', ...X_COLS.map(([, f]) => f(T.s))] },
    ...(ks.length ? [{ name: 'Porteros', title: `${team.name}: porteros`, note, freeze: 2, head: ['Gorro', 'Portero', 'Partidos', ...K_COLS.map(([l]) => l)], widths: [8, 24, 10, 14, 11, 11, 11, 11],
      rows: ks.map(({ p, list, k }) => [p.cap, p.name, list.filter((r) => r.k.saves + r.k.conceded).length, ...K_COLS.map(([, f]) => f(k))]), total: ['', 'Total', '', ...K_COLS.map(([, f]) => f(sum(ks).k))] }] : []),
    ...(games.length ? [{ name: 'Equipo', title: `${team.name}: superioridades y efectividad por parte`, note: `${demoOnly(sides) ? 'Demo: datos inventados. ' : ''}Las superioridades son una estimación hecha con las expulsiones apuntadas y el reloj.`, freeze: 2, head: ['Fecha', 'Rival', 'Resultado', ...heads], widths: [12, 20, 11, ...heads.map(() => 18)],
      rows: games.map((x) => [{ date: x.m.createdAt }, rival(x), result(x).join(' - '), ...line([x])]), total: ['', 'Total', '', ...line(games)] }] : []),
    { name: 'Partido a partido', title: `${team.name}: partido a partido`, note: `${note} Una fila por jugador y partido: usa los filtros de la cabecera para ver solo uno.`, freeze: 4, head: ['Fecha', 'Rival', 'Gorro', 'Jugador', 'Resultado', ...X_COLS.map(([l]) => l), ...K_COLS.map(([l]) => l)], widths: [12, 20, 8, 24, 11, ...X_COLS.map(() => 11), ...K_COLS.map(() => 11)],
      rows: all.map((r) => [{ date: r.m.createdAt }, rival(r), r.player.cap, r.p.name, `${result(r).join(' - ')}${r.m.shootout.length ? ` (${shootoutScore(r.m)[r.i]}-${shootoutScore(r.m)[1 - r.i]} pen.)` : ''}`, ...X_COLS.map(([, f]) => f(r.s)), ...(r.k.saves + r.k.conceded ? K_COLS.map(([, f]) => f(r.k)) : K_COLS.map(() => null))]) },
  ];
}
