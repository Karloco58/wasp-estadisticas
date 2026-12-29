# WASP Estadísticas

App web para tomar estadísticas de waterpolo amateur desde la grada. Se instala desde el navegador, funciona sin internet y guarda los partidos en el propio dispositivo.

## Cómo está hecha

HTML, CSS y JavaScript sin dependencias ni compilación. GitHub Pages puede servir la raíz del repositorio tal cual.

- `js/model.js`: reglas, reloj, estadísticas y formato de los ficheros. No toca la pantalla.
- `js/rules.js`: reglamento amateur o federado de cada partido, cuándo se para y arranca solo el reloj y tanda de penaltis, sin pantalla. `js/shootout.js`: su pantalla.
- `js/power.js`: superioridades deducidas de las expulsiones y el reloj, efectividad por parte y contraataques, sin pantalla.
- `js/live.js`: toma de datos. `js/stats.js`: estadísticas. `js/roster.js`: nombres, gorros y porteros.
- `js/share.js`: compartir, copias e importar. `js/summary.js`: imagen con el resumen del partido.
- `js/squad.js`: equipos guardados y totales por persona. `js/team.js`: página del equipo y fichas.
- `js/report.js`: páginas de los informes y hojas del Excel, sin pantalla. `js/report-view.js`: vista previa y botones. `css/report.css`: su aspecto.
- `js/pdf.js` pasa esas páginas a PDF y `js/xlsx.js` escribe el Excel, los dos sin librerías. Las fuentes `.ttf` son las mismas que las `.woff2`, para meterlas en el PDF.
- `js/training.js`: entrenamientos de porteros, sin pantalla. `js/coach.js`: sus pantallas. No se mezclan con los partidos.
- `js/demo-training.js`: equipo WASP, sus porteros fijos y entrenamientos inventados de ejemplo.
- `css/app.css`: estructura. `css/skin.css`: aspecto, con modo claro y oscuro (`js/theme.js`).
- `js/demo.js`: partidos de ejemplo que salen en cada dispositivo la primera vez. `js/demo-season.js`: lo apuntado en los cinco federados.
- `sw.js`: copia sin conexión.

Cada jugador tiene su propio identificador y el gorro es un dato del partido, para poder seguir a un jugador aunque cambie de número.

## Trabajar en ella

```
npm start       # http://localhost:8080
npm test
npm run build   # obligatorio antes de publicar: actualiza la versión de sw.js
```

Los partidos se comparten como `.txt` con JSON dentro, porque los navegadores no permiten compartir ficheros `.json`.

Tipografías Oxanium y Barlow (OFL) e iconos Phosphor (MIT); licencias en `fonts/` e `img/`. El logo de WASP pertenece a WASP.
