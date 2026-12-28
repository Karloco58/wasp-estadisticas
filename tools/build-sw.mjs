// Escribe en sw.js la lista de ficheros y una huella de su contenido.
// En js/version.js deja esa huella y la fecha, que la app enseña en el inicio.
// Hay que ejecutarlo antes de publicar: `npm run build`.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = ['index.html', 'manifest.webmanifest'];
for (const dir of ['css', 'js', 'fonts', 'img']) {
  for (const f of readdirSync(root + dir).sort()) if (!f.startsWith('LICENSE')) files.push(`${dir}/${f}`);
}
const hash = createHash('sha256');
for (const f of files) if (f !== 'js/version.js') hash.update(f).update(readFileSync(root + f));
const id = hash.digest('hex').slice(0, 12);
export const header = `const VERSION = '${id}';\nconst FILES = ${JSON.stringify(['./', ...files])};\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sw = readFileSync(`${root}sw.js`, 'utf8');
  // La fecha solo cambia si ha cambiado algo de la app.
  const old = readFileSync(`${root}js/version.js`, 'utf8');
  if (!old.includes(id)) writeFileSync(`${root}js/version.js`, `// Lo escribe tools/build-sw.mjs.\nexport const VERSION = '${id}';\nexport const BUILT = ${Date.now()};\n`);
  writeFileSync(`${root}sw.js`, sw.replace(/const VERSION = .*\nconst FILES = .*\n/, () => header));
}
