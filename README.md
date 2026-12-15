# Atelier Luna in Pesci

## Cosa modificare
- `assets/js/config.js`: link Instagram, numero WhatsApp (con prefisso, senza +), email, Google Form preventivo (`googleFormUrl`, unico punto da cambiare per sostituire il modulo), Buy me a Coffee e impostazioni Drive (`drive.apiKey` e `drive.folderId`).
- Testi e traduzioni: `assets/js/i18n.js`. L'italiano è il contenuto statico iniziale; il selettore nel menu permette di passare all'inglese e salva la preferenza nel browser. Per aggiungere un'etichetta, crea la stessa chiave nei dizionari `it` e `en`, usando il prefisso della pagina (`home.*`, `services.*`, `contact.*`, `install.*`) o `common.*` per i testi condivisi. Applica la chiave in HTML con `data-i18n`, `data-i18n-attr` o `data-i18n-html`.
- La pagina di diagnostica Drive (`view/drive-test.html`) non è inclusa in questa copia: era uno strumento interno, non va pubblicata.
- Didascalie delle opere: modifica le chiavi `portfolio.commissionCaption`, `portfolio.portraitCaption` e `portfolio.illustrationCaption` in entrambi i dizionari di `assets/js/i18n.js`.
- Testi personalizzati: aggiorna le traduzioni corrispondenti in `assets/js/i18n.js`, comprese le versioni inglesi.
- Tema: segue la preferenza del dispositivo. In locale puoi forzarlo aggiungendo `?theme=dark` oppure `?theme=white` (anche `?theme=light`) all'indirizzo; la scelta resta attiva navigando tra le pagine. Rimuovi il parametro per tornare alla preferenza del dispositivo. Il test non è attivo sul sito pubblicato.
- Foto home locale di ripiego: `foto/home/chi-sono.jpeg` (sono accettati anche .jpg, .png e .webp). Portfolio e gallerie usano le cartelle sotto `foto/`. Per aggiornare le foto da Drive senza modificare il codice, segui la sezione [Foto da Google Drive](#foto-da-google-drive-facoltativo).

## Struttura
- `view/`: pagine interne del sito (`opere.html`, `explore-ideas.html` indice Idee, `commissioni.html`, `dal-vivo.html`, `contatti.html`, `installa.html`).
- Navigazione: su mobile/tablet barra fissa in basso (Home, Opere, Idee, Contatti) con CTA flottante «Richiedi informazioni»; su desktop menu in alto e CTA in basso a destra. «Installa l'app» è un link secondario in header desktop e footer (su mobile stretto solo footer, per non tagliare il selettore lingua 🇮🇹 IT / 🇬🇧 EN). Vedi `CORREZIONI-V3-1.md`, `CORREZIONI-V3.md` e `PROPOSTA.md`.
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

Dopo questa configurazione, chi gestisce le foto può caricarle, sostituirle o rinominarle direttamente nella sottocartella giusta di Drive: non serve modificare il codice né ripubblicare il sito. Il sito rilegge l'elenco quando si apre la pagina (cache di sessione 5 minuti); per le gallerie mostra fino a 12 immagini, in ordine alfabetico/numerico. La foto home preferisce un nome che inizi con `chi-sono`, altrimenti usa la prima immagine.

Sono inclusi i formati immagine riconosciuti da Drive, compresi HEIC: il sito prova a usare l'anteprima generata da Drive, perché i browser non visualizzano direttamente tutti i formati. Per ogni foto Drive deve poter creare un'anteprima. Mantieni i nomi delle sottocartelle come indicati; i nomi dei file invece sono liberi. Se Drive non è raggiungibile, ogni immagine ripiega sulle foto locali di `foto/` e poi su un placeholder con caption: mai box vuoti. Per massima affidabilità, quando le foto reali definitive sono disponibili, valutare il self-host in `foto/` al posto di Drive.

## Installazione come app
Il manifest e il service worker sono nella radice; le icone sono in `assets/icons/`. La guida per gli utenti è in `view/installa.html`.
