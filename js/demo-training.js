// Equipo WASP con sus porteros fijos y dos meses de entrenamientos inventados, marcados como demo.
import { TEAM_FORMAT, addPerson, createTeam } from './squad.js';
import { TRAINING_FORMAT, TRAINING_VERSION } from './training.js';

export const WASP_TEAM = 'equipowasp';
const SESSIONS = 26; // tres por semana durante dos meses
const DAYS = { 1: 'pen', 3: 'shot', 5: 'pen' }; // lunes y viernes penaltis, miércoles tiros

// Acierto al empezar y al acabar, en penaltis y en tiros, y lo que mejora o empeora en cada zona.
const KEEPERS = [
  { id: 'waspjesus', name: 'Jesús', cap: 1, pen: [18, 46], shot: [42, 70], zones: [8, 4, -6, 12, 2, -14] },
  { id: 'wasppablo', name: 'Pablo', cap: 13, pen: [35, 43], shot: [57, 63], zones: [-10, 6, 4, -4, 10, -2] },
  { id: 'waspmarc', name: 'Marc', cap: 14, pen: [8, 40], shot: [30, 62], zones: [-8, 2, -12, 10, 4, 8] },
  { id: 'waspadrian', name: 'Adrián', cap: 15, pen: [38, 27], shot: [62, 50], zones: [6, 10, 8, -12, 0, -10] },
];
const AWAY = { 6: 2, 13: 0, 19: 3 }; // sesión: portero que falta

/** Siempre sale igual: así la demo es la misma en todos los móviles. */
function dice(seed) {
  let n = seed;
  return () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
}

export function waspTeam() {
  const team = createTeam('WASP', 0);
  team.id = WASP_TEAM;
  for (const k of KEEPERS) Object.assign(addPerson(team, k.name, k.cap), { id: k.id, keeper: true });
  return { ...team, format: TEAM_FORMAT };
}

export function demoTrainings(now = Date.now()) {
  const days = [];
  const d = new Date(now);
  d.setHours(20, 0, 0, 0);
  while (days.length < SESSIONS) {
    d.setDate(d.getDate() - 1);
    if (DAYS[d.getDay()]) days.unshift(d.getTime());
  }
  const roll = dice(2026);
  // Reparte las paradas según el acierto buscado: con dados puros no se vería la progresión.
  const due = new Map(KEEPERS.map((k) => [k.id, 0]));
  return days.map((at, n) => {
    const kind = DAYS[new Date(at).getDay()];
    const here = KEEPERS.filter((k, i) => AWAY[n] !== i);
    const shots = [];
    for (let round = 0; round < 12; round++) {
      for (const k of here) {
        const [from, to] = k[kind];
        const chance = from + ((to - from) * n) / (SESSIONS - 1);
        const id = `demo${n}s${shots.length}`;
        const miss = roll();
        if (miss < 0.1) { shots.push({ id, type: miss < 0.06 ? 'out' : 'post', keeper: k.id, spot: null, shooter: null, at }); continue; }
        // Se tira más a los lados que al centro.
        const side = roll();
        const col = side < 0.4 ? 0 : side < 0.58 ? 1 : 2;
        const row = roll() < 0.42 ? 0 : 1;
        const spot = { x: (col + 0.12 + roll() * 0.76) / 3, y: (row + 0.12 + roll() * 0.76) / 2 };
        const want = due.get(k.id) + chance / 100;
        const saved = want + (roll() - 0.5) * 0.9 + k.zones[row * 3 + col] / 75 > 0.75;
        due.set(k.id, want - (saved ? 1 : 0));
        shots.push({ id, type: saved ? 'save' : 'goal', keeper: k.id, spot, shooter: null, at });
      }
    }
    return {
      format: TRAINING_FORMAT, version: TRAINING_VERSION, id: `demoentreno${n}`, createdAt: at, updatedAt: at, kind, team: WASP_TEAM, teamName: 'WASP', demo: true,
      shooters: false, keepers: here.map((k) => ({ id: k.id, name: k.name, ref: k.id })), shots,
    };
  });
}
