// Equipos guardados y personas. Sin pantalla: se puede probar con `node --test`.
//
// Un equipo guardado tiene personas con identificador propio. En cada partido, el lado enlazado
// lleva `ref` = equipo y cada jugador `ref` = persona. El gorro es solo del partido, así que las
// estadísticas siguen a la persona aunque cambie de número.
import { ACTIONS, emptyStats, hasActivity, stats, uid } from './model.js';
import { rulesOf } from './rules.js';

export const TEAM_FORMAT = 'wasp-equipo';

export const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const person = (team, id) => (id && team.players.find((p) => p.id === id)) || null;
export const sortedPeople = (team) => [...team.players].sort((a, b) => a.cap - b.cap || a.name.localeCompare(b.name, 'es'));

export const createTeam = (name, now = Date.now()) => ({ format: TEAM_FORMAT, id: uid(), name: name.trim(), createdAt: now, updatedAt: now, players: [] });

export function addPerson(team, name, cap) {
  const p = { id: uid(), name: name.trim(), cap, out: false };
  team.players.push(p);
  return p;
}

/** Porteros fijos: salen ya elegidos en los entrenamientos. */
export const fixedKeepers = (team) => sortedPeople(team).filter((p) => p.keeper && !p.out);
export function addKeeperTo(team, name) {
  const known = team.players.find((p) => norm(p.name) === norm(name));
  const cap = [1, 13, 14, 15, ...Array(99).keys()].find((n) => n && !team.players.some((p) => p.cap === n)) ?? 0;
  const p = known || addPerson(team, name.slice(0, 40), cap);
  p.keeper = true;
  p.out = false;
  return p;
}

export function normalizeTeam(raw) {
  const id = (v) => (typeof v === 'string' && /^[a-z0-9]{4,24}$/.test(v) ? v : null);
  const time = (v) => (Number.isFinite(v) && v >= 0 && v < 1e14 ? Math.round(v) : 0);
  if (!raw || raw.format !== TEAM_FORMAT || !id(raw.id) || !Array.isArray(raw.players)) return null;
  const seen = new Set();
  return {
    format: TEAM_FORMAT, id: raw.id, name: typeof raw.name === 'string' ? raw.name.slice(0, 40) : '',
    createdAt: time(raw.createdAt), updatedAt: time(raw.updatedAt),
    players: raw.players.slice(0, 200)
      .map((p) => ({ id: id(p?.id), name: typeof p?.name === 'string' ? p.name.slice(0, 40) : '', cap: Number.isInteger(p?.cap) && p.cap >= 0 && p.cap <= 99 ? p.cap : 0, out: p?.out === true, ...(p?.keeper === true ? { keeper: true } : {}) }))
      .filter((p) => p.id && p.name && !seen.has(p.id) && seen.add(p.id)),
  };
}

/* ---------- Enlazar partidos y equipos ---------- */

/** Crea el equipo con los jugadores con nombre de un lado del partido y lo deja enlazado. */
export function teamFromSide(side, now = Date.now()) {
  const team = createTeam(side.name, now);
  // Un partido que llega de otro dispositivo ya trae identificadores: se respetan.
  if (side.ref) team.id = side.ref;
  side.ref = team.id;
  for (const p of side.players) {
    if (!p.name) { p.ref = null; continue; }
    const made = addPerson(team, p.name, p.cap);
    if (p.ref && !team.players.some((x) => x.id === p.ref)) made.id = p.ref;
    p.ref = made.id;
  }
  return team;
}

const activeIds = (m, i) => new Set(m.events.flatMap((e) => (e.team === i ? [e.player, e.assist] : [e.rel])).filter(Boolean));

/** Parejas propuestas: [{ player, choice }], con choice = persona, 'new' o '' (sin asignar). */
export function proposePairs(team, m, i) {
  const active = activeIds(m, i);
  const used = new Set();
  const free = (list) => { const l = list.filter((x) => !used.has(x.id)); return l.length === 1 ? l[0] : null; };
  const rows = m.teams[i].players.filter((p) => p.name || active.has(p.id)).sort((a, b) => a.cap - b.cap).map((player) => ({ player, choice: null }));
  const pass = (find) => {
    for (const r of rows) {
      if (r.choice) continue;
      const hit = find(r.player);
      if (hit && !used.has(hit.id)) { r.choice = hit.id; used.add(hit.id); }
    }
  };
  pass((p) => (m.teams[i].ref === team.id ? person(team, p.ref) : null));
  pass((p) => p.name && free(team.players.filter((x) => norm(x.name) === norm(p.name))));
  // «Marta» y «Marta Gil», solo si no hay otra con la que confundirla.
  pass((p) => p.name && free(team.players.filter((x) => `${norm(x.name)} `.startsWith(`${norm(p.name)} `) || `${norm(p.name)} `.startsWith(`${norm(x.name)} `))));
  return rows.map((r) => ({ player: r.player, choice: r.choice || (r.player.name && m.teams[i].ref !== team.id ? 'new' : '') }));
}

export function applyPairs(team, m, i, pairs) {
  const side = m.teams[i];
  side.ref = team.id;
  for (const p of side.players) p.ref = null;
  for (const { player, choice } of pairs) {
    if (!choice) continue;
    const who = choice === 'new' ? addPerson(team, player.name || `Gorro ${player.cap}`, player.cap) : person(team, choice);
    player.ref = who.id;
    player.name = who.name;
  }
}
export function unlink(side) {
  side.ref = null;
  for (const p of side.players) p.ref = null;
}

/** Pone una persona del equipo (o una nueva) en un gorro del partido. Devuelve null si ya jugaba con otro. */
export function assign(team, side, player, { id = null, name = '' }) {
  let who = id ? person(team, id) : team.players.find((x) => norm(x.name) === norm(name) && !side.players.some((p) => p !== player && p.ref === x.id));
  if (!who && team.players.some((x) => norm(x.name) === norm(name))) return null;
  if (!who) who = addPerson(team, name, player.cap);
  if (side.players.some((p) => p !== player && p.ref === who.id)) return null;
  player.ref = who.id;
  player.name = who.name;
  return who;
}

/** Lados de partidos enlazados a un equipo, del más antiguo al más nuevo. */
export const sidesOf = (team, matches) =>
  matches.flatMap((m) => [0, 1].filter((i) => m.teams[i].ref === team.id).map((i) => ({ m, i }))).sort((a, b) => a.m.createdAt - b.m.createdAt);

/** Al tocar el partido `m`, su número pasa a ser el habitual de quienes no tengan otro más reciente. */
export function updateCaps(team, matches, m) {
  const latest = new Map();
  for (const { m: mm, i } of sidesOf(team, matches)) for (const p of mm.teams[i].players) if (p.ref) latest.set(p.ref, { id: mm.id, cap: p.cap });
  for (const p of team.players) if (latest.get(p.id)?.id === m.id) p.cap = latest.get(p.id).cap;
}

/* ---------- Partido nuevo con un equipo guardado ---------- */

/** Rellena un lado con la plantilla. Devuelve los nombres que no caben: número repetido o equipo lleno. */
export function applyLineup(m, i, team, matches) {
  const sides = sidesOf(team, matches);
  const seen = new Map();
  sides.forEach(({ m: mm, i: ii }, n) => mm.teams[ii].players.forEach((p) => p.ref && seen.set(p.ref, n + 1)));
  const at = (p) => seen.get(p.id) || 0;
  const { caps: usual, maxCaps, twoKeepers } = rulesOf(m);
  const caps = new Map();
  const skipped = [];
  const players = [];
  for (const p of team.players.filter((x) => !x.out).sort((a, b) => at(b) - at(a))) {
    const last = caps.get(p.cap);
    // Dos con el mismo número solo entran si ya lo compartieron en su último partido (porteros).
    if (last === undefined ? caps.size >= maxCaps : !(last > 0 && last === at(p))) { skipped.push(p.name); continue; }
    caps.set(p.cap, at(p));
    players.push({ id: uid(), cap: p.cap, name: p.name, ref: p.id });
  }
  for (let c = 1; c <= usual && caps.size < maxCaps; c++) if (!caps.has(c)) { caps.set(c, 0); players.push({ id: uid(), cap: c, name: '', ref: null }); }
  const lastSide = sides.at(-1);
  const lastKeeper = lastSide?.m.teams[lastSide.i].players.find((p) => p.id === lastSide.m.teams[lastSide.i].keepers[0].player);
  const keeper = players.find((p) => p.ref && p.ref === lastKeeper?.ref) || players.find((p) => p.cap === (lastKeeper?.cap ?? 1)) || players[0];
  // Suplente: el del último partido, otro de los porteros del equipo o quien lleve el 13.
  const lastReserve = lastSide?.m.teams[lastSide.i].players.find((p) => p.id === lastSide.m.teams[lastSide.i].reserve)?.ref;
  const bench = players.filter((p) => p !== keeper);
  const reserve = twoKeepers ? bench.find((p) => p.ref && p.ref === lastReserve) || bench.find((p) => person(team, p.ref)?.keeper) || bench.find((p) => p.cap === 13) : null;
  m.teams[i] = { name: team.name, ref: team.id, players, reserve: reserve?.id ?? null, keepers: [{ player: keeper.id, period: 1, t: m.periodSeconds }] };
  return skipped;
}

/* ---------- Totales ---------- */

const NO_KEEPER = () => ({ saves: 0, conceded: 0, penSaves: 0 });
export function sum(rows) {
  const s = emptyStats();
  const k = NO_KEEPER();
  for (const r of rows) {
    for (const key of Object.keys(s)) s[key] += r.s[key];
    for (const key of Object.keys(k)) k[key] += r.k[key];
  }
  return { s, k };
}

/** Partidos de cada persona con alguna acción apuntada: Map persona -> [{ m, i, player, s, k }]. */
export function careers(team, sides) {
  const out = new Map(team.players.map((p) => [p.id, []]));
  for (const { m, i } of sides) {
    const st = stats(m);
    for (const player of m.teams[i].players) {
      if (!out.has(player.ref)) continue;
      const s = st.players[i].get(player.id);
      const k = st.keepers[i].get(player.id) || NO_KEEPER();
      if (hasActivity(s) || hasActivity(k)) out.get(player.ref).push({ m, i, player, s, k });
    }
  }
  return out;
}

export const shotsOf = (row) => row.m.events.filter((e) => e.team === row.i && e.player === row.player.id && ACTIONS[e.type].shot);
