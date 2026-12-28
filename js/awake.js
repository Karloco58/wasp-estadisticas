// Mantiene la pantalla encendida mientras se apunta.
export function stayAwake() {
  let lock = null;
  const ask = async () => {
    if (document.visibilityState !== 'visible' || !navigator.wakeLock) return;
    try { lock = await navigator.wakeLock.request('screen'); } catch { /* sin permiso o batería baja: se sigue igual */ }
  };
  ask();
  document.addEventListener('visibilitychange', ask);
  return () => { document.removeEventListener('visibilitychange', ask); lock?.release(); };
}
