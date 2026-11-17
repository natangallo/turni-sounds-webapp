# Turni Sounds — Web App (Apps Script)

Web app mobile-first gratuita per gestire i turni del gruppo musicale.  
**Zero licenze AppSheet richieste.** Accesso pubblico via link.

---

## File da copiare in Apps Script

| File locale | Da creare in Apps Script |
|---|---|
| `Code.gs` | `Code.gs` (script principale) |
| `index.html` | `index.html` (pagina web) |

---

## Deploy step-by-step

### 1. Apri Apps Script
Vai su [script.google.com](https://script.google.com) → **Nuovo progetto**

### 2. Incolla il backend
Rinomina il file di default in **`Code.gs`**, incolla il contenuto di `Code.gs`.

> ⚠️ Verifica che `SPREADSHEET_ID` corrisponda al tuo Google Sheet.
> Attuale: `1QV_4sEf7BTYUfgG6kJYtKNCW5mTbpoxQj1Vimi7a6SU`

### 3. Crea index.html
Click **+** → **HTML** → rinomina in `index.html` → incolla il contenuto.

### 4. Pubblica la Web App
**Deploy → Nuova versione → Web App**
- **Esegui come**: `Me` (il tuo account con accesso al Sheet)
- **Chi può accedere**: `Chiunque` ← questo è il punto chiave

Copia il link generato (es. `https://script.google.com/macros/s/AKfycb.../exec`)

### 5. Condividi il link
Chiunque apra il link può usare l'app **senza account Google**.  
Funziona su iOS Safari, Android Chrome, qualsiasi browser.

---

## Struttura dati attesa nel Google Sheet

### Fogli mensili (GENNAIO, FEBBRAIO, ... NOVEMBRE)
| Riga | Contenuto |
|---|---|
| 1 | `, NOME_MESE, ANNO` |
| 4 | Intestazioni: GIORNO, VOCE 1, VOCE 2... |
| 5+ | Dati: `DOMENICA, 1, HEISEL, LUCA, ...` |

**Colonne (0-based dopo A e B):**
- C = VOCE 1, D = VOCE 2, E = VOCE 3
- F = TASTIERE, G = CHIT. ACUSTICA, H = PIANO, I = BASSO, J = CHIT. ELETTRICA, K = BATTERIA
- L = MIXER, M = LUCI, N = DIRETTA
- O = NOTE, P = PULIZIA PALCO
- Q, R, S = BRANI (formato: "TITOLO - TONALITÀ")

### Foglio DATABASE BRANI
| Colonna | Contenuto |
|---|---|
| A | Titolo brano |
| B | Tonalità |
| C | Link YouTube |
| D | Chiave lookup "TITOLO - TONALITÀ" |

---

## Feature della web app

| Feature | Implementata |
|---|---|
| Vista "Prossimo servizio" con team | ✅ |
| Vista "I miei turni" (filtro per nome) | ✅ |
| Vista "Scaletta" con link YouTube | ✅ |
| Colori per gruppo (voci/band/regia) | ✅ |
| Evidenzia la persona selezionata | ✅ |
| Accesso pubblico zero licenze | ✅ |
| Mobile-first, PWA-ready | ✅ |
| Salva nome selezionato (localStorage) | ✅ |

---

## Aggiornamenti

Ogni volta che aggiorni il Google Sheet, l'app legge i dati freschi ad ogni caricamento.  
Non serve ridistribuire: i dati sono **live**.

Per aggiornare il codice dell'app → **Deploy → Gestisci versioni → Nuova versione**.

---

## Costo
**€ 0** — Google Apps Script è gratuito fino a 6 minuti/esecuzione e 100 esecuzioni/giorno.  
Per un gruppo musicale è ampiamente sufficiente.
