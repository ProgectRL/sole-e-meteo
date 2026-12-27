# Sole e meteo

Schermata per un tablet sempre acceso, con tre riquadri legati a un solo luogo:

- **Globo**: la rappresentazione 3D di [Globo terrestre](https://github.com/ProgectRL/globo-terrestre), centrata sul luogo, con giorno e notte, asse, eclittica e Luna all'ora attuale.
- **Tempio solare**: la scena 3D di [Tempio solare](https://github.com/ProgectRL/tempio-solare), con le ombre dell'ora attuale. È disegnata per i luoghi fra l'equatore e 60° nord.
- **Previsioni**: temperatura e tempo di adesso, prossime ore e prossimi giorni. Un figurino, uomo o donna a caso (cambia ogni dieci minuti), è vestito secondo la temperatura percepita e il tempo.

L'unica scelta è il luogo: si tocca il nome nel riquadro delle previsioni e si cerca un comune o una città. La scelta resta salvata sul tablet.

## Sul tablet

Aprila in Chrome e tocca «Installa»: dall'icona parte a tutto schermo. L'app chiede al sistema di tenere acceso lo schermo; se si spegne lo stesso, togli il risparmio energetico o allunga lo spegnimento nelle impostazioni.

Globo e tempio si girano e si ingrandiscono con le dita; dopo un minuto senza tocchi tornano da soli al loro posto. Senza rete continuano a funzionare, e le previsioni mostrano l'ultimo aggiornamento.

## Installazione e aggiornamenti

Al primo accesso l'app propone di installarsi; dopo, il tasto resta nella finestra del luogo, dove c'è anche il numero di versione con «Cerca aggiornamenti». L'app controlla da sola all'avvio e ogni ora: quando trova una versione nuova la scarica e mostra il tasto «Aggiorna».

## Pubblicare su GitHub Pages

Settings → Pages → Deploy from a branch → `main`, cartella `/ (root)`.

## Modifiche

Nessuna compilazione. Per provarla: `python3 -m http.server 8000`, poi `http://localhost:8000`. Prove: `npm test` (Node 20 o successivo).

Per pubblicare una versione nuova: aumenta `version` in `package.json` (è l'unico posto), lancia `npm run versione`, poi `npm test`. Il comando aggiorna `versione.js` e l'impronta in `sw.js`, da cui il tablet capisce che c'è un aggiornamento.

| File | Contenuto |
|---|---|
| `app.js` | luogo, orologio, previsioni, ritmo degli aggiornamenti |
| `meteo.js` | richieste a Open-Meteo, descrizioni e icone |
| `omino.js` | i figurini, disegnati in SVG |
| `globo.js` | il globo senza comandi |
| `vista-tempio.js` | la scena del tempio senza comandi |
| `sole.js`, `tempio.js` | gli stessi file di Tempio solare (cambia solo come trovano three.js) |
| `data/`, `img/`, `vendor/`, `lib/`, `font/` | dati, immagini e librerie delle due app |

## Fonti e licenze

- Previsioni: [Open-Meteo](https://open-meteo.com/), CC BY 4.0, gratuito per uso non commerciale. Riceve le coordinate del luogo scelto, arrotondate a circa 1 km. Ricerca dei luoghi: Open-Meteo con dati [GeoNames](https://www.geonames.org/).
- Globo: Natural Earth e NOAA ETOPO1 (dominio pubblico); Luna dal [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) della NASA; globe.gl (MIT), d3 e topojson (ISC).
- Tempio: three.js (MIT). Caratteri Marcellus e Figtree (SIL OFL 1.1).
