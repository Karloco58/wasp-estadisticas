// Nombres, números de gorro y quién estuvo en la portería.
import { byTime, fmtTime, onlyTeam, parseTime, playerOrder, reassignSharedCaps, setStarter, teamName, uid } from './model.js';
import { assign, norm, person, sortedPeople, teamFromSide, updateCaps } from './squad.js';
import { listMatches, listTeams, loadTeam, saveMatch, saveTeam } from './store.js';
import { pairSheet, renamePerson } from './pair.js';
import { periodOptions } from './edit.js';
import { cap, playerLabel } from './parts.js';
import { rulesOf } from './rules.js';
import { esc, icon, sheet, toast } from './ui.js';

const SPARE = 3; // margen para porteros que comparten número

export function rosterView(m, { render, go }) {
  for (const t of m.teams) t.keepers.sort(byTime);
  const commit = () => { saveMatch(m); render(); };
  const saved = (i) => loadTeam(m.teams[i].ref);
  const free = (t, squad) => sortedPeople(squad).filter((x) => !t.players.some((p) => p.ref === x.id));
  /** Guarda el partido y pasa al equipo los números de su último partido. */
  const keepCaps = (i, squad = saved(i)) => {
    saveMatch(m);
    if (squad) { updateCaps(squad, listMatches(), m); saveTeam(squad); }
  };
  const inUse = (team, id) => m.events.some((e) => (e.team === team ? e.player : e.rel) === id || (e.team === team && e.assist === id)) || m.teams[team].keepers.some((k) => k.player === id);

  function team(i) {
    const t = m.teams[i];
    const squad = saved(i);
    const nameCell = (p) => (squad && person(squad, p.ref)
      ? `<button type="button" class="who" data-act="who" data-team="${i}" data-id="${p.id}" aria-label="Cambiar a ${esc(p.name)}"><span>${esc(p.name)}</span>${icon('pencil-simple')}</button>`
      : `<input data-f="name" data-team="${i}" data-id="${p.id}" value="${esc(p.name)}" placeholder="Nombre" maxlength="40" aria-label="Nombre del gorro ${p.cap}" autocomplete="off" ${squad ? `list="people${i}"` : ''}>`);
    return `<section class="card"><h2>${cap(i, 'AB'[i])}<input data-f="team" data-team="${i}" value="${esc(t.name)}" placeholder="Equipo ${'AB'[i]}" maxlength="40" aria-label="Nombre del equipo ${'AB'[i]}" autocomplete="off"></h2>
      ${squad ? `<div class="saved">${icon('check')}<span>Guardado en <b>${esc(squad.name)}</b></span><button type="button" class="link" data-act="squad" data-team="${i}">Ver equipo</button><button type="button" class="link" data-act="pairs" data-team="${i}">Quién es quién</button></div>
        <datalist id="people${i}">${free(t, squad).map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>`
      : `<button type="button" class="primary" data-act="save" data-team="${i}">${icon('users')}Guardar equipo</button><p class="hint">Así reutilizas los nombres en otros partidos y sumas las estadísticas de cada jugador.</p>`}
      <h3>Porteros</h3><p class="hint">Quién estaba en la portería y desde qué minuto. De aquí salen las paradas de cada uno.</p>
      <ul class="keepers">${t.keepers.map((k, n) => `<li>
        <select data-f="kp" data-team="${i}" data-n="${n}" aria-label="Portero">${playerOrder(m, i).map((p) => `<option value="${p.id}" ${p.id === k.player ? 'selected' : ''}>${esc(playerLabel(m, i, p.id))}</option>`).join('')}</select>
        ${n === 0 ? '<span class="hint">desde el inicio</span>' : `<select data-f="kper" data-team="${i}" data-n="${n}" aria-label="Desde la parte">${periodOptions(m, k.period)}</select>
        <input data-f="kt" data-team="${i}" data-n="${n}" value="${fmtTime(k.t)}" inputmode="numeric" aria-label="Tiempo que quedaba" autocomplete="off">
        <button type="button" class="ghost sq" data-act="delk" data-team="${i}" data-n="${n}" aria-label="Quitar este cambio">${icon('trash')}</button>`}</li>`).join('')}</ul>
      ${rulesOf(m).twoKeepers ? `<label class="reserve">Portero suplente (sale en rojo)<select data-f="reserve" data-team="${i}"><option value="">Ninguno</option>${playerOrder(m, i).map((p) => `<option value="${p.id}" ${p.id === t.reserve ? 'selected' : ''}>${esc(playerLabel(m, i, p.id))}</option>`).join('')}</select></label>` : ''}
      <button type="button" class="ghost" data-act="addk" data-team="${i}">${icon('plus')}Añadir cambio de portero</button>
      <h3>Jugadores</h3><ul class="players">${playerOrder(m, i).map((p) => `<li>
        <input class="num" type="number" min="0" max="99" data-f="cap" data-team="${i}" data-id="${p.id}" value="${p.cap}" aria-label="Número de gorro">
        ${nameCell(p)}
        <button type="button" class="ghost sq" data-act="delp" data-team="${i}" data-id="${p.id}" aria-label="Quitar el gorro ${p.cap}">${icon('trash')}</button></li>`).join('')}</ul>
      <p class="hint">Si dos porteros comparten número, ponlo repetido: cada acción irá con quien estaba en la portería.</p>
      <button type="button" class="ghost" data-act="addp" data-team="${i}">${icon('plus')}Añadir jugador</button></section>`;
  }

  /** Rival del que no se apuntan jugadores: solo hace falta el nombre. */
  const rivalCard = (i) => `<section class="card"><h2>Rival</h2><input data-f="team" data-team="${i}" value="${esc(m.teams[i].name)}" placeholder="Nombre del rival" maxlength="40" aria-label="Nombre del rival" autocomplete="off">
      <p class="hint">Sus jugadores no hacen falta. Si vais a apuntar los dos equipos, cámbialo en los ajustes del partido.</p></section>`;
  const cards = () => { const one = onlyTeam(m); return one === null ? team(0) + team(1) : team(one) + rivalCard(1 - one); };
  const html = () => `<div class="page"><header class="bar">
      <button type="button" class="ghost sq" data-act="back" aria-label="Volver">${icon('arrow-left')}</button><h1>Equipos</h1>
      <button type="button" class="primary" data-act="back">${icon('check')}Listo</button></header>
    <main class="split">${cards()}</main></div>`;

  function change(el) {
    const { f, team: ti, id, n } = el.dataset;
    if (!f) return;
    const i = Number(ti);
    const t = m.teams[i];
    if (f === 'team') t.name = el.value.trim();
    const p = t.players.find((x) => x.id === id);
    if (f === 'name') {
      const name = el.value.trim();
      const squad = saved(i);
      if (squad && name) {
        const known = squad.players.some((x) => norm(x.name) === norm(name));
        if (!assign(squad, t, p, { name })) { toast(`${name} ya está en este partido con otro gorro.`); el.value = p.name; return; }
        saveTeam(squad);
        keepCaps(i, squad);
        if (known) toast(`${p.name}: es quien ya tenías en el equipo`);
      } else { p.name = name; p.ref = null; }
    }
    if (f === 'cap') {
      const v = Math.round(Number(el.value));
      const others = new Set(t.players.filter((x) => x.id !== id).map((x) => x.cap));
      if (el.value === '' || !(v >= 0 && v <= 99)) toast('El número va de 0 a 99.');
      else if (!others.has(v) && others.size >= rulesOf(m).maxCaps) toast(`Máximo ${rulesOf(m).maxCaps} gorros distintos por equipo.`);
      else p.cap = v;
      el.value = p.cap;
    }
    if (f === 'reserve') {
      if (el.value && el.value === t.keepers[0].player) { toast('Ese es el portero que empieza.'); el.value = t.reserve || ''; } else t.reserve = el.value || null;
    }
    if (f === 'kp') {
      if (Number(n)) t.keepers[n].player = el.value;
      else setStarter(m, i, el.value);
      const box = document.querySelector(`select[data-f="reserve"][data-team="${i}"]`);
      if (box) box.value = t.reserve || '';
    }
    if (f === 'kper') t.keepers[n].period = Number(el.value);
    if (f === 'kt') {
      const v = parseTime(el.value);
      if (v === null) toast('Escribe el tiempo así: 4:20');
      else t.keepers[n].t = v;
      el.value = fmtTime(t.keepers[n].t);
    }
    reassignSharedCaps(m, i);
    if (f === 'cap') keepCaps(i);
    else saveMatch(m);
    // Sin repintar: así no se pierde el teclado ni el toque que cierra el campo.
    if (p) {
      document.querySelectorAll(`select:is([data-f="kp"], [data-f="reserve"])[data-team="${i}"] option[value="${p.id}"]`).forEach((o) => { o.textContent = playerLabel(m, i, p.id); });
    }
  }

  /** Cambiar a una persona del equipo: errata en el nombre o es otra. */
  function who(i, id) {
    const t = m.teams[i];
    const p = t.players.find((x) => x.id === id);
    const squad = saved(i);
    const s = sheet({
      title: `Gorro ${p.cap}: ${p.name}`,
      render: () => `<div class="form"><label>Corregir nombre<input name="fix" value="${esc(p.name)}" maxlength="40" autocomplete="off"></label>
          <button type="button" class="ghost" data-act="fix">${icon('pencil-simple')}Corregir nombre</button><p class="hint">Es la misma persona. Se corrige en todos sus partidos.</p></div>
        <h3>Es otro jugador</h3><p class="hint">Este gorro lo llevó otra persona en este partido.</p><div class="form">
          ${free(t, squad).length ? `<label>Del equipo<select name="other"><option value="">Elige…</option>${free(t, squad).map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}
          <label>O un nombre nuevo<input name="fresh" maxlength="40" autocomplete="off"></label>
          <button type="button" class="ghost" data-act="other">${icon('swap')}Es otro jugador</button></div>`,
      act: (name) => {
        const val = (n) => s.el.querySelector(`[name=${n}]`)?.value.trim() || '';
        if (name === 'fix') {
          if (!val('fix')) { toast('Escribe un nombre.'); return; }
          renamePerson(squad, p.ref, val('fix'), m);
        } else {
          const fresh = val('fresh');
          if (!fresh && !val('other')) { toast('Elige a alguien o escribe un nombre.'); return; }
          if (!assign(squad, t, p, fresh ? { name: fresh } : { id: val('other') })) { toast(`${fresh} ya está en este partido con otro gorro.`); return; }
          saveTeam(squad);
          keepCaps(i, squad);
        }
        s.close();
        commit();
      },
    });
  }

  function save(i) {
    const t = m.teams[i];
    if (!t.name) { toast('Ponle nombre al equipo para guardarlo.'); return; }
    const same = listTeams().find((x) => norm(x.name) === norm(t.name));
    if (same) { pairSheet(same, m, i, commit); return; }
    if (!t.players.some((p) => p.name)) { toast('Pon al menos el nombre de un jugador.'); return; }
    const squad = teamFromSide(t);
    if (!saveTeam(squad)) return;
    commit();
    toast(`${squad.name} guardado`, { label: 'Ver equipo', run: () => go(`e/${squad.id}`) });
  }

  const acts = {
    who: (el) => who(Number(el.dataset.team), el.dataset.id),
    save: (el) => save(Number(el.dataset.team)),
    squad: (el) => go(`e/${m.teams[Number(el.dataset.team)].ref}`),
    pairs: (el) => { const i = Number(el.dataset.team); pairSheet(saved(i), m, i, commit); },
    back: () => go(m.finished ? `p/${m.id}/datos` : `p/${m.id}`),
    addp: (el) => {
      const t = m.teams[Number(el.dataset.team)];
      // En federado no hay margen: el tope son 14 jugadores.
      const { maxCaps, twoKeepers } = rulesOf(m);
      const max = twoKeepers ? maxCaps : maxCaps + SPARE;
      if (t.players.length >= max) { toast(`Máximo ${max} jugadores por equipo.`); return; }
      const caps = new Set(t.players.map((p) => p.cap));
      let c = 1;
      if (caps.size < maxCaps) while (caps.has(c)) c++;
      t.players.push({ id: uid(), cap: c, name: '', ref: null });
      commit();
    },
    delp: (el) => {
      const i = Number(el.dataset.team);
      const t = m.teams[i];
      if (inUse(i, el.dataset.id)) { toast('No se puede quitar: tiene acciones apuntadas o está de portero.'); return; }
      const at = t.players.findIndex((p) => p.id === el.dataset.id);
      const [gone] = t.players.splice(at, 1);
      const wasReserve = t.reserve === gone.id;
      if (wasReserve) t.reserve = null;
      commit();
      toast(`Quitado el gorro ${gone.cap}`, { label: 'Recuperar', run: () => { t.players.push(gone); if (wasReserve) t.reserve = gone.id; commit(); } });
    },
    addk: (el) => {
      const t = m.teams[Number(el.dataset.team)];
      const last = t.keepers.at(-1);
      const other = t.players.find((p) => p.id === t.reserve && p.id !== last.player) || t.players.find((p) => p.id !== last.player) || t.players[0];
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
