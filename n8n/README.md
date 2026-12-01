# n8n Workflows — Turni Sounds Webapp

Cartella di versionamento dei workflow n8n del progetto **Turni Sounds**.  
Instance URL: `https://n8n.resetonline.eu`  
Evolution API: `http://10.10.30.108:8080`

---

## Workflow

| File | ID n8n | Nome | Stato | Trigger | Note |
|------|--------|------|-------|---------|------|
| `WF0-keep-alive.json` | `AeYAwOK0xHoAE1LS` | GAS Keep-Alive | ✅ **ATTIVO** | Ogni 14 min | Evita cold start GAS (`active: true` dal 29/11/2026) |
| `WF2-digest-settimanale.json` | `xfRXjlDAlMVKvXHD` | Digest Settimanale | 🔴 INACTIVE | Giovedì 18:00 | Attende tab `CONTATTI` + numero WA `sounds-torino` |
| `WF3-reminder-pre-servizio.json` | `3jtbBfcxmuY3W3QP` | Reminder Pre-Servizio | 🔴 INACTIVE | Ogni giorno 9:00 | Attende tab `CONTATTI` + numero WA `sounds-torino` |
| `WF4-inbound-wa-handler.json` | `cmeLaYrTABrJ1IM8` | Inbound WA Handler | 🔴 INACTIVE | Webhook POST | Attende numero WA `sounds-torino` |
| `UTILITY-fetch-wa-groups.json` | `RK5tJnEAFsGf1Cbk` | Fetch WA Groups | 🔵 MANUAL | Manuale | Utility per recuperare group JID |

> **Nota su `WF1` (Change Detection & Alert):** esiste su n8n in stato disattivo (`active: false`) ma non è versionato qui e **non va attivato** — le notifiche di modifica turni restano manuali in community.
> **Nota su `.gitignore`:** i nuovi JSON con credenziali in `n8n/*.json` sono ignorati da git; i file già presenti sul repository usano placeholder (`{{EVO_API_URL}}`, `{{EVO_API_KEY}}`).

---

## WF0 — GAS Keep-Alive (attivo)

**Problema:** Il GAS va in sleep dopo ~15 min → cold start di 20-40 secondi al primo accesso.  
**Soluzione:** Ping ogni 14 minuti su `?action=getPersone` per mantenere il container caldo.

```
▶ Ogni 14 min → GET GAS ?action=getPersone
```

**Stato attuale:** Attivo su n8n (`active: true`). Non disattivare.

---

## WF2 — Digest Settimanale

Ogni giovedì alle 18:00 invia a ogni musicista il riepilogo dei turni nei prossimi 30 giorni via WhatsApp.

```
▶ Giovedì 18:00
  ├─ Fetch getServiziJSON
  ├─ Fetch getContatti
  └─ Build Digest → Invia WA per persona
```

**Prerequisiti:**
- Tab `CONTATTI` nel Google Sheet (Samanta deve crearlo)
- Istanza Evolution API `sounds-torino` attiva
- TinyURL nei messaggi: `tinyurl.com/CALENDARIO-TURNI-SOUNDS` ✅

---

## WF3 — Reminder Pre-Servizio

Ogni giorno alle 9:00 controlla se ci sono servizi tra 2 giorni e manda reminder individuale.

```
▶ Ogni giorno 9:00
  ├─ Fetch getServiziJSON
  ├─ Fetch getContatti
  └─ Filtra servizi tra 2 giorni → IF destinatari → Invia WA
```

**Prerequisiti:** stessi di WF2

---

## WF4 — Inbound WhatsApp Handler

Risponde ai messaggi in arrivo sull'istanza `sounds-torino` con info su turni e scaletta.

```
▶ Webhook POST /webhook/turni-sounds-wa-inbound
  └─ Process & Reply
      ├─ "quando suono?" → prossimi 4 servizi
      ├─ "scaletta" → scaletta prossimo servizio
      └─ default → help message
```

**Prerequisiti:**
- Istanza `sounds-torino` Evolution API attiva
- Configurare webhook Evolution API → URL n8n webhook

---

## UTILITY — Fetch WA Groups

Workflow manuale per recuperare i group JID. Eseguire dall'UI n8n quando serve trovare l'ID del gruppo Sounds Torino su Evolution API (istanza `whatsapp` di Natan).

---

## Procedura per attivare WF2/3/4

1. Creare istanza `sounds-torino` su Evolution API
2. Associare numero WhatsApp dedicato
3. Aggiornare WF4: configurare webhook Evolution API → `https://n8n.resetonline.eu/webhook/turni-sounds-wa-inbound`
4. Attivare WF2, WF3, WF4 su UI n8n (già configurati con istanza `sounds-torino`)
5. Eseguire UTILITY per recuperare group JID (se necessario per future feature)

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

*Ultimo aggiornamento: 2026-12-01 — GAS deployment v53*
