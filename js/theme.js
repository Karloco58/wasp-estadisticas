// Modo claro u oscuro, recordado en este dispositivo.
const KEY = 'wasp:modo';
const BAR = { dark: '#06151c', light: '#dfe9ec' };

export const getTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

function apply(mode) {
  document.documentElement.dataset.theme = mode;
  document.querySelector('meta[name="theme-color"]').content = BAR[mode];
}

export function loadTheme() {
  let mode = null;
  try { mode = localStorage.getItem(KEY); } catch (err) { console.error(err); }
  apply(mode === 'light' ? 'light' : 'dark');
}

export function setTheme(mode) {
  apply(mode);
  try { localStorage.setItem(KEY, mode); } catch (err) { console.error(err); }
}
