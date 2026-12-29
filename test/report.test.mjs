import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { addEvent, createMatch } from '../js/model.js';
import { demoMatch, demoTeams } from '../js/demo.js';
import { careers, sidesOf, sum } from '../js/squad.js';
import { playerReport, squadReport, squadSheets } from '../js/report.js';
import { buildPdf, glyphs, parsePath, readFont } from '../js/pdf.js';
import { crc32, workbook } from '../js/xlsx.js';

const [team] = demoTeams();
const sides = sidesOf(team, [demoMatch()]);
const by = careers(team, sides);
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const font = (name) => { const b = readFileSync(new URL(`../fonts/${name}.ttf`, import.meta.url)); return readFont(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

test('el informe de cada persona sale sin huecos raros, en dos páginas', () => {
  for (const p of team.players) {
    const pages = playerReport(team, p.id, sides);
    assert.equal(pages.length, by.get(p.id).length ? 2 : 0, p.name);
    for (const h of pages) assert.doesNotMatch(h, /undefined|NaN|Infinity|null/, p.name);
  }
});

test('el informe del portero no nombra a los demás porteros', () => {
  const html = playerReport(team, team.players[0].id, sides).join('');
  assert.match(text(html), /portería/);
  assert.match(text(html), /resto de porteros/);
  assert.ok(!html.includes('Marcos'));
});

test('el de la plantilla lleva resumen y dos páginas por persona, y dice que es una demo', () => {
  const pages = squadReport(team, sides);
  const active = team.players.filter((p) => by.get(p.id).length).length;
  assert.equal(pages.length, 2 + 2 * active);
  assert.match(text(pages[0]), /Demo: jugadores, partidos y datos inventados/);
  assert.match(text(pages[0]), new RegExp(`1 de ${pages.length}`));
});

test('un nombre con símbolos de HTML no rompe la página', () => {
  const m = createMatch({ names: ['A', '<b>R</b>'] });
  const t = { id: 'equipo1', name: 'A & B', players: [{ id: 'pers1', name: '<i>Ana</i>', cap: 3 }] };
  m.teams[0].ref = t.id;
  m.teams[0].players[2].ref = 'pers1';
  addEvent(m, { type: 'steal', team: 0, player: m.teams[0].players[2].id });
  const html = playerReport(t, 'pers1', sidesOf(t, [m])).join('');
  assert.ok(!html.includes('<i>Ana') && !html.includes('<b>R</b>') && html.includes('&lt;i&gt;Ana'));
  assert.doesNotMatch(html, /undefined|NaN|Infinity/);
});

test('sin partidos no hay informe', () => {
  assert.deepEqual(playerReport(team, team.players[0].id, []), []);
  assert.deepEqual(squadReport(team, []), []);
  assert.equal(squadSheets(team, [])[0].rows.length, 0);
});

test('los totales del Excel cuadran con los de la app', () => {
  const [totals, keepers, teamRows, games] = squadSheets(team, sides);
  const at = totals.head.indexOf('Goles');
  assert.equal(totals.total[at], sum([...by.values()].flat()).s.goals);
  assert.equal(totals.rows.reduce((n, r) => n + r[at], 0), totals.total[at]);
  assert.equal(games.rows.reduce((n, r) => n + r[games.head.indexOf('Goles')], 0), totals.total[at]);
  assert.equal(keepers.rows.length, 2);
  assert.equal(teamRows.total[teamRows.head.indexOf('Superioridades')], 5);
  for (const s of [totals, keepers, teamRows, games]) for (const r of [...s.rows, s.total].filter(Boolean)) assert.equal(r.length, s.head.length, s.name);
});

test('el Excel es un zip bien formado', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const b = Buffer.from(await workbook(squadSheets(team, sides)).arrayBuffer());
  assert.equal(b.readUInt32LE(0), 0x04034b50);
  const end = b.length - 22;
  assert.equal(b.readUInt32LE(end), 0x06054b50);
  assert.equal(b.readUInt32LE(b.readUInt32LE(end + 16)), 0x02014b50);
});

test('las tipografías del PDF tienen las letras del español', () => {
  const files = readdirSync(new URL('../fonts/', import.meta.url)).filter((f) => f.endsWith('.ttf'));
  assert.equal(files.length, 6);
  for (const f of files) {
    const x = font(f.replace('.ttf', ''));
    for (const c of 'áéíóúüñçÁÉÍÓÚÜÑÇ¿¡ªº·…–«»%0123456789') assert.ok(x.map.get(c.codePointAt(0)), `${f} ${c}`);
    assert.equal(glyphs(x, 'Łș🐙').map(([, c]) => c).join(''), 'Ls');
  }
});

test('los trazos de los dibujos pasan a coordenadas absolutas', () => {
  assert.deepEqual(parsePath('M1 2h3v-4l1 1Z'), [['M', 1, 2], ['L', 4, 2], ['L', 4, -2], ['L', 5, -1], ['Z']]);
  assert.deepEqual(parsePath('M.5-.5L2 3'), [['M', 0.5, -0.5], ['L', 2, 3]]);
  assert.throws(() => parsePath('M0 0A1 1 0 0 0 2 2'));
});

test('el índice del PDF apunta a cada objeto', async () => {
  const f = font('barlow-500');
  const blob = await buildPdf({ pages: ['', ''], fonts: { 'Barlow-500': { font: f, used: new Map(glyphs(f, 'Año')) } }, images: [], title: 'Año' });
  const s = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  const rows = [...s.slice(s.lastIndexOf('\nxref')).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  assert.ok(rows.length > 5);
  rows.forEach((o, i) => assert.ok(s.startsWith(`${i + 1} 0 obj`, o)));
});
