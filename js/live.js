// Pantalla de toma de datos: gorro → acción → (si quieres) sitio y quién la provoca.
import {
  ACTIONS, MAIN_ACTIONS, MORE_ACTIONS, addEvent, capList, capStatus, changeKeeper, findPlayer, fmtTime, goToPeriod,
  keeperAt, remaining, score, sortedEvents, startClock, stopClock, teamName,
} from './model.js';
import { saveMatch } from './store.js';
import { cap, eventRow, playerLabel } from './parts.js';
import { pool, posFromEvent } from './pool.js';
import { editClock, editEvent, editSettings } from './edit.js';
import { esc, icon, sheet, toast } from './ui.js';

export function liveView(m, { render, go }) {
  let sel = null; // { team, player, period, t }: gorro tocado y el momento en que se tocó
  let pending = null; // { ev, pos, who }: acción ya guardada a la que le faltan detalles
  let more = false;
  let timer;
  let wake = null;

  const commit = () => { saveMatch(m); render(); };
  const reset = () => { sel = null; pending = null; more = false; };
  const tracked = (team) => m.only === null || m.only === team;

  /* ----- Dibujo ----- */

  function capsPanel(team) {
    // `who` = equipo cuyo gorro completa la acción pendiente.
    const asking = pending?.who === team;
    const isSel = (id) => sel && sel.team === team && sel.player === id;
    const keeper = keeperAt(m, team, m.period, remaining(m));
    const button = (id, number, name = '') => {
      const st = id ? capStatus(m, team, id) : { fouls: 0, out: false };
      const gk = id !== null && id === keeper;
      const label = `${teamName(m, team)}, ${id ? `gorro ${number}` : 'sin número'}${name ? `, ${name}` : ''}${gk ? ', portero' : ''}${st.fouls ? `, ${st.fouls} faltas personales` : ''}${st.out ? ', fuera del partido' : ''}`;
      return `<button type="button" class="capb ${isSel(id) ? 'sel' : ''} ${st.out ? 'gone' : ''}" data-act="cap" data-team="${team}" data-id="${id || ''}" aria-label="${esc(label)}" aria-pressed="${Boolean(isSel(id))}">
        ${cap(team, number, gk)}<span class="dots">${'<i></i>'.repeat(Math.min(3, st.fouls))}</span>${name ? `<span class="nm">${esc(name)}</span>` : ''}</button>`;
    };
    const grid = tracked(team)
      ? capList(m, team).map((p) => button(p.id, p.cap, p.name)).join('') + button(null, '?')
      : button(null, '?', 'Rival');
    return `<section class="caps t${team} ${tracked(team) ? '' : 'slim'} ${asking ? 'asking' : ''}">
      <h2><span>${esc(teamName(m, team))}</span>${tracked(team) ? `<button type="button" class="sq ${m.only === team ? 'on' : 'ghost'}" data-act="pin" data-team="${team}" aria-pressed="${m.only === team}" aria-label="Tomar datos solo de ${esc(teamName(m, team))}">${icon('push-pin')}</button>` : ''}</h2>
      <div class="grid">${grid}</div></section>`;
  }

  function actionButton(type, extra = '') {
    const a = ACTIONS[type];
    return `<button type="button" class="act ${a.tone} ${extra}" data-act="action" data-type="${type}" aria-label="${esc(a.label)}">${icon(a.icon)}<span>${esc(a.short || a.label)}</span></button>`;
  }

  function centre() {
    if (pending) {
      const { ev, pos, who } = pending;
      const a = ACTIONS[ev.type];
      const ask = [];
      if (pos) ask.push('el sitio');
      if (who !== null) ask.push(a.shot ? 'el gorro de quien tira' : 'el gorro de quien la provoca');
      const text = ask.join(' y ');
      const whoCap = ev.player || !a.shot ? `${playerLabel(m, ev.team, ev.player)}` : teamName(m, ev.team);
      return `<section class="centre pend"><div class="msg"><p><b>${esc(a.short || a.label)}</b> ${esc(whoCap)}<br><span>Apuntado. Toca ${text}.</span></p>
        <button type="button" class="primary" data-act="done">${pos || who !== null ? 'Saltar' : 'Listo'}</button></div>
        ${pos ? pool({ names: [teamName(m, 0), teamName(m, 1)], swapped: m.swapped, act: 'pos' })
          : `<div class="arrow ${who === 0 ? 'left' : 'right'}">${icon('arrow-left')}</div>`}</section>`;
    }
    if (sel) {
      const isKeeper = sel.player && keeperAt(m, sel.team, m.period, remaining(m)) === sel.player;
      const list = more ? MORE_ACTIONS : MAIN_ACTIONS;
      return `<section class="centre"><div class="msg"><p><b>${esc(teamName(m, sel.team))}</b> ${esc(playerLabel(m, sel.team, sel.player))} <span>${sel.period}ª ${fmtTime(sel.t)}</span></p>
        <button type="button" class="ghost sq" data-act="cancel" aria-label="Quitar selección">${icon('x')}</button></div>
        <div class="acts">${isKeeper && !more ? `<button type="button" class="act shot wide" data-act="keepersave">${icon('hand-palm')}<span>Parada</span></button>` : ''}
        ${list.map((t) => actionButton(t)).join('')}
        ${more && sel.player && !isKeeper ? `<button type="button" class="act play" data-act="keeper">${icon('shield-check')}<span>Es el portero</span></button>` : ''}
        <button type="button" class="act more" data-act="more">${icon(more ? 'arrow-left' : 'dots-three')}<span>${more ? 'Volver' : 'Más'}</span></button></div></section>`;
    }
    const list = sortedEvents(m).reverse();
    return `<section class="centre"><div class="msg"><p><b>Toca un gorro</b> <span>y después la acción</span></p></div>
      ${list.length ? `<ol class="log" data-scroll="log">${list.map((ev) => eventRow(m, ev)).join('')}</ol>`
        : `<div class="empty"><img src="img/avispa.png" alt="" width="120"><p>Aquí irán saliendo las acciones. Toca cualquiera para corregirla.</p></div>`}</section>`;
  }

  const clockButton = () => {
    if (remaining(m) <= 0) {
      return m.period < m.periods
        ? `<button type="button" class="yellow" data-act="next">${m.period + 1}ª parte${icon('caret-right')}</button>`
        : `<button type="button" class="yellow" data-act="finish">${icon('flag-checkered')}Final</button>`;
    }
    return `<button type="button" class="play ${m.clock.running ? 'run' : ''}" data-act="toggle" aria-label="${m.clock.running ? 'Parar el reloj' : 'Arrancar el reloj'}">${icon(m.clock.running ? 'pause' : 'play')}</button>`;
  };

  function html() {
    const [a, b] = score(m);
    return `<div class="live ${m.only === null ? '' : `only${m.only}`}">
      <header class="bar">
        <button type="button" class="ghost sq" data-act="home" aria-label="Volver a los partidos">${icon('arrow-left')}</button>
        <div class="score" aria-label="Marcador"><span class="tn">${esc(teamName(m, 0))}</span><b>${a}<i>-</i>${b}</b><span class="tn">${esc(teamName(m, 1))}</span></div>
        <div class="clock"><button type="button" class="time" data-act="clock" aria-label="Editar el reloj"><small>${m.period}ª</small><span id="time">${fmtTime(remaining(m))}</span></button>${clockButton()}</div>
        <div class="tools">
          <button type="button" class="ghost sq" data-act="undo" ${m.events.length ? '' : 'disabled'} aria-label="Deshacer la última acción">${icon('arrow-counter-clockwise')}</button>
          <button type="button" class="sq ${m.field ? 'on' : 'ghost'}" data-act="field" aria-pressed="${m.field}" aria-label="Marcar el sitio en el campo">${icon('map-pin')}</button>
          <button type="button" class="ghost sq" data-act="menu" aria-label="Más opciones">${icon('dots-three')}</button></div>
      </header>${capsPanel(0)}${centre()}${capsPanel(1)}</div>`;
  }

  /* ----- Toques ----- */

  function record(type, team, player, moment) {
    const a = ACTIONS[type];
    const before = player && a.personal ? capStatus(m, team, player).fouls : 0;
    const ev = addEvent(m, { type, team, player, ...moment });
    const saveByKeeper = a.shot && !player && moment.byKeeper;
    delete ev.byKeeper;
    let who = null;
    if (a.rel && tracked(1 - team)) who = 1 - team;
    if (saveByKeeper && tracked(team)) who = team;
    reset();
    const pos = Boolean(m.field && a.pos);
    if (pos || who !== null) pending = { ev, pos, who };
    navigator.vibrate?.(15);
    commit();
    if (before === 2) toast(`${teamName(m, team)}, ${playerLabel(m, team, player)}: tercera falta personal`);
  }
  function closeIfComplete() {
    if (pending && !pending.pos && pending.who === null) pending = null;
    commit();
  }

  const menu = () => {
    const s = sheet({
      title: `${teamName(m, 0)} - ${teamName(m, 1)}`,
      render: () => `<div class="menu">
        <button type="button" data-act="stats">${icon('chart-bar')}Ver estadísticas</button>
        <button type="button" data-act="players">${icon('users')}Nombres, gorros y porteros</button>
        <button type="button" data-act="swap">${icon('arrows-left-right')}Cambiar de lado en el campo</button>
        <button type="button" data-act="settings">${icon('gear-six')}Ajustes del partido</button>
        ${m.finished ? '' : `<button type="button" data-act="finish">${icon('flag-checkered')}Terminar el partido</button>`}</div>`,
      act: (name) => {
        s.close();
        if (name === 'stats') go(`p/${m.id}/datos`);
        if (name === 'players') go(`p/${m.id}/equipos`);
        if (name === 'swap') { m.swapped = !m.swapped; commit(); toast(`${teamName(m, m.swapped ? 1 : 0)} defiende ahora la portería de la izquierda`); }
        if (name === 'settings') editSettings(m, () => { reset(); commit(); });
        if (name === 'finish') acts.finish();
      },
    });
  };

  const acts = {
    home: () => go(''),
    menu,
    clock: () => editClock(m, commit),
    toggle: () => { (m.clock.running ? stopClock : startClock)(m); commit(); },
    next: () => {
      const was = m.swapped;
      goToPeriod(m, m.period + 1);
      commit();
      if (was !== m.swapped) toast('Cambio de campo: el dibujo se ha girado', { label: 'No girar', run: () => { m.swapped = was; commit(); } });
    },
    finish: () => { stopClock(m); m.finished = true; saveMatch(m); go(`p/${m.id}/datos`); },
    field: () => { m.field = !m.field; if (pending && !m.field) { pending.pos = false; closeIfComplete(); } else commit(); toast(m.field ? 'Marcar el sitio: activado' : 'Marcar el sitio: desactivado'); },
    pin: (el) => {
      const team = Number(el.dataset.team);
      m.only = m.only === team ? null : team;
      reset();
      commit();
      toast(m.only === null ? 'Tomando datos de los dos equipos' : `Solo ${teamName(m, team)}. Del rival puedes apuntar sin número`);
    },
    cap: (el) => {
      const team = Number(el.dataset.team);
      const player = el.dataset.id || null;
      if (pending?.who === team) {
        if (ACTIONS[pending.ev.type].shot) pending.ev.player = player;
        else pending.ev.rel = player;
        pending.who = null;
        closeIfComplete();
        return;
      }
      pending = null;
      more = false;
      sel = sel && sel.team === team && sel.player === player ? null : { team, player, period: m.period, t: Math.ceil(remaining(m)) };
      render();
    },
    cancel: () => { reset(); render(); },
    more: () => { more = !more; render(); },
    action: (el) => record(el.dataset.type, sel.team, sel.player, { period: sel.period, t: sel.t }),
    // «Parada» desde el portero: es un tiro del rival y falta saber quién lo hizo.
    keepersave: () => record('save', 1 - sel.team, null, { period: sel.period, t: sel.t, byKeeper: true }),
    keeper: () => {
      const { team, player, period, t } = sel;
      changeKeeper(m, team, player, period, t);
      reset();
      commit();
      toast(`${teamName(m, team)}: portero, ${playerLabel(m, team, player)}`);
    },
    pos: (el, e) => { pending.ev.pos = posFromEvent(el, e, m.swapped); pending.pos = false; closeIfComplete(); },
    done: () => { pending = null; render(); },
    undo: () => {
      const last = m.events.reduce((x, y) => (y.at >= x.at ? y : x));
      m.events = m.events.filter((x) => x !== last);
      reset();
      commit();
      toast(`Deshecho: ${ACTIONS[last.type].short || ACTIONS[last.type].label}`, { label: 'Recuperar', run: () => { m.events.push(last); commit(); } });
    },
    edit: (el) => { const ev = m.events.find((x) => x.id === el.dataset.id); if (ev) editEvent(m, ev, commit); },
  };

  /* ----- Reloj en marcha y pantalla encendida ----- */

  const tick = () => {
    if (!m.clock.running) return;
    const left = remaining(m);
    const el = document.getElementById('time');
    if (el) el.textContent = fmtTime(left);
    if (left <= 0) {
      stopClock(m);
      navigator.vibrate?.([200, 100, 200]);
      commit();
      toast(`Fin de la ${m.period}ª parte`);
    }
  };
  const keepAwake = async () => {
    if (document.visibilityState !== 'visible' || !navigator.wakeLock) return;
    try { wake = await navigator.wakeLock.request('screen'); } catch { /* sin permiso o batería baja: se sigue igual */ }
  };

  return {
    title: 'Tomar datos',
    html,
    act: (name, el, e) => acts[name]?.(el, e),
    mount: () => { timer = setInterval(tick, 200); keepAwake(); document.addEventListener('visibilitychange', keepAwake); },
    unmount: () => { clearInterval(timer); document.removeEventListener('visibilitychange', keepAwake); wake?.release(); },
  };
}
