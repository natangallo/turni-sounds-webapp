// Guard: GAS V8 non ha 'document' — innocuo se mai pushato fuori da docs/
if (typeof document !== 'undefined') {
(function () {
  'use strict';

  // ══════════════════════════════════════════════
  // CONFIG & CONSTANTS
  // ══════════════════════════════════════════════
  const GAS_API = 'https://script.google.com/macros/s/AKfycbwUddvhBsROuxgGTCDs6UTtq-0bCfdx-udogkBUSWjx33Lt7Z65HJHUJ44V9GBlhHEd/exec';
  const ICS_FEED_BASE        = 'https://n8n.resetonline.eu/webhook/turni-sounds-ics';
  const APP_SHORT_URL        = 'https://tinyurl.com/CALENDARIO-TURNI-SOUNDS';
  const CACHE_KEY_SERVIZI    = 'ts_cache_servizi';
  const CACHE_KEY_PERSONE    = 'ts_cache_persone';
  const CACHE_KEY_STORICO    = 'ts_cache_storico';
  const CACHE_KEY_REPERTORIO = 'ts_cache_repertorio';
  const CACHE_MAX_AGE_MS     = 60 * 60 * 1000;     // 1 ora
  const STALE_MAX_AGE_MS     = 7 * 24 * 60 * 60 * 1000; // 7 giorni (SWR boot istantaneo)
  const CACHE_REP_MAX_AGE_MS = 2 * 60 * 60 * 1000; // 2 ore
  const BOOT_TIMEOUT_MS      = 45000;
  const AVATAR_COLORS        = ['#6366f1','#8b5cf6','#ec4899','#f97316','#14b8a6','#3b82f6','#22c55e','#d97706'];
  const MESI_SHORT           = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];

  // ══════════════════════════════════════════════
  // STATE
  // ══════════════════════════════════════════════
  let themeState    = localStorage.getItem('ts_theme') || 'auto'; // auto | light | dark
  let servizi       = [];
  let personeList   = [];
  let personaFilt   = localStorage.getItem('ts_persona') || '';
  let storicoCache  = null;
  let repertorio    = [];
  let repState      = 'idle'; // idle | loading | ready | error
  let repQuery      = '';
  let sheetServizio = null;
  let isRefreshing  = false;
  let guideRendered = false;
  let guideOpener   = null;

  // ══════════════════════════════════════════════
  // ICONE PER RUOLO (inline SVG minimalisti)
  // ══════════════════════════════════════════════
  function micSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="9" y="2" width="6" height="11" rx="3"/>
      <path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/>
    </svg>`;
  }
  function keyboardSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2" y="6" width="20" height="12" rx="2"/>
      <line x1="6" y1="10" x2="6" y2="14"/><line x1="10" y1="10" x2="10" y2="14"/>
      <line x1="14" y1="10" x2="14" y2="14"/><line x1="18" y1="10" x2="18" y2="14"/>
      <line x1="8" y1="10" x2="8" y2="12"/><line x1="12" y1="10" x2="12" y2="12"/>
      <line x1="16" y1="10" x2="16" y2="12"/>
    </svg>`;
  }
  function guitarSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M11.2 15.8a4 4 0 1 0 5.6-5.6L7.5 1l-1.4 2.1 2.8 2.8-1.4 1.4-2.8-2.8L3 5.9l2.8 2.8-1.4 1.4L1.6 7.3 0 8.7l9.2 9.2"/>
      <circle cx="16" cy="8" r="1" fill="currentColor"/>
    </svg>`;
  }
  function bassSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M10 17a4 4 0 1 0 5.6-5.6L7 3 5 5l3 3-1.5 1.5L3.5 6 2 7.5l9 9"/>
      <line x1="17" y1="4" x2="20" y2="4"/><line x1="20" y1="4" x2="20" y2="7"/>
    </svg>`;
  }
  function drumSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="12" cy="9" rx="10" ry="4"/>
      <path d="M2 9v8a10 4 0 0 0 20 0V9"/>
      <line x1="8" y1="2" x2="4" y2="6"/><line x1="16" y1="2" x2="20" y2="6"/>
    </svg>`;
  }
  function slidersSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
      <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
      <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
      <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/>
      <line x1="17" y1="16" x2="23" y2="16"/>
    </svg>`;
  }
  function lightSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M15 14a5 5 0 1 0-6 0l-1 6h8l-1-6z"/>
      <line x1="9.5" y1="20" x2="14.5" y2="20"/>
    </svg>`;
  }
  function videoSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/>
    </svg>`;
  }

  const ROLE_ICONS = {
    'VOCE 1':          micSVG(),
    'VOCE 2':          micSVG(),
    'VOCE 3':          micSVG(),
    'TASTIERE':        keyboardSVG(),
    'PIANO':           keyboardSVG(),
    'CHIT. ACUSTICA':  guitarSVG(),
    'CHIT. ELETTRICA': guitarSVG(),
    'BASSO':           bassSVG(),
    'BATTERIA':        drumSVG(),
    'MIXER':           slidersSVG(),
    'LUCI':            lightSVG(),
    'DIRETTA':         videoSVG(),
  };

  // ══════════════════════════════════════════════
  // THEME (risolve auto -> light | dark una sola volta su [data-theme])
  // ══════════════════════════════════════════════
  function resolveTheme() {
    if (themeState !== 'auto') return themeState;
    const h = new Date().getHours();
    const osDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return (osDark || h >= 20 || h < 7) ? 'dark' : 'light';
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', resolveTheme());
    const icon = document.getElementById('theme-icon');
    if (icon) {
      icon.className = themeState === 'auto'
        ? 'fa-solid fa-circle-half-stroke'
        : themeState === 'dark'
          ? 'fa-solid fa-moon'
          : 'fa-solid fa-sun';
    }
  }

  function toggleTheme() {
    themeState = themeState === 'auto' ? 'dark' : themeState === 'dark' ? 'light' : 'auto';
    localStorage.setItem('ts_theme', themeState);
    applyTheme();
  }

  // ══════════════════════════════════════════════
  // UTILS & HELPERS
  // ══════════════════════════════════════════════
  const PERSONA_ALIASES = {
    DEBORAH: 'DEBORA',
    FRANCO:  'FRANK',
    ANTONIO: 'ANTONINO',
    ANTO:    'ANTONINO',
    VINCI:   'VINCENZO',
    CHRIS:   'CHRISTIAN',
  };

  function canonicalPersonaToken(str) {
    const norm = String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[*?()[\]]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
    return PERSONA_ALIASES[norm] || norm;
  }

  function extractPersonTokens(cell) {
    const raw = String(cell || '').replace(/[*?()[\]]+/g, ' ').trim();
    if (!raw) return [];
    return raw
      .split(/\s*(?:\/|-|,|&|\+)\s*/)
      .map(canonicalPersonaToken)
      .filter(Boolean);
  }

  function isMe(nome) {
    const target = canonicalPersonaToken(personaFilt);
    return Boolean(target && nome && extractPersonTokens(nome).includes(target));
  }

  function fmt(s) {
    return s ? s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) : '';
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function mon(d) {
    return MESI_SHORT[d.getMonth()];
  }

  function emptyState(icon, msg, extraHtml) {
    return `<div class="empty">
      <div class="icon"><i class="fa-solid ${icon}"></i></div>
      <p>${msg}</p>
      ${extraHtml || ''}
    </div>`;
  }

  // ══════════════════════════════════════════════
  // CALENDAR EXPORT HELPERS (Step A)
  // ══════════════════════════════════════════════
  const NON_EVENT_RE = /^(no\s+yous\s+night|nessuno|nessuna|sospeso|annullato|riposo|chiuso|life\s+sounds|prove|yous\s+conference|yous\s+night\s+in\s+trasferta)$/i;

  function isRealServizio(s) {
    if (!s) return false;
    const turni = Array.isArray(s.turni) ? s.turni : [];
    const hasValidTurn = turni.some(t => extractPersonTokens(t.persona).some(tok => !NON_EVENT_RE.test(tok)));
    return hasValidTurn || (Array.isArray(s.brani) && s.brani.length > 0);
  }

  function getRomeDateInfo(epochMs) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date(epochMs));
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const y = map.year;
    const m = map.month;
    const d = map.day;
    const noonUtc = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0));
    const nextUtc = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d) + 1, 12, 0, 0));
    const nextYmd = `${nextUtc.getUTCFullYear()}${String(nextUtc.getUTCMonth() + 1).padStart(2, '0')}${String(nextUtc.getUTCDate()).padStart(2, '0')}`;
    return {
      y, m, d,
      ymd: `${y}${m}${d}`,
      nextYmd,
      iso: `${y}-${m}-${d}`,
      dow: noonUtc.getUTCDay()
    };
  }

  function getEventSchedule(s) {
    const rome = getRomeDateInfo(s.data);
    if (rome.dow === 6) {
      return { ...rome, allDay: false, startTime: '180000', endTime: '200000', timeLabel: '18:00 – 20:00 (Sabato)' };
    }
    if (rome.dow === 0) {
      return { ...rome, allDay: false, startTime: '100000', endTime: '120000', timeLabel: '10:00 – 12:00 (Domenica)' };
    }
    return { ...rome, allDay: true, startTime: '', endTime: '', timeLabel: 'Tutto il giorno (orario in chat)' };
  }

  function buildEventCalendarContent(s, sched) {
    const turni = Array.isArray(s.turni) ? s.turni : [];
    const myTurns = personaFilt ? turni.filter(t => isMe(t.persona)) : [];
    const noteSuffix = s.note ? ` · ${s.note}` : '';
    const title = myTurns.length
      ? `Turni Sounds — ${myTurns.map(t => t.ruolo).join(' / ')}${noteSuffix}`
      : `Turni Sounds — ${s.giornata || s.dataLabel}${noteSuffix}`;

    const lines = [
      sched.allDay
        ? 'Evento infrasettimanale (orario da definire in chat).'
        : 'Orario indicativo standard (Sab 18-20 / Dom 10-12). Eventuali varianti sono gestite in chat.'
    ];
    if (myTurns.length) lines.push('Il tuo turno: ' + myTurns.map(t => `${t.ruolo}: ${t.persona}`).join(', '));
    if (s.note) lines.push(`Nota: ${s.note}`);
    if (s.pulizia) lines.push(`Pulizia palco: ${String(s.pulizia).replace(/\s*\n\s*/g, ' | ')}`);

    const grpMap = [['voci', 'Voci'], ['band', 'Band'], ['regia', 'Regia & Media']];
    const squadLines = [];
    for (const [key, label] of grpMap) {
      const members = turni.filter(t => t.group === key && extractPersonTokens(t.persona).some(tok => !NON_EVENT_RE.test(tok)));
      if (members.length) squadLines.push(`${label}: ` + members.map(t => `${t.ruolo} ${t.persona}`).join(' · '));
    }
    if (squadLines.length) lines.push('', 'Squadra:', ...squadLines);

    if (s.brani && s.brani.length) {
      lines.push('', 'Scaletta:');
      s.brani.forEach((b, i) => lines.push(`${i + 1}. ${b.titolo}${b.tonalita ? ` (${b.tonalita})` : ''}`));
    }
    lines.push('', `App: ${APP_SHORT_URL}`);

    return { title, description: lines.join('\n'), location: 'Sabaoth Church Torino' };
  }

  function buildGoogleCalendarUrl(s) {
    const sched = getEventSchedule(s);
    const { title, description, location } = buildEventCalendarContent(s, sched);
    const dates = sched.allDay
      ? `${sched.ymd}/${sched.nextYmd}`
      : `${sched.ymd}T${sched.startTime}/${sched.ymd}T${sched.endTime}`;
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: title,
      dates,
      ctz: 'Europe/Rome',
      location,
      details: description
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  function escapeIcsText(val) {
    return String(val || '')
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  function foldIcsLine(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const chunks = [];
    let current = '';
    let currentBytes = 0;
    for (const ch of line) {
      const chBytes = enc.encode(ch).length;
      if (currentBytes + chBytes > 75 && current.length > 0) {
        chunks.push(current);
        current = ' ' + ch;
        currentBytes = 1 + chBytes;
      } else {
        current += ch;
        currentBytes += chBytes;
      }
    }
    if (current) chunks.push(current);
    return chunks.join('\r\n');
  }

  function buildSingleEventIcs(s) {
    const sched = getEventSchedule(s);
    const { title, description, location } = buildEventCalendarContent(s, sched);
    const dtstamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Sounds Torino//Turni Sounds PWA//IT',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VTIMEZONE',
      'TZID:Europe/Rome',
      'X-LIC-LOCATION:Europe/Rome',
      'BEGIN:DAYLIGHT',
      'TZOFFSETFROM:+0100',
      'TZOFFSETTO:+0200',
      'TZNAME:CEST',
      'DTSTART:19700329T020000',
      'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
      'END:DAYLIGHT',
      'BEGIN:STANDARD',
      'TZOFFSETFROM:+0200',
      'TZOFFSETTO:+0100',
      'TZNAME:CET',
      'DTSTART:19701025T030000',
      'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
      'END:STANDARD',
      'END:VTIMEZONE',
      'BEGIN:VEVENT',
      `UID:turni-sounds-${sched.iso}-single@turnisounds.app`,
      `DTSTAMP:${dtstamp}`,
      sched.allDay ? `DTSTART;VALUE=DATE:${sched.ymd}` : `DTSTART;TZID=Europe/Rome:${sched.ymd}T${sched.startTime}`,
      sched.allDay ? `DTEND;VALUE=DATE:${sched.nextYmd}` : `DTEND;TZID=Europe/Rome:${sched.ymd}T${sched.endTime}`,
      `SUMMARY:${escapeIcsText(title)}`,
      `LOCATION:${escapeIcsText(location)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `URL:${APP_SHORT_URL}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return lines.map(foldIcsLine).join('\r\n') + '\r\n';
  }

  function downloadSingleEventIcs(s) {
    const ics = buildSingleEventIcs(s);
    const sched = getEventSchedule(s);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `turni-sounds-${sched.iso}.ics`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function getIcsFeedUrls(persona) {
    const httpsUrl = persona ? `${ICS_FEED_BASE}?persona=${encodeURIComponent(persona)}` : ICS_FEED_BASE;
    const webcalUrl = httpsUrl.replace(/^https?:\/\//i, 'webcal://');
    return { httpsUrl, webcalUrl };
  }

  function getYouTubeId(url) {
    if (!url) return null;
    const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|(?:embed|v)\/))([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function getScalettaYouTubeUrl(brani) {
    if (!brani || !brani.length) return null;
    const ids = brani.map(b => getYouTubeId(b.youtube)).filter(Boolean);
    if (!ids.length) return null;
    if (ids.length === 1) return 'https://www.youtube.com/watch?v=' + ids[0];
    return 'https://www.youtube.com/watch_videos?video_ids=' + ids.join(',');
  }

  function cacheLoad(key, maxAge) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const { ts, data } = JSON.parse(raw);
      if (Date.now() - ts > (maxAge || CACHE_MAX_AGE_MS)) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function cacheSave(key, data) {
    try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data })); } catch (e) {}
  }

  // ══════════════════════════════════════════════
  // NAVIGATION & PERSON SELECTION
  // ══════════════════════════════════════════════
  function switchTab(tabEl) {
    if (!tabEl) return;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    tabEl.classList.add('active');
    const viewId = tabEl.dataset.view;
    const viewEl = document.getElementById(viewId);
    if (viewEl) viewEl.classList.add('active');
    const content = document.getElementById('content');
    if (content) content.scrollTop = 0;

    if (viewId === 'view-repertorio') {
      if (repState === 'idle' || repState === 'error') {
        loadRepertorio(false);
      } else {
        renderRepertorio();
      }
    }
  }

  function switchToView(viewId) {
    const tab = document.querySelector(`.tab[data-view="${viewId}"]`);
    if (tab) switchTab(tab);
  }

  function selectPersona(val, goHome) {
    personaFilt = val || '';
    localStorage.setItem('ts_persona', personaFilt);
    const sel = document.getElementById('persona-select');
    if (sel) sel.value = personaFilt;
    renderAll();
    if (goHome && personaFilt) switchToView('view-home');
    loadStorico(personaFilt, false);
  }

  // ══════════════════════════════════════════════
  // HOME / DASHBOARD PERSONALE
  // ══════════════════════════════════════════════
  function avatarHtml(nome, size) {
    size = size || 40;
    const parts = (nome || '').trim().split(' ');
    const initials = parts.slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
    const color = AVATAR_COLORS[(nome || 'A').charCodeAt(0) % AVATAR_COLORS.length];
    const url = window._avatars && window._avatars[(nome || '').toUpperCase().trim()];
    if (url) {
      return `<img class="avatar-img" src="${esc(url)}" width="${size}" height="${size}" onerror="this.style.display='none'" style="border-radius:50%;object-fit:cover;width:${size}px;height:${size}px">`;
    }
    return `<div class="avatar-initials" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px;background:${color}">${initials}</div>`;
  }

  function calcStats(miei) {
    const ruoliCount = {};
    miei.forEach(s => {
      const t = s.turni.find(item => isMe(item.persona));
      if (t) ruoliCount[t.group] = (ruoliCount[t.group] || 0) + 1;
    });
    const topEntry = Object.entries(ruoliCount).sort((a, b) => b[1] - a[1])[0];
    const labels = {
      voci:  '<i class="fa-solid fa-microphone"></i> Voci',
      band:  '<i class="fa-solid fa-guitar"></i> Band',
      regia: '<i class="fa-solid fa-sliders"></i> Regia',
    };
    return {
      prossimi:       miei.length,
      strumentoTop:   topEntry ? (labels[topEntry[0]] || esc(topEntry[0])) : '—',
      strumentoCount: topEntry ? topEntry[1] : 0,
    };
  }

  function renderOnboarding() {
    const chipsHtml = personeList.length
      ? `<div class="home-onboarding-grid">
          ${personeList.map(p => `<button class="onboarding-chip" type="button" data-onboarding-persona="${esc(p)}">${esc(fmt(p))}</button>`).join('')}
        </div>`
      : `<div class="home-welcome-hint">Caricamento elenco nomi in corso… puoi anche usare il selettore in alto.</div>`;

    return `<div class="home-welcome">
      <div class="home-welcome-logo" aria-hidden="true">
        <svg viewBox="0 0 512 512">
          <text x="256" y="348" text-anchor="middle" fill="currentColor" font-family="Montserrat, Arial Black, sans-serif" font-weight="900" font-size="300" letter-spacing="-10">S</text>
          <rect x="196" y="392" width="120" height="16" rx="8" fill="currentColor" fill-opacity="0.85"/>
        </svg>
      </div>
      <div class="home-welcome-title">Chi sei?</div>
      <p class="home-welcome-sub">Tocca il tuo nome qui sotto per vedere i tuoi turni, i brani da preparare e lo storico.</p>
      ${chipsHtml}
      <button class="onboarding-guide-btn" type="button" data-action="open-guide">
        <i class="fa-regular fa-circle-question"></i> Come funziona l'app
      </button>
    </div>`;
  }

  function renderHome() {
    const el = document.getElementById('home-content');
    if (!el) return;

    if (!personaFilt) {
      el.innerHTML = renderOnboarding();
      return;
    }

    const oggi = new Date();
    oggi.setHours(0, 0, 0, 0);
    const miei     = servizi.filter(s => s.turni.some(t => isMe(t.persona)));
    const prossimo = miei[0];
    const stats    = calcStats(miei);
    const nome1    = fmt(personaFilt.split(' ')[0]);

    let html = `<div class="home-greeting">
      ${avatarHtml(personaFilt, 48)}
      <div class="home-greeting-text">
        <div class="home-ciao">Ciao ${esc(nome1)}</div>
        <div class="home-sub">${stats.prossimi} ${stats.prossimi === 1 ? 'turno' : 'turni'} in programma</div>
      </div>
      <button class="guide-pill-btn" id="guide-open-btn" type="button" data-action="open-guide">
        <i class="fa-regular fa-circle-question"></i> Guida
      </button>
    </div>`;

    if (prossimo) {
      const d          = new Date(prossimo.data);
      const diff       = Math.round((prossimo.data - oggi.getTime()) / 86400000);
      const countLabel = diff === 0 ? 'Oggi!' : diff === 1 ? 'Domani' : `tra ${diff} giorni`;
      const mioT       = prossimo.turni.find(t => isMe(t.persona));
      const icon       = mioT ? (ROLE_ICONS[mioT.ruolo] || '') : '';
      const grp        = mioT?.group || 'band';
      const compagni   = prossimo.turni.filter(t => !isMe(t.persona));
      const playlist   = getScalettaYouTubeUrl(prossimo.brani);

      const braniHtml = prossimo.brani.length ? `
        <div class="home-brani-list">
          <div class="home-section-label" style="margin-bottom:8px"><i class="fa-solid fa-music"></i> Brani</div>
          ${prossimo.brani.map((b, i) => `
            <div class="home-brano-row">
              <div class="home-brano-idx">${i + 1}</div>
              <div class="home-brano-info">
                <div class="home-brano-titolo">${esc(b.titolo)}</div>
                <div class="home-brano-tona">${esc(b.tonalita || '—')}</div>
              </div>
              ${b.youtube
                ? `<a class="home-yt-btn" href="${esc(b.youtube)}" target="_blank" rel="noopener noreferrer" aria-label="Apri ${esc(b.titolo)} su YouTube"><i class="fa-brands fa-youtube"></i></a>`
                : `<span class="home-yt-btn disabled" aria-hidden="true"><i class="fa-brands fa-youtube"></i></span>`}
            </div>`).join('')}
          ${playlist ? `<div style="margin-top:12px">
            <a class="apri-tutti-btn" href="${esc(playlist)}" target="_blank" rel="noopener noreferrer">
              <i class="fa-brands fa-youtube"></i> Apri playlist su YouTube
            </a></div>` : ''}
        </div>` : '';

      html += `<div class="home-prossimo-card" data-sheet-idx="${servizi.indexOf(prossimo)}">
        <div class="home-card-top">
          <div class="home-card-datepill">
            <div class="num">${d.getDate()}</div>
            <div class="mon">${mon(d)}</div>
          </div>
          <div class="home-card-info">
            <div class="home-card-countdown">${countLabel}</div>
            <div class="home-card-giornata">${esc(prossimo.giornata)}</div>
            <span class="chip chip-flat-${grp}" style="margin-top:6px">${icon} ${esc(mioT?.ruolo || '')}</span>
          </div>
        </div>
        ${compagni.length ? `
          <div class="home-team-row">
            <div class="home-section-label"><i class="fa-solid fa-users"></i> Con te</div>
            <div class="home-avatars-wrap">
              ${compagni.slice(0, 6).map(t => `
                <div class="home-avatar-item">
                  ${avatarHtml(t.persona, 36)}
                  <div class="home-avatar-name">${esc(fmt(t.persona.split(' ')[0]))}</div>
                </div>`).join('')}
            </div>
          </div>` : ''}
        ${braniHtml}
      </div>`;
    } else {
      html += `<div class="home-no-turni"><i class="fa-solid fa-mug-hot"></i><p>Nessun turno in programma</p></div>`;
    }

    html += `<div class="home-stats-bar">
      <div class="home-stat"><div class="home-stat-val">${stats.prossimi}</div><div class="home-stat-lbl">turni in arrivo</div></div>
      <div class="home-stat"><div class="home-stat-val">${stats.strumentoCount}</div><div class="home-stat-lbl">${stats.strumentoTop}</div></div>
    </div>`;

    if (miei.length > 1) {
      html += `<div class="home-section-label home-section-pad"><i class="fa-regular fa-calendar"></i> Prossimamente</div><div class="home-mini-list">`;
      miei.slice(1).forEach(s => {
        const d = new Date(s.data);
        const t = s.turni.find(item => isMe(item.persona));
        html += `<div class="home-mini-row" data-sheet-idx="${servizi.indexOf(s)}">
          <div class="home-mini-datepill">
            <div class="num">${d.getDate()}</div>
            <div class="mon">${mon(d)}</div>
          </div>
          <div class="home-mini-info">
            <div class="home-mini-giornata">${esc(s.giornata)}</div>
            <span class="chip chip-flat-${t?.group || 'band'}" style="font-size:11px;margin-top:4px">${esc(t?.ruolo || '')}</span>
          </div>
          <i class="fa-solid fa-chevron-right home-mini-arrow"></i>
        </div>`;
      });
      html += `</div>`;
    }

    const { httpsUrl, webcalUrl } = getIcsFeedUrls(personaFilt);
    html += `<div class="home-section-label home-section-pad"><i class="fa-regular fa-calendar-check"></i> Sincronizza calendario</div>
    <div class="home-cal-sync">
      <div class="home-cal-desc">
        I tuoi turni sul calendario (<strong class="home-cal-slot">Sab 18–20 · Dom 10–12</strong> indicativi).
      </div>
      <div class="home-cal-actions">
        <a class="home-cal-btn home-cal-btn-primary" href="${esc(webcalUrl)}">
          <i class="fa-brands fa-apple"></i> Iscriviti su Apple / iOS
        </a>
        <button type="button" class="home-cal-btn" data-action="copy-ics-url" data-copy-url="${esc(httpsUrl)}">
          <i class="fa-regular fa-copy"></i> <span data-copy-label>Copia URL .ics</span>
        </button>
      </div>
      <div class="home-cal-hint">
        Su Google Calendar aggiungi il singolo turno dalla scheda per aggiornamento immediato (il feed da URL su Google aggiorna fino a 24h).
      </div>
    </div>`;

    html += `<div id="storico-section"><div class="storico-loading">Carico storico…</div></div>
    <button class="home-guide-footer" type="button" data-action="open-guide">
      <span class="home-guide-footer-icon"><i class="fa-regular fa-circle-question"></i></span>
      <span class="home-guide-footer-text">
        <div class="home-guide-footer-title">Guida &amp; info sull'app</div>
        <div class="home-guide-footer-sub">Come funzionano turni, scalette, notifiche e calendario</div>
      </span>
      <i class="fa-solid fa-chevron-right home-guide-footer-chev"></i>
    </button>`;
    el.innerHTML = html;
    loadStorico(personaFilt, false);
  }

  function loadStorico(persona, force) {
    if (!persona) { renderStoricoSection([]); return; }

    if (!force) {
      const cached = cacheLoad(CACHE_KEY_STORICO, CACHE_MAX_AGE_MS);
      if (cached && cached.p === persona && Array.isArray(cached.data)) {
        storicoCache = { persona, data: cached.data };
        renderStoricoSection(cached.data);
      }
    }

    fetch(GAS_API + '?action=getStorico&persona=' + encodeURIComponent(persona))
      .then(r => r.json())
      .then(data => {
        storicoCache = { persona, data };
        cacheSave(CACHE_KEY_STORICO, { p: persona, data });
        renderStoricoSection(data);
      })
      .catch(() => {
        if (!storicoCache || storicoCache.persona !== persona) renderStoricoSection([]);
      });
  }

  function renderStoricoSection(storico) {
    const el = document.getElementById('storico-section');
    if (!el) return;
    if (!storico || !storico.length) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = `
      <div class="home-section-label home-section-pad"><i class="fa-solid fa-clock-rotate-left"></i> Storico</div>
      <div class="storico-section">
        ${storico.slice(0, 8).map(s => {
          const d = new Date(s.data);
          const braniLabel = s.brani && s.brani.length
            ? s.brani.map(b => b.titolo).join(' · ')
            : '';
          return `<div class="storico-item">
            <div class="storico-datepill">
              <div class="num">${d.getDate()}</div>
              <div class="mon">${mon(d)}</div>
            </div>
            <div class="storico-info">
              <div class="storico-giornata">${esc(s.giornata)}</div>
              ${braniLabel ? `<div class="storico-brani">${esc(braniLabel)}</div>` : ''}
            </div>
            <span class="chip chip-flat-${s.group || 'band'} storico-chip" style="font-size:10px">${esc(s.ruolo || '')}</span>
          </div>`;
        }).join('')}
      </div>`;
  }

  // ══════════════════════════════════════════════
  // VIEW: EVENTI
  // ══════════════════════════════════════════════
  function cardFeatured(s) {
    const d = new Date(s.data);
    const noteHtml = s.note
      ? `<div class="cf-note"><i class="fa-solid fa-circle-info"></i><span>${esc(s.note)}</span></div>` : '';
    const puliziaHtml = s.pulizia
      ? `<div class="cf-pulizia"><i class="fa-solid fa-broom"></i><span><strong>Pulizia palco:</strong>${esc(s.pulizia)}</span></div>` : '';

    const renderGroup = (lista, grp, label) => !lista.length ? '' : `
      <div class="group-block">
        <div class="group-label">${label}</div>
        <div class="team-list">${lista.map(t => {
          const me   = isMe(t.persona);
          const icon = ROLE_ICONS[t.ruolo] || '';
          return `<div class="team-row ${me ? 'tr-me' : 'tr-' + grp}">
            <span class="tr-emoji">${icon}</span>
            <span class="tr-name">${esc(fmt(t.persona))}</span>
            <span class="tr-role">${esc(t.ruolo)}</span>
          </div>`;
        }).join('')}</div>
      </div>`;

    const cfPlaylistUrl = getScalettaYouTubeUrl(s.brani);
    const braniHtml = !s.brani.length ? '' : `
      <div class="cf-brani">
        <div class="brani-title"><i class="fa-solid fa-list-ol"></i> Scaletta</div>
        ${s.brani.map((b, i) => `
          <div class="brano-row">
            <div class="brano-idx">${i + 1}</div>
            <div class="brano-info">
              <div class="brano-titolo">${esc(b.titolo)}</div>
              <div class="brano-tona">Tonalità <strong>${esc(b.tonalita || '—')}</strong></div>
            </div>
            <div class="tona-badge">${esc(b.tonalita || '?')}</div>
            <a class="yt-big${b.youtube ? '' : ' disabled'}" href="${esc(b.youtube || '#')}" target="_blank" rel="noopener noreferrer" aria-label="Apri ${esc(b.titolo)} su YouTube">
              <i class="fa-brands fa-youtube"></i>
            </a>
          </div>`).join('')}
        ${cfPlaylistUrl ? `<div style="margin-top:12px">
          <a class="apri-tutti-btn" href="${esc(cfPlaylistUrl)}" target="_blank" rel="noopener noreferrer">
            <i class="fa-brands fa-youtube"></i> Apri playlist su YouTube
          </a></div>` : ''}
      </div>`;

    return `
      <div class="card-featured" data-sheet-idx="0">
        <div class="cf-top">
          <div class="cf-date-pill">
            <div class="num">${d.getDate()}</div>
            <div class="mon">${mon(d)}</div>
          </div>
          <div class="cf-info">
            <div class="label-next">▶ Prossimo</div>
            <div class="giornata">${esc(s.giornata)}</div>
            <div class="data-txt">${esc(s.dataLabel)}</div>
          </div>
        </div>
        ${noteHtml}
        ${puliziaHtml}
        <div class="cf-team">
          ${renderGroup(s.turni.filter(t => t.group === 'voci'),  'voci',  'Voci')}
          ${renderGroup(s.turni.filter(t => t.group === 'band'),  'band',  'Band')}
          ${renderGroup(s.turni.filter(t => t.group === 'regia'), 'regia', 'Regia & Media')}
        </div>
        ${braniHtml}
      </div>`;
  }

  function cardMini(s) {
    const idx = servizi.indexOf(s);
    const d = new Date(s.data);
    const teamHtml = s.turni.map(t => {
      const me   = isMe(t.persona);
      const cls  = me ? 'chip-flat-me' : 'chip-flat-' + t.group;
      const icon = ROLE_ICONS[t.ruolo] || '';
      return `<span class="chip ${cls}">${icon} ${esc(fmt(t.persona))}</span>`;
    }).join('');

    return `
      <div class="card-mini" data-sheet-idx="${idx}">
        <div class="mini-date">
          <div class="num">${d.getDate()}</div>
          <div class="mon">${mon(d)}</div>
        </div>
        <div class="mini-info">
          <div class="mini-giornata">${esc(s.giornata)}</div>
          <div class="mini-data">${esc(s.dataLabel)}</div>
          <div class="mini-chips">${teamHtml}</div>
        </div>
        <i class="fa-solid fa-chevron-right mini-chevron"></i>
      </div>`;
  }

  function renderEventi() {
    const el = document.getElementById('eventi-content');
    if (!el) return;
    if (!servizi.length) {
      el.innerHTML = emptyState('fa-calendar-xmark', 'Nessun evento in programma');
      return;
    }
    let html = '<div class="section-label">Prossimo evento</div>';
    html += cardFeatured(servizi[0]);
    if (servizi.length > 1) {
      html += '<div class="section-label" style="margin-top:14px">Prossimamente</div>';
      servizi.slice(1).forEach(s => { html += cardMini(s); });
    }
    el.innerHTML = html;
  }

  // ══════════════════════════════════════════════
  // VIEW: SCALETTA
  // ══════════════════════════════════════════════
  function renderScaletta() {
    const el = document.getElementById('scaletta-content');
    if (!el) return;

    const primoConBrani = servizi.find(s => s.brani && s.brani.length > 0);
    if (!primoConBrani) {
      el.innerHTML = emptyState('fa-music', 'Nessuna scaletta ancora disponibile');
      return;
    }

    const isPrimoAssoluto = servizi[0] && primoConBrani.data === servizi[0].data;
    const warningHtml = !isPrimoAssoluto
      ? `<div class="scaletta-warning">
           <i class="fa-solid fa-triangle-exclamation"></i>
           Il prossimo servizio non ha ancora una scaletta.
         </div>`
      : '';

    const playlistUrl = getScalettaYouTubeUrl(primoConBrani.brani);

    el.innerHTML = `
      <div class="scaletta-header">
        <div class="label">Scaletta</div>
        <div class="giornata">${esc(primoConBrani.giornata)}</div>
        <div class="data">${esc(primoConBrani.dataLabel)}</div>
      </div>
      ${warningHtml}
      <div class="scaletta-card">
        ${primoConBrani.brani.map((b, i) => `
          <div class="sb-row">
            <div class="sb-num">${i + 1}</div>
            <div class="sb-info">
              <div class="sb-titolo">${esc(b.titolo)}</div>
              <div class="sb-tona">Tonalità <strong>${esc(b.tonalita || '—')}</strong></div>
            </div>
            <div class="sb-badge">${esc(b.tonalita || '?')}</div>
            <a class="yt-big${b.youtube ? '' : ' disabled'}" href="${esc(b.youtube || '#')}" target="_blank" rel="noopener noreferrer">
              <i class="fa-brands fa-youtube"></i>
            </a>
          </div>`).join('')}
      </div>
      ${playlistUrl ? `<div class="apri-tutti-wrap">
        <a class="apri-tutti-btn" href="${esc(playlistUrl)}" target="_blank" rel="noopener noreferrer">
          <i class="fa-brands fa-youtube"></i> Apri playlist su YouTube
        </a>
      </div>` : ''}`;
  }

  // ══════════════════════════════════════════════
  // VIEW: REPERTORIO
  // ══════════════════════════════════════════════
  function loadRepertorio(force) {
    if (!force) {
      const cached = cacheLoad(CACHE_KEY_REPERTORIO, CACHE_REP_MAX_AGE_MS);
      if (Array.isArray(cached) && cached.length) {
        repertorio = cached;
        repState = 'ready';
        renderRepertorio();
      }
    }

    if (!repertorio.length) {
      repState = 'loading';
      renderRepertorio();
    }

    fetch(GAS_API + '?action=getRepertorio')
      .then(r => r.json())
      .then(data => {
        repertorio = Array.isArray(data) ? data : [];
        repState = 'ready';
        cacheSave(CACHE_KEY_REPERTORIO, repertorio);
        renderRepertorio();
      })
      .catch(() => {
        if (!repertorio.length) {
          repState = 'error';
          renderRepertorio();
        }
      });
  }

  function renderRepertorioList() {
    const resultsEl = document.getElementById('rep-results');
    if (!resultsEl) return;

    const q = repQuery.toLowerCase().trim();
    const filtered = q
      ? repertorio.filter(b =>
          (b.titolo || '').toLowerCase().includes(q) ||
          (b.tonalita || '').toLowerCase().includes(q)
        )
      : repertorio;

    resultsEl.innerHTML = `
      <div class="rep-count">${filtered.length} brani${q ? ' trovati' : ' in repertorio'}</div>
      <div class="rep-list">
        ${filtered.length ? filtered.map((b, i) => `
          <div class="rep-item">
            <div class="rep-idx">${i + 1}</div>
            <div class="rep-info">
              <div class="rep-titolo">${esc(b.titolo)}</div>
              ${b.tonalita ? `<div class="rep-tona">Tonalità <strong>${esc(b.tonalita)}</strong></div>` : ''}
            </div>
            ${b.youtube
              ? `<a class="rep-yt" href="${esc(b.youtube)}" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-youtube"></i></a>`
              : `<span class="rep-yt disabled"><i class="fa-brands fa-youtube"></i></span>`}
          </div>`).join('')
          : `<div class="empty" style="padding:40px 0"><p>Nessun brano trovato</p></div>`}
      </div>`;
  }

  function renderRepertorio() {
    const el = document.getElementById('repertorio-content');
    if (!el) return;

    if (repState === 'loading' && !repertorio.length) {
      el.innerHTML = `<div class="rep-loading"><i class="fa-solid fa-circle-notch fa-spin"></i><span>Carico repertorio…</span></div>`;
      return;
    }

    if (repState === 'error' && !repertorio.length) {
      el.innerHTML = emptyState(
        'fa-triangle-exclamation',
        'Errore nel caricamento del repertorio',
        '<button class="retry-btn" id="rep-retry-btn" type="button">Riprova</button>'
      );
      return;
    }

    if (!repertorio.length) {
      el.innerHTML = emptyState('fa-book-open', 'Nessun brano presente in repertorio');
      return;
    }

    // Preserva l'input di ricerca se già montato per non perdere il focus/tastiera su mobile
    if (!document.getElementById('rep-search-input')) {
      el.innerHTML = `
        <div class="rep-search-wrap">
          <div class="rep-search-row">
            <i class="fa-solid fa-magnifying-glass rep-search-icon"></i>
            <input id="rep-search-input" class="rep-search" type="search"
              placeholder="Cerca per titolo o tonalità…"
              value="${esc(repQuery)}"
              autocomplete="off" autocorrect="off" spellcheck="false">
          </div>
        </div>
        <div id="rep-results"></div>`;
    }
    renderRepertorioList();
  }

  // ══════════════════════════════════════════════
  // BOTTOM SHEET — dettaglio evento
  // ══════════════════════════════════════════════
  function groupHtml(lista, grp, label) {
    if (!lista.length) return '';
    return `<div class="sheet-group">
      <div class="sheet-group-label">${label}</div>
      <div class="sheet-chips">
        ${lista.map(t => {
          const me   = isMe(t.persona);
          const icon = ROLE_ICONS[t.ruolo] || '';
          return `<span class="chip ${me ? 'chip-flat-me' : 'chip-flat-' + grp}">
            ${icon} ${esc(fmt(t.persona))}
            <span class="role-tag">${esc(t.ruolo)}</span>
          </span>`;
        }).join('')}
      </div>
    </div>`;
  }

  function openSheet(idx) {
    const s = servizi[idx];
    if (!s) return;
    sheetServizio = s;

    document.getElementById('sh-giornata').textContent = s.giornata;
    document.getElementById('sh-data').textContent     = s.dataLabel;

    const nw = document.getElementById('sh-note-wrap');
    const np = document.getElementById('sh-note');
    if (s.note) { np.textContent = s.note; nw.style.display = 'flex'; }
    else nw.style.display = 'none';

    const pw = document.getElementById('sh-pulizia-wrap');
    const pp = document.getElementById('sh-pulizia');
    if (s.pulizia) { pp.textContent = 'Pulizia palco: ' + s.pulizia; pw.style.display = 'flex'; }
    else pw.style.display = 'none';

    const voci  = s.turni.filter(t => t.group === 'voci');
    const band  = s.turni.filter(t => t.group === 'band');
    const regia = s.turni.filter(t => t.group === 'regia');

    const teamHtml = `
      <div class="sheet-section-label">Team</div>
      <div class="sheet-team-groups">
        ${groupHtml(voci,  'voci',  'Voci')}
        ${groupHtml(band,  'band',  'Band')}
        ${groupHtml(regia, 'regia', 'Regia & Media')}
      </div>`;

    let scalettaHtml = '';
    if (s.brani && s.brani.length) {
      const sheetPlaylistUrl = getScalettaYouTubeUrl(s.brani);
      scalettaHtml = `
        <div class="sheet-section-label">Scaletta</div>
        <div class="sheet-scaletta">
          ${s.brani.map((b, i) => `
            <div class="sheet-brano-row">
              <div class="sheet-brano-num">${i + 1}</div>
              <div class="sheet-brano-info">
                <div class="sheet-brano-titolo">${esc(b.titolo)}</div>
                <div class="sheet-brano-tona">Tonalità <strong>${esc(b.tonalita || '—')}</strong></div>
              </div>
              <div class="sheet-tona-badge">${esc(b.tonalita || '?')}</div>
              <a class="yt-big${b.youtube ? '' : ' disabled'}" href="${esc(b.youtube || '#')}" target="_blank" rel="noopener noreferrer">
                <i class="fa-brands fa-youtube"></i>
              </a>
            </div>`).join('')}
        </div>
        ${sheetPlaylistUrl ? `<a class="sheet-apri-tutti" href="${esc(sheetPlaylistUrl)}" target="_blank" rel="noopener noreferrer">
          <i class="fa-brands fa-youtube"></i> Apri playlist su YouTube
        </a>` : ''}`;
    } else {
      scalettaHtml = `<div class="sheet-section-label sheet-section-muted">Nessuna scaletta inserita</div>`;
    }

    let calHtml = '';
    if (isRealServizio(s)) {
      const sched = getEventSchedule(s);
      const gcalUrl = buildGoogleCalendarUrl(s);
      calHtml = `
        <div class="sheet-section-label">Calendario</div>
        <div class="sheet-cal-box">
          <div class="sheet-cal-meta">
            <i class="fa-regular fa-clock"></i>
            <span>Orario indicativo: <strong>${esc(sched.timeLabel)}</strong></span>
          </div>
          <div class="sheet-cal-actions">
            <a class="sheet-cal-btn sheet-cal-btn-primary" href="${esc(gcalUrl)}" target="_blank" rel="noopener noreferrer">
              <i class="fa-brands fa-google"></i> Google Calendar
            </a>
            <button type="button" class="sheet-cal-btn" data-action="download-ics">
              <i class="fa-regular fa-calendar-plus"></i> Apple / .ics
            </button>
          </div>
        </div>`;
    }

    const body = document.getElementById('sh-body');
    body.innerHTML = teamHtml + scalettaHtml + calHtml;
    body.scrollTop = 0;

    document.getElementById('sheet-backdrop').classList.add('open');
    document.getElementById('bottom-sheet').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    document.getElementById('sheet-backdrop').classList.remove('open');
    document.getElementById('bottom-sheet').classList.remove('open');
    document.body.style.overflow = '';
    sheetServizio = null;
  }

  // ══════════════════════════════════════════════
  // GUIDA RAPIDA APPLE-LIKE (#guide-sheet)
  // ══════════════════════════════════════════════
  const GUIDE_CARDS = [
    {
      id: 'g-card-1',
      icon: 'fa-solid fa-user-check',
      label: 'Scegli chi sei',
      mockHtml: `
        <div class="mk-select-bar">
          <span class="mk-fake-label">Selettore in alto</span>
          <span class="mk-fake-select">Debora <i class="fa-solid fa-chevron-down" style="font-size:9px;opacity:.6"></i></span>
        </div>
        <div class="mk-chips-row">
          <span class="mk-chip-demo">Antonino</span>
          <span class="mk-chip-demo is-active">Debora</span>
          <span class="mk-chip-demo">Luca</span>
          <span class="mk-chip-demo">Mauro</span>
        </div>`,
      copyHtml: `Al primo accesso tocca il tuo nome in <strong>Io</strong> per personalizzare l'app. Puoi cambiarlo quando vuoi dal menu in alto a destra: il profilo resta salvato sul dispositivo ed evidenzia automaticamente il tuo nome in ogni turno.`
    },
    {
      id: 'g-card-2',
      icon: 'fa-solid fa-house',
      label: 'La tua dashboard "Io"',
      mockHtml: `
        <div class="mk-mini-card">
          <div class="mk-dash-top">
            <div class="home-card-datepill" style="min-width:42px;padding:6px 8px">
              <div class="num" style="font-size:18px">13</div>
              <div class="mon" style="font-size:9px">Dic</div>
            </div>
            <div>
              <div style="font-size:9px;font-weight:800;color:var(--voci);text-transform:uppercase">Tra 3 giorni</div>
              <div style="font-size:14px;font-weight:900;color:var(--txt)">DOMENICA</div>
              <span class="chip chip-flat-band" style="font-size:10px;padding:3px 7px;margin-top:3px">TASTIERE</span>
            </div>
          </div>
          <div class="mk-dash-stats">
            <div class="mk-dash-stat">
              <div class="mk-dash-stat-val">3</div>
              <div class="mk-dash-stat-lbl">Prossimi</div>
            </div>
            <div class="mk-dash-stat">
              <div class="mk-dash-stat-val">8</div>
              <div class="mk-dash-stat-lbl">Storico 90gg</div>
            </div>
          </div>
        </div>`,
      copyHtml: `In <strong>Io</strong> vedi subito il tuo prossimo servizio con conto alla rovescia, ruolo, compagni di squadra e brani da preparare. Più in basso trovi i turni in arrivo e lo <strong>Storico</strong> degli ultimi servizi svolti.`
    },
    {
      id: 'g-card-3',
      icon: 'fa-solid fa-calendar-days',
      label: 'Tutti gli Eventi e Dettagli',
      mockHtml: `
        <div class="mk-mini-card">
          <div class="mk-team-stack">
            <div class="mk-team-row voci"><i class="fa-solid fa-microphone"></i> Heisel <span class="mk-team-role">Voce 1</span></div>
            <div class="mk-team-row me"><i class="fa-solid fa-keyboard"></i> Natan <span class="mk-team-role">Tastiere</span></div>
            <div class="mk-team-row band"><i class="fa-solid fa-guitar"></i> Mauro <span class="mk-team-role">Basso</span></div>
            <div class="mk-team-row regia"><i class="fa-solid fa-sliders"></i> Mario <span class="mk-team-role">Mixer</span></div>
          </div>
        </div>`,
      copyHtml: `In <strong>Eventi</strong> consulti la formazione di ogni servizio divisa per colore (<strong>Voci</strong>, <strong>Band</strong>, <strong>Regia &amp; Media</strong>). Tocca qualsiasi scheda per aprire i dettagli completi con <strong>note</strong> e <strong>pulizia palco</strong>.
        <span class="guide-copy-note">L'app è di sola lettura: cambi turno e sostituzioni continuano a gestirsi su WhatsApp.</span>`
    },
    {
      id: 'g-card-4',
      icon: 'fa-solid fa-music',
      label: 'Scaletta & Repertorio YouTube',
      mockHtml: `
        <div class="mk-song-row">
          <div class="mk-song-num">1</div>
          <div class="mk-song-title">Tu lo farai</div>
          <div class="mk-tona">G</div>
          <div class="mk-yt"><i class="fa-brands fa-youtube"></i></div>
        </div>
        <div class="mk-yt-all"><i class="fa-brands fa-youtube"></i> Apri playlist su YouTube</div>
        <div class="mk-search"><i class="fa-solid fa-magnifying-glass"></i> Cerca per titolo o tonalità…</div>`,
      copyHtml: `In <strong>Scaletta</strong> trovi i brani del prossimo servizio con tonalità e link YouTube; con <strong>Apri playlist su YouTube</strong> li ascolti tutti in sequenza. In <strong>Repertorio</strong> cerchi qualsiasi brano per titolo o tonalità.`
    },
    {
      id: 'g-card-5',
      icon: 'fa-regular fa-calendar-check',
      label: 'Aggiungi al tuo Calendario',
      mockHtml: `
        <div class="mk-cal-meta">
          <i class="fa-regular fa-clock"></i>
          <span>Indicativo: <strong>Sab 18–20 · Dom 10–12</strong></span>
        </div>
        <div class="mk-cal-btns">
          <div class="mk-cal-b pri"><i class="fa-brands fa-apple"></i> Iscriviti iOS</div>
          <div class="mk-cal-b"><i class="fa-brands fa-google"></i> Google Cal</div>
        </div>`,
      copyHtml: `<strong>Apple / iOS:</strong> in <strong>Io</strong> tocca <strong>Iscriviti su Apple / iOS</strong> per ricevere tutti i tuoi turni in automatico sul calendario. <strong>Google Calendar:</strong> apri un evento e tocca <strong>Google Calendar</strong> per aggiungerlo con squadra e scaletta.
        <span class="guide-copy-note">Gli orari Sab 18–20 e Dom 10–12 sono segnaposto indicativi; eventuali variazioni arrivano in chat.</span>`
    },
    {
      id: 'g-card-6',
      icon: 'fa-brands fa-whatsapp',
      label: 'Notifiche WhatsApp automatiche',
      mockHtml: `
        <div class="mk-wa-rows">
          <div class="mk-wa-row">
            <span class="mk-wa-pill">Lun 18:00</span>
            <div class="mk-wa-desc">Turni della settimana<span>Solo se sei di turno + link calendario</span></div>
          </div>
          <div class="mk-wa-row">
            <span class="mk-wa-pill soft">Ven 07:00</span>
            <div class="mk-wa-desc">Reminder weekend + playlist YT<span>Solo se sei di turno, per ascoltare i brani</span></div>
          </div>
          <div class="mk-wa-row">
            <span class="mk-wa-pill soft">Aggiornato</span>
            <div class="mk-wa-desc">Nuovi turni pubblicati<span>Avviso a tutto il team su cambio mese</span></div>
          </div>
        </div>
        <div class="mk-wa-bubble">
          <div class="mk-wa-bubble-head"><i class="fa-solid fa-music" style="font-size:9px"></i> Turni Sounds — Notifica automatica</div>
          <div class="mk-wa-bubble-txt">Buon venerdì! Questo weekend sei in turno (<strong>band</strong>).<br>Scaletta completa + link playlist YouTube per ripassare.</div>
        </div>
        <div class="mk-wa-noreply"><i class="fa-regular fa-paper-plane"></i> Solo invio · Numero non monitorato</div>`,
      copyHtml: `Se sei di turno nella settimana ricevi un promemoria su WhatsApp il <strong>lunedì alle 18:00</strong> (con link al calendario) e il <strong>venerdì alle 07:00</strong> con scaletta e <strong>playlist YouTube</strong> da ascoltare; quando escono i nuovi turni arriva un avviso a tutto il team.
        <span class="guide-copy-note">Canale automatico di sola uscita: non rispondere su quel numero. Per cambi turno o domande scrivi sempre nella chat del team.</span>`
    },
    {
      id: 'g-card-7',
      icon: 'fa-solid fa-mobile-screen-button',
      label: 'App su Home, Tema & Dati',
      mockHtml: `
        <div class="mk-sys-grid">
          <div class="mk-sys-tile">
            <i class="fa-solid fa-arrow-up-from-bracket"></i>
            <span>Aggiungi a Home</span>
          </div>
          <div class="mk-sys-tile">
            <i class="fa-solid fa-circle-half-stroke"></i>
            <span>Auto · Scuro · Chiaro</span>
          </div>
          <div class="mk-sys-tile">
            <i class="fa-solid fa-arrows-rotate"></i>
            <span>Aggiorna ora</span>
          </div>
        </div>`,
      copyHtml: `<strong>Installa su Home:</strong> su iPhone (Safari) usa <em>Condividi → Aggiungi alla schermata Home</em>; su Android (Chrome) <em>⋮ → Installa app</em>. L'icona tema in alto alterna <strong>Auto</strong>, <strong>Scuro</strong> e <strong>Chiaro</strong>; le frecce forzano il ricaricamento dal foglio.`
    }
  ];

  function renderGuideContent() {
    if (guideRendered) return;
    const bodyEl = document.getElementById('guide-body');
    const dotsEl = document.getElementById('guide-dots');
    if (!bodyEl || !dotsEl) return;

    dotsEl.innerHTML = GUIDE_CARDS.map((c, idx) =>
      `<button class="guide-dot${idx === 0 ? ' active' : ''}" type="button" data-guide-idx="${idx}" aria-label="Scheda ${idx + 1}: ${esc(c.label)}" title="${idx + 1}. ${esc(c.label)}"></button>`
    ).join('');

    bodyEl.innerHTML = GUIDE_CARDS.map((c, idx) => `
      <section class="guide-card" id="${c.id}">
        <div class="guide-card-head">
          <div class="guide-card-badge"><i class="${c.icon}"></i></div>
          <div>
            <div class="guide-card-num">Scheda ${idx + 1}</div>
            <div class="guide-card-title">${c.label}</div>
          </div>
        </div>
        <div class="guide-mock" aria-hidden="true">${c.mockHtml}</div>
        <p class="guide-copy">${c.copyHtml}</p>
      </section>
    `).join('');

    guideRendered = true;
  }

  function setActiveGuideDot(idx) {
    document.querySelectorAll('#guide-dots .guide-dot').forEach((d, i) => {
      d.classList.toggle('active', i === idx);
    });
  }

  function updateGuideDotsFromScroll() {
    const bodyEl = document.getElementById('guide-body');
    const cards  = bodyEl ? Array.from(bodyEl.querySelectorAll('.guide-card')) : [];
    if (!bodyEl || !cards.length) return;
    const maxScroll = bodyEl.scrollHeight - bodyEl.clientHeight;
    if (maxScroll > 0 && bodyEl.scrollTop >= maxScroll - 8) {
      setActiveGuideDot(cards.length - 1);
      return;
    }
    const anchor = bodyEl.scrollTop + bodyEl.clientHeight * 0.28;
    let activeIdx = 0;
    cards.forEach((card, i) => {
      if (card.offsetTop <= anchor) activeIdx = i;
    });
    setActiveGuideDot(activeIdx);
  }

  function openGuide(opener) {
    if (document.getElementById('bottom-sheet')?.classList.contains('open')) {
      closeSheet();
    }
    renderGuideContent();
    guideOpener = opener || document.activeElement;

    const bodyEl = document.getElementById('guide-body');
    if (bodyEl) bodyEl.scrollTop = 0;
    setActiveGuideDot(0);

    document.getElementById('guide-backdrop')?.classList.add('open');
    document.getElementById('guide-sheet')?.classList.add('open');
    document.body.style.overflow = 'hidden';

    const closeBtn = document.getElementById('guide-close-btn');
    if (closeBtn && closeBtn.focus) closeBtn.focus({ preventScroll: true });
  }

  function closeGuide() {
    const gs = document.getElementById('guide-sheet');
    if (!gs || !gs.classList.contains('open')) return;
    document.getElementById('guide-backdrop')?.classList.remove('open');
    gs.classList.remove('open');
    if (!document.getElementById('bottom-sheet')?.classList.contains('open')) {
      document.body.style.overflow = '';
    }
    if (guideOpener && document.contains(guideOpener) && guideOpener.focus) {
      guideOpener.focus({ preventScroll: true });
    }
    guideOpener = null;
  }

  // ══════════════════════════════════════════════
  // DATA PIPELINE (BOOT & REFRESH)
  // ══════════════════════════════════════════════
  function renderAll() {
    renderHome();
    renderEventi();
    renderScaletta();
  }

  function onDati(data, fromCache) {
    servizi = data || [];
    renderAll();
    document.getElementById('loading').classList.add('gone');
    const lu = document.getElementById('last-update');
    if (lu) {
      lu.textContent = fromCache
        ? 'Cache · aggiornamento…'
        : 'Aggiornato ' + new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    }
  }

  function onPersone(list) {
    personeList = Array.isArray(list) ? list : [];
    const sel = document.getElementById('persona-select');
    if (!sel) return;

    while (sel.options.length > 1) sel.remove(1);
    personeList.forEach(p => {
      const o = document.createElement('option');
      o.value = p;
      o.textContent = fmt(p);
      sel.appendChild(o);
    });

    if (personaFilt) {
      if (!personeList.includes(personaFilt)) {
        const canon = canonicalPersonaToken(personaFilt);
        if (personeList.includes(canon)) {
          personaFilt = canon;
          try { localStorage.setItem('ts_persona', personaFilt); } catch (e) {}
        }
      }
      sel.value = personaFilt;
    }
    if (!personaFilt) renderHome();
  }

  function onErrore(err) {
    document.getElementById('loading').classList.add('gone');
    const msg = esc(err && err.message ? err.message : err);
    const box = `<div class="error-box">
      <i class="fa-solid fa-triangle-exclamation"></i>
      Errore nel caricamento.<br><small>${msg}</small>
      <br><button class="retry-btn" id="boot-retry-btn" type="button">Riprova</button>
    </div>`;
    const evEl = document.getElementById('eventi-content');
    if (evEl) evEl.innerHTML = box;
    if (personaFilt) {
      const homeEl = document.getElementById('home-content');
      if (homeEl) homeEl.innerHTML = box;
    }
  }

  function filterUpcomingServizi(list) {
    if (!Array.isArray(list)) return [];
    const oggi = new Date();
    oggi.setHours(0, 0, 0, 0);
    const oggiMs = oggi.getTime();
    return list.filter(s => s && typeof s.data === 'number' && s.data >= oggiMs);
  }

  function fetchAll(hasCached, force) {
    const btn     = document.getElementById('refresh-btn');
    const syncBar = document.getElementById('sync-bar');
    const hintEl  = document.getElementById('load-hint');
    if (force && isRefreshing) return;
    if (force) {
      isRefreshing = true;
      if (btn) btn.classList.add('spinning');
      const lu = document.getElementById('last-update');
      if (lu) lu.textContent = 'Aggiornamento…';
    }
    if ((hasCached || force) && syncBar) syncBar.classList.add('active');

    let h1 = null;
    let h2 = null;
    if (!hasCached && hintEl) {
      hintEl.textContent = 'Connessione al calendario…';
      h1 = setTimeout(() => { hintEl.textContent = 'Lettura turni e scalette…'; }, 2200);
      h2 = setTimeout(() => { hintEl.textContent = 'Quasi pronto…'; }, 5500);
    }

    const tServizi = !hasCached
      ? setTimeout(() => onErrore({ message: 'Timeout — riprova tra qualche secondo' }), BOOT_TIMEOUT_MS)
      : null;

    Promise.all([
      fetch(GAS_API + '?action=getServizi').then(r => r.json()),
      fetch(GAS_API + '?action=getPersone').then(r => r.json()).catch(() => personeList)
    ]).then(([dati, persone]) => {
      if (tServizi) clearTimeout(tServizi);
      cacheSave(CACHE_KEY_SERVIZI, dati);
      if (Array.isArray(persone) && persone.length) cacheSave(CACHE_KEY_PERSONE, persone);
      onPersone(persone);
      onDati(dati, false);
      if (force) {
        if (personaFilt) loadStorico(personaFilt, true);
        if (repState === 'ready' || repState === 'error') loadRepertorio(true);
      }
    }).catch(err => {
      if (tServizi) clearTimeout(tServizi);
      if (!hasCached) {
        onErrore(err);
      } else {
        const lu = document.getElementById('last-update');
        if (lu) lu.textContent = 'Dati salvati · offline';
      }
    }).finally(() => {
      if (h1) clearTimeout(h1);
      if (h2) clearTimeout(h2);
      if (syncBar) syncBar.classList.remove('active');
      if (force) {
        isRefreshing = false;
        if (btn) btn.classList.remove('spinning');
      }
    });
  }

  function refreshData() {
    [CACHE_KEY_SERVIZI, CACHE_KEY_PERSONE, CACHE_KEY_STORICO, CACHE_KEY_REPERTORIO].forEach(k => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    fetchAll(Boolean(servizi.length), true);
  }

  // ══════════════════════════════════════════════
  // EVENT WIRING & BOOT
  // ══════════════════════════════════════════════
  function wireEvents() {
    document.getElementById('theme-btn')?.addEventListener('click', toggleTheme);
    document.getElementById('refresh-btn')?.addEventListener('click', refreshData);
    document.getElementById('persona-select')?.addEventListener('change', e => {
      selectPersona(e.target.value, true);
    });

    document.getElementById('tab-bar')?.addEventListener('click', e => {
      const tab = e.target.closest('.tab[data-view]');
      if (tab) switchTab(tab);
    });

    document.getElementById('sheet-backdrop')?.addEventListener('click', closeSheet);
    document.getElementById('sheet-close-btn')?.addEventListener('click', closeSheet);

    // Swipe-down per chiudere bottom sheet senza interferire con lo scroll interno
    const sheet = document.getElementById('bottom-sheet');
    const shBody = document.getElementById('sh-body');
    let startY = 0;
    let startScrollTop = 0;
    sheet?.addEventListener('touchstart', e => {
      startY = e.touches[0].clientY;
      startScrollTop = shBody ? shBody.scrollTop : 0;
    }, { passive: true });
    sheet?.addEventListener('touchend', e => {
      if (startScrollTop <= 0 && e.changedTouches[0].clientY - startY > 80) closeSheet();
    }, { passive: true });

    // Event delegation su #bottom-sheet per export .ics singolo
    sheet?.addEventListener('click', e => {
      if (e.target.closest('[data-action="download-ics"]') && sheetServizio) {
        downloadSingleEventIcs(sheetServizio);
      }
    });

    document.getElementById('guide-backdrop')?.addEventListener('click', closeGuide);
    document.getElementById('guide-close-btn')?.addEventListener('click', closeGuide);
    document.getElementById('guide-done-btn')?.addEventListener('click', closeGuide);

    const guideSheet = document.getElementById('guide-sheet');
    const guideBody  = document.getElementById('guide-body');
    guideBody?.addEventListener('scroll', updateGuideDotsFromScroll, { passive: true });

    document.getElementById('guide-dots')?.addEventListener('click', e => {
      const dot = e.target.closest('[data-guide-idx]');
      if (!dot) return;
      const idx = Number(dot.dataset.guideIdx);
      setActiveGuideDot(idx);
      const card = document.getElementById(`g-card-${idx + 1}`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    let gStartX = 0;
    let gStartY = 0;
    let gStartScroll = 0;
    let gFromHandle = false;
    guideSheet?.addEventListener('touchstart', e => {
      gStartX = e.touches[0].clientX;
      gStartY = e.touches[0].clientY;
      gStartScroll = guideBody ? guideBody.scrollTop : 0;
      gFromHandle = Boolean(e.target.closest('#guide-handle'));
    }, { passive: true });
    guideSheet?.addEventListener('touchend', e => {
      const dy = e.changedTouches[0].clientY - gStartY;
      const dx = Math.abs(e.changedTouches[0].clientX - gStartX);
      if ((gFromHandle || gStartScroll <= 0) && dy > 80 && dy > dx * 1.5) closeGuide();
    }, { passive: true });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (guideSheet?.classList.contains('open')) closeGuide();
      else if (sheet?.classList.contains('open')) closeSheet();
    });

    // Event delegation su #content (stopPropagation implicito sui link <a>)
    document.getElementById('content')?.addEventListener('click', e => {
      if (e.target.closest('a')) return;

      const guideBtn = e.target.closest('[data-action="open-guide"]');
      if (guideBtn) {
        openGuide(guideBtn);
        return;
      }

      const copyBtn = e.target.closest('[data-action="copy-ics-url"]');
      if (copyBtn) {
        const url = copyBtn.dataset.copyUrl || '';
        const lbl = copyBtn.querySelector('[data-copy-label]');
        const markCopied = () => {
          if (!lbl) return;
          lbl.textContent = 'URL copiato!';
          setTimeout(() => { lbl.textContent = 'Copia URL .ics'; }, 2000);
        };
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(url).then(markCopied).catch(() => {});
        } else {
          const ta = document.createElement('textarea');
          ta.value = url;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); markCopied(); } catch (_) {}
          ta.remove();
        }
        return;
      }

      const onboardingBtn = e.target.closest('[data-onboarding-persona]');
      if (onboardingBtn) {
        selectPersona(onboardingBtn.dataset.onboardingPersona, false);
        return;
      }

      if (e.target.closest('#rep-retry-btn')) {
        loadRepertorio(true);
        return;
      }

      if (e.target.closest('#boot-retry-btn')) {
        refreshData();
        return;
      }

      const sheetCard = e.target.closest('[data-sheet-idx]');
      if (sheetCard) {
        openSheet(Number(sheetCard.dataset.sheetIdx));
      }
    });

    // Search in Repertorio senza distruggere il focus dell'input
    document.getElementById('repertorio-content')?.addEventListener('input', e => {
      if (e.target && e.target.id === 'rep-search-input') {
        repQuery = e.target.value;
        renderRepertorioList();
      }
    });

    // Osserva cambio preferenza OS in modalità 'auto'
    window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener('change', () => {
      if (themeState === 'auto') applyTheme();
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    let hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloading) {
        reloading = true;
        window.location.reload();
      }
      hadController = true;
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/turni-sounds-webapp/sw.js').catch(() => {});
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    setInterval(applyTheme, 60000);
    wireEvents();
    registerServiceWorker();

    // Sprint 2 #1: landing immediata su Io se nome già salvato (prima del fetch!)
    if (personaFilt) {
      switchToView('view-home');
    }

    const cachedServizi = cacheLoad(CACHE_KEY_SERVIZI, STALE_MAX_AGE_MS);
    const cachedPersone = cacheLoad(CACHE_KEY_PERSONE, STALE_MAX_AGE_MS);
    const hasWarmCache  = Array.isArray(cachedServizi) && cachedServizi.length > 0 && Array.isArray(cachedPersone) && cachedPersone.length > 0;

    if (hasWarmCache) {
      onPersone(cachedPersone);
      onDati(filterUpcomingServizi(cachedServizi), true);
    }

    fetchAll(hasWarmCache, false);
  });
})();
} // end browser guard
