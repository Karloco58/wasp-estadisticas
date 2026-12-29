// Ventana con el informe tal como sale en papel, y botones para enviarlo o guardarlo en PDF.
import { playerReport, squadReport, squadSheets } from './report.js';
import { pdfFrom } from './pdf.js';
import { workbook } from './xlsx.js';
import { download, pass, sendFile } from './share.js';
import { isoDay, slug } from './model.js';
import { icon, sheet, toast } from './ui.js';

const WIDTH = 794; // ancho de un A4 en pantalla

function open(pages, { title, name }) {
  if (!pages.length) { toast('Aún no hay acciones apuntadas en los partidos elegidos.'); return; }
  const canShare = Boolean(navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] }));
  let file = null;
  let closed = false;
  const s = sheet({
    title,
    wide: true,
    onClose: () => { closed = true; },
    render: () => `<div class="row report-acts">${canShare ? `<button type="button" class="primary" data-act="share" disabled>${icon('share-network')}Enviar PDF</button>` : ''}
      <button type="button" class="${canShare ? 'ghost' : 'primary'}" data-act="save" disabled>${icon('download-simple')}Guardar PDF</button><span class="hint" role="status">Preparando…</span></div>
      <div class="report-box"><iframe title="Vista previa del informe" tabindex="-1"></iframe></div>`,
    act: (act) => { if (!file) return; if (act === 'share') pass(file, title); if (act === 'save') download(file); },
  });
  const frame = s.el.querySelector('iframe');
  const box = s.el.querySelector('.report-box');
  const status = s.el.querySelector('[role=status]');
  const place = () => {
    const doc = frame.contentDocument;
    if (!doc?.body) return;
    const k = box.clientWidth / WIDTH;
    const h = doc.body.scrollHeight;
    frame.style.height = `${h}px`;
    frame.style.transform = `scale(${k})`;
    box.style.height = `${h * k}px`;
  };
  frame.addEventListener('load', async () => {
    try {
      const doc = frame.contentDocument;
      await Promise.all(['500 10px Barlow', '400 10px Barlow', '600 10px Barlow', '600 10px Oxanium', '700 10px Oxanium', '800 10px Oxanium'].map((f) => doc.fonts.load(f)));
      await Promise.all([...doc.images].map((i) => i.decode()));
      place();
      const sheets = [...doc.querySelectorAll('.pg')];
      const blob = await pdfFrom(sheets, title, async (done) => {
        if (closed) throw new Error('cerrado');
        if (sheets.length > 2) status.textContent = `Preparando… ${done} de ${sheets.length} páginas`;
        await new Promise((ok) => setTimeout(ok)); // deja respirar a la pantalla
      });
      file = new File([blob], `${name}.pdf`, { type: 'application/pdf' });
      status.textContent = `${sheets.length} páginas`;
      s.el.querySelectorAll('.report-acts button').forEach((b) => { b.disabled = false; });
    } catch (err) {
      if (closed) return;
      console.error(err);
      status.textContent = 'No se ha podido preparar el PDF. Cierra la app, ábrela y vuelve a probar.';
    }
  }, { once: true });
  frame.srcdoc = `<!doctype html><html lang="es"><head><meta charset="utf-8"><link rel="stylesheet" href="css/report.css"></head><body>${pages.join('')}</body></html>`;
  const watch = new ResizeObserver(place);
  watch.observe(box);
}

export const openPlayerReport = (team, p, sides) => open(playerReport(team, p.id, sides), { title: `Informe de ${p.name}`, name: `informe-${slug(p.name)}-${isoDay(Date.now())}` });
const openSquadReport = (team, sides) => open(squadReport(team, sides), { title: `Informe de ${team.name}`, name: `informe-${slug(team.name)}-${isoDay(Date.now())}` });

/** Elegir entre el PDF de la plantilla y el Excel. */
export function reportMenu(team, sides) {
  const s = sheet({
    title: 'Informes del equipo',
    render: () => `<div class="menu"><button type="button" class="primary" data-act="pdf">${icon('list-bullets')}PDF de toda la plantilla</button>
      <button type="button" data-act="excel">${icon('chart-bar')}Excel con todos los datos</button></div>
      <p class="hint">Salen los partidos elegidos en «Estadísticas». Para el PDF de una sola persona, toca su nombre y luego «Informe PDF».</p>`,
    act: (act) => {
      s.close();
      if (act === 'pdf') { openSquadReport(team, sides); return; }
      const sheets = squadSheets(team, sides);
      if (!sheets[0].rows.length) { toast('Aún no hay acciones apuntadas en los partidos elegidos.'); return; }
      const book = workbook(sheets);
      sendFile(new File([book], `estadisticas-${slug(team.name)}-${isoDay(Date.now())}.xlsx`, { type: book.type }), `Estadísticas de ${team.name}`);
    },
  });
}
