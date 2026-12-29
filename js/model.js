// Reglas y cálculos del partido. Sin pantalla: se puede probar con `node --test`.
import { RULES } from './rules.js';

export const FORMAT = 'wasp-estadisticas';
// 2: tiros bloqueados. 3: contrafaltas y sitio de la portería. 4: contraataques, asistencias y superioridades corregidas. 5: superioridad dicha en el gol.
// Una app anterior avisa de que hay que actualizarla.
export const VERSION = 5;
export const MAX_CAPS = 15;
export const POOL = { length: 25, width: 20 };

// `code` es el número del acta arbitral. `rel` dice qué hace el segundo protagonista, siempre
// del equipo contrario: 'won' (la provoca), 'block' (lo bloquea) o 'counter' (provoca la contrafalta). `pos` indica si tiene
// sentido marcar el sitio del campo y `spot`, el de la portería.
export const ACTIONS = {
  goal: { code: 1, label: 'Gol', icon: 'volleyball', shot: 'goal', pos: true, spot: true, tone: 'goal' },
  save: { label: 'Tiro parado', icon: 'hand-palm', shot: 'save', pos: true, spot: true, tone: 'shot' },
  out: { label: 'Tiro fuera', icon: 'arrow-up-right', shot: 'out', pos: true, tone: 'shot' },
  post: { label: 'Tiro al palo', icon: 'square-half', shot: 'post', pos: true, tone: 'shot' },
  block: { label: 'Tiro bloqueado', icon: 'shield-check', shot: 'block', rel: 'block', pos: true, tone: 'shot' },
  penGoal: { code: 6, label: 'Gol de penalti', short: 'Gol penalti', icon: 'volleyball', shot: 'goal', penalty: true, spot: true, tone: 'goal' },
  penSave: { code: 13, label: 'Penalti parado', short: 'Penalti parado', icon: 'hand-palm', shot: 'save', penalty: true, spot: true, tone: 'shot' },
  penMiss: { code: 13, label: 'Penalti fallado', short: 'Penalti fallado', icon: 'x', shot: 'out', penalty: true, tone: 'shot' },
  excl: { code: 2, label: 'Expulsión 20 s', short: 'Expulsado', icon: 'timer', rel: 'won', pos: true, personal: true, tone: 'foul' },
  penFoul: { code: 3, label: 'Falta de penalti', short: 'Hace penalti', icon: 'warning', rel: 'won', pos: true, personal: true, tone: 'foul' },
  loss: { label: 'Pierde balón', icon: 'arrow-down-right', pos: true, tone: 'play' },
  counter: { label: 'Contrafalta', icon: 'prohibit', rel: 'counter', pos: true, tone: 'play' },
  steal: { label: 'Roba balón', icon: 'hand-grabbing', pos: true, tone: 'play' },
  defDisc: { code: 4, label: 'Exp. definitiva con sustitución disciplinaria', short: 'Def. disciplinaria', icon: 'user-minus', rel: 'won', pos: true, out: true, tone: 'foul' },
  defNoSub: { code: 5, label: 'Exp. definitiva sin sustitución', short: 'Def. sin sustit.', icon: 'prohibit', rel: 'won', pos: true, out: true, tone: 'foul' },
  defSub: { code: 7, label: 'Exp. definitiva con sustitución no disciplinaria', short: 'Def. no discipl.', icon: 'swap', rel: 'won', pos: true, out: true, tone: 'foul' },
  brutal: { code: 11, label: 'Expulsión por agresión', short: 'Agresión', icon: 'hand-fist', rel: 'won', pos: true, out: true, tone: 'foul' },
  yellow: { code: 9, label: 'Tarjeta amarilla', short: 'Amarilla', icon: 'cards', tone: 'yellow' },
  red: { code: 10, label: 'Tarjeta roja', short: 'Roja', icon: 'cards', out: true, tone: 'red' },
  timeout: { code: 8, label: 'Tiempo muerto', short: 'T. muerto', icon: 'clock', team: true, tone: 'play' },
  other: { code: 12, label: 'Otros', icon: 'note-pencil', tone: 'play' },
};

// Botones de la toma de datos. `mirror`: la acción guardada es del rival y el jugador tocado es
// el segundo protagonista (quien provoca, bloquea o para); falta saber qué rival la hizo.
export const BUTTONS = {
  attack: [
    { type: 'goal', label: 'Gol', icon: 'volleyball', main: true },
    { step: 'shot', label: 'Tiro', icon: 'target' },
    { step: 'pen', label: 'Tira penalti', icon: 'crosshair-simple' },
    { type: 'excl', mirror: true, label: 'Provoca expulsión', icon: 'timer' },
    { type: 'penFoul', mirror: true, label: 'Provoca penalti', icon: 'warning' },
    { type: 'loss', label: 'Pierde balón', icon: 'arrow-down-right' },
    { type: 'counter', label: 'Contrafalta', icon: 'prohibit' },
  ],
  defence: [
    { type: 'steal', label: 'Roba balón', icon: 'hand-grabbing' },
    { type: 'block', mirror: true, label: 'Bloquea tiro', icon: 'shield-check' },
    { type: 'counter', mirror: true, label: 'Provoca contrafalta', icon: 'prohibit' },
    { type: 'excl', label: 'Expulsado', icon: 'timer' },
    { type: 'penFoul', label: 'Hace penalti', icon: 'warning' },
  ],
  keeper: [
    { type: 'save', mirror: true, label: 'Parada', icon: 'hand-palm', main: true },
    { type: 'goal', mirror: true, label: 'Gol recibido', icon: 'volleyball', tone: 'foul' },
    { type: 'penGoal', mirror: true, label: 'Gol de penalti', full: 'Gol de penalti recibido', icon: 'volleyball', tone: 'foul' },
    { type: 'penSave', mirror: true, label: 'Para penalti', icon: 'hand-palm' },
  ],
  shot: [
    { type: 'goal', label: 'Gol', icon: 'volleyball', wide: true },
    { type: 'save', label: 'Lo para el portero', icon: 'hand-palm' },
    { type: 'block', label: 'Se lo bloquean', icon: 'shield-check' },
    { type: 'post', label: 'Al palo', icon: 'square-half' },
    { type: 'out', label: 'Fuera', icon: 'arrow-up-right' },
  ],
  pen: [
    { type: 'penGoal', label: 'Gol', icon: 'volleyball', wide: true },
    { type: 'penSave', label: 'Lo para el portero', icon: 'hand-palm' },
    { type: 'penMiss', label: 'Lo falla', icon: 'x' },
  ],
  // Rival del que no se toman datos: lo justo para el marcador y para el portero propio.
  rivalShot: [
    { type: 'goal', label: 'Gol', icon: 'volleyball', main: true },
    { type: 'save', label: 'Lo para el portero', icon: 'hand-palm' },
    { type: 'post', label: 'Al palo', icon: 'square-half' },
    { type: 'out', label: 'Fuera', icon: 'arrow-up-right' },
  ],
  rivalPen: [
    { type: 'penGoal', label: 'Gol de penalti', icon: 'volleyball', main: true },
    { type: 'penSave', label: 'Lo para el portero', icon: 'hand-palm' },
    { type: 'penMiss', label: 'Lo falla', icon: 'x' },
  ],
};
export const MORE_ACTIONS = ['defDisc', 'defNoSub', 'defSub', 'brutal', 'yellow', 'red', 'timeout', 'other'];

/** Goles que pueden venir de un contraataque o de una asistencia: los de jugada. */
export const isPlayGoal = (type) => ACTIONS[type].shot === 'goal' && !ACTIONS[type].penalty;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/* ---------- Partido ---------- */

export function createMatch({ names = ['', ''], periods = 4, minutes = 8, only = null, field = true, goal = true, rules = 'amateur', caps = RULES[rules].caps, now = Date.now() } = {}) {
  const teams = names.map((name) => {
    const players = Array.from({ length: caps }, (_, i) => ({ id: uid(), cap: i + 1, name: '', ref: null }));
    return { name: name.trim(), ref: null, players, reserve: RULES[rules].twoKeepers ? players[12].id : null, keepers: [{ player: players[0].id, period: 1, t: minutes * 60 }] };
  });
  return {
    format: FORMAT, version: VERSION, id: uid(), createdAt: now, updatedAt: now, finished: false,
    rules, periods, periodSeconds: minutes * 60, only, field, goal, swapped: false,
    period: 1, clock: { running: false, remaining: minutes * 60, startedAt: 0 },
    teams, events: [], shootout: [],
  };
}

export const teamName = (m, i) => m.teams[i].name || (i === 0 ? 'Equipo A' : 'Equipo B');
export const findPlayer = (m, team, id) => m.teams[team].players.find((p) => p.id === id) || null;

/** Jugadores que se pintan como gorros: uno por número, aunque dos porteros compartan gorro. */
export function capList(m, team) {
  const keeper = keeperAt(m, team, m.period, remaining(m));
  const byCap = new Map();
  for (const p of m.teams[team].players) {
    if (!byCap.has(p.cap) || p.id === keeper) byCap.set(p.cap, p);
  }
  return [...byCap.values()].sort((a, b) => a.cap - b.cap);
}

/* ---------- Reloj (cuenta atrás) ---------- */

// `clock.auto`, si está, es la hora a la que el reloj arranca solo. Todo se deduce de esa hora, así que
// da igual que el móvil se bloquee o que se cambie de pantalla durante la espera.
export function remaining(m, now = Date.now()) {
  const c = m.clock;
  const since = c.running ? c.startedAt : c.auto;
  return since ? Math.max(0, c.remaining - Math.max(0, now - since) / 1000) : c.remaining;
}
/** Segundos que faltan para que arranque solo; 0 si no está esperando. */
export const waitLeft = (m, now = Date.now()) => (!m.clock.running && m.clock.auto > now ? (m.clock.auto - now) / 1000 : 0);
/** En marcha o a punto de arrancar solo: nadie lo ha parado a mano. */
export const clockOn = (m) => m.clock.running || Boolean(m.clock.auto);
/** Si la espera ya se ha cumplido, lo deja en marcha desde el momento justo. Dice si acaba de arrancar. */
export function settleClock(m, now = Date.now()) {
  const { auto, running } = m.clock;
  if (running || !auto || auto > now) return false;
  delete m.clock.auto;
  m.clock.startedAt = auto;
  m.clock.running = true;
  return true;
}
/** Lo para en `left` segundos y lo deja listo para arrancar solo a la hora `auto`. */
export function pauseClock(m, left, auto) {
  m.clock = { running: false, remaining: left, startedAt: 0, auto };
}
export function setClock(m, seconds, now = Date.now()) {
  settleClock(m, now);
  m.clock.remaining = clamp(seconds, 0, 5999);
  m.clock.startedAt = now;
  if (m.clock.remaining === 0) { m.clock.running = false; delete m.clock.auto; }
}
export function startClock(m, now = Date.now()) {
  if (m.clock.remaining <= 0) return;
  delete m.clock.auto;
  m.clock.startedAt = now;
  m.clock.running = true;
  m.finished = false; // si el reloj corre, el partido se está jugando
}
export function stopClock(m, now = Date.now()) {
  m.clock.remaining = remaining(m, now);
  m.clock.running = false;
  delete m.clock.auto;
}
export function goToPeriod(m, period) {
  const secondHalf = (p) => p > m.periods / 2;
  if (m.periods > 1 && secondHalf(period) !== secondHalf(m.period)) m.swapped = !m.swapped;
  m.period = period;
  m.clock = { running: false, remaining: m.periodSeconds, startedAt: 0 };
}
export const fmtTime = (s) => {
  const t = Math.ceil(s - 1e-6);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
export function parseTime(text) {
  // Sin separador también vale: muchos teclados numéricos no traen los dos puntos.
  const r = /^\s*(\d{1,2})(\d{2})\s*$/.exec(text) || /^\s*(\d{1,2})(?:[:.,](\d{1,2}))?\s*$/.exec(text);
  if (!r || Number(r[2] || 0) > 59) return null;
  return Number(r[1]) * 60 + Number(r[2] || 0);
}

/* ---------- Orden y porteros ---------- */

// Cuenta atrás: más tiempo restante es antes.
export const byTime = (a, b) => a.period - b.period || b.t - a.t || (a.at || 0) - (b.at || 0);
export const sortedEvents = (m) => [...m.events].sort(byTime);

export function keeperAt(m, team, period, t) {
  let current = null;
  for (const k of [...m.teams[team].keepers].sort(byTime)) {
    if (current && (k.period > period || (k.period === period && k.t < t))) break;
    current = k.player;
  }
  return current;
}
/** Si el suplente pasa a ser quien empieza, el que empezaba queda de suplente. */
export function setStarter(m, team, player) {
  const side = m.teams[team];
  if (side.reserve === player) side.reserve = side.keepers[0].player;
  side.keepers[0].player = player;
}
export function changeKeeper(m, team, player, period, t) {
  const first = m.teams[team].keepers[0];
  if (first.period === period && first.t === t) { setStarter(m, team, player); reassignSharedCaps(m, team); return; }
  const ks = m.teams[team].keepers.filter((k) => !(k.period === period && k.t === t));
  ks.push({ player, period, t });
  m.teams[team].keepers = ks.sort(byTime);
  reassignSharedCaps(m, team);
}
/** Si dos porteros llevan el mismo número, sus acciones van con quien estaba en la portería. */
export function reassignSharedCaps(m, team) {
  const count = {};
  for (const p of m.teams[team].players) count[p.cap] = (count[p.cap] || 0) + 1;
  const fix = (id, ev) => {
    const p = findPlayer(m, team, id);
    if (!p || count[p.cap] < 2) return id;
    const k = findPlayer(m, team, keeperAt(m, team, ev.period, ev.t));
    return k && k.cap === p.cap ? k.id : id;
  };
  for (const ev of m.events) {
    if (ev.team === team) ev.player = fix(ev.player, ev);
    else ev.rel = fix(ev.rel, ev);
    if (ev.team === team && ev.assist) ev.assist = fix(ev.assist, ev);
  }
}
/** Portero que recibe este tiro (del equipo contrario al que tira). */
export const keeperOf = (m, ev) => keeperAt(m, 1 - ev.team, ev.period, ev.t);

/* ---------- Acciones ---------- */

export function addEvent(m, { type, team, player = null, period = m.period, t = Math.ceil(remaining(m)), at = Date.now(), ...rest }) {
  const ev = { id: uid(), type, team, player: ACTIONS[type].team ? null : player, rel: null, pos: null, spot: null, period, t, at, note: '', ...rest };
  m.events.push(ev);
  return ev;
}

/** Del campo tal como se ve en pantalla al campo guardado, donde el equipo A siempre ataca a la derecha. */
export const flipPos = (p, swapped) => (p && swapped ? { x: 1 - p.x, y: 1 - p.y } : p);

/** Posición vista desde quien ataca: d = metros a la portería, s = 0 (izquierda) a 1 (derecha). */
export function attackPos(ev, team = ev.team) {
  if (!ev.pos) return null;
  return team === 0
    ? { d: (1 - ev.pos.x) * POOL.length, s: ev.pos.y }
    : { d: ev.pos.x * POOL.length, s: 1 - ev.pos.y };
}

/**
 * Equipo del que se enseñan los datos, o null si son los dos. Aunque ahora se siga solo uno,
 * si del otro hay jugadores apuntados (se cambió a mitad de partido) se enseñan los dos.
 */
export function onlyTeam(m) {
  if (m.only === null) return null;
  const rival = 1 - m.only;
  return m.events.some((e) => (e.team === rival ? e.player : e.rel)) ? null : m.only;
}

/**
 * Acciones que se dibujan en la piscina, vistas por un equipo (o por uno de sus jugadores):
 * [{ ev, m, side, group, mark, pos }]. `side`: 'attack', 'defence' o 'rival' (tiros que recibe).
 * `pos` va con el equipo atacando siempre a la derecha; null si no se marcó el sitio.
 */
export function fieldItems(m, team, player = null) {
  const out = [];
  for (const ev of m.events) {
    const a = ACTIONS[ev.type];
    const own = ev.team === team;
    const add = (side, group, mark, who) => {
      if (!player || who === player) out.push({ ev, m, side, group, mark, pos: flipPos(ev.pos, team === 1) });
    };
    if (own) {
      if (a.shot) add('attack', 'shot', a.shot, ev.player);
      else if (a.rel === 'won') add('defence', 'foul', 'foul', ev.player);
      else if (ev.type === 'loss' || ev.type === 'counter') add('attack', ev.type, ev.type, ev.player);
      else if (ev.type === 'steal') add('defence', 'steal', 'steal', ev.player);
    } else {
      if (a.rel === 'won') add('attack', 'won', 'won', ev.rel);
      if (a.rel === 'counter') add('defence', 'counterWon', 'counterWon', ev.rel);
      if (a.rel === 'block') add('defence', 'stop', 'stop', ev.rel);
      if (a.shot) add('rival', 'against', a.shot, keeperOf(m, ev));
    }
  }
  return out;
}

/* ---------- Estadísticas ---------- */

export const emptyStats = () => ({
  goals: 0, shots: 0, saved: 0, blocked: 0, post: 0, out: 0, penGoals: 0, penShots: 0,
  excl: 0, penFoul: 0, exclWon: 0, penWon: 0, definitive: 0, yellow: 0, red: 0,
  loss: 0, counter: 0, counterWon: 0, steal: 0, blocks: 0, timeout: 0, other: 0,
  assists: 0, fastGoals: 0,
});

function countOwn(s, type) {
  const a = ACTIONS[type];
  if (a.shot) {
    s.shots++;
    if (a.penalty) s.penShots++;
    if (a.shot === 'goal') { s.goals++; if (a.penalty) s.penGoals++; }
    if (a.shot === 'save') s.saved++;
    if (a.shot === 'block') s.blocked++;
    if (a.shot === 'post') s.post++;
    if (a.shot === 'out') s.out++;
  } else if (type === 'red') s.red++;
  else if (a.out) s.definitive++;
  else s[type]++;
}
function countWon(s, type) {
  if (ACTIONS[type].rel === 'block') s.blocks++;
  else if (ACTIONS[type].rel === 'counter') s.counterWon++;
  else if (type === 'penFoul') s.penWon++;
  else s.exclWon++;
}

export const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
export const hasActivity = (s) => Object.values(s).some((v) => v > 0);

export function score(m, period = null) {
  const r = [0, 0];
  for (const ev of m.events) if (ACTIONS[ev.type].shot === 'goal' && (period === null || ev.period === period)) r[ev.team]++;
  return r;
}

export function stats(m) {
  const teams = [emptyStats(), emptyStats()];
  const players = [new Map(), new Map()];
  const unknown = [emptyStats(), emptyStats()];
  const keepers = [new Map(), new Map()];
  m.teams.forEach((t, i) => t.players.forEach((p) => players[i].set(p.id, emptyStats())));
  const who = (team, id) => players[team].get(id) || unknown[team];

  for (const ev of m.events) {
    const a = ACTIONS[ev.type];
    countOwn(teams[ev.team], ev.type);
    countOwn(who(ev.team, ev.player), ev.type);
    if (ev.fast) for (const s of [teams[ev.team], who(ev.team, ev.player)]) s.fastGoals++;
    if (ev.assist) for (const s of [teams[ev.team], who(ev.team, ev.assist)]) s.assists++;
    if (a.rel) {
      const rival = 1 - ev.team;
      countWon(teams[rival], ev.type);
      if (ev.rel) countWon(who(rival, ev.rel), ev.type);
    }
    if (a.shot === 'goal' || a.shot === 'save') {
      const id = keeperOf(m, ev);
      if (id) {
        const map = keepers[1 - ev.team];
        const k = map.get(id) || { saves: 0, conceded: 0, penSaves: 0 };
        if (a.shot === 'goal') k.conceded++;
        else { k.saves++; if (a.penalty) k.penSaves++; }
        map.set(id, k);
      }
    }
  }
  return { teams, players, unknown, keepers };
}

/** Faltas personales (exclusiones y penaltis cometidos) y si ha quedado fuera del partido. */
export function capStatus(m, team, id) {
  let fouls = 0;
  let out = false;
  for (const ev of m.events) {
    if (ev.team !== team || ev.player !== id) continue;
    if (ACTIONS[ev.type].personal) fouls++;
    if (ACTIONS[ev.type].out) out = true;
  }
  return { fouls, out: out || fouls >= 3 };
}

/** Zonas de tiro: izquierda, centro y derecha; dentro de los 6 m, hasta medio campo y desde campo propio. */
export function shotZones(shots) {
  const z = Array.from({ length: 9 }, () => ({ goals: 0, shots: 0 }));
  for (const ev of shots) {
    const p = attackPos(ev);
    if (!p) continue;
    const i = (p.d <= 6 ? 0 : p.d <= POOL.length / 2 ? 3 : 6) + (p.s < 1 / 3 ? 0 : p.s < 2 / 3 ? 1 : 2);
    z[i].shots++;
    if (ACTIONS[ev.type].shot === 'goal') z[i].goals++;
  }
  return z;
}

/** Zonas de la portería vista de frente: izquierda, centro y derecha, arriba y abajo. */
export const SPOT_NAMES = ['arriba a la izquierda', 'arriba al centro', 'arriba a la derecha', 'abajo a la izquierda', 'abajo al centro', 'abajo a la derecha'];
export const spotZone = (p) => (p.y < 0.5 ? 0 : 3) + (p.x < 1 / 3 ? 0 : p.x < 2 / 3 ? 1 : 2);
export function spotZones(shots) {
  const z = Array.from({ length: 6 }, () => ({ goals: 0, saves: 0, shots: 0 }));
  for (const ev of shots) {
    if (!ev.spot) continue;
    const cell = z[spotZone(ev.spot)];
    cell.shots++;
    if (ACTIONS[ev.type].shot === 'goal') cell.goals++;
    else cell.saves++;
  }
  return z;
}

/* ---------- Ficheros ---------- */

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v, lo, hi, dflt) => (Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : dflt);
const id = (v) => (typeof v === 'string' && /^[a-z0-9]{4,24}$/.test(v) ? v : null);

const point = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) } : null);

/** Reconstruye un partido campo a campo: lo que venga de un fichero ajeno no se da por bueno. */
export function normalizeMatch(raw) {
  if (!raw || raw.format !== FORMAT || !Array.isArray(raw.teams) || raw.teams.length !== 2 || !Array.isArray(raw.events)) {
    throw new Error('Este fichero no es un partido de WASP Estadísticas.');
  }
  if (raw.version > VERSION) throw new Error('Este partido se guardó con una versión más nueva de la app. Actualízala y vuelve a probar.');
  const periods = int(raw.periods, 1, 8, 4);
  const periodSeconds = int(raw.periodSeconds, 60, 5940, 480);
  const teams = raw.teams.map((t) => {
    const seen = new Set();
    const players = (Array.isArray(t?.players) ? t.players : []).slice(0, 30)
      .map((p) => ({ id: id(p?.id), cap: int(p?.cap, 0, 99, 0), name: str(p?.name, 40), ref: id(p?.ref) }))
      .filter((p) => p.id && !seen.has(p.id) && seen.add(p.id));
    if (!players.length) throw new Error('El fichero está incompleto: falta la lista de jugadores.');
    const keepers = (Array.isArray(t.keepers) ? t.keepers : [])
      .filter((k) => seen.has(k?.player))
      .map((k) => ({ player: k.player, period: int(k.period, 1, periods, 1), t: int(k.t, 0, 5999, periodSeconds) }));
    if (!keepers.length) keepers.push({ player: players[0].id, period: 1, t: periodSeconds });
    return { name: str(t.name, 40), ref: id(t.ref), players, reserve: seen.has(t.reserve) ? t.reserve : null, keepers };
  });
  const has = (team, v) => (teams[team].players.some((p) => p.id === v) ? v : null);
  const used = new Set();
  const events = raw.events.slice(0, 5000)
    .filter((e) => e && Object.hasOwn(ACTIONS, e.type) && (e.team === 0 || e.team === 1))
    .map((e) => {
      let eid = id(e.id);
      if (!eid || used.has(eid)) eid = uid();
      used.add(eid);
      return {
        id: eid, type: e.type, team: e.team, player: has(e.team, e.player), rel: has(1 - e.team, e.rel), pos: point(e.pos), spot: ACTIONS[e.type].spot ? point(e.spot) : null,
        period: int(e.period, 1, periods, 1), t: int(e.t, 0, 5999, 0), at: int(e.at, 0, 1e14, 0), note: str(e.note, 200),
        // Solo se guardan si se han apuntado: contraataque, quién da el pase y cómo acabó la superioridad.
        ...(isPlayGoal(e.type) && e.fast === true ? { fast: true } : {}),
        ...(isPlayGoal(e.type) && has(e.team, e.assist) && e.assist !== e.player ? { assist: e.assist } : {}),
        ...(isPlayGoal(e.type) && ['yes', 'no'].includes(e.power) ? { power: e.power } : {}),
        ...(ACTIONS[e.type].rel === 'won' && e.type !== 'penFoul' && ['goal', 'pen', 'none', 'skip'].includes(e.adv) ? { adv: e.adv } : {}),
      };
    });
  const shootout = (Array.isArray(raw.shootout) ? raw.shootout : []).slice(0, 200)
    .filter((s) => s && (s.team === 0 || s.team === 1) && ['goal', 'save', 'out'].includes(s.result))
    .map((s) => ({ team: s.team, player: has(s.team, s.player), result: s.result }));
  const now = Date.now();
  const c = raw.clock || {};
  return {
    format: FORMAT, version: VERSION, id: id(raw.id) || uid(),
    createdAt: int(raw.createdAt, 0, 1e14, now), updatedAt: int(raw.updatedAt, 0, 1e14, now), finished: raw.finished === true,
    // Los partidos de antes no lo dicen: son de amateur.
    rules: raw.rules === 'federado' ? 'federado' : 'amateur', periods, periodSeconds, only: raw.only === 0 || raw.only === 1 ? raw.only : null,
    field: raw.field !== false, goal: raw.goal !== false, swapped: raw.swapped === true, period: int(raw.period, 1, periods, 1),
    clock: {
      running: c.running === true,
      remaining: Number.isFinite(c.remaining) ? clamp(c.remaining, 0, 5999) : periodSeconds,
      startedAt: int(c.startedAt, 0, 1e14, 0),
      ...(c.running !== true && c.auto > 0 ? { auto: int(c.auto, 1, 1e14, 1) } : {}),
    },
    teams, events, shootout,
  };
}

function parseJson(text) {
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error('No se puede leer: el fichero no es de esta app o está dañado.'); }
}
/** Equipos guardados que vienen en una copia de seguridad, sin revisar. */
export const rawTeams = (text) => { const d = parseJson(text); return Array.isArray(d?.teams) && d.format === `${FORMAT}-copia` ? d.teams : []; };

/** Entrenamientos de un fichero: uno suelto o los de una copia, sin revisar. */
export const rawTrainings = (text) => { const d = parseJson(text); return d?.format === 'wasp-entrenamiento' ? [d] : Array.isArray(d?.trainings) && d.format === `${FORMAT}-copia` ? d.trainings : []; };

/** Lee un fichero compartido (un partido) o una copia de seguridad (varios). */
export function parseFile(text) {
  const data = parseJson(text);
  if (data?.format === 'wasp-entrenamiento') return [];
  const list = data?.format === `${FORMAT}-copia` && Array.isArray(data.matches) ? data.matches : [data];
  return list.map(normalizeMatch);
}
export function serializeMatch(m, now = Date.now()) {
  const copy = structuredClone(m);
  stopClock(copy, now);
  return JSON.stringify(copy);
}
export const serializeBackup = (list, teams = [], trainings = []) =>
  JSON.stringify({ format: `${FORMAT}-copia`, version: VERSION, teams, trainings, matches: list.map((m) => JSON.parse(serializeMatch(m))) });

export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'equipo';
export const isoDay = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fileName = (m) => `wasp-${isoDay(m.createdAt)}-${slug(teamName(m, 0))}-${slug(teamName(m, 1))}.txt`;
export const playerOrder = (m, team) => [...m.teams[team].players].sort((a, b) => a.cap - b.cap);
