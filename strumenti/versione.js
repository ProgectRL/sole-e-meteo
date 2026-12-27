// Porta il numero di versione di package.json in versione.js e sw.js, poi calcola l'impronta dei file e la scrive in sw.js.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const qui = f => new URL('../' + f, import.meta.url);
export function impronta() {
  const sw = readFileSync(qui('sw.js'), 'utf8'), h = createHash('sha256');
  const file = [...sw.match(/const FILE = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1] === './' ? 'index.html' : m[1]);
  h.update(sw.replace(/const VERSIONE = '[^']*'/, ''));
  for (const f of file) h.update(f).update(readFileSync(qui(f)));
  return { file, sw, scritta: sw.match(/const VERSIONE = '([^']*)'/)[1], giusta: 'solemeteo-' + h.digest('hex').slice(0, 10) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = JSON.parse(readFileSync(qui('package.json'), 'utf8')).version;
  for (const f of ['versione.js', 'sw.js']) writeFileSync(qui(f), readFileSync(qui(f), 'utf8').replace(/const NUMERO = '[^']*'/, `const NUMERO = '${n}'`));
  const { sw, giusta } = impronta();
  writeFileSync(qui('sw.js'), sw.replace(/const VERSIONE = '[^']*'/, `const VERSIONE = '${giusta}'`)); console.log(n, giusta);
}
