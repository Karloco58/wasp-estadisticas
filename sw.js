// Guarda la app entera en el dispositivo para que funcione sin internet.
// Las dos líneas siguientes las genera tools/build-sw.mjs.
const VERSION = '9214337dad8f';
const FILES = ["./","index.html","manifest.webmanifest","css/app.css","css/report.css","css/skin.css","js/app.js","js/awake.js","js/coach.js","js/demo-season.js","js/demo-training.js","js/demo.js","js/edit.js","js/home.js","js/icons.js","js/live.js","js/model.js","js/pair.js","js/parts.js","js/pdf.js","js/pool.js","js/power.js","js/report-view.js","js/report.js","js/roster.js","js/rules.js","js/share.js","js/shootout.js","js/squad.js","js/stats.js","js/store.js","js/summary.js","js/tables.js","js/team.js","js/theme.js","js/training.js","js/ui.js","js/version.js","js/xlsx.js","fonts/barlow-400.ttf","fonts/barlow-500.ttf","fonts/barlow-600.ttf","fonts/barlow-latin-400-normal.woff2","fonts/barlow-latin-500-normal.woff2","fonts/barlow-latin-600-normal.woff2","fonts/oxanium-600.ttf","fonts/oxanium-700.ttf","fonts/oxanium-800.ttf","fonts/oxanium-latin-600-normal.woff2","fonts/oxanium-latin-700-normal.woff2","fonts/oxanium-latin-800-normal.woff2","img/apple-touch-icon.png","img/avispa.png","img/favicon-32.png","img/icono-192.png","img/icono-512.png","img/icono-maskable-512.png","img/wasp-completo.png"];
const CACHE = `wasp-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('wasp-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// La versión nueva espera a que js/app.js dé paso (en el inicio): nunca cambia a mitad de partido.
self.addEventListener('message', (e) => { if (e.data === 'actualizar') self.skipWaiting(); });
// Fichero que llega por el menú de compartir del móvil: se guarda y lo abre js/app.js.
async function receive(request) {
  const box = await caches.open('recibido');
  await box.delete('fichero');
  const file = (await request.formData()).get('fichero');
  // Un vídeo o algo enorme compartido por error no se copia entero.
  if (file instanceof File && file.size && file.size <= 20e6) await box.put('fichero', new Response(file));
  return Response.redirect('./?recibido=1', 303);
}
self.addEventListener('fetch', (e) => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname.endsWith('/recibir')) {
    e.respondWith(receive(e.request).catch(() => Response.redirect('./?recibido=1', 303)));
    return;
  }
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    // El manifiesto, siempre el último si hay internet: al instalar, el móvil copia lo que diga.
    if (hit && e.request.url.endsWith('.webmanifest')) {
      try { const fresh = await fetch(e.request); return fresh.ok ? fresh : hit; } catch { return hit; }
    }
    if (hit) return hit;
    try { return await fetch(e.request); } catch (err) {
      if (e.request.mode === 'navigate') return c.match('./');
      throw err;
    }
  }));
});
