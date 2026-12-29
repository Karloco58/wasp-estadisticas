import { getTheme, setTheme } from './theme.js';
import { createMatch, score, teamName } from './model.js';
import { applyLineup, createTeam, fixedKeepers } from './squad.js';
import { allDemos, askPersistence, deleteDemo, deleteMatch, listMatches, listTeams, listTrainings, lastCopy, listDamaged, loadMatch, loadTeam, remindLater, reminderDue, removeDamaged, uncopied, putDemo, putDemoTrainings, resetSeason, restoreDemo, saveMatch, saveTeam } from './store.js';
import { DEMO_ID, DEMO_TEAMS, isDemo, isPristineDemo } from './demo.js';
import { day, groupName, keepersSheet, newTraining } from './coach.js';
import { KINDS, groupOf, rateOf, tally } from './training.js';
import { importFile, saveDamaged, shareBackup, shareMatch } from './share.js';
import { RULES, shootoutText } from './rules.js';
import { confirmSheet, esc, icon, sheet, toast } from './ui.js';
import { BUILT } from './version.js';

let allTrainings = false;
let tab = 'partidos'; // se recuerda al volver a la pantalla de inicio
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Importa un fichero, elegido aquí o recibido desde otra app, y abre lo que traiga. */
export const openFile = (file, { render, go }) => importFile(file, (m, t, count) => {
  if (t) tab = 'entreno';
  if (m) go(`p/${m.id}/datos`);
  else if (t && count === 1) go(`t/${t.id}/datos`);
  else render();
});

const many = (n, one, more) => (n ? `${n} ${n === 1 ? one : more}` : '');

export function homeView({ render, go, app }) {
  function install() {
    if (standalone()) return '';
    if (app.installPrompt) return `<button type="button" class="ghost" data-act="install">${icon('download-simple')}Instalar en este dispositivo</button>`;
    if (isIOS) return `<p class="hint">Para instalarla en iPhone o iPad: abre esta página en Safari, toca Compartir y luego «Añadir a pantalla de inicio».</p>`;
    return '';
  }

  function teams() {
    const list = listTeams();
    return `${list.length ? `<ul>${list.map((t) => `<li><button type="button" class="match team" data-act="team" data-id="${t.id}"><span>${esc(t.name)}</span><small>${DEMO_TEAMS.includes(t.id) ? '<em class="tag">Demo</em>' : ''}${t.players.length} ${t.players.length === 1 ? 'jugador' : 'jugadores'}</small></button></li>`).join('')}</ul>`
      : '<p class="hint">Aún no hay equipos guardados. Guárdalos desde un partido, en «Nombres, gorros y porteros», o crea uno aquí.</p>'}
      <button type="button" class="ghost" data-act="newteam">${icon('plus')}Crear equipo</button>`;
  }
  function trainings(backup) {
    const every = listTrainings();
    const own = every.filter((t) => !t.demo);
    const demos = [...new Set(every.filter((t) => t.demo).map(groupOf))].map((g) => every.filter((t) => groupOf(t) === g));
    const list = allTrainings ? own : own.slice(0, 10);
    const latest = own.find((t) => t.shots.length) || demos[0]?.[0];
    const redo = `<button type="button" class="ghost" data-act="redodemo">${icon('arrow-counter-clockwise')}Recuperar la demo de entrenamientos</button>`;
    const fixed = listTeams().filter((t) => fixedKeepers(t).length);
    return `<div class="row"><button type="button" class="primary" data-act="newtraining">${icon('target')}Nuevo entrenamiento</button>${latest ? `<button type="button" class="ghost" data-act="evolution" data-v="${groupOf(latest)}-${latest.kind}">${icon('chart-line-up')}Ver la evolución</button>` : ''}</div>
      <div class="fixed"><p>${fixed.length ? fixed.map((t) => `<b>Porteros de ${esc(t.name)}</b> ${esc(fixedKeepers(t).map((p) => p.name).join(', '))}`).join('<br>') : '<b>Porteros fijos</b> Elígelos una vez y saldrán ya marcados.'}</p><button type="button" class="ghost" data-act="keepers">${fixed.length ? 'Cambiar' : 'Elegir'}</button></div>
      ${every.length ? `<ul>${list.map((t) => {
        const r = tally(t.shots);
        return `<li><button type="button" class="match team" data-act="training" data-id="${t.id}"><span>${KINDS[t.kind]} <small>${esc(groupName(t))}</small></span><small>${r.total ? `${r.total} ${r.total === 1 ? 'tiro' : 'tiros'}${r.target ? ` · ${rateOf(r)}% parados` : ''}` : 'Sin tiros'}<br>${day(t.createdAt)}</small></button></li>`;
      }).join('')}${list.length < own.length ? `<li><button type="button" class="ghost" data-act="alltrainings">Ver los ${own.length} entrenamientos</button></li>` : ''}${demos.map((l) => `<li><button type="button" class="match team" data-act="evolution" data-v="${groupOf(l[0])}-${l[0].kind}"><span>${esc(loadTeam(l[0].team)?.name || l[0].teamName)} <small>${l.length} entrenamientos</small></span><small><em class="tag">Demo</em>Datos inventados</small></button></li>`).join('')}</ul>${own.length ? backup : ''}${demos.length ? '' : redo}` : '<p class="hint">Para rondas de penaltis o de tiros: eliges a los porteros, tocas dónde va cada tiro y si es gol o parada. Aquí verás cómo evoluciona cada uno. No se mezcla con los partidos.</p>'}${every.length ? '' : redo}`;
  }
  function newTeam() {
    const s = sheet({
      title: 'Crear equipo',
      render: () => `<form class="form"><label>Nombre<input name="name" maxlength="40" required autocomplete="off"></label><div class="row end"><button class="primary">${icon('check')}Crear</button></div></form>`,
    });
    s.el.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const name = new FormData(e.target).get('name').trim();
      if (!name) return;
      const team = createTeam(name);
      if (!saveTeam(team)) return;
      s.close();
      go(`e/${team.id}`);
    };
  }

  function notices(list) {
    const bad = listDamaged().length;
    const { matches, trainings: sessions } = uncopied(list, listTrainings());
    const what = [many(matches, 'partido', 'partidos'), many(sessions, 'entrenamiento', 'entrenamientos')].filter(Boolean).join(' y ');
    return `${bad ? `<div class="notice bad"><p><b>${bad === 1 ? 'Hay algo guardado que no se puede abrir.' : `Hay ${bad} cosas guardadas que no se pueden abrir.`}</b> Puede estar dañado o ser de una versión más nueva de la app. Si tienes una copia, impórtala.</p>
        <div class="row"><button type="button" class="ghost" data-act="savebad">${icon('download-simple')}Guardarlo en un fichero</button><button type="button" class="danger" data-act="dropbad">${icon('trash')}Quitarlo</button></div></div>` : ''}
      ${what && reminderDue() ? `<div class="notice"><p><b>Sin copia: ${what}.</b> Si pierdes el móvil, se pierden. Mándate la copia por WhatsApp o guárdala fuera de aquí.</p>
        <div class="row"><button type="button" class="primary" data-act="backup">${icon('share-network')}Hacer copia</button><button type="button" class="ghost" data-act="later">Ahora no</button></div></div>` : ''}`;
  }

  function html() {
    const list = listMatches();
    const demo = allDemos(list);
    const own = list.some((m) => !isPristineDemo(m));
    const live = list.find((m) => !m.finished);
    const restore = `<button type="button" class="ghost" data-act="demo">${icon('arrow-counter-clockwise')}Recuperar los partidos demo</button>`;
    const copy = `<button type="button" class="ghost" data-act="backup">${icon('share-network')}Copia de todo</button>
          <p class="hint">Partidos, equipos y entrenamientos solo están en este dispositivo. ${lastCopy() ? `Última copia: ${day(lastCopy())}.` : 'Todavía no has hecho ninguna copia.'}</p>`;
    const night = getTheme() !== 'light';
    return `<div class="home"><header class="top"><span class="mark"><img src="img/avispa.png" alt=""></span><b>WASP</b><small>Waterpolo Amateur Spain</small>
        <button type="button" class="ghost" data-act="theme">${icon(night ? 'sun' : 'moon')}${night ? 'Modo claro' : 'Modo oscuro'}</button></header>
      <section class="hero"><div class="intro"><h1>Estadísticas de waterpolo</h1>
          <div class="row"><button type="button" class="yellow big" data-act="new" data-v="amateur">${icon('plus')}Partido amateur</button>
          <button type="button" class="yellow big" data-act="new" data-v="federado">${icon('plus')}Partido federado</button>
          <button type="button" class="ghost big" data-act="import">${icon('download-simple')}Importar</button></div>${install()}
          ${live ? `<button type="button" class="resume" data-act="open" data-id="${live.id}"><small>En juego, ${live.period}ª parte</small><span>${esc(teamName(live, 0))}</span><b>${score(live).join(' - ')}</b><span>${esc(teamName(live, 1))}</span><em>Seguir ${icon('caret-right')}</em></button>` : ''}
          <input type="file" id="file" accept=".txt,.json,text/plain,application/json" hidden></div>
        <div class="crest"><img src="img/wasp-completo.png" alt="WASP, Waterpolo Amateur Spain" width="640" height="720"></div></section>
      ${app.updateReady ? `<div class="update"><span>Hay una versión nueva de la app.</span><button type="button" class="primary" data-act="update">Actualizar</button></div>` : ''}
      <main class="matches">${notices(list)}<nav class="tabs" aria-label="Secciones">${[['partidos', 'Partidos'], ['equipos', 'Equipos'], ['entreno', 'Entrenamiento']].map(([k, l]) => `<button type="button" data-act="tab" data-v="${k}" aria-current="${tab === k}">${l}</button>`).join('')}</nav>
        ${tab === 'equipos' ? teams() : tab === 'entreno' ? trainings(`<div class="backup">${copy}</div>`) : list.length ? `<ul>${list.map((m) => {
          const [a, b] = score(m);
          return `<li><button type="button" class="match" data-act="open" data-id="${m.id}">
            <span class="mt">${esc(teamName(m, 0))}</span><b>${a}<i>-</i>${b}</b><span class="mt">${esc(teamName(m, 1))}</span>
            <small>${m.rules === 'federado' ? '<em class="tag fed">Federado</em>' : ''}${m.shootout.length ? `${shootoutText(m)} · ` : ''}${isDemo(m) ? '<em class="tag">Demo</em>' : ''}${day(m.createdAt)}${isDemo(m) && m.finished ? '' : ' · '}${m.finished ? (isDemo(m) ? '' : 'Terminado') : `En juego, ${m.period}ª parte`}</small></button>
            <button type="button" class="ghost sq" data-act="options" data-id="${m.id}" aria-label="Opciones de ${esc(teamName(m, 0))} - ${esc(teamName(m, 1))}">${icon('dots-three')}</button></li>`;
        }).join('')}</ul>
        ${own ? '' : '<p class="hint">Estos partidos son ejemplos inventados. Ábrelos para ver todo lo que enseña la app y cambia lo que quieras. Los tuyos saldrán encima.</p>'}
        <div class="backup">${own ? copy : ''}${demo ? '' : restore}</div>`
        : `<p class="hint">Todavía no hay ninguno. Puedes empezar sin poner nombres y completarlos al final.</p><div class="backup">${restore}</div>`}</main>
      <footer class="version"><span>Versión del ${new Date(BUILT).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span><button type="button" class="link" data-act="check">Buscar actualización</button></footer></div>`;
  }

  function newMatch(rules) {
    const r = RULES[rules];
    const squads = listTeams();
    // El equipo del último partido propio sale ya elegido.
    const last = listMatches().find((m) => !isDemo(m) && m.only !== null);
    const mine = last?.teams[last.only].ref || '';
    const squadPick = (n, label, chosen = '') => (squads.length ? `<select name="squad-${n}" aria-label="${label}, equipo guardado"><option value="">Escribir el nombre</option>${squads.map((t) => `<option value="${t.id}" ${t.id === chosen ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>` : '');
    const name = (n, label, hidden = false) => `<input name="${n}" maxlength="40" placeholder="Nombre (opcional)" aria-label="${label}, nombre" autocomplete="off" ${hidden ? 'hidden' : ''}>`;
    const known = squads.some((t) => t.id === mine);
    const s = sheet({
      title: `Nuevo partido ${r.label.toLowerCase()}`,
      render: () => `<form class="form cols" id="new">
          <label>Tu equipo${squadPick('mine', 'Tu equipo', mine)}${name('mine', 'Tu equipo', known)}</label>
          <label>Rival<span class="rival-squad" hidden>${squadPick('rival', 'Rival')}</span>${name('rival', 'Rival')}</label>
          <label>Vuestro gorro<select name="side"><option value="0">Blanco</option><option value="1">Azul</option></select></label>
          <div class="two"><label>Partes<input type="number" name="periods" min="1" max="8" value="${r.periods}" required></label>
          <label>Minutos<input type="number" name="minutes" min="1" max="99" value="${r.minutes}" required></label></div>
          ${r.realTime ? '<p class="hint full">A tiempo real: el reloj se para solo al apuntar un gol, una expulsión, un penalti o un tiempo muerto. Luego arranca solo a los pocos segundos. Si hay empate, tienes la tanda de penaltis.</p>' : ''}
          <details class="full"><summary>Más opciones</summary>
            <label class="check"><input type="checkbox" name="field" checked>Marcar el sitio en el campo</label>
            <label class="check"><input type="checkbox" name="goal" checked>Marcar en la portería dónde va el tiro</label>
            <label class="check"><input type="checkbox" name="both">Apuntar también a los jugadores del rival (mejor entre dos personas)</label></details>
          <div class="row end full"><button class="yellow big">${icon('play')}Empezar</button></div></form>`,
    });
    const at = (n) => s.el.querySelector(`[name=${n}]`);
    s.el.addEventListener('change', () => {
      const both = at('both').checked;
      s.el.querySelector('.rival-squad').hidden = !both;
      at('mine').hidden = Boolean(at('squad-mine')?.value);
      at('rival').hidden = both && Boolean(at('squad-rival')?.value);
    });
    s.el.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const side = Number(f.get('side'));
      const both = f.has('both');
      const order = side ? ['rival', 'mine'] : ['mine', 'rival'];
      const m = createMatch({
        rules,
        names: order.map((n) => f.get(n)), periods: Number(f.get('periods')), minutes: Number(f.get('minutes')),
        only: both ? null : side, field: f.has('field'), goal: f.has('goal'),
      });
      const matches = listMatches();
      const skipped = order.flatMap((n, i) => { const t = (n === 'mine' || both) && loadTeam(f.get(`squad-${n}`)); return t ? applyLineup(m, i, t, matches) : []; });
      if (!saveMatch(m)) return;
      askPersistence();
      s.close();
      go(`p/${m.id}`);
      if (skipped.length) {
        sheet({ title: 'Hay gente que no ha entrado', render: () => `<p>Se han quedado fuera porque su número ya lo lleva otra persona o porque ya hay ${r.maxCaps} jugadores, el máximo: <b>${esc(skipped.join(', '))}</b>.</p><p>Si juegan, cámbialos por otra persona en «Nombres, gorros y porteros».</p><div class="row end"><button type="button" class="primary" data-act="close">Entendido</button></div>` });
      }
    };
  }

  function options(id) {
    const m = loadMatch(id);
    const s = sheet({
      title: `${isDemo(m) ? 'Demo: ' : ''}${teamName(m, 0)} - ${teamName(m, 1)}`,
      render: () => `<div class="menu">
        <button type="button" data-act="live">${icon('pencil-simple')}Tomar datos</button>
        <button type="button" data-act="stats">${icon('chart-bar')}Ver estadísticas</button>
        <button type="button" data-act="players">${icon('users')}Nombres, gorros y porteros</button>
        <button type="button" data-act="share">${icon('share-network')}Compartir partido</button>
        ${isDemo(m) && !isPristineDemo(m) ? `<button type="button" data-act="reset">${icon('arrow-counter-clockwise')}Volver al ejemplo original</button>` : ''}
        <button type="button" class="danger" data-act="del">${icon('trash')}Borrar partido</button>
        ${isDemo(m) ? `<button type="button" class="danger" data-act="deldemos">${icon('trash')}Quitar todos los partidos demo</button>` : ''}</div>`,
      act: (name) => {
        s.close();
        if (name === 'share') shareMatch(m);
        if (name === 'live') go(`p/${id}`);
        if (name === 'stats') go(`p/${id}/datos`);
        if (name === 'players') go(`p/${id}/equipos`);
        if (name === 'reset') {
          confirmSheet({ title: 'Volver al ejemplo original', text: id === DEMO_ID ? 'Se perderán los cambios que hayas hecho en el partido demo y en sus equipos. Tus partidos no se tocan.' : 'Se perderán los cambios que hayas hecho en este partido. Los demás no se tocan.', ok: 'Volver al original', run: () => { if (id === DEMO_ID) putDemo(); else resetSeason(id); render(); toast('Partido demo como al principio'); } });
        }
        if (name === 'deldemos') {
          const undo = deleteDemo();
          render();
          toast('Partidos demo quitados', { label: 'Recuperar', run: () => { undo(); render(); } });
        }
        if (name === 'del') {
          let undo = () => saveMatch(m);
          if (isDemo(m)) undo = deleteDemo([id]);
          else deleteMatch(id);
          render();
          toast('Partido borrado', { label: 'Recuperar', run: () => { undo(); render(); } });
        }
      },
    });
  }

  const acts = {
    demo: () => { restoreDemo(); render(); toast('Partidos demo recuperados'); },
    theme: () => { setTheme(getTheme() === 'light' ? 'dark' : 'light'); render(); },
    install: async () => { app.installPrompt.prompt(); await app.installPrompt.userChoice; app.installPrompt = null; render(); },
    update: () => app.applyUpdate(),
    check: () => app.checkUpdate(),
    new: (el) => newMatch(el.dataset.v),
    newteam: newTeam,
    newtraining: () => newTraining(go),
    redodemo: () => { putDemoTrainings(); render(); toast('Demo de entrenamientos recuperada'); },
    keepers: () => keepersSheet(render),
    alltrainings: () => { allTrainings = true; render(); },
    training: (el) => go(`t/${el.dataset.id}/datos`),
    evolution: (el) => go(`t/todo/${el.dataset.v}`),
    tab: (el) => { tab = el.dataset.v; render(); },
    team: (el) => go(`e/${el.dataset.id}`),
    import: () => document.getElementById('file').click(),
    backup: () => shareBackup(render),
    later: () => { remindLater(); render(); toast('Te lo recuerdo dentro de 3 días'); },
    savebad: () => saveDamaged(listDamaged()),
    dropbad: () => {
      const items = listDamaged();
      confirmSheet({ title: 'Quitar lo que no se abre', text: 'Se borra de este dispositivo y no se puede recuperar. Guárdalo antes en un fichero si crees que puede servir.', ok: 'Quitar', run: () => { removeDamaged(items); render(); } });
    },
    open: (el) => go(loadMatch(el.dataset.id).finished ? `p/${el.dataset.id}/datos` : `p/${el.dataset.id}`),
    options: (el) => options(el.dataset.id),
  };
  return {
    title: 'Partidos',
    html,
    act: (name, el) => acts[name]?.(el),
    change: (el) => {
      if (el.id !== 'file' || !el.files[0]) return;
      openFile(el.files[0], { render, go });
      el.value = '';
    },
  };
}
