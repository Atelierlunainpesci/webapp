# V3.2 — 15 dicembre 2026

Pacchetto preparato dopo test live desktop/mobile della V3.1. **Nulla pubblicato da Muse**: live e repo restano intatti finché Andrea non carica questa versione.

## Richieste di Andrea

1. **Solo italiano**
   - Rimosso il selettore lingua con bandiere IT/EN da tutte le pagine.
   - `assets/js/i18n.js` contiene ora solo testi italiani; dizionario inglese e `manifest.en.webmanifest` rimossi.
   - Un'eventuale preferenza inglese salvata da versioni precedenti viene cancellata e ignorata: chi aveva scelto EN torna automaticamente in italiano.
   - `lang="it"`, meta e manifest solo italiani.
   - Restano solo termini di servizio già usati da Isabella, come live-sketching e workshop.

2. **Due pulsanti floating**
   - “Richiedi informazioni” resta contestuale: porta a `contatti.html?da=home|opere|idee|commissioni|dal-vivo`.
   - Nuovo “Contattami” porta direttamente a `contatti.html`, senza contesto.
   - Coppia presente su Home, Opere, Idee, Commissioni e Dal vivo; nascosta su Contatti e Installa.
   - Mobile: due pill compatte sopra la navigazione in basso, con safe-area; si nascondono scorrendo in giù e riappaiono scorrendo in su, in cima e a fine pagina. Spazio in fondo pagina ricalcolato per non coprire footer e contenuti.
   - Desktop: due pulsanti impilati in basso a destra, con etichette complete.

3. **Niente descrizioni sotto le foto**
   - Rimossi caption/didascalie visibili da gallerie Home, Opere, Commissioni, Dal vivo, skeleton e lightbox.
   - Restano alt concisi in italiano per accessibilità e contatore foto nella lightbox.

4. **Foto da Google Drive**
   - Sì: lettura Drive tramite API key già predisposta e configurata. Guida completa per Isabella in `FOTO-DRIVE.md`.
   - Struttura: `foto/home`, `foto/commissioni`, `foto/ritrattini`, `foto/editoriali`; ordine per nome numerico; fino a 12 foto per galleria, prime 3 commissioni in Home.
   - Aggiunta lettura metadati di rotazione Drive per correggere foto servite di lato senza hack sul nome file.

5. **Google Form preventivo**
   - Link ripulito: rimosso `?usp=publish-editor` da configurazione e link statici.
   - **Azione richiesta fuori dal sito:** il blocco “richiede accesso Google” non si risolve dal codice. Isabella/Andrea devono aprire le impostazioni del Google Form e consentire le risposte **senza accesso Google** / non limitare il modulo alla propria organizzazione, pubblicare il modulo e verificare il link per i rispondenti in finestra privata. Finché non è sbloccato, “Contattami”, WhatsApp ed email restano le alternative funzionanti. Il form non va dichiarato sbloccato finché non viene provato senza login.

## Fix dai test live

- Foto seconda “In atelier” ruotata su mobile: le foto locali sono segnaposto quadrati senza EXIF, quindi il problema è nella foto Drive servita. Ora il sito legge `imageMediaMetadata.rotation` da Drive e applica la rotazione dichiarata. Isabella deve comunque caricare foto dritte e controllare l'anteprima Drive.
- Ridotto il vuoto sotto il footer mobile, mantenendo spazio per navigazione, pulsanti floating e safe-area.
- “Indietro” su Installa, Commissioni e Dal vivo: usa la cronologia interna se disponibile, altrimenti ripiego Home/Idee.
- Contatti con `?da=`: blocco pertinente evidenziato con bordo e badge, card guida pertinente spostata per prima; contesti estesi anche a home, opere e idee. Alternative sempre visibili.
- Footer e testi secondari con contrasto e aree toccabili migliorati.
- Service worker aggiornato a cache `luna-v8-2026-12-15-v3-2`, asset `?v=3.2.0`.

## Limiti noti

- Placeholder Dal vivo/Illustrazioni restano finché Isabella non carica foto reali su Drive.
- Prezzi, tempi, FAQ e testimonianze non sono stati inventati: restano da chiedere a Isabella.
- PWA già installata sul telefono di Andrea e Drive reale vanno confermati dopo la pubblicazione sul dominio vero.

## Checklist dopo la pubblicazione

1. Chiudi e riapri l'app scaricata, se serve due volte per attivare il nuovo service worker.
2. Verifica: nessun selettore lingua, sito solo in italiano anche se prima era in inglese.
3. Verifica pulsanti floating “Info” e “Contattami” allo scroll, senza coperture a fine pagina.
4. Apri Opere/Dal vivo: nessuna descrizione sotto le foto, lightbox con contatore.
5. Prova “Richiedi un preventivo” in finestra privata senza login Google: se chiede accesso, sblocca le impostazioni del form come sopra.
6. Dopo il caricamento foto Drive da parte di Isabella, aspetta 5 minuti o ricarica forzando e controlla ordine e orientamento.
