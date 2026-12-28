// Los partidos viven en el almacenamiento del navegador, una entrada por partido.
// Se escribe en cada toque, así que cerrar la app a medias no pierde nada.
import { normalizeMatch } from './model.js';
import { normalizeTeam } from './squad.js';
import { DEMO_ID, demoMatch } from './demo.js';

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

export function saveMatch(m) {
  m.updatedAt = Date.now();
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

export const deleteMatch = (id) => localStorage.removeItem(PREFIX + id);

/** Pone el partido demo original, sin marcarlo como cambiado. */
export const putDemo = () => write(PREFIX + DEMO_ID, demoMatch());

/** Lo añade una sola vez por dispositivo: si alguien lo borra, no vuelve solo. */
export function seedDemo() {
  const KEY = 'wasp:demo';
  try {
    if (localStorage.getItem(KEY)) return;
    if (!localStorage.getItem(PREFIX + DEMO_ID)) localStorage.setItem(PREFIX + DEMO_ID, JSON.stringify(demoMatch()));
    localStorage.setItem(KEY, '1');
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
  if (touch) team.updatedAt = Date.now();
  return write(TEAM + team.id, team);
}
export const loadTeam = (id) => (id ? readTeam(TEAM + id) : null);
export const listTeams = () => Object.keys(localStorage).filter((k) => k.startsWith(TEAM)).map(readTeam).filter(Boolean)
  .sort((a, b) => a.name.localeCompare(b.name, 'es'));
export const deleteTeam = (id) => localStorage.removeItem(TEAM + id);
