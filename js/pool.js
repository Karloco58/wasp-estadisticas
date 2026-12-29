// Dibujo del campo en SVG. Las unidades del dibujo son metros.
import { POOL, SPOT_NAMES, flipPos, shotZones, spotZones, ACTIONS } from './model.js';
import { esc } from './ui.js';

const { length: L, width: W } = POOL;
const line = (x1, y1, x2, y2, cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;

// Corchera lateral: rojo hasta 2 m, amarillo hasta 6 con la marca roja de los 5, verde el resto.
function rope(y) {
  let s = line(0, y, L, y, 'rope green');
  for (const [a, b] of [[0, 6], [L - 6, L]]) s += line(a, y, b, y, 'rope yellow');
  for (const [a, b] of [[0, 2], [L - 2, L], [4.75, 5.25], [L - 5.25, L - 4.75]]) s += line(a, y, b, y, 'rope red');
  return s;
}

/**
 * Marca de una acción o de un tipo de FIELD_MARKS.
 * La forma cambia además del color para no depender solo de él.
 */
export function mark(type, x, y, r = 0.62) {
  const a = ACTIONS[type];
  const kind = a?.shot || (a?.rel === 'won' ? 'foul' : type);
  const triangle = `<path d="M${x} ${y - r * 1.1}L${x + r * 1.1} ${y + r * 0.8}H${x - r * 1.1}Z"/>`;
  const diamond = `<path d="M${x} ${y - r * 1.15}L${x + r * 1.15} ${y}L${x} ${y + r * 1.15}L${x - r * 1.15} ${y}Z"/>`;
  const barred = `<circle cx="${x}" cy="${y}" r="${r * 0.9}"/><path d="M${x - r * 0.62} ${y - r * 0.62}L${x + r * 0.62} ${y + r * 0.62}"/>`;
  const shape = {
    goal: `<circle cx="${x}" cy="${y}" r="${r}"/>`,
    save: `<circle cx="${x}" cy="${y}" r="${r * 0.85}"/>`,
    out: `<path d="M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}"/>`,
    block: diamond, stop: diamond, foul: triangle, won: triangle, counter: barred, counterWon: barred,
    post: `<rect x="${x - r * 0.8}" y="${y - r * 0.8}" width="${r * 1.6}" height="${r * 1.6}"/>`,
    loss: `<path d="M${x - r} ${y - r * 0.5}L${x} ${y + r * 0.6}L${x + r} ${y - r * 0.5}"/>`,
    steal: `<path d="M${x - r} ${y + r * 0.5}L${x} ${y - r * 0.6}L${x + r} ${y + r * 0.5}"/>`,
  }[kind] || `<circle cx="${x}" cy="${y}" r="${r * 0.5}"/>`;
  return `<g class="mk ${kind}">${shape}</g>`;
}

/** Marca con zona de toque amplia; `label` es lo que se lee al pasar o tocar. */
const hit = (ev, x, y, label, size = 1, kind = ev.type) =>
  `<g class="hit" data-act="mark" data-id="${ev.id}" tabindex="0" role="button" aria-label="${esc(label(ev))}"><title>${esc(label(ev))}</title><circle cx="${x}" cy="${y}" r="${1.3 * size}" class="touch"/>${mark(kind, x, y, 0.62 * size)}</g>`;

/** Agua, líneas, corcheras y porterías. */
function water() {
  const goal = (x, dir) => `<path class="goal" d="M${x} 8.42H${x - dir * 1.1}V11.58H${x}"/>`;
  return `<rect x="0" y="0" width="${L}" height="${W}" class="water"/>
    ${line(2, 0, 2, W, 'dash red')}${line(L - 2, 0, L - 2, W, 'dash red')}
    ${line(5, 0, 5, W, 'dash red')}${line(L - 5, 0, L - 5, W, 'dash red')}
    ${line(6, 0, 6, W, 'dash yellow')}${line(L - 6, 0, L - 6, W, 'dash yellow')}
    ${line(L / 2, 0, L / 2, W, 'dash white')}
    ${line(0, 0, 0, W, 'end')}${line(L, 0, L, W, 'end')}
    ${rope(0)}${rope(W)}${goal(0, 1)}${goal(L, -1)}`;
}

/**
 * Campo entero, tal como se ve desde la grada, para marcar el sitio de una acción.
 * names: nombres de los equipos; swapped: el equipo A defiende la portería de la derecha.
 */
export function pool({ names, swapped = false, dot = null, dotType = 'goal', act = '' }) {
  const left = swapped ? 1 : 0;
  const side = (x, rot, team) => `<text class="side" transform="translate(${x} ${W / 2}) rotate(${rot})">Portería ${esc(names[team].slice(0, 18))}</text>`;
  const p = flipPos(dot, swapped);
  return `<svg class="pool" viewBox="-3 -0.9 ${L + 6} ${W + 1.8}" ${act ? `data-act="${act}"` : ''} role="img" aria-label="Campo de waterpolo">
    ${water()}
    ${side(-1.75, -90, left)}${side(L + 1.75, 90, 1 - left)}
    ${p ? mark(dotType, p.x * L, p.y * W, 0.6) : ''}
  </svg>`;
}

const clamp01 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

/** De un toque en la pantalla a la posición guardada (0-1, con el equipo A atacando a la derecha). */
export function posFromEvent(svg, e, swapped) {
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return flipPos({ x: clamp01(pt.x / L), y: clamp01(pt.y / W) }, swapped);
}

/** Marcas de la piscina completa. En verde agua, lo que sale bien; en naranja o rojo, lo que cuesta. */
export const FIELD_MARKS = {
  goal: 'Gol', save: 'Tiro parado', block: 'Tiro bloqueado', post: 'Al palo', out: 'Fuera',
  won: 'Provoca expulsión o penalti', loss: 'Pierde balón', counter: 'Contrafalta',
  steal: 'Roba balón', stop: 'Bloquea tiro', counterWon: 'Provoca contrafalta', foul: 'Expulsión o penalti hecho',
};

/**
 * Piscina completa de las estadísticas, con el equipo atacando siempre a la derecha.
 * items: los de `fieldItems`, de uno o varios partidos. zones: `shotZones` en vez de las marcas.
 */
export function fieldMap({ items = [], zones = null, label = () => '' }) {
  const max = zones ? Math.max(1, ...zones.map((z) => z.shots)) : 1;
  const bands = [[L - 6, 6], [L / 2, L / 2 - 6], [0, L / 2]]; // [x, ancho] de cada franja de tiro
  const cells = zones ? zones.map((z, i) => {
    const [x, w] = bands[Math.floor(i / 3)];
    const y = (i % 3) * (W / 3);
    return `<rect class="zone" x="${x + 0.12}" y="${y + 0.12}" width="${w - 0.24}" height="${W / 3 - 0.24}" fill-opacity="${z.shots ? 0.18 + 0.6 * (z.shots / max) : 0}"/>${z.shots ? `
      <text class="zone-n" x="${x + w / 2}" y="${y + W / 6 + 0.2}">${z.goals}/${z.shots}</text>
      <text class="zone-p" x="${x + w / 2}" y="${y + W / 6 + 1.8}">${Math.round((100 * z.goals) / z.shots)}%</text>` : ''}`;
  }).join('') : '';
  const placed = zones ? [] : items.filter((it) => it.pos);
  const thin = placed.length > 250 ? 'many' : placed.length > 90 ? 'some' : '';
  return `<svg class="pool full ${thin}" viewBox="-1.4 -0.4 ${L + 2.8} ${W + 0.8}" role="group" aria-label="Piscina completa. El equipo defiende a la izquierda y ataca a la derecha">
    ${water()}${cells}${placed.map((it) => hit(it.ev, it.pos.x * L, it.pos.y * W, () => label(it), 0.8, it.mark)).join('')}</svg>`;
}

const DETAILS = {
  attack: [['shot', 'Tiros'], ['won', 'Expulsiones y penaltis provocados'], ['loss', 'Balones perdidos'], ['counter', 'Contrafaltas']],
  defence: [['steal', 'Balones robados'], ['stop', 'Tiros bloqueados'], ['counterWon', 'Contrafaltas provocadas'], ['foul', 'Expulsiones y penaltis hechos'], ['against', 'Tiros del rival']],
};
export const markKey = (mk, text = FIELD_MARKS[mk]) => `<span><svg viewBox="-1 -1 2 2" aria-hidden="true">${mark(mk, 0, 0, 0.7)}</svg>${text}</span>`;

/**
 * Piscina completa con sus filtros, su leyenda y la jugada tocada.
 * side: '', 'attack' o 'defence'. what: '' o uno de los grupos de DETAILS.
 */
export function fieldPanel({ items, side = '', what = '', zones = false, picked = null, note = () => '', label }) {
  const shown = items.filter((it) => (what ? it.group === what : side ? it.side === side : it.side !== 'rival'));
  const placed = shown.filter((it) => it.pos);
  const count = (g) => items.filter((it) => it.group === g).length;
  const options = (side ? [side] : ['attack', 'defence']).flatMap((k) => DETAILS[k]).filter(([g]) => g === what || count(g));
  const shots = what === 'shot' || what === 'against';
  const byZone = zones && what === 'shot';
  const goals = shown.filter((it) => it.mark === 'goal').length;
  const n = shown.length;
  const left = n - placed.length;
  const pick = !byZone && placed.find((it) => it.ev.id === picked);
  const lead = shots ? `<b>${goals}</b> ${goals === 1 ? 'gol' : 'goles'} de <b>${n}</b> ${n === 1 ? 'tiro' : 'tiros'} (${n ? `${Math.round((100 * goals) / n)}%` : '–'})`
    : `<b>${n}</b> ${n === 1 ? 'acción' : 'acciones'}${side || what ? '' : `: ${items.filter((it) => it.side === 'attack').length} en ataque y ${items.filter((it) => it.side === 'defence').length} en defensa`}`;
  return `<div class="filters">${seg('side', [['', 'Todo'], ['attack', 'Ataque'], ['defence', 'Defensa']], side, 'Ataque o defensa')}
      <select name="what" aria-label="Qué acciones se ven"><option value="">Todas las acciones</option>${options.map(([g, l]) => `<option value="${g}" ${g === what ? 'selected' : ''}>${l} (${count(g)})</option>`).join('')}</select>
      ${what === 'shot' ? zonePick(zones) : ''}</div>
    <p class="lead">${lead}</p>
    <div class="ends"><span>Defiende</span><span>Ataca hacia aquí</span></div>
    ${fieldMap({ items: placed, zones: byZone ? shotZones(placed.map((it) => it.ev)) : null, label })}
    <div class="legend">${byZone ? 'Goles y tiros por zona: dentro de los 6 metros, hasta medio campo y desde campo propio.' : Object.keys(FIELD_MARKS).filter((k) => placed.some((it) => it.mark === k)).map((k) => markKey(k)).join('')}</div>
    ${pick ? note(pick) : ''}
    <p class="hint">${placed.length && !byZone ? 'Toca una marca para ver la jugada. ' : ''}${left ? `${left} sin sitio marcado${shown.some((it) => ACTIONS[it.ev.type].penalty) ? ' (los penaltis no lo piden)' : ''}.` : ''}</p>`;
}

// Portería reglamentaria: 3 m de ancho y 0,90 m de alto. Aquí se dibuja en decímetros.
const GW = 30;
const GH = 9;

/**
 * Portería vista de frente, como la ve quien tira.
 * zones: [{ goals, saves, shots }] pinta los totales por zona, contando `count` ('saves' o 'goals').
 * share: 'goals' o 'saves' pinta en su lugar el reparto: cuántos de todos ellos van a cada zona.
 * Con `act` se puede tocar.
 */
export function goalView({ events = [], dot = null, dotType = 'goal', zones = null, count = 'saves', share = '', label = () => '', act = '' }) {
  const net = [];
  for (let x = 1.5; x < GW; x += 1.5) net.push(line(x, 0, x, GH, 'net'));
  for (let y = 1.5; y < GH; y += 1.5) net.push(line(0, y, GW, y, 'net'));
  const all = share && zones ? zones.reduce((n, z) => n + z[share], 0) : 0;
  // Cuantos más tiros, más pequeños y transparentes: así se ve dónde se amontonan.
  const [size, thin] = events.length > 250 ? [0.45, 'many'] : events.length > 60 ? [0.7, 'some'] : [1, ''];
  const cells = zones ? zones.map((z, i) => {
    const x = (i % 3) * (GW / 3);
    const y = i < 3 ? 0 : GH / 2;
    const n = z[share || count];
    const of = share ? all : z.shots;
    const rate = of ? n / of : 0;
    return `<g><title>${SPOT_NAMES[i]}: ${z.saves} paradas y ${z.goals} goles</title><rect class="zone" x="${x + 0.1}" y="${y + 0.1}" width="${GW / 3 - 0.2}" height="${GH / 2 - 0.2}" fill-opacity="${of ? 0.1 + 0.7 * (share ? Math.min(1, rate * 2.5) : rate) : 0}"/>
      <text class="spot-n" x="${x + GW / 6}" y="${y + 2.35}">${of ? `${Math.round(100 * rate)}%` : '–'}</text>
      <text class="spot-p" x="${x + GW / 6}" y="${y + 3.75}">${of ? `${n} de ${of}` : ''}</text></g>`;
  }).join('') : '';
  const guides = line(GW / 3, 0, GW / 3, GH, 'dash white') + line((2 * GW) / 3, 0, (2 * GW) / 3, GH, 'dash white') + line(0, GH / 2, GW, GH / 2, 'dash white');
  return `<svg class="pool goalv ${thin}" viewBox="-1.2 -1.2 ${GW + 2.4} ${GH + 2.6}" ${act ? `data-act="${act}" role="img"` : 'role="group"'} aria-label="Portería vista de frente">
    <rect x="0" y="0" width="${GW}" height="${GH}" class="mouth"/>${net.join('')}${guides}
    <rect x="-1.2" y="${GH}" width="${GW + 2.4}" height="1.4" class="water"/>
    <path class="posts" d="M-.4 ${GH}V-.4H${GW + 0.4}V${GH}"/>${cells}
    ${zones ? '' : events.map((ev) => hit(ev, ev.spot.x * GW, ev.spot.y * GH, label, size)).join('')}
    ${dot ? mark(dotType, dot.x * GW, dot.y * GH, 0.75) : ''}</svg>`;
}
/** Con más tiros que estos, la portería se abre por zonas: los puntos ya no se distinguen. */
export const MANY_SHOTS = 40;
const ONLY = { goals: 'goal', saves: 'save' };
const seg = (act, list, value, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([v, l]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === value}">${l}</button>`).join('')}</div>`;
export const zonePick = (zones) => seg('zones', [['', 'Puntos'], ['1', 'Zonas']], zones ? '1' : '', 'Forma de verlo');

/** Portería con su filtro de goles o paradas y su leyenda. only: '', 'goals' o 'saves'. */
export function goalPanel({ events, zones, only = '', count = 'saves', picked = null, note = () => '', label }) {
  const list = only ? events.filter((ev) => ACTIONS[ev.type].shot === ONLY[only]) : events;
  const key = (type, text) => `<span><svg viewBox="-1 -1 2 2" aria-hidden="true">${mark(type, 0, 0, 0.7)}</svg>${text}</span>`;
  const what = { goals: 'goles', saves: 'paradas' };
  const pick = !zones && list.find((ev) => ev.id === picked);
  const total = (k) => events.filter((ev) => ACTIONS[ev.type].shot === ONLY[k]).length;
  return `<div class="filters">${seg('only', [['', 'Todos'], ['goals', `Goles (${total('goals')})`], ['saves', `Paradas (${total('saves')})`]], only, 'Qué tiros se ven')}</div>
    ${goalView({ events: list, zones: zones ? spotZones(events) : null, count, share: only, label })}
    <div class="legend">${zones ? (only ? `De todos los ${what[only]}`.replace('todos los paradas', 'todas las paradas') + ', qué parte va a cada zona.' : `Porcentaje de ${what[count]} en cada zona.`)
      : (only === 'saves' ? '' : key('goal', 'Gol')) + (only === 'goals' ? '' : key('save', 'Parado'))}</div>${pick ? note(pick) : ''}`;
}

export function spotFromEvent(svg, e) {
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return { x: clamp01(pt.x / GW), y: clamp01(pt.y / GH) };
}
