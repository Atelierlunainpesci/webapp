# Atelier Luna in Pesci — proposta di versione migliorata

Documento per Andrea e Isabella. Questa è una **copia di lavoro** (`atelier-luna-migliorato`):
lo zip originale non è stato toccato e **nulla è stato pubblicato**. Stack invariato
(HTML/CSS/JS statico per GitHub Pages), colori invariati, i18n IT/EN, tema chiaro/scuro,
PWA, gallerie Google Drive con fallback locale e lightbox conservati.

## Analisi del sito di partenza

- 4 pagine pubbliche: home (Chi sono + tutte e 3 le gallerie), Esplora idee (2 servizi
  chiusi in accordion `<details>`), Contatti, Installa. Navigazione solo via hamburger
  su mobile; due bottoni flottanti generici in basso.
- Problemi trovati:
  - La foto home non caricava dal fallback locale: l'HTML usa `data-photo` ma
    `site.js` leggeva `dataset.foto` (URL `foto/home/undefined.jpeg`). **Corretto.**
  - Al cambio lingua i link WhatsApp/email precompilati restavano nella lingua
    precedente. **Corretto** (`configureContactLinks` ora gira anche su
    `site-language-change`).
  - Senza JavaScript, Instagram puntava a `instagram.com/` generico e WhatsApp alla
    pagina stessa. **Corretti** con href reali (vedi sotto).
  - `view/drive-test.html` + `assets/js/drive-test-i18n.js`: diagnostica pubblica.
    **Rimossi da questa copia** (non vanno in deploy; restano nello zip originale se
    servono per debug).
  - File vuoto `download` e `assets/images/chi-sono.svg` inutilizzato: **rimossi**
    (verificato che nulla li referenziava; `foto/home/chi-sono.svg` resta come
    fallback della foto home).
  - Script orfani `navigation.js`, `gallery.js`, `install.js`: testati dai test
    esistenti ma non caricati dalle pagine (caricano `i18n.js → config.js → site.js`).
    Lasciati intatti: decidere se eliminarli o se `site.js` va spezzato in quei moduli.
  - Alt della foto home diceva «sorride mentre dipinge», la foto mostra l'artista
    dall'alto che dipinge un gatto tra girasoli: **alt corretto** IT/EN.

## Cosa è cambiato

### Navigazione (niente hamburger)
- **Bottom nav fissa** su tutte le pagine pubbliche, 4 voci testuali:
  **Home · Opere · Idee · Contatti**, con `aria-current="page"` sulla pagina corrente.
  Sulle pagine servizio (Commissioni, Dal vivo) la voce **Idee** è evidenziata con
  `aria-current="true"` (sezione corrente, non pagina esatta). Su Installa nessuna
  voce è corrente.
- **Decisione desktop**: da 900px in su la bottom nav sparisce e resta il **menu in
  alto** nell'header (stesse 4 voci), per non duplicare l'ingombro. Su mobile/tablet
  il menu in alto è nascosto e si usa la bottom nav.
- Header semplice: brand + (menu desktop) + link discreto **Installa l'app** +
  selettore lingua testuale **EN/IT** (prima era la bandierina). Burger rimosso da
  HTML, CSS e JS. «Installa l'app» è secondaria: header + footer, non in bottom nav,
  e sparisce in modalità standalone come prima.

### CTA flottante «Richiedi informazioni»
- Pillola fissa in stile Tribe: centrata sopra la bottom nav su mobile/tablet,
  in basso a destra su desktop.
- Visibile su Home, Opere, Idee, Commissioni, Dal vivo; **nascosta su Contatti e
  Installa**.
- Destinazione: `contatti.html` con contesto (`?da=commissioni`, `?da=dal-vivo`, …).
  Da Commissioni/Dal vivo la pagina Contatti mostra una nota di contesto e i
  messaggi WhatsApp/email principali partono già sull'argomento giusto.
- `padding-bottom` del body = bottom nav + CTA + safe-area; `scroll-padding-bottom`
  equivalente: contenuti e focus da tastiera non finiscono sotto le barre.

### Pagine separate (URL esistenti invariati)
- `index.html` — home più snella: hero Chi sono breve, «Continua ↓», 2 card servizio
  (In atelier / Dal vivo), «Continua ↓», anteprima opere (3 immagini, stessa galleria
  Drive/fallback con nuovo `data-limit`) e link a Opere.
- **`view/opere.html` (nuova)** — le 3 gallerie spostate dalla home: In atelier,
  Dal vivo, Illustrazioni, con didascalie, «Continua ↓» tra le sezioni e link alle
  pagine servizio.
- `view/explore-ideas.html` — ora è un **indice Idee**: 2 card sempre visibili che
  linkano le pagine servizio (niente più accordion chiusi come unico accesso).
- **`view/commissioni.html` (nuova)** — «In atelier»: descrizione e processo
  esistenti riorganizzati in 4 passi (conversazione → schizzo → realizzazione →
  tempi/consegna insieme) + galleria commissioni.
- **`view/dal-vivo.html` (nuova)** — «Dal vivo»: live sketching per eventi/matrimoni
  con i testi esistenti + galleria ritrattini.
- `view/contatti.html`, `view/installa.html` — stessi URL, nuova cornice.
- `sitemap.xml` aggiornata con le 7 pagine; cache service worker bumpata (`luna-v5`).
- Pulsanti «Continua ↓» tra le sezioni lunghe (ancore interne, scroll morbido
  disattivato con `prefers-reduced-motion`).

### Contatti
- Email **visibile**: atelierlunainpesci@gmail.com; handle **@atelierlunainpesci**
  visibile; WhatsApp con etichetta «Scrivimi su WhatsApp» (numero **non** mostrato
  in testo; resta solo in `config.js` e negli href `wa.me`, come già era pubblico
  nel config).
- Sezione **«Cosa scrivermi»**: due card (opera in atelier / evento dal vivo) con
  cosa raccontare e bottoni WhatsApp/email con messaggi precompilati specifici.
- Fallback senza JS: href reali per Instagram, email (con oggetto) e WhatsApp.
- Cambio lingua: messaggi precompilati e nota di contesto si aggiornano subito.

### i18n, accessibilità, SEO
- Nuove chiavi IT+EN simmetriche per nav, CTA, pagine nuove, guida contatti
  (parità verificata da test); testo statico italiano come fallback.
- Un solo `h1` per pagina, gerarchia heading coerente; bottoni galleria con
  `aria-label` «Ingrandisci: …»; foto Instagram in Contatti decorativa (`alt=""`,
  il link ha già la sua etichetta); spinner fermi con `prefers-reduced-motion`.
- Title/description/canonical/OG coerenti sulle pagine nuove.

## Struttura

```
index.html                  Home (Chi sono, card servizi, anteprima opere)
view/opere.html             Le mie opere (3 gallerie)
view/explore-ideas.html     Idee (indice: 2 card)
view/commissioni.html       In atelier (processo + galleria)
view/dal-vivo.html          Dal vivo (eventi + galleria)
view/contatti.html          Contatti + guida «Cosa scrivermi»
view/installa.html          Installa l'app (secondaria)
assets/css/style.css        Stili (colori invariati)
assets/js/i18n.js           Testi IT/EN
assets/js/config.js         Instagram, WhatsApp, email, Drive (da verificare, vedi sotto)
assets/js/site.js           Gallerie Drive/fallback, lightbox, contatti, PWA
foto/                       Foto locali di fallback
tests/site.test.js          Test (node --test tests/site.test.js)
```

## Da verificare prima di pubblicare

- **Opere Drive / placeholder**: le foto locali in `foto/commissioni|ritrattini|editoriali`
  sono immagini segnaposto astratte e le didascalie dicono «esempio N». Verificare che
  la cartella Drive collegata in `config.js` contenga le opere vere (sottocartelle
  `foto/home`, `foto/commissioni`, `foto/ritrattini`, `foto/editoriali`) e che la
  chiave API Drive funzioni sul dominio pubblicato: in locale/sandbox Drive non era
  raggiungibile e il sito ha usato correttamente il fallback locale.
- **Testi di prova**: la presentazione in home è marcata «TESTO DI PROVA» nel codice;
  i testi nuovi (passi del processo, guida «Cosa scrivermi», nota eventi) sono
  rielaborazioni dei testi esistenti, da approvare parola per parola.
- **Contatti in `config.js`**: confermare che Instagram, numero WhatsApp ed email
  siano quelli giusti e presidiati.
- Tema scuro e PWA/installazione da provare su telefono vero; i font Google in
  sandbox non caricavano (screenshot con font di fallback).

## Domande per Isabella (dati da non inventare)

1. **Prezzi**: vuoi indicare fasce di prezzo o «a partire da» per commissioni ed eventi?
2. **Formati e tecniche**: misure, supporti, tecniche (acquerello, matita, altro)?
3. **Tempi**: tempi medi di realizzazione e di consegna/spedizione? Consegna a mano dove?
4. **Processo**: i 4 passi descritti sono giusti? C'è un acconto? Revisioni allo schizzo?
5. **Eventi dal vivo**: tipi di evento, durata, quanti ritratti in media, trasferte,
   cosa serve in loco (tavolo, luce, spazio)?
6. **FAQ**: domande che ti fanno sempre (foto di riferimento, ritratti di animali,
   regali, diritti d'uso)?
7. **Testimonianze**: hai recensioni o frasi di clienti da mostrare?
8. **Nome e città**: vuoi presentarti con nome proprio e città/zona di lavoro
   (utile anche per SEO locale)?

## Limiti di questa proposta

- Nessun dato nuovo inventato: prezzi, formati, tempi, FAQ e testimonianze mancano
  finché Isabella non li fornisce.
- Le didascalie opere restano generiche («esempio N») finché non ci sono titoli veri.
- Script orfani (`navigation.js`, `gallery.js`, `install.js`) lasciati: da decidere
  se rimuoverli o usarli per spezzare `site.js`.
- Verifica fatta in locale (server statico + Chromium headless): Drive, font Google
  e installazione PWA reali vanno confermati sul dominio pubblicato.
