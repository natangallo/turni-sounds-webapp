# Turni Sounds — Web App

> Mobile-first PWA per la consultazione dei turni del worship team **Sounds Torino**.  
> Architettura read-only basata su **GitHub Pages (frontend) + Google Apps Script REST API (backend) + Google Sheets (fonte dati)**, con supporto opzionale **n8n + Evolution API**. Zero licenze, zero login per gli utenti.

---

## Come funziona

L'app separa il foglio di lavoro del team da una vista rapida mobile-first in sola lettura:

1. **Il responsabile compila i turni** su un Google Sheet (un tab per ogni mese + catalogo `DATABASE BRANI`)
2. **Google Apps Script (`Code.gs`)** espone gli endpoint JSON in sola lettura (`spreadsheets.readonly`) con cache lato server
3. **GitHub Pages (`docs/`)** serve la PWA statica (`HTML/CSS/JS` + Service Worker) che legge i dati via `fetch()`
4. **n8n (`WF0` + `WF5`)** mantiene caldo e monitorato il backend GAS (`?action=health` ogni 14 min) ed espone il feed calendario `webcal://` / `.ics` (`WF5`); le notifiche WhatsApp (`WF2` Lunedì 18:00, `WF3` Venerdì 07:00 + playlist YT, `WF6` broadcast pubblicazione) sono predisposte sull'istanza Evolution `service` (`+39 353 461 4794`) e sospese durante la fase POC ristretta

### Architettura

```
Google Sheets (Single Source of Truth — sola lettura)
  ├── Tab mensili (turni, ruoli, brani, note, pulizia)
  ├── DATABASE BRANI (titolo, tonalità, URL YouTube)
  └── CONTATTI (live: NOME | TELEFONO | NOTIFICHE)
        │
        ▼ (spreadsheets.readonly + CacheService)
Google Apps Script — Code.gs (REST API v56 + redirect HTML)
  ├── ?action=getServizi / getServiziJSON / getPersone / getStorico / getRepertorio / health
  └── ?action=getContatti&token=... / ?debug=1&token=...
        ▲                                     ▲
        │ fetch()                             │ ping ogni 14 min (WF0) + feed ICS + notifiche WA
        │                                     │
GitHub Pages — docs/                    n8n + Evolution API (n8n/)
  ├── docs/index.html + styles.css + app.js ├── WF0 attivo (Keep-Alive + Health) · WF5 attivo (ICS Feed)
  ├── docs/sw.js (cache versionata + bypass GAS/n8n)└── WF2/3/6 pronti su istanza service (sospesi in POC) · WF4 archiviato
  └── docs/manifest.json + docs/icons/
```

L'URL della Web App Google Apps Script, quando aperto senza parametri, esegue un redirect HTML immediato verso GitHub Pages: in questo modo eventuali vecchi short-link puntati a GAS continuano a funzionare senza esporre vecchie interfacce.

---

## Funzionalità (`docs/index.html`)

### 4 tab di navigazione
- **Io (Dashboard personale)**: selezionato il proprio nome dal menu in alto (salvato in `localStorage`), mostra avatar iniziale, prossimi turni con countdown in giorni, gruppo/colleghi del prossimo servizio (`Con te`), statistiche rapide, link **"Apri playlist su YouTube"**, card **Sincronizza calendario** (`webcal://` per Apple/iOS + copia URL `.ics` filtrato), **Storico servizi** (ultimi 90 giorni, max 10 record via `?action=getStorico`) e **Guida Rapida** (`#guide-sheet`, 7 schede su turni, scalette, calendario e notifiche WhatsApp).
- **Eventi**: card principale del prossimo servizio con team raggruppato per fascia (**Voci** / **Band** / **Regia & Media**) e scaletta inline, seguita dalle card compatte degli eventi successivi; ogni card apre un **bottom sheet** con dettagli completi, note, pulizia palco, playlist YouTube e export calendario singolo (**Google Calendar** + file **`.ics`** con orari segnaposto `Sab 18–20` / `Dom 10–12` / infrasettimanali All-Day).
- **Scaletta**: mostra la scaletta del primo servizio con brani inseriti (con avviso se il prossimo servizio cronologico non ha ancora una scaletta), tonalità, link YouTube per singolo brano e bottone **"Apri playlist su YouTube"**.
- **Repertorio**: catalogo alfabetico completo letto da `DATABASE BRANI` (`?action=getRepertorio`) con barra di ricerca istantanea per titolo/tonalità e link YouTube.

### Caratteristiche tecniche client
- **Tema automatico e manuale**: `auto | dark | light` salvato in `localStorage` (`auto` segue il sistema operativo e applica la modalità scura tra le `20:00` e le `07:00`).
- **Stale-while-revalidate**: mostra subito i dati salvati in `localStorage` al caricamento e aggiorna in background dalle API GAS.
- **Elenco persone completo**: `getPersone()` legge la whitelist pulita dal tab `CONTATTI` (con fallback ai tab mensili dell'anno corrente e precedente).
- **PWA installabile**: manifest dedicato (`docs/manifest.json`), icone (`docs/icons/`) e Service Worker (`docs/sw.js`, cache versionata `turni-sounds-v*`) che lascia passare in rete tutte le chiamate GAS.

---

## API REST (`Code.gs`)

Base URL: endpoint `/exec` del deployment Google Apps Script.

| Parametro | Descrizione | Cache GAS | Accesso |
|-----------|-------------|-----------|---------|
| *(nessuno)* | Pagina HTML di redirect verso GitHub Pages | — | Pubblico |
| `?action=getServizi` | Servizi futuri (`oggi` → `+90 gg`) per il frontend | 960s | Pubblico |
| `?action=getServiziJSON` | Servizi futuri normalizzati per automazioni n8n (`data_iso`, `voci`, `band`, `regia`, `brani`) | 960s (via `getServiziProssimi`) | Pubblico |
| `?action=getPersone` | Whitelist pulita dal tab `CONTATTI` (fallback sui tab mensili) | 960s | Pubblico |
| `?action=getStorico&persona=NOME` | Storico servizi passati della persona (ultimi `90 gg`, max `10`) | 300s | Pubblico |
| `?action=getRepertorio` | Catalogo completo brani da `DATABASE BRANI` | 600s | Pubblico |
| `?action=health` | Health-check struttura foglio + cache warming (nessun dato personale) | — | Pubblico |
| `?action=getContatti&token=...` | Legge il tab `CONTATTI` per notifiche n8n | — | Protetto da token |
| `?debug=1&token=...` | Dump diagnostico lookup brani | — | Protetto da token |

---

## Struttura del Google Sheet

Ogni tab mensile deve seguire questa struttura:

| Riga | Contenuto |
|------|-----------|
| 1 | `[vuota]` / `NOME MESE` / `ANNO` (es. `""`, `"NOVEMBRE"`, `"2026"`) |
| 2–3 | Libere (descrizioni, note visive) |
| 4 | **Header colonne** — etichette riconosciute da `rilevaColonne()` |
| 5+ | Righe dati — una per ogni servizio |

### Header riga 4 (etichette riconosciute)

| Etichetta | Gruppo |
|-----------|--------|
| `VOCE 1`, `VOCE 2`, `VOCE 3` | `voci` |
| `TASTIERE`, `PIANO`, `CHIT. ACUSTICA`, `CHIT. ELETTRICA`, `BASSO`, `BATTERIA` | `band` |
| `MIXER`, `LUCI`, `DIRETTA` | `regia` |

Etichette speciali (posizione libera nel foglio):

| Etichetta | Funzione |
|-----------|----------|
| `BRANI` | Colonna brano (ripetibile più volte) |
| `NOTE` | Note generali del servizio |
| qualsiasi header contenente `PULIZIA` | Responsabile pulizia palco |

### Colonna A e B (obbligatorie)

| Colonna | Contenuto |
|---------|-----------|
| A | Giornata (es. `"Sabato"`, `"Domenica"`) — usata per filtrare le righe valide |
| B | Numero del giorno del mese (es. `22`) |

### Tab "DATABASE BRANI" (consigliato)

| Colonna A | Colonna B | Colonna C | Colonna D |
|-----------|-----------|-----------|-----------|
| Titolo | Tonalità | URL YouTube | Chiave lookup (es. `TITOLO - TONALITÀ`) |

Se la colonna D è vuota, `getBraniDB()` costruisce automaticamente le chiavi da `A + B` e dal solo titolo normalizzato.

### Tab "CONTATTI" (attivo per whitelist app + automazioni WA)

| Colonna A | Colonna B | Colonna C |
|-----------|-----------|-----------|
| `NOME` (MAIUSCOLO, uguale ai tab mensili) | `TELEFONO` (`+39...`) | `NOTIFICHE` (`SI` / `NO`) |

### Tab esclusi automaticamente

Configurati in `FOGLI_ESCLUSI` dentro `Code.gs` (usato da lettura, `health` e trigger `onEditNotify`):
```js
const FOGLI_ESCLUSI = ['DATABASE BRANI', 'CONTATTI', 'User settings', 'LEGENDA', 'RIEPILOGO'];
```

---

## Setup e Deploy

### 1. Google Apps Script (API backend)
1. Crea o clona un Google Sheet con la struttura sopra e annota il suo `SPREADSHEET_ID` (`docs.google.com/spreadsheets/d/ID/edit`)
2. Aggiorna `SPREADSHEET_ID` in `Code.gs` (e i token segreti per `getContatti` / `debug` se necessario)
3. Pubblica il progetto Apps Script con `clasp`:
   ```bash
   npm install -g @google/clasp
   clasp login
   # imposta il tuo scriptId in .clasp.json
   clasp push --force
   clasp deploy --deploymentId <DEPLOYMENT_ID> --description "v1: api deploy"
   ```
4. Verifica in `appsscript.json` che lo scope resti `https://www.googleapis.com/auth/spreadsheets.readonly` e l'accesso `ANYONE_ANONYMOUS` (evita richieste OAuth agli utenti)

### 2. Frontend su GitHub Pages (`docs/`)
1. Aggiorna `GAS_API` in `docs/app.js` con l'URL `/exec` del tuo deployment Apps Script, e aggiorna l'URL di redirect in `Code.gs` (`doGet`)
2. Aggiorna `start_url` / `scope` in `docs/manifest.json` e `OFFLINE_ASSETS` / percorso `serviceWorker.register(...)` in `docs/sw.js` e `docs/app.js` con il nome del tuo repository GitHub Pages
3. Attiva **GitHub Pages** su **Settings → Pages → Source: `main` / `/docs`**
4. Ad ogni modifica di `docs/`, incrementa la costante `CACHE` in `docs/sw.js` per invalidare le cache dei dispositivi installati

> **Nota su `clasp` e `docs/`:** `.claspignore` include `docs/**` e `docs/*` per escludere il frontend statico da Apps Script; in aggiunta `docs/sw.js` e `docs/app.js` mantengono una guard difensiva (`typeof self` / `typeof document`) per evitare errori nel runtime V8.

### 3. Auto-deploy GAS da GitHub Actions (`.github/workflows/deploy.yml`)
- Il workflow si attiva su `push` a `main` quando vengono modificati `Code.gs`, `index.html` o `css.html`
- Richiede il secret repository `CLASPRC_JSON` con il contenuto di `~/.clasprc.json`

### 4. Automazioni n8n (opzionale)
Vedi [`n8n/README.md`](n8n/README.md) per keep-alive (`WF0`), feed `.ics` (`WF5`), notifiche WhatsApp (`WF2`/`WF3`/`WF6`) e utility.

---

## Personalizzazione

- **Aggiungere un ruolo**: aggiorna `LABEL_GROUP` in `Code.gs` e mappa la stessa chiave in `ROLE_ICONS` dentro `docs/app.js` (icone SVG inline).
- **Colori, layout e temi**: modifica i design token CSS in `docs/styles.css` (`:root`, `[data-theme="dark"]`).
- **Escludere nuovi tab del foglio**: aggiungili a `FOGLI_ESCLUSI` in `Code.gs`.

---

## Struttura del repository

```
turni-sounds-webapp/
├── docs/                          # Frontend PWA live (GitHub Pages root)
│   ├── index.html                 # Shell HTML (4 tab: Io, Eventi, Scaletta, Repertorio)
│   ├── styles.css                 # Stili, design tokens B/W e temi light/dark
│   ├── app.js                     # Logica UI/cache/routing (IIFE con guard browser)
│   ├── sw.js                      # Service Worker (cache versionata + guard GAS V8)
│   ├── manifest.json              # Manifest PWA installabile
│   └── icons/                     # Logo SVG, favicon, icone PWA + social preview OG
├── n8n/                           # Automazioni n8n + documentazione workflow
│   ├── README.md                  # Stato e guida workflow n8n / Evolution API
│   ├── WF0-keep-alive.json        # Ping GAS ogni 14 min (attivo su n8n)
│   ├── WF2-digest-settimanale.json
│   ├── WF3-reminder-pre-servizio.json
│   ├── WF4-inbound-wa-handler.json
│   └── UTILITY-fetch-wa-groups.json
├── Code.gs                        # Backend Apps Script (REST API read-only + redirect HTML)
├── appsscript.json                # Manifest Apps Script (V8, Europe/Rome, spreadsheets.readonly)
├── .clasp.json                    # Configurazione CLI clasp
├── .claspignore                   # Esclusioni push clasp
├── .gitignore                     # Esclude n8n/*.json da future modifiche con credenziali
├── .github/workflows/deploy.yml   # Auto-deploy clasp su push Code.gs
├── index.html                     # [Legacy v1] Vecchio template HTML GAS (non servito da doGet)
├── css.html                       # [Legacy v1] Vecchi stili GAS (non serviti da doGet)
└── README.md                      # Questa documentazione
```

---

## Licenza

MIT — libero di usare, modificare e condividere.
