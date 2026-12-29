// Partidos de ejemplo que vienen con la app, con sus dos equipos guardados. Todo es inventado.
// El principal, contra las Orcas, es amateur y lleva los dos equipos; la temporada son cinco federados.
import { addEvent, createMatch, goToPeriod, parseTime } from './model.js';
import { SEASON } from './demo-season.js';
import { TEAM_FORMAT, person, sidesOf } from './squad.js';

export const DEMO_ID = 'partidodemo';
export const SEASON_IDS = SEASON.map((_, i) => `${DEMO_ID}${i + 1}`);
export const isDemo = (m) => m.id === DEMO_ID || SEASON_IDS.includes(m.id);
export const DEMO_TEAMS = ['demoequipoa', 'demoequipob'];
const DATE = Date.UTC(2026, 11, 20, 17);

const TEAMS = [
  ['Pulpos', ['Nora', 'Hugo', 'Vega', 'Bruno', 'Lía', 'Darío', 'Candela', 'Óscar', 'Irene', 'Samuel', 'Aitana', 'Rubén', 'Marcos', 'Julia', 'Pau']],
  ['Orcas', ['Gael', 'Carla', 'Iván', 'Noa', 'Adrián', 'Berta', 'Leo', 'Martina', 'Unai', 'Elsa', 'Raúl', 'Inés', 'Tomás', 'Abril', 'Joel']],
];

// Una acción por línea: reloj, equipo (A blanco, B azul), acción, gorro, gorro rival,
// metros a la portería, banda (0 izquierda a 1 derecha de quien ataca) y sitio de la portería.
// En un gol, además: `a9` si da el pase el 9 y `c` si es de contraataque.
const PERIODS = [`
7:44 B save 7 - 7 .35 .5 .7
7:20 A out 9 - 6.5 .7
7:02 B goal 10 - 5.5 .3 .1 .2 a4 c
6:41 A block 4 5 6 .45
6:24 B loss 6 - 8 .6
6:08 B excl 3 7 3 .5
5:55 A goal 11 - 4.5 .8 .9 .85
5:33 B post 9 - 6 .2
5:15 A counter 7 4 2.5 .5
4:58 B save 4 - 5 .75 .2 .8
4:40 A steal 8 - 6 .4
4:31 A save 8 - 3 .5 .5 .3
4:05 B goal 7 - 2.5 .5 .85 .15 a10 c
3:42 A loss 5 - 7 .3
3:20 A excl 6 10 4 .6
3:06 B goal 8 - 4 .15 .15 .85 a2
2:44 A out 3 - 8 .5
2:21 B block 11 2 6 .5
2:02 B penFoul 5 9 3.5 .45
2:02 A penGoal 4 - - - .12 .8
1:36 B out 12 - 7 .85
1:10 A timeout
0:52 A save 11 - 6 .2 .75 .8
0:30 B steal 6 - 5 .6
0:08 B save 10 - 10 .5 .5 .15`, `
7:42 B goal 4 - 6 .65 .5 .1 a6
7:15 A save 7 - 3 .5 .15 .75
6:50 B save 9 - 5.5 .25 .85 .8
6:33 A post 9 - 5.5 .3
6:12 A steal 3 - 7 .5
5:58 A goal 8 - 2.5 .55 .2 .2 a9 c
5:36 A excl 5 7 2.5 .5
5:22 B goal 10 - 4.5 .8 .92 .2
5:01 A loss 2 - 9 .4
4:44 B out 5 - 8 .4
4:20 B excl 3 8 3 .4
4:08 A save 4 - 5 .15 .15 .25
3:52 A out 10 - 7 .8
3:30 B counter 7 2 2 .5
3:11 A block 11 6 6 .7
2:48 A yellow 6
2:30 A penFoul 6 7 3 .5
2:30 B penSave 10 - - - .3 .7
2:05 A loss 9 - 6 .5
1:44 B goal 11 - 7 .5 .12 .6 a3
1:20 B timeout
0:58 A save 3 - 8 .6 .5 .6
0:35 B steal 8 - 8 .3
0:12 B post 4 - 9 .55`, `
7:45 A goal 11 - 5 .75 .88 .12 a5
7:19 B save 8 - 5 .2 .15 .2
7:00 B excl 5 9 4 .5
6:46 A goal 4 - 4.5 .2 .1 .15 a8
6:20 B loss 9 - 8 .7
6:02 A steal 10 - 6 .6
5:47 A save 7 - 2.5 .5 .8 .3
5:25 B goal 10 - 6.5 .35 .5 .85 a12
5:04 A out 2 - 9 .5
4:41 B block 7 5 3 .5
4:22 B excl 3 7 2.5 .5
4:09 A goal 9 - 5 .85 .9 .6
3:48 B save 2 - 8 .5 .5 .75
3:25 A loss 8 - 4 .5
3:03 A excl 6 8 4 .3
2:50 B save 4 - 4 .8 .88 .8
2:31 A counter 7 2 3 .4
2:10 B goal 7 - 2 .5 .15 .15 a4
1:45 B penFoul 9 11 3 .3
1:45 A penMiss 11
1:18 B out 10 - 7 .3
0:49 A save 5 - 7 .4 .35 .8
0:20 B loss 12 - 9 .5`, `
7:38 A goal 7 - 2 .5 .5 .85 a10 c
7:12 B out 6 - 8 .7
6:55 A block 9 4 5 .3
6:33 B goal 9 - 5 .15 .88 .85 a2
6:08 A save 11 - 5.5 .8 .12 .8
5:50 A excl 8 10 3 .6
5:37 B goal 4 - 4 .75 .12 .12 a6
5:10 A timeout
4:52 B excl 11 4 4 .5
4:38 A post 4 - 5 .2
4:15 B loss 5 - 7 .4
3:57 A goal 9 - 6.5 .6 .9 .15
3:33 B save 7 - 3 .5 .3 .35
3:10 A out 8 - 4 .4
2:46 B steal 2 - 6 .5
2:30 A penFoul 3 7 2.5 .5
2:30 B penGoal 8 - - - .85 .8
2:02 A save 5 - 8 .5 .5 .2
1:40 B counter 10 4 3 .6
1:15 B yellow 9
0:55 A block 10 6 7 .5
0:34 B save 12 - 6 .8 .85 .25
0:15 A save 14 - 6 .3 .7 .7
0:04 B other 15`];

const DEFENDS = new Set(['excl', 'penFoul', 'steal']);

const personId = (i, cap) => `demop${'ab'[i]}${cap}`;

export const demoTeams = () => TEAMS.map(([name, people], i) => ({
  format: TEAM_FORMAT, id: DEMO_TEAMS[i], name, createdAt: DATE, updatedAt: DATE,
  players: people.map((p, n) => ({ id: personId(i, n + 1), name: p, cap: n + 1, out: false })),
}));

/** Enlaza con sus equipos un ejemplo antiguo que alguien ya ha editado, sin cambiar nada más. */
export function linkDemo(m) {
  m.teams.forEach((side, i) => {
    if (side.ref) return;
    side.ref = DEMO_TEAMS[i];
    side.players.forEach((p) => {
      const n = TEAMS[i][1].indexOf(p.name);
      if (p.id === `demo${'ab'[i]}${n + 1}`) p.ref = personId(i, n + 1);
    });
  });
  return m;
}

/** Equipos del ejemplo que no se usan en ninguno de estos partidos. */
export const unusedDemoTeams = (teams, matches) => teams.filter((t) => DEMO_TEAMS.includes(t.id) && !sidesOf(t, matches).length);

/** Apunta las acciones escritas en `periods` y deja el partido terminado. `key`: principio de sus identificadores. */
function play(m, periods, key) {
  const num = (v) => (v === undefined || v === '-' ? null : Number(v));
  periods.forEach((text, i) => {
    if (i) goToPeriod(m, i + 1);
    for (const line of text.trim().split('\n')) {
      const [clock, side, type, cap, rel, metres, wing, x, y, ...more] = line.split(' ');
      const team = side === 'A' ? 0 : 1;
      const attacker = DEFENDS.has(type) ? 1 - team : team;
      const d = num(metres) === null ? null : num(metres) / 25;
      const n = m.events.length;
      addEvent(m, {
        id: `${key}${String(n).padStart(3, '0')}`, type, team, t: parseTime(clock), at: m.createdAt + n * 1000,
        player: num(cap) && `demo${side.toLowerCase()}${cap}`,
        rel: num(rel) && `demo${team ? 'a' : 'b'}${rel}`,
        pos: d === null ? null : attacker === 0 ? { x: 1 - d, y: num(wing) } : { x: d, y: 1 - num(wing) },
        spot: num(x) === null ? null : { x: num(x), y: num(y) },
        ...(more.includes('c') ? { fast: true } : {}),
        ...Object.fromEntries(more.filter((w) => w[0] === 'a').map((w) => ['assist', `demo${side.toLowerCase()}${w.slice(1)}`])),
        note: type === 'other' ? 'Aviso por perder tiempo' : '',
      });
    }
  });
  m.clock.remaining = 0;
  m.finished = true;
  return m;
}

export function demoMatch() {
  const m = createMatch({ names: TEAMS.map(([name]) => name), now: DATE });
  m.id = DEMO_ID;
  m.teams.forEach((side, i) => {
    side.players.forEach((p, n) => { p.id = `demo${'ab'[i]}${p.cap}`; p.name = TEAMS[i][1][n]; p.ref = personId(i, p.cap); });
    side.ref = DEMO_TEAMS[i];
    side.keepers = [{ player: side.players[0].id, period: 1, t: m.periodSeconds }];
  });
  // Cambio de portero en el descanso, para que se vean las paradas de cada uno.
  m.teams[0].keepers.push({ player: 'demoa13', period: 3, t: m.periodSeconds });
  return play(m, PERIODS, 'demo');
}

const SHOT = { G: 'goal', P: 'save', F: 'out' };
/** Los partidos federados. Si alguien ha cambiado nombres en el equipo guardado, salen los suyos. */
export function seasonMatches(team = demoTeams()[0]) {
  return SEASON.map(({ rival, day, change, pens = '', periods }, k) => {
    const m = createMatch({ names: [team.name, rival], rules: 'federado', caps: 15, only: 0, now: Date.parse(`${day}T17:00:00Z`) });
    m.id = SEASON_IDS[k];
    m.teams[0].ref = team.id;
    m.teams.forEach((side, i) => {
      side.players.forEach((p) => {
        p.id = `demo${'ab'[i]}${p.cap}`;
        const who = i ? null : person(team, personId(0, p.cap));
        if (who) { p.name = who.name; p.ref = who.id; }
      });
      side.reserve = null;
      side.keepers = [{ player: side.players[0].id, period: 1, t: m.periodSeconds }];
    });
    if (change) m.teams[0].keepers.push({ player: 'demoa13', period: 3, t: m.periodSeconds });
    play(m, periods, `demo${k + 1}x`);
    const takers = [11, 9, 4, 7, 6];
    m.shootout = pens.split(' ').filter(Boolean).flatMap((round, n) => [...round].map((r, i) => ({ team: i, player: i ? null : `demoa${takers[n]}`, result: SHOT[r] })));
    return m;
  });
}

/** Un ejemplo tal como viene, sin que nadie lo haya cambiado. */
export const isPristineDemo = (m) => isDemo(m) && m.updatedAt === m.createdAt;
