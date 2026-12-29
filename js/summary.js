// Imagen con el resumen de un partido, para enviarla a quien no tiene la app.
import { pct, playerOrder, score, stats, teamName } from './model.js';
import { DEMO_ID } from './demo.js';
import { shootoutText } from './rules.js';

const W = 1080;
const H = 1350;
const C = { ground: '#06151c', panel: '#0c222c', edge: '#24505f', mute: '#9dbfc9', ink: '#effafb', aqua: '#3ff0cf', gold: '#ffd23f', team: ['#e4f1f3', '#3f63ff'] };
const MAX_ROWS = 9;

const loadImage = (src) => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error(`No se puede cargar ${src}`));
  img.src = src;
});

/** Goleadores de un equipo, de más a menos: [{ name, goals }]. Los goles sin gorro van al final. */
export function scorers(m, team, st = stats(m)) {
  const list = playerOrder(m, team).map((p) => ({ name: p.name || `Gorro ${p.cap}`, goals: st.players[team].get(p.id).goals })).filter((x) => x.goals).sort((a, b) => b.goals - a.goals);
  const loose = st.unknown[team].goals;
  return loose ? [...list, { name: 'Sin número', goals: loose }] : list;
}

/** Comparación de los dos equipos. De un equipo que no se ha seguido solo se sabe lo que toca al otro. */
export function facts(m, st = stats(m)) {
  const sum = (i, k) => [...st.keepers[i].values()].reduce((n, x) => n + x[k], 0);
  const saves = (i) => `${sum(i, 'saves')} (${pct(sum(i, 'saves'), sum(i, 'saves') + sum(i, 'conceded'))})`;
  const rows = [
    ['Tiros', (i) => st.teams[i].shots], ['Acierto en el tiro', (i) => pct(st.teams[i].goals, st.teams[i].shots)], ['Paradas', saves],
    ['Expulsiones', (i) => st.teams[i].excl], ['Balones robados', (i) => st.teams[i].steal],
  ];
  return rows.map(([label, f]) => [label, ...[0, 1].map((i) => (m.only === null || m.only === i ? String(f(i)) : '–'))]);
}

export async function drawSummary(m) {
  const [logo] = await Promise.all([loadImage('img/avispa.png'), ...['800 80px Oxanium', '700 40px Oxanium', '500 30px Barlow', '600 30px Barlow'].map((f) => document.fonts.load(f))]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const st = stats(m);
  const text = (s, x, y, { font = '500 30px Barlow', color = C.ink, align = 'left', max = W } = {}) => {
    g.font = `${font}, sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    let t = String(s);
    if (g.measureText(t).width > max) { while (t && g.measureText(`${t}…`).width > max) t = t.slice(0, -1); t = `${t.trimEnd()}…`; }
    g.fillText(t, x, y);
  };
  const hex = (x, y, r, color) => {
    g.beginPath();
    for (let i = 0; i < 6; i++) g.lineTo(x + r * Math.sin((i * Math.PI) / 3), y - r * Math.cos((i * Math.PI) / 3));
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  const box = (x, y, w, h) => { g.fillStyle = C.panel; g.fillRect(x, y, w, h); };

  g.fillStyle = C.ground;
  g.fillRect(0, 0, W, H);

  // Cabecera
  hex(104, 98, 58, '#f3fbfc');
  const lw = 84;
  g.drawImage(logo, 104 - lw / 2, 98 - (lw * logo.height) / logo.width / 2, lw, (lw * logo.height) / logo.width);
  text('WASP Estadísticas', 184, 92, { font: '700 40px Oxanium' });
  const date = new Date(m.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  text(m.id === DEMO_ID ? 'Partido demo, datos inventados' : date, 184, 134, { color: C.mute });
  if (!m.finished) text(`En juego, ${m.period}ª parte`, W - 48, 92, { font: '600 30px Barlow', color: C.gold, align: 'right' });

  // Marcador
  const goals = score(m);
  [0, 1].forEach((i) => {
    const x = i ? 810 : 270;
    hex(x, 214, 20, C.team[i]);
    // Un nombre largo se encoge antes de cortarse.
    g.font = '700 44px Oxanium, sans-serif';
    const size = Math.max(26, Math.min(44, Math.floor((44 * 480) / g.measureText(teamName(m, i)).width)));
    text(teamName(m, i), x, 280, { font: `700 ${size}px Oxanium`, align: 'center', max: 480 });
    text(goals[i], x, 440, { font: '800 170px Oxanium', align: 'center', color: goals[i] > goals[1 - i] ? C.aqua : C.ink });
  });
  text('-', W / 2, 420, { font: '800 110px Oxanium', align: 'center', color: C.mute });

  if (m.shootout.length) text(shootoutText(m), W / 2, 468, { font: '600 30px Barlow', align: 'center', color: C.gold });

  // Goles por parte
  box(48, 482, W - 96, 116);
  const step = (W - 96) / m.periods;
  for (let p = 1; p <= m.periods; p++) {
    const x = 48 + step * (p - 0.5);
    text(`${p}ª parte`, x, 524, { font: '500 26px Barlow', color: C.mute, align: 'center', max: step - 8 });
    text(score(m, p).join(' - '), x, 572, { font: '700 38px Oxanium', align: 'center' });
  }

  // Goleadores
  text('Goleadores', 48, 660, { font: '700 34px Oxanium', color: C.aqua });
  [0, 1].forEach((i) => {
    const x = i ? 552 : 48;
    const all = scorers(m, i, st);
    const list = all.length > MAX_ROWS ? all.slice(0, MAX_ROWS - 1) : all;
    list.forEach((s, n) => {
      const y = 708 + n * 38;
      text(s.name, x, y, { font: '600 30px Barlow', max: 380 });
      text(s.goals, x + 480, y, { font: '700 32px Oxanium', color: C.gold, align: 'right' });
    });
    const rest = all.slice(list.length);
    if (rest.length) text(`y ${rest.length} más`, x, 708 + list.length * 38, { color: C.mute });
    if (!all.length) text('Sin goles', x, 708, { color: C.mute });
  });

  // Comparación
  const rows = facts(m, st);
  box(48, 1052, W - 96, 34 + rows.length * 44);
  rows.forEach(([label, a, b], n) => {
    const y = 1102 + n * 44;
    text(a, 90, y, { font: '700 32px Oxanium' });
    text(label, W / 2, y, { align: 'center', color: C.mute });
    text(b, W - 90, y, { font: '700 32px Oxanium', align: 'right' });
  });
  return canvas;
}
