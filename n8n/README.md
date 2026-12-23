# n8n Workflows — Turni Sounds Webapp

Cartella di versionamento dei workflow n8n del progetto **Turni Sounds**.  
Instance URL: `https://n8n.resetonline.eu` (`TZ=Europe/Berlin`, workflow impostati con `timezone: Europe/Rome`)  
Evolution API: `http://10.10.30.108` (porta `80` Traefik; istanza condivisa `service` `+39 353 461 4794`)

---

## Workflow

| File | ID n8n | Nome | Stato | Trigger | Note |
|------|--------|------|-------|---------|------|
| `WF0-keep-alive.json` | `AeYAwOK0xHoAE1LS` | GAS Keep-Alive & Health Watchdog | ✅ **ATTIVO** | Ogni 14 min | Keep-alive + check `?action=health` con alert/recovery email (`Error Workflow` collegato) |
| `WF5` (live su n8n) | `OeObYKoejgMGMvTM` | Calendar ICS Feed | ✅ **ATTIVO** | Webhook GET `/webhook/turni-sounds-ics` | Feed `text/calendar` RFC 5545 (`Sab 18-20`, `Dom 10-12`, infrasettimanali All-Day, filtro `?persona=`) |
| `WF2-digest-settimanale.json` | `xfRXjlDAlMVKvXHD` | Digest Settimanale | ⏸️ **SOSPESO** | Lunedì 18:00 (`Europe/Rome`) | Finestra 7 gg (solo chi è di turno) + link calendario `WF5` su `service`, sospeso in POC |
| `WF3-reminder-pre-servizio.json` | `3jtbBfcxmuY3W3QP` | Reminder Weekend & Playlist | ⏸️ **SOSPESO** | Venerdì 07:00 (`Europe/Rome`) | Solo chi è di turno (`Ven–Dom`) con scaletta + playlist YouTube su `service`, sospeso in POC |
| `WF6` (live su n8n) | `x14BV66nACRnovNY` | Broadcast & Diff Modifiche | ⏸️ **SOSPESO** | Sub-workflow da `Master Router WA` | Solo `SAMANTA` su `service`: `/pubblica` + `/aggiornamento` (`/aggiorna`) con snapshot MongoDB (`disabled` su router in POC) |
| `WF4-inbound-wa-handler.json` | `cmeLaYrTABrJ1IM8` | Inbound WA Handler | 🗄️ ARCHIVIATO | Webhook POST | Inattivo: su `+39 353 461 4794` la bidirezionalità resta riservata a PMI |
| `UTILITY-fetch-wa-groups.json` | `RK5tJnEAFsGf1Cbk` | Fetch WA Groups | 🔵 MANUAL | Manuale | Utility per recuperare group JID |

> **Nota su `WF1` (Change Detection & Alert):** esiste su n8n in stato disattivo (`active: false`) ma non è versionato qui e **non va attivato** — le notifiche di modifica turni restano manuali in community.
> **Nota su `.gitignore`:** i nuovi JSON con credenziali in `n8n/*.json` sono ignorati da git; i file già presenti sul repository usano placeholder (`{{EVO_API_URL}}`, `{{EVO_API_KEY}}`).

---

## WF0 — GAS Keep-Alive & Health Watchdog (attivo)

**Problema:** Il GAS va in sleep dopo ~15 min (cold start 20-40s) e serve monitoraggio continuo della disponibilità API/Sheet.  
**Soluzione:** Check ogni 14 minuti su `?action=health` con validazione JSON (`ok`, `hasBraniDB`, `monthlyTabsCount`), anti-spam via staticData (alert su 2° errore HTTP consecutivo o 1° errore strutturale, re-alert max ogni 4h, notifica di ripristino) e invio email tramite Gmail OAuth2 su n8n.

```
▶ Ogni 14 min → GET GAS ?action=health → Analizza & Anti-Spam → IF notifica → Email Alert / Recovery
```

**Stato attuale:** Attivo su n8n (`active: true`, `errorWorkflow` collegato). Non disattivare.

---

## WF5 — Calendar ICS Feed (attivo)

**Endpoint:** `GET https://n8n.resetonline.eu/webhook/turni-sounds-ics` (supporta `?persona=NOME` e `webcal://`)  
**Problema:** `script.google.com` risponde con `302` e non consente `Content-Type: text/calendar`, bloccando le sottoscrizioni Apple/iOS Calendar (`webcal://`).  
**Soluzione:** Webhook n8n che interroga `?action=getServizi` e genera un feed RFC 5545 valido (`VTIMEZONE Europe/Rome`, line folding 75 byte, UID deterministici) con orari segnaposto **Sabato 18:00–20:00**, **Domenica 10:00–12:00** e **All-Day** per eventi infrasettimanali, escludendo righe non-evento (`NO YOUS NIGHT`, `NESSUNO`, ecc.) e normalizzando varianti `*`/`?`/`/` sul parametro `?persona=`.

```
▶ Webhook GET /turni-sounds-ics → GET GAS ?action=getServizi → Build RFC5545 ICS → HTTP 200 text/calendar
```

---

## WF2 — Digest Settimanale

Ogni lunedì alle 18:00 (`0 18 * * 1`, `Europe/Rome`) invia **solo a chi è di turno nella settimana entrante (`7 giorni`)** un riepilogo asettico via WhatsApp con link all'app e link personale di sincronizzazione calendario `WF5` (istanza `service`, `Split In Batches` + `Wait 2–5s`).

```
▶ Lunedì 18:00 → Fetch getServiziJSON → Fetch getContatti → Build Digest (7 gg) → IF destinatari → Loop + Wait 2–5s → Invia WA (service)
```

---

## WF3 — Reminder Weekend & Playlist

Ogni venerdì alle 07:00 (`0 7 * * 5`, `Europe/Rome`) controlla i servizi del weekend (`Ven–Dom`) e invia **solo a chi è di turno** un promemoria via WhatsApp con ruolo, scaletta completa e **link diretto alla playlist YouTube** dei brani per l'ascolto prima di prove/servizio (`Split In Batches` + `Wait 2–5s`).

```
▶ Venerdì 07:00 → Fetch getServiziJSON → Fetch getContatti → Filtra Weekend (Ven–Dom) → IF destinatari → Loop + Wait 2–5s → Invia WA (service)
```

---

## WF6 — Broadcast Pubblicazione & Diff Modifiche (`/pubblica` · `/aggiornamento`)

Sub-workflow invocato da `Master Router WA` (`CEe49omnolfDTxS5`, attualmente `disabled` durante il POC) con stato persistito su **MongoDB CT 108** (`turni_sounds_state`, `stateKey: "published_snapshot"`). Accetta esclusivamente `SAMANTA` su `service` (tutti gli altri mittenti sono ignorati silenziosamente):
- **`/pubblica`** (cooldown `6h`): invia a **tutti** i contatti con `NOTIFICHE=SI` l'avviso fisso asettico con link app + link calendario personale `WF5`, salva lo snapshot su MongoDB e conferma a Samanta.
- **`/aggiornamento`** (alias **`/aggiorna`**): confronta `getServiziJSON` con lo snapshot salvato su MongoDB e avvisa **solo** chi è stato aggiunto, rimosso o spostato di ruolo (`➕`/`➖`/`🔄`), poi aggiorna lo snapshot e conferma a Samanta.

---

## WF4 — Inbound WhatsApp Handler (archiviato)

Resta inattivo: l'istanza condivisa `service` (`+39 353 461 4794`) è riservata all'interazione bidirezionale PMI, mentre Turni Sounds la utilizza esclusivamente come canale di notifica asettico in uscita.

---

## UTILITY — Fetch WA Groups

Workflow manuale per recuperare i group JID. Eseguire dall'UI n8n quando serve trovare l'ID del gruppo Sounds Torino su Evolution API (istanza `whatsapp` di Natan).

---

## Stato attivazione `WF2` / `WF3`

1. Istanza `service` (`+39 353 461 4794`) attiva su Evolution API (`http://10.10.30.108`) senza webhook (solo uscita per Turni Sounds).
2. Env `$env.EVOLUTION_SERVICE_TOKEN` configurata su Coolify (`n8n`).
3. `WF2` e `WF3` validati (`0` errori), testati su `+393333373757` e **sospesi (`active: false`)** durante il POC ristretto; pronti per l'attivazione al go-live del team completo.

---

## GAS API Reference

Base URL: `https://script.google.com/macros/s/AKfycbwUddvhBsROuxgGTCDs6UTtq-0bCfdx-udogkBUSWjx33Lt7Z65HJHUJ44V9GBlhHEd/exec`

| Action | Descrizione |
|--------|-------------|
| `?action=getServizi` | Turni prossimi (`oggi` → `+90 giorni`, array client) |
| `?action=getServiziJSON` | Turni in formato n8n-friendly (`data_iso`, `voci`, `band`, `regia`, `brani`) |
| `?action=getPersone` | Lista nomi musicisti (tutti i tab mensili anno corrente e precedente, senza filtro data) |
| `?action=getContatti&token=...` | Tab `CONTATTI` — protetto con token (vuoto finché Samanta non crea il tab) |
| `?action=getStorico&persona=NOME` | Storico turni persona (ultimi 90 giorni, max 10 record) |
| `?action=getRepertorio` | Catalogo brani dal tab `DATABASE BRANI` |
| `?action=health` | Health-check struttura foglio (nessun dato personale) |
| `?debug=1&token=...` | JSON diagnostico completo — protetto con token |

---

*Ultimo aggiornamento: 2026-12-23 — GAS deployment v56 · n8n WF2/WF3 allineati a istanza `service`*
