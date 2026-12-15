# Atelier Luna in Pesci — correzioni prioritarie (14 dicembre 2026)

Pacchetto preparato in locale a partire dalla versione migliorata già pubblicata.
**Nulla è stato pubblicato**: sito live e repository non sono stati toccati.
Colori e stack (HTML/CSS/JS su GitHub Pages) invariati. Nessun dato inventato:
prezzi, formati, tempi, processo oltre a quanto già presente, FAQ e testimonianze
restano domande per Isabella (vedi `PROPOSTA.md`).

## Causa dell'incoerenza gallerie / placeholder (mobile vs desktop)

Evidenza dal codice, non un problema di sorgenti diverse:

- La pagina Dal vivo e la sezione Dal vivo in Opere usano **la stessa sorgente**:
  sezione `portraits` → cartella Drive `ritrattini`. Illustrazioni usa
  `editorials` → Drive `editoriali` (o `illustrazioni`). Commissioni usa
  `commissions` → Drive `commissioni`. Mappa in `assets/js/site.js`
  (`galleryDriveFolderNames`), punto di sostituzione commentato nel codice.
- Le foto locali in `foto/commissioni/`, `foto/ritrattini/`, `foto/editoriali/`
  sono **segnaposto astratti** (verificato visivamente): sono il fallback quando
  Drive non risponde.
- Prima, ogni galleria ripeteva in parallelo le stesse richieste Drive
  (cartelle radice → cartella `foto` → file), con timeout di 6 secondi per
  richiesta, nessun retry e cache di soli 30 secondi. Bastava che una richiesta
  andasse in timeout (rete lenta, API lenta) perché **quella** galleria cadesse
  sui placeholder mentre le altre caricavano le foto vere: ecco perché da mobile
  Opere mostrava 15 foto reali e Dal vivo i placeholder, e da desktop in Opere
  solo "In atelier" era reale.

Correzioni applicate:

- Scoperta delle cartelle Drive **condivisa** tra le gallerie della pagina e
  richieste per sezione deduplicate (niente più richieste duplicate in parallelo).
- Timeout portato a 10 secondi con **un retry** automatico (timeout, rete, 5xx).
- Cache elenco foto in sessione: 5 minuti (prima 30 secondi), così Opere e
  Dal vivo restano coerenti navigando.
- Skeleton con aspect-ratio fisso al posto di spinner su spazio vuoto.
- Ogni galleria espone `data-source="drive"` oppure `"local-fallback"` nel DOM,
  utile per diagnosticare dal browser quale sorgente è stata usata.

Limite onesto: in locale Drive e i font Google non erano raggiungibili
(`ERR_TUNNEL_CONNECTION_FAILED` nell'ambiente di test), quindi le verifiche
locali hanno esercitato il fallback placeholder. Il comportamento con le foto
Drive vere va confermato sul dominio vero dopo la pubblicazione.

## Cosa deve fornire Isabella / Andrea per le foto reali

Se su Drive le cartelle sono già popolate e condivise ("Chiunque abbia il link",
Visualizzatore), non serve altro: il sito le legge da solo. Da verificare in
Drive, nella cartella condivisa configurata in `assets/js/config.js`:

| Cartella Drive | Dove compare |
|---|---|
| `foto/ritrattini/` | Pagina Dal vivo + sezione Dal vivo in Opere |
| `foto/editoriali/` (o `illustrazioni/`) | Sezione Illustrazioni in Opere |
| `foto/commissioni/` | Pagina Commissioni + sezione In atelier in Opere + anteprima Home |
| `foto/home/` | Foto "Chi sono" (nome che inizia con `chi-sono`) |

Se invece le foto vere non sono su Drive, servono i file reali (JPG/PNG/WebP,
fino a 12 per galleria) da caricare in quelle cartelle Drive, oppure da mettere
in locale sostituendo i placeholder `foto/<cartella>/1.jpeg … 6.jpeg`.
Titoli/tecniche delle singole opere, se Isabella li vuole in didascalia: oggi le
caption sono neutre ("Opera in atelier", "Ritratto dal vivo", "Illustrazione").

## Correzioni implementate

1. **Gallerie/Drive**: vedi sopra. Rimossi "esempio N" / "example N" da caption
   e alt ovunque; caption neutre IT/EN, alt descrittivo con numero immagine
   (es. "Ritratto dal vivo — immagine 2"). Skeleton aspect-ratio, lazy loading
   mantenuto.
2. **Nomi e navigazione**: la pagina si presenta come **Commissioni**
   (title, H1, card Home/Idee, CTA in Opere, testi contatti e messaggi
   precompilati), con sottotitolo "Opere in atelier, create su misura";
   EN "Commissions". Menu desktop con **Commissioni** e **Dal vivo** aggiunte
   (visibili da 1180px in su, verificate a 1280 e 1920px senza overflow), con
   evidenziazione della pagina stessa. Bottom nav mobile invariata
   (Home/Opere/Idee/Contatti): su Commissioni/Dal vivo "Idee" ha uno stato
   genitore distinto (linea ocra, `aria-current="true"`), non la piena
   evidenziazione di pagina corrente.
3. **Floating mobile**: pill più compatta, allineata a destra, si nasconde
   scorrendo in giù e riappare scorrendo in su, in cima e a fine pagina;
   presente su Home/Opere/Idee/Commissioni/Dal vivo, assente su
   Contatti/Installa, messaggi contestuali intatti. Desktop largo invariato.
4. **Desktop**: passi Commissioni/Installa in due colonne; Idee arricchita con
   sezione "Non sai da dove iniziare?" (card Opere e Contatti, solo contenuti
   già esistenti); paragrafi introduttivi max 68ch.
5. **Lightbox**: frecce precedente/successiva, tastiera (frecce/Esc), caption e
   alt aggiornati, focus su Chiudi all'apertura e ritorno al pulsante alla
   chiusura, aria-label IT/EN. Naviga dentro la stessa galleria.
6. **Footer e contatti**: footer coerente su tutte le pagine con
   atelierlunainpesci@gmail.com, @atelierlunainpesci e Installa l'app.
   In Contatti pulsanti "Copia email" e "Copia @atelierlunainpesci" con
   feedback IT/EN e fallback se la clipboard non è disponibile.
7. **i18n**: ogni stringa nuova/modificata in IT ed EN; dizionari con chiavi
   identiche (test automatico).

## Verifiche eseguite (locale, 14 dicembre 2026)

- Test automatici: `node --test tests/site.test.js` → **17/17 passati**
  (inclusi nuovi test su Commissioni, menu desktop, caption, footer, lightbox,
  copia).
- Browser locale (Chromium headless, server statico locale):
  desktop **1920×959** e **1280px**, mobile **390×844**; tutte e 7 le pagine.
  Overflow orizzontale: **0** ovunque. Menu desktop 6 voci con pagina corrente
  corretta a 1280 e 1920px; bottom nav solo mobile. Floating: presente/assente
  come previsto; su mobile si nasconde scorrendo in giù, riappare in su e a
  fine pagina. Lightbox: apertura, successiva, freccia sinistra da tastiera,
  Esc. Lingua: toggle IT→EN su Dal vivo, persistenza su Contatti. Copia email:
  feedback "Copied!" e clipboard verificata. Footer completo ovunque.
- Console locale: solo errori attesi dell'ambiente — Drive/font non
  raggiungibili (`ERR_TUNNEL_CONNECTION_FAILED`, warning `[Drive] Failed to
  fetch`) e 404 sui file locali `7.jpeg…12.jpeg` inesistenti, che il fallback
  prova perché supporta fino a 12 foto locali (ne esistono 6). Nessun errore
  JavaScript di pagina.
- Screenshot in `atelier-luna-screenshots-v2/` (fuori dallo zip):
  home-mobile, dal-vivo-mobile, dal-vivo-desktop, commissioni-desktop,
  contatti-mobile. Nelle gallerie si vedono i placeholder locali perché Drive
  non era raggiungibile in locale.

## Limiti residui / da confermare sul dominio vero

- Foto Drive reali, font Google e prompt di installazione PWA: non verificabili
  in locale, da confermare su https://atelierlunainpesci.github.io/webapp/
  dopo la pubblicazione, aprendo Opere e Dal vivo e controllando che entrambe
  mostrino le foto vere (in caso contrario, `data-source` sulle gallerie dice
  se è scattato il fallback).
- Se Drive restasse irraggiungibile anche dal dominio vero, le gallerie
  mostrerebbero i placeholder locali: in quel caso servono le foto reali in
  Drive o in `foto/` (vedi sopra) e/o il controllo delle restrizioni della
  chiave API Drive in `assets/js/config.js` (referrer ammessi).
- Caption con titoli/tecniche veri, prezzi, formati, tempi, FAQ, testimonianze:
  in attesa di Isabella, non inventati.

## Come pubblicare (quando Andrea vorrà)

1. Scompattare `atelier-luna-in-pesci-correzioni.zip`.
2. Sostituire il contenuto del repository GitHub Pages con questi file
   (stessa struttura: `index.html`, `view/`, `assets/`, `foto/`, ecc.),
   mantenendo `assets/js/config.js` con la configurazione Drive attuale se
   nel repo fosse diversa.
3. Commit e push sul branch pubblicato da GitHub Pages; attendere il deploy.
4. Verificare sul dominio vero: Opere e Dal vivo con foto reali, menu desktop,
   floating mobile, IT/EN, contatti.
