// Los partidos viven en el almacenamiento del navegador, una entrada por partido.
// Se escribe en cada toque, así que cerrar la app a medias no pierde nada.
import { normalizeMatch } from './model.js';
import { normalizeTeam } from './squad.js';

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
    .sort((a, b) => b.createdAt - a.createdAt);
}

export const deleteMatch = (id) => localStorage.removeItem(PREFIX + id);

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
