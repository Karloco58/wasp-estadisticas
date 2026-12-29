// Los partidos viven en el almacenamiento del navegador, una entrada por partido.
// Se escribe en cada toque, así que cerrar la app a medias no pierde nada.
import { normalizeMatch, remaining } from './model.js';
import { normalizeTeam, sidesOf } from './squad.js';
import { normalizeTraining } from './training.js';
import { WASP_TEAM, demoTrainings, waspTeam } from './demo-training.js';
import { DEMO_ID, DEMO_TEAMS, demoMatch, demoTeams, isPristineDemo, linkDemo, unusedDemoTeams } from './demo.js';

const PREFIX = 'wasp:partido:';
let onError = () => {};
export const setErrorHandler = (fn) => { onError = fn; };

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(err);
    onError();
    return false;
  }
}

/* La misma app abierta en dos ventanas: lo que se quedó antiguo en una ya no se guarda. */
const stale = new WeakSet();
export const discard = (item) => stale.add(item);
/** Clave de lo que está abierto en pantalla, para saber si otra ventana lo cambia. */
export const keyOf = (item) => ({ 'wasp-equipo': TEAM, 'wasp-entrenamiento': TRAINING }[item.format] || PREFIX) + item.id;
/** ¿Lo guardado es distinto de lo que hay en pantalla? */
export function changedElsewhere(item) {
  try {
    const raw = localStorage.getItem(keyOf(item));
    return raw !== null && JSON.parse(raw).updatedAt !== item.updatedAt;
  } catch { return false; }
}

export function saveMatch(m, touch = true) {
  if (stale.has(m)) return false;
  if (touch) m.updatedAt = Date.now();
  return write(PREFIX + m.id, m);
}

export function loadMatch(id) {
  try {
    const raw = localStorage.getItem(PREFIX + id);
    return raw ? normalizeMatch(JSON.parse(raw)) : null;
  } catch (err) {
    console.error(err);
    return null;
  }
}

export function listMatches() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => loadMatch(k.slice(PREFIX.length)))
    .filter(Boolean)
    // El ejemplo va siempre al final, detrás de los partidos propios.
    .sort((a, b) => (a.id === DEMO_ID) - (b.id === DEMO_ID) || b.createdAt - a.createdAt);
}

/** Alguna parte se está jugando ahora mismo. Un reloj olvidado que ya llegó a cero no cuenta. */
export const clockRunning = () => listMatches().some((m) => m.clock.running && !m.finished && remaining(m) > 0);

/** Lo guardado que no se puede abrir: [{ key, raw }]. */
export function listDamaged() {
  const read = [[PREFIX, normalizeMatch], [TEAM, normalizeTeam], [TRAINING, normalizeTraining]];
  return Object.keys(localStorage).flatMap((key) => {
    const kind = read.find(([p]) => key.startsWith(p));
    if (!kind) return [];
    const raw = localStorage.getItem(key);
    try { if (kind[1](JSON.parse(raw))) return []; } catch { /* dañado */ }
    return [{ key, raw }];
  });
}
export const removeDamaged = (items) => items.forEach(({ key }) => localStorage.removeItem(key));

/* Copia de seguridad: cuándo se hizo la última y qué hay nuevo desde entonces */
const COPY = 'wasp:copia';
const LATER = 'wasp:copia-luego';
const mark = (key, value) => { try { localStorage.setItem(key, String(value)); } catch (err) { console.error(err); } };
export const lastCopy = () => Number(localStorage.getItem(COPY)) || 0;
export const markCopied = (at = Date.now()) => mark(COPY, at);
export const remindLater = (now = Date.now()) => mark(LATER, now + 3 * 864e5);
export function uncopied(matches, trainings) {
  const since = lastCopy();
  return {
    matches: matches.filter((m) => m.finished && !isPristineDemo(m) && m.updatedAt > since).length,
    trainings: trainings.filter((t) => !t.demo && t.shots.length && t.updatedAt > since).length,
  };
}
export const reminderDue = (now = Date.now()) => now >= (Number(localStorage.getItem(LATER)) || 0);

export const deleteMatch = (id) => localStorage.removeItem(PREFIX + id);

/** Pone el partido demo original y sus equipos. Un equipo demo que ya juega en otro partido no se toca. */
export function putDemo() {
  const others = listMatches().filter((m) => m.id !== DEMO_ID);
  for (const t of demoTeams()) if (!loadTeam(t.id) || !sidesOf(t, others).length) saveTeam(t, false);
  return write(PREFIX + DEMO_ID, demoMatch());
}

/** Borra el partido demo y sus equipos si no se usan en otro partido. Devuelve cómo deshacerlo. */
export function deleteDemo() {
  const m = loadMatch(DEMO_ID);
  deleteMatch(DEMO_ID);
  const gone = unusedDemoTeams(listTeams(), listMatches());
  gone.forEach((t) => deleteTeam(t.id));
  return () => { gone.forEach((t) => saveTeam(t, false)); write(PREFIX + DEMO_ID, m); };
}

/** Lo añade una sola vez por dispositivo: si alguien lo borra, no vuelve solo. */
export function seedDemo() {
  const KEY = 'wasp:demo';
  try {
    const done = localStorage.getItem(KEY); // '1': llegó sin equipos; '2': sin entrenamientos; '3': sin contrafaltas provocadas
    if (done === '4') return;
    const m = loadMatch(DEMO_ID);
    if (done === '3') {
      if (m && isPristineDemo(m)) localStorage.setItem(PREFIX + DEMO_ID, JSON.stringify(demoMatch()));
      localStorage.setItem(KEY, '4');
      return;
    }
    if (done !== '2' && (m || !done)) {
      for (const t of demoTeams()) if (!loadTeam(t.id)) localStorage.setItem(TEAM + t.id, JSON.stringify(t));
      localStorage.setItem(PREFIX + DEMO_ID, JSON.stringify(m && !isPristineDemo(m) ? linkDemo(m) : demoMatch()));
    }
    putDemoTrainings();
    localStorage.setItem(KEY, '4');
  } catch (err) {
    console.error(err); // sin sitio para el ejemplo, la app sigue igual
  }
}

/** Pide al navegador que no borre los datos por su cuenta. Puede decir que no. */
export const askPersistence = () => navigator.storage?.persist?.().catch(() => false);

/* Equipos guardados */
const TEAM = 'wasp:equipo:';
function readTeam(key) {
  try { return normalizeTeam(JSON.parse(localStorage.getItem(key))); } catch (err) { console.error(err); return null; }
}
export function saveTeam(team, touch = true) {
  if (stale.has(team)) return false;
  if (touch) team.updatedAt = Date.now();
  return write(TEAM + team.id, team);
}
export const loadTeam = (id) => (id ? readTeam(TEAM + id) : null);
export const listTeams = () => Object.keys(localStorage).filter((k) => k.startsWith(TEAM)).map(readTeam).filter(Boolean)
  .sort((a, b) => DEMO_TEAMS.includes(a.id) - DEMO_TEAMS.includes(b.id) || a.name.localeCompare(b.name, 'es'));
export const deleteTeam = (id) => localStorage.removeItem(TEAM + id);

/* Entrenamientos */
const TRAINING = 'wasp:entreno:';
export function loadTraining(id) {
  try { return normalizeTraining(JSON.parse(localStorage.getItem(TRAINING + id))); } catch (err) { console.error(err); return null; }
}
export function saveTraining(t, touch = true) {
  if (stale.has(t)) return false;
  if (touch) t.updatedAt = Date.now();
  return write(TRAINING + t.id, t);
}
export const listTrainings = () => Object.keys(localStorage).filter((k) => k.startsWith(TRAINING)).map((k) => loadTraining(k.slice(TRAINING.length))).filter(Boolean)
  .sort((a, b) => b.createdAt - a.createdAt);
/** Pone el equipo WASP, si no está, y sus entrenamientos inventados. */
export function putDemoTrainings() {
  if (!loadTeam(WASP_TEAM)) saveTeam(waspTeam(), false);
  return demoTrainings().every((t) => saveTraining(t, false));
}
export const deleteTraining = (id) => localStorage.removeItem(TRAINING + id);
