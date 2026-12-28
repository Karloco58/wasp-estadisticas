// Nombres, números de gorro y quién estuvo en la portería.
import { MAX_CAPS, byTime, fmtTime, parseTime, playerOrder, reassignSharedCaps, teamName, uid } from './model.js';
import { saveMatch } from './store.js';
import { periodOptions } from './edit.js';
import { cap, playerLabel } from './parts.js';
import { esc, icon, toast } from './ui.js';

const MAX_PLAYERS = MAX_CAPS + 3; // margen para porteros que comparten número

export function rosterView(m, { render, go }) {
  for (const t of m.teams) t.keepers.sort(byTime);
  const commit = () => { saveMatch(m); render(); };
  const inUse = (team, id) => m.events.some((e) => (e.team === team ? e.player : e.rel) === id) || m.teams[team].keepers.some((k) => k.player === id);

  function team(i) {
    const t = m.teams[i];
    return `<section class="card"><h2>${cap(i, 'AB'[i])}<input data-f="team" data-team="${i}" value="${esc(t.name)}" placeholder="Equipo ${'AB'[i]}" maxlength="40" aria-label="Nombre del equipo ${'AB'[i]}" autocomplete="off"></h2>
      <h3>Porteros</h3><p class="hint">Quién estaba en la portería y desde qué minuto. De aquí salen las paradas de cada uno.</p>
      <ul class="keepers">${t.keepers.map((k, n) => `<li>
        <select data-f="kp" data-team="${i}" data-n="${n}" aria-label="Portero">${playerOrder(m, i).map((p) => `<option value="${p.id}" ${p.id === k.player ? 'selected' : ''}>${esc(playerLabel(m, i, p.id))}</option>`).join('')}</select>
        ${n === 0 ? '<span class="hint">desde el inicio</span>' : `<select data-f="kper" data-team="${i}" data-n="${n}" aria-label="Desde la parte">${periodOptions(m, k.period)}</select>
        <input data-f="kt" data-team="${i}" data-n="${n}" value="${fmtTime(k.t)}" inputmode="numeric" aria-label="Tiempo que quedaba" autocomplete="off">
        <button type="button" class="ghost sq" data-act="delk" data-team="${i}" data-n="${n}" aria-label="Quitar este cambio">${icon('trash')}</button>`}</li>`).join('')}</ul>
      <button type="button" class="ghost" data-act="addk" data-team="${i}">${icon('plus')}Añadir cambio de portero</button>
      <h3>Jugadores</h3><ul class="players">${playerOrder(m, i).map((p) => `<li>
        <input class="num" type="number" min="0" max="99" data-f="cap" data-team="${i}" data-id="${p.id}" value="${p.cap}" aria-label="Número de gorro">
        <input data-f="name" data-team="${i}" data-id="${p.id}" value="${esc(p.name)}" placeholder="Nombre" maxlength="40" aria-label="Nombre del gorro ${p.cap}" autocomplete="off">
        <button type="button" class="ghost sq" data-act="delp" data-team="${i}" data-id="${p.id}" aria-label="Quitar el gorro ${p.cap}">${icon('trash')}</button></li>`).join('')}</ul>
      <p class="hint">Si dos porteros comparten número, ponlo repetido: cada acción irá con quien estaba en la portería.</p>
      <button type="button" class="ghost" data-act="addp" data-team="${i}">${icon('plus')}Añadir jugador</button></section>`;
  }

  const html = () => `<div class="page"><header class="bar">
      <button type="button" class="ghost sq" data-act="back" aria-label="Volver">${icon('arrow-left')}</button><h1>Equipos</h1>
      <button type="button" class="primary" data-act="back">${icon('check')}Listo</button></header>
    <main class="split">${team(0)}${team(1)}</main></div>`;

  function change(el) {
    const { f, team: ti, id, n } = el.dataset;
    if (!f) return;
    const i = Number(ti);
    const t = m.teams[i];
    if (f === 'team') t.name = el.value.trim();
    const p = t.players.find((x) => x.id === id);
    if (f === 'name') p.name = el.value.trim();
    if (f === 'cap') {
      const v = Math.round(Number(el.value));
      const others = new Set(t.players.filter((x) => x.id !== id).map((x) => x.cap));
      if (el.value === '' || !(v >= 0 && v <= 99)) toast('El número va de 0 a 99.');
      else if (!others.has(v) && others.size >= MAX_CAPS) toast(`Máximo ${MAX_CAPS} gorros distintos por equipo.`);
      else p.cap = v;
      el.value = p.cap;
    }
    if (f === 'kp') t.keepers[n].player = el.value;
    if (f === 'kper') t.keepers[n].period = Number(el.value);
    if (f === 'kt') {
      const v = parseTime(el.value);
      if (v === null) toast('Escribe el tiempo así: 4:20');
      else t.keepers[n].t = v;
      el.value = fmtTime(t.keepers[n].t);
    }
    reassignSharedCaps(m, i);
    saveMatch(m);
    // Sin repintar: así no se pierde el teclado ni el toque que cierra el campo.
    if (p) {
      document.querySelectorAll(`select[data-f="kp"][data-team="${i}"] option[value="${p.id}"]`).forEach((o) => { o.textContent = playerLabel(m, i, p.id); });
    }
  }

  const acts = {
    back: () => go(m.finished ? `p/${m.id}/datos` : `p/${m.id}`),
    addp: (el) => {
      const t = m.teams[Number(el.dataset.team)];
      if (t.players.length >= MAX_PLAYERS) { toast(`Máximo ${MAX_PLAYERS} jugadores por equipo.`); return; }
      const caps = new Set(t.players.map((p) => p.cap));
      let c = 1;
      if (caps.size < MAX_CAPS) while (caps.has(c)) c++;
      t.players.push({ id: uid(), cap: c, name: '' });
      commit();
    },
    delp: (el) => {
      const i = Number(el.dataset.team);
      const t = m.teams[i];
      if (inUse(i, el.dataset.id)) { toast('No se puede quitar: tiene acciones apuntadas o está de portero.'); return; }
      const at = t.players.findIndex((p) => p.id === el.dataset.id);
      const [gone] = t.players.splice(at, 1);
      commit();
      toast(`Quitado el gorro ${gone.cap}`, { label: 'Recuperar', run: () => { t.players.push(gone); commit(); } });
    },
    addk: (el) => {
      const t = m.teams[Number(el.dataset.team)];
      const last = t.keepers.at(-1);
      const other = t.players.find((p) => p.id !== last.player) || t.players[0];
      const period = Math.min(m.periods, last.period + 1);
      t.keepers.push({ player: other.id, period, t: period > last.period ? m.periodSeconds : Math.max(0, last.t - 60) });
      reassignSharedCaps(m, Number(el.dataset.team));
      commit();
    },
    delk: (el) => {
      m.teams[Number(el.dataset.team)].keepers.splice(Number(el.dataset.n), 1);
      reassignSharedCaps(m, Number(el.dataset.team));
      commit();
    },
  };
  return { title: 'Equipos', html, change, act: (name, el) => acts[name]?.(el) };
}
