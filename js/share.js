import { parseFile, serializeBackup, serializeMatch, fileName, isoDay, rawTeams, uid, teamName } from './model.js';
import { listMatches, listTeams, loadMatch, loadTeam, saveMatch, saveTeam } from './store.js';
import { normalizeTeam } from './squad.js';
import { isPristineDemo, unusedDemoTeams } from './demo.js';
import { confirmSheet, icon, sheet, toast } from './ui.js';

function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(`Guardado en Descargas: ${file.name}`);
}

/**
 * Deja elegir entre el menú de compartir del sistema (WhatsApp incluido) y guardar el fichero.
 * En un ordenador el menú del sistema puede abrirse y no ofrecer ninguna forma de guardarlo.
 */
function send(name, text, title) {
  // Extensión .txt a propósito: los navegadores no dejan compartir ficheros .json.
  const file = new File([text], name, { type: 'text/plain' });
  if (!navigator.canShare?.({ files: [file] })) { download(file); return; }
  const s = sheet({
    title: 'Compartir',
    render: () => `<div class="menu">
      <button type="button" data-act="share">${icon('share-network')}Enviar por WhatsApp u otra app</button>
      <button type="button" data-act="download">${icon('download-simple')}Guardar el fichero en este dispositivo</button></div>
      <p class="hint">Para verlo en otro dispositivo, pásale el fichero y ábrelo allí con «Importar partido».</p>`,
    act: async (action) => {
      s.close();
      if (action === 'download') { download(file); return; }
      try {
        await navigator.share({ files: [file], title });
      } catch (err) {
        if (err.name !== 'AbortError') download(file);
      }
    },
  });
}

export const shareMatch = (m) => send(fileName(m), serializeMatch(m), `${teamName(m, 0)} - ${teamName(m, 1)}`);
export function shareBackup() {
  // El ejemplo sin cambios ya viene con la app: no hace falta copiarlo.
  const matches = listMatches().filter((m) => !isPristineDemo(m));
  const all = listTeams();
  const skip = unusedDemoTeams(all, matches);
  send(`wasp-copia-${isoDay(Date.now())}.txt`, serializeBackup(matches, all.filter((t) => !skip.includes(t))), 'Copia de WASP Estadísticas');
}

/** Importa el fichero elegido. `done(partido)` recibe el último guardado. */
export async function importFile(file, done) {
  let list;
  let teams;
  try {
    if (file.size > 20e6) throw new Error('El fichero es demasiado grande para ser un partido.');
    const text = await file.text();
    list = parseFile(text);
    teams = rawTeams(text).map(normalizeTeam).filter(Boolean);
  } catch (err) {
    toast(err.message);
    return;
  }
  const put = (items) => {
    const saved = items.filter(saveMatch);
    if (saved.length !== items.length) return;
    // De un equipo que ya está aquí se queda la versión más reciente.
    for (const t of teams) if ((loadTeam(t.id)?.updatedAt ?? -1) < t.updatedAt) saveTeam(t, false);
    toast(saved.length === 1 ? 'Partido importado' : saved.length ? `${saved.length} partidos importados` : 'Equipos importados');
    done(saved.length === 1 ? saved[0] : null);
  };
  const repeated = list.filter((m) => { const mine = loadMatch(m.id); return mine && !isPristineDemo(mine); });
  if (!list.length && !teams.length) toast('La copia no tiene ningún partido.');
  else if (!repeated.length) put(list);
  else {
    confirmSheet({
      title: 'Ya lo tienes guardado',
      text: list.length === 1
        ? 'Este partido ya está en tu app. Puedes sustituir el tuyo por el del fichero o quedarte con los dos.'
        : `${repeated.length} de estos ${list.length} partidos ya están en tu app. Puedes sustituirlos por los del fichero o quedarte con los dos.`,
      ok: 'Sustituir',
      run: () => put(list),
      other: { label: 'Guardar los dos', run: () => put(list.map((m) => (repeated.includes(m) ? { ...m, id: uid() } : m))) },
    });
  }
}
