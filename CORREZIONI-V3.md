# Atelier Luna in Pesci — V3 (15 dicembre 2026)

Versione preparata su richiesta di Andrea, **non pubblicata** da qui.
Base: pacchetto correzioni del 14 dicembre 2026. Colori e stack
HTML/CSS/JS su GitHub Pages invariati, IT/EN completo.

## 1. Sezioni "Continua ↓" rimosse

Rimosse tutte e 6 le strisce che sembravano bottoni di scroll:

- Home: 2 (dopo "Chi sono" e dopo "Come posso aiutarti")
- Opere: 2 (tra In atelier / Dal vivo / Illustrazioni)
- Commissioni: 1 (prima della galleria)
- Dal vivo: 1 (prima della galleria)

Rimossi anche CSS `.continua` e chiave i18n `common.continue` IT/EN.
Spaziature ricucite con margini di sezione (`home-sezione`,
`#galleria-commissioni`, `#galleria-dal-vivo`): lo scroll è naturale,
senza vuoti strani. Verifica automatica: test "no Continua scroll
strips remain anywhere in the UI".

## 2. Bandiere / selettore lingua desktop

Evidenza dal codice della versione pubblicata: **non c'erano icone
bandiera**, ma un singolo pulsante testuale "EN" (che diventava "IT")
senza stato attivo visibile. Chi si aspettava una bandiera da cliccare
poteva leggerlo come elemento che non risponde; in più una PWA/cache
vecchia poteva continuare a servire HTML/JS precedenti.

Correzione robusta:

- Selettore esplicito con due pulsanti **🇮🇹 IT** e **🇬🇧 EN** in
  header su tutte le pagine, desktop e mobile.
- Intera area cliccabile: bandiera, codice o resto del pulsante
  (delega click con `closest('[data-language]')`, registrata prima
  della prima applicazione delle traduzioni).
- Lingua attiva evidente: pulsante pieno, `aria-pressed="true"`,
  classe `is-active`; etichette aria "Italiano" / "English".
- Persistenza in `localStorage` (`site-language`) tra pagine e dopo
  ricarica; compatibilità con il vecchio pulsante singolo se una
  cache mista servisse HTML vecchio con JS nuovo.
- Setup traduzioni protetto: un errore in dati strutturati o manifest
  non può più bloccare lingua e pulsanti.
- Header mobile: sotto 560px il link "Installa l'app" in header è
  nascosto (resta nel footer), altrimenti brand + installa + IT/EN
  traboccavano e EN veniva tagliato a destra (verificato a 390px).

## 3. Descrizione artista da Instagram

Fonti: profilo @atelierlunainpesci (nome, bio, link) e post di
presentazione/servizi, recuperati il 15 dicembre 2026. Testo del sito
**sintetizzato e riscritto**, non copiato verbatim.

Fatti usati: Isabella, illustratrice con base a Roma; Luna in Pesci
come sensibilità ed esigenza di creare; indole artistica tenuta a
lungo in un cassetto; scoperta dell'acquerello; ritratti di persone e
legami; foto d'epoca ridipinte a colori; amore per i gatti; invito a
trasformare una foto del cuore in un'opera da conservare; servizi:
commissioni, live-sketching per matrimoni ed eventi, Ritrattini a
portar via, workshop (acquerello per principianti, anche en plein
air, pittura con caffè); commissioni soprattutto ad acquerello su
carta di cotone.

Aggiornato:

- Home: titolo "Ciao, sono Isabella", sottotitolo, 4 paragrafi,
  tag servizi, CTA preventivo + opere, card Workshop aggiunta a
  "Come posso aiutarti" (ora 3 card).
- Idee: intro e card Workshop aggiunte (3 servizi), CTA preventivo.
- Commissioni: intro allineata (foto del cuore, foto d'epoca,
  acquerello su carta di cotone), CTA preventivo.
- Dal vivo: intro live-sketching matrimoni/eventi, nota Ritrattini a
  portar via da foto sul momento/inviata, CTA preventivo.
- Nessun prezzo, formato, tempo, FAQ o testimonianza inventati.
  Età e dettagli familiari non necessari omessi.

## 4. Google Form preventivo

Link confermato da Andrea, stesso della bio Instagram
("Richiedi un preventivo"):

https://docs.google.com/forms/d/e/1FAIpQLSd69t4IfoGlFpQZfy2WStFRyI-GEaBT8ffsSqgIN6HynO9esw/viewform?usp=publish-editor

- Configurazione centrale: `assets/js/config.js`, campo
  `googleFormUrl`. **Per cambiare modulo si sostituisce solo quello**;
  tutti i pulsanti con `data-google-form` lo leggono via `site.js`.
  L'href statico nelle pagine è lo stesso link, come fallback senza JS.
- CTA primaria "Richiedi un preventivo" / "Request a quote":
  card dedicata in Contatti, Home (presentazione), Commissioni,
  Dal vivo, Idee, e link nel footer di ogni pagina.
  Apertura in nuova scheda con `rel="noopener"`.
- WhatsApp, email e Instagram restano alternative in Contatti;
  floating "Richiedi informazioni" invariato e coerente.
- Link discreto Buy me a Coffee in Contatti
  (`buyMeCoffeeUrl` in config), senza rubare scena al preventivo.

## 5. PWA e cache

- Service worker: versione cache `luna-v6-2026-12-15` (era `luna-v5`);
  all'attivazione le cache vecchie vengono cancellate.
- Strategia network-first con revalidazione (`cache: 'no-cache'`):
  online si riceve sempre HTML/JS/CSS fresco, la cache serve solo
  offline. `skipWaiting` + `clients.claim`, messaggio `SKIP_WAITING`.
- Registrazione con `updateViaCache: 'none'` e controllo
  aggiornamenti (`registration.update()`) a ogni visita: una PWA già
  installata deve ricevere la nuova versione alla riapertura/visita
  successiva, senza restare su bandiere vecchie o "Continua".
- Manifest IT/EN verificati: nome "Atelier Luna in Pesci", short name
  "Luna in Pesci", `start_url`/`scope` `./`, `display: standalone`,
  icone 192/512/maskable presenti, descrizione aggiornata ai servizi,
  colori allineati alla palette del sito.
- Limite: l'app PWA già scaricata sul telefono di Andrea non è
  testabile da qui. Dopo la pubblicazione, chiudendo e riaprendo
  l'app (o ricaricando una volta) deve vedere: niente "Continua",
  selettore 🇮🇹 IT / 🇬🇧 EN con lingua attiva piena, titolo
  "Ciao, sono Isabella" e CTA "Richiedi un preventivo". Se restasse
  la vecchia interfaccia, chiudere del tutto l'app e riaprirla;
  in ultima istanza rimuovere e reinstallare dalla pagina Installa.

## 6. Verifiche eseguite in locale

- Test automatici: `node --test tests/site.test.js` → **22/22**
  (inclusi nuovi test: assenza Continua, form/config, descrizione
  Isabella/servizi, bandiere/stato attivo, cache SW/manifest).
- Chromium headless locale, server statico:
  - Desktop 1920×959 e 1280×800, mobile 390×844, tutte le 7 pagine.
  - Click reale sull'icona bandiera EN e sul codice IT in entrambe
    le direzioni: lingua cambia, stato attivo e persistenza tra
    pagine e dopo ricarica verificati a tutte le larghezze.
  - Nessuna striscia "Continua", overflow orizzontale 0,
    CTA form con destinazione corretta ovunque, floating presente
    dove previsto e assente su Contatti/Installa.
  - Lightbox: apertura, avanti e caption verificati; copia email
    con feedback (in headless la clipboard è negata e compare il
    messaggio di fallback, comportamento atteso).
  - Service worker registrato e attivo in locale, scope corretto.
  - Console: solo warning attesi `[Drive] Failed to fetch` perché in
    locale Drive/font Google non sono raggiungibili; gallerie in
    fallback locale. **Foto Drive reali non dichiarate verificate.**
- Screenshot: `atelier-luna-screenshots-v3/` (home desktop/mobile,
  commissioni desktop, contatti mobile). Da essi è emerso e stato
  corretto il taglio di EN nell'header mobile.

## 7. Limiti e prossimi passi

- Da confermare sul dominio vero dopo pubblicazione: foto Drive
  reali in Opere/Dal vivo, font, prompt/installazione PWA e
  aggiornamento dell'app già scaricata.
- Contenuti ancora da chiedere a Isabella: titoli/tecniche opere,
  prezzi, formati, tempi, FAQ, testimonianze (vedi `PROPOSTA.md`).
- Micro-osservazioni UX non applicate in attesa dell'audit browser:
  caption galleria ancora generiche, lightbox senza swipe,
  descrizione lunga in Home da rileggere con Isabella.

## Come pubblicare

Caricare il contenuto dello zip (non lo zip) nel repo GitHub Pages
esistente, sostituendo i file, e attendere il deploy. Poi ricontrollare
live desktop e mobile: niente "Continua", bandiere IT/EN funzionanti,
CTA preventivo verso il Google Form, gallerie Drive e PWA aggiornata.
