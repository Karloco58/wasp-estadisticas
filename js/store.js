// Los partidos viven en el almacenamiento del navegador, una entrada por partido.
// Se escribe en cada toque, así que cerrar la app a medias no pierde nada.
import { normalizeMatch } from './model.js';

const PREFIX = 'wasp:partido:';
let onError = () => {};
export const setErrorHandler = (fn) => { onError = fn; };

export function saveMatch(m) {
  m.updatedAt = Date.now();
  try {
    localStorage.setItem(PREFIX + m.id, JSON.stringify(m));
    return true;
  } catch (err) {
    console.error(err);
    onError();
    return false;
  }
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
