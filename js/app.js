import { loadTheme } from './theme.js';
import { changedElsewhere, clockRunning, discard, keyOf, loadMatch, loadTeam, loadTraining, seedDemo, setErrorHandler } from './store.js';
import { homeView, openFile } from './home.js';
import { liveView } from './live.js';
import { rosterView } from './roster.js';
import { shootoutView } from './shootout.js';
import { statsView } from './stats.js';
import { playerView, teamView } from './team.js';
import { evolutionView, trainingStats, trainingView } from './coach.js';
import { toast } from './ui.js';
import { VERSION } from './version.js';

const root = document.getElementById('app');
const app = { installPrompt: null, updateReady: false, applyUpdate: () => {}, checkUpdate: () => {} };
let view = null;
let open = null; // partido, equipo o entrenamiento que está en pantalla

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
  const training = kind === 't' && id && id !== 'todo' ? loadTraining(id) : null;
  if (kind === 't' && id !== 'todo' && !training) toast('Ese entrenamiento no está en este dispositivo.');
  if (kind === 't' && id === 'todo') view = evolutionView(sub || '', ctx);
  else if (training) view = sub === 'datos' ? trainingStats(training, ctx) : trainingView(training, ctx);
  else if (team) view = team.players.some((p) => p.id === sub) ? playerView(team, sub, ctx) : teamView(team, ctx);
  else if (!m) view = homeView(ctx);
  else if (sub === 'datos') view = statsView(m, ctx);
  else if (sub === 'equipos') view = rosterView(m, ctx);
  else if (sub === 'penaltis') view = shootoutView(m, ctx);
  else view = liveView(m, ctx);
  open = m || team || training;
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

/* La app abierta en dos ventanas: si la otra cambia lo que hay aquí, se vuelve a leer antes de seguir. */
function refresh() {
  if (open && changedElsewhere(open)) {
    discard(open);
    route();
    toast('Puesto al día: también está abierto en otra ventana');
  }
}
window.addEventListener('storage', (e) => {
  if (open) { if (e.key === keyOf(open)) refresh(); } else if (e.key?.startsWith('wasp:') && !document.querySelector('dialog[open]')) render();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  app.installPrompt = e;
  if (view.title === 'Partidos') render();
});

loadTheme();
const SEEN = 'wasp:version';
const isUpdated = (localStorage.getItem(SEEN) ?? (localStorage.getItem('wasp:demo') && 'anterior') ?? VERSION) !== VERSION;
try { localStorage.setItem(SEEN, VERSION); } catch (err) { console.error(err); }
seedDemo();
route();

/* Fichero enviado a la app desde WhatsApp u otra: sw.js lo deja en esta caché y abre con «?recibido». */
async function receive() {
  if (!new URLSearchParams(location.search).has('recibido')) return;
  const box = await caches.open('recibido');
  const res = await box.match('fichero');
  if (res) await openFile(new File([await res.blob()], 'recibido.txt'), { render, go });
  else toast('El móvil no ha pasado el fichero. Guárdalo y ábrelo con «Importar».');
  await box.delete('fichero');
  history.replaceState(null, '', location.pathname + location.hash);
}
receive().catch((err) => { console.error(err); toast('No se ha podido abrir. Prueba con «Importar».'); });

/* Actualización: con internet, la app se pone al día sola al abrirla. Solo recarga desde el inicio
   y sin ningún reloj en marcha; si pilla a alguien en un partido, espera a que vuelva al inicio. */
function tryUpdate() {
  if (!app.updateReady || view.title !== 'Partidos' || document.querySelector('dialog[open]')) return;
  if (clockRunning()) render(); // queda el aviso con su botón
  else app.applyUpdate();
}
if ('serviceWorker' in navigator) {
  const ready = (apply) => { app.updateReady = true; app.applyUpdate = apply; tryUpdate(); };
  // Cuando entra la versión nueva, venga de aquí o de otra ventana, se recarga desde el inicio.
  let had = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had) ready(() => location.reload());
    had = true; // la primera vez es la instalación, no una actualización
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (worker) => {
      if (worker && navigator.serviceWorker.controller) ready(() => worker.postMessage('actualizar'));
    };
    const follow = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); });
    offer(reg.waiting);
    follow(reg.installing);
    reg.addEventListener('updatefound', () => follow(reg.installing));
    // La app instalada suele seguir abierta por detrás: al volver a ella se mira otra vez.
    let last = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - last < 60000) return;
      last = Date.now();
      reg.update().catch(() => {}); // sin internet se queda la versión guardada
    });
    app.checkUpdate = async () => {
      if (app.updateReady) { tryUpdate(); return; }
      try {
        await reg.update();
        if (!reg.installing && !reg.waiting) toast('Tienes la última versión');
        else toast('Hay una versión nueva. Se está descargando…');
      } catch { toast('No se puede comprobar sin internet'); }
    };
  }).catch((err) => console.error(err));
  window.addEventListener('hashchange', tryUpdate);
}

/* Aviso de que ha cambiado la versión, entre como entre: a veces el navegador la pone él solo al reabrir. */
if (isUpdated) toast('App actualizada a la última versión', null, 6000);
