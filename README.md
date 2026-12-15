# Atelier Luna in Pesci

## Cosa modificare
- `assets/js/config.js`: link Instagram, numero WhatsApp (con prefisso, senza +), email, Google Form preventivo (`googleFormUrl`, unico punto da cambiare per sostituire il modulo), Buy me a Coffee e impostazioni Drive (`drive.apiKey` e `drive.folderId`).
- Testi: `assets/js/i18n.js` contiene solo italiano (V3.2, nessun selettore lingua). L'italiano è anche il contenuto statico iniziale nelle pagine.
- La pagina di diagnostica Drive (`view/drive-test.html`) non è inclusa in questa copia: era uno strumento interno, non va pubblicata.
- Foto: nessuna descrizione visibile sotto le immagini; restano alt concisi per accessibilità.
- Tema: segue la preferenza del dispositivo. In locale puoi forzarlo aggiungendo `?theme=dark` oppure `?theme=white` (anche `?theme=light`) all'indirizzo; la scelta resta attiva navigando tra le pagine. Rimuovi il parametro per tornare alla preferenza del dispositivo. Il test non è attivo sul sito pubblicato.
- Foto home locale di ripiego: `foto/home/chi-sono.jpeg` (sono accettati anche .jpg, .png e .webp). Portfolio e gallerie usano le cartelle sotto `foto/`. Per aggiornare le foto da Drive senza modificare il codice, segui la sezione [Foto da Google Drive](#foto-da-google-drive-facoltativo).

## Struttura
- `view/`: pagine interne del sito (`opere.html`, `explore-ideas.html` indice Idee, `commissioni.html`, `dal-vivo.html`, `contatti.html`, `installa.html`).
- Navigazione: su mobile/tablet barra fissa in basso (Home, Opere, Idee, Contatti) con pulsanti flottanti «Richiedi informazioni» e «Contattami»; su desktop menu in alto e pulsanti impilati in basso a destra. Vedi `CORREZIONI-V3-2.md` e `FOTO-DRIVE.md`.
- `foto/`: fotografie della home e delle gallerie.
- `assets/css/`, `assets/js/`, `assets/icons/`: fogli di stile, script e icone.
- `manifest.webmanifest` e `sw.js` restano nella radice per mantenere corretti ambito e registrazione della PWA.

## Test
Esegui i test mirati con `node --test tests\site.test.js`.

## Pubblicare
1. Nuovo repository pubblico su GitHub, carica i file (non lo zip).
2. Settings, Pages, Deploy from a branch, main, / (root).
3. `sitemap.xml` e `robots.txt` sono già configurati per `https://atelierlunainpesci.github.io/webapp/`.

## Google
1. Registra il sito su search.google.com/search-console.
2. In Sitemap invia `sitemap.xml`.
3. Metti il link del sito nella bio di Instagram.

## Foto da Google Drive (facoltativo)
1. Crea una cartella Drive condivisa con "Chiunque abbia il link", Visualizzatore. Dentro crea `foto/home`, `foto/commissioni`, `foto/ritrattini` e `foto/editoriali` (illustrazioni nel portfolio).
2. console.cloud.google.com: nuovo progetto, Libreria, abilita "Google Drive API".
3. Credenziali, Crea credenziali, Chiave API. Modificala: Restrizioni applicazione = Siti web, aggiungi `https://atelierlunainpesci.github.io/*`; Restrizioni API = solo Google Drive API.
4. Incolla la chiave in `assets/js/config.js`, campo `drive.apiKey`.

Dopo questa configurazione, chi gestisce le foto può caricarle, sostituirle o rinominarle direttamente nella sottocartella giusta di Drive: non serve modificare il codice né ripubblicare il sito. Il sito rilegge l'elenco quando si apre la pagina (cache di sessione 5 minuti); per le gallerie mostra fino a 12 immagini, in ordine alfabetico/numerico (Home: prime 3 commissioni). Guida completa per Isabella in `FOTO-DRIVE.md`. La foto home preferisce un nome che inizi con `chi-sono`, altrimenti usa la prima immagine.

Sono inclusi i formati immagine riconosciuti da Drive, compresi HEIC: il sito prova a usare l'anteprima generata da Drive, perché i browser non visualizzano direttamente tutti i formati. Per ogni foto Drive deve poter creare un'anteprima. Mantieni i nomi delle sottocartelle come indicati; i nomi dei file invece sono liberi. Se Drive non è raggiungibile, ogni immagine ripiega sulle foto locali di `foto/` e poi su un placeholder con luna: mai box vuoti e nessuna descrizione sotto le foto. Per massima affidabilità, quando le foto reali definitive sono disponibili, valutare il self-host in `foto/` al posto di Drive.

## Installazione come app
Il manifest e il service worker sono nella radice; le icone sono in `assets/icons/`. La guida per gli utenti è in `view/installa.html`.
