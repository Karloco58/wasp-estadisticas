import { loadTheme } from './theme.js';
import { loadMatch, loadTeam, setErrorHandler } from './store.js';
import { homeView } from './home.js';
import { liveView } from './live.js';
import { rosterView } from './roster.js';
import { statsView } from './stats.js';
import { playerView, teamView } from './team.js';
import { toast } from './ui.js';

const root = document.getElementById('app');
const app = { installPrompt: null, updateReady: false, applyUpdate: () => {} };
let view = null;

const go = (path) => { location.hash = `#/${path}`; };

function render() {
  const scroll = {};
  root.querySelectorAll('[data-scroll]').forEach((el) => { scroll[el.dataset.scroll] = [el.scrollTop, el.scrollLeft]; });
  const f = root.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
  root.innerHTML = view.html();
  root.querySelectorAll('[data-scroll]').forEach((el) => { [el.scrollTop, el.scrollLeft] = scroll[el.dataset.scroll] || [0, 0]; });
  // Devuelve el foco al mismo botón para quien usa teclado.
  if (f && Object.keys(f).length) {
    const sel = Object.entries(f).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
    root.querySelector(sel)?.focus({ preventScroll: true });
  }
}

function route() {
  document.getElementById('toast').classList.remove('on');
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  view?.unmount?.();
  const [, kind, id, sub] = location.hash.split('/');
  const m = kind === 'p' && id ? loadMatch(id) : null;
  const ctx = { render, go, app };
  const team = kind === 'e' && id ? loadTeam(id) : null;
  if (kind === 'p' && !m) toast('Ese partido no está en este dispositivo.');
  if (kind === 'e' && !team) toast('Ese equipo no está en este dispositivo.');
  if (team) view = team.players.some((p) => p.id === sub) ? playerView(team, sub, ctx) : teamView(team, ctx);
  else if (!m) view = homeView(ctx);
  else if (sub === 'datos') view = statsView(m, ctx);
  else if (sub === 'equipos') view = rosterView(m, ctx);
  else view = liveView(m, ctx);
  document.title = `${view.title} · WASP Estadísticas`;
  render();
  view.mount?.();
  window.scrollTo(0, 0);
}

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled) view.act(el.dataset.act, el, e);
});
root.addEventListener('keydown', (e) => {
  const el = e.target.closest('g[data-act]');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); view.act(el.dataset.act, el, e); }
});
root.addEventListener('change', (e) => view.change?.(e.target));
window.addEventListener('hashchange', route);
setErrorHandler(() => toast('No queda espacio: comparte y borra algún partido antiguo.'));

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  app.installPrompt = e;
  if (view.title === 'Partidos') render();
});

loadTheme();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (worker) => {
      if (!worker || !navigator.serviceWorker.controller) return;
      app.updateReady = true;
      app.applyUpdate = () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        worker.postMessage('actualizar');
      };
      if (view.title === 'Partidos') render();
    };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); });
    });
  }).catch((err) => console.error(err));
}
route();
