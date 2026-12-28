import { ICONS } from './icons.js';

const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ENT[c]);
export const icon = (name) => `<svg class="ico" viewBox="0 0 256 256" aria-hidden="true">${ICONS[name]}</svg>`;

let toastTimer;
/** Aviso breve abajo. `action` = { label, run } añade un botón. */
export function toast(text, action = null, ms = action ? 5000 : 2600) {
  const box = document.getElementById('toast');
  box.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  box.classList.add('on');
  if (action) box.querySelector('button').onclick = () => { box.classList.remove('on'); action.run(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('on'), ms);
}

/**
 * Ventana. `render()` devuelve el contenido y `act(nombre, elemento, evento)` atiende los botones
 * con data-act. Se cierra con la X, con Escape o tocando fuera.
 */
export function sheet({ title, render, act = () => {}, change = () => {}, onClose = () => {}, wide = false }) {
  const d = document.createElement('dialog');
  d.className = wide ? 'sheet wide' : 'sheet';
  d.setAttribute('aria-label', title);
  const paint = () => {
    const top = d.querySelector('.sheet-body')?.scrollTop || 0;
    d.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="ghost sq" data-act="close" aria-label="Cerrar">${icon('x')}</button></header><div class="sheet-body">${render()}</div>`;
    d.querySelector('.sheet-body').scrollTop = top;
  };
  const close = () => d.close();
  d.addEventListener('click', (e) => {
    if (e.target === d) return close();
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'close') close();
    else act(b.dataset.act, b, e);
  });
  d.addEventListener('change', (e) => change(e.target));
  d.addEventListener('close', () => { d.remove(); onClose(); });
  paint();
  document.body.append(d);
  d.showModal();
  return { el: d, close, paint };
}

export function confirmSheet({ title, text, ok, run, other }) {
  const s = sheet({
    title,
    render: () => `<p>${esc(text)}</p><div class="row end">
      <button type="button" class="ghost" data-act="close">Cancelar</button>
      ${other ? `<button type="button" class="ghost" data-act="other">${esc(other.label)}</button>` : ''}
      <button type="button" class="primary" data-act="ok">${esc(ok)}</button></div>`,
    act: (name) => { s.close(); (name === 'ok' ? run : other.run)(); },
  });
}
