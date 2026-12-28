// Dibujo del campo en SVG. Las unidades del dibujo son metros.
import { POOL, SPOT_NAMES, flipPos, attackPos, spotZones, ACTIONS } from './model.js';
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

/** Marca de una acción. La forma cambia además del color para no depender solo de él. */
export function mark(type, x, y, r = 0.62) {
  const a = ACTIONS[type];
  const kind = a.shot || (a.rel ? 'foul' : type);
  const shape = {
    goal: `<circle cx="${x}" cy="${y}" r="${r}"/>`,
    save: `<circle cx="${x}" cy="${y}" r="${r * 0.85}"/>`,
    out: `<path d="M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}"/>`,
    block: `<path d="M${x} ${y - r * 1.15}L${x + r * 1.15} ${y}L${x} ${y + r * 1.15}L${x - r * 1.15} ${y}Z"/>`,
    post: `<rect x="${x - r * 0.8}" y="${y - r * 0.8}" width="${r * 1.6}" height="${r * 1.6}"/>`,
    foul: `<path d="M${x} ${y - r * 1.1}L${x + r * 1.1} ${y + r * 0.8}H${x - r * 1.1}Z"/>`,
    loss: `<path d="M${x - r} ${y - r * 0.5}L${x} ${y + r * 0.6}L${x + r} ${y - r * 0.5}"/>`,
    steal: `<path d="M${x - r} ${y + r * 0.5}L${x} ${y - r * 0.6}L${x + r} ${y + r * 0.5}"/>`,
  }[kind] || `<circle cx="${x}" cy="${y}" r="${r * 0.5}"/>`;
  return `<g class="mk ${kind}">${shape}</g>`;
}

/** Marca con zona de toque amplia; `label` es lo que se lee al pasar o tocar. */
const hit = (ev, x, y, label, size = 1) =>
  `<g class="hit" data-act="mark" data-id="${ev.id}" tabindex="0" role="button" aria-label="${esc(label(ev))}"><title>${esc(label(ev))}</title><circle cx="${x}" cy="${y}" r="${1.3 * size}" class="touch"/>${mark(ev.type, x, y, 0.62 * size)}</g>`;

/**
 * Campo entero, tal como se ve desde la grada.
 * names: nombres de los equipos; swapped: el equipo A defiende la portería de la derecha.
 */
export function pool({ names, swapped = false, dot = null, dotType = 'goal', events = [], label = () => '', act = '' }) {
  const left = swapped ? 1 : 0;
  const goal = (x, dir) => `<path class="goal" d="M${x} 8.42H${x - dir * 1.1}V11.58H${x}"/>`;
  const side = (x, rot, team) => `<text class="side" transform="translate(${x} ${W / 2}) rotate(${rot})">Portería ${esc(names[team].slice(0, 18))}</text>`;
  const p = flipPos(dot, swapped);
  return `<svg class="pool" viewBox="-3 -0.9 ${L + 6} ${W + 1.8}" ${act ? `data-act="${act}"` : ''} role="img" aria-label="Campo de waterpolo">
    <rect x="0" y="0" width="${L}" height="${W}" class="water"/>
    ${line(2, 0, 2, W, 'dash red')}${line(L - 2, 0, L - 2, W, 'dash red')}
    ${line(5, 0, 5, W, 'dash red')}${line(L - 5, 0, L - 5, W, 'dash red')}
    ${line(6, 0, 6, W, 'dash yellow')}${line(L - 6, 0, L - 6, W, 'dash yellow')}
    ${line(L / 2, 0, L / 2, W, 'dash white')}
    ${line(0, 0, 0, W, 'end')}${line(L, 0, L, W, 'end')}
    ${rope(0)}${rope(W)}${goal(0, 1)}${goal(L, -1)}
    ${side(-1.75, -90, left)}${side(L + 1.75, 90, 1 - left)}
    ${events.map((ev) => { const q = flipPos(ev.pos, swapped); return hit(ev, q.x * L, q.y * W, label); }).join('')}
    ${p ? mark(dotType, p.x * L, p.y * W, 0.8) : ''}
  </svg>`;
}

const clamp01 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

/** De un toque en la pantalla a la posición guardada (0-1, con el equipo A atacando a la derecha). */
export function posFromEvent(svg, e, swapped) {
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return flipPos({ x: clamp01(pt.x / L), y: clamp01(pt.y / W) }, swapped);
}

const HALF = 12.5;
/** Medio campo con la portería arriba, visto desde quien ataca. */
export function halfPool({ shots, zones = null, label = () => '' }) {
  const h = (y, cls) => line(0, y, W, y, cls);
  let v = '';
  for (const x of [0, W]) {
    v += line(x, 0, x, HALF, 'rope green') + line(x, 0, x, 6, 'rope yellow') + line(x, 0, x, 2, 'rope red') + line(x, 4.75, x, 5.25, 'rope red');
  }
  const max = zones ? Math.max(1, ...zones.map((z) => z.shots)) : 1;
  const cells = zones ? zones.map((z, i) => {
    const x = (i % 3) * (W / 3);
    const y = i < 3 ? 0 : 6;
    const height = i < 3 ? 6 : HALF - 6;
    return `<rect class="zone" x="${x + 0.12}" y="${y + 0.12}" width="${W / 3 - 0.24}" height="${height - 0.24}" fill-opacity="${z.shots ? 0.18 + 0.6 * (z.shots / max) : 0}"/>
      <text class="zone-n" x="${x + W / 6}" y="${y + height / 2 + 0.2}">${z.goals}/${z.shots}</text>
      <text class="zone-p" x="${x + W / 6}" y="${y + height / 2 + 1.7}">${z.shots ? `${Math.round((100 * z.goals) / z.shots)}%` : ''}</text>`;
  }).join('') : '';
  const dots = zones ? '' : shots.map((ev) => {
    const p = attackPos(ev);
    return hit(ev, p.s * W, Math.min(p.d, HALF - 0.4), label);
  }).join('');
  return `<svg class="pool half" viewBox="-0.6 -1.6 ${W + 1.2} ${HALF + 1.8}" role="group" aria-label="Mapa de tiros, con la portería arriba">
    <rect x="0" y="0" width="${W}" height="${HALF}" class="water"/>
    ${h(2, 'dash red')}${h(5, 'dash red')}${h(6, 'dash yellow')}${h(HALF, 'dash white')}${h(0, 'end')}${v}
    <path class="goal" d="M8.42 0V-1.1H11.58V0"/>${cells}${dots}</svg>`;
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
