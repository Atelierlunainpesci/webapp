# Atelier Luna in Pesci — V3.1 (15 dicembre 2026)

Pacchetto pronto da pubblicare, **non pubblicato** da Muse. Base: V3
(Continua rimossa, bandiere IT/EN, descrizione Isabella da Instagram,
Google Form preventivo da bio IG in `assets/js/config.js`). Colori e
stack invariati, salvo micro-fix contrasto/theme. Nessun dato inventato.

## 1. Dead tap dopo cambio lingua/cache — causa probabile e contromisure

Sintomo live mobile: in inglese, tap su IT, bottom nav, logo, toggle
Android e lightbox senza effetto anche dopo reload; URL con
cache-busting ha ripristinato tutto.

Evidenza dal codice V3:

- Il service worker V3 era network-first, ma HTML/JS/CSS non erano
  versionati: una pubblicazione poteva lasciare in cache/PWA un mix
  HTML vecchio + JS nuovo (o viceversa). In quel mix i selettori e gli
  handler non coincidono più (es. vecchie bandiere vs nuovi
  `data-language`, dialog/lightbox con classi diverse).
- `initializeSite()` in `site.js` eseguiva tutti i setup in sequenza
  senza isolamento: un errore in un setup (galleria/Drive, contatti,
  installa) poteva impedire i setup successivi (lightbox, toggle
  installa, floating).
- `site.js` usava `I18N.t` direttamente: con `i18n.js` stale o fallito,
  la configurazione contatti/gallerie poteva rompersi.
- Un `dialog` lightbox rimasto aperto ma invisibile (CSS/HTML di
  versioni diverse) intercetta tutti i tap della pagina: spiega dead
  tap su nav/logo/bandiere insieme, e perché il cache-busting (nuova
  pagina coerente) risolveva.

Contromisure V3.1:

- Cache SW nuova `luna-v7-2026-12-15-v3-1`, diversa da `luna-v6`;
  `skipWaiting` + `clients.claim`, pulizia cache vecchie, navigation
  preload, network-first `no-store` per navigazioni e asset di prima
  parte, timeout 8–10s con fallback cache offline.
- Asset versionati in HTML/manifest (`?v=3.1.0` su CSS/JS/icone/
  manifest): HTML e JS di una versione viaggiano insieme.
- Reload controllato una sola volta su `controllerchange` quando un
  nuovo worker prende il controllo di una pagina già controllata
  (guardia sessione per versione, mai con lightbox aperta, niente loop).
- Init isolato: ogni feature in try/catch, interazioni critiche prima
  (contatti, indietro, lightbox, floating, copia, installa, SW), poi
  foto home e gallerie. Un errore Drive/galleria/manifest non blocca
  navigazione, lingua, lightbox o toggle.
- Traduttore difensivo `safeT` in `site.js`; `applyTranslations`
  isola ogni elemento/attributo; handler lingua delegato registrato
  prima della prima traduzione.
- `[hidden]` e `dialog:not([open])` con `display:none !important`:
  nessun overlay invisibile può intercettare i tap.
- Link di navigazione restano normali `href`: funzionano anche se JS
  fallisce parzialmente o del tutto.

Limite: lo scenario cache mista reale della PWA di Andrea non è
riproducibile in locale; in locale la pagina resta navigabile con controller attivo; una cache
`luna-v6` creata artificialmente dopo l'attivazione di v7 resta fino
alla prossima attivazione del worker, che è quando la pulizia avviene
(nel passaggio reale v6→v7 la pulizia scatta all'activate di v7).

## 2. Immagini Drive intermittenti — fallback per immagine

Prima: se una preview Drive falliva o restava appesa, il container
veniva rimosso o restava un box vuoto oliva senza caption/alt visibili.

Ora, per ogni immagine galleria:

- catena sorgenti Drive (thumbnail, lh3, thumbnail Google) con timeout
  8s per sorgente e un retry dell'intera catena;
- poi fallback locale `foto/<cartella>/<n>.jpeg` (ciclo 1–6);
- poi placeholder locale dignitoso (luna su gradiente brand) con
  figura e caption sempre visibili, classe `is-unavailable`,
  `data-source` per diagnosi (`drive-or-local` / `placeholder`,
  galleria `drive` / `mixed` / `local-fallback`);
- skeleton con aspect-ratio fisso invariati, lazy loading invariato;
- `image-orientation: from-image` su tutte le immagini (foto Home
  ruotata di lato da EXIF Drive).

Rischio residuo: l'affidabilità Drive resta fuori dal nostro controllo
(errori Google 500 osservati live). Opzione consigliata quando Isabella
fornisce le foto reali definitive: self-host nel repo (`foto/…`),
eliminando la dipendenza Drive per le gallerie. Non sono state
inventate foto.

## 3. Floating mobile compatto

- Mobile: pill scura compatta a destra (icona ✉ + "Info", max 132px),
  distinta dalle CTA rosa di pagina, sopra bottom nav con safe-area;
  si nasconde scorrendo in giù, riappare in su/in cima/a fine pagina.
- Desktop: label completa "Richiedi informazioni" in basso a destra.
- `aria-label` completo IT/EN in entrambi i casi.

## 4. PWA standalone, navigazione, safe-area

- "← Indietro" in pagina su Commissioni, Dal vivo, Installa: usa la
  history solo se si arriva da questo sito, altrimenti fallback href
  a Idee (Commissioni/Dal vivo) o Home (Installa); funziona senza JS.
- Bottom nav: Commissioni/Dal vivo stato genitore distinto (linea oro,
  `aria-current="true"`, non falso corrente); Installa senza falso
  corrente in bottom nav.
- Safe-area inset per bottom nav, floating e scroll padding.

## 5. Contrasto e header

- Nuove variabili `--accent-strong` e `--ochre-ink` (palette invariata,
  toni più scuri per testo): sottotitoli intro Commissioni/Dal vivo,
  label attiva bottom/top nav, numeri passi, back link, feedback copia.
- `scroll-margin-top`/`scroll-padding-top` con safe-area: titoli non
  finiscono sotto header sticky.

## 6. Conversione/fiducia

- CTA preventivo Google Form anche a fine Opere (già presente in
  Contatti, Commissioni, Dal vivo, Idee, Home e footer, senza
  duplicazioni confuse).
- Idee: niente immagini card aggiunte — l'unica foto reale locale
  (`foto/home/chi-sono.jpeg`) è già usata in Home/Contatti e le altre
  locali sono placeholder astratti; meglio nessuna foto che placeholder
  nuovi. Da rivedere con foto reali di Isabella.

## 7. Rifiniture

- Footer: tap target link ≥44px, wrap mobile ordinato.
- Copia email/handle: feedback "Email copiata!"/"Handle copiato!"
  (IT/EN) accanto al pulsante giusto, `aria-live`, durata 4,5s.
- Lightbox: contatore foto (es. "2 di 6" / "2 of 6"), chiusura che
  ripristina scroll esatto e focus sul thumbnail, swipe touch.
- Theme/background PWA allineati a crema/brand: theme light `#F7F0E6`,
  dark `#332A26`, manifest background `#F7F0E6`, theme `#883D37`
  (via oro `#AF7C30`). Icona maskable verificata: contenuto entro la
  safe zone, asset invariato.
- Pagina Installa: anteprima icona + nome app "Luna in Pesci", nota
  browser in-app Instagram/WhatsApp (aprire in Safari/Chrome se
  Condividi è diverso), IT/EN.

## Cosa resta da Isabella (non inventato)

Placeholder Dal vivo/Illustrazioni e caption generiche restano finché
Isabella non fornisce foto reali, titoli e tecniche. Prezzi, formati,
tempi, processo dettagliato, FAQ e testimonianze restano da chiedere
(vedi `PROPOSTA.md`).

## Verifiche

- Test automatici: `node --test tests/site.test.js` (vedi report di
  consegna per il conteggio finale).
- Chromium locale desktop 1920/1280 e mobile 390/540, tutte le pagine,
  con Drive bloccato per simulare il guasto: bandiere IT/EN e
  persistenza, bottom nav, toggle Android, lightbox
  contatore/avanti/chiusura con ripristino scroll, copia email/handle (in headless la clipboard è negata: feedback di
  fallback accanto al pulsante giusto), floating compatto, overflow
  orizzontale 0 su tutte le pagine a 540px.
- Limiti: PWA installata di Andrea e Drive reale non verificabili in
  locale; font Google/Drive possono non caricarsi nell'ambiente locale.

## Dopo la pubblicazione — verifica Andrea nella PWA scaricata

1. Chiudi completamente l'app PWA e riaprila (se serve, due volte: la
   prima può attivare il nuovo service worker e ricaricare una volta).
2. Tocca EN poi IT: lingua cambia subito e resta cambiando pagina.
3. Tocca bottom nav, logo, Indietro su Commissioni/Dal vivo/Installa.
4. Apri Opere e Dal vivo: foto reali o, se Drive è giù, placeholder
   con caption — mai box vuoti muti.
5. Scorri: floating compatto "Info" che si nasconde in giù e riappare
   in su; a fine Opere/Commissioni/Dal vivo CTA preventivo visibile.
