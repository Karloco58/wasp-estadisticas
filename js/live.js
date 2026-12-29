// Pantalla de toma de datos: gorro → acción → (si quieres) sitio y quién la provoca.
import { stayAwake } from './awake.js';
import {
  ACTIONS, BUTTONS, MORE_ACTIONS, addEvent, capList, capStatus, changeKeeper, clockOn, findPlayer, fmtTime, goToPeriod, isPlayGoal,
  keeperAt, onlyTeam, remaining, score, settleClock, sortedEvents, startClock, stopClock, teamName, waitLeft,
} from './model.js';
import { loadWaits, saveMatch } from './store.js';
import { cap, eventRow, playerLabel } from './parts.js';
import { openPower, powerGoals, powerLeft } from './power.js';
import { goalView, pool, posFromEvent, spotFromEvent } from './pool.js';
import { editClock, editEvent, editSettings } from './edit.js';
import { clockAfter, keeperIds, rulesOf } from './rules.js';
import { esc, icon, sheet, toast } from './ui.js';

export function liveView(m, { render, go }) {
  let sel = null; // { team, player, ...moment() }: gorro tocado y el momento en que se tocó
  // Acción ya guardada a la que le faltan detalles: { ev, steps, who, field, title, name }.
  // `steps` = lo que queda por marcar en el dibujo, en orden: 'pos' (campo) y 'spot' (portería).
  // `who` = equipo cuyo gorro falta y `field` = dónde se guarda ('player', 'rel' o 'assist').
  // `pass` = se puede apuntar quién da el pase.
  let pending = null;
  let step = null; // 'shot', 'pen' o 'more': segunda pantalla de acciones
  let halted = false; // el reloj se ha quedado parado y espera a que lo arranquen
  let autoAt = 0; // cuándo ha arrancado solo por última vez
  let pause = null; // moment(): se está eligiendo qué equipo pide tiempo muerto
  let power = null; // superioridad que se está jugando: { ev, up }
  let timer;
  let wake = null;

  const commit = () => { saveMatch(m); render(); };
  const reset = () => { sel = null; pending = null; step = null; pause = null; };
  const tracked = (team) => m.only === null || m.only === team;

  /* ----- Dibujo ----- */

  function capsPanel(team) {
    // `who` = equipo cuyo gorro completa la acción pendiente.
    const asking = pending?.who === team;
    const isSel = (id) => sel && sel.team === team && sel.player === id;
    const keeper = keeperAt(m, team, m.period, remaining(m));
    const keepers = keeperIds(m, team, m.period, remaining(m));
    const button = (id, number, name = '') => {
      const st = id ? capStatus(m, team, id) : { fouls: 0, out: false };
      const gk = id !== null && keepers.has(id);
      const inGoal = gk && keepers.size > 1 && id === keeper;
      const label = `${teamName(m, team)}, ${id ? `gorro ${number}` : 'sin número'}${name ? `, ${name}` : ''}${gk ? `, portero${keepers.size > 1 ? (inGoal ? ', en la portería' : ', suplente') : ''}` : ''}${st.fouls ? `, ${st.fouls} faltas personales` : ''}${st.out ? ', fuera del partido' : ''}`;
      return `<button type="button" class="capb ${isSel(id) ? 'sel' : ''} ${st.out ? 'gone' : ''} ${inGoal ? 'in-goal' : ''}" data-act="cap" data-team="${team}" data-id="${id || ''}" aria-label="${esc(label)}" aria-pressed="${Boolean(isSel(id))}">
        ${cap(team, number, gk)}<span class="dots">${'<i></i>'.repeat(Math.min(3, st.fouls))}</span>${name ? `<span class="nm">${esc(name)}</span>` : ''}</button>`;
    };
    const grid = tracked(team)
      ? capList(m, team).map((p) => button(p.id, p.cap, p.name)).join('') + button(null, '?')
      : button(null, '?', 'Rival');
    return `<section class="caps t${team} ${tracked(team) ? '' : 'slim'} ${asking ? 'asking' : ''}">
      <h2><span>${esc(teamName(m, team))}</span></h2>
      <div class="grid ${sel?.team === team ? 'has-sel' : ''}">${grid}</div></section>`;
  }

  const actionButton = (b) => `<button type="button" class="act ${b.tone || ''} ${b.wide ? 'wide' : ''} ${b.main ? 'main' : ''}" ${b.step ? `data-act="step" data-step="${b.step}"` : `data-act="action" data-type="${b.type}" data-mirror="${b.mirror ? 1 : ''}"`} aria-label="${esc(b.full || b.label)}">${icon(b.icon)}<span>${esc(b.label)}</span></button>`;

  /** Qué gorro falta por tocar, dicho con palabras. */
  function askWho({ ev, field }) {
    if (field === 'rel') return ACTIONS[ev.type].rel === 'block' ? 'el gorro de quien lo bloquea' : 'el gorro de quien la provoca';
    if (ACTIONS[ev.type].shot) return 'el gorro de quien tira';
    if (ev.type === 'counter') return 'el gorro de quien hace la contrafalta';
    return ev.type === 'excl' ? 'el gorro del expulsado' : 'el gorro de quien hace el penalti';
  }

  /** Lo que se puede añadir a un gol sin frenar: si no se toca, no pasa nada. */
  function extras() {
    const { ev, pass, field, who } = pending;
    if (!isPlayGoal(ev.type)) return '';
    const asking = who !== null && field === 'assist';
    const chip = (act, on, name, text) => `<button type="button" class="${on ? 'on' : 'ghost'}" data-act="${act}" aria-pressed="${on}">${icon(name)}<span>${text}</span></button>`;
    return `<div class="extras">${chip('fast', Boolean(ev.fast), 'lightning', 'Contraataque')}${pass ? chip('assist', asking || Boolean(ev.assist), 'handshake', ev.assist ? `Pase: ${esc(playerLabel(m, ev.team, ev.assist))}` : 'Asistencia') : ''}</div>`;
  }

  function centre() {
    if (pending) {
      const { steps, who, title, name } = pending;
      const draw = steps[0];
      const ask = [];
      if (draw === 'pos') ask.push('el sitio');
      if (draw === 'spot') ask.push('dónde va el tiro');
      if (who !== null) ask.push(askWho(pending));
      const text = who !== null && pending.field === 'assist' ? 'a quien da el pase' : ask.join(' y ');
      return `<section class="centre pend ${extras() ? 'more' : ''} ${draw || who !== null ? '' : 'bare'}"><div class="msg"><p><b>${esc(title)}</b> ${esc(name)}<br><span>Apuntado.${text ? ` Toca ${text}.` : ''}</span></p>
        <button type="button" class="primary" data-act="skip">${text ? 'Saltar' : 'Listo'}</button></div>${extras()}
        ${draw === 'spot' ? goalView({ act: 'spot' }) : draw ? pool({ names: [teamName(m, 0), teamName(m, 1)], swapped: m.swapped, act: 'pos' })
          : who === null ? '' : `<div class="arrow ${who === 0 ? 'left' : 'right'}">${icon('arrow-left')}</div>`}</section>`;
    }
    if (sel) {
      const isKeeper = sel.player && keeperAt(m, sel.team, m.period, remaining(m)) === sel.player;
      const buttons = (list) => list.map(actionButton).join('');
      const titles = { shot: 'Tiro', pen: 'Tira penalti', more: 'Más acciones' };
      let body;
      if (step === 'more') {
        body = `<div class="acts">${buttons(MORE_ACTIONS.map((type) => ({ type, label: ACTIONS[type].short || ACTIONS[type].label, full: ACTIONS[type].label, icon: ACTIONS[type].icon, tone: ACTIONS[type].tone })))}
          ${sel.player && !isKeeper ? `<button type="button" class="act play" data-act="keeper">${icon('shield-check')}<span>Es el portero</span></button>` : ''}</div>`;
      } else if (step) {
        body = `<div class="acts attack result">${buttons(BUTTONS[step])}</div>`;
      } else if (!tracked(sel.team)) {
        body = `<div class="groups"><div class="group attack"><h3>Tiro</h3><div class="acts">${buttons(BUTTONS.rivalShot)}</div></div>
          <div class="group defence"><h3>Penalti</h3><div class="acts">${buttons(BUTTONS.rivalPen)}</div></div></div>`;
      } else {
        body = `<div class="groups ${isKeeper ? 'gk-acts' : ''}"><div class="group attack"><h3>Ataque</h3><div class="acts">${buttons(BUTTONS.attack)}</div></div>
          <div class="group defence"><h3>Defensa</h3><div class="acts">${isKeeper ? buttons(BUTTONS.keeper) : ''}${buttons(BUTTONS.defence)}</div></div></div>`;
      }
      return `<section class="centre"><div class="msg"><p><b>${step ? titles[step] : esc(teamName(m, sel.team))}</b> ${tracked(sel.team) ? esc(playerLabel(m, sel.team, sel.player)) : 'Rival'} <span>${sel.period}ª ${fmtTime(sel.t)}</span></p>
        <div class="tools">${!step && sel.player && !isKeeper && keeperIds(m, sel.team, m.period, remaining(m)).has(sel.player) ? `<button type="button" class="primary" data-act="keeper" aria-label="Entra de portero">${icon('shield-check')}Entra</button>` : ''}${step ? `<button type="button" class="ghost" data-act="step" data-step="">${icon('arrow-left')}Volver</button>` : '<button type="button" class="ghost" data-act="step" data-step="more">Más</button>'}
        <button type="button" class="ghost sq" data-act="cancel" aria-label="Quitar selección">${icon('x')}</button></div></div>${body}</section>`;
    }
    if (pause) {
      return `<section class="centre"><div class="msg"><p><b>Tiempo muerto</b> <span>${pause.period}ª ${fmtTime(pause.t)}. ¿Quién lo pide?</span></p>
        <button type="button" class="ghost sq" data-act="cancel" aria-label="Cancelar">${icon('x')}</button></div>
        <div class="acts pause">${[0, 1].map((i) => `<button type="button" class="act" data-act="timeout" data-team="${i}">${cap(i, '')}<span>${esc(teamName(m, i))}</span></button>`).join('')}</div></section>`;
    }
    const list = sortedEvents(m).reverse();
    const power = powerGoals(m, onlyTeam(m));
    return `<section class="centre"><div class="msg"><p><b>Toca un gorro</b> <span>y la acción</span></p>
      <button type="button" class="ghost" data-act="pause">${icon('clock')}T. muerto</button></div>
      ${list.length ? `<ol class="log" data-scroll="log">${list.map((ev) => eventRow(m, ev, power.get(ev))).join('')}</ol>`
        : `<div class="empty"><img src="img/avispa.png" alt="" width="120"><p>Aquí irán saliendo las acciones. Toca cualquiera para corregirla.</p></div>`}</section>`;
  }

  const canShootout = () => { const [a, b] = score(m); return rulesOf(m).shootout && a === b; };
  /** El momento de un toque. La jugada se paró entonces, no al acabar de apuntarla. */
  const moment = () => ({ period: m.period, left: remaining(m), t: Math.ceil(remaining(m)), at: Date.now(), auto: waitLeft(m) ? m.clock.auto : 0 });
  const autoStop = (type, from) => { halted = clockAfter(m, type, from, loadWaits()) || (halted && !clockOn(m)); };
  /** Si se ha cumplido la espera, el reloj ya corre. */
  const settle = () => { const started = settleClock(m); if (started) autoAt = Date.now(); return started; };
  const waitText = () => `${Math.ceil(waitLeft(m))} s`;

  const clockButton = () => {
    if (remaining(m) <= 0) {
      return m.period < m.periods
        ? `<button type="button" class="yellow" data-act="next">${m.period + 1}ª parte${icon('caret-right')}</button>`
        : canShootout() ? `<button type="button" class="yellow" data-act="shootout">Penaltis${icon('caret-right')}</button>`
          : `<button type="button" class="yellow" data-act="finish">${icon('flag-checkered')}Final</button>`;
    }
    if (waitLeft(m)) {
      return `<button type="button" class="hold" data-act="hold" aria-label="Dejar el reloj parado">${icon('pause')}</button>
        <button type="button" class="play wait" data-act="toggle" aria-label="El reloj arranca solo enseguida. Arrancar ya"><small>Arranca en</small><span>${icon('play')}<b id="wait">${waitText()}</b></span></button>`;
    }
    return `<button type="button" class="play ${m.clock.running ? 'run' : halted ? 'halted' : ''}" data-act="toggle" aria-label="${m.clock.running ? 'Parar el reloj' : 'Arrancar el reloj'}">${icon(m.clock.running ? 'pause' : 'play')}</button>`;
  };

  /** Cuenta atrás de la superioridad. Sale del mismo cálculo que decide si un gol cuenta. */
  function powerBox() {
    power = rulesOf(m).powerClock ? openPower(m, m.only) : null;
    if (!power) return '';
    return `<span class="up-left" id="power" role="img" aria-label="Superioridad de ${esc(teamName(m, power.up))}, segundos que quedan">${m.only === null ? `<small>${esc(teamName(m, power.up))}</small>` : ''}<b>${powerLeft(m, power.ev)}</b></span>`;
  }

  const core = () => `<button type="button" class="time" data-act="clock" aria-label="Editar el reloj"><small>${m.period}ª</small><span id="time">${fmtTime(remaining(m))}</span></button>${powerBox()}${clockButton()}
          <div class="parts" aria-label="${m.period}ª parte de ${m.periods}">${Array.from({ length: m.periods }, (_, i) => `<i ${i + 1 === m.period ? 'id="part"' : ''} style="--f:${i + 1 < m.period ? 1 : i + 1 > m.period ? 0 : 1 - remaining(m) / m.periodSeconds}"></i>`).join('')}</div>`;

  function html() {
    settle();
    const [a, b] = score(m);
    return `<div class="live ${m.only === null ? '' : `only${m.only}`} ${[0, 1].every((i) => !tracked(i) || capList(m, i).length <= 13) ? 'few' : ''}">
      <header class="hud">
        <button type="button" class="ghost sq" data-act="home" aria-label="Volver a los partidos">${icon('arrow-left')}</button>
        <div class="side a"><span class="tn">${esc(teamName(m, 0))}</span><b>${a}</b></div>
        <div class="core">${core()}</div>
        <div class="side b"><b>${b}</b><span class="tn">${esc(teamName(m, 1))}</span></div>
        <div class="tools">
          <button type="button" class="ghost sq" data-act="undo" ${m.events.length ? '' : 'disabled'} aria-label="Deshacer la última acción">${icon('arrow-counter-clockwise')}</button>
          <button type="button" class="sq ${m.field ? 'on' : 'ghost'}" data-act="field" aria-pressed="${m.field}" aria-label="Marcar el sitio en el campo">${icon('map-pin')}</button>
          <button type="button" class="ghost sq" data-act="menu" aria-label="Más opciones">${icon('dots-three')}</button></div>
      </header>${capsPanel(0)}${centre()}${capsPanel(1)}</div>`;
  }

  /* ----- Toques ----- */

  function record(type, mirror, title) {
    const { team, player, period, t } = sel;
    const a = ACTIONS[type];
    autoStop(type, sel);
    const ev = mirror
      ? addEvent(m, { type, team: 1 - team, player: null, rel: a.rel ? player : null, period, t })
      : addEvent(m, { type, team, player, period, t });
    const field = mirror ? 'player' : 'rel';
    const who = (mirror || a.rel) && tracked(1 - team) ? 1 - team : null;
    const name = playerLabel(m, team, player);
    reset();
    const steps = [];
    if (m.field && a.pos) steps.push('pos');
    if (m.goal && a.spot) steps.push('spot');
    if (steps.length || who !== null || isPlayGoal(type)) pending = { ev, steps, who, field, title, name, pass: !mirror && tracked(team) };
    navigator.vibrate?.(15);
    commit();
    warnThirdFoul(ev);
  }
  function warnThirdFoul(ev) {
    if (ev.player && ACTIONS[ev.type].personal && capStatus(m, ev.team, ev.player).fouls === 3) {
      toast(`${teamName(m, ev.team)}, ${playerLabel(m, ev.team, ev.player)}: tercera falta personal`);
    }
  }
  function closeIfComplete() {
    if (pending && !pending.steps.length && pending.who === null) pending = null;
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
        ${rulesOf(m).shootout || m.shootout.length ? `<button type="button" data-act="shootout">${icon('crosshair-simple')}Tanda de penaltis</button>` : ''}
        ${m.finished ? `<button type="button" data-act="reopen">${icon('play')}Volver a ponerlo en juego</button>` : `<button type="button" data-act="finish">${icon('flag-checkered')}Terminar el partido</button>`}</div>`,
      act: (name) => {
        s.close();
        if (name === 'stats') go(`p/${m.id}/datos`);
        if (name === 'players') go(`p/${m.id}/equipos`);
        if (name === 'swap') { m.swapped = !m.swapped; commit(); toast(`${teamName(m, m.swapped ? 1 : 0)} defiende ahora la portería de la izquierda`); }
        if (name === 'settings') editSettings(m, () => { reset(); commit(); });
        if (name === 'finish') acts.finish();
        if (name === 'shootout') acts.shootout();
        if (name === 'reopen') { m.finished = false; commit(); toast('El partido vuelve a estar en juego'); }
      },
    });
  };

  const acts = {
    home: () => go(''),
    menu,
    // Al cambiar el reloj, el momento del gorro ya tocado deja de valer.
    clock: () => { sel = null; step = null; pause = null; editClock(m, () => { if (clockOn(m)) halted = false; commit(); }); },
    toggle: () => {
      settle();
      // Quien iba a darle a arrancar justo cuando ha arrancado solo no quiere pararlo.
      if (m.clock.running && Date.now() - autoAt < 700) { render(); return; }
      halted = false;
      for (const from of [sel, pause]) if (from) from.auto = 0;
      (m.clock.running ? stopClock : startClock)(m);
      commit();
    },
    hold: () => { stopClock(m); halted = true; commit(); },
    next: () => {
      const was = m.swapped;
      goToPeriod(m, m.period + 1);
      commit();
      if (was !== m.swapped) toast('Cambio de campo: el dibujo se ha girado', { label: 'No girar', run: () => { m.swapped = was; commit(); } });
    },
    shootout: () => { stopClock(m); saveMatch(m); go(`p/${m.id}/penaltis`); },
    finish: () => { stopClock(m); m.finished = true; saveMatch(m); go(`p/${m.id}/datos`); },
    field: () => { m.field = !m.field; if (pending && !m.field) { pending.steps = pending.steps.filter((x) => x !== 'pos'); closeIfComplete(); } else commit(); toast(m.field ? 'Marcar el sitio: activado' : 'Marcar el sitio: desactivado'); },
    cap: (el) => {
      const team = Number(el.dataset.team);
      const player = el.dataset.id || null;
      if (pending?.who === team) {
        const { ev, field } = pending;
        if (field === 'assist' && player === ev.player && player) { toast('Ese es quien marca. Toca a quien da el pase.'); return; }
        ev[field] = player;
        pending.who = null;
        closeIfComplete();
        if (field === 'player') warnThirdFoul(ev);
        return;
      }
      pending = null;
      step = null;
      pause = null;
      sel = sel && sel.team === team && sel.player === player ? null : { team, player, ...moment() };
      render();
    },
    cancel: () => { reset(); render(); },
    pause: () => { reset(); pause = moment(); render(); },
    timeout: (el) => {
      const team = Number(el.dataset.team);
      autoStop('timeout', pause);
      addEvent(m, { type: 'timeout', team, period: pause.period, t: pause.t });
      navigator.vibrate?.(15);
      reset();
      commit();
    },
    step: (el) => { step = el.dataset.step || null; render(); },
    action: (el) => {
      const mirror = Boolean(el.dataset.mirror);
      const a = ACTIONS[el.dataset.type];
      record(el.dataset.type, mirror, mirror ? el.getAttribute('aria-label') : a.short || a.label);
    },
    keeper: () => {
      const { team, player, period, t } = sel;
      changeKeeper(m, team, player, period, t);
      reset();
      commit();
      toast(`${teamName(m, team)}: portero, ${playerLabel(m, team, player)}`);
    },
    pos: (el, e) => { pending.ev.pos = posFromEvent(el, e, m.swapped); pending.steps.shift(); closeIfComplete(); },
    spot: (el, e) => { pending.ev.spot = spotFromEvent(el, e); pending.steps.shift(); closeIfComplete(); },
    fast: () => { pending.ev.fast = !pending.ev.fast; commit(); },
    assist: () => {
      const { ev, who } = pending;
      ev.assist = null;
      pending.field = 'assist';
      pending.who = who === null ? ev.team : null;
      commit();
    },
    // Salta solo lo que se está pidiendo en el dibujo; si era lo último, cierra.
    skip: () => { pending.steps.shift(); if (!pending.steps.length) pending = null; render(); },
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
    if (settle()) {
      // Solo se repinta el reloj: así no se pierde un toque que esté a medias en otro sitio.
      const box = document.querySelector('.hud .core');
      if (box) box.innerHTML = core();
      navigator.vibrate?.(30);
    }
    if (waitLeft(m)) {
      const el = document.getElementById('wait');
      if (el) el.textContent = waitText();
    }
    if (!m.clock.running) return;
    const left = remaining(m);
    const el = document.getElementById('time');
    if (el) el.textContent = fmtTime(left);
    if (power) {
      const n = powerLeft(m, power.ev);
      const box = document.getElementById('power');
      if (n === null) { power = null; box?.remove(); } else if (box) box.querySelector('b').textContent = n;
    }
    document.getElementById('part')?.style.setProperty('--f', 1 - left / m.periodSeconds);
    if (left <= 0) {
      stopClock(m);
      navigator.vibrate?.([200, 100, 200]);
      commit();
      toast(`Fin de la ${m.period}ª parte`);
    }
  };
  return {
    title: 'Tomar datos',
    html,
    act: (name, el, e) => acts[name]?.(el, e),
    mount: () => { timer = setInterval(tick, 200); wake = stayAwake(); },
    unmount: () => { clearInterval(timer); wake?.(); },
  };
}
