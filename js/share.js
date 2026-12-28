import { parseFile, serializeBackup, serializeMatch, fileName, isoDay, uid, teamName } from './model.js';
import { listMatches, loadMatch, saveMatch } from './store.js';
import { confirmSheet, toast } from './ui.js';

/** Abre el menú de compartir del móvil (WhatsApp incluido). Donde no exista, descarga el fichero. */
async function send(name, text, title) {
  // Extensión .txt a propósito: los navegadores no dejan compartir ficheros .json.
  const file = new File([text], name, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(`Descargado: ${name}`);
}

export const shareMatch = (m) => send(fileName(m), serializeMatch(m), `${teamName(m, 0)} - ${teamName(m, 1)}`);
export const shareBackup = () => send(`wasp-copia-${isoDay(Date.now())}.txt`, serializeBackup(listMatches()), 'Copia de WASP Estadísticas');

/** Importa el fichero elegido. `done(partido)` recibe el último guardado. */
export async function importFile(file, done) {
  let list;
  try {
    if (file.size > 20e6) throw new Error('El fichero es demasiado grande para ser un partido.');
    list = parseFile(await file.text());
  } catch (err) {
    toast(err.message);
    return;
  }
  const put = (items) => {
    const saved = items.filter(saveMatch);
    if (saved.length !== items.length) return;
    toast(saved.length === 1 ? 'Partido importado' : `${saved.length} partidos importados`);
    done(saved.length === 1 ? saved[0] : null);
  };
  const repeated = list.filter((m) => loadMatch(m.id));
  if (!list.length) toast('La copia no tiene ningún partido.');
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
