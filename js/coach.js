// Sesión de entrenamiento de porteros: apuntar tiros y ver sus estadísticas.
import { SPOT_NAMES, isoDay, spotZone, spotZones } from './model.js';
import { addKeeperTo, createTeam, fixedKeepers, person, sortedPeople } from './squad.js';
import { KINDS, RESULTS, addKeeper, addShot, bestAndWorst, buckets, createTraining, groupOf, keeperKey, keepersIn, progress, rateOf, setDay, shotsBy, tally } from './training.js';
import { askPersistence, deleteTraining, listMatches, listTeams, listTrainings, loadTeam, saveTeam, saveTraining } from './store.js';
import { MANY_SHOTS, goalPanel, goalView, spotFromEvent, zonePick } from './pool.js';
import { shareTraining } from './share.js';
import { stayAwake } from './awake.js';
import { esc, icon, sheet, toast } from './ui.js';

export const day = (ms, year = true) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const percent = (r) => (rateOf(r) === null ? '–' : `${rateOf(r)}%`);
const RESULT_ICONS = { save: 'hand-palm', goal: 'volleyball', out: 'arrow-up-right', post: 'square-half' };
const TONES = { save: 'shot', goal: 'goal', out: '', post: '' };

/** Nombre actual de la persona si sigue en su equipo; si no, el que se apuntó. */
const nameIn = (team, k) => person(team || { players: [] }, k.ref)?.name || k.name;
export const groupName = (t) => `${t.demo ? 'Demo · ' : ''}${loadTeam(t.team)?.name || t.teamName || 'Sin equipo'}`;
const demoNote = (t) => (t.demo ? '<p class="demo-note"><em class="tag">Demo</em>Datos inventados para enseñar cómo se ve. No son resultados reales.</p>' : '');
const ownTrainings = () => listTrainings().filter((t) => !t.demo);

const dayInput = (ms) => `<label class="day-edit">Día del entrenamiento<input type="date" name="day" value="${isoDay(ms)}" max="${isoDay(Date.now())}" required></label>`;
function changeDay(t, value) {
  if (setDay(t, value)) { saveTraining(t); toast(`Día cambiado: ${day(t.createdAt)}`); } else toast('Elige un día que no sea futuro.');
}

/* ---------- Nueva sesión ---------- */

/** Porteros probables de un equipo: los de su última sesión o, si no hay, los que lo han sido en partidos. */
function usualKeepers(team) {
  const fixed = fixedKeepers(team);
  if (fixed.length) return new Set(fixed.map((p) => p.id));
  const last = ownTrainings().find((t) => t.team === team.id);
  if (last) return new Set(last.keepers.map((k) => k.ref));
  const refs = new Set();
  for (const m of listMatches()) for (const side of m.teams) {
    if (side.ref === team.id) for (const k of side.keepers) refs.add(side.players.find((p) => p.id === k.player)?.ref);
  }
  return refs.size ? refs : new Set(team.players.filter((p) => p.cap === 1).map((p) => p.id));
}

const checks = (list, on) => list.map((p) => `<label class="check"><input type="checkbox" name="keeper" value="${p.id}" ${on.has(p.id) ? 'checked' : ''}><span>${p.cap} ${esc(p.name)}</span></label>`).join('');
function pickList(team, on) {
  const all = sortedPeople(team).filter((p) => !p.out || on.has(p.id));
  const fixed = fixedKeepers(team);
  const rest = all.filter((p) => !fixed.includes(p));
  return `<fieldset class="full pick"><legend>Porteros</legend>${checks(fixed.length ? fixed : all, on)}</fieldset>
    ${fixed.length && rest.length ? `<details class="full"><summary>Otros del equipo</summary><div class="pick">${checks(rest, on)}</div></details>` : ''}`;
}

/** Quiénes salen ya marcados al crear un entrenamiento. */
export function keepersSheet(done) {
  let team = listTeams().find((t) => fixedKeepers(t).length) || listTeams().find((t) => ownTrainings().some((x) => x.team === t.id)) || null;
  const s = sheet({
    title: 'Porteros fijos',
    onClose: done,
    render: () => `<div class="form"><label>Equipo<select name="team">${listTeams().map((t) => `<option value="${t.id}" ${t.id === team?.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}<option value="" ${team ? '' : 'selected'}>Equipo nuevo…</option></select></label>
      ${team ? `${team.players.length ? `<fieldset class="pick"><legend>Marca a los porteros</legend>${checks(sortedPeople(team).filter((p) => !p.out), new Set(fixedKeepers(team).map((p) => p.id)))}</fieldset>` : ''}
        <label>Añadir otro portero<input name="addname" maxlength="40" placeholder="Nombre" autocomplete="off"></label>`
        : '<label>Nombre del equipo nuevo<input name="teamname" maxlength="40" autocomplete="off"></label>'}</div>
      <p class="hint">Saldrán ya marcados en cada entrenamiento nuevo.</p>
      <div class="row end"><button type="button" class="primary" data-act="${team ? 'close' : ''}">${icon('check')}${team ? 'Listo' : 'Crear equipo'}</button></div>`,
    change: (el) => {
      const name = el.value.trim();
      if (el.name === 'team') team = loadTeam(el.value);
      else if (el.name === 'keeper') { person(team, el.value).keeper = el.checked; saveTeam(team); return; }
      else if (!name) return;
      else if (el.name === 'addname') { addKeeperTo(team, name); saveTeam(team); }
      else if (el.name === 'teamname') { team = createTeam(name); saveTeam(team); }
      s.paint();
    },
  });
}

export function newTraining(go) {
  const teams = listTeams();
  const last = ownTrainings()[0];
  let team = teams.find((t) => t.id === last?.team) || (last ? null : teams.find((t) => fixedKeepers(t).length) || teams[0]) || null;
  let kind = last?.kind || 'pen';
  let date = Date.now();
  const s = sheet({
    title: 'Nuevo entrenamiento',
    render: () => `<form class="form cols">${dayInput(date)}<label>Qué se tira<select name="kind">${Object.entries(KINDS).map(([k, l]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Equipo<select name="team">${teams.map((t) => `<option value="${t.id}" ${t === team ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}<option value="" ${team ? '' : 'selected'}>Sin equipo guardado</option></select></label>
      ${team ? `${team.players.length ? pickList(team, usualKeepers(team)) : '<p class="hint full">Este equipo no tiene jugadores. Añádelos en su plantilla.</p>'}
        <label class="check full"><input type="checkbox" name="shooters">Apuntar también quién tira</label>`
        : `<fieldset class="full pick names"><legend>Porteros</legend>${[1, 2, 3, 4].map((n) => `<input name="name" maxlength="40" placeholder="Portero ${n}" aria-label="Nombre del portero ${n}" autocomplete="off">`).join('')}</fieldset>
        <p class="hint full">Escribe siempre igual los nombres para que se vea su evolución. Con un equipo guardado no hace falta.</p>`}
      <div class="row end full"><button class="yellow big">${icon('play')}Empezar</button></div></form>`,
    change: (el) => {
      if (el.name === 'kind') kind = el.value;
      if (el.name === 'day' && el.valueAsNumber) date = new Date(`${el.value}T12:00`).getTime();
      if (el.name === 'team') { team = teams.find((t) => t.id === el.value) || null; s.paint(); }
    },
  });
  // El formulario se vuelve a pintar al cambiar de equipo: se escucha en la ventana.
  s.el.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const keepers = team ? f.getAll('keeper').map((id) => ({ ref: id, name: person(team, id).name })) : f.getAll('name').filter((n) => n.trim()).map((name) => ({ name }));
    if (!keepers.length) { toast('Elige al menos un portero.'); return; }
    const t = createTraining({ kind, team: team?.id || null, teamName: team?.name || '', keepers, shooters: f.has('shooters') });
    if (!setDay(t, f.get('day'))) { toast('Elige un día que no sea futuro.'); return; }
    if (!saveTraining(t)) return;
    askPersistence();
    s.close();
    go(`t/${t.id}`);
  });
}

/* ---------- Apuntar ---------- */

// Portero elegido en cada entrenamiento: se recuerda al ir a las estadísticas y volver.
const turn = new Map();

export function trainingView(t, { render, go }) {
  const team = loadTeam(t.team);
  // Al reabrir la app se sigue con el del último tiro.
  let current = [turn.get(t.id), t.shots.at(-1)?.keeper].find((id) => t.keepers.some((k) => k.id === id)) || t.keepers[0]?.id;
  let spot = null;
  let asking = null; // tiro ya apuntado del que falta decir quién tira
  let release = () => {};
  const commit = () => { saveTraining(t); render(); };
  const keeper = () => t.keepers.find((k) => k.id === current);
  const people = () => (team ? sortedPeople(team).filter((p) => !p.out && !t.keepers.some((k) => k.ref === p.id)) : []);

  const line = (s) => `${RESULTS[s.type]}, ${nameIn(team, t.keepers.find((k) => k.id === s.keeper))}${s.spot ? `, ${SPOT_NAMES[spotZone(s.spot)]}` : ''}`;

  function html() {
    const last = t.shots.at(-1);
    const button = (type) => `<button type="button" class="act ${type}" data-act="shot" data-type="${type}">${icon(RESULT_ICONS[type])}<span>${RESULTS[type]}</span></button>`;
    return `<div class="train"><header class="train-top"><button type="button" class="ghost sq" data-act="home" aria-label="Volver">${icon('arrow-left')}</button>
        <h1>${KINDS[t.kind]} <small>${esc(groupName(t))}</small></h1>
        <div class="tools"><button type="button" class="ghost sq" data-act="undo" ${last ? '' : 'disabled'} aria-label="Deshacer el último tiro">${icon('arrow-counter-clockwise')}</button>
          <button type="button" class="ghost sq" data-act="stats" aria-label="Ver estadísticas">${icon('chart-bar')}</button>
          <button type="button" class="ghost sq" data-act="menu" aria-label="Más opciones">${icon('dots-three')}</button></div></header>
      <nav class="turns ${t.keepers.length === 4 ? 'four' : ''}" aria-label="Quién está en la portería">${t.keepers.map((k) => {
        const r = tally(t.shots.filter((s) => s.keeper === k.id));
        return `<button type="button" data-act="keeper" data-id="${k.id}" aria-pressed="${k.id === current}"><b>${esc(nameIn(team, k))}</b><span>${r.target ? `${r.save} de ${r.target} · ${percent(r)}` : 'Sin tiros'}</span></button>`;
      }).join('')}</nav>
      ${asking ? `<section class="who-shot"><div class="msg"><p><b>${RESULTS[asking.type]}</b> <span>Apuntado. ¿Quién ha tirado?</span></p><button type="button" class="primary" data-act="noshooter">Saltar</button></div>
          <div class="shooters">${people().map((p) => `<button type="button" data-act="shooter" data-id="${p.id}"><b>${p.cap}</b>${esc(p.name)}</button>`).join('')}</div></section>`
        : `<section class="aim"><p class="say">${spot ? `<b>${SPOT_NAMES[spotZone(spot)].replace(/^./, (c) => c.toUpperCase())}.</b> <span>¿Gol o parada?</span>` : '<b>Toca dónde va el tiro</b> <span>y después el resultado</span>'}</p>
          ${goalView({ act: 'spot', dot: spot, dotType: 'post' })}
          <p class="last">${last ? `Último: ${esc(line(last))}` : ''}</p></section>
        <div class="results ${spot ? 'ready' : ''}">${['save', 'goal', 'out', 'post'].map(button).join('')}</div>`}</div>`;
  }

  const acts = {
    home: () => go(''),
    stats: () => go(`t/${t.id}/datos`),
    keeper: (el) => { current = el.dataset.id; turn.set(t.id, current); render(); },
    spot: (el, e) => { spot = spotFromEvent(el, e); render(); },
    shot: (el) => {
      const s = addShot(t, { type: el.dataset.type, keeper: keeper().id, spot });
      spot = null;
      navigator.vibrate?.(15);
      asking = t.shooters && people().length ? s : null;
      commit();
    },
    shooter: (el) => { const p = person(team, el.dataset.id); asking.shooter = { ref: p.id, name: p.name }; asking = null; commit(); },
    noshooter: () => { asking = null; render(); },
    undo: () => {
      const s = t.shots.pop();
      asking = null;
      spot = null;
      commit();
      toast(`Deshecho: ${line(s)}`, { label: 'Recuperar', run: () => { t.shots.push(s); commit(); } });
    },
    menu: () => {
      const s = sheet({
        title: `${KINDS[t.kind]}, ${day(t.createdAt)}`,
        render: () => `<div class="menu">
          ${dayInput(t.createdAt)}<button type="button" data-act="stats">${icon('chart-bar')}Ver estadísticas</button>
          <button type="button" data-act="keepers">${icon('users')}Porteros de la sesión</button>
          ${team ? `<button type="button" data-act="shooters">${icon('volleyball')}${t.shooters ? 'Dejar de apuntar quién tira' : 'Apuntar también quién tira'}</button>` : ''}
          <button type="button" data-act="share">${icon('share-network')}Compartir entrenamiento</button></div>`,
        change: (el) => { changeDay(t, el.value); s.paint(); },
        act: (name) => {
          s.close();
          if (name === 'stats') acts.stats();
          if (name === 'keepers') editKeepers();
          if (name === 'shooters') { t.shooters = !t.shooters; asking = null; commit(); toast(t.shooters ? 'Después de cada tiro se pregunta quién tira' : 'Ya no se pregunta quién tira'); }
          if (name === 'share') shareTraining(t);
        },
      });
    },
  };

  function editKeepers() {
    const free = () => people();
    const s = sheet({
      title: 'Porteros de la sesión',
      onClose: () => render(),
      render: () => `<ul class="linkers">${t.keepers.map((k) => {
        const n = t.shots.filter((x) => x.keeper === k.id).length;
        return `<li><span>${esc(nameIn(team, k))} <small>${plural(n, 'tiro', 'tiros')}</small></span>${n || t.keepers.length === 1 ? '' : `<button type="button" class="ghost sq" data-act="drop" data-id="${k.id}" aria-label="Quitar a ${esc(k.name)}">${icon('trash')}</button>`}</li>`;
      }).join('')}</ul>
        ${team ? `<label class="add-other">Añadir otro<select name="add"><option value="">Elige a alguien del equipo…</option>${free().map((p) => `<option value="${p.id}">${p.cap} ${esc(p.name)}</option>`).join('')}</select></label>`
          : `<label class="add-other">Añadir otro<input name="addname" maxlength="40" placeholder="Nombre" autocomplete="off"></label>`}
        <div class="row end"><button type="button" class="primary" data-act="close">${icon('check')}Listo</button></div>`,
      act: (name, el) => {
        if (name !== 'drop') return;
        t.keepers = t.keepers.filter((k) => k.id !== el.dataset.id);
        if (!keeper()) current = t.keepers[0].id;
        saveTraining(t);
        s.paint();
      },
      change: (el) => {
        const p = el.name === 'add' ? person(team, el.value) : null;
        const name = p ? p.name : el.value.trim();
        if (!name) return;
        if (!addKeeper(t, { name, ref: p?.id || null })) toast(`${name} ya está en la sesión.`);
        saveTraining(t);
        s.paint();
      },
    });
  }

  return {
    title: 'Entrenamiento', html,
    act: (name, el, e) => acts[name]?.(el, e),
    mount: () => { release = stayAwake(); },
    unmount: () => release(),
  };
}

/* ---------- Estadísticas ---------- */

export const segment = (act, list, value, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([v, l]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === value}">${esc(l)}</button>`).join('')}</div>`;

/** Tabla con los porteros comparados. rows: [{ name, shots }] */
export function compareTable(rows) {
  const line = (head, r) => `<tr><th>${head}</th><td><b>${percent(r)}</b></td><td>${r.save} <small>de ${r.target}</small></td><td>${r.goal}</td><td class="${r.out ? '' : 'z'}">${r.out}</td><td class="${r.post ? '' : 'z'}">${r.post}</td></tr>`;
  return `<div class="scroll-x"><table class="tb compare"><thead><tr><th></th><th>% de paradas</th><th>Paradas</th><th>Goles</th><th>Fuera</th><th>Palo</th></tr></thead><tbody>
    ${rows.map((r) => line(esc(r.name), tally(r.shots))).join('')}${rows.length > 1 ? line('Total', tally(rows.flatMap((r) => r.shots))) : ''}</tbody></table></div>
    <p class="hint">El % de paradas cuenta solo los tiros a puerta: los de fuera y al palo van aparte.</p>`;
}

/** Portería con los tiros y, en palabras, dónde para más y dónde le meten más. */
export function goalCard({ shots, zones, only, picked, label }) {
  const placed = shots.filter((s) => s.spot);
  const byZone = zones ?? placed.length > MANY_SHOTS;
  const r = tally(shots);
  const z = spotZones(placed);
  const { best, worst } = bestAndWorst(z);
  return `<section class="card map"><h2>En la portería</h2><p class="lead"><b>${r.save}</b> ${r.save === 1 ? 'parada' : 'paradas'} de <b>${plural(r.target, 'tiro', 'tiros')}</b> a puerta (${percent(r)})</p>
    <div class="filters">${zonePick(byZone)}</div>${goalPanel({ events: placed, zones: byZone, only, picked, label, note: (s) => `<p class="picked">${esc(label(s))}</p>` })}
    ${best ? `<p>Zona más fuerte: <b>${SPOT_NAMES[best.i]}</b> (${plural(best.saves, 'parada', 'paradas')} de ${best.shots} tiros).</p>` : ''}${worst ? `<p>Zona más débil: <b>${SPOT_NAMES[worst.i]}</b> (${plural(worst.goals, 'gol', 'goles')} de ${worst.shots} tiros).</p>` : ''}
    ${best || worst ? '' : '<p class="hint">Con al menos dos zonas de tres tiros o más, aquí saldrán la más fuerte y la más débil.</p>'}
    <p class="hint">Vista de frente, como la ve quien tira.${r.target - placed.length ? ` ${r.target - placed.length} sin sitio marcado.` : ''}</p></section>`;
}

export function trainingStats(t, { render, go }) {
  const team = loadTeam(t.team);
  let who = '';
  let zones = null; // sin elegir: según cuántos tiros haya
  let only = '';
  let picked = null;
  const keeperName = (id) => nameIn(team, t.keepers.find((k) => k.id === id));
  const shooterName = (s) => (s.shooter ? person(team || { players: [] }, s.shooter.ref)?.name || s.shooter.name : '');
  const label = (s) => `${RESULTS[s.type]} · ${keeperName(s.keeper)}${s.spot ? ` · ${SPOT_NAMES[spotZone(s.spot)]}` : ''}${s.shooter ? ` · tira ${shooterName(s)}` : ''}`;

  function html() {
    const shots = who ? t.shots.filter((s) => s.keeper === who) : t.shots;
    const shooters = new Map();
    for (const s of t.shots) if (s.shooter) { const k = s.shooter.ref || s.shooter.name; shooters.set(k, [...(shooters.get(k) || []), s]); }
    return `<div class="page"><header class="bar"><button type="button" class="ghost sq" data-act="home" aria-label="Volver">${icon('arrow-left')}</button><h1>${KINDS[t.kind]} <small>${day(t.createdAt)} · ${esc(groupName(t))}</small></h1>
        <div class="tools"><button type="button" class="ghost" data-act="take">${icon('pencil-simple')}<span class="lbl">Apuntar</span></button><button type="button" class="primary" data-act="share">${icon('share-network')}<span class="lbl">Compartir</span></button></div></header>
      <main class="stats">${demoNote(t)}<div class="filters">${dayInput(t.createdAt)}</div>${t.shots.length ? `<section class="card"><h2>Porteros</h2>${compareTable(t.keepers.map((k) => ({ name: nameIn(team, k), shots: t.shots.filter((s) => s.keeper === k.id) })))}
          <button type="button" class="ghost" data-act="all">${icon('chart-line-up')}Ver la evolución</button></section>
        <div class="filters">${t.keepers.length > 1 ? segment('who', [['', 'Todos'], ...t.keepers.map((k) => [k.id, nameIn(team, k)])], who, 'Portero') : ''}</div>
        ${goalCard({ shots, zones, only, picked, label })}
        ${shooters.size ? `<section class="card"><h2>Quién tira</h2><div class="scroll-x"><table class="tb"><thead><tr><th></th><th>Goles</th><th>Tiros</th><th>Efectividad</th></tr></thead><tbody>${[...shooters.values()].map((l) => ({ l, r: tally(l) })).sort((a, b) => b.r.goal - a.r.goal || a.r.total - b.r.total).map(({ l, r }) => `<tr><th>${esc(shooterName(l[0]))}</th><td>${r.goal}</td><td>${r.total}</td><td><b>${Math.round((100 * r.goal) / r.total)}%</b></td></tr>`).join('')}</tbody></table></div></section>` : ''}
        <section class="card"><h2>Todos los tiros</h2><p class="hint">Toca cualquiera para corregirlo.</p><ol class="log">${shots.map((s) => `<li><button type="button" class="ev ${TONES[s.type]}" data-act="edit" data-id="${s.id}"><span class="ev-t">${t.shots.indexOf(s) + 1}</span><span class="ev-l">${icon(RESULT_ICONS[s.type])}<span>${RESULTS[s.type]} <em>${esc(keeperName(s.keeper))}${s.shooter ? `, tira ${esc(shooterName(s))}` : ''}</em></span></span></button></li>`).reverse().join('')}</ol></section>`
        : '<section class="card"><p class="hint">Todavía no hay tiros apuntados en esta sesión.</p></section>'}
      <div class="row"><button type="button" class="danger" data-act="del">${icon('trash')}Borrar entrenamiento</button></div></main></div>`;
  }

  function editShot(shot) {
    const s = sheet({
      title: `Tiro ${t.shots.indexOf(shot) + 1}`,
      onClose: () => { saveTraining(t); render(); },
      render: () => `<div class="form cols"><label>Resultado<select name="type">${Object.entries(RESULTS).map(([k, l]) => `<option value="${k}" ${k === shot.type ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Portero<select name="keeper">${t.keepers.map((k) => `<option value="${k.id}" ${k.id === shot.keeper ? 'selected' : ''}>${esc(nameIn(team, k))}</option>`).join('')}</select></label>
        ${team ? `<label class="full">Quién tira<select name="shooter"><option value="">Sin apuntar</option>${sortedPeople(team).map((p) => `<option value="${p.id}" ${p.id === shot.shooter?.ref ? 'selected' : ''}>${p.cap} ${esc(p.name)}</option>`).join('')}</select></label>` : ''}</div>
        ${shot.type === 'goal' || shot.type === 'save' ? `<p class="hint">Toca la portería para cambiar el sitio.</p><div class="map">${goalView({ act: 'spot', dot: shot.spot, dotType: shot.type })}</div>` : ''}
        <div class="row end"><button type="button" class="danger" data-act="remove">${icon('trash')}Borrar tiro</button><button type="button" class="primary" data-act="close">${icon('check')}Listo</button></div>`,
      change: (el) => {
        if (el.name === 'type') { shot.type = el.value; if (el.value === 'out' || el.value === 'post') shot.spot = null; }
        if (el.name === 'keeper') shot.keeper = el.value;
        if (el.name === 'shooter') { const p = person(team, el.value); shot.shooter = p ? { ref: p.id, name: p.name } : null; }
        s.paint();
      },
      act: (name, el, e) => {
        if (name === 'spot') { shot.spot = spotFromEvent(el, e); s.paint(); }
        if (name === 'remove') {
          const at = t.shots.indexOf(shot);
          t.shots.splice(at, 1);
          s.close();
          toast('Tiro borrado', { label: 'Recuperar', run: () => { t.shots.splice(at, 0, shot); saveTraining(t); render(); } });
        }
      },
    });
  }

  const acts = {
    home: () => go(''),
    take: () => go(`t/${t.id}`),
    all: () => go(`t/todo/${groupOf(t)}-${t.kind}`),
    share: () => shareTraining(t),
    who: (el) => { who = el.dataset.v; render(); },
    zones: (el) => { zones = Boolean(el.dataset.v); render(); },
    only: (el) => { only = el.dataset.v; render(); },
    mark: (el) => { picked = el.dataset.id; render(); },
    edit: (el) => editShot(t.shots.find((s) => s.id === el.dataset.id)),
    del: () => {
      deleteTraining(t.id);
      go('');
      setTimeout(() => toast('Entrenamiento borrado', { label: 'Recuperar', run: () => { saveTraining(t); go(`t/${t.id}/datos`); } }), 100);
    },
  };
  return { title: 'Entrenamiento', html, act: (name, el, e) => acts[name]?.(el, e), change: (el) => { if (el.name === 'day') { changeDay(t, el.value); render(); } } };
}

/* ---------- Evolución: todas las sesiones de un equipo ---------- */

const MAX_LINES = 5; // tantas como colores que se distinguen bien

/** Líneas del % de paradas. columns: [{ label, title }]; series: [{ n: color, name, on, values: [número o null] }] */
function lineChart(columns, series, point) {
  const count = columns.length;
  const W = Math.max(300, Math.min(1100, document.documentElement.clientWidth - 60), 60 + count * 14);
  const H = 260;
  const named = W >= 560; // en el móvil los nombres van solo en la leyenda de arriba
  const [left, right, top, bottom] = [40, named ? 120 : 6, 14, 30];
  const x = (i) => (count === 1 ? (left + W - right) / 2 : left + 14 + (i * (W - left - right - 28)) / (count - 1));
  const y = (v) => top + ((100 - v) * (H - top - bottom)) / 100;
  // Nombres al final de cada línea, separados para que no se pisen.
  const ends = series.filter((s) => s.on).map((s) => { const i = s.values.findLastIndex((v) => v !== null); return i < 0 ? null : { n: s.n, name: s.name, at: y(s.values[i]) }; }).filter(Boolean).sort((a, b) => a.at - b.at);
  ends.forEach((e, i) => { e.y = i ? Math.max(e.at, ends[i - 1].y + 17) : e.at; });
  const over = ends.length ? Math.max(0, ends.at(-1).y - (H - bottom)) : 0;
  const every = Math.ceil(count / Math.max(1, Math.floor((W - left - right) / 58)));
  const wide = count === 1 ? 80 : x(1) - x(0);
  return `<div class="legend lines">${series.map((s) => `<span class="s${s.n} ${s.on ? '' : 'dim'}"><i></i>${esc(s.name)}</span>`).join('')}</div><div class="scroll-x latest"><svg class="lines" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Porcentaje de paradas de cada portero con el tiempo. Los datos están en la tabla de abajo.">
    ${[0, 25, 50, 75, 100].map((v) => `<line x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${left - 8}" y="${y(v) + 4}" class="ax end">${v}%</text>`).join('')}
    ${columns.map((c, i) => (i % every ? '' : `<text x="${x(i)}" y="${H - 8}" class="ax mid">${c.label}</text>`)).join('')}
    ${point === null ? '' : `<line x1="${x(point)}" x2="${x(point)}" y1="${top}" y2="${H - bottom}" class="cross"/>`}
    ${[...series].sort((a, b) => a.on - b.on).map((s) => { const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v)])).filter(Boolean); return `<g class="s${s.n} ${s.on ? '' : 'dim'}"><polyline points="${pts.map((p) => p.join()).join(' ')}"/>${pts.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="${count > 16 ? 4 : 5}"/>`).join('')}</g>`; }).join('')}
    ${!named ? '' : ends.map((e) => `<g class="s${e.n}"><circle cx="${W - right + 14}" cy="${e.y - over}" r="4"/></g><text x="${W - right + 24}" y="${e.y - over + 4}" class="nm">${esc(e.name.slice(0, 12))}</text>`).join('')}
    ${columns.map((c, i) => `<rect x="${x(i) - wide / 2}" y="0" width="${wide}" height="${H}" class="touch" data-act="point" data-i="${i}"><title>${c.title}: ${esc(series.map((s) => `${s.name} ${s.values[i] === null ? 'sin tiros' : `${s.values[i]}%`}`).join(', '))}</title></rect>`).join('')}
  </svg></div>`;
}

/** De dónde venía y dónde está cada portero: aro = primera mitad, punto = segunda mitad. */
function progressCard(rows) {
  const move = (p) => { const d = p.to - p.from; return d > 0 ? `Sube ${d}` : d < 0 ? `Baja ${-d}` : 'Igual'; };
  return `<section class="card"><h2>Cuánto ha cambiado cada portero</h2><p class="hint">Aro: primera mitad de sus sesiones. Punto: segunda mitad.</p>
    <ul class="moves lines">${rows.map(({ k, n, p }) => `<li class="s${n}"><b>${esc(k.name)}</b>${p ? `<span class="track" aria-hidden="true"><i style="left:${Math.min(p.from, p.to)}%;width:${Math.abs(p.to - p.from)}%"></i><em class="was" style="left:${p.from}%"></em><em style="left:${p.to}%"></em></span>
      <span class="how"><strong>${move(p)}</strong> <span>del ${p.from}% al ${p.to}%</span></span><small>Mejor día: ${day(p.best.t.createdAt, false)}, ${percent(p.best.r)} (${p.best.r.save} de ${p.best.r.target})</small>` : '<small>Hacen falta al menos dos sesiones.</small>'}</li>`).join('')}</ul></section>`;
}

const STEPS = [['session', 'Sesión'], ['week', 'Semana'], ['month', 'Mes']];
const RANGES = [['', 'Todo'], ['3', '3 meses'], ['1', 'Último mes']];

export function evolutionView(path, { render, go }) {
  const all = listTrainings();
  const groups = [...new Map(all.map((t) => [groupOf(t), t])).entries()];
  let [group, kind, ...rest] = path.split('-');
  if (!groups.some(([g]) => g === group)) group = groups[0]?.[0] || 'sin';
  const inGroup = () => all.filter((t) => groupOf(t) === group);
  if (!inGroup().some((t) => t.kind === kind)) kind = inGroup()[0]?.kind || 'pen';
  let who = rest.join('-');
  let step = null; // sin elegir: por semanas si hay muchas sesiones
  let range = '';
  let zones = null;
  let only = '';
  let picked = null;
  let point = null;
  const onResize = () => render();

  function html() {
    const team = loadTeam(inGroup()[0]?.team);
    // De la más antigua a la más nueva, solo las que tienen tiros.
    const every = inGroup().filter((t) => t.kind === kind && t.shots.length).reverse();
    const since = new Date(every.at(-1)?.createdAt || 0);
    if (range) since.setMonth(since.getMonth() - Number(range));
    const sessions = range ? every.filter((t) => t.createdAt > since.getTime()) : every;
    // El color de cada portero sale de todas sus sesiones, para que no cambie al filtrar.
    const keepers = keepersIn(every).map((k, n) => ({ ...k, n, name: nameIn(team, k) }));
    if (!keepers.some((k) => k.key === who)) who = '';
    const shown = who ? keepers.filter((k) => k.key === who) : keepers;
    const from = new Map(sessions.flatMap((t) => t.shots.map((s) => [s, t])));
    const shots = who ? sessions.flatMap((t) => shotsBy(t, who)) : [...from.keys()];
    const label = (s) => { const t = from.get(s); return `${day(t.createdAt)} · ${RESULTS[s.type]} · ${nameIn(team, t.keepers.find((k) => k.id === s.keeper))} · ${SPOT_NAMES[spotZone(s.spot)]}`; };
    const by = step || (sessions.length > 10 ? 'week' : 'session');
    const cols = buckets(sessions, by).map((b) => ({
      ...b,
      label: by === 'month' ? new Date(b.at).toLocaleDateString('es-ES', { month: 'short' }) : day(b.at, false),
      title: by === 'month' ? new Date(b.at).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : by === 'week' ? `Semana del ${day(b.at)}` : day(b.at),
    }));
    if (point !== null && !cols[point]) point = null;
    const of = (list, k) => tally(list.flatMap((t) => shotsBy(t, k.key)));
    const cell = (c, k) => { const r = of(c.sessions, k); return r.target ? `<b>${percent(r)}</b> <small>${r.save} de ${r.target}</small>` : '–'; };
    const mid = Math.floor(sessions.length / 2);
    const halves = [sessions.slice(0, mid), sessions.slice(mid)].map((l) => l.flatMap((t) => (who ? shotsBy(t, who) : t.shots)));
    const stepName = { session: 'cada sesión', week: 'cada semana', month: 'cada mes' }[by];
    return `<div class="page"><header class="bar"><button type="button" class="ghost sq" data-act="home" aria-label="Volver">${icon('arrow-left')}</button><h1>Evolución <small>${all.length ? esc(groupName(inGroup()[0])) : 'entrenamientos'}</small></h1></header>
      <main class="stats">${all.length ? demoNote(inGroup()[0]) : ''}<div class="filters">${groups.length > 1 ? `<select name="group" aria-label="Equipo">${groups.map(([g, t]) => `<option value="${g}" ${g === group ? 'selected' : ''}>${esc(groupName(t))}</option>`).join('')}</select>` : ''}${segment('kind', Object.entries(KINDS), kind, 'Qué se tira')}${every.length > 1 ? segment('range', RANGES, range, 'Periodo') : ''}</div>
      ${sessions.length ? `${keepers.length > 1 ? `<div class="filters">${segment('who', [['', 'Todos'], ...keepers.map((k) => [k.key, k.name])], who, 'Portero')}</div>` : ''}
        <section class="card"><h2>% de paradas en ${stepName}</h2>${segment('step', STEPS, by, 'Juntar por')}
          ${lineChart(cols, keepers.slice(0, MAX_LINES).map((k) => ({ n: k.n, name: k.name, on: !who || who === k.key, values: cols.map((c) => rateOf(of(c.sessions, k))) })), point)}
          ${point === null ? `<p class="hint">${cols.length > 1 ? 'Toca la gráfica para ver los datos de ese momento.' : 'La línea de cada portero saldrá cuando haya más de un punto.'}</p>` : `<p class="picked">${cols[point].title}: ${shown.map((k) => { const r = of(cols[point].sessions, k); return `${esc(k.name)} ${r.target ? `${percent(r)} (${r.save} de ${r.target})` : 'sin tiros a puerta'}`; }).join(', ')}.</p>`}
          ${keepers.length > MAX_LINES ? `<p class="hint">La gráfica enseña a los ${MAX_LINES} primeros. En las tablas están todos.</p>` : ''}</section>
        ${sessions.length > 1 ? progressCard(shown.map((k) => ({ k, n: Math.min(k.n, MAX_LINES - 1), p: progress(sessions, k.key) }))) : ''}
        <section class="card"><h2>Todo el periodo junto</h2>${compareTable(shown.map((k) => ({ name: k.name, shots: sessions.flatMap((t) => shotsBy(t, k.key)) })))}</section>
        ${sessions.length > 3 ? `<section class="card"><h2>La portería, antes y ahora</h2><p class="hint">Porcentaje de paradas en cada zona${who ? ` de ${esc(shown[0].name)}` : ', con todos los porteros'}.</p><div class="halves">${halves.map((l, i) => `<figure><figcaption>${i ? 'Segunda mitad' : 'Primera mitad'} <b>${percent(tally(l))}</b></figcaption>${goalView({ events: l.filter((s) => s.spot), zones: spotZones(l.filter((s) => s.spot)) })}</figure>`).join('')}</div></section>` : ''}
        ${goalCard({ shots, zones, only, picked, label })}
        <section class="card"><h2>Datos de ${stepName}</h2><div class="scroll-x"><table class="tb by-day"><thead><tr><th></th>${shown.map((k) => `<th>${esc(k.name)}</th>`).join('')}</tr></thead><tbody>${[...cols].reverse().map((c) => `<tr><th>${by === 'session' ? `<button type="button" class="link" data-act="open" data-id="${c.sessions[0].id}">${c.label}</button>` : c.label}</th>${shown.map((k) => `<td>${cell(c, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${by === 'session' ? '<p class="hint">Toca un día para abrir ese entrenamiento.</p>' : ''}</section>`
        : `<section class="card"><p class="hint">Todavía no hay sesiones de ${KINDS[kind].toLowerCase()} con tiros apuntados.</p></section>`}
      ${all.length && inGroup()[0].demo ? `<div class="row"><button type="button" class="danger" data-act="deldemo">${icon('trash')}Borrar la demo</button></div>` : ''}</main></div>`;
  }

  const pick = (set) => (el) => { set(el.dataset.v); point = null; picked = null; render(); };
  const acts = {
    home: () => go(''),
    kind: pick((v) => { kind = v; }),
    range: pick((v) => { range = v; }),
    step: pick((v) => { step = v; }),
    who: (el) => { who = el.dataset.v; picked = null; render(); },
    zones: (el) => { zones = Boolean(el.dataset.v); render(); },
    only: (el) => { only = el.dataset.v; render(); },
    mark: (el) => { picked = el.dataset.id; render(); },
    point: (el) => { const i = Number(el.dataset.i); point = point === i ? null : i; render(); },
    open: (el) => go(`t/${el.dataset.id}/datos`),
    deldemo: () => {
      const gone = inGroup();
      gone.forEach((t) => deleteTraining(t.id));
      go('');
      setTimeout(() => toast('Demo de entrenamientos borrada', { label: 'Recuperar', run: () => { gone.forEach((t) => saveTraining(t, false)); go(`t/todo/${group}-${kind}`); } }), 100);
    },
  };
  return {
    title: 'Evolución', html,
    act: (name, el) => acts[name]?.(el),
    change: (el) => { if (el.name === 'group') { group = el.value; who = ''; point = null; if (!inGroup().some((t) => t.kind === kind)) kind = inGroup()[0].kind; render(); } },
    mount: () => window.addEventListener('resize', onResize),
    unmount: () => window.removeEventListener('resize', onResize),
  };
}

/** Resumen para la ficha del jugador, aparte de sus partidos. */
export function trainingCard(team, id) {
  // La demo solo sale mientras no haya entrenamientos de verdad: nunca se juntan.
  const every = listTrainings().filter((t) => t.team === team.id && shotsBy(t, id).length);
  const real = every.filter((t) => !t.demo);
  const mine = real.length ? real : every;
  if (!mine.length) return '';
  return `<section class="card"><h2>En los entrenamientos</h2>${demoNote(mine[0])}<p class="hint">No se suman a los partidos.</p>${Object.entries(KINDS).map(([kind, name]) => {
    const list = mine.filter((t) => t.kind === kind);
    const r = tally(list.flatMap((t) => shotsBy(t, id)));
    return list.length ? `<div class="tiles"><div><b>${percent(r)}</b>${name.toLowerCase()}: ${r.save} de ${r.target} en ${plural(list.length, 'sesión', 'sesiones')}</div></div><button type="button" class="ghost" data-act="training" data-v="${groupOf(list[0])}-${kind}-${id}">${icon('chart-line-up')}Ver su evolución</button>` : '';
  }).join('')}</section>`;
}
