import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { impronta } from '../strumenti/versione.js';
import { prossime, oraLocale, tempo, icona } from '../meteo.js';
const leggi = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('sw.js ha la versione dei file attuali (altrimenti: npm run versione)', () => {
  const { scritta, giusta } = impronta(); assert.equal(scritta, giusta);
  const { version } = JSON.parse(leggi('package.json'));
  for (const f of ['versione.js', 'sw.js']) assert.ok(leggi(f).includes(`const NUMERO = '${version}'`), f);
});
test('ogni file che la pagina carica e\' conservato per l\'uso senza rete', () => {
  const { file } = impronta(), usati = new Set();
  for (const m of leggi('index.html').matchAll(/(?:src|href)="((?!https)[\w./-]+)"/g)) usati.add(m[1]);
  for (const m of leggi('stile.css').matchAll(/url\((font\/[^)]+)\)/g)) usati.add(m[1]);
  for (const f of ['app.js', 'globo.js', 'vista-tempio.js', 'tempio.js']) {
    for (const m of leggi(f).matchAll(/(?:from |import\()'\.\/([^']+)'/g)) usati.add(m[1]);
    for (const m of leggi(f).matchAll(/'((?:data|img)\/[^']+)'/g)) usati.add(m[1]);
  }
  usati.delete('icone/icona-180.png'); // solo per iPhone, all'installazione
  assert.ok(usati.size > 18); for (const f of usati) assert.ok(file.includes(f), f);
});
test('ore e giorni partono da adesso nel fuso del luogo, anche a cavallo della mezzanotte', () => {
  const ms = Date.parse('2026-12-27T14:30Z'), tz = 'Asia/Tokyo'; // a Tokyo sono le 23:30
  assert.equal(oraLocale(ms, tz), '2026-12-27T23:30');
  const giorni = ['27', '28', '29', '30', '31'].map(g => `2026-12-${g}`), ore = giorni.flatMap(g => Array.from({ length: 24 }, (_, h) => `${g}T${String(h).padStart(2, '0')}:00`));
  const p = { tz, hourly: { time: ore, temperature_2m: ore.map((_, i) => i), weather_code: ore.map(() => 0), precipitation_probability: ore.map(() => 0), is_day: ore.map(() => 1) },
    daily: { time: giorni, weather_code: [0, 1, 2, 3, 0], temperature_2m_min: [1, 2, 3, 4, 5], temperature_2m_max: [6, 7, 8, 9, 10], precipitation_probability_max: [0, 0, 0, 0, 0] } };
  const v = prossime(p, ms);
  assert.deepEqual(v.ore.map(x => x.t), ['00:00', '03:00', '06:00', '09:00', '12:00']); assert.equal(v.ore[0].gradi, 24);
  assert.equal(v.giorni[0].t, '2026-12-28'); assert.deepEqual(v.oggi, { min: 1, max: 6 });
  assert.equal(prossime(p, Date.parse('2027-02-01T00:00Z')).ore.length, 0); // previsioni scadute: niente
});
test('ogni codice meteo WMO ha una descrizione e un disegno', () => {
  for (const c of [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 97, 99]) {
    const t = tempo(c); assert.notEqual(t.testo, 'Dato non disponibile', String(c)); assert.match(icona(t.segno, false), /^<svg/);
  }
});
