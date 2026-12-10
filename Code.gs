// ============================================================
// TURNI SOUNDS — Google Apps Script Web App
// Mobile-first. Accesso pubblico. Zero licenze.
// ============================================================

const SPREADSHEET_ID = '1QV_4sEf7BTYUfgG6kJYtKNCW5mTbpoxQj1Vimi7a6SU';

// Tab da escludere dalla lettura dei turni
const FOGLI_ESCLUSI = ['DATABASE BRANI', 'CONTATTI', 'User settings', 'LEGENDA', 'RIEPILOGO'];

function isFoglioEscluso(nomeFoglio) {
  const norm = String(nomeFoglio || '').trim().toUpperCase();
  return FOGLI_ESCLUSI.some(e => norm.includes(e.toUpperCase()));
}

// Classificazione label → gruppo (usata solo per colorare/raggruppare le persone).
// NON definisce indici: quelli vengono letti dalla riga 4 del foglio.
const LABEL_GROUP = {
  'VOCE 1':          'voci',
  'VOCE 2':          'voci',
  'VOCE 3':          'voci',
  'TASTIERE':        'band',
  'PIANO':           'band',
  'CHIT. ACUSTICA':  'band',
  'CHIT. ELETTRICA': 'band',
  'BASSO':           'band',
  'BATTERIA':        'band',
  'MIXER':           'regia',
  'LUCI':            'regia',
  'DIRETTA':         'regia',
};

// ============================================================
// RILEVAZIONE DINAMICA COLONNE dalla riga 4 del foglio
// Restituisce:
//   ruoliCols  → [{col, label, group}]  (tutto tranne BRANI/NOTE/PULIZIA)
//   braniCols  → [idx, ...]
//   noteCol    → idx (o null)
//   puliziaCol → idx (o null)
// ============================================================
function rilevaColonne(foglio) {
  const lastCol   = foglio.getLastColumn();
  const headerRow = foglio.getRange(4, 1, 1, lastCol).getValues()[0];

  const ruoliCols  = [];
  const braniCols  = [];
  let   noteCol    = null;
  let   puliziaCol = null;

  headerRow.forEach((cell, i) => {
    const label = String(cell).trim().toUpperCase();
    if (!label) return;

    if (label === 'BRANI') {
      braniCols.push(i);
    } else if (label === 'NOTE') {
      noteCol = i;
    } else if (label.includes('PULIZIA')) {
      puliziaCol = i;
    } else if (LABEL_GROUP[label] !== undefined) {
      ruoliCols.push({ col: i, label: label, group: LABEL_GROUP[label] });
    }
  });

  return { ruoliCols, braniCols, noteCol, puliziaCol, lastCol };
}

// ============================================================
// ENTRY POINT WEB APP
// ============================================================
function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  // ?action=health → health-check struttura foglio (senza dati personali)
  if (params.action === 'health') {
    return ContentService
      .createTextOutput(JSON.stringify(getHealth()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ?debug=1 → risponde con JSON diagnostico (protetto con token)
  if (params.debug === '1' && params.token === 'ts2026diag') {
    return ContentService
      .createTextOutput(JSON.stringify(debugBrani(), null, 2))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ?action=getServiziJSON → REST endpoint per n8n (WF1, WF2, WF3, WF4)
  if (params.action === 'getServiziJSON') {
    return ContentService
      .createTextOutput(JSON.stringify(getServiziJSON()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ?action=getContatti → REST endpoint per n8n (tab CONTATTI) — protetto con token
  if (params.action === 'getContatti' && params.token === 'ts2026api') {
    return ContentService
      .createTextOutput(JSON.stringify(getContatti()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ?action=getPersone → lista nomi per il dropdown (chiamata da fetch() nel client)
  if (params.action === 'getPersone') {
    return ContentService
      .createTextOutput(JSON.stringify(getPersone()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ?action=getServizi → dati completi per il client (chiamata da fetch() nel client)
  if (params.action === 'getServizi') {
    return ContentService
      .createTextOutput(JSON.stringify(getServiziProssimi()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ?action=getStorico&persona=NOME → storico servizi passati per persona
  if (params.action === 'getStorico' && params.persona) {
    return ContentService
      .createTextOutput(JSON.stringify(getStorico(params.persona)))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ?action=getRepertorio → repertorio completo dal tab DATABASE BRANI
  if (params.action === 'getRepertorio') {
    return ContentService
      .createTextOutput(JSON.stringify(getRepertorio()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Nessun action → redirect a GitHub Pages (preserva il TinyURL)
  // ⚠️ Viewport meta tag obbligatorio: senza, mobile browser usa larghezza desktop → tutto minuscolo
  return HtmlService.createHtmlOutput(
    '<!DOCTYPE html><html><head>' +
    '<meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="refresh" content="0;url=https://natangallo.github.io/turni-sounds-webapp/">' +
    '<title>Turni Sounds</title>' +
    '<style>*{margin:0;padding:0;box-sizing:border-box}' +
    'body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;' +
    'background:#000;color:#fff;display:flex;flex-direction:column;' +
    'align-items:center;justify-content:center;height:100vh;gap:14px;text-align:center}' +
    '.icon{width:56px;height:56px;border-radius:12px;background:#fff;color:#000;' +
    'display:flex;align-items:center;justify-content:center;font-weight:900;' +
    'font-size:28px;letter-spacing:-1px;animation:pulse 1.4s ease-in-out infinite}' +
    'p{font-size:14px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;opacity:.7}' +
    '@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}' +
    '</style></head><body>' +
    '<div class="icon">S</div>' +
    '<p>Reindirizzamento…</p>' +
    '</body></html>'
  ).setTitle('Turni Sounds');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * DEBUG — chiama questa dal client o da Apps Script direttamente.
 * Restituisce: chiavi del DB brani + valori grezzi letti dalle colonne BRANI.
 */
function debugBrani() {
  const ss     = SpreadsheetApp.openById(SPREADSHEET_ID);
  const braniDB = getBraniDB();
  const out    = { dbSize: Object.keys(braniDB).length, dbSample: [], fogli: [] };

  // Mostra prime 5 chiavi del DB (con youtube)
  Object.entries(braniDB).slice(0, 10).forEach(([k, v]) => {
    out.dbSample.push({ key: k, youtube: v.youtube });
  });

  // Per ogni tab mensile: valori grezzi + risultato lookup
  ss.getSheets().forEach(foglio => {
    const nome = foglio.getName().trim().toUpperCase();
    if (isFoglioEscluso(nome)) return;
    const cols = rilevaColonne(foglio);
    const dati = foglio.getRange(5, 1, foglio.getLastRow() - 4, cols.lastCol).getValues();
    const lookup = [];
    dati.forEach(riga => {
      cols.braniCols.forEach(b => {
        const v = (riga[b] || '').trim();
        if (!v) return;
        const hit = lookupBrano(braniDB, v);
        lookup.push({
          raw:      v,
          norm:     normalizza(v),
          found:    !!hit,
          youtube:  hit ? hit.youtube : null
        });
      });
    });
    if (lookup.length) out.fogli.push({ tab: foglio.getName(), braniCols: cols.braniCols, lookup });
  });

  return out;
}

// ============================================================
// API DATI — chiamate da client JS
// ============================================================

/**
 * Ping rapido per testare che google.script.run funzioni.
 */
function ping() { return 'pong'; }

/**
 * Restituisce tutti i servizi futuri con turni e brani.
 * Legge solo i tab dei mesi rilevanti (mese corrente + 2 mesi futuri)
 * per evitare letture lente su fogli storici.
 * Usa CacheService (TTL 5 min).
 */
function getServiziProssimi() {
  const cache  = CacheService.getScriptCache();
  const cached = cache.get('servizi_json');
  if (cached) return JSON.parse(cached);

  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);

  // Finestra temporale: da oggi a 90 giorni in avanti
  const limite = new Date(oggi);
  limite.setDate(limite.getDate() + 90);

  const braniDB   = getBraniDB();
  const risultati = [];

  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const fogli = ss.getSheets();

  fogli.forEach(foglio => {
    const nomeMese = foglio.getName().trim().toUpperCase();
    if (isFoglioEscluso(nomeMese)) return;

    // Salta i tab che sicuramente non contengono dati futuri
    // (euristica: se il nome contiene un anno passato, skip)
    const annoMatch = nomeMese.match(/\b(20\d{2})\b/);
    if (annoMatch && parseInt(annoMatch[1]) < oggi.getFullYear()) return;

    try {
      // Anno da cella C1 (fallback = anno corrente)
      const header = foglio.getRange(1, 1, 1, 3).getValues()[0];
      const anno   = parseInt(header[2]) || new Date().getFullYear();

      // Se il tab appartiene a un anno passato, skip
      if (anno < oggi.getFullYear()) return;

      const meseIndex = getMeseIndexOrNull(nomeMese);
      if (meseIndex !== null && anno === oggi.getFullYear() && meseIndex < oggi.getMonth()) return;
      const meseEff = meseIndex !== null ? meseIndex : 0;

      // Rileva colonne dalla riga 4
      const cols = rilevaColonne(foglio);
      const dati = foglio.getRange(5, 1, foglio.getLastRow() - 4, cols.lastCol).getValues();

      dati.forEach(riga => {
        const giornata = (riga[0] || '').toString().trim();
        const giorno   = parseInt(riga[1]);
        if (!giornata || !giorno || isNaN(giorno)) return;

        const dataServizio = new Date(anno, meseEff, giorno);
        dataServizio.setHours(0, 0, 0, 0);
        if (dataServizio < oggi) return;

        // Almeno un ruolo compilato?
        const haAttivita = cols.ruoliCols.some(r => (riga[r.col] || '').trim() !== '');
        if (!haAttivita) return;

        // Lista turni
        const turni = [];
        cols.ruoliCols.forEach(r => {
          const persona = (riga[r.col] || '').trim();
          if (persona) turni.push({ ruolo: r.label, persona, group: r.group });
        });

        // Lista brani con lookup YouTube
        const brani = [];
        cols.braniCols.forEach(b => {
          const branoRaw = (riga[b] || '').trim();
          if (!branoRaw) return;
          const dbEntry = lookupBrano(braniDB, branoRaw);
          brani.push({
            testo:    branoRaw,
            titolo:   dbEntry ? dbEntry.titolo   : branoRaw.split(' - ')[0],
            tonalita: dbEntry ? dbEntry.tonalita : (branoRaw.split(' - ')[1] || ''),
            youtube:  dbEntry ? dbEntry.youtube  : ''
          });
        });

        risultati.push({
          data:      dataServizio.getTime(),
          dataLabel: formatData(dataServizio),
          giornata:  capitalizza(giornata),
          turni,
          brani,
          note:    cols.noteCol    !== null ? (riga[cols.noteCol]    || '').trim() : '',
          pulizia: cols.puliziaCol !== null ? (riga[cols.puliziaCol] || '').trim() : ''
        });
      });

    } catch (err) {
      Logger.log('Errore foglio ' + foglio.getName() + ': ' + err.message);
    }
  });

  risultati.sort((a, b) => a.data - b.data);

  // Salva in cache per 16 minuti (960s, tenuto caldo da WF0 e invalidato da onEditNotify)
  try {
    cache.put('servizi_json', JSON.stringify(risultati), 960);
  } catch(e) {
    // Dati troppo grandi per la cache: ignora silenziosamente
  }

  return risultati;
}

/**
 * Storico servizi passati per una persona specifica.
 * - Legge i tab mensili (anno corrente e precedente)
 * - Filtra: solo servizi con dataServizio < oggi
 * - Filtra: solo servizi dove persona appare nei turni
 * - Ultimi 90 giorni, max 10 risultati, dal più recente
 * - Ogni elemento: { data, dataLabel, giornata, ruolo, group, brani[] }
 * - CacheService con chiave dinamica TTL 300s
 */
function getStorico(persona) {
  if (!persona) return [];
  const personaNorm = canonicalPersonaToken(persona);
  if (!personaNorm) return [];
  const cacheKey    = 'storico_v2_' + personaNorm;
  const cache       = CacheService.getScriptCache();
  const cached      = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  const limite = new Date(oggi); limite.setDate(limite.getDate() - 90);

  const braniDB   = getBraniDB();
  const risultati = [];
  const ss        = SpreadsheetApp.openById(SPREADSHEET_ID);
  const annoCorr  = oggi.getFullYear();

  ss.getSheets().forEach(foglio => {
    const nomeMese = foglio.getName().trim().toUpperCase();
    if (isFoglioEscluso(nomeMese)) return;

    // Leggi anno del tab: solo anno corrente e precedente per lo storico
    const annoMatch = nomeMese.match(/\b(20\d{2})\b/);
    let anno;
    if (annoMatch) {
      anno = parseInt(annoMatch[1]);
    } else {
      try {
        const header = foglio.getRange(1, 1, 1, 3).getValues()[0];
        anno = parseInt(header[2]) || annoCorr;
      } catch(e) { anno = annoCorr; }
    }
    // Salta anni troppo vecchi o futuri
    if (anno < annoCorr - 1 || anno > annoCorr) return;

    try {
      const meseIndex = getMeseIndex(nomeMese);
      const cols = rilevaColonne(foglio);
      const dati = foglio.getRange(5, 1, foglio.getLastRow() - 4, cols.lastCol).getValues();

      dati.forEach(riga => {
        const giornata = (riga[0] || '').toString().trim();
        const giorno   = parseInt(riga[1]);
        if (!giornata || !giorno || isNaN(giorno)) return;

        const dataServizio = new Date(anno, meseIndex, giorno);
        dataServizio.setHours(0, 0, 0, 0);

        // Solo passati e negli ultimi 90 giorni
        if (dataServizio >= oggi) return;
        if (dataServizio < limite) return;

        // Cerca persona nei turni
        let ruoloTrovato = null;
        let groupTrovato = null;
        for (const r of cols.ruoliCols) {
          const p = (riga[r.col] || '').trim();
          if (p && estraiPersoneDaCella(p).includes(personaNorm)) {
            ruoloTrovato = r.label;
            groupTrovato = r.group;
            break;
          }
        }
        if (!ruoloTrovato) return;

        // Lista brani
        const brani = [];
        cols.braniCols.forEach(b => {
          const branoRaw = (riga[b] || '').trim();
          if (!branoRaw) return;
          const dbEntry = lookupBrano(braniDB, branoRaw);
          brani.push({
            titolo:   dbEntry ? dbEntry.titolo   : branoRaw.split(' - ')[0],
            tonalita: dbEntry ? dbEntry.tonalita : (branoRaw.split(' - ')[1] || ''),
            youtube:  dbEntry ? dbEntry.youtube  : ''
          });
        });

        risultati.push({
          data:      dataServizio.getTime(),
          dataLabel: formatData(dataServizio),
          giornata:  capitalizza(giornata),
          ruolo:     ruoloTrovato,
          group:     groupTrovato,
          brani
        });
      });
    } catch (err) {
      Logger.log('getStorico errore foglio ' + foglio.getName() + ': ' + err.message);
    }
  });

  // Dal più recente, max 10
  risultati.sort((a, b) => b.data - a.data);
  const out = risultati.slice(0, 10);

  try { cache.put(cacheKey, JSON.stringify(out), 300); } catch(e) {}
  return out;
}

/**
 * Lista univoca di persone per il selettore nome.
 * Fonte primaria: tab CONTATTI (whitelist pulita); fallback sui tab mensili.
 * Usa CacheService (TTL 5 min).
 */
function getPersone() {
  const cache  = CacheService.getScriptCache();
  const cached = cache.get('persone_v2_json');
  if (cached) return JSON.parse(cached);

  const ss      = SpreadsheetApp.openById(SPREADSHEET_ID);
  const persone = new Set();

  try {
    const foglioContatti = ss.getSheetByName('CONTATTI');
    if (foglioContatti && foglioContatti.getLastRow() >= 2) {
      const righe = foglioContatti.getRange(2, 1, foglioContatti.getLastRow() - 1, 1).getValues();
      righe.forEach(r => {
        const nome = canonicalPersonaToken(r[0]);
        if (nome) persone.add(nome);
      });
    }
  } catch(e) {
    Logger.log('Errore lettura CONTATTI in getPersone: ' + e.message);
  }

  if (persone.size === 0) {
    const annoCorr = new Date().getFullYear();
    ss.getSheets().forEach(foglio => {
      const nomeMese = foglio.getName().trim().toUpperCase();
      if (isFoglioEscluso(nomeMese)) return;
      try {
        // Leggi l'anno dal tab (cella C1); accetta anno corrente e precedente
        const header = foglio.getRange(1,1,1,3).getValues()[0];
        const anno   = parseInt(header[2]) || annoCorr;
        if (anno < annoCorr - 1) return; // ignora tab di anni molto passati

        const cols = rilevaColonne(foglio);
        if (foglio.getLastRow() < 5) return;
        const dati = foglio.getRange(5, 1, foglio.getLastRow() - 4, cols.lastCol).getValues();

        dati.forEach(riga => {
          const giorno = parseInt(riga[1]);
          if (!giorno || isNaN(giorno)) return;
          cols.ruoliCols.forEach(r => {
            const p = (riga[r.col] || '').trim();
            if (p) persone.add(p.toUpperCase());
          });
        });
      } catch(e) {}
    });
  }

  const risultato = Array.from(persone).sort((a, b) => a.localeCompare(b, 'it'));
  try { cache.put('persone_v2_json', JSON.stringify(risultato), 960); } catch(e) {}
  return risultato;
}

// ============================================================
// HELPERS
// ============================================================

function getBraniDB() {
  const db = {};
  try {
    const foglio = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('DATABASE BRANI');
    if (!foglio) return db;
    const dati = foglio.getRange(2, 1, foglio.getLastRow() - 1, 4).getValues();
    dati.forEach(riga => {
      const titolo   = (riga[0] || '').trim();
      const tonalita = (riga[1] || '').trim();
      const youtube  = (riga[2] || '').trim();
      const colD     = (riga[3] || '').trim(); // "TITOLO - TONALITÀ" (può essere vuota)
      if (!titolo) return;

      const entry = { titolo, tonalita, youtube };

      // Strategia 1: colonna D esplicita
      if (colD) {
        db[colD]            = entry;
        db[normalizza(colD)] = entry;
      }
      // Strategia 2: costruita da A + B
      if (titolo && tonalita) {
        const k = titolo + ' - ' + tonalita;
        db[k]            = entry;
        db[normalizza(k)] = entry;
      }
      // Strategia 3: solo titolo (fallback last-resort)
      db[normalizza(titolo)] = entry;
    });
  } catch(e) {
    Logger.log('Errore getBraniDB: ' + e.message);
  }
  return db;
}

/**
 * Cerca un brano nel DB con tolleranza su spazi e maiuscole.
 * Prova: stringa esatta → normalizzata → solo titolo (prima parte prima di " - ").
 */
function lookupBrano(braniDB, raw) {
  if (!raw) return null;
  return braniDB[raw]
      || braniDB[normalizza(raw)]
      || braniDB[normalizza(raw.split(' - ')[0])]
      || null;
}

// Ricava l'indice 0-based del mese dal nome del tab.
// Supporta: "NOVEMBRE", "NOVEMBRE 2026", "11-2026", "11/2026"
function getMeseIndexOrNull(nomeTab) {
  const MESI_IT = {
    'GENNAIO':1,'FEBBRAIO':2,'MARZO':3,'APRILE':4,'MAGGIO':5,'GIUGNO':6,
    'LUGLIO':7,'AGOSTO':8,'SETTEMBRE':9,'OTTOBRE':10,'NOVEMBRE':11,'DICEMBRE':12
  };
  for (const [nome, num] of Object.entries(MESI_IT)) {
    if (nomeTab.includes(nome)) return num - 1;
  }
  const match = nomeTab.match(/(\d{1,2})[\/\-](\d{4})/);
  if (match) return parseInt(match[1]) - 1;
  return null;
}

function getMeseIndex(nomeTab) {
  const idx = getMeseIndexOrNull(nomeTab);
  return idx !== null ? idx : 0;
}

const PERSONA_ALIASES = {
  'DEBORAH': 'DEBORA',
  'FRANCO':  'FRANK',
  'ANTONIO': 'ANTONINO',
  'ANTO':    'ANTONINO',
  'VINCI':   'VINCENZO',
  'CHRIS':   'CHRISTIAN',
};

function normalizza(str) {
  return String(str || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function canonicalPersonaToken(str) {
  const norm = normalizza(
    String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[*?()[\]]+/g, ' ')
  );
  return PERSONA_ALIASES[norm] || norm;
}

function estraiPersoneDaCella(cell) {
  const norm = normalizza(String(cell || '').replace(/[*?()[\]]+/g, ' '));
  if (!norm) return [];
  return norm
    .split(/\s*(?:\/|-|,|&|\+)\s*/)
    .map(t => canonicalPersonaToken(t))
    .filter(Boolean);
}

function capitalizza(str) {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function formatData(d) {
  const giorni = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
  const mesi   = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
  return `${giorni[d.getDay()]} ${d.getDate()} ${mesi[d.getMonth()]} ${d.getFullYear()}`;
}

function formatDataISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// ============================================================
// ENDPOINT REST PER N8N
// ============================================================

/**
 * Restituisce i servizi prossimi in formato JSON pulito per n8n.
 * Include data_iso (YYYY-MM-DD), data (label leggibile), voci/band/regia arrays, brani.
 */
function getServiziJSON() {
  const servizi = getServiziProssimi();
  return servizi.map(s => {
    const d = new Date(s.data);
    // Raggruppa turni per gruppo
    const voci   = s.turni.filter(t => t.group === 'voci').map(t => t.persona);
    const band   = s.turni.filter(t => t.group === 'band').map(t => t.persona);
    const regia  = s.turni.filter(t => t.group === 'regia').map(t => t.persona);
    return {
      data:      s.dataLabel,
      data_iso:  formatDataISO(d),
      giornata:  s.giornata,
      voci,
      band,
      regia,
      brani:     s.brani,
      note:      s.note,
      pulizia:   s.pulizia
    };
  });
}

/**
 * Legge il tab CONTATTI dal foglio Google.
 * Struttura attesa: colonne NOME | TELEFONO | NOTIFICHE
 * Restituisce array di oggetti { NOME, TELEFONO, NOTIFICHE }
 */
function getContatti() {
  try {
    const ss     = SpreadsheetApp.openById(SPREADSHEET_ID);
    const foglio = ss.getSheetByName('CONTATTI');
    if (!foglio) return [];
    const lastRow = foglio.getLastRow();
    if (lastRow < 2) return [];
    const dati    = foglio.getRange(2, 1, lastRow - 1, 3).getValues();
    return dati
      .filter(r => r[0] && r[1])
      .map(r => ({
        NOME:       String(r[0]).trim().toUpperCase(),
        TELEFONO:   String(r[1]).trim(),
        NOTIFICHE:  String(r[2]).trim().toUpperCase() === 'SI' ? 'SI' : 'NO'
      }));
  } catch(e) {
    Logger.log('Errore getContatti: ' + e.message);
    return [];
  }
}

/**
 * Restituisce il repertorio completo dal tab DATABASE BRANI.
 * Formato: [{titolo, tonalita, youtube}]
 * Ordinato per titolo alfabetico.
 * Usa CacheService TTL 600s (il repertorio cambia raramente).
 */
function getRepertorio() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('repertorio_json');
  if (cached) return JSON.parse(cached);

  const risultati = [];
  try {
    const foglio = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('DATABASE BRANI');
    if (!foglio) return risultati;
    const lastRow = foglio.getLastRow();
    if (lastRow < 2) return risultati;
    const dati = foglio.getRange(2, 1, lastRow - 1, 3).getValues();
    dati.forEach(riga => {
      const titolo   = (riga[0] || '').trim();
      const tonalita = (riga[1] || '').trim();
      const youtube  = (riga[2] || '').trim();
      if (!titolo) return;
      risultati.push({ titolo, tonalita, youtube });
    });
  } catch(e) {
    Logger.log('Errore getRepertorio: ' + e.message);
  }
  risultati.sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
  try { cache.put('repertorio_json', JSON.stringify(risultati), 600); } catch(e) {}
  return risultati;
}

// ============================================================
// HEALTH CHECK & CACHE INVALIDATION TRIGGER
// ============================================================

/**
 * Health-check struttura foglio Google per monitoring (nessun dato personale esposto).
 */
function getHealth() {
  const ss          = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheets      = ss.getSheets();
  const hasBraniDB  = !!ss.getSheetByName('DATABASE BRANI');
  const hasContatti = !!ss.getSheetByName('CONTATTI');
  const annoCorr    = new Date().getFullYear();

  const monthlyTabs = [];
  sheets.forEach(foglio => {
    const nome = foglio.getName().trim();
    if (isFoglioEscluso(nome)) return;
    try {
      const cols   = rilevaColonne(foglio);
      const header = foglio.getRange(1, 1, 1, 3).getValues()[0];
      const anno   = parseInt(header[2]) || null;
      monthlyTabs.push({
        tab:       nome,
        anno,
        ruoliCols: cols.ruoliCols.length,
        braniCols: cols.braniCols.length
      });
    } catch (err) {
      monthlyTabs.push({ tab: nome, error: err.message });
    }
  });

  const activeTabsOk = monthlyTabs.some(t => (!t.anno || t.anno >= annoCorr) && t.ruoliCols > 0);
  if (hasBraniDB && activeTabsOk) {
    try {
      const cache = CacheService.getScriptCache();
      if (!cache.get('servizi_json')) getServiziProssimi();
      if (!cache.get('persone_v2_json')) getPersone();
    } catch (e) {}
  }
  return {
    ok:               hasBraniDB && activeTabsOk,
    version:          'v56',
    hasBraniDB,
    hasContatti,
    sheetsCount:      sheets.length,
    monthlyTabsCount: monthlyTabs.length,
    timestamp:        new Date().toISOString()
  };
}

/**
 * Trigger installable OnEdit: invalida CacheService quando un tab mensile cambia.
 */
function onEditNotify(e) {
  try {
    const foglio = e.range.getSheet();
    const nomeFoglio = foglio.getName().trim().toUpperCase();

    // Aggiornamento CONTATTI: invalida whitelist persone
    if (nomeFoglio === 'CONTATTI') {
      CacheService.getScriptCache().remove('persone_v2_json');
      return;
    }

    // Aggiornamento DATABASE BRANI: invalida servizi e repertorio
    if (nomeFoglio === 'DATABASE BRANI') {
      CacheService.getScriptCache().removeAll(['servizi_json', 'repertorio_json']);
      return;
    }

    // Escludi tab non mensili
    if (isFoglioEscluso(nomeFoglio)) return;

    const riga = e.range.getRow();
    if (riga < 5) return; // header

    const giorno = parseInt(foglio.getRange(riga, 2).getValue());
    if (!giorno || isNaN(giorno)) return;

    Logger.log('onEditNotify: modifica su ' + nomeFoglio + ' riga ' + riga);

    // Invalida cache per forzare reload dati aggiornati
    CacheService.getScriptCache().removeAll(['servizi_json', 'persone_v2_json']);

  } catch(err) {
    Logger.log('onEditNotify error: ' + err.message);
  }
}
