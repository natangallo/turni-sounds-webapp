# Turni Sounds — Web App

> Mobile-first web app per la gestione dei turni di un worship team.  
> Costruita con **Google Apps Script + Google Sheets**. Zero licenze, zero account richiesti agli utenti.

---

## Come funziona

Questa app nasce come alternativa a strumenti come AppSheet, che richiedono licenze per utenti esterni al dominio Google Workspace. L'idea è semplice:

1. **Il responsabile compila il programma** su un Google Sheet (un tab per ogni mese)
2. **L'app legge il foglio in tempo reale** e mostra le informazioni in forma mobile-friendly
3. **Chiunque può aprire il link** — senza account Google, senza app da installare, senza licenze

### Architettura

```
Google Sheet (fonte dati)
        │
        ▼
Google Apps Script (backend)
  └── legge il foglio e restituisce i dati come JSON
        │
        ▼
index.html (frontend)
  └── interfaccia mobile-first servita dalla stessa Web App
        │
        ▼
Utente finale (browser mobile)
  └── apre un URL, vede i turni, tocca per i dettagli e i link YouTube
```

La Web App è deployata su Google e ha un **URL pubblico fisso** che non cambia nel tempo. Non richiede alcun server esterno.

---

## Funzionalità

### Tab "Eventi"
- Mostra il **prossimo evento** in evidenza (card grande con team)
- Lista degli eventi successivi (card compatte)
- **Tap su qualsiasi card** → bottom sheet con:
  - Team completo raggruppato (Voci / Band / Regia & Media)
  - Note e Pulizia Palco (se presenti)
  - Scaletta con tonalità e **link YouTube** per ogni brano
  - Bottone "Apri tutti su YouTube"

### Tab "Miei Turni"
- Seleziona il tuo nome dall'elenco in alto
- Vedi solo i tuoi turni futuri con il ruolo e il countdown in giorni
- Pillole brani con link YouTube dove disponibili

### Tab "Scaletta"
- Mostra la scaletta del primo servizio che ha brani inseriti
- Avviso se il prossimo servizio non ha ancora una scaletta
- Link YouTube per ogni brano + bottone "Apri tutti"

### Altre caratteristiche
- 🌙 **Tema automatico** — segue il sistema operativo + diventa scuro tra le 20:00 e le 7:00
- 💾 **Memoria del nome** — il nome selezionato viene salvato sul dispositivo
- 📱 **PWA-ready** — si può aggiungere alla home screen su iOS e Android
- 🔄 **Aggiornamento automatico** — ogni apertura legge i dati aggiornati dal foglio

---

## Struttura del Google Sheet

Ogni tab mensile deve seguire questa struttura:

| Riga | Contenuto |
|------|-----------|
| 1 | `[vuota]` / `NOME MESE` / `ANNO` (es. `""`, `"NOVEMBRE"`, `"2026"`) |
| 2–3 | Libere (descrizioni, note visive) |
| 4 | **Header colonne** — i nomi delle colonne (vedi sotto) |
| 5+ | Righe dati — una per ogni servizio |

### Header riga 4 (etichette riconosciute)

L'app legge la riga 4 e individua automaticamente le colonne per nome. Le etichette riconosciute come **ruoli** sono:

| Etichetta | Gruppo |
|-----------|--------|
| `VOCE 1`, `VOCE 2`, `VOCE 3` | Voci |
| `TASTIERE`, `PIANO`, `CHIT. ACUSTICA`, `CHIT. ELETTRICA`, `BASSO`, `BATTERIA` | Band |
| `MIXER`, `LUCI`, `DIRETTA` | Regia & Media |

Le etichette speciali (posizione libera nel foglio):

| Etichetta | Funzione |
|-----------|----------|
| `BRANI` | Colonna brano (ripetibile più volte per più brani) |
| `NOTE` | Note generali del servizio |
| `PULIZIA PALCO` (o qualsiasi etichetta contenente "PULIZIA") | Responsabile pulizia |

> **Nota:** le colonne non devono essere in posizioni fisse — l'app le rileva dall'etichetta. Se aggiungi o sposti una colonna, aggiorna solo l'header di riga 4.

### Colonna A e B (obbligatorie)

| Colonna | Contenuto |
|---------|-----------|
| A | Giornata (es. `"Sabato"`, `"Domenica"`) — usata per filtrare le righe valide |
| B | Numero del giorno del mese (es. `22`) |

### Tab "DATABASE BRANI" (opzionale ma consigliato)

Foglio separato con i dati dei brani per il lookup dei link YouTube:

| Colonna A | Colonna B | Colonna C | Colonna D |
|-----------|-----------|-----------|-----------|
| Titolo | Tonalità | URL YouTube | Chiave lookup (es. `TITOLO - TONALITÀ`) |

> Se la colonna D è vuota, l'app costruisce automaticamente la chiave da A+B.  
> Nelle colonne BRANI del foglio mensile, inserisci il brano nel formato `TITOLO - TONALITÀ` (es. `CENTER - G`).

### Tab esclusi automaticamente

L'app ignora i seguenti tab (configurabile in `Code.gs`):
```
DATABASE BRANI, User settings, LEGENDA, RIEPILOGO
```

---

## Usare questo progetto con il tuo foglio

### 1. Crea il tuo Google Sheet

Puoi **duplicare il foglio template** (vedi sezione Template) oppure creare il tuo da zero rispettando la struttura descritta sopra.

### 2. Crea il progetto Apps Script

1. Vai su [script.google.com](https://script.google.com)
2. Crea un nuovo progetto
3. Incolla il contenuto di `Code.gs` nel file principale
4. Crea un nuovo file HTML chiamato `index` e incolla il contenuto di `index.html`
5. Nella prima riga di `Code.gs`, sostituisci l'ID del foglio:
   ```js
   const SPREADSHEET_ID = 'IL_TUO_ID_FOGLIO';
   ```
   > L'ID è nella URL del foglio: `docs.google.com/spreadsheets/d/**ID**/edit`

6. Se hai ruoli diversi, aggiorna `LABEL_GROUP` in `Code.gs`

### 3. Deploya la Web App

1. In Apps Script: **Deploy → Nuovo deployment**
2. Tipo: **Web app**
3. Esegui come: **Me**
4. Chi ha accesso: **Chiunque** (anche anonimi)
5. Clicca **Deploy** e copia l'URL

L'URL è il link da condividere con il team.

---

## Deploy automatico da GitHub (opzionale)

Se vuoi aggiornare l'app facendo semplicemente `git push`:

### Prerequisiti

```bash
npm install -g @google/clasp
clasp login
```

### Setup

```bash
# Clona questo repo
git clone https://github.com/natangallo/turni-sounds-webapp
cd turni-sounds-webapp

# Collega al tuo progetto Apps Script
# (modifica .clasp.json con il tuo Script ID)
nano .clasp.json

# Primo push manuale
clasp push --force
```

### GitHub Actions (auto-deploy)

1. Copia il contenuto di `~/.clasprc.json` dopo il login
2. In GitHub → repo → **Settings → Secrets → Actions**:
   - Crea il secret `CLASPRC_JSON` con il contenuto del file
3. Da questo momento, ogni `git push` su `main` aggiorna automaticamente la Web App

Il workflow è già configurato in `.github/workflows/deploy.yml`.

---

## Template Google Sheet

> 🚧 **In arrivo** — Stiamo preparando un foglio template pubblico da copiare.

Nel frattempo puoi strutturare il tuo foglio seguendo le istruzioni nella sezione **Struttura del Google Sheet** qui sopra.

### Come creare il template dal tuo foglio

Se vuoi condividere il tuo foglio come template per altri:

1. Apri il tuo Google Sheet
2. **File → Crea una copia** per duplicarlo e rimuovere i dati sensibili
3. Lascia una riga di esempio per ogni tab mensile
4. Rendi il file accessibile: **Condividi → Chiunque con il link → Visualizzatore**
5. Sostituisci `/edit` con `/copy` nell'URL per farlo aprire in modalità "Crea una copia"

```
https://docs.google.com/spreadsheets/d/ID_FOGLIO/copy
```

Chiunque apra quel link troverà il pulsante "Crea una copia" e potrà duplicarlo nel suo Drive.

---

## Personalizzazione

### Aggiungere un ruolo

In `Code.gs`, aggiungi la riga in `LABEL_GROUP`:
```js
const LABEL_GROUP = {
  // ...esistenti...
  'PERCUSSIONI': 'band',   // ← nuovo ruolo
};
```

Aggiungi l'icona SVG corrispondente in `index.html`:
```js
const ROLE_ICONS = {
  // ...esistenti...
  'PERCUSSIONI': drumSVG(),  // ← riusa un'icona esistente o creane una
};
```

### Cambiare i colori o lo stile (Design System)

In `css.html`, modifica i token e le variabili CSS del tema:
```css
:root {
  --voci:  #d81b60;  /* Voci */
  --band:  #0284c7;  /* Band */
  --regia: #d97706;  /* Regia & Media */
}
```

### Struttura modulare HTML & CSS
Il frontend usa il pattern di templating ufficiale di Apps Script:
- `css.html`: contiene tutti gli stili, token grafici (brand Sabaoth Torino) e temi light/dark.
- `index.html`: include il CSS con `<?!= include('css'); ?>` e gestisce la struttura DOM e la logica JavaScript.

### Aggiungere tab da escludere

In `Code.gs`:
```js
const FOGLI_ESCLUSI = ['DATABASE BRANI', 'User settings', 'LEGENDA', 'RIEPILOGO', 'IL_TUO_TAB'];
```

---

## File del progetto

```
turni-sounds-webapp/
├── Code.gs              # Backend Apps Script — legge il foglio, espone le API
├── index.html           # Frontend — UI mobile-first e logica client
├── css.html             # Stili e Design Tokens (Sabaoth Torino Brand)
├── appsscript.json      # Manifest Apps Script (timezone, permessi)
├── .clasp.json          # Collega il repo al progetto Apps Script
├── .claspignore         # File da non pushare su Apps Script
├── .github/
│   └── workflows/
│       └── deploy.yml   # GitHub Actions — auto-deploy su push
└── README.md            # Questa documentazione
```

---

## Licenza

MIT — libero di usare, modificare e condividere.  
Se lo usi per il tuo worship team, una ⭐ su GitHub è sempre apprezzata.
