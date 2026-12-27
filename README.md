# Sole e meteo

Schermata per un tablet sempre acceso, con tre riquadri legati a un solo luogo:

- **Globo**: la rappresentazione 3D di [Globo terrestre](https://github.com/ProgectRL/globo-terrestre), centrata sul luogo, con giorno e notte, asse, eclittica e Luna all'ora attuale.
- **Tempio solare**: la scena 3D di [Tempio solare](https://github.com/ProgectRL/tempio-solare), con le ombre dell'ora attuale. È disegnata per i luoghi fra l'equatore e 60° nord.
- **Previsioni**: temperatura e tempo di adesso, prossime ore e prossimi giorni.

L'unica scelta è il luogo: si tocca il nome nel riquadro delle previsioni e si cerca un comune o una città. La scelta resta salvata sul tablet.

## Sul tablet

Aprila in Chrome, poi menu e «Aggiungi a schermata Home»: dall'icona parte a tutto schermo. L'app chiede al sistema di tenere acceso lo schermo; se si spegne lo stesso, togli il risparmio energetico o allunga lo spegnimento nelle impostazioni.

Globo e tempio si girano e si ingrandiscono con le dita; dopo un minuto senza tocchi tornano da soli al loro posto. Senza rete continuano a funzionare, e le previsioni mostrano l'ultimo aggiornamento.

## Pubblicare su GitHub Pages

Settings → Pages → Deploy from a branch → `main`, cartella `/ (root)`.

## Modifiche

Nessuna compilazione. Per provarla: `python3 -m http.server 8000`, poi `http://localhost:8000`. Prove: `npm test` (Node 20 o successivo).

Dopo ogni modifica lancia `npm run versione`: aggiorna l'impronta in `sw.js`, da cui il tablet capisce che c'è una versione nuova e si ricarica.

| File | Contenuto |
|---|---|
| `app.js` | luogo, orologio, previsioni, ritmo degli aggiornamenti |
| `meteo.js` | richieste a Open-Meteo, descrizioni e icone |
| `globo.js` | il globo senza comandi |
| `vista-tempio.js` | la scena del tempio senza comandi |
| `sole.js`, `tempio.js` | gli stessi file di Tempio solare (cambia solo come trovano three.js) |
| `data/`, `img/`, `vendor/`, `lib/`, `font/` | dati, immagini e librerie delle due app |

## Fonti e licenze

- Previsioni: [Open-Meteo](https://open-meteo.com/), CC BY 4.0, gratuito per uso non commerciale. Riceve le coordinate del luogo scelto, arrotondate a circa 1 km. Ricerca dei luoghi: Open-Meteo con dati [GeoNames](https://www.geonames.org/).
- Globo: Natural Earth e NOAA ETOPO1 (dominio pubblico); Luna dal [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) della NASA; globe.gl (MIT), d3 e topojson (ISC).
- Tempio: three.js (MIT). Caratteri Marcellus e Figtree (SIL OFL 1.1).
