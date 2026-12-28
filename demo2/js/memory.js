// Demo: los datos viven solo en memoria. Nunca toca los partidos guardados en la app de verdad.
export const box = Object.create({
  getItem(k) { return this[k] ?? null; },
  setItem(k, v) { this[k] = String(v); },
  removeItem(k) { delete this[k]; },
});
