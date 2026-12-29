// Backgammon Main Application Controller & Interactive SVG Renderer (MIT License)
(function () {
  'use strict';

  const E = window.BackgammonEngine;
  const AI = window.BackgammonAI;
  const P2P = window.BackgammonP2P;
  const CLASSICS = (window.BackgammonClassics && window.BackgammonClassics.CLASSICS) || [];
  const CFG = window.SITE_CONFIG || { slug: 'backgammon-master', storagePrefix: 'backgammon-master', publicUrl: 'https://peterkuo.github.io/backgammon-master/' };

  const SCHEMA_VERSION = 1;
  const LANG_KEY = 'backgammon-master.language';
  const SOUND_KEY = 'backgammon-master.sound';
  const THEME_KEY = 'backgammon-master.theme';
  const BG_THEME_KEY = 'backgammon-master.bgTheme';
  const BG_CUSTOM_KEY = 'backgammon-master.bgCustom';
  const MISTAKES_KEY = 'backgammon-master.mistakes';
  const STATE_KEY = CFG.storagePrefix + '.state.v1';

  const BG_PRESETS = {
    warm: { bg: '#f4f1e8', surface: '#fbf9f4', surface2: '#ede8dc', ink: '#2c2a26', muted: '#5c574e', line: '#d6cebe', accent: '#38574a', accentHover: '#2c463b', accentSoft: '#e3ece7', accentInk: '#ffffff', danger: '#a83c32', bannerBg: '#fdf4df', bannerBorder: '#dcc48c', dark: false },
    parchment: { bg: '#dfd9cb', surface: '#e8e2d5', surface2: '#d5cebe', ink: '#27231e', muted: '#524b41', line: '#c4bba8', accent: '#355245', accentHover: '#284036', accentSoft: '#d1ded5', accentInk: '#ffffff', danger: '#a82622', bannerBg: '#e4dac5', bannerBorder: '#bba982', dark: false },
    sage: { bg: '#d3dfd4', surface: '#dfe9e0', surface2: '#c8d6c9', ink: '#1e2820', muted: '#465448', line: '#b4c6b6', accent: '#2c5540', accentHover: '#214231', accentSoft: '#c5dacb', accentInk: '#ffffff', danger: '#a42622', bannerBg: '#dce4d2', bannerBorder: '#aab99b', dark: false },
    slate: { bg: '#d4dce3', surface: '#e0e7ed', surface2: '#c8d2dc', ink: '#1d252d', muted: '#47535f', line: '#b2beca', accent: '#2b4f6e', accentHover: '#203d57', accentSoft: '#c8d8e6', accentInk: '#ffffff', danger: '#a42622', bannerBg: '#dce2e8', bannerBorder: '#a9b8c7', dark: false },
    walnut: { bg: '#231f1b', surface: '#2e2923', surface2: '#3a332b', ink: '#f3ece0', muted: '#c2b6a3', line: '#4d443a', accent: '#7da68d', accentHover: '#91b8a0', accentSoft: '#26382e', accentInk: '#141c17', danger: '#e07a72', bannerBg: '#3d301d', bannerBorder: '#695232', dark: true },
    charcoal: { bg: '#161918', surface: '#202523', surface2: '#2a312e', ink: '#eef1ed', muted: '#b1bbb5', line: '#3b4440', accent: '#7bb396', accentHover: '#8fc2a8', accentSoft: '#20362b', accentInk: '#111814', danger: '#e07a72', bannerBg: '#2e2b21', bannerBorder: '#5d5336', dark: true }
  };
  let bgTheme = 'warm';
  let bgCustom = '#f4f1e8';
  let reviewRunning = false;
  let studyPrevEval = false;
  let newGameArmed = false;
  let newGameArmTimer = null;
  let resignArmed = false;
  let resignArmTimer = null;

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  }
  function relLum([r, g, b]) {
    const f = v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function deriveCustomPalette(hex) {
    const rgb = hexToRgb(hex) || [244, 241, 232];
    const dark = relLum(rgb) < 0.32;
    const s = d => rgbToHex(rgb[0] + d, rgb[1] + d, rgb[2] + d);
    return {
      bg: rgbToHex(...rgb),
      surface: s(dark ? 14 : 11),
      surface2: s(dark ? 26 : -14),
      ink: dark ? '#f2f0eb' : '#1f1d1a',
      muted: dark ? '#c2beb5' : '#4a4640',
      line: s(dark ? 42 : -30),
      accent: dark ? '#7cb396' : '#2f5242',
      accentHover: dark ? '#90c4a9' : '#234033',
      accentSoft: dark ? '#21362b' : '#d2e2d8',
      accentInk: dark ? '#101814' : '#ffffff',
      danger: dark ? '#e07a72' : '#a82622',
      bannerBg: dark ? '#3a301e' : '#f3ead6',
      bannerBorder: dark ? '#695332' : '#ccb88c',
      dark
    };
  }
  function applyBgTheme(key, customHex) {
    const p = key === 'custom' ? deriveCustomPalette(customHex) : (BG_PRESETS[key] || BG_PRESETS.warm);
    const rs = document.documentElement.style;
    rs.setProperty('--bg', p.bg);
    rs.setProperty('--surface', p.surface);
    rs.setProperty('--surface-2', p.surface2);
    rs.setProperty('--ink', p.ink);
    rs.setProperty('--muted', p.muted);
    rs.setProperty('--line', p.line);
    rs.setProperty('--border', p.line);
    rs.setProperty('--accent', p.accent);
    rs.setProperty('--accent-hover', p.accentHover);
    rs.setProperty('--accent-soft', p.accentSoft);
    rs.setProperty('--accent-ink', p.accentInk);
    rs.setProperty('--danger', p.danger);
    rs.setProperty('--banner-bg', p.bannerBg);
    rs.setProperty('--banner-border', p.bannerBorder);
    document.body.dataset.bgDark = p.dark ? '1' : '0';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', p.bg);
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.setAttribute('aria-checked', String(sw.dataset.bgTheme === key));
    }
    if ($('bgColorPicker')) {
      $('bgColorPicker').value = key === 'custom' && /^#[0-9a-f]{6}$/i.test(customHex || '') ? customHex : p.bg;
    }
  }
  function loadMistakes() {
    try {
      const arr = JSON.parse(safeGetStorage(MISTAKES_KEY) || '[]');
      return Array.isArray(arr) ? arr.slice(0, 50) : [];
    } catch { return []; }
  }
  function saveMistakeEntry(entry) {
    if (!entry || !entry.id) return;
    const next = loadMistakes().filter(x => x && x.id !== entry.id);
    next.unshift({ ...entry, ts: Date.now() });
    safeSetStorage(MISTAKES_KEY, JSON.stringify(next.slice(0, 50)));
  }

  const $ = id => document.getElementById(id);

  function safeGetStorage(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function safeSetStorage(key, val) {
    try { localStorage.setItem(key, val); return true; } catch { return false; }
  }
  function safeRemoveStorage(key) {
    try { localStorage.removeItem(key); return true; } catch { return false; }
  }

  // Global error escape hatch (never leaves users on a broken screen)
  let errorShown = false;
  function showErrorFallback() {
    if (errorShown) return;
    errorShown = true;
    const bar = $('errorFallback');
    if (bar) bar.hidden = false;
  }
  window.addEventListener('error', () => showErrorFallback());
  window.addEventListener('unhandledrejection', () => showErrorFallback());

  // ==================== State ====================
  let lang = 'en';
  let soundOn = true;
  let theme = 'walnut';
  let mode = 'ai'; // 'ai' | 'local' | 'online' | 'spectate' | 'study' | 'setup'
  let humanSide = E.WHITE;
  let aiLevel = 6;
  let useCubePref = false;
  let flipped = false;

  let state = E.createInitialState({ useCube: false });
  let undoStack = []; // snapshots of committed states for Undo/Forward
  let redoStack = [];
  let viewHistoryIdx = null; // null = live, or index into state.history
  let selectedFrom = null; // BAR (-1) or 0..23
  let legalStepsCache = [];

  let showEval = false;
  let evalSpeed = 'deep';
  let evalResult = null;
  let aiThinking = false;
  let aiTimer = null;
  let reviewPaused = false;

  // Two-player & Online P2P state
  let pvpAssist = 'off'; // 'off' | 'both' | 'white' | 'black'
  let pvp = null;
  let pvpMySide = E.WHITE;
  let pendingConsent = null; // { kind: 'undo'|'assist', payload }
  let awaitingRollFair = false;

  // Study mode state
  let studyItem = null;
  let studyStepIdx = 0; // 0 = initial XGID, 1..N = after move i
  let studyStates = [];
  let studyPlaying = false;
  let studyPlayTimer = null;
  let studyGuessMode = false;
  let studyGuessState = null;
  let studyReturnSnapshot = null;

  // Setup mode state
  let setupTool = 'white'; // 'white' | 'black' | 'remove'
  let setupDiceVal = 'roll';

  // ==================== Localization ====================
  function t(key) {
    const dict = (window.messages && window.messages[lang]) || (window.messages && window.messages.en) || {};
    return dict[key] || (window.messages && window.messages.en && window.messages.en[key]) || key;
  }

  function localizedObj(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj.en || Object.values(obj)[0] || '';
  }

  function initLanguageSelect() {
    const sel = $('language');
    if (!sel || !window.messages) return;
    const names = {
      en: 'English', 'zh-TW': '繁體中文', 'zh-CN': '简体中文', ja: '日本語', ko: '한국어',
      es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano',
      ru: 'Русский', tr: 'Türkçe', ar: 'العربية', hi: 'हिन्दी', bn: 'বাংলা',
      id: 'Bahasa Indonesia', vi: 'Tiếng Việt', th: 'ไทย'
    };
    sel.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = t('autoLang');
    sel.appendChild(autoOpt);
    for (const code of Object.keys(window.messages)) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = names[code] || code;
      sel.appendChild(opt);
    }
    const saved = safeGetStorage(LANG_KEY) || 'auto';
    const urlLang = new URLSearchParams(location.search).get('lang');
    const chosen = urlLang && window.matchLanguage(urlLang) ? urlLang : saved;
    sel.value = chosen === 'auto' ? 'auto' : chosen;
    resolveLanguage(chosen);
  }

  function resolveLanguage(pref) {
    if (!pref || pref === 'auto') {
      const navs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
      lang = window.detectLanguage ? window.detectLanguage(navs) : 'en';
    } else {
      lang = (window.matchLanguage && window.matchLanguage(pref)) || 'en';
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    applyTranslations();
  }

  function applyTranslations() {
    document.title = t('title');
    for (const el of document.querySelectorAll('[data-text]')) {
      el.textContent = t(el.dataset.text);
    }
    const autoOpt = $('language') && $('language').querySelector('option[value="auto"]');
    if (autoOpt) autoOpt.textContent = t('autoLang');
    if ($('studySearchInput')) $('studySearchInput').placeholder = t('studySearchPlaceholder');
    if ($('joinCodeInput')) $('joinCodeInput').placeholder = t('pvpRoomPlaceholder');
    populateLevelSelect();
    populateSetupDice();
    if (AI && typeof AI.ensureReady === 'function') {
      AI.ensureReady().then(() => {
        if (showEval) { computeEvalIfNeeded(); renderEvalPanel(); }
      }).catch(() => {});
    }

    renderAll();
  }

  function populateLevelSelect() {
    const sel = $('levelSelect');
    if (!sel) return;
    const prev = sel.value || String(aiLevel);
    sel.innerHTML = '';
    for (let i = 1; i <= 6; i++) {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = t('lv' + i);
      sel.appendChild(opt);
    }
    sel.value = prev;
  }

  function populateSetupDice() {
    const sel = $('setupDiceSelect');
    if (!sel) return;
    const prev = sel.value || setupDiceVal;
    sel.innerHTML = '';
    const opt0 = document.createElement('option');
    opt0.value = 'roll';
    opt0.textContent = t('setupDiceAny');
    sel.appendChild(opt0);
    for (const [d1, d2] of E.ALL_21_ROLLS) {
      const opt = document.createElement('option');
      opt.value = `${d1}${d2}`;
      opt.textContent = `${d1}-${d2}`;
      sel.appendChild(opt);
    }
    sel.value = prev;
  }

  // ==================== Audio Feedback (Web Audio API) ====================
  let audioCtx = null;
  function playTone(freq, dur, gainVal) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(gainVal || 0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch { /* ignore */ }
  }
  function playWoodClick(hit) { playTone(hit ? 190 : 320, hit ? 0.11 : 0.06, hit ? 0.12 : 0.07); }
  function playDiceSound() {
    playTone(460, 0.04, 0.06);
    setTimeout(() => playTone(540, 0.05, 0.06), 55);
  }

  // ==================== Toast (Top-layer Popover) ====================
  let toastTimer = null;
  function showToast(msg, anchorEl) {
    const toast = $('appToast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('is-showing');
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      toast.style.transform = '';
      toast.style.left = Math.max(12, Math.min(window.innerWidth - 196, r.left)) + 'px';
      toast.style.top = Math.max(12, Math.min(window.innerHeight - 56, r.bottom + 8)) + 'px';
    } else {
      toast.style.left = '50%';
      toast.style.top = '18px';
      toast.style.transform = 'translateX(-50%)';
    }
    try {
      if (toast.matches(':popover-open')) toast.hidePopover();
      toast.showPopover();
    } catch {
      toast.hidden = false;
    }
    void toast.offsetWidth;
    toast.classList.add('is-showing');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-showing');
      try { toast.hidePopover(); } catch { toast.hidden = true; }
      toast.style.transform = '';
    }, 1800);
  }

  // ==================== Active Board State ====================
  function activeBoardState() {
    if (mode === 'study' && studyStates.length > 0) {
      if (studyGuessMode && studyGuessState) return studyGuessState;
      return studyStates[studyStepIdx] || state;
    }
    if (viewHistoryIdx !== null && state.history[viewHistoryIdx]) {
      const h = state.history[viewHistoryIdx];
      const snap = E.cloneState(state);
      snap.points = h.boardBefore.points.slice();
      snap.bar = h.boardBefore.bar.slice();
      snap.off = h.boardBefore.off.slice();
      snap.turn = h.side;
      snap.dice = h.dice ? [h.dice[0], h.dice[1]] : null;
      snap.phase = h.dice ? 'move' : 'roll';
      snap.turnStartBoard = E.cloneBoard(h.boardBefore);
      snap.over = false;
      return snap;
    }
    return state;
  }

  function canUseEval() {
    if (mode === 'online') {
      if (pvpAssist === 'off') return false;
      if (pvpAssist === 'white' && pvpMySide !== E.WHITE) return false;
      if (pvpAssist === 'black' && pvpMySide !== E.BLACK) return false;
    }
    if (mode === 'local') {
      if (pvpAssist === 'off') return false;
      if (pvpAssist === 'white' && state.turn !== E.WHITE) return false;
      if (pvpAssist === 'black' && state.turn !== E.BLACK) return false;
    }
    if (mode === 'spectate') return true;
    return true;
  }

  function canHumanInteract() {
    if (mode === 'spectate' || mode === 'setup' || mode === 'study') return false;
    if (viewHistoryIdx !== null) return false;
    if (state.over || aiThinking) return false;
    if (mode === 'ai') return state.turn === humanSide || state.phase === 'opening' || (state.phase === 'cube' && state.cubeOfferedBy !== humanSide);
    if (mode === 'online') {
      if (state.phase === 'opening') return pvp && pvp.connected;
      if (state.phase === 'cube') return state.cubeOfferedBy !== pvpMySide;
      return state.turn === pvpMySide;
    }
    return true; // local 2P
  }

  // ==================== Persistence ====================
  function isValidSavedState(s) {
    return !!(
      s &&
      Array.isArray(s.points) && s.points.length === 24 && s.points.every(Number.isFinite) &&
      Array.isArray(s.bar) && s.bar.length === 2 && s.bar.every(Number.isFinite) &&
      Array.isArray(s.off) && s.off.length === 2 && s.off.every(Number.isFinite) &&
      (s.turn === E.WHITE || s.turn === E.BLACK) &&
      ['opening', 'roll', 'move', 'cube'].includes(s.phase) &&
      Array.isArray(s.history)
    );
  }

  function saveLocalState() {
    if (mode !== 'ai' && mode !== 'local') return;
    try {
      safeSetStorage(STATE_KEY, JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        mode, humanSide, aiLevel, useCubePref, state
      }));
    } catch { /* ignore */ }
  }

  function loadLocalState() {
    try {
      const raw = safeGetStorage(STATE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return false;
      // Accept schemaVersion 1 or legacy unversioned v0 payloads safely
      if (d.schemaVersion !== undefined && d.schemaVersion !== SCHEMA_VERSION) return false;
      if (isValidSavedState(d.state)) {
        mode = d.mode === 'local' ? 'local' : 'ai';
        humanSide = d.humanSide === E.BLACK ? E.BLACK : E.WHITE;
        aiLevel = d.aiLevel >= 1 && d.aiLevel <= 6 ? d.aiLevel : 6;
        useCubePref = !!d.useCubePref;
        if (!Array.isArray(d.state.pendingSteps)) d.state.pendingSteps = [];
        if (!Array.isArray(d.state.fairnessLog)) d.state.fairnessLog = [];
        state = d.state;
        return true;
      }
    } catch { /* ignore corrupted JSON */ }
    return false;
  }

  // ==================== SVG Board Rendering ====================
  // Dynamic ViewBox: 706 x 560 (compact frame when cube off) or 760 x 560 (with left cube gutter)
  // Left board: x=leftX..leftX+288 (6 pts * 48) | Bar: leftX+288..leftX+336 (48px)
  // Right board: x=leftX+336..leftX+624 (6 pts * 48) | Right bearoff tray: leftX+632..leftX+684 (52px)
  function pointVisualCoords(ptIdx, leftX) {
    // Normal view (White at bottom-right home pts 1..6 = idx 0..5):
    // Bottom row right-to-left: pts 1..6 (idx 0..5) on right half, pts 7..12 (idx 6..11) on left half
    // Top row left-to-right: pts 13..18 (idx 12..17) on left half, pts 19..24 (idx 18..23) on right half
    const idx = flipped ? (23 - ptIdx) : ptIdx;
    let isTop, xCenter;
    if (idx < 6) {
      isTop = false;
      xCenter = (leftX + 624) - (idx + 0.5) * 48;
    } else if (idx < 12) {
      isTop = false;
      xCenter = (leftX + 288) - ((idx - 6) + 0.5) * 48;
    } else if (idx < 18) {
      isTop = true;
      xCenter = leftX + ((idx - 12) + 0.5) * 48;
    } else {
      isTop = true;
      xCenter = (leftX + 336) + ((idx - 18) + 0.5) * 48;
    }
    return { isTop, xCenter, xLeft: xCenter - 24 };
  }

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v));
    if (parent) parent.appendChild(el);
    return el;
  }

  function renderDie(parent, x, y, size, val, used) {
    const g = svgEl('g', { opacity: used ? '0.35' : '1' }, parent);
    svgEl('rect', {
      x, y, width: size, height: size, rx: 7,
      fill: '#fcfaf5', stroke: '#38574a', 'stroke-width': 2
    }, g);
    const pips = {
      1: [[0.5, 0.5]],
      2: [[0.28, 0.28], [0.72, 0.72]],
      3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]],
      4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
      5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]],
      6: [[0.28, 0.25], [0.72, 0.25], [0.28, 0.5], [0.72, 0.5], [0.28, 0.75], [0.72, 0.75]]
    }[val] || [];
    for (const [px, py] of pips) {
      svgEl('circle', { cx: x + px * size, cy: y + py * size, r: size * 0.095, fill: '#2c2a26' }, g);
    }
  }

  function renderBoard() {
    const svg = $('boardSvg');
    if (!svg) return;
    svg.innerHTML = '';

    const cur = activeBoardState();
    const isStudyGuessing = mode === 'study' && studyGuessMode && studyGuessState && studyGuessState.phase === 'move';
    legalStepsCache = isStudyGuessing
      ? E.getLegalInteractiveSteps(studyGuessState)
      : (mode !== 'setup' && mode !== 'study' && canHumanInteract() && cur.phase === 'move')
        ? E.getLegalInteractiveSteps(cur)
        : [];

    // Highlighted sources and targets
    const legalFromSet = new Set(legalStepsCache.map(s => s.from));
    const legalTargets = selectedFrom !== null
      ? legalStepsCache.filter(s => s.from === selectedFrom)
      : [];
    const targetSet = new Set(legalTargets.map(s => s.to));

    // Dynamic board width: collapse empty left gutter when doubling cube is disabled
    const hasCube = !!cur.useCube;
    const leftX = hasCube ? 68 : 14;
    const barX = leftX + 288;
    const barCenterX = barX + 24;
    const rightBoardX = leftX + 336;
    const offTrayX = leftX + 632;
    const svgW = hasCube ? 760 : 706;
    svg.setAttribute('viewBox', `0 0 ${svgW} 560`);
    svg.style.setProperty('--board-ratio', (svgW / 560).toFixed(4));

    // Last-move highlight (origin & destination of most recent committed turn or inspected history move)
    const lastFromSet = new Set();
    const lastToSet = new Set();
    if (mode !== 'setup' && mode !== 'study') {
      const hist = state.history || [];
      const shownTurn = viewHistoryIdx !== null ? hist[viewHistoryIdx] : (hist.length > 0 ? hist[hist.length - 1] : null);
      if (shownTurn && Array.isArray(shownTurn.steps) && shownTurn.steps.length > 0) {
        for (const st of shownTurn.steps) {
          if (typeof st.from === 'number') lastFromSet.add(st.from);
          if (typeof st.to === 'number') lastToSet.add(st.to);
        }
      }
    }

    // Background frame & playing surface
    svgEl('rect', { x: 0, y: 0, width: svgW, height: 560, fill: 'var(--board-frame)' }, svg);
    // Left gutter only when doubling cube is enabled
    if (hasCube) {
      svgEl('rect', { x: 8, y: 16, width: 52, height: 528, rx: 6, fill: 'var(--board-bar)', opacity: '0.75' }, svg);
    }
    // Left half & right half board backgrounds
    svgEl('rect', { x: leftX, y: 16, width: 288, height: 528, rx: 4, fill: 'var(--board-bg)' }, svg);
    svgEl('rect', { x: rightBoardX, y: 16, width: 288, height: 528, rx: 4, fill: 'var(--board-bg)' }, svg);
    // Center Bar
    const barEl = svgEl('rect', {
      x: barX, y: 16, width: 48, height: 528, fill: 'var(--board-bar)',
      cursor: legalFromSet.has(E.BAR) || mode === 'setup' ? 'pointer' : 'default'
    }, svg);
    barEl.addEventListener('click', () => onPointClick(E.BAR));
    // Clear, calm movement direction cues on center bar (top moves left, bottom moves right toward OFF)
    const barDirTop = svgEl('text', {
      x: barCenterX, y: 34, 'text-anchor': 'middle', 'font-size': '13', 'font-weight': '700',
      fill: '#f1e7d2', opacity: '0.78', 'pointer-events': 'none'
    }, svg);
    barDirTop.textContent = '←';
    const barDirBot = svgEl('text', {
      x: barCenterX, y: 536, 'text-anchor': 'middle', 'font-size': '13', 'font-weight': '700',
      fill: '#f1e7d2', opacity: '0.78', 'pointer-events': 'none'
    }, svg);
    barDirBot.textContent = '→';
    // Right bear-off tray
    const offLastTo = lastToSet.has(E.OFF);
    const offTray = svgEl('rect', {
      x: offTrayX, y: 16, width: 52, height: 528, rx: 6,
      fill: targetSet.has(E.OFF) ? '#4b7a64' : 'var(--board-bar)',
      stroke: targetSet.has(E.OFF) ? '#f6d55c' : (offLastTo ? '#d9a441' : 'none'),
      'stroke-width': targetSet.has(E.OFF) ? 3 : (offLastTo ? 2 : 0),
      cursor: targetSet.has(E.OFF) ? 'pointer' : 'default'
    }, svg);
    offTray.addEventListener('click', () => onPointClick(E.OFF));
    if (cur.off[0] === 0 && cur.off[1] === 0) {
      const offCue = svgEl('text', {
        x: offTrayX + 26, y: 285, 'text-anchor': 'middle', 'font-size': '11',
        'font-weight': '700', 'letter-spacing': '0.08em', fill: '#dfd7c5', opacity: '0.55', 'pointer-events': 'none'
      }, svg);
      offCue.textContent = 'OFF';
    }

    // Draw 24 triangular points + clickable hitzones
    for (let i = 0; i < 24; i++) {
      const { isTop, xCenter, xLeft } = pointVisualCoords(i, leftX);
      const isDark = i % 2 === 0;
      const tipY = isTop ? 242 : 318;
      const baseY = isTop ? 20 : 540;
      const poly = `${xLeft + 2},${baseY} ${xLeft + 46},${baseY} ${xCenter},${tipY}`;

      const g = svgEl('g', { cursor: (legalFromSet.has(i) || targetSet.has(i) || mode === 'setup') ? 'pointer' : 'default' }, svg);
      svgEl('polygon', {
        points: poly,
        fill: isDark ? 'var(--pt-dark)' : 'var(--pt-light)',
        opacity: targetSet.has(i) ? '1' : '0.88'
      }, g);

      // Subtle last-move origin/destination cue (helps follow opponent moves without mental 25-n conversion)
      if (!targetSet.has(i) && (lastFromSet.has(i) || lastToSet.has(i))) {
        const isDest = lastToSet.has(i);
        svgEl('polygon', {
          points: poly,
          fill: '#e8b954',
          opacity: isDest ? '0.24' : '0.11',
          stroke: '#d9a441',
          'stroke-width': isDest ? 2 : 1.3,
          'stroke-dasharray': isDest ? 'none' : '4 3',
          'pointer-events': 'none'
        }, g);
        const dotY = isTop ? 248 : 312;
        svgEl('circle', {
          cx: xCenter, cy: dotY, r: isDest ? 3.5 : 2.5,
          fill: isDest ? '#d9a441' : 'none',
          stroke: '#d9a441', 'stroke-width': 1.5, 'pointer-events': 'none'
        }, g);
      }

      // Highlight legal target
      if (targetSet.has(i)) {
        svgEl('polygon', {
          points: poly, fill: '#f6d55c', opacity: '0.35', stroke: '#f6d55c', 'stroke-width': 2.5
        }, g);
      }

      // Point number label: flipped puts Black home (i=23..18) at bottom-right as 1..6
      const useBlackNumbers = flipped || (mode !== 'ai' && mode !== 'online' && cur.turn === E.BLACK);
      const labelNum = useBlackNumbers ? (24 - i) : (i + 1);
      const lbl = svgEl('text', {
        x: xCenter, y: isTop ? 13 : 556,
        'text-anchor': 'middle', 'font-size': '11', fill: '#f8f3e8', 'font-weight': '600'
      }, g);
      lbl.textContent = String(labelNum);

      // Transparent full-column hit target
      svgEl('rect', { x: xLeft, y: isTop ? 16 : 284, width: 48, height: 260, fill: 'transparent' }, g);
      g.addEventListener('click', () => onPointClick(i));

      // Draw checkers on point i
      const val = cur.points[i];
      if (val !== 0) {
        const side = val > 0 ? E.WHITE : E.BLACK;
        const cnt = Math.abs(val);
        const maxDraw = Math.min(cnt, 5);
        const r = 19;
        const step = cnt > 5 ? 36 : 38;
        for (let k = 0; k < maxDraw; k++) {
          const cy = isTop ? (42 + k * step) : (518 - k * step);
          const isTopmost = k === maxDraw - 1;
          const isSel = selectedFrom === i && isTopmost;
          const canPick = legalFromSet.has(i) && isTopmost;
          drawChecker(g, xCenter, cy, r, side, isSel, canPick);
          if (isTopmost && cnt > 5) {
            const ct = svgEl('text', {
              x: xCenter, y: cy + 5, 'text-anchor': 'middle',
              'font-size': '14', 'font-weight': '800',
              fill: side === E.WHITE ? '#2c2a26' : '#fbf7ee'
            }, g);
            ct.textContent = String(cnt);
          }
        }
      }
    }

    // Draw Bar checkers
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const cnt = cur.bar[sIdx];
      if (cnt <= 0) continue;
      const side = sIdx === 0 ? E.WHITE : E.BLACK;
      const baseY = (side === E.WHITE) !== flipped ? 320 : 240;
      const dir = (side === E.WHITE) !== flipped ? 1 : -1;
      const maxDraw = Math.min(cnt, 4);
      for (let k = 0; k < maxDraw; k++) {
        const cy = baseY + dir * k * 34;
        const isTopmost = k === maxDraw - 1;
        const isSel = selectedFrom === E.BAR && cur.turn === side && isTopmost;
        const canPick = legalFromSet.has(E.BAR) && cur.turn === side && isTopmost;
        drawChecker(svg, barCenterX, cy, 18, side, isSel, canPick, () => onPointClick(E.BAR));
        if (isTopmost && cnt > 1) {
          const ct = svgEl('text', {
            x: barCenterX, y: cy + 5, 'text-anchor': 'middle', 'font-size': '13', 'font-weight': '800',
            fill: side === E.WHITE ? '#2c2a26' : '#fbf7ee', 'pointer-events': 'none'
          }, svg);
          ct.textContent = String(cnt);
        }
      }
    }

    // Draw Borne-off checkers in right tray
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const cnt = cur.off[sIdx];
      const side = sIdx === 0 ? E.WHITE : E.BLACK;
      const atBottom = (side === E.WHITE) !== flipped;
      const startY = atBottom ? 526 : 30;
      const dir = atBottom ? -1 : 1;
      for (let k = 0; k < cnt; k++) {
        svgEl('rect', {
          x: offTrayX + 6, y: startY + dir * k * 12, width: 40, height: 9, rx: 3,
          fill: side === E.WHITE ? 'var(--checker-w)' : 'var(--checker-b)',
          stroke: side === E.WHITE ? 'var(--checker-w-ring)' : 'var(--checker-b-ring)',
          'stroke-width': 1, 'pointer-events': 'none'
        }, svg);
      }
      if (cnt > 0) {
        const lbl = svgEl('text', {
          x: offTrayX + 26, y: atBottom ? 310 : 262, 'text-anchor': 'middle', 'font-size': '13',
          'font-weight': '700', fill: '#f8f3e8', 'pointer-events': 'none'
        }, svg);
        lbl.textContent = String(cnt);
      }
    }

    // Draw Doubling Cube in left gutter if enabled
    if (cur.useCube) {
      const cubeY = cur.cubeOwner === 0 ? 260 : ((cur.cubeOwner === E.WHITE) !== flipped ? 460 : 60);
      svgEl('rect', { x: 14, y: cubeY, width: 40, height: 40, rx: 6, fill: '#fbf7ee', stroke: '#c6b698', 'stroke-width': 2 }, svg);
      const ct = svgEl('text', { x: 34, y: cubeY + 26, 'text-anchor': 'middle', 'font-size': '18', 'font-weight': '800', fill: '#2c2a26' }, svg);
      ct.textContent = String(cur.cubeValue || 1);
    }

    // Draw Dice in center of board when rolled
    if (cur.dice) {
      const isDouble = cur.dice[0] === cur.dice[1];
      const remCopy = cur.remainingDice ? cur.remainingDice.slice() : [];
      const diceToDraw = isDouble ? [cur.dice[0], cur.dice[0], cur.dice[0], cur.dice[0]] : [cur.dice[0], cur.dice[1]];
      const onRight = cur.turn === E.WHITE;
      const startX = onRight ? (rightBoardX + (isDouble ? 48 : 96)) : (leftX + (isDouble ? 48 : 96));
      const dieSize = 40;
      const gap = 8;
      for (let i = 0; i < diceToDraw.length; i++) {
        const val = diceToDraw[i];
        const remIdx = remCopy.indexOf(val);
        let used = true;
        if (remIdx >= 0) { used = false; remCopy.splice(remIdx, 1); }
        renderDie(svg, startX + i * (dieSize + gap), 260, dieSize, val, used);
      }
    }
  }

  function drawChecker(parent, cx, cy, r, side, selected, highlight, onClick) {
    const g = svgEl('g', onClick ? { cursor: 'pointer' } : {}, parent);
    if (onClick) g.addEventListener('click', onClick);
    svgEl('circle', {
      cx, cy, r,
      fill: side === E.WHITE ? 'var(--checker-w)' : 'var(--checker-b)',
      stroke: selected ? '#f6d55c' : (highlight ? '#7cc49b' : (side === E.WHITE ? 'var(--checker-w-ring)' : 'var(--checker-b-ring)')),
      'stroke-width': selected ? 3.5 : (highlight ? 2.5 : 2)
    }, g);
    svgEl('circle', {
      cx, cy, r: r * 0.65,
      fill: 'none',
      stroke: side === E.WHITE ? '#e2d7c2' : '#413c36',
      'stroke-width': 1.2
    }, g);
  }

  // ==================== Board Interactions ====================
  function boardsMatch(a, b) {
    if (!a || !b) return false;
    if (a.bar[0] !== b.bar[0] || a.bar[1] !== b.bar[1]) return false;
    if (a.off[0] !== b.off[0] || a.off[1] !== b.off[1]) return false;
    for (let i = 0; i < 24; i++) {
      if (a.points[i] !== b.points[i]) return false;
    }
    return true;
  }

  function initStudyGuessState() {
    selectedFrom = null;
    if (!studyGuessMode || !studyItem || studyStepIdx >= studyItem.moves.length || !studyStates[studyStepIdx]) {
      studyGuessState = null;
      return;
    }
    const mv = studyItem.moves[studyStepIdx];
    const base = E.cloneState(studyStates[studyStepIdx]);
    base.turn = mv.side;
    base.phase = 'roll';
    base.dice = null;
    base.pendingSteps = [];
    const rolled = E.applyRoll(base, mv.dice[0], mv.dice[1]);
    studyGuessState = rolled.ok ? rolled.state : null;
  }

  function finishStudyGuessStep() {
    if (!studyGuessState || !studyItem) return;
    const more = E.getLegalInteractiveSteps(studyGuessState);
    if (more.length > 0 && studyGuessState.off[E.sideIndex(studyGuessState.turn)] < 15) {
      renderAll();
      return;
    }
    const expected = studyStates[studyStepIdx + 1];
    const nextMv = studyItem.moves[studyStepIdx];
    if (boardsMatch(studyGuessState, expected)) {
      studyStepIdx++;
      initStudyGuessState();
      updateStudyUI();
      renderAll();
      showToast(studyStepIdx >= studyItem.moves.length ? t('studyGuessDone') : t('studyGuessCorrect'), $('studyGuessBtn'));
      return;
    }
    // ±3% winrate tolerance: recognize strong alternative move
    let isGoodAlt = false;
    try {
      const evExp = AI.evaluatePosition(expected, 6, { opponentLevel: 6, twoPlyK: 4 });
      const evAlt = AI.evaluatePosition(studyGuessState, 6, { opponentLevel: 6, twoPlyK: 4 });
      if (evExp && evAlt && Math.abs(evExp.displayWin - evAlt.displayWin) <= 0.03) isGoodAlt = true;
    } catch {}
    if (isGoodAlt) {
      studyStepIdx++;
      initStudyGuessState();
      updateStudyUI();
      renderAll();
      showToast(t('studyGuessGood').replace('{move}', nextMv ? nextMv.move : ''), $('studyGuessBtn'));
    } else {
      saveMistakeEntry({
        id: `study_${studyItem.id}_${studyStepIdx}`,
        studyId: studyItem.id,
        stepIdx: studyStepIdx,
        title: `${localizedObj(studyItem.title)} · #${studyStepIdx + 1}`,
        desc: nextMv ? `${nextMv.dice[0]}-${nextMv.dice[1]}: ${nextMv.move}` : ''
      });
      showToast(t('studyGuessWrong'), $('studyGuessBtn'));
      initStudyGuessState();
      renderAll();
    }
  }

  function handleStudyGuessClick(ptIdx) {
    if (!studyGuessState || studyGuessState.phase !== 'move') return;
    if (selectedFrom !== null) {
      const matching = legalStepsCache.filter(s => s.from === selectedFrom && s.to === ptIdx);
      if (matching.length > 0) {
        matching.sort((a, b) => a.die - b.die);
        const res = E.applyInteractiveStep(studyGuessState, matching[0].from, matching[0].to, matching[0].die);
        if (res.ok) {
          studyGuessState = res.state;
          playWoodClick(res.step.hit);
          selectedFrom = null;
          finishStudyGuessStep();
          return;
        }
      }
    }
    const fromSteps = legalStepsCache.filter(s => s.from === ptIdx);
    if (fromSteps.length > 0) {
      if (selectedFrom === ptIdx) {
        const distinctTargets = Array.from(new Set(fromSteps.map(s => s.to)));
        if (distinctTargets.length === 1) {
          const res = E.applyInteractiveStep(studyGuessState, fromSteps[0].from, fromSteps[0].to, fromSteps[0].die);
          if (res.ok) {
            studyGuessState = res.state;
            playWoodClick(res.step.hit);
            selectedFrom = null;
            finishStudyGuessStep();
            return;
          }
        }
        selectedFrom = null;
      } else {
        selectedFrom = ptIdx;
      }
      renderBoard();
    } else {
      selectedFrom = null;
      renderBoard();
    }
  }

  function onPointClick(ptIdx) {
    if (mode === 'setup') {
      handleSetupClick(ptIdx);
      return;
    }
    if (mode === 'study' && studyGuessMode) {
      handleStudyGuessClick(ptIdx);
      return;
    }
    if (!canHumanInteract() || state.phase !== 'move') return;

    // If clicking a legal target for currently selectedFrom, execute that step
    if (selectedFrom !== null) {
      const matching = legalStepsCache.filter(s => s.from === selectedFrom && s.to === ptIdx);
      if (matching.length > 0) {
        // Prefer exact die if multiple
        matching.sort((a, b) => a.die - b.die);
        const res = E.applyInteractiveStep(state, matching[0].from, matching[0].to, matching[0].die);
        if (res.ok) {
          state = res.state;
          playWoodClick(res.step.hit);
          selectedFrom = null;
          renderAll();
          if (res.turnComplete) {
            // Auto-commit if single obvious completion or wait for confirm button?
            // Let user click Confirm OR auto-commit smoothly after short delay if no more moves?
            // Keeping Confirm button enabled + highlighting it lets players undo sub-steps before locking!
            updateTurnControls();
          }
          return;
        }
      }
    }

    // Otherwise select source checker if it has legal moves
    const fromSteps = legalStepsCache.filter(s => s.from === ptIdx);
    if (fromSteps.length > 0) {
      // Quick-move convenience: if clicking the same selected point again and there is 1 distinct target, move it!
      if (selectedFrom === ptIdx) {
        const distinctTargets = Array.from(new Set(fromSteps.map(s => s.to)));
        if (distinctTargets.length === 1) {
          const res = E.applyInteractiveStep(state, fromSteps[0].from, fromSteps[0].to, fromSteps[0].die);
          if (res.ok) {
            state = res.state;
            playWoodClick(res.step.hit);
            selectedFrom = null;
            renderAll();
            return;
          }
        }
        selectedFrom = null;
      } else {
        selectedFrom = ptIdx;
      }
      renderBoard();
    } else {
      selectedFrom = null;
      renderBoard();
    }
  }

  // ==================== Turn Lifecycle (Roll / Confirm / AI / P2P) ====================
  function rollRandomDie() {
    const a = new Uint8Array(1);
    if (window.crypto && window.crypto.getRandomValues) {
      while (true) {
        window.crypto.getRandomValues(a);
        if (a[0] < 252) return (a[0] % 6) + 1;
      }
    }
    return Math.floor(Math.random() * 6) + 1;
  }

  function handleRollClick() {
    if (!canHumanInteract()) return;
    if (mode === 'online') {
      if (!pvp || !pvp.connected || awaitingRollFair) return;
      awaitingRollFair = true;
      pvp.startFairRoll();
      updateStatusUI();
      return;
    }

    playDiceSound();
    if (state.phase === 'opening') {
      let w = rollRandomDie(), b = rollRandomDie();
      while (w === b) { w = rollRandomDie(); b = rollRandomDie(); }
      const res = E.applyOpeningRoll(state, w, b);
      if (res.ok) {
        state = res.state;
        selectedFrom = null;
        renderAll();
        saveLocalState();
        maybeScheduleAI();
      }
      return;
    }

    if (state.phase === 'roll') {
      const d1 = rollRandomDie(), d2 = rollRandomDie();
      const res = E.applyRoll(state, d1, d2);
      if (res.ok) {
        state = res.state;
        selectedFrom = null;
        renderAll();
        if (res.noMoves) {
          showToast(t('statusNoMoves'), $('rollBtn'));
          const passState = state, passMode = mode;
          setTimeout(() => {
            if (state === passState && mode === passMode && state.phase === 'move' && state.dice) finishCommitTurn([]);
          }, 650);
        } else {
          computeEvalIfNeeded();
          renderAll();
        }
      }
    }
  }

  function finishCommitTurn(stepsOverride, fairness) {
    const beforeSnap = E.cloneState(state);
    if (beforeSnap.turnStartBoard) {
      beforeSnap.points = beforeSnap.turnStartBoard.points.slice();
      beforeSnap.bar = beforeSnap.turnStartBoard.bar.slice();
      beforeSnap.off = beforeSnap.turnStartBoard.off.slice();
      beforeSnap.pendingSteps = [];
    }
    const res = E.commitTurn(state, stepsOverride, fairness);
    if (!res.ok) return false;
    undoStack.push(beforeSnap);
    redoStack = [];
    state = res.state;
    selectedFrom = null;
    viewHistoryIdx = null;
    evalResult = null;

    if (mode === 'online' && pvp && pvp.connected && !stepsOverride) {
      const lastH = state.history[state.history.length - 1];
      pvp.sendToPeer({ type: 'turn-commit', steps: lastH.steps, dice: lastH.dice, side: lastH.side });
      broadcastPublicState();
    } else if (mode === 'online' && pvp && pvp.role === 'host') {
      broadcastPublicState();
    }

    saveLocalState();
    renderAll();
    maybeScheduleAI();
    return true;
  }

  function clearAiTimer() {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    aiThinking = false;
  }

  function maybeScheduleAI() {
    clearAiTimer();
    if (mode !== 'ai' || state.over || reviewPaused) return;
    const scheduledGame = state;
    if (state.phase === 'opening') return;
    if (state.phase === 'cube' && state.cubeOfferedBy === humanSide) {
      // AI decides whether to take or drop human's double
      aiThinking = true;
      updateStatusUI();
      const cubeTimer = aiTimer = setTimeout(() => {
        if (aiTimer !== cubeTimer || state !== scheduledGame || mode !== 'ai' || state.over || reviewPaused ||
            state.phase !== 'cube' || state.cubeOfferedBy !== humanSide) return;
        aiTimer = null;
        aiThinking = false;
        const dec = AI.evaluateCubeDecision(state, aiLevel);
        const res = E.respondDouble(state, dec.shouldTake);
        if (res.ok) { state = res.state; saveLocalState(); renderAll(); maybeScheduleAI(); }
      }, 450);
      return;
    }
    if (state.turn === humanSide) {
      computeEvalIfNeeded();
      renderAll();
      return;
    }

    aiThinking = true;
    updateStatusUI();
    const turnTimer = aiTimer = setTimeout(() => {
      if (aiTimer !== turnTimer || state !== scheduledGame) return;
      aiTimer = null;
      if (mode !== 'ai' || state.over || reviewPaused || state.turn === humanSide) {
        aiThinking = false;
        renderAll();
        return;
      }
      if (state.phase === 'roll') {
        // Check if AI wants to double
        if (E.canOfferDouble(state)) {
          const dec = AI.evaluateCubeDecision(state, aiLevel);
          if (dec.shouldDouble) {
            const dbl = E.offerDouble(state);
            if (dbl.ok) {
              aiThinking = false;
              state = dbl.state;
              renderAll();
              return;
            }
          }
        }
        const d1 = rollRandomDie(), d2 = rollRandomDie();
        playDiceSound();
        const rolled = E.applyRoll(state, d1, d2);
        if (!rolled.ok) { aiThinking = false; renderAll(); return; }
        state = rolled.state;
        renderAll();
        const moveTimer = aiTimer = setTimeout(() => {
          if (aiTimer !== moveTimer || state !== rolled.state || state.turn === humanSide) return;
          aiTimer = null;
          if (mode !== 'ai' || state.over || reviewPaused) { aiThinking = false; return; }
          const chosen = AI.chooseMove(state, aiLevel);
          aiThinking = false;
          if (chosen) {
            playWoodClick(chosen.steps.some(s => s.hit));
            finishCommitTurn(chosen.steps);
          } else {
            finishCommitTurn([]);
          }
        }, 380);
      } else if (state.phase === 'move') {
        const chosen = AI.chooseMove(state, aiLevel);
        aiThinking = false;
        if (chosen) {
          playWoodClick(chosen.steps.some(s => s.hit));
          finishCommitTurn(chosen.steps);
        } else {
          finishCommitTurn([]);
        }
      }
    }, 260);
  }

  // ==================== Evaluation ====================
  function updateEvalBar() {
    const bar = $('evalBar');
    const fill = $('evalBarFill');
    if (!bar || !fill) return;
    const hideForGuess = mode === 'study' && studyGuessMode;
    if (!showEval || hideForGuess || !evalResult || mode === 'setup') {
      bar.hidden = true;
      return;
    }
    const cur = activeBoardState();
    const rawPct = Math.max(2, Math.min(98, (Number(evalResult.displayWin) || 0.5) * 100));
    const whitePct = cur.turn === E.WHITE ? rawPct : (100 - rawPct);
    bar.hidden = false;
    if (window.innerWidth <= 900) {
      fill.style.width = whitePct.toFixed(1) + '%';
      fill.style.height = '100%';
    } else {
      fill.style.height = whitePct.toFixed(1) + '%';
      fill.style.width = '100%';
    }
  }

  function computeEvalIfNeeded() {
    const cur = activeBoardState();
    if (!showEval || (mode === 'study' && studyGuessMode) || cur.over || aiThinking || mode === 'setup' || !canUseEval()) {
      evalResult = null;
      return;
    }
    const oppLevel = mode === 'ai' ? aiLevel : 6;
    evalResult = AI.evaluatePosition(cur, 6, { opponentLevel: oppLevel, twoPlyK: 6 });
  }

  function renderEvalPanel() {
    updateEvalBar();
    const panel = $('evalPanel');
    const summary = $('evalSummary');
    const list = $('evalList');
    if (!panel) return;
    if (!showEval || (mode === 'study' && studyGuessMode) || !evalResult || !canUseEval()) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const ev = evalResult.eval;
    const winPct = (evalResult.displayWin * 100).toFixed(1);
    const eqSign = evalResult.displayEquity >= 0 ? '+' : '';
    const eqStr = eqSign + evalResult.displayEquity.toFixed(3);
    const tag = ev.exactBearoff ? ` · ${t('evalExactBearoff')}` : '';
    const gStr = `G ${(ev.winG * 100).toFixed(0)}% / BG ${(ev.winBG * 100).toFixed(0)}%`;
    const engLabel = evalResult.engine === 'gnubg' ? t('evalEngineNn') : t('evalEngineLite');
    summary.textContent = '';
    const sumLeft = document.createElement('span');
    sumLeft.textContent = `${t('evalWinRate')} ${winPct}% · ${t('evalEquity')} ${eqStr}${tag} `;
    const badge = document.createElement('span');
    badge.className = 'eval-badge';
    badge.textContent = engLabel;
    sumLeft.appendChild(badge);
    const sumRight = document.createElement('span');
    sumRight.textContent = gStr;
    summary.append(sumLeft, sumRight);

    list.textContent = '';
    for (let i = 0; i < evalResult.turns.length; i++) {
      const item = evalResult.turns[i];
      const row = document.createElement('div');
      row.className = 'eval-row';
      const sgn = item.displayEquity >= 0 ? '+' : '';
      const left = document.createElement('span');
      left.textContent = `${i + 1}. ${item.notation}`;
      const right = document.createElement('span');
      right.textContent = `${(item.displayWin * 100).toFixed(1)}% (${sgn}${item.displayEquity.toFixed(3)})`;
      row.append(left, right);
      row.addEventListener('click', () => {
        if (canHumanInteract() && state.phase === 'move') {
          finishCommitTurn(item.steps);
        }
      });
      list.appendChild(row);
    }
  }

  // ==================== Undo / Forward / Swap ====================
  function handleUndo() {
    if (mode === 'online') {
      if (!pvp || !pvp.connected || undoStack.length === 0) return;
      pvp.sendToPeer({ type: 'undo-req' });
      showToast(t('pvpWaitingConsent'), $('undoBtn'));
      return;
    }
    if (mode !== 'ai' && mode !== 'local') return;
    clearAiTimer();
    if (state.phase === 'move' && state.pendingSteps.length > 0) {
      const u = E.undoPendingStep(state);
      if (u.ok) { state = u.state; selectedFrom = null; renderAll(); }
      return;
    }
    if (undoStack.length === 0) return;
    redoStack.push(E.cloneState(state));
    state = undoStack.pop();
    viewHistoryIdx = null;
    selectedFrom = null;
    reviewPaused = true;
    saveLocalState();
    computeEvalIfNeeded();
    if (AI && typeof AI.ensureReady === 'function') {
      AI.ensureReady().then(() => {
        if (showEval) { computeEvalIfNeeded(); renderEvalPanel(); }
      }).catch(() => {});
    }

    renderAll();
  }

  function handleForward() {
    if (mode !== 'ai' && mode !== 'local') return;
    if (redoStack.length === 0) return;
    clearAiTimer();
    undoStack.push(E.cloneState(state));
    state = redoStack.pop();
    viewHistoryIdx = null;
    selectedFrom = null;
    saveLocalState();
    computeEvalIfNeeded();
    if (AI && typeof AI.ensureReady === 'function') {
      AI.ensureReady().then(() => {
        if (showEval) { computeEvalIfNeeded(); renderEvalPanel(); }
      }).catch(() => {});
    }

    renderAll();
  }

  function handleSwap() {
    flipped = !flipped;
    if (mode === 'ai') {
      humanSide = -humanSide;
      reviewPaused = false;
      saveLocalState();
      renderAll();
      maybeScheduleAI();
    } else {
      renderBoard();
    }
  }

  // ==================== Move Log ====================
  function renderMoveLog() {
    const box = $('moveLog');
    const sumEl = $('moveLogSummary');
    if (!box) return;
    box.textContent = '';
    const hist = state.history || [];
    if (hist.length === 0) {
      if (sumEl) sumEl.textContent = t('moveLogEmpty');
      const empty = document.createElement('p');
      empty.className = 'move-log-empty';
      empty.dataset.text = 'moveLogEmpty';
      empty.textContent = t('moveLogEmpty');
      box.appendChild(empty);
      return;
    }
    const last = hist[hist.length - 1];
    if (sumEl) {
      const lastWho = last.side === E.WHITE ? t('shortWhite') : t('shortBlack');
      sumEl.textContent = `${t('moveLogLatest')} (${hist.length}) · ${last.turnNo}. ${lastWho} ${last.notation}`;
    }
    for (let i = 0; i < hist.length; i++) {
      const h = hist[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'move-item' + (viewHistoryIdx === i ? ' active' : '');
      const who = h.side === E.WHITE ? t('shortWhite') : t('shortBlack');
      const fairBadge = h.fairness && h.fairness.verified ? ' ✓' : '';
      const left = document.createElement('span');
      left.textContent = `${h.turnNo}. ${who}`;
      const right = document.createElement('span');
      right.textContent = `${h.notation}${fairBadge}`;
      btn.append(left, right);
      btn.addEventListener('click', () => {
        if (viewHistoryIdx === i) {
          viewHistoryIdx = null;
        } else {
          viewHistoryIdx = i;
          reviewPaused = true;
        }
        computeEvalIfNeeded();
        renderAll();
      });
      box.appendChild(btn);
    }
    box.scrollTop = box.scrollHeight;
  }

  // ==================== Status & Turn Controls ====================
  function updateStatusUI() {
    const stEl = $('statusText');
    const metaEl = $('statusMeta');
    const badge = $('modeBadge');
    const cur = activeBoardState();

    const modeMap = {
      ai: t('modeAi'), local: t('modeLocal'), online: t('modeOnline'),
      spectate: t('modeSpectate'), study: t('modeStudy'), setup: t('modeSetup')
    };
    if (badge) badge.textContent = modeMap[mode] || '';

    const wPip = E.pipCount(cur, E.WHITE);
    const bPip = E.pipCount(cur, E.BLACK);
    const pipDiff = wPip - bPip;
    const pipDiffStr = pipDiff === 0 ? '0' : (pipDiff > 0 ? `+${pipDiff}` : String(pipDiff));
    if (metaEl) metaEl.textContent = `${t('pipLabel')} W:${wPip} B:${bPip} (${pipDiffStr})`;

    if ($('resumeAiBtn')) {
      $('resumeAiBtn').hidden = !(mode === 'ai' && !state.over && (reviewPaused || viewHistoryIdx !== null));
    }
    if ($('backToStudyBtn')) {
      $('backToStudyBtn').hidden = !studyReturnSnapshot;
    }
    const statusBar = stEl ? stEl.closest('.status-bar') : null;
    if (statusBar) {
      statusBar.classList.toggle('is-your-turn', !cur.over && canHumanInteract());
    }

    if (!stEl) return;
    if (cur.over) {
      const winnerName = cur.winner === E.WHITE ? t('shortWhite') : t('shortBlack');
      const wtKey = cur.winType === 3 ? 'statusWinBackgammon' : (cur.winType === 2 ? 'statusWinGammon' : (cur.winType === 4 ? 'statusWinDrop' : 'statusWinSingle'));
      stEl.textContent = `${winnerName} ${t(wtKey)}`;
      return;
    }
    if (aiThinking) { stEl.textContent = t('statusAiThinking'); return; }
    if (awaitingRollFair) { stEl.textContent = t('pvpWaitingConsent'); return; }

    const who = cur.turn === E.WHITE ? t('shortWhite') : t('shortBlack');
    if (cur.phase === 'opening') stEl.textContent = t('statusOpening');
    else if (cur.phase === 'cube') stEl.textContent = t('statusCubeOffer');
    else if (cur.phase === 'roll') stEl.textContent = `${who}: ${t('statusRoll')}`;
    else stEl.textContent = `${who} (${cur.dice ? cur.dice[0] + '-' + cur.dice[1] : ''}): ${t('statusMove')}`;
  }

  function updateTurnControls() {
    const canAct = canHumanInteract();
    const isRoll = canAct && (state.phase === 'opening' || state.phase === 'roll');
    const isMove = canAct && state.phase === 'move';
    const isCube = canAct && state.phase === 'cube';
    const hasStudyUndo = mode === 'study' && studyGuessMode && studyGuessState && studyGuessState.pendingSteps.length > 0;

    $('rollBtn').hidden = !isRoll;
    $('rollBtn').disabled = awaitingRollFair;
    $('doubleBtn').hidden = !(canAct && E.canOfferDouble(state));
    $('takeDoubleBtn').hidden = !isCube;
    $('dropDoubleBtn').hidden = !isCube;
    $('undoStepBtn').hidden = !((isMove && state.pendingSteps.length > 0) || hasStudyUndo);
    const legalMore = isMove ? E.getLegalInteractiveSteps(state) : [];
    const canConfirm = isMove && (legalMore.length === 0 || state.off[E.sideIndex(state.turn)] === 15);
    $('confirmTurnBtn').hidden = !canConfirm;
    $('fairnessBtn').hidden = (mode !== 'online' && mode !== 'spectate' && state.fairnessLog.length === 0);
    if ($('playAgainBtn')) $('playAgainBtn').hidden = !(state.over && mode !== 'study' && mode !== 'setup' && mode !== 'spectate');
    if ($('shareResultBtn')) $('shareResultBtn').hidden = !state.over;

    $('undoBtn').disabled = (mode === 'online' ? (!pvp || !pvp.connected || undoStack.length === 0) : (undoStack.length === 0 && state.pendingSteps.length === 0));
    $('redoBtn').disabled = redoStack.length === 0 || mode === 'online';
    $('evalBtn').setAttribute('aria-pressed', String(showEval));
    $('levelSelect').hidden = mode !== 'ai';
  }

  function renderAll() {
    $('playBar').hidden = mode === 'setup' || mode === 'study';
    $('setupBar').hidden = mode !== 'setup';
    $('studyBar').hidden = mode !== 'study';
    renderBoard();
    renderMoveLog();
    updateStatusUI();
    updateTurnControls();
    renderEvalPanel();
    const revStrip = $('reviewStrip');
    if (revStrip) {
      const canRev = (mode === 'ai' || mode === 'local') && state.over && (state.history || []).length >= 2;
      revStrip.hidden = !canRev;
      if (!canRev && $('reviewResults')) $('reviewResults').hidden = true;
    }
  }

  function runPostGameReview() {
    const hist = state.history || [];
    if (reviewRunning || hist.length < 2) return;
    reviewRunning = true;
    const btn = $('reviewMistakesBtn');
    const prog = $('reviewProgress');
    const resBox = $('reviewResults');
    const closeBtn = $('reviewCloseBtn');
    if (btn) btn.disabled = true;
    if (prog) { prog.hidden = false; prog.textContent = `0 / ${hist.length}`; }
    if (resBox) resBox.hidden = true;

    const total = hist.length;
    const scores = new Array(total).fill(50);
    let idx = 0;
    function step() {
      const h = hist[idx];
      let wPct = 50;
      if (h && h.boardBefore) {
        const tmp = E.createInitialState({ skipOpening: true });
        tmp.points = h.boardBefore.points.slice();
        tmp.bar = h.boardBefore.bar.slice();
        tmp.off = h.boardBefore.off.slice();
        tmp.turn = h.side;
        tmp.dice = h.dice ? [h.dice[0], h.dice[1]] : null;
        tmp.phase = h.dice ? 'move' : 'roll';
        try {
          const ev = AI.evaluatePosition(tmp, 6, { opponentLevel: 6, twoPlyK: 4 });
          if (ev) wPct = (h.side === E.WHITE ? ev.displayWin : (1 - ev.displayWin)) * 100;
        } catch {}
      }
      scores[idx] = Math.max(0, Math.min(100, wPct));
      idx++;
      if (prog) prog.textContent = `${Math.min(idx, total)} / ${total}`;
      if (idx < total) { setTimeout(step, 8); return; }

      reviewRunning = false;
      if (btn) btn.disabled = false;
      if (prog) prog.hidden = true;
      if (closeBtn) closeBtn.hidden = false;
      if (resBox) resBox.hidden = false;

      const chart = $('reviewChart');
      if (chart) {
        chart.textContent = '';
        const ns = 'http://www.w3.org/2000/svg';
        const line = document.createElementNS(ns, 'line');
        line.setAttribute('x1', '0'); line.setAttribute('y1', '22'); line.setAttribute('x2', '280'); line.setAttribute('y2', '22');
        line.setAttribute('stroke', 'var(--line)'); line.setAttribute('stroke-dasharray', '3 3'); line.setAttribute('stroke-width', '1');
        chart.appendChild(line);
        const pl = document.createElementNS(ns, 'polyline');
        pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', 'var(--accent)'); pl.setAttribute('stroke-width', '2');
        pl.setAttribute('points', scores.map((s, i) => `${((i / Math.max(1, total - 1)) * 276 + 2).toFixed(1)},${(42 - (s / 100) * 40).toFixed(1)}`).join(' '));
        chart.appendChild(pl);
      }

      const drops = [];
      for (let i = 0; i < total - 1; i++) {
        const isW = hist[i].side === E.WHITE;
        const drop = isW ? (scores[i] - scores[i + 1]) : (scores[i + 1] - scores[i]);
        if (drop > 2) drops.push({ i, notation: hist[i].notation, drop });
      }
      drops.sort((a, b) => b.drop - a.drop);
      const list = $('reviewList');
      if (list) {
        list.textContent = '';
        const top3 = drops.slice(0, 3);
        if (!top3.length) {
          const ok = document.createElement('div');
          ok.className = 'move-log-empty';
          ok.textContent = t('reviewNoMistakes');
          list.appendChild(ok);
        } else {
          for (const d of top3) {
            saveMistakeEntry({
              id: `rev_${d.i}_${d.notation}`,
              title: `#${d.i + 1} ${d.notation}`,
              desc: t('reviewDropLabel').replace('{drop}', d.drop.toFixed(1))
            });
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'review-item';
            const l = document.createElement('span');
            l.textContent = `#${d.i + 1} ${d.notation}`;
            const r = document.createElement('span');
            r.className = 'review-drop';
            r.textContent = `-${d.drop.toFixed(1)}%`;
            b.append(l, r);
            b.addEventListener('click', () => { viewHistoryIdx = d.i; reviewPaused = true; computeEvalIfNeeded(); renderAll(); });
            list.appendChild(b);
          }
        }
      }
    }
    setTimeout(step, 8);
  }

  // ==================== Study Mode ====================
  function openStudyLibrary() {
    renderStudyList();
    $('studyDialog').showModal();
  }

  let activeStudyCat = 'all';
  function renderStudyList() {
    const box = $('studyList');
    const q = ($('studySearchInput').value || '').trim().toLowerCase();
    box.innerHTML = '';
    if (activeStudyCat === 'mistakes') {
      const mistakes = loadMistakes();
      if (!mistakes.length) {
        const empty = document.createElement('p');
        empty.className = 'move-log-empty';
        empty.textContent = t('mistakesEmpty');
        box.appendChild(empty);
        return;
      }
      for (const m of mistakes) {
        if (q && !String(m.title).toLowerCase().includes(q) && !String(m.desc).toLowerCase().includes(q)) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'study-card';
        const strong = document.createElement('strong');
        strong.textContent = m.title;
        const span = document.createElement('span');
        span.textContent = m.desc || '';
        btn.append(strong, span);
        btn.addEventListener('click', () => {
          $('studyDialog').close();
          if (m.studyId) {
            const it = CLASSICS.find(c => c.id === m.studyId);
            if (it) { enterStudyItem(it); studyStepIdx = m.stepIdx || 0; updateStudyUI(); renderAll(); }
          }
        });
        box.appendChild(btn);
      }
      return;
    }
    for (const item of CLASSICS) {
      if (activeStudyCat !== 'all' && item.category !== activeStudyCat) continue;
      const title = localizedObj(item.title);
      const desc = localizedObj(item.desc);
      if (q && !title.toLowerCase().includes(q) && !desc.toLowerCase().includes(q)) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'study-card';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const span = document.createElement('span');
      span.textContent = desc;
      btn.append(strong, span);
      btn.addEventListener('click', () => {
        $('studyDialog').close();
        enterStudyItem(item);
      });
      box.appendChild(btn);
    }
  }

  function enterStudyItem(item) {
    clearAiTimer();
    stopStudyPlay();
    const parsed = E.fromXGID(item.xgid);
    if (!parsed.ok) return;
    mode = 'study';
    studyItem = item;
    studyStepIdx = 0;
    studyGuessMode = false;
    studyGuessState = null;
    studyReturnSnapshot = null;
    studyStates = [E.cloneState(parsed.state)];

    let cur = E.cloneState(parsed.state);
    for (const mv of item.moves) {
      cur.turn = mv.side;
      cur.phase = 'roll';
      cur.dice = null;
      const r = E.applyRoll(cur, mv.dice[0], mv.dice[1]);
      if (!r.ok) break;
      const legal = E.generateLegalTurns(r.state, mv.side, mv.dice);
      const found = legal.find(x => E.formatStepsNotation(x.steps, mv.side) === mv.move) || legal[0];
      const committed = E.commitTurn(r.state, found ? found.steps : []);
      if (!committed.ok) break;
      cur = committed.state;
      studyStates.push(E.cloneState(cur));
    }
    updateStudyUI();
    if (AI && typeof AI.ensureReady === 'function') {
      AI.ensureReady().then(() => {
        if (showEval) { computeEvalIfNeeded(); renderEvalPanel(); }
      }).catch(() => {});
    }

    renderAll();
  }

  function updateStudyUI() {
    if (!studyItem) return;
    $('studyTitle').textContent = localizedObj(studyItem.title);
    if (studyGuessMode && studyStepIdx < studyItem.moves.length) {
      const nextMv = studyItem.moves[studyStepIdx];
      $('studyNote').textContent = `${nextMv.dice[0]}-${nextMv.dice[1]}: ${t('studyGuessPrompt')}`;
    } else {
      const mv = studyStepIdx > 0 ? studyItem.moves[studyStepIdx - 1] : null;
      $('studyNote').textContent = mv ? `${mv.dice[0]}${mv.dice[1]}: ${mv.move} — ${localizedObj(mv.note)}` : localizedObj(studyItem.desc);
    }
    $('studyGuessBtn').setAttribute('aria-pressed', String(studyGuessMode));
    $('studyEvalBtn').setAttribute('aria-pressed', String(showEval && !studyGuessMode));
    $('studyEvalBtn').disabled = studyGuessMode;
    computeEvalIfNeeded();
  }

  function stopStudyPlay() {
    studyPlaying = false;
    if (studyPlayTimer) { clearInterval(studyPlayTimer); studyPlayTimer = null; }
    if ($('studyPlayBtn')) $('studyPlayBtn').setAttribute('aria-pressed', 'false');
  }

  // ==================== Endgame Setup Mode ====================
  function enterSetupMode(baseState) {
    clearAiTimer();
    mode = 'setup';
    state = E.cloneState(baseState || state);
    state.over = false;
    state.phase = 'roll';
    state.dice = null;
    state.pendingSteps = [];
    state.history = [];
    updateSetupUI();
    if (AI && typeof AI.ensureReady === 'function') {
      AI.ensureReady().then(() => {
        if (showEval) { computeEvalIfNeeded(); renderEvalPanel(); }
      }).catch(() => {});
    }

    renderAll();
  }

  function updateSetupUI() {
    $('setupToolWhite').classList.toggle('active', setupTool === 'white');
    $('setupToolBlack').classList.toggle('active', setupTool === 'black');
    $('setupToolRemove').classList.toggle('active', setupTool === 'remove');
    $('setupTurnBtn').textContent = `${t('setupTurnBtn')} ${state.turn === E.WHITE ? t('shortWhite') : t('shortBlack')}`;
  }

  function handleSetupClick(ptIdx) {
    if (ptIdx === E.OFF) return;
    if (ptIdx === E.BAR) {
      if (setupTool === 'white' && state.off[0] > 0) { state.bar[0]++; state.off[0]--; }
      else if (setupTool === 'black' && state.off[1] > 0) { state.bar[1]++; state.off[1]--; }
      else if (setupTool === 'remove') {
        if (state.bar[0] > 0) { state.bar[0]--; state.off[0]++; }
        else if (state.bar[1] > 0) { state.bar[1]--; state.off[1]++; }
      }
    } else {
      const v = state.points[ptIdx];
      if (setupTool === 'white') {
        if (v < 0) { state.off[1] += -v; state.points[ptIdx] = 0; }
        if (state.off[0] > 0) { state.points[ptIdx]++; state.off[0]--; }
      } else if (setupTool === 'black') {
        if (v > 0) { state.off[0] += v; state.points[ptIdx] = 0; }
        if (state.off[1] > 0) { state.points[ptIdx]--; state.off[1]--; }
      } else {
        if (v > 0) { state.points[ptIdx]--; state.off[0]++; }
        else if (v < 0) { state.points[ptIdx]++; state.off[1]++; }
      }
    }
    renderBoard();
    updateStatusUI();
  }

  // ==================== Share / QR / Import-Export ====================
  function buildShareUrl(extraParams) {
    const base = location.protocol === 'file:' ? CFG.publicUrl : (location.origin + location.pathname);
    const params = new URLSearchParams(extraParams || {});
    if (!params.has('room')) params.set('xgid', E.toXGID(activeBoardState()));
    return base + '?' + params.toString();
  }

  function renderQrInto(container, url) {
    if (!container || typeof window.QrEncode !== 'function') return;
    try {
      const svgStr = window.QrEncode(url, 'svg');
      container.innerHTML = svgStr;
    } catch {
      container.textContent = url;
    }
  }

  function openQrDialog(url) {
    renderQrInto($('qrCanvasBox'), url);
    $('qrUrlPreview').textContent = url;
    $('qrDialog').showModal();
  }

  function isInitialDefaultPosition(cur) {
    if (!cur) return true;
    if (mode === 'setup' || mode === 'study') return false;
    if ((cur.history && cur.history.length > 0) || (cur.pendingSteps && cur.pendingSteps.length > 0)) return false;
    const init = E.createInitialState();
    return boardsMatch(cur, init);
  }

  function getPositionOrCleanShareUrl() {
    if (mode === 'online' && pvp && pvp.roomCode) {
      return buildShareUrl({ room: pvp.roomCode });
    }
    const cur = activeBoardState();
    if (!isInitialDefaultPosition(cur)) {
      return buildShareUrl();
    }
    if (location.protocol === 'file:') return CFG.publicUrl;
    return location.origin + location.pathname;
  }

  function buildShareResultText() {
    if (!state.over) return t('shareResultText');
    const wtKey = state.winType === 3 ? 'statusWinBackgammon' : (state.winType === 2 ? 'statusWinGammon' : (state.winType === 4 ? 'statusWinDrop' : 'statusWinSingle'));
    const winTypeLabel = t(wtKey);
    if (mode === 'ai') {
      const oppLabel = t('lv' + aiLevel);
      const tpl = state.winner === humanSide ? t('shareResultWin') : t('shareResultLose');
      return tpl.replace('{opp}', oppLabel).replace('{winType}', winTypeLabel);
    }
    const winnerName = state.winner === E.WHITE ? t('shortWhite') : t('shortBlack');
    return `${winnerName} ${winTypeLabel} — ${t('appTitle')}`;
  }

  async function shareWithFallback(anchorEl, opts) {
    const o = opts || {};
    const url = o.url || getPositionOrCleanShareUrl();
    const title = t('appTitle');
    const text = o.text || title;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    await copyText(url, anchorEl);
  }

  function legacyCopyText(str) {
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch {
      return false;
    }
  }

  async function copyText(str, anchorEl) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(str);
        showToast(t('shareCopied'), anchorEl);
        return;
      }
    } catch { /* fallback below */ }
    if (legacyCopyText(str)) showToast(t('shareCopied'), anchorEl);
    else showToast(str.slice(0, 40), anchorEl);
  }

  function downloadTxtFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', filename);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ==================== Online P2P & Fair Dice ====================
  function ensureP2P() {
    if (pvp) pvp.destroy();
    pvp = new P2P.BackgammonP2P({
      'room-open': ({ roomCode }) => {
        $('pvpRoomBadge').textContent = roomCode;
        $('pvpRoomBadge').hidden = false;
        $('pvpActiveRoom').hidden = false;
        $('pvpRoomCodeBig').textContent = roomCode;
        const inviteUrl = buildShareUrl({ room: roomCode });
        renderQrInto($('pvpRoomQr'), inviteUrl);
        $('pvpStatusText').textContent = t('pvpWaitingPeer');
        $('ioRoomRow').hidden = false;
      },
      connected: ({ roomCode, role }) => {
        clearAiTimer();
        $('pvpRoomBadge').textContent = roomCode;
        $('pvpRoomBadge').hidden = false;
        $('pvpActiveRoom').hidden = false;
        $('pvpRoomCodeBig').textContent = roomCode;
        $('ioRoomRow').hidden = false;
        $('pvpStatusText').textContent = t('pvpConnected');
        if (role === 'host') {
          mode = 'online';
          pvpMySide = E.WHITE;
          state = E.createInitialState({ useCube: useCubePref });
          undoStack = [];
          redoStack = [];
          broadcastPublicState();
        } else if (role === 'guest') {
          mode = 'online';
          pvpMySide = E.BLACK;
          flipped = true;
          state = E.createInitialState({ useCube: useCubePref });
          undoStack = [];
          redoStack = [];
        } else {
          mode = 'spectate';
        }
        renderAll();
      },
      'fair-dice': (rec) => {
        awaitingRollFair = false;
        playDiceSound();
        if (state.phase === 'opening') {
          if (rec.dice[0] === rec.dice[1]) {
            // Tie opening roll: automatically start next Commit-Reveal round!
            if (pvp.role === 'host') pvp.startFairRoll();
            return;
          }
          const r = E.applyOpeningRoll(state, rec.dice[0], rec.dice[1], rec);
          if (r.ok) { state = r.state; renderAll(); broadcastPublicState(); }
        } else if (state.phase === 'roll') {
          const r = E.applyRoll(state, rec.dice[0], rec.dice[1], rec);
          if (r.ok) {
            state = r.state;
            renderAll();
            if (r.noMoves && state.turn === pvpMySide) {
              setTimeout(() => finishCommitTurn([], rec), 600);
            }
            broadcastPublicState();
          }
        }
      },
      'fairness-tamper': ({ reason }) => {
        awaitingRollFair = false;
        showToast(`${t('fairnessTampered')} (${reason})`);
        updateStatusUI();
      },
      'spectator-joined': () => broadcastPublicState(),
      'spectator-sync': (snap) => {
        if (mode !== 'spectate' || !snap) return;
        state = snap.state;
        renderAll();
      },
      'self-offline': () => showToast(t('pvpSelfOffline')),
      'opponent-disconnected': () => showToast(t('pvpOppDisconnected')),
      'opponent-timeout': () => showToast(t('pvpOppTimeout')),
      message: (msg) => handleP2PMessage(msg)
    });
    return pvp;
  }

  function broadcastPublicState() {
    if (!pvp || pvp.role !== 'host') return;
    // Strip any unrevealed local secret; state.fairnessLog only contains already-revealed verified records
    pvp.broadcastSpectators({ state });
  }

  function handleP2PMessage(msg) {
    if (msg.type === 'turn-commit') {
      const lastFair = state.fairnessLog[state.fairnessLog.length - 1] || null;
      finishCommitTurn(msg.steps, lastFair);
    } else if (msg.type === 'undo-req') {
      pendingConsent = { kind: 'undo' };
      $('pvpConsentText').textContent = t('pvpUndoReq');
      $('pvpConsentBanner').hidden = false;
    } else if (msg.type === 'undo-res') {
      if (msg.accept && undoStack.length > 0) {
        state = undoStack.pop();
        selectedFrom = null;
        renderAll();
      }
      showToast(msg.accept ? t('pvpAccept') : t('pvpDecline'));
    } else if (msg.type === 'assist-req') {
      pendingConsent = { kind: 'assist', value: msg.value };
      $('pvpConsentText').textContent = `${t('pvpAssistReq')} ${t('assist' + msg.value[0].toUpperCase() + msg.value.slice(1))}`;
      $('pvpConsentBanner').hidden = false;
    } else if (msg.type === 'assist-res') {
      if (msg.accept) {
        pvpAssist = msg.value;
        $('pvpAssistSelect').value = pvpAssist;
        computeEvalIfNeeded();
        renderAll();
      }
      if ($('pvpDialog').open) $('pvpDialog').close();
      showToast(msg.accept ? t('pvpAccept') : t('pvpDecline'));
    } else if (msg.type === 'cube-offer') {
      const r = E.offerDouble(state);
      if (r.ok) { state = r.state; renderAll(); }
    } else if (msg.type === 'cube-res') {
      const r = E.respondDouble(state, !!msg.accept);
      if (r.ok) { state = r.state; renderAll(); }
    } else if (msg.type === 'resign') {
      const r = E.resignGame(state, -pvpMySide);
      if (r.ok) { state = r.state; showToast(t('pvpOppResigned')); renderAll(); }
    } else if (msg.type === 'new-game-req') {
      pendingConsent = { kind: 'new-game', useCube: !!msg.useCube };
      $('pvpConsentText').textContent = t('pvpNewGameReq');
      $('pvpConsentBanner').hidden = false;
    } else if (msg.type === 'new-game-res') {
      if (msg.accept) {
        useCubePref = !!msg.useCube;
        state = E.createInitialState({ useCube: useCubePref });
        undoStack = [];
        redoStack = [];
        viewHistoryIdx = null;
        selectedFrom = null;
        flipped = pvpMySide === E.BLACK;
        broadcastPublicState();
        renderAll();
      }
      showToast(msg.accept ? t('pvpAccept') : t('pvpDecline'));
    }
  }

  function openFairnessDialog() {
    const box = $('fairnessList');
    box.textContent = '';
    const log = state.fairnessLog || [];
    if (log.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = t('fairnessEmpty');
      box.appendChild(empty);
    } else {
      for (const rec of log) {
        const ok = P2P.verifyFairnessRecord(rec);
        const div = document.createElement('div');
        div.className = 'fair-card';
        const head = document.createElement('div');
        head.className = ok ? 'fair-ok' : 'fair-bad';
        head.textContent = `#${rec.rollSeq} · Dice [${rec.dice[0]}-${rec.dice[1]}] · ${ok ? '✓ ' + t('fairnessVerified') : '✗ ' + t('fairnessTampered')}`;
        const l1 = document.createElement('div');
        l1.textContent = `Host Commit: ${rec.hostCommit.slice(0, 20)}…`;
        const l2 = document.createElement('div');
        l2.textContent = `Guest Commit: ${rec.guestCommit.slice(0, 20)}…`;
        const l3 = document.createElement('div');
        l3.textContent = `Combined SHA-256: ${rec.combinedHash.slice(0, 24)}…`;
        div.append(head, l1, l2, l3);
        box.appendChild(div);
      }
    }
    $('fairnessDialog').showModal();
  }

  // ==================== Event Wiring ====================
  function bindEvents() {
    $('language').addEventListener('change', e => {
      safeSetStorage(LANG_KEY, e.target.value);
      resolveLanguage(e.target.value);
    });
    $('levelSelect').addEventListener('change', e => {
      aiLevel = Number(e.target.value) || 6;
      saveLocalState();
      computeEvalIfNeeded();
      renderAll();
    });
    $('quickShareBtn').addEventListener('click', () => {
      $('ioRoomRow').hidden = !(mode === 'online' && pvp && pvp.roomCode);
      if ($('shareChallengeBtn')) $('shareChallengeBtn').hidden = !(mode === 'study' && studyItem);
      $('ioDialog').showModal();
    });
    $('help').addEventListener('click', () => $('helpDialog').showModal());
    $('soundToggle').addEventListener('change', e => {
      soundOn = e.target.checked;
      safeSetStorage(SOUND_KEY, soundOn ? '1' : '0');
    });
    $('themeSelect').addEventListener('change', e => {
      theme = e.target.value;
      document.body.dataset.theme = theme;
      safeSetStorage(THEME_KEY, theme);
    });
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.addEventListener('click', () => {
        bgTheme = sw.dataset.bgTheme || 'warm';
        safeSetStorage(BG_THEME_KEY, bgTheme);
        applyBgTheme(bgTheme, bgCustom);
      });
    }
    if ($('bgColorPicker')) {
      $('bgColorPicker').addEventListener('input', e => {
        bgTheme = 'custom';
        bgCustom = e.target.value;
        safeSetStorage(BG_THEME_KEY, 'custom');
        safeSetStorage(BG_CUSTOM_KEY, bgCustom);
        applyBgTheme('custom', bgCustom);
      });
    }
    if ($('reviewMistakesBtn')) $('reviewMistakesBtn').addEventListener('click', runPostGameReview);
    if ($('reviewCloseBtn')) $('reviewCloseBtn').addEventListener('click', () => {
      if ($('reviewResults')) $('reviewResults').hidden = true;
      $('reviewCloseBtn').hidden = true;
    });
    if ($('shareChallengeBtn')) {
      $('shareChallengeBtn').addEventListener('click', e => {
        if (mode !== 'study' || !studyItem) return;
        const base = location.protocol === 'file:' ? CFG.publicUrl : (location.origin + location.pathname);
        const url = `${base}?study=${encodeURIComponent(studyItem.id)}&step=${studyStepIdx}&challenge=1`;
        copyText(url, e.currentTarget);
      });
    }
    if ($('errorResetBtn')) {
      $('errorResetBtn').addEventListener('click', () => {
        safeRemoveStorage(LANG_KEY);
        safeRemoveStorage(SOUND_KEY);
        safeRemoveStorage(THEME_KEY);
        safeRemoveStorage(STATE_KEY);
        soundOn = true;
        theme = 'walnut';
        document.body.dataset.theme = theme;
        if ($('soundToggle')) $('soundToggle').checked = true;
        if ($('themeSelect')) $('themeSelect').value = theme;
        state = E.createInitialState({ useCube: false });
        undoStack = [];
        redoStack = [];
        viewHistoryIdx = null;
        selectedFrom = null;
        if ($('errorFallback')) $('errorFallback').hidden = true;
        errorShown = false;
        resolveLanguage('auto');
        showToast(t('settingsResetDone'));
      });
    }
    if ($('errorReloadBtn')) {
      $('errorReloadBtn').addEventListener('click', () => {
        try { window.history.go(0); } catch { /* ignore */ }
      });
    }
    // Close dialogs when clicking directly on backdrop edge
    for (const dlg of document.querySelectorAll('dialog')) {
      dlg.addEventListener('click', e => {
        if (e.target === dlg) dlg.close();
      });
    }
    // Global keyboard shortcut: '?' opens Help when not typing or in another modal
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') {
        const tag = (e.target && e.target.tagName) || '';
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (e.target && e.target.isContentEditable)) return;
        if (document.querySelector('dialog[open]')) return;
        e.preventDefault();
        $('helpDialog').showModal();
      }
    });

    // Turn controls
    $('rollBtn').addEventListener('click', handleRollClick);
    $('undoStepBtn').addEventListener('click', () => {
      if (mode === 'study' && studyGuessMode && studyGuessState) {
        const r = E.undoPendingStep(studyGuessState);
        if (r.ok) { studyGuessState = r.state; selectedFrom = null; renderAll(); }
        return;
      }
      const r = E.undoPendingStep(state);
      if (r.ok) { state = r.state; selectedFrom = null; renderAll(); }
    });
    $('confirmTurnBtn').addEventListener('click', () => finishCommitTurn());
    $('doubleBtn').addEventListener('click', () => {
      const r = E.offerDouble(state);
      if (r.ok) {
        state = r.state;
        if (mode === 'online' && pvp) pvp.sendToPeer({ type: 'cube-offer' });
        renderAll();
        maybeScheduleAI();
      }
    });
    $('takeDoubleBtn').addEventListener('click', () => {
      const r = E.respondDouble(state, true);
      if (r.ok) {
        state = r.state;
        if (mode === 'online' && pvp) pvp.sendToPeer({ type: 'cube-res', accept: true });
        renderAll();
        maybeScheduleAI();
      }
    });
    $('dropDoubleBtn').addEventListener('click', () => {
      const r = E.respondDouble(state, false);
      if (r.ok) {
        state = r.state;
        if (mode === 'online' && pvp) pvp.sendToPeer({ type: 'cube-res', accept: false });
        renderAll();
      }
    });
    $('fairnessBtn').addEventListener('click', openFairnessDialog);
    if ($('playAgainBtn')) {
      $('playAgainBtn').addEventListener('click', () => startNewGame($('playAgainBtn')));
    }
    if ($('shareResultBtn')) {
      $('shareResultBtn').addEventListener('click', e => shareWithFallback(e.currentTarget, { text: buildShareResultText() }));
    }

    // Mobile move log toggle
    if ($('moveLogToggle')) {
      $('moveLogToggle').addEventListener('click', () => {
        const box = $('moveLog');
        if (!box) return;
        const expanded = box.classList.toggle('is-expanded');
        $('moveLogToggle').setAttribute('aria-expanded', String(expanded));
      });
    }

    // Action bar
    $('undoBtn').addEventListener('click', handleUndo);
    $('redoBtn').addEventListener('click', handleForward);
    $('swapBtn').addEventListener('click', handleSwap);
    $('evalBtn').addEventListener('click', () => {
      showEval = !showEval;
      computeEvalIfNeeded();
      renderAll();
    });
    if ($('evalSpeedSelect')) {
      $('evalSpeedSelect').addEventListener('change', e => {
        evalSpeed = e.target.value;
        computeEvalIfNeeded();
        renderAll();
      });
    }
    $('newGameQuickBtn').addEventListener('click', () => $('newGameDialog').showModal());
    $('menuBtn').addEventListener('click', () => $('gameDialog').showModal());

    $('resumeAiBtn').addEventListener('click', () => {
      if (viewHistoryIdx !== null) {
        // Branch from viewed history ply
        const h = state.history[viewHistoryIdx];
        state.points = h.boardBefore.points.slice();
        state.bar = h.boardBefore.bar.slice();
        state.off = h.boardBefore.off.slice();
        state.turn = h.side;
        state.dice = h.dice ? [h.dice[0], h.dice[1]] : null;
        state.remainingDice = h.dice ? (h.dice[0] === h.dice[1] ? [h.dice[0], h.dice[0], h.dice[0], h.dice[0]] : [h.dice[0], h.dice[1]]) : [];
        state.phase = h.dice ? 'move' : 'roll';
        state.turnStartBoard = E.cloneBoard(h.boardBefore);
        state.history = state.history.slice(0, viewHistoryIdx);
        state.over = false;
        viewHistoryIdx = null;
      }
      reviewPaused = false;
      renderAll();
      maybeScheduleAI();
    });

    $('backToStudyBtn').addEventListener('click', () => {
      if (!studyReturnSnapshot) return;
      studyItem = studyReturnSnapshot.item;
      studyStates = studyReturnSnapshot.states;
      studyStepIdx = studyReturnSnapshot.stepIdx;
      studyReturnSnapshot = null;
      mode = 'study';
      updateStudyUI();
      renderAll();
    });

    // New Game dialog
    $('optSideWhite').addEventListener('click', () => {
      humanSide = E.WHITE;
      $('optSideWhite').setAttribute('aria-pressed', 'true');
      $('optSideBlack').setAttribute('aria-pressed', 'false');
    });
    $('optSideBlack').addEventListener('click', () => {
      humanSide = E.BLACK;
      $('optSideWhite').setAttribute('aria-pressed', 'false');
      $('optSideBlack').setAttribute('aria-pressed', 'true');
    });
    $('optCubeOff').addEventListener('click', () => {
      useCubePref = false;
      $('optCubeOff').setAttribute('aria-pressed', 'true');
      $('optCubeOn').setAttribute('aria-pressed', 'false');
    });
    $('optCubeOn').addEventListener('click', () => {
      useCubePref = true;
      $('optCubeOff').setAttribute('aria-pressed', 'false');
      $('optCubeOn').setAttribute('aria-pressed', 'true');
    });
    function startNewGame(anchorEl) {
      clearAiTimer();
      if (mode === 'online') {
        if (pvp && pvp.connected) {
          pvp.sendToPeer({ type: 'new-game-req', useCube: useCubePref });
          showToast(t('pvpWaitingConsent'), anchorEl);
          return;
        }
        if (pvp) { pvp.destroy(); pvp = null; }
        $('pvpRoomBadge').hidden = true;
        $('pvpActiveRoom').hidden = true;
        $('ioRoomRow').hidden = true;
        mode = 'ai';
      } else if (mode === 'spectate') {
        if (pvp) { pvp.destroy(); pvp = null; }
        $('pvpRoomBadge').hidden = true;
        $('pvpActiveRoom').hidden = true;
        $('ioRoomRow').hidden = true;
        mode = 'ai';
      } else if (mode === 'study' || mode === 'setup') {
        mode = 'ai';
      }
      flipped = mode === 'ai' ? (humanSide === E.BLACK) : false;
      state = E.createInitialState({ useCube: useCubePref });
      undoStack = [];
      redoStack = [];
      viewHistoryIdx = null;
      selectedFrom = null;
      reviewPaused = false;
      studyReturnSnapshot = null;
      saveLocalState();
      renderAll();
    }

    $('newGameBtn').addEventListener('click', () => {
      const inProgress = !state.over && ((state.history && state.history.length > 0) || (state.pendingSteps && state.pendingSteps.length > 0));
      if (inProgress && !newGameArmed) {
        newGameArmed = true;
        $('newGameBtn').textContent = t('newGameConfirm');
        clearTimeout(newGameArmTimer);
        newGameArmTimer = setTimeout(() => {
          newGameArmed = false;
          if ($('newGameBtn')) $('newGameBtn').textContent = t('newGame');
        }, 3000);
        return;
      }
      newGameArmed = false;
      clearTimeout(newGameArmTimer);
      $('newGameBtn').textContent = t('newGame');
      $('newGameDialog').close();
      startNewGame($('newGameQuickBtn'));
    });

    // Modes dialog
    $('soloAiBtn').addEventListener('click', () => {
      $('gameDialog').close();
      if (pvp) { pvp.destroy(); pvp = null; }
      $('pvpRoomBadge').hidden = true;
      mode = 'ai';
      reviewPaused = false;
      renderAll();
      maybeScheduleAI();
    });
    $('pvpBtn').addEventListener('click', () => {
      $('gameDialog').close();
      $('pvpDialog').showModal();
    });
    $('studyLibraryBtn').addEventListener('click', () => {
      $('gameDialog').close();
      openStudyLibrary();
    });
    $('endgameBtn').addEventListener('click', () => {
      $('gameDialog').close();
      enterSetupMode(activeBoardState());
    });
    $('notationBtn').addEventListener('click', () => {
      $('gameDialog').close();
      $('ioRoomRow').hidden = !(mode === 'online' && pvp && pvp.roomCode);
      if ($('shareChallengeBtn')) $('shareChallengeBtn').hidden = !(mode === 'study' && studyItem);
      $('ioDialog').showModal();
    });

    // IO dialog
    if ($('nativeShareBtn')) {
      $('nativeShareBtn').addEventListener('click', e => shareWithFallback(e.currentTarget));
    }
    $('copyShareUrlBtn').addEventListener('click', e => copyText(buildShareUrl(), e.currentTarget));
    $('showQrBtn').addEventListener('click', () => openQrDialog(buildShareUrl()));
    $('ioCopyRoomBtn').addEventListener('click', e => pvp && copyText(buildShareUrl({ room: pvp.roomCode }), e.currentTarget));
    $('ioCopySpectateBtn').addEventListener('click', e => pvp && copyText(buildShareUrl({ room: pvp.roomCode, spectate: '1' }), e.currentTarget));
    $('copyXgidBtn').addEventListener('click', e => copyText(E.toXGID(activeBoardState()), e.currentTarget));
    $('copyGnubgBtn').addEventListener('click', e => copyText(E.toGnubgPositionID(activeBoardState()), e.currentTarget));
    $('copyTranscriptBtn').addEventListener('click', e => copyText(E.exportTranscript(state), e.currentTarget));
    $('downloadTxtBtn').addEventListener('click', () => downloadTxtFile('backgammon-game.txt', E.exportTranscript(state)));

    $('importFile').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { $('importInput').value = String(reader.result || ''); };
      reader.readAsText(f);
    });

    function runImport(target) {
      const res = E.importAny($('importInput').value);
      if (!res.ok) {
        $('importStatus').textContent = res.error;
        return;
      }
      if (target === 'study' && res.state.history.length === 0) {
        $('importStatus').textContent = t('importStudyNoMoves');
        return;
      }
      $('importStatus').textContent = '';
      $('ioDialog').close();
      if (target === 'setup') {
        enterSetupMode(res.state);
      } else if (target === 'study') {
        const fakeItem = {
          id: 'imported', category: 'tactic',
          title: { en: 'Imported Game' }, desc: { en: '' },
          xgid: E.toXGID(E.createInitialState({ skipOpening: true })),
          moves: res.state.history.map(h => ({
            side: h.side, dice: h.dice || [1, 1],
            move: E.formatStepsNotation(h.steps, h.side), note: { en: '' }
          }))
        };
        enterStudyItem(fakeItem);
      } else {
        mode = 'ai';
        state = res.state;
        undoStack = [];
        redoStack = [];
        viewHistoryIdx = null;
        reviewPaused = false;
        saveLocalState();
        renderAll();
      }
    }
    $('applyImportBtn').addEventListener('click', () => runImport('play'));
    $('importToStudyBtn').addEventListener('click', () => runImport('study'));
    $('importToSetupBtn').addEventListener('click', () => runImport('setup'));

    // PvP dialog & consent banner
    $('startLocalPvpBtn').addEventListener('click', () => {
      $('pvpDialog').close();
      if (pvp) { pvp.destroy(); pvp = null; }
      $('pvpRoomBadge').hidden = true;
      mode = 'local';
      state = E.createInitialState({ useCube: useCubePref });
      undoStack = [];
      redoStack = [];
      renderAll();
    });
    $('pvpAssistSelect').addEventListener('change', e => {
      const val = e.target.value;
      if (mode === 'online' && pvp && pvp.connected) {
        pvp.sendToPeer({ type: 'assist-req', value: val });
        $('pvpStatusText').textContent = t('pvpWaitingConsent');
      } else {
        pvpAssist = val;
        computeEvalIfNeeded();
        renderAll();
      }
    });
    $('hostRoomBtn').addEventListener('click', () => {
      const inst = ensureP2P();
      inst.hostRoom().catch(err => { $('pvpStatusText').textContent = String(err.message || err); });
    });
    $('joinRoomBtn').addEventListener('click', () => {
      const code = $('joinCodeInput').value.trim().toUpperCase();
      if (code.length !== 4) return;
      const inst = ensureP2P();
      inst.joinRoom(code, false).catch(err => { $('pvpStatusText').textContent = String(err.message || err); });
    });
    $('spectateRoomBtn').addEventListener('click', () => {
      const code = $('joinCodeInput').value.trim().toUpperCase();
      if (code.length !== 4) return;
      const inst = ensureP2P();
      inst.joinRoom(code, true).catch(err => { $('pvpStatusText').textContent = String(err.message || err); });
    });
    $('pvpCopyInviteBtn').addEventListener('click', e => pvp && copyText(buildShareUrl({ room: pvp.roomCode }), e.currentTarget));
    $('pvpCopySpectateBtn').addEventListener('click', e => pvp && copyText(buildShareUrl({ room: pvp.roomCode, spectate: '1' }), e.currentTarget));
    $('pvpResignBtn').addEventListener('click', e => {
      if (mode !== 'online' || !pvp) return;
      if (!resignArmed) {
        resignArmed = true;
        e.currentTarget.textContent = t('resignConfirm');
        clearTimeout(resignArmTimer);
        resignArmTimer = setTimeout(() => {
          resignArmed = false;
          if ($('pvpResignBtn')) $('pvpResignBtn').textContent = t('pvpResign');
        }, 3000);
        return;
      }
      resignArmed = false;
      clearTimeout(resignArmTimer);
      e.currentTarget.textContent = t('pvpResign');
      const r = E.resignGame(state, pvpMySide);
      if (r.ok) { state = r.state; pvp.sendToPeer({ type: 'resign' }); renderAll(); $('pvpDialog').close(); }
    });
    $('pvpLeaveBtn').addEventListener('click', () => {
      if (pvp) { pvp.destroy(); pvp = null; }
      $('pvpRoomBadge').hidden = true;
      $('pvpActiveRoom').hidden = true;
      $('ioRoomRow').hidden = true;
      mode = 'ai';
      $('pvpDialog').close();
      renderAll();
    });
    $('pvpAcceptBtn').addEventListener('click', () => {
      $('pvpConsentBanner').hidden = true;
      if (!pendingConsent || !pvp) return;
      if (pendingConsent.kind === 'undo') {
        pvp.sendToPeer({ type: 'undo-res', accept: true });
        if (undoStack.length > 0) { state = undoStack.pop(); renderAll(); }
      } else if (pendingConsent.kind === 'assist') {
        pvpAssist = pendingConsent.value;
        $('pvpAssistSelect').value = pvpAssist;
        pvp.sendToPeer({ type: 'assist-res', accept: true, value: pvpAssist });
        computeEvalIfNeeded();
        renderAll();
      } else if (pendingConsent.kind === 'new-game') {
        useCubePref = !!pendingConsent.useCube;
        state = E.createInitialState({ useCube: useCubePref });
        undoStack = [];
        redoStack = [];
        viewHistoryIdx = null;
        selectedFrom = null;
        flipped = pvpMySide === E.BLACK;
        pvp.sendToPeer({ type: 'new-game-res', accept: true, useCube: useCubePref });
        broadcastPublicState();
        renderAll();
      }
      pendingConsent = null;
    });
    $('pvpDeclineBtn').addEventListener('click', () => {
      $('pvpConsentBanner').hidden = true;
      if (!pendingConsent || !pvp) return;
      if (pendingConsent.kind === 'undo') pvp.sendToPeer({ type: 'undo-res', accept: false });
      else if (pendingConsent.kind === 'assist') pvp.sendToPeer({ type: 'assist-res', accept: false, value: pvpAssist });
      else if (pendingConsent.kind === 'new-game') pvp.sendToPeer({ type: 'new-game-res', accept: false, useCube: useCubePref });
      pendingConsent = null;
    });

    // Study controls
    $('studySearchInput').addEventListener('input', renderStudyList);
    for (const btn of document.querySelectorAll('.study-cats button')) {
      btn.addEventListener('click', () => {
        activeStudyCat = btn.dataset.cat;
        for (const b of document.querySelectorAll('.study-cats button')) b.classList.toggle('active', b === btn);
        renderStudyList();
      });
    }
    $('studyFirstBtn').addEventListener('click', () => { stopStudyPlay(); studyStepIdx = 0; initStudyGuessState(); updateStudyUI(); renderAll(); });
    $('studyPrevBtn').addEventListener('click', () => { stopStudyPlay(); if (studyStepIdx > 0) studyStepIdx--; initStudyGuessState(); updateStudyUI(); renderAll(); });
    $('studyNextBtn').addEventListener('click', () => { stopStudyPlay(); if (studyStepIdx < studyStates.length - 1) studyStepIdx++; initStudyGuessState(); updateStudyUI(); renderAll(); });
    $('studyPlayBtn').addEventListener('click', () => {
      if (studyPlaying) { stopStudyPlay(); return; }
      studyPlaying = true;
      $('studyPlayBtn').setAttribute('aria-pressed', 'true');
      studyPlayTimer = setInterval(() => {
        if (studyStepIdx < studyStates.length - 1) {
          studyStepIdx++;
          initStudyGuessState();
          updateStudyUI();
          renderAll();
        } else {
          stopStudyPlay();
        }
      }, 1100);
    });
    $('studyEvalBtn').addEventListener('click', () => {
      if (studyGuessMode) return;
      showEval = !showEval; updateStudyUI(); renderAll();
    });
    $('studyGuessBtn').addEventListener('click', () => {
      studyGuessMode = !studyGuessMode;
      if (studyGuessMode) { studyPrevEval = showEval; showEval = false; }
      else { showEval = studyPrevEval; }
      initStudyGuessState();
      updateStudyUI();
      renderAll();
    });
    $('studyTakeoverBtn').addEventListener('click', () => {
      stopStudyPlay();
      studyReturnSnapshot = { item: studyItem, states: studyStates, stepIdx: studyStepIdx };
      state = E.cloneState(studyStates[studyStepIdx]);
      mode = 'ai';
      humanSide = state.turn;
      reviewPaused = false;
      renderAll();
    });
    $('studyFlipBtn').addEventListener('click', () => { flipped = !flipped; renderBoard(); });
    $('studyListBtn').addEventListener('click', openStudyLibrary);
    $('studyExitBtn').addEventListener('click', () => { stopStudyPlay(); mode = 'ai'; renderAll(); });

    // Setup controls
    $('setupToolWhite').addEventListener('click', () => { setupTool = 'white'; updateSetupUI(); });
    $('setupToolBlack').addEventListener('click', () => { setupTool = 'black'; updateSetupUI(); });
    $('setupToolRemove').addEventListener('click', () => { setupTool = 'remove'; updateSetupUI(); });
    $('setupTurnBtn').addEventListener('click', () => { state.turn = -state.turn; updateSetupUI(); renderBoard(); });
    $('setupDiceSelect').addEventListener('change', e => { setupDiceVal = e.target.value; });
    $('setupStandardBtn').addEventListener('click', () => { state = E.createInitialState({ skipOpening: true }); updateSetupUI(); renderAll(); });
    $('setupBearoffBtn').addEventListener('click', () => {
      const r = E.fromXGID('XGID=--BBBC--------------ccbb--:0:0:1:00:0:0:0:0:10');
      if (r.ok) { state = r.state; updateSetupUI(); renderAll(); }
    });
    $('setupShareBtn').addEventListener('click', () => openQrDialog(buildShareUrl()));
    $('setupCancelBtn').addEventListener('click', () => { mode = 'ai'; renderAll(); });
    $('setupStartBtn').addEventListener('click', () => {
      mode = 'ai';
      humanSide = state.turn;
      if (setupDiceVal !== 'roll' && setupDiceVal.length === 2) {
        const d1 = Number(setupDiceVal[0]), d2 = Number(setupDiceVal[1]);
        const r = E.applyRoll({ ...state, phase: 'roll', dice: null }, d1, d2);
        if (r.ok) state = r.state;
      } else {
        state.phase = 'roll';
        state.dice = null;
      }
      undoStack = [];
      redoStack = [];
      saveLocalState();
      renderAll();
    });
  }

  // Expose safe update-check hook for site.js
  window.backgammonCanApplyUpdate = () => (state.history.length === 0 && state.pendingSteps.length === 0);

  // ==================== Boot ====================
  function boot() {
    if ($('version') && typeof RELEASE !== 'undefined') $('version').textContent = RELEASE;
    soundOn = safeGetStorage(SOUND_KEY) !== '0';
    if ($('soundToggle')) $('soundToggle').checked = soundOn;
    theme = safeGetStorage(THEME_KEY) || 'walnut';
    document.body.dataset.theme = theme;
    if ($('themeSelect')) $('themeSelect').value = theme;
    bgTheme = safeGetStorage(BG_THEME_KEY) || 'warm';
    bgCustom = safeGetStorage(BG_CUSTOM_KEY) || '#f4f1e8';
    applyBgTheme(bgTheme, bgCustom);

    loadLocalState();
    initLanguageSelect();
    bindEvents();

    // URL deep links: ?study=...&challenge=1, ?xgid=... or ?room=XXXX(&spectate=1)
    const params = new URLSearchParams(location.search);
    const studyParam = params.get('study');
    const xgidParam = params.get('xgid');
    const roomParam = params.get('room');
    if (studyParam) {
      const it = CLASSICS.find(c => c.id === studyParam);
      if (it) {
        enterStudyItem(it);
        studyStepIdx = Math.max(0, Math.min(it.moves.length - 1, Number(params.get('step')) || 0));
        if (params.get('challenge') === '1') { studyGuessMode = true; initStudyGuessState(); }
        updateStudyUI();
      }
    } else if (xgidParam) {
      const r = E.fromXGID(xgidParam);
      if (r.ok) {
        state = r.state;
        mode = 'ai';
        humanSide = state.turn;
      }
    } else if (roomParam && /^[A-Za-z0-9]{4}$/.test(roomParam)) {
      const asSpec = params.get('spectate') === '1';
      const inst = ensureP2P();
      inst.joinRoom(roomParam, asSpec).catch(() => {});
    }

    if (AI && typeof AI.ensureReady === 'function') {
      AI.ensureReady().then(() => {
        if (showEval) { computeEvalIfNeeded(); renderEvalPanel(); }
      }).catch(() => {});
    }

    renderAll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
