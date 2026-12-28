// Entrenamientos de porteros. Sin pantalla: se puede probar con `node --test`.
//
// Una sesión lleva sus porteros y sus tiros, y no se mezcla nunca con los partidos. Quien viene de
// un equipo guardado lleva `ref` = persona, para seguir su evolución aunque se le cambie el nombre.
import { uid } from './model.js';
import { norm } from './squad.js';

export const TRAINING_FORMAT = 'wasp-entrenamiento';
export const TRAINING_VERSION = 1;
export const KINDS = { pen: 'Penaltis', shot: 'Tiros' };
export const RESULTS = { save: 'Parada', goal: 'Gol', out: 'Fuera', post: 'Palo' };

export function createTraining({ kind = 'pen', team = null, teamName = '', keepers = [], shooters = false, now = Date.now() } = {}) {
  const t = { format: TRAINING_FORMAT, version: TRAINING_VERSION, id: uid(), createdAt: now, updatedAt: now, kind, team, teamName, shooters, keepers: [], shots: [] };
  keepers.forEach((k) => addKeeper(t, k));
  return t;
}

export const keeperKey = (k) => k.ref || `n:${norm(k.name)}`;

/** Añade un portero. Devuelve null si ya estaba. */
export function addKeeper(t, { name, ref = null }) {
  const k = { id: uid(), name: name.trim().slice(0, 40), ref };
  if (t.keepers.some((x) => keeperKey(x) === keeperKey(k))) return null;
  t.keepers.push(k);
  return k;
}

/** Apunta un tiro. El sitio solo se guarda si fue a puerta. */
export function addShot(t, { type, keeper, spot = null, shooter = null, at = Date.now() }) {
  const s = { id: uid(), type, keeper, spot: type === 'goal' || type === 'save' ? spot : null, shooter, at };
  t.shots.push(s);
  return s;
}

export function tally(shots) {
  const r = { save: 0, goal: 0, out: 0, post: 0 };
  for (const s of shots) r[s.type]++;
  return { ...r, target: r.save + r.goal, total: shots.length };
}
export const rateOf = (r) => (r.target ? Math.round((100 * r.save) / r.target) : null);

/** Zonas donde más para y donde más le meten. Solo opina si hay al menos dos zonas con `min` tiros y no salen iguales. */
export function bestAndWorst(zones, min = 3) {
  const list = zones.map((z, i) => ({ ...z, i })).filter((z) => z.shots >= min);
  const by = (key) => list.filter((z) => z[key]).sort((a, b) => b[key] / b.shots - a[key] / a.shots || b[key] - a[key])[0] || null;
  const [best, worst] = [by('saves'), by('goals')];
  return list.length < 2 || best?.i === worst?.i ? { best: null, worst: null } : { best, worst };
}

/** Las sesiones se comparan dentro del mismo equipo; las que no tienen equipo van juntas. */
export const groupOf = (t) => t.team || 'sin';

/** Porteros de varias sesiones, sin repetir y por orden de aparición: [{ key, ref, name }]. */
export function keepersIn(sessions) {
  const seen = new Map();
  for (const t of [...sessions].sort((a, b) => a.createdAt - b.createdAt)) {
    for (const k of t.keepers) seen.set(keeperKey(k), { key: keeperKey(k), ref: k.ref, name: k.name });
  }
  return [...seen.values()];
}
export function shotsBy(t, key) {
  const ids = new Set(t.keepers.filter((k) => keeperKey(k) === key).map((k) => k.id));
  return t.shots.filter((s) => ids.has(s.keeper));
}

export function normalizeTraining(raw) {
  const id = (v) => (typeof v === 'string' && /^[a-z0-9]{4,24}$/.test(v) ? v : null);
  const time = (v) => (Number.isFinite(v) && v >= 0 && v < 1e14 ? Math.round(v) : 0);
  const str = (v) => (typeof v === 'string' ? v.slice(0, 40) : '');
  const unit = (v) => Math.min(1, Math.max(0, v));
  if (!raw || raw.format !== TRAINING_FORMAT || !id(raw.id) || !Array.isArray(raw.keepers) || !Array.isArray(raw.shots)) return null;
  if (raw.version > TRAINING_VERSION) return null;
  const seen = new Set();
  const keepers = raw.keepers.slice(0, 30).map((k) => ({ id: id(k?.id), name: str(k?.name), ref: id(k?.ref) }))
    .filter((k) => k.id && k.name && !seen.has(k.id) && seen.add(k.id));
  const used = new Set();
  return {
    format: TRAINING_FORMAT, version: TRAINING_VERSION, id: raw.id, createdAt: time(raw.createdAt), updatedAt: time(raw.updatedAt),
    kind: Object.hasOwn(KINDS, raw.kind) ? raw.kind : 'pen', team: id(raw.team), teamName: str(raw.teamName), shooters: raw.shooters === true, keepers,
    shots: raw.shots.slice(0, 5000).filter((s) => s && Object.hasOwn(RESULTS, s.type) && seen.has(s.keeper)).map((s) => {
      let sid = id(s.id);
      if (!sid || used.has(sid)) sid = uid();
      used.add(sid);
      const p = s.spot;
      const onTarget = s.type === 'goal' || s.type === 'save';
      return {
        id: sid, type: s.type, keeper: s.keeper, spot: onTarget && p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: unit(p.x), y: unit(p.y) } : null,
        shooter: s.shooter && str(s.shooter.name) ? { ref: id(s.shooter.ref), name: str(s.shooter.name) } : null, at: time(s.at),
      };
    }),
  };
}
