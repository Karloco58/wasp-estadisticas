// Escribe en sw.js la lista de ficheros y una huella de su contenido.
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
for (const f of files) hash.update(f).update(readFileSync(root + f));
export const header = `const VERSION = '${hash.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(['./', ...files])};\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sw = readFileSync(`${root}sw.js`, 'utf8');
  writeFileSync(`${root}sw.js`, sw.replace(/const VERSION = .*\nconst FILES = .*\n/, () => header));
}
