import { drawSummary } from './summary.js';
import { parseFile, serializeBackup, serializeMatch, fileName, isoDay, rawTeams, rawTrainings, slug, uid, teamName } from './model.js';
import { listMatches, listTeams, listTrainings, loadMatch, loadTeam, loadTraining, markCopied, saveMatch, saveTeam, saveTraining } from './store.js';
import { normalizeTeam, unlink } from './squad.js';
import { KINDS, normalizeTraining } from './training.js';
import { isPristineDemo, unusedDemoTeams } from './demo.js';
import { icon, sheet, toast } from './ui.js';

export function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(`Guardado en Descargas: ${file.name}`);
}

/** Abre el menú de compartir del sistema; si no se puede, guarda el fichero. `done` avisa de que ha salido. */
export async function pass(file, title, done = () => {}) {
  if (!navigator.canShare?.({ files: [file] })) { download(file); done(); return; }
  try {
    await navigator.share({ files: [file], title });
    done();
  } catch (err) {
    if (err.name !== 'AbortError') { download(file); done(); }
  }
}
// Extensión .txt a propósito: los navegadores no dejan compartir ficheros .json.
const textFile = (name, text) => new File([text], name, { type: 'text/plain' });

/**
 * Deja elegir entre el menú de compartir del sistema (WhatsApp incluido) y guardar el fichero.
 * En un ordenador el menú del sistema puede abrirse y no ofrecer ninguna forma de guardarlo.
 */
export function sendFile(file, title, { hint = '', done = () => {} } = {}) {
  if (!navigator.canShare?.({ files: [file] })) { download(file); done(); return; }
  const s = sheet({
    title: 'Compartir',
    render: () => `<div class="menu">
      <button type="button" data-act="share">${icon('share-network')}Enviar por WhatsApp u otra app</button>
      <button type="button" data-act="download">${icon('download-simple')}Guardar el fichero en este dispositivo</button></div>
      ${hint ? `<p class="hint">${hint}</p>` : ''}`,
    act: (action) => {
      s.close();
      if (action === 'download') { download(file); done(); } else pass(file, title, done);
    },
  });
}

const send = (name, text, title, done) => sendFile(textFile(name, text), title, { hint: 'Para verlo en otro dispositivo, pásale el fichero y ábrelo allí con «Importar».', done });

/** Partido: una imagen con el resumen, para cualquiera, o el fichero, para quien tenga la app. */
export async function shareMatch(m) {
  const title = `${teamName(m, 0)} - ${teamName(m, 1)}`;
  const file = textFile(fileName(m), serializeMatch(m));
  let image = null;
  let preview = '';
  try {
    const canvas = await drawSummary(m);
    preview = canvas.toDataURL('image/jpeg', 0.8);
    image = new File([await new Promise((ok) => canvas.toBlob(ok, 'image/png'))], fileName(m).replace('.txt', '.png'), { type: 'image/png' });
  } catch (err) { console.error(err); }
  const can = Boolean(navigator.canShare?.({ files: [file] }));
  const s = sheet({
    title: 'Compartir partido',
    render: () => `<div class="share">${image ? `<img src="${preview}" alt="Resumen del partido" width="1080" height="1350">` : ''}<div>
      ${image ? `<h3>Imagen con el resumen</h3><p class="hint">Para cualquiera, aunque no tenga la app.</p><div class="menu">
        ${can ? `<button type="button" class="primary" data-act="image">${icon('share-network')}Enviar imagen</button>` : ''}
        <button type="button" data-act="saveimage">${icon('download-simple')}Guardar imagen</button></div>` : ''}
      <h3>Partido completo</h3><p class="hint">Para abrirlo en otro móvil con la app: se pulsa «Importar» y se elige el fichero.</p><div class="menu">
        ${can ? `<button type="button" data-act="file">${icon('share-network')}Enviar fichero</button>` : ''}
        <button type="button" data-act="savefile">${icon('download-simple')}Guardar fichero</button></div></div></div>`,
    act: (action) => {
      s.close();
      if (action === 'image') pass(image, title);
      if (action === 'file') pass(file, title);
      if (action === 'saveimage') download(image);
      if (action === 'savefile') download(file);
    },
  });
}
export const shareTraining = (t) => send(`wasp-entreno-${isoDay(t.createdAt)}-${slug(t.teamName || KINDS[t.kind])}.txt`, JSON.stringify(t), `Entrenamiento: ${KINDS[t.kind].toLowerCase()}`);
export function shareBackup(done = () => {}) {
  const at = Date.now(); // lo que se apunte después ya no va en esta copia
  // El ejemplo sin cambios ya viene con la app: no hace falta copiarlo.
  const matches = listMatches().filter((m) => !isPristineDemo(m));
  const all = listTeams();
  const skip = unusedDemoTeams(all, matches);
  send(`wasp-copia-${isoDay(Date.now())}.txt`, serializeBackup(matches, all.filter((t) => !skip.includes(t) || listTrainings().some((x) => !x.demo && x.team === t.id)), listTrainings().filter((t) => !t.demo)), 'Copia de WASP Estadísticas', () => { markCopied(at); done(); });
}

/** Lo dañado, tal cual está guardado, por si alguien puede rescatarlo. */
export const saveDamaged = (items) => download(textFile(`wasp-sin-abrir-${isoDay(Date.now())}.txt`, JSON.stringify(items)));

/** Mismo contenido, sin mirar el reloj ni la hora en que se guardó. */
const sameMatch = (a, b) => { const [x, y] = [a, b].map((m) => JSON.stringify({ ...m, updatedAt: 0, clock: 0 })); return x === y; };

/** Importa el fichero elegido. `done(partido)` recibe el último guardado. */
export async function importFile(file, done) {
  let list;
  let teams;
  let trainings;
  try {
    if (file.size > 20e6) throw new Error('El fichero es demasiado grande para ser un partido.');
    const text = await file.text();
    list = parseFile(text);
    teams = rawTeams(text).map(normalizeTeam).filter(Boolean);
    const found = rawTrainings(text);
    trainings = found.map(normalizeTraining).filter(Boolean);
    if (found.length && !trainings.length && !list.length) throw new Error('No se puede leer este entrenamiento. Actualiza la app y vuelve a probar.');
  } catch (err) {
    toast(err.message);
    return;
  }
  const hadOwn = listMatches().some((m) => !isPristineDemo(m)) || listTrainings().some((t) => !t.demo);
  const put = (items, undo = null) => {
    const saved = items.filter((m) => saveMatch(m, false));
    if (saved.length !== items.length) return;
    // De un equipo que ya está aquí se queda la versión más reciente.
    for (const t of teams) if ((loadTeam(t.id)?.updatedAt ?? -1) < t.updatedAt) saveTeam(t, false);
    const fresh = trainings.filter((t) => (loadTraining(t.id)?.updatedAt ?? -1) < t.updatedAt);
    fresh.forEach((t) => saveTraining(t, false));
    // Móvil recién estrenado que recupera su copia: no hace falta pedirle otra.
    if (!hadOwn && (list.length > 1 || teams.length || trainings.length > 1)) markCopied();
    const only = !list.length && !teams.length;
    const whole = trainings.length > 0 && !only;
    const text = whole || (list.length > 1 && !saved.length) ? 'Copia importada' : saved.length === 1 ? 'Partido importado' : saved.length ? `${saved.length} partidos importados`
      : !only ? 'Copia importada' : !fresh.length ? 'Ese entrenamiento ya lo tenías al día' : 'Entrenamiento importado';
    done(saved.length === 1 && !whole ? saved[0] : null, list.length ? null : trainings[0], trainings.length);
    // Al cambiar de pantalla se quitan los avisos: este sale después.
    setTimeout(() => toast(text, undo && { label: 'Deshacer', run: undo }), 100);
  };
  if (!list.length && !teams.length && !trainings.length) { toast('La copia está vacía.'); return; }
  const mine = new Map(list.map((m) => [m, loadMatch(m.id)]).filter(([, x]) => x && !isPristineDemo(x)));
  // Un partido que ya está aquí tal cual no se toca.
  const clashes = list.filter((m) => mine.has(m) && !sameMatch(m, mine.get(m)));
  const fresh = list.filter((m) => !mine.has(m));
  if (!clashes.length) {
    if (list.length === 1 && !fresh.length) {
      done(mine.get(list[0]), null, 0);
      setTimeout(() => toast('Este partido ya lo tenías, sin cambios'), 100);
    } else put(fresh);
    return;
  }
  const replace = (items) => {
    const old = items.filter((m) => mine.has(m)).map((m) => mine.get(m));
    put(items, old.length ? () => { old.forEach((m) => saveMatch(m, false)); done(old.length === 1 ? old[0] : null, null, 0); setTimeout(() => toast('Vuelves a tener lo de antes'), 100); } : null);
  };
  const newer = clashes.filter((m) => m.updatedAt > mine.get(m).updatedAt);
  const when = (m) => `${m.events.length} ${m.events.length === 1 ? 'acción' : 'acciones'}, cambiado el ${new Date(m.updatedAt).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
  const one = clashes.length === 1 && list.length === 1 ? clashes[0] : null;
  const s = sheet({
    title: one ? 'Ya tienes este partido' : 'Ya tienes algunos partidos',
    render: () => (one ? `<ul class="versions"><li class="${newer.length ? '' : 'new'}"><b>El tuyo</b> ${when(mine.get(one))}</li><li class="${newer.length ? 'new' : ''}"><b>El del fichero</b> ${when(one)}</li></ul>
        <p>${newer.length ? 'El del fichero es más reciente.' : 'El tuyo es más reciente.'}</p>
        <div class="menu"><button type="button" class="${newer.length ? '' : 'primary'}" data-act="keep">Quedarme con el mío</button>
        <button type="button" class="${newer.length ? 'primary' : ''}" data-act="file">Cambiarlo por el del fichero</button>
        <button type="button" data-act="both">Guardar los dos</button></div>
        <p class="hint">Si guardas los dos, el segundo no cuenta en las estadísticas de los equipos, para no sumar dos veces.</p>`
      : `<p>${clashes.length} de los ${list.length} partidos del fichero ya están en tu app y son distintos. En ${newer.length} es más reciente el del fichero.</p>
        <div class="menu"><button type="button" class="primary" data-act="latest">Quedarme con el más reciente de cada uno</button>
        <button type="button" data-act="keep">Dejar los míos y añadir solo los nuevos</button>
        <button type="button" data-act="file">Poner todos los del fichero</button></div>`),
    act: (name) => {
      s.close();
      if (name === 'keep') { if (one) done(mine.get(one), null, 0); else put(fresh); }
      if (name === 'latest') replace([...fresh, ...newer]);
      if (name === 'file') replace([...fresh, ...clashes]);
      if (name === 'both') { const copy = { ...one, id: uid() }; copy.teams.forEach(unlink); put([copy]); }
    },
  });
}
