// Ventanas de edición: una acción, el reloj y los ajustes del partido.
import {
  ACTIONS, clockOn, fmtTime, goToPeriod, isPlayGoal, isoDay, onlyTeam, parseTime, playerOrder, remaining, setClock, startClock, stopClock, teamName, waitLeft,
} from './model.js';
import { ENDS, advantages, applyByHand, goalLinks, isExclusion } from './power.js';
import { goalView, pool, posFromEvent, spotFromEvent } from './pool.js';
import { playerLabel } from './parts.js';
import { MAX_WAIT, RULES, WAITS, actionLabel, normalizeWaits, rulesOf } from './rules.js';
import { loadWaits, saveWaits } from './store.js';
import { esc, icon, sheet, toast } from './ui.js';

const opt = (value, label, on) => `<option value="${esc(value)}" ${on ? 'selected' : ''}>${esc(label)}</option>`;
export const playerOptions = (m, team, current) =>
  opt('', 'Sin número', !current) + playerOrder(m, team).map((p) => opt(p.id, playerLabel(m, team, p.id), p.id === current)).join('');
export const periodOptions = (m, current) =>
  Array.from({ length: m.periods }, (_, i) => opt(i + 1, `${i + 1}ª parte`, i + 1 === current)).join('');

export function editEvent(m, ev, done) {
  const d = structuredClone(ev);
  let time = fmtTime(d.t);
  // Con lo que se está cambiando en esta ventana, aunque aún no se haya guardado.
  const draft = () => ({ ...m, events: m.events.map((x) => (x === ev ? { ...d, t: parseTime(time) ?? d.t, adv: null, power: null } : x)) });
  const auto = () => advantages(draft()).find((x) => x.ev.id === d.id).auto;
  const inPower = () => [...goalLinks(draft()).keys()].some((g) => g.id === d.id);
  const s = sheet({
    title: 'Editar acción',
    wide: true,
    render: () => {
      const a = ACTIONS[d.type];
      return `<div class="form cols">
        <label>Acción<select name="type">${Object.entries(ACTIONS).map(([k, v]) => opt(k, v.code ? `${actionLabel(m, k)} (${v.code})` : v.label, k === d.type)).join('')}</select></label>
        <label>Equipo<select name="team">${[0, 1].map((i) => opt(i, teamName(m, i), i === d.team)).join('')}</select></label>
        ${a.team ? '' : `<label>Jugador<select name="player">${playerOptions(m, d.team, d.player)}</select></label>`}
        ${a.rel ? `<label>${a.rel === 'block' ? 'Lo bloquea' : 'La provoca'}<select name="rel">${playerOptions(m, 1 - d.team, d.rel)}</select></label>` : ''}
        ${isPlayGoal(d.type) && (m.only === null || m.only === d.team || d.assist) ? `<label>Asistencia<select name="assist"><option value="">Sin apuntar</option>${playerOrder(m, d.team).filter((p) => p.id !== d.player).map((p) => opt(p.id, playerLabel(m, d.team, p.id), p.id === d.assist)).join('')}</select></label>` : ''}
        ${isPlayGoal(d.type) ? `<label>${onlyTeam(m) === 1 - d.team ? 'Recibido con uno menos' : 'Gol en superioridad'}<select name="power">${opt('', `Calculado: ${inPower() ? 'sí' : 'no'}`, !d.power)}${opt('yes', 'Sí', d.power === 'yes')}${opt('no', 'No', d.power === 'no')}</select></label>` : ''}
        ${isExclusion(d.type) ? `<label>Superioridad de ${esc(teamName(m, 1 - d.team))}<select name="adv">${opt('', `Calculado: ${ENDS[auto()].toLowerCase()}`, !d.adv)}${Object.entries(ENDS).map(([k, l]) => opt(k, l, k === d.adv)).join('')}</select></label>` : ''}
        <label>Parte<select name="period">${periodOptions(m, d.period)}</select></label>
        <label>Tiempo que quedaba<input name="time" inputmode="numeric" value="${esc(time)}" placeholder="7:35" autocomplete="off"></label>
        <label class="full">Nota<input name="note" value="${esc(d.note)}" maxlength="200" autocomplete="off"></label>
        ${isPlayGoal(d.type) ? `<label class="check full"><input type="checkbox" name="fast" ${d.fast ? 'checked' : ''}>Gol de contraataque</label>` : ''}
      </div>
      ${a.pos ? `<div class="edit-pool"><p>${d.pos ? 'Toca el campo para mover la marca.' : 'Toca el campo para marcar el sitio.'} ${d.pos ? '<button type="button" class="link" data-act="nopos">Quitar marca</button>' : ''}</p>
        ${pool({ names: [teamName(m, 0), teamName(m, 1)], swapped: m.swapped, dot: d.pos, dotType: d.type, act: 'pos' })}</div>` : ''}
      ${a.spot ? `<div class="edit-pool"><p>${d.spot ? 'Toca la portería para mover la marca.' : 'Toca la portería para marcar dónde va el tiro.'} ${d.spot ? '<button type="button" class="link" data-act="nospot">Quitar marca</button>' : ''}</p>
        ${goalView({ dot: d.spot, dotType: d.type, act: 'spot' })}</div>` : ''}
      <div class="row"><button type="button" class="danger" data-act="del">${icon('trash')}Borrar</button><span class="grow"></span>
        <button type="button" class="primary" data-act="ok">${icon('check')}Guardar</button></div>`;
    },
    change: (el) => {
      const v = el.value;
      if (el.name === 'time') { time = v; if ((isExclusion(d.type) || isPlayGoal(d.type)) && parseTime(v) !== null) s.paint(); return; }
      if (el.name === 'fast') { d.fast = el.checked; return; }
      if (el.name === 'note') { d.note = v; return; }
      if (el.name === 'team') { d.team = Number(v); d.player = null; d.rel = null; d.assist = null; }
      else if (el.name === 'period') d.period = Number(v);
      else d[el.name] = v || null;
      s.paint();
    },
    act: (name, el, e) => {
      if (name === 'pos') { d.pos = posFromEvent(el, e, m.swapped); s.paint(); }
      if (name === 'nopos') { d.pos = null; s.paint(); }
      if (name === 'spot') { d.spot = spotFromEvent(el, e); s.paint(); }
      if (name === 'nospot') { d.spot = null; s.paint(); }
      if (name === 'del') {
        m.events = m.events.filter((x) => x.id !== ev.id);
        s.close();
        done();
        toast('Acción borrada', { label: 'Recuperar', run: () => { m.events.push(ev); done(); } });
      }
      if (name === 'ok') {
        const t = parseTime(time);
        if (t === null) { toast('Escribe el tiempo así: 7:35'); return; }
        const a = ACTIONS[d.type];
        if (!a.rel) d.rel = null;
        if (!a.pos) d.pos = null;
        if (!a.spot) d.spot = null;
        if (a.team) d.player = null;
        if (!isPlayGoal(d.type)) { d.fast = false; d.assist = null; d.power = null; }
        if (d.assist === d.player) d.assist = null;
        if (!isExclusion(d.type)) d.adv = null;
        const byHand = (d.power || null) !== (ev.power || null) || (d.adv || null) !== (ev.adv || null);
        const save = () => Object.assign(ev, d, { t });
        if (byHand) applyByHand(m, ev, save);
        else save();
        s.close();
        done();
      }
    },
  });
}

/** Cuánto espera el reloj antes de arrancar solo, según lo que lo haya parado. */
export function editWaits(done = () => {}) {
  const w = loadWaits();
  const s = sheet({
    title: 'El reloj arranca solo',
    onClose: done,
    render: () => `<label class="check"><input type="checkbox" name="on" ${w.on ? 'checked' : ''}>Arrancar solo después de cada parada</label>
      <div class="form cols waits">${Object.entries(WAITS).map(([k, r]) => `<label>${r.label}, segundos<input type="number" inputmode="numeric" name="${k}" min="0" max="${MAX_WAIT}" value="${w[k]}" ${w.on ? '' : 'disabled'}></label>`).join('')}</div>
      <p class="hint">Se cuentan desde que tocas el gorro. Valen para todos los partidos federados de este dispositivo.</p>
      <div class="row"><button type="button" class="ghost" data-act="reset">Como venían</button><span class="grow"></span>
        <button type="button" class="primary" data-act="close">${icon('check')}Listo</button></div>`,
    change: (el) => {
      if (el.name === 'on') w.on = el.checked;
      else if (el.value.trim()) Object.assign(w, normalizeWaits({ ...w, [el.name]: Number(el.value) }));
      saveWaits(w);
      if (el.name === 'on') s.paint();
      else el.value = w[el.name];
    },
    act: () => { Object.assign(w, normalizeWaits(null)); saveWaits(w); s.paint(); },
  });
}

export function editClock(m, done) {
  let timer;
  let before = null; // parte y reloj de antes de cambiar de parte, por si fue sin querer
  let typed = ''; // cifras tocadas en el teclado: 520 es 5:20
  const back = () => { Object.assign(m, before); before = null; };
  const full = m.periodSeconds >= 600 ? 4 : 3; // con estas cifras el tiempo ya está completo
  const typedTime = () => `${Number(typed.slice(0, -2))}:${typed.slice(-2).padStart(2, '0')}`;
  const isOn = () => m.clock.running || (clockOn(m) && !waitLeft(m));
  const toggleLabel = () => (isOn() ? `${icon('pause')}Parar` : `${icon('play')}${waitLeft(m) ? `Arrancar ya (${Math.ceil(waitLeft(m))} s)` : 'Arrancar'}`);
  // Se cambia solo lo justo, sin repintar la ventana, para no perder toques seguidos.
  const refresh = () => {
    const out = s.el.querySelector('.big-time');
    if (!out) return;
    out.textContent = typed ? typedTime() : fmtTime(remaining(m));
    out.classList.toggle('typing', Boolean(typed));
    const b = s.el.querySelector('[data-act=toggle]');
    const label = toggleLabel();
    if (b.dataset.label !== label) { b.innerHTML = label; b.dataset.label = label; }
  };
  const apply = () => {
    if (!typed) return;
    const text = typedTime();
    const t = parseTime(text);
    typed = '';
    if (t === null || t > m.periodSeconds) {
      refresh();
      toast(t === null ? `${text} no existe. Prueba otra vez.` : `Cada parte dura ${fmtTime(m.periodSeconds)}. Prueba otra vez.`);
      return;
    }
    const old = remaining(m);
    const was = { ...m.clock };
    const { period } = m;
    setClock(m, t);
    s.close();
    if (before) return; // al cerrar ya sale el aviso de que ha cambiado la parte
    toast(`Reloj en ${fmtTime(t)}`, { label: 'Deshacer', run: () => {
      if (m.period !== period) return;
      if (t === 0) m.clock = was; // a cero se para: vuelve como estaba
      else setClock(m, old + remaining(m) - t);
      done();
    } });
  };
  const digit = (n) => { typed = (typed + n).slice(-4); if (typed.length >= full) apply(); else refresh(); };
  const s = sheet({
    title: 'Reloj',
    wide: true,
    onClose: () => {
      clearInterval(timer);
      done();
      if (before) toast(`Ahora es la ${m.period}ª parte`, { label: 'Deshacer', run: () => { back(); done(); } });
    },
    render: () => `<div class="clock-sheet"><div class="clock-main">
      <div class="clock-edit">
        <button type="button" class="ghost" data-act="add" data-n="-10">−10 s</button>
        <button type="button" class="ghost" data-act="add" data-n="-1">−1 s</button>
        <output class="big-time ${typed ? 'typing' : ''}">${typed ? typedTime() : fmtTime(remaining(m))}</output>
        <button type="button" class="ghost" data-act="add" data-n="1">+1 s</button>
        <button type="button" class="ghost" data-act="add" data-n="10">+10 s</button></div>
      <div class="row center"><button type="button" class="primary" data-act="toggle">${toggleLabel()}</button>
        ${before ? `<button type="button" class="ghost" data-act="back">${icon('arrow-counter-clockwise')}Volver a la ${before.period}ª, ${fmtTime(remaining(before))}</button>` : `<button type="button" class="ghost" data-act="reset">Volver a ${fmtTime(m.periodSeconds)}</button>`}</div>
      <div class="clock-foot"><label>Parte<select name="period">${periodOptions(m, m.period)}</select></label>
        ${rulesOf(m).realTime ? '<button type="button" class="link" data-act="waits">Cuándo arranca solo</button>' : ''}</div></div>
      <div class="keypad" role="group" aria-label="Poner lo que marca el reloj de la piscina">
        <p class="hint">Marca lo que pone el de la piscina: ${full === 3 ? '5, 2, 0 es 5:20' : '0, 5, 2, 0 es 5:20'}</p>
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-act="digit" data-n="${n}">${n}</button>`).join('')}
        <button type="button" class="ghost" data-act="erase" aria-label="Borrar la última cifra">${icon('arrow-left')}</button>
        <button type="button" data-act="digit" data-n="0">0</button>
        <button type="button" class="ghost" data-act="apply" aria-label="Poner este tiempo">${icon('check')}</button></div></div>`,
    change: (el) => {
      if (el.name !== 'period') return;
      typed = '';
      before ??= { period: m.period, clock: { ...m.clock }, swapped: m.swapped };
      if (Number(el.value) === before.period) back();
      else goToPeriod(m, Number(el.value));
      s.paint();
    },
    act: (name, el) => {
      if (name === 'digit') { digit(el.dataset.n); return; }
      if (name === 'erase') { typed = typed.slice(0, -1); refresh(); return; }
      if (name === 'apply') { apply(); return; }
      if (name === 'waits') { editWaits(); return; }
      typed = '';
      if (name === 'add') setClock(m, remaining(m) + Number(el.dataset.n));
      if (name === 'reset') setClock(m, m.periodSeconds);
      if (name === 'back') { back(); s.paint(); }
      if (name === 'toggle') (isOn() ? stopClock : startClock)(m);
      refresh();
    },
  });
  // Con teclado de ordenador también se puede escribir.
  s.el.addEventListener('keydown', (e) => {
    if (e.target.matches('select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) digit(e.key);
    else if (e.key === 'Backspace') { typed = typed.slice(0, -1); refresh(); }
    else if (e.key === 'Enter' && typed) { e.preventDefault(); apply(); }
  });
  timer = setInterval(refresh, 200);
}

export function editSettings(m, done) {
  const s = sheet({
    title: 'Ajustes del partido',
    onClose: done,
    render: () => `<div class="form cols">
        ${[0, 1].map((i) => `<label>${i ? 'Equipo B (gorro azul)' : 'Equipo A (gorro blanco)'}<input name="name${i}" value="${esc(m.teams[i].name)}" placeholder="Equipo ${'AB'[i]}" maxlength="40" autocomplete="off"></label>`).join('')}
        <label>Apunto a<select name="only">${[0, 1].map((i) => opt(i, `Solo ${teamName(m, i)}`, m.only === i)).join('')}${opt('', 'Los dos equipos', m.only === null)}</select></label>
        <label>Reglamento<select name="rules">${Object.entries(RULES).map(([k, r]) => opt(k, r.label, k === m.rules)).join('')}</select></label>
        <label>Fecha<input type="date" name="date" value="${isoDay(m.createdAt)}"></label>
        <label>Partes<input type="number" name="periods" min="1" max="8" value="${m.periods}"></label>
        <label>Minutos por parte<input type="number" name="minutes" min="1" max="99" value="${m.periodSeconds / 60}"></label></div>
      <label class="check"><input type="checkbox" name="field" ${m.field ? 'checked' : ''}>Marcar el sitio en el campo</label>
      <label class="check"><input type="checkbox" name="goal" ${m.goal ? 'checked' : ''}>Marcar en la portería dónde va el tiro</label>
      <label class="check"><input type="checkbox" name="swapped" ${m.swapped ? 'checked' : ''}>${esc(teamName(m, 0))} defiende la portería de la derecha</label>
      ${rulesOf(m).realTime ? `<div class="row"><button type="button" class="ghost" data-act="waits">${icon('timer')}Cuándo arranca solo el reloj</button></div>` : ''}
      <div class="row end"><button type="button" class="primary" data-act="close">${icon('check')}Listo</button></div>`,
    change: (el) => {
      const n = Number(el.value);
      if (el.name === 'name0' || el.name === 'name1') m.teams[Number(el.name[4])].name = el.value.trim();
      if (el.name === 'rules') {
        m.rules = el.value;
        if (RULES[m.rules].twoKeepers) for (const t of m.teams) t.reserve ??= t.players.find((p) => p.cap === 13 && p.id !== t.keepers[0].player)?.id ?? null;
      }
      if (el.name === 'only') m.only = el.value === '' ? null : n;
      if (['field', 'goal', 'swapped'].includes(el.name)) m[el.name] = el.checked;
      if (el.name === 'date' && el.value) {
        const [y, mo, d] = el.value.split('-').map(Number);
        const date = new Date(m.createdAt);
        date.setFullYear(y, mo - 1, d);
        m.createdAt = date.getTime();
      }
      if (el.name === 'periods') {
        const used = Math.max(m.period, ...m.events.map((e) => e.period), ...m.teams.flatMap((t) => t.keepers.map((k) => k.period)));
        m.periods = Math.min(8, Math.max(used, Math.round(n) || used));
        if (m.periods !== n) toast(`Ya hay datos hasta la ${used}ª parte.`);
        el.value = m.periods;
      }
      if (el.name === 'minutes' && n >= 1 && n <= 99) {
        const old = m.periodSeconds;
        m.periodSeconds = Math.round(n) * 60;
        // Si la parte aún no ha empezado, el reloj sigue al ajuste.
        if (!clockOn(m) && m.clock.remaining === old) setClock(m, m.periodSeconds);
        for (const t of m.teams) for (const k of t.keepers) if (k.t === old) k.t = m.periodSeconds;
      }
      if (el.name === 'rules') s.paint();
    },
    act: (name) => { if (name === 'waits') editWaits(); },
  });
}


