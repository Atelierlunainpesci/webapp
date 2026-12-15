# Foto da Google Drive — guida per Isabella

Sì: il sito è già predisposto per leggere le foto direttamente da Google Drive tramite API key. La configurazione è già presente nel codice (`assets/js/config.js`, campi `drive.folderId` e `drive.apiKey`): non devi toccare codice né ripubblicare il sito quando carichi foto nuove. Per sicurezza la chiave non è riportata in questa guida.

## Dove caricare le foto

Nella cartella Drive condivisa del sito deve esistere questa struttura:

| Cartella Drive | Dove compaiono le foto | Quante ne mostra il sito |
|---|---|---:|
| `foto/home/` | Foto principale in Home | 1 |
| `foto/commissioni/` | Home “Le mie opere” (prime 3), Opere “In atelier”, pagina Commissioni | fino a 12 |
| `foto/ritrattini/` | Opere “Dal vivo”, pagina Dal vivo | fino a 12 |
| `foto/editoriali/` | Opere “Illustrazioni” | fino a 12 |

La cartella `foto/illustrazioni/` è accettata come alternativa a `foto/editoriali/`, ma usa un solo nome per non confonderti: consigliato `editoriali`.

Carica i file **direttamente** nella cartella giusta: le sottocartelle dentro `commissioni`, `ritrattini` o `editoriali` non vengono lette.

## Condivisione necessaria

- La cartella principale condivisa deve essere impostata su **“Chiunque abbia il link” → Visualizzatore**.
- Anche le nuove foto devono ereditare quella condivisione. Se sposti una foto da una cartella privata, controlla che resti visibile a chiunque abbia il link.
- Le foto caricate lì sono quindi **pubbliche per chiunque abbia il link**: non caricare immagini private o documenti personali.
- Non serve dare permessi di modifica ai visitatori: Visualizzatore basta.

## Nomi e ordine

Le gallerie ordinano le foto per nome, con numeri compresi. Per decidere l'ordine usa nomi come:

```text
01-ritratto-coppia.jpg
02-gatto-acquerello.jpg
03-foto-epoca.jpg
```

- Home: chiama la foto principale `chi-sono.jpg` (il nome deve iniziare con `chi-sono`). Se non c'è, il sito usa la prima foto in ordine alfabetico in `foto/home/`.
- Evita doppioni con nomi quasi uguali: se sostituisci una foto, elimina o sposta nel cestino la vecchia, altrimenti possono comparire entrambe.
- I file nel cestino di Drive non vengono mostrati.

## Formati e dimensioni consigliate

- Formati consigliati: **JPG, PNG o WebP**. Anche HEIC può funzionare solo se Google Drive riesce a crearne l'anteprima; per sicurezza converti in JPG prima di caricare.
- Lato lungo consigliato: **1600–2000 px**, file indicativamente sotto **2–3 MB**: qualità buona senza rallentare il sito.
- Gallerie: le anteprime sono ritagliate **quadrate al centro**. Lascia il soggetto principale vicino al centro e un po' di margine ai bordi; nella lightbox la foto si vede intera.
- Home: la foto è ritagliata in **4:3 orizzontale**.
- Carica le foto già **dritte**. Il sito applica anche la rotazione dichiarata nei metadati Drive, ma prima di caricare controlla l'anteprima in Drive: se lì è di lato, ruotala e ricaricala.
- Niente descrizioni sotto le foto sul sito: il nome file serve solo per l'ordine, non viene mostrato ai visitatori.

## Quando compaiono le nuove foto

- Il sito rilegge l'elenco Drive quando apri la pagina; l'elenco resta in cache di sessione per **massimo 5 minuti**.
- Se hai appena caricato una foto e non la vedi: aspetta qualche minuto, chiudi e riapri la pagina o l'app, oppure ricarica con Ctrl+Shift+R su computer.
- Sostituire una foto con lo stesso nome può richiedere più tempo per le cache delle anteprime Google: se vedi ancora la vecchia, ricarica forzando o rinomina la nuova con il numero successivo e aggiorna l'ordine.

## Se una foto non compare

1. Controlla che sia nella cartella giusta e non in una sottocartella.
2. Aprilo in Drive: deve essere visibile e avere un'anteprima.
3. Controlla condivisione: “Chiunque abbia il link”, Visualizzatore.
4. Controlla formato: JPG/PNG/WebP sono i più sicuri.
5. Aspetta 5 minuti e ricarica la pagina; prova anche in finestra privata.
6. Se mancano tutte le foto di una galleria, il sito mostra foto locali di ripiego o segnaposto con la luna: segnalalo ad Andrea, perché potrebbe essere un problema di quota, chiave API o restrizioni Google Cloud.

## Nota tecnica per Andrea (chiave API)

La chiave API è nel codice pubblico del sito, come previsto per le API browser: va protetta con restrizioni in Google Cloud Console.

- Restrizioni applicazione: **Siti web**, referrer `https://atelierlunainpesci.github.io/*`.
- Restrizioni API: **solo Google Drive API**.
- Se in futuro cambia dominio, aggiungi il nuovo referrer prima della pubblicazione, altrimenti Drive smette di rispondere e il sito usa i ripieghi locali.
