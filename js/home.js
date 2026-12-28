import { createMatch, score, teamName } from './model.js';
import { askPersistence, deleteMatch, listMatches, loadMatch, saveMatch } from './store.js';
import { importFile, shareBackup, shareMatch } from './share.js';
import { esc, icon, sheet, toast } from './ui.js';

const day = (ms) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function homeView({ render, go, app }) {
  function install() {
    if (standalone()) return '';
    if (app.installPrompt) return `<button type="button" class="ghost" data-act="install">${icon('download-simple')}Instalar en este dispositivo</button>`;
    if (isIOS) return `<p class="hint">Para instalarla en iPhone o iPad: abre esta página en Safari, toca Compartir y luego «Añadir a pantalla de inicio».</p>`;
    return '';
  }

  function html() {
    const list = listMatches();
    return `<div class="home"><div class="hero"><div class="hero-in">
        <img src="img/wasp-completo.png" alt="WASP, Waterpolo Amateur Spain" width="640" height="720">
        <div><h1>Estadísticas de waterpolo</h1>
          <button type="button" class="yellow big" data-act="new">${icon('plus')}Nuevo partido</button>
          <button type="button" class="ghost" data-act="import">${icon('download-simple')}Importar partido</button>${install()}
          <input type="file" id="file" accept=".txt,.json,text/plain,application/json" hidden></div></div></div>
      ${app.updateReady ? `<div class="update"><span>Hay una versión nueva de la app.</span><button type="button" class="primary" data-act="update">Actualizar</button></div>` : ''}
      <main class="matches"><h2>Partidos</h2>
        ${list.length ? `<ul>${list.map((m) => {
          const [a, b] = score(m);
          return `<li><button type="button" class="match" data-act="open" data-id="${m.id}">
            <span class="mt">${esc(teamName(m, 0))}</span><b>${a}<i>-</i>${b}</b><span class="mt">${esc(teamName(m, 1))}</span>
            <small>${day(m.createdAt)} · ${m.finished ? 'Terminado' : `En juego, ${m.period}ª parte`}</small></button>
            <button type="button" class="ghost sq" data-act="options" data-id="${m.id}" aria-label="Opciones de ${esc(teamName(m, 0))} - ${esc(teamName(m, 1))}">${icon('dots-three')}</button></li>`;
        }).join('')}</ul>
        <div class="backup"><button type="button" class="ghost" data-act="backup">${icon('share-network')}Copia de todos los partidos</button>
          <p class="hint">Los partidos solo están en este dispositivo. Guarda una copia de vez en cuando.</p></div>`
        : '<p class="hint">Todavía no hay ninguno. Puedes empezar sin poner nombres y completarlos al final.</p>'}</main></div>`;
  }

  function newMatch() {
    const s = sheet({
      title: 'Nuevo partido',
      render: () => `<form class="form cols" id="new">
          <label>Equipo A (gorro blanco)<input name="a" maxlength="40" placeholder="Opcional" autocomplete="off"></label>
          <label>Equipo B (gorro azul)<input name="b" maxlength="40" placeholder="Opcional" autocomplete="off"></label>
          <label>Tomo datos de<select name="only"><option value="">Los dos equipos</option><option value="0">Solo el equipo A</option><option value="1">Solo el equipo B</option></select></label>
          <div class="two"><label>Partes<input type="number" name="periods" min="1" max="8" value="4" required></label>
          <label>Minutos<input type="number" name="minutes" min="1" max="99" value="8" required></label></div>
          <label class="check full"><input type="checkbox" name="field" checked>Marcar el sitio en el campo</label>
          <label class="check full"><input type="checkbox" name="goal" checked>Marcar en la portería dónde va el tiro</label>
          <div class="row end full"><button class="yellow big">${icon('play')}Empezar</button></div></form>`,
    });
    s.el.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const m = createMatch({
        names: [f.get('a'), f.get('b')], periods: Number(f.get('periods')), minutes: Number(f.get('minutes')),
        only: f.get('only') === '' ? null : Number(f.get('only')), field: f.has('field'), goal: f.has('goal'),
      });
      if (!saveMatch(m)) return;
      askPersistence();
      s.close();
      go(`p/${m.id}`);
    };
  }

  function options(id) {
    const m = loadMatch(id);
    const s = sheet({
      title: `${teamName(m, 0)} - ${teamName(m, 1)}`,
      render: () => `<div class="menu">
        <button type="button" data-act="live">${icon('pencil-simple')}Tomar datos</button>
        <button type="button" data-act="stats">${icon('chart-bar')}Ver estadísticas</button>
        <button type="button" data-act="players">${icon('users')}Nombres, gorros y porteros</button>
        <button type="button" data-act="share">${icon('share-network')}Compartir partido</button>
        <button type="button" class="danger" data-act="del">${icon('trash')}Borrar partido</button></div>`,
      act: (name) => {
        s.close();
        if (name === 'share') shareMatch(m);
        if (name === 'live') go(`p/${id}`);
        if (name === 'stats') go(`p/${id}/datos`);
        if (name === 'players') go(`p/${id}/equipos`);
        if (name === 'del') {
          deleteMatch(id);
          render();
          toast('Partido borrado', { label: 'Recuperar', run: () => { saveMatch(m); render(); } });
        }
      },
    });
  }

  const acts = {
    new: newMatch,
    import: () => document.getElementById('file').click(),
    backup: shareBackup,
    open: (el) => go(loadMatch(el.dataset.id).finished ? `p/${el.dataset.id}/datos` : `p/${el.dataset.id}`),
    options: (el) => options(el.dataset.id),
    install: async () => { app.installPrompt.prompt(); await app.installPrompt.userChoice; app.installPrompt = null; render(); },
    update: () => app.applyUpdate(),
  };
  return {
    title: 'Partidos',
    html,
    act: (name, el) => acts[name]?.(el),
    change: (el) => {
      if (el.id !== 'file' || !el.files[0]) return;
      importFile(el.files[0], (m) => (m ? go(`p/${m.id}/datos`) : render()));
      el.value = '';
    },
  };
}
