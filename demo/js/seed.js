// Partidos inventados para la demo.
import { addEvent, createMatch, goToPeriod } from './model.js';
import { applyLineup, addPerson, createTeam } from './squad.js';
import { saveMatch, saveTeam } from './store.js';

export function seed() {
  let n = 11;
  const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const team = createTeam('Medusas');
  ['Leo', 'Marta', 'Iris', 'Bruno', 'Nora', 'Hugo', 'Alba', 'Dani', 'Vera', 'Izan', 'Lola', 'Teo', 'Gala'].forEach((name, i) => addPerson(team, name, i + 1));
  saveTeam(team);
  const done = [];
  [['Tritones', 28], ['Delfines', 21], ['Calamares', 14], ['Nutrias', 0]].forEach(([rival, days], k) => {
    const live = days === 0;
    const m = createMatch({ names: ['', rival], now: Date.now() - days * 864e5 });
    applyLineup(m, 0, team, done);
    const total = live ? 3 : 4;
    for (let period = 1; period <= total; period++) {
      if (period > 1) goToPeriod(m, period);
      const until = live && period === total ? 252 : 10;
      for (let t = 470 - Math.floor(rnd() * 20); t > until; t -= 14 + Math.floor(rnd() * 26)) {
        const side = rnd() < 0.55 ? 0 : 1;
        const cap = (i) => { const n = 2 + Math.floor(rnd() ** 1.4 * 11); return m.teams[i].players.find((p) => p.cap === n).id; };
        const type = pick(['goal', 'save', 'save', 'out', 'post', 'block', 'excl', 'loss', 'steal', 'steal', 'counter', 'penGoal', 'goal']);
        const d = 0.08 + rnd() * 0.26;
        const y = 0.2 + rnd() * 0.6;
        const attack = ['excl', 'steal'].includes(type) ? 1 - side : side;
        addEvent(m, { type, team: side, player: cap(side), rel: ['excl', 'block'].includes(type) ? cap(1 - side) : null, period, t, at: t,
          pos: type === 'penGoal' ? null : { x: attack === 0 ? 1 - d : d, y },
          spot: ['goal', 'save', 'penGoal'].includes(type) ? { x: 0.05 + rnd() * 0.9, y: 0.1 + rnd() * 0.8 } : null });
      }
    }
    if (live) m.clock.remaining = 252;
    else m.finished = true;
    saveMatch(m);
    done.push(m);
  });
}
