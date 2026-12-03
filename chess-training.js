/* Training: Unlimited Puzzles, Endgame Academy and Endgame Challenges.
   Uses the real board through window.familyChessBoard (index.html), so the player's own 3D/2D board, theme
   and colours stay as they are. Practice/online games are saved on entry and restored on exit.
   Puzzles: Supabase table chess_puzzles (Lichess, CC0) when it exists, else the bundled development subset.
   Endgame truth: Lichess tablebase API for <= 7 pieces when reachable, else the built-in engine. */
(() => {
  'use strict';
  const B = () => window.familyChessBoard;
  const api = () => window.chessSupabase || null;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const ICON = {
    hint: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2V16h5v-.2c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3z"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
    skip: '<path d="M5 6l7 6-7 6zM13 6l7 6-7 6z"/>', retry: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>',
    next: '<path d="M5 12h13M13 6l6 6-6 6"/>', flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', play: '<path d="M7 5l12 7-12 7z"/>',
  };
  const svgIcon = (k) => '<svg class="tr-ico" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON[k] + '</svg>';
  const btn = (label, cls, fn, icon) => {
    const b = el('button', (/\btr-(x|back|card|item|link|chip)\b/.test(cls || '') ? '' : 'tr-btn ') + (cls || ''));
    if (icon && ICON[icon]) b.innerHTML = svgIcon(icon);
    b.append(el('span', 'tr-btn-label', label)); b.type = 'button'; b.addEventListener('click', fn); return b;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const FILES = 'abcdefgh';
  const sqName = (f, r) => FILES[f] + (r + 1);
  const SQS = []; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) SQS.push(sqName(f, r));
  const fr = (sq) => [FILES.indexOf(sq[0]), Number(sq[1]) - 1];
  const dist = (a, b) => { const [f1, r1] = fr(a), [f2, r2] = fr(b); return Math.max(Math.abs(f1 - f2), Math.abs(r1 - r2)); };
  const other = (c) => (c === 'w' ? 'b' : 'w');
  const uciOf = (m) => m.from + m.to + (m.promotion || '');
  /* computer games are kept as positions: rebuild the moves between them (stops at the first gap) */
  function movesFromFens(f) {
    const C = B()?.Chess, key = (x) => x.split(' ').slice(0, 2).join(' '), moves = [];
    if (C && Array.isArray(f)) for (let i = 1; i < f.length; i++) {
      let c; try { c = new C(f[i - 1]); } catch { break; }
      const m = c.moves({ verbose: true }).find((x) => { c.move(x); const same = key(c.fen()) === key(f[i]); c.undo(); return same; });
      if (!m) break; moves.push(uciOf(m));
    }
    return moves;
  }

  /* ------------------------------------------------------------------ progress (per profile) */
  let uid = 'local';
  const fresh = () => ({
    v: 1, updated: 0,
    puzzle: { rating: 1200, peak: 1200, attempted: 0, solved: 0, clean: 0, failed: 0, streak: 0, best: 0, hints: 0, cats: {}, history: [] },
    settings: { level: 'adaptive', cat: 'mixed', mode: 'practice' },
    courseV: 2, course: { b: {} }, lessons: {}, challenges: {}, path: {}, daily: { day: '', done: false, streak: 0, best: 0, last: '' },
    /* review: misses that come back (1, 3, 7 days); drills: threat + blunder counters; speed: best rounds;
       games: compact plan reads of your recent games (style profile); seen: puzzle ids used by drills */
    review: [], drills: { threat: { a: 0, s: 0, streak: 0, best: 0 }, blunder: { a: 0, s: 0, streak: 0, best: 0 } }, speed: {}, games: [], seen: [],
  });
  let P = fresh();
  const key = () => 'chess.training.' + uid;
  /* chapter progress used to be saved as "practise"; carry it over to "practice" */
  function migrate() {
    /* the course starts everyone at day 1: lesson, challenge and chapter progress resets once (D-43). Not saved
       here — a newer profile from the server (already on the course) must still win when it loads. */
    if ((P.courseV || 0) < 1) { P.lessons = {}; P.challenges = {}; P.path = {}; P.course = { b: {} }; P.courseV = 1; }
    /* the course became 21 days (D-44): its day-by-day ticks restart, but finished chapters, lessons and challenges carry over */
    if (P.courseV < 2) { P.course = { b: {} }; P.courseV = 2; }
    for (const st of Object.values(P.path || {})) if (st && st.practise != null) { st.practice = Math.max(st.practice || 0, st.practise); delete st.practise; } if (P.settings?.mode === 'practise') P.settings.mode = 'practice'; }
  function loadLocal() { try { const v = JSON.parse(localStorage.getItem(key()) || 'null'); if (v && v.v === 1) P = { ...fresh(), ...v, puzzle: { ...fresh().puzzle, ...v.puzzle }, settings: { ...fresh().settings, ...v.settings } }; else P = fresh(); } catch { P = fresh(); } migrate(); }
  let saveTimer = 0, remoteOk = true;
  function save() {
    P.updated = Date.now();
    try { localStorage.setItem(key(), JSON.stringify(P)); } catch { /* storage blocked: keep in memory */ }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const c = api(); if (!c || uid === 'local' || !remoteOk) return;
      try {
        const { error } = await c.from('chess_training_progress').upsert({ user_id: uid, puzzle_rating: Math.round(P.puzzle.rating), puzzle_rating_peak: Math.round(P.puzzle.peak), data: P, updated_at: new Date().toISOString() });
        if (error && /relation|schema cache|does not exist/i.test(error.message || '')) remoteOk = false;
      } catch { /* offline */ }
    }, 1200);
  }
  async function loadProfile() {
    const c = api();
    try { const { data } = c ? await c.auth.getSession() : { data: null }; uid = data?.session?.user?.id || 'local'; } catch { uid = 'local'; }
    loadLocal();
    if (!c || uid === 'local' || !remoteOk) return;
    try {
      const { data, error } = await c.from('chess_training_progress').select('data,updated_at').eq('user_id', uid).maybeSingle?.() ?? {};
      if (error) { if (/relation|schema cache|does not exist/i.test(error.message || '')) remoteOk = false; return; }
      if (data?.data?.v === 1 && (data.data.updated || 0) > (P.updated || 0)) { P = { ...fresh(), ...data.data }; migrate(); try { localStorage.setItem(key(), JSON.stringify(P)); } catch { } }
    } catch { /* table not created yet */ }
  }

  /* ------------------------------------------------------------------ engine + tablebase */
  let worker = null, wseq = 0; const waiting = new Map();
  /* Stockfish (chess-stockfish.js) when this browser runs it; the built-in engine otherwise */
  function engine(fen, level = 5, budget = 800, analysisMove = '') {
    const SF = window.ChessStockfish;
    if (SF && SF.available()) {
      const ms = Math.min(600, budget);
      const p = analysisMove && analysisMove !== '0000'
        ? SF.evalMove(fen, analysisMove, ms)
        : SF.search({ fen, ms }).then((r) => ({ move: r.move, score: r.score, depth: r.depth,
          ...(analysisMove ? { bestScore: r.score, playedScore: null } : {}) }));
      return p.catch(() => jsEngine(fen, level, budget, analysisMove));
    }
    return jsEngine(fen, level, budget, analysisMove);
  }
  function jsEngine(fen, level = 5, budget = 800, analysisMove = '') {
    if (!worker) {
      try {
        worker = new Worker(URL.createObjectURL(new Blob([B().engineSource()], { type: 'text/javascript' })));
        worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(e.data); } };
      } catch { return Promise.resolve(null); }
    }
    const id = ++wseq;
    return new Promise((res) => { waiting.set(id, res); worker.postMessage({ id, fen, level, budget, analysisMove }); setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); res(null); } }, budget + 4000); });
  }
  const MATE = 100000;
  let tbOk = true;
  async function tablebase(fen) {
    if (!tbOk) return null;
    const pieces = fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
    if (pieces > 7) return null;
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(fen), { signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok) return null;
      return await r.json();
    } catch { tbOk = false; return null; } /* blocked or offline: use the engine from now on */
  }
  /* exact built-in tables (tools/build-endgame-tables.mjs): K+Q, K+R, K+P (White) vs K — perfect play offline */
  const TABLES = {}; let tablesP = null;
  function loadTables() {
    if (!tablesP) tablesP = Promise.all(['q', 'r', 'p'].map(async (t) => {
      try { const r = await fetch('endgame-k' + t + 'k.bin?v=1'); if (r.ok) TABLES[t] = new Uint8Array(await r.arrayBuffer()); } catch { /* fall back to tablebase/engine */ }
    }));
    return tablesP;
  }
  /* plies to mate for the side to move from an exact table, or null when the position is not covered */
  function probe(fen) {
    const parts = fen.split(' '), rows = parts[0].split('/'); const pcs = [];
    rows.forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { pcs.push([ch, (7 - ri) * 8 + f]); f++; } } });
    const wk = pcs.find((x) => x[0] === 'K'), bk = pcs.find((x) => x[0] === 'k'); if (!wk || !bk) return null;
    const rest = pcs.filter((x) => x[0] !== 'K' && x[0] !== 'k');
    if (!rest.length || (rest.length === 1 && /[BNbn]/.test(rest[0][0]))) return { r: 'draw', src: 'rules' };
    if (rest.length !== 1 || !/[QRP]/.test(rest[0][0])) return null;
    const T = TABLES[rest[0][0].toLowerCase()]; if (!T) return null;
    const stm = parts[1] === 'w' ? 0 : 1, v = T[((wk[1] * 64 + bk[1]) * 64 + rest[0][1]) * 2 + stm];
    if (v === 254) return null;
    if (v === 255) return { r: 'draw', plies: null, src: 'table' };
    return { r: stm === 0 ? 'win' : 'loss', plies: v, src: 'table' };
  }
  /* best move by the exact table: the winner mates fastest, the loser lasts longest or grabs a draw */
  function tableBest(fen) {
    const C = B().Chess, c = new C(fen); const here = probe(fen); if (!here || here.src !== 'table') return null;
    let best = null, bestKey = -Infinity;
    for (const m of c.moves({ verbose: true })) {
      c.move(m); const mate = c.isCheckmate(); const j = mate ? { r: 'loss', plies: 0 } : (c.isStalemate() || c.isInsufficientMaterial()) ? { r: 'draw' } : probe(c.fen()); c.undo();
      if (!j) continue;
      /* key from the mover's point of view: opponent loses fast > draw > opponent wins slowly */
      let key = j.r === 'loss' ? 1000 - j.plies : j.r === 'draw' ? 0 : -1000 + (j.plies || 0);
      if (j.r === 'draw' && here.r === 'draw') { c.move(m); const n = keepers(c.fen()).length; c.undo(); key -= n / 100; }
      if (key > bestKey) { bestKey = key; best = uciOf(m); }
    }
    return best;
  }
  /* outcome for the side to move: 'win' | 'draw' | 'loss', plus a comparable distance when known */
  async function judge(fen) {
    const C = B().Chess, c = new C(fen);
    if (c.isCheckmate()) return { r: 'loss', mate: 0, plies: 0, src: 'rules' };
    if (c.isStalemate() || c.isInsufficientMaterial() || c.isDraw()) return { r: 'draw', src: 'rules' };
    await loadTables();
    const t = probe(fen); if (t) return t;
    const tb = await tablebase(fen);
    if (tb && tb.category) {
      const cat = tb.category;
      const r = /win/.test(cat) && !/cursed|maybe/.test(cat) ? 'win' : /loss/.test(cat) && !/blessed|maybe/.test(cat) ? 'loss' : 'draw';
      return { r, dtm: tb.dtm ?? null, dtz: tb.dtz ?? null, best: tb.moves?.[0]?.uci || null, src: 'tablebase' };
    }
    const e = await engine(fen, 5, 700);
    const sc = e?.score ?? 0;
    const r = sc > 350 ? 'win' : sc < -350 ? 'loss' : 'draw';
    return { r, score: sc, mate: Math.abs(sc) > MATE - 500 ? MATE - Math.abs(sc) : null, best: e?.move || null, src: 'engine' };
  }
  async function bestMove(fen) {
    await loadTables();
    const tm = tableBest(fen); if (tm) return tm;
    const tb = await tablebase(fen);
    if (tb?.moves?.length) return tb.moves[0].uci;
    const e = await engine(fen, 5, 900);
    return e?.move || null;
  }

  /* ------------------------------------------------------------------ king-box geometry (lessons + feedback) */
  function attackedBy(c, sq, color) { try { return c.isAttacked(sq, color); } catch { return false; } }
  /* squares the defending king could ever reach without stepping onto an attacked square */
  function box(fen, def) {
    const C = B().Chess, c = new C(fen);
    const k = c.board().flat().find((p) => p && p.type === 'k' && p.color === def);
    if (!k) return { area: 0, squares: [] };
    const kSq = k.square; c.remove(kSq);
    const att = other(def), seen = new Set([kSq]), q = [kSq];
    while (q.length) {
      const s = q.shift(), [f, r] = fr(s);
      for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
        const nf = f + df, nr = r + dr; if ((!df && !dr) || nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
        const n = sqName(nf, nr); if (seen.has(n)) continue;
        const pc = c.get(n);
        if (pc && pc.color === att) continue;
        if (attackedBy(c, n, att)) continue;
        seen.add(n); q.push(n);
      }
    }
    return { area: seen.size, squares: [...seen], king: kSq };
  }
  const kingSq = (c, color) => c.board().flat().find((p) => p && p.type === 'k' && p.color === color)?.square;
  const onEdge = (sq) => { const [f, r] = fr(sq); return f === 0 || f === 7 || r === 0 || r === 7; };
  function mateMoves(c) { return c.moves({ verbose: true }).filter((m) => { c.move(m); const x = c.isCheckmate(); c.undo(); return x; }); }
  function hangs(c, m, me) { /* the moved piece can simply be taken by the defending king */
    if (m.piece === 'k') return false;
    const ks = kingSq(c, other(me)); if (!ks || dist(ks, m.to) > 1) return false;
    return !attackedBy(c, m.to, me);
  }
  /* The box method as a move chooser for K+Q / K+R / K+R+R vs K: shrink the box, keep pieces safe, bring the
     king, never stalemate. Used for demonstrations and suggestions when the tablebase is unavailable. */
  function teacherMove(fen, seen = new Set()) {
    const C = B().Chess, c = new C(fen), me = c.turn(), def = other(me);
    let best = null, bestS = Infinity;
    for (const m of c.moves({ verbose: true })) {
      c.move(m);
      if (c.isCheckmate()) { c.undo(); return uciOf(m); }
      const bad = c.isStalemate() || c.isDraw() || hangs(c, m, me);
      if (bad) { c.undo(); continue; }
      let worst = -Infinity;
      for (const r of c.moves({ verbose: true })) {
        if (r.captured) { worst = 1e6; break; }
        c.move(r);
        const bx = box(c.fen(), def), ks = kingSq(c, me), dk = kingSq(c, def);
        const s = bx.area * 10 + dist(ks, dk) * 2 + (seen.has(c.fen().split(' ').slice(0, 2).join(' ')) ? 30 : 0);
        c.undo(); if (s > worst) worst = s;
      }
      const s = worst + Math.random() * 0.5;
      c.undo();
      if (s < bestS) { bestS = s; best = uciOf(m); }
    }
    return best;
  }

  /* ------------------------------------------------------------------ UI shell */
  const root = el('div', 'tr-root'); root.hidden = true; root.setAttribute('aria-label', 'Training');
  const hub = el('section', 'tr-sheet'); hub.hidden = true;
  const top = el('div', 'tr-top'); top.hidden = true;
  const panel = el('div', 'tr-panel'); panel.hidden = true;
  /* the board re-fits around the lesson panel whenever it opens, closes or changes height */
  { let last = -1; new ResizeObserver(() => { const h = panel.hidden ? 0 : panel.offsetHeight; if (h !== last) { last = h; window.dispatchEvent(new Event('resize')); } }).observe(panel); }
  root.append(hub, top, panel);
  /* swipe in from the left edge to go back a page, like Safari: the page follows the finger, then goes back (or closes Training from its home) */
  {
    const EDGE = 24; let sx = 0, sy = 0, st = 0, dx = 0, on = false, locked = false;
    const backOf = () => hub.querySelector(':scope > .tr-head .tr-back') || hub.querySelector(':scope > .tr-head .tr-x');
    hub.addEventListener('touchstart', (e) => {
      const t = e.touches[0]; on = false; locked = false;
      if (e.touches.length !== 1 || t.clientX > EDGE || !backOf()) return;
      e.preventDefault(); /* keeps Safari's own back swipe from leaving the app */
      sx = t.clientX; sy = t.clientY; st = performance.now(); dx = 0; on = true; hub.style.transition = 'none';
    }, { passive: false });
    hub.addEventListener('touchmove', (e) => {
      if (!on) return; const t = e.touches[0]; const mx = t.clientX - sx, my = t.clientY - sy;
      if (!locked) { if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { on = false; hub.style.transform = ''; return; } if (mx > 6) locked = true; else return; }
      e.preventDefault(); dx = Math.max(0, mx);
      hub.style.transform = 'translateX(' + dx + 'px)'; hub.style.boxShadow = '-10px 0 30px rgba(0,0,0,.45)';
    }, { passive: false });
    const end = () => {
      if (!on) return; on = false;
      const w = hub.clientWidth || innerWidth, v = dx / Math.max(1, performance.now() - st);
      const go = dx > w * 0.33 || (v > 0.5 && dx > 40);
      hub.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
      if (!go) { hub.style.transform = ''; setTimeout(() => { hub.style.boxShadow = ''; hub.style.transition = ''; }, 230); return; }
      hub.style.transform = 'translateX(' + w + 'px)';
      setTimeout(() => {
        const b = backOf(); hub.style.transition = 'none'; hub.style.transform = 'translateX(-8%)'; hub.style.opacity = '0'; hub.style.boxShadow = '';
        b?.click(); hub.scrollTop = 0;
        requestAnimationFrame(() => { hub.style.transition = 'transform .2s ease, opacity .2s ease'; hub.style.transform = ''; hub.style.opacity = ''; setTimeout(() => { hub.style.transition = ''; }, 220); });
      }, 200);
    };
    hub.addEventListener('touchend', end); hub.addEventListener('touchcancel', end);
  }
  /* the same swipe on a puzzle, lesson or challenge (the board fills the screen there, so nothing slides): a round back
     arrow follows your finger in from the edge, and letting go once it's out goes back one step, the same as the top bar's back */
  {
    const EDGE = 22, GO = 70; let sx = 0, sy = 0, dx = 0, on = false, locked = false, tip = null;
    const backBtn = () => (hub.hidden && !top.hidden && root.isConnected ? top.querySelector('.tr-back') : null);
    const show = (x) => {
      if (!tip) { tip = el('div', 'tr-edge-back'); tip.innerHTML = '<svg width="11" height="18" viewBox="0 0 11 18" aria-hidden="true"><path d="M9 2L2 9l7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; document.body.append(tip); }
      const p = Math.min(1, x / GO);
      tip.style.top = sy + 'px'; tip.style.opacity = String(p); tip.style.transform = 'translate(' + (Math.min(x, GO * 1.3) * 0.75 - 46) + 'px, -50%) scale(' + (0.7 + 0.3 * p) + ')';
      tip.classList.toggle('go', x >= GO);
    };
    const hideTip = () => { if (!tip) return; tip.classList.add('out'); tip.style.opacity = '0'; const t = tip; tip = null; setTimeout(() => t.remove(), 220); };
    document.addEventListener('touchstart', (e) => {
      on = false; locked = false;
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.clientX > EDGE || !backBtn()) return;
      sx = t.clientX; sy = t.clientY; dx = 0; on = true;
    }, { capture: true, passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!on) return; const t = e.touches[0], mx = t.clientX - sx, my = t.clientY - sy;
      if (!locked) { if (Math.abs(my) > 14 && Math.abs(my) > Math.abs(mx)) { on = false; return; } if (mx > 10) locked = true; else return; }
      dx = Math.max(0, mx); show(dx);
    }, { capture: true, passive: true });
    const end = () => {
      if (!on) return; on = false;
      const b = locked && dx >= GO ? backBtn() : null; hideTip();
      if (b) b.click();
    };
    document.addEventListener('touchend', end, true); document.addEventListener('touchcancel', () => { on = false; hideTip(); }, true);
  }
  document.addEventListener('DOMContentLoaded', () => document.body.append(root));
  if (document.body) document.body.append(root);

  /* the small back chevron + "Training" used by the play screens and the Academy / Challenges lists */
  const BACK_TRAINING = '<svg width="11" height="18" viewBox="0 0 11 18" aria-hidden="true"><path d="M9 2L2 9l7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Training</span>';
  let screen = null; /* 'hub' | 'puzzle' | 'lesson' | 'challenge' */
  let session = 0; /* bumps on every screen change so stale async work stops */
  function setTop(title, right) {
    top.replaceChildren(); panel.classList.remove('tr-dis-panel');
    const back = btn('', 'tr-back', () => (RETURN ? RETURN() : openHub()));
    back.innerHTML = BACK_TRAINING;
    if (RETURN) { const sp = back.querySelector('span'); if (sp) sp.textContent = RETURN.label || 'Chapter'; }
    back.setAttribute('aria-label', RETURN ? 'Back to ' + (RETURN.label || 'the chapter').toLowerCase() : 'Back to Training');
    const t = el('div', 'tr-title', title);
    const r = el('div', 'tr-right');
    const v = el('button', 'tr-chip tr-view', B().view() === '2d' ? '3D' : '2D'); v.type = 'button';
    v.setAttribute('aria-label', 'Switch to ' + v.textContent + ' board');
    v.addEventListener('click', () => { const nv = B().view() === '2d' ? '3d' : '2d'; B().setView(nv); try { localStorage.setItem('chess.trainView', JSON.stringify(nv)); } catch { } v.textContent = nv === '2d' ? '3D' : '2D'; v.setAttribute('aria-label', 'Switch to ' + v.textContent + ' board'); });
    r.append(v); if (right) r.append(right);
    top.append(back, t, r); top.hidden = false;
  }
  const say = (node, text, tone) => { node.textContent = text; node.className = 'tr-say' + (tone ? ' ' + tone : ''); };

  function open() {
    if (!B()) return;
    root.hidden = false; document.body.classList.add('training-open');
    B().enter();
    void loadProfile().then(() => { if (screen === 'hub') renderHub(); });
    openHub();
  }
  function close() {
    document.body.classList.remove('tr-setting');
    session++; screen = null; B()?.onTap?.(null); RV = null;
    hub.hidden = true; top.hidden = true; panel.hidden = true; root.hidden = true;
    document.body.classList.remove('training-open');
    B()?.exit();
  }

  /* board marks + a one-line key under the task so the colours are never a guess */
  function mark(m) {
    m = m || {}; B().mark(m);
    let lg = panel.querySelector('.tr-legend');
    let items = [];
    if (m.tint && m.tint.length && !m.noLegend) items.push(['zone', 'Red zone: squares the enemy king can reach']);
    if (m.arrows && m.arrows.length) items.push(['arrow', 'Arrow: the move to play']);
    if (m.lift && !(m.arrows && m.arrows.length)) items.push(['lift', 'Highlighted: the piece to move']);
    if (m.legend) items = m.legend; else if (m.noLegend) items = [];
    if (!items.length || panel.hidden) { lg?.remove(); return; }
    if (!lg) { lg = el('div', 'tr-legend'); const head = panel.querySelector('.tr-head2'); if (head) head.after(lg); else panel.prepend(lg); }
    lg.replaceChildren(...items.map(([k, t]) => { const i = el('span', 'tr-lg ' + k); i.append(el('i'), document.createTextNode(t)); return i; }));
  }
  function openHub() {
    document.body.classList.remove('tr-setting'); session++; screen = 'hub'; PATH = null; RETURN = null; RV = null; ACTIVE = null;
    top.hidden = true; panel.hidden = true;
    B().onMove(null); B().onTap(null); mark({});
    renderHub(); hub.hidden = false;
    void loadSavedRows().then(() => {
      if (screen !== 'hub') return;
      const b = [...hub.querySelectorAll('.tr-card')].find((c) => c.textContent.includes('Saved games'))?.querySelector('.tr-card-badge');
      if (b) b.textContent = savedCount ? String(savedCount) : '';
    }).catch(() => {});
  }
  /* line icons for the Training rows (a glyph like ⚡ turns into a yellow emoji on iPhones) */
  const ICO = (d) => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const IC = {
    review: ICO('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5v4.8h4.8"/>'),
    threat: ICO('<path d="M12 4.2 3 19.5h18L12 4.2Z"/><path d="M12 10v4.2"/><path d="M12 17.2h.01"/>'),
    blunder: ICO('<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.6a2.4 2.4 0 0 1 4.6.8c0 1.6-2.3 2.1-2.3 3.6"/><path d="M12 16.9h.01"/>'),
    speed: ICO('<path d="M13.2 3.5 5.5 13.4h5.8l-.9 7.1 7.7-9.9h-5.8l.9-7.1Z"/>'),
    saved: ICO('<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.8L6 20V5a1 1 0 0 1 1-1Z"/>'),
    record: ICO('<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5a2 2 0 0 0 0 4h3"/><path d="M16 6h3a2 2 0 0 1 0 4h-3"/><path d="M12 13v4"/><path d="M8.5 20h7"/><path d="M10 17h4"/>'),
    style: ICO('<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
    more: ICO('<circle cx="6" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18" cy="12" r="1.3" fill="currentColor"/>'),
    about: ICO('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/>'),
    puzzle: ICO('<path d="M10 5.2a2 2 0 1 1 4 0V6.5h3.2c.4 0 .8.4.8.8v3.2h-1.3a2 2 0 1 0 0 4H18v3.2c0 .4-.4.8-.8.8H14v-1.3a2 2 0 1 0-4 0v1.3H6.8a.8.8 0 0 1-.8-.8v-3.2h1.3a2 2 0 1 0 0-4H6V7.3c0-.4.4-.8.8-.8H10V5.2Z"/>'),
    academy: ICO('<path d="M12 6.5C10.3 5.2 7.8 4.7 4 5v13c3.8-.3 6.3.2 8 1.5 1.7-1.3 4.2-1.8 8-1.5V5c-3.8-.3-6.3.2-8 1.5Z"/><path d="M12 6.5v13"/>'),
    flag: ICO('<path d="M5 21V4"/><path d="M5 4.5h12l-2.5 4 2.5 4H5"/>'),
    plus: ICO('<path d="M12 5.5v13"/><path d="M5.5 12h13"/>'),
  };
  const LOCK_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
  const LOCK_SM = LOCK_SVG.replace('width="15" height="15"', 'width="11" height="11" style="vertical-align:-1px"');
  function renderHub() {
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const head = el('div', 'tr-head');
    head.append(el('h2', '', 'Training'));
    const x = btn('', 'tr-x', close); x.setAttribute('aria-label', 'Close training');
    x.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
    head.append(x);
    const pz = P.puzzle;
    const acc = pz.attempted ? Math.round((pz.solved / pz.attempted) * 100) + '%' : '–';
    const lessonsDone = LESSONS.filter((l) => P.lessons[l.id]?.mastered).length;
    const chDone = Object.values(P.challenges).reduce((a, c) => a + (c.wins || 0), 0);
    const overall = Math.round(((Math.min(pz.solved, 100) / 100) + lessonsDone / LESSONS.length + Math.min(chDone, 20) / 20) / 3 * 100);
    /* hero: puzzle rating + overall progress ring; then four compact counters */
    const hero = el('div', 'tr-hero');
    const hm = el('div', 'tr-hero-main');
    hm.append(el('span', 'tr-hero-label', 'Puzzle rating'), el('b', 'tr-hero-num', String(Math.round(pz.rating))),
      el('span', 'tr-hero-sub', 'Peak ' + Math.round(pz.peak) + (pz.streak ? ' · 🔥 ' + pz.streak + ' streak' : '')));
    const ring = el('div', 'tr-ring'); ring.style.setProperty('--p', overall);
    ring.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" class="trk"/><circle cx="18" cy="18" r="15.5" class="val" pathLength="100" stroke-dasharray="' + overall + ' 100"/></svg>';
    const rl = el('span', 'tr-ring-label'); rl.append(el('b', '', overall + '%'), el('span', '', 'Overall')); ring.append(rl);
    hero.append(hm, ring, dailyPlay());
    const mini = el('div', 'tr-mini');
    const m = (v, l) => { const d = el('div'); d.append(el('b', '', v), el('span', '', l)); mini.append(d); };
    m(String(pz.solved), 'Solved'); m(acc, 'Accuracy'); m(lessonsDone + '/' + LESSONS.length, 'Lessons'); m(String(chDone), 'Challenges');
    const cards = el('div', 'tr-cards');
    const card = (title, sub, icon, badge, fn) => { const c = btn('', 'tr-card', fn); c.innerHTML = '<span class="tr-card-ico" aria-hidden="true">' + icon + '</span><span class="tr-card-text"><b></b><span></span></span><span class="tr-card-badge"></span><span class="tr-chev" aria-hidden="true">›</span>'; c.querySelector('b').textContent = title; c.querySelector('.tr-card-text span').textContent = sub; c.querySelector('.tr-card-badge').textContent = badge; cards.append(c); };
    const due = reviewDue().length, D = P.drills || {};
    const sharp = el('div', 'tr-cards');
    const scard = (title, sub, icon, badge, fn, hot) => { card(title, sub, icon, badge, fn); const c = cards.lastChild; if (hot) c.classList.add('hot'); sharp.append(c); };
    scard('Review', due ? due + (due === 1 ? ' card' : ' cards') + ' due today' : 'Misses come back after 1, 3 and 7 days', IC.review, due ? String(due) : '', () => openReview(), due > 0);
    scard('Spot the threat', 'Find their threat, then stop it', IC.threat, D.threat?.streak ? '🔥 ' + D.threat.streak : '', () => { PATH = null; RETURN = null; startThreat(); });
    scard('Blunder check', 'Safe move or blunder? Decide first', IC.blunder, D.blunder?.streak ? '🔥 ' + D.blunder.streak : '', () => { PATH = null; RETURN = null; startBlunder(); });
    scard('Speed rounds', 'Five quick puzzles on one pattern', IC.speed, '', () => openSpeed());
    card('Unlimited Puzzles', 'Tactics by rating, with hints', IC.puzzle, pz.solved ? pz.solved + ' solved' : '', () => openPuzzles());
    card('Endgame Academy', 'From the basics to checkmate', IC.academy, lessonsDone + '/' + LESSONS.length, () => openAcademy());
    card('Endgame Challenges', 'Win against a defending computer', IC.flag, chDone ? chDone + ' won' : '', () => openChallenges());
    card('Saved games', 'Pick up a game where you left off', IC.saved, savedCount ? String(savedCount) : '', () => openSaved());
    card('Matches', 'Your record vs humans and the computer', IC.record, '', () => void openMatchesPage());
    const you = el('div', 'tr-cards');
    const ng = (P.games || []).length;
    card('Your style', styleLine(), IC.style, ng ? String(Math.min(ng, 20)) + (ng === 1 ? ' game' : ' games') : '', () => openStyle()); you.append(cards.lastChild);
    const ab = btn('', 'tr-card', () => openAbout());
    ab.innerHTML = '<span class="tr-card-ico grey" aria-hidden="true">' + IC.about + '</span><span class="tr-card-text"><b>About Training</b><span>Ratings, levels and how it all works</span></span><span class="tr-chev" aria-hidden="true">›</span>';
    you.append(ab);
    /* everything is listed out: the course, Your style and About, then the drills and the practice tools (Review leads Sharpen) */
    hub.append(head, hero, mini, courseCard(), you,
      el('div', 'tr-section', 'Sharpen'), sharp, el('div', 'tr-section', 'Practice'), cards);
    const back = btn('Back to the game', 'tr-link', close); hub.append(back);
  }
  /* ------------------------------------------------------------------ saved games */
  let savedCount = 0, savedRows = [];
  const BACK = '<svg width="12" height="20" viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const subHead = (title, backTo, backLabel) => {
    const head = el('div', 'tr-head'); const back = btn('', 'tr-back', backTo);
    back.innerHTML = BACK + (backLabel || 'Training'); head.append(back, el('h2', '', title)); return head;
  };
  async function loadSavedRows() {
    const c = api(); if (!c || uid === 'local') return null;
    const { data, error } = await c.from('chess_saved_games')
      .select('id,group_id,source,owner_side,opponent_id,white_name,black_name,moves,sans,actions,fen,level,keep,created_at,start_fen,clock')
      .order('created_at', { ascending: false }).limit(60);
    if (error) throw error;
    savedRows = data || []; savedCount = savedRows.length;
    /* show opponents by their current name, so a later rename reaches old saved games too */
    const ids = [...new Set(savedRows.map((g) => g.opponent_id).filter(Boolean))];
    if (ids.length) { const { data: ps } = await c.from('chess_profiles').select('id,display_name').in('id', ids); for (const p of ps || []) if (p.display_name) oppNames[p.id] = p.display_name; }
    return savedRows;
  }
  const oppNames = {};
  const oppName = (g) => (g.opponent_id && oppNames[g.opponent_id]) || (g.owner_side === 'w' ? g.black_name : g.white_name) || 'your opponent';
  const savedTitle = (g) => g.source === 'custom' ? 'Custom position' : g.source === 'online' ? 'vs ' + oppName(g) : g.source === 'computer' ? 'vs Computer · Level ' + (g.level || 2) : 'Two players';
  const sideName = (s) => (s === 'b' ? 'Black' : 'White');
  const turnOf = (g) => ((g.fen || '').split(' ')[1] === 'b' ? 'b' : 'w');
  const whenOf = (g) => { const d = new Date(g.created_at); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
  function lastTwo(g) {
    const n = g.moves.length, out = [];
    for (let i = Math.max(0, n - 2); i < n; i++) out.push({ uci: g.moves[i], san: (g.sans || [])[i] || g.moves[i], color: i % 2 === 0 ? 'w' : 'b' });
    // A pawn-for-time change can shift whose move a ply was; trust the position for the last mover.
    if (out.length) { const last = out[out.length - 1]; const mover = turnOf(g) === 'w' ? 'b' : 'w'; if (last.color !== mover) out.forEach((m) => { m.color = m.color === 'w' ? 'b' : 'w'; }); }
    return out;
  }
  const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  function miniBoard(g) {
    const flip = g.owner_side === 'b', rows = (g.fen || '').split(' ')[0].split('/');
    const mark = {}; for (const m of lastTwo(g)) { mark[m.uci.slice(0, 2)] = m.color + 'f'; mark[m.uci.slice(2, 4)] = m.color + 't'; }
    let svg = '<svg viewBox="0 0 8 8" aria-hidden="true">';
    for (let r = 0; r < 8; r++) { let f = 0; for (const ch of rows[r] || '') {
      if (/\d/.test(ch)) { for (let k = 0; k < +ch; k++) { svg += sqSvg(r, f, null); f++; } continue; }
      svg += sqSvg(r, f, ch); f++; } }
    return svg + '</svg>';
    function sqSvg(r, f, pc) {
      const x = flip ? 7 - f : f, y = flip ? 7 - r : r, sq = 'abcdefgh'[f] + (8 - r), light = (r + f) % 2 === 0;
      const bc = window.familyChessBoardColors?.() || { light: '#ebecd0', dark: '#739552' };
      let out = '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + (light ? bc.light : bc.dark) + '"/>';
      const m = mark[sq]; if (m) out += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + (m[0] === 'w' ? '#64d2ff' : '#ff9f0a') + '" opacity="' + (m[1] === 't' ? 0.6 : 0.35) + '"/>';
      if (pc) { const src = window.familyChessPieceImg?.(pc);
        if (src) out += '<image href="' + src.replace(/"/g, '&quot;') + '" x="' + x + '" y="' + y + '" width="1" height="1"/>';
        else { const w = pc === pc.toUpperCase(); out += '<text x="' + (x + 0.5) + '" y="' + (y + 0.8) + '" text-anchor="middle" font-size="0.86" fill="' + (w ? '#fff' : '#111') + '">' + GLYPH[pc.toLowerCase()] + '</text>'; } }
      return out;
    }
  }
  /* ------------------------------------------------------------------ create game (position editor) */
  const PCS = ['K', 'Q', 'R', 'B', 'N', 'P'];
  function parseFen(fen) {
    const b = {}, parts = (fen || '').split(' '), rows = (parts[0] || '').split('/');
    for (let r = 0; r < 8; r++) { let f = 0; for (const ch of rows[r] || '') { if (/\d/.test(ch)) f += +ch; else { b['abcdefgh'[f] + (8 - r)] = ch; f++; } } }
    return { board: b, turn: parts[1] === 'b' ? 'b' : 'w' };
  }
  function buildFen(board, turn) {
    let place = '';
    for (let r = 8; r >= 1; r--) { let empty = 0; for (const f of 'abcdefgh') { const p = board[f + r]; if (!p) { empty++; continue; } if (empty) { place += empty; empty = 0; } place += p; } if (empty) place += empty; if (r > 1) place += '/'; }
    let cas = '';
    if (board.e1 === 'K') { if (board.h1 === 'R') cas += 'K'; if (board.a1 === 'R') cas += 'Q'; }
    if (board.e8 === 'k') { if (board.h8 === 'r') cas += 'k'; if (board.a8 === 'r') cas += 'q'; }
    return place + ' ' + turn + ' ' + (cas || '-') + ' - 0 1';
  }
  function checkFen(board, turn) {
    const all = Object.values(board);
    if (all.filter((p) => p === 'K').length !== 1 || all.filter((p) => p === 'k').length !== 1) return 'Each side needs exactly one king.';
    for (const sq in board) if (/p/i.test(board[sq]) && (sq[1] === '1' || sq[1] === '8')) return 'Pawns can’t stand on the first or last rank.';
    const C = B().Chess, fen = buildFen(board, turn);
    let c; try { c = new C(fen); } catch (e) { return 'That isn’t a legal position.'; }
    let other; try { other = new C(buildFen(board, turn === 'w' ? 'b' : 'w')); } catch { other = null; }
    if (other && other.inCheck()) return (turn === 'w' ? 'Black' : 'White') + ' is in check but it’s ' + (turn === 'w' ? 'White' : 'Black') + '’s move.';
    if (c.isCheckmate()) return 'That position is already checkmate.';
    if (c.isStalemate()) return 'That position is already stalemate.';
    return null;
  }
  function openEditor(src) {
    session++; hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    hub.classList.add('tr-ed-page');
    let { board, turn } = parseFen(src ? src.fen : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    let editing = src || null, tool = 'move', from = null, flip = false;
    hub.append(subHead(editing ? 'Edit position' : 'Create game', () => { hub.classList.remove('tr-ed-page'); editing ? openSavedGame(editing) : openSaved(); }, editing ? 'Back' : 'Saved games'));
    const boardEl = el('div', 'tr-ed-board');
    const pal = el('div', 'tr-ed-pal');
    const note = el('p', 'tr-ed-note');
    const say = (t, bad) => { note.textContent = t || ''; note.classList.toggle('bad', !!bad); };
    const glyph = (p) => { const src = window.familyChessPieceImg?.(p);
      if (src) { const im = el('img', 'tr-ed-img'); im.src = src; im.alt = ''; im.draggable = false; return im; }
      return el('span', 'tr-ed-pc ' + (p === p.toUpperCase() ? 'w' : 'b'), GLYPH[p.toLowerCase()]); };
    const bc = window.familyChessBoardColors?.();
    function draw() {
      boardEl.replaceChildren(); if (bc?.frame) boardEl.style.boxShadow = '0 0 0 4px ' + bc.frame + ', 0 10px 26px rgba(0,0,0,.5)';
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const file = 'abcdefgh'[flip ? 7 - f : f], rank = flip ? r + 1 : 8 - r, sq = file + rank;
        const cell = el('button', 'tr-ed-sq ' + ((f + r) % 2 ? 'd' : 'l') + (from === sq ? ' from' : ''));
        if (bc) cell.style.backgroundColor = (f + r) % 2 ? bc.dark : bc.light;
        cell.type = 'button'; cell.setAttribute('aria-label', sq);
        if (board[sq]) cell.append(glyph(board[sq]));
        if (f === 0) cell.append(el('i', 'tr-ed-rk', String(rank)));
        if (r === 7) cell.append(el('i', 'tr-ed-fl', file));
        cell.addEventListener('click', () => tap(sq));
        boardEl.append(cell);
      }
      for (const b of pal.querySelectorAll('button[data-t]')) b.classList.toggle('on', b.dataset.t === tool);
      for (const b of turnSeg.children) b.classList.toggle('on', b.dataset.v === turn);
    }
    function tap(sq) {
      say('');
      if (tool === 'move') {
        if (!from) { if (board[sq]) from = sq; }
        else { if (from !== sq) { board[sq] = board[from]; delete board[from]; } from = null; }
      } else if (tool === 'x') { delete board[sq]; }
      else {
        if (board[sq] === tool) delete board[sq];
        else { if (/k/i.test(tool)) for (const q in board) if (board[q] === tool) delete board[q]; board[sq] = tool; }
      }
      draw();
    }
    const tb = (t, content, label) => { const b = btn('', 'tr-ed-tool', () => { tool = t; from = null; draw(); }); b.dataset.t = t; b.setAttribute('aria-label', label); if (typeof content === 'string') b.textContent = content; else b.append(content); return b; };
    const r1 = el('div', 'tr-ed-row'), r2 = el('div', 'tr-ed-row'), r3 = el('div', 'tr-ed-row tools');
    for (const p of PCS) r1.append(tb(p, glyph(p), 'White ' + p));
    for (const p of PCS) r2.append(tb(p.toLowerCase(), glyph(p.toLowerCase()), 'Black ' + p));
    const mv = tb('move', '', 'Move pieces'); mv.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Move</span>';
    const er = tb('x', '', 'Erase'); er.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 20H9L4 15l9-9 7 7-6 6M8 11l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Erase</span>';
    const clear = btn('Clear', 'tr-ed-tool txt', () => { board = {}; from = null; draw(); });
    const reset = btn('Start', 'tr-ed-tool txt', () => { board = parseFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').board; from = null; draw(); });
    const fl = btn('Flip', 'tr-ed-tool txt', () => { flip = !flip; draw(); });
    r3.append(mv, er, clear, reset, fl);
    pal.append(r1, r2, r3);
    const turnSeg = el('div', 'tr-sg-seg tr-ed-turn');
    for (const v of ['w', 'b']) { const b = btn((v === 'w' ? 'White' : 'Black') + ' to move', '', () => { turn = v; draw(); }); b.dataset.v = v; turnSeg.append(b); }
    const bottom = el('div', 'tr-ed-actions');
    const load = btn('Load saved', 'tr-ed-load', () => void pickSaved());
    const save = btn(editing ? 'Save…' : 'Save', 'tr-sg-primary tr-ed-save', () => void doSaveEdit());
    bottom.append(load, save);
    hub.append(boardEl, pal, turnSeg, note, bottom);
    draw();
    async function pickSaved() {
      let rows; try { rows = await loadSavedRows(); } catch (e) { say('Couldn’t load saved games.', true); return; }
      if (!rows || !rows.length) { say('No saved games to load yet.', true); return; }
      const ov = el('div', 'tr-pop-ov'), card = el('div', 'tr-pop'), close = () => ov.remove();
      ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
      const hd = el('div', 'tr-pop-head'); hd.append(el('h3', '', 'Load a saved game'));
      card.append(el('i', 'tr-grab'), hd);
      const list = el('div', 'tr-saved tr-ed-pick');
      for (const g of rows) {
        const row = el('div', 'tr-saved-row');
        const go = btn('', 'tr-saved-go', () => { close(); editing = g; ({ board, turn } = parseFen(g.fen)); from = null; save.textContent = 'Save…'; hub.querySelector('.tr-head h2').textContent = 'Edit position'; say('Loaded “' + savedTitle(g) + '”. Edit it, then save as new or overwrite it.'); draw(); });
        const th = el('span', 'tr-saved-thumb'); th.innerHTML = miniBoard(g);
        const tx = el('span', 'tr-card-text'); tx.append(el('b', '', savedTitle(g)), el('span', 'tr-saved-meta', whenOf(g)));
        go.append(th, tx); row.append(go); list.append(row);
      }
      card.append(list, btn('Cancel', 'tr-ed-alt', close)); ov.append(card); root.append(ov);
    }
    async function doSaveEdit() {
      const err = checkFen(board, turn); if (err) { say(err, true); return; }
      const fen = buildFen(board, turn);
      const write = async (replace) => {
        const c = api(); if (!c || uid === 'local') { say('Sign in to save.', true); return; }
        say('Saving…');
        const { error } = await c.rpc('chess_save_local_game', { p_source: 'custom', p_moves: [], p_sans: [], p_fen: fen, p_side: turn, p_level: 2,
          p_white: 'White', p_black: 'Black', p_replace: replace, p_start_fen: fen });
        if (error) { say('Couldn’t save: ' + error.message, true); return; }
        hub.classList.remove('tr-ed-page'); openSaved();
      };
      if (!editing) { await write(null); return; }
      const ov = el('div', 'tr-pop-ov'), card = el('div', 'tr-pop'), close = () => ov.remove();
      ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
      const hd = el('div', 'tr-pop-head'); hd.append(el('h3', '', 'Save position'));
      card.append(el('i', 'tr-grab'), hd, el('p', 'tr-ed-poptext', 'You loaded “' + savedTitle(editing) + '”. Replace it with this position, or keep both?'),
        btn('Overwrite original', 'primary', () => { close(); void write(editing.id); }),
        btn('Save as new', 'tr-ed-alt', () => { close(); void write(null); }),
        btn('Cancel', 'tr-ed-alt quiet', close));
      ov.append(card); root.append(ov);
    }
  }
  async function openSaved() {
    session++; hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren(); hub.append(subHead('Saved games', () => openHub()));
    const loading = el('p', 'tr-about-foot', 'Loading…'); hub.append(loading);
    let rows;
    try { rows = await loadSavedRows(); } catch (e) { loading.textContent = 'Couldn’t load saved games. ' + (e?.message || ''); return; }
    loading.remove();
    if (rows === null) { const e = el('div', 'tr-saved-empty'); e.append(el('b', '', 'Sign in to use saved games'), el('p', '', 'Saved games live in your account so you can pick them up on any device.')); hub.append(e); return; }
    const create = btn('', 'tr-create', () => openEditor(null));
    create.innerHTML = '<span class="tr-create-ico" aria-hidden="true">' + IC.plus + '</span><span class="tr-card-text"><b>Create game</b><span>Set up any position, then save it</span></span><span class="tr-chev" aria-hidden="true">›</span>';
    hub.append(create);
    if (!rows.length) {
      const e = el('div', 'tr-saved-empty');
      e.append(el('b', '', 'No saved games yet'), el('p', '', 'During any game, tap the bookmark next to resign, or create a position above.'));
      hub.append(e); return;
    }
    const box = el('div', 'tr-saved');
    for (const g of rows) {
      const row = el('div', 'tr-saved-row');
      const go = btn('', 'tr-saved-go', () => openSavedGame(g));
      const txt = el('span', 'tr-card-text');
      const title = el('b', '', savedTitle(g)); if (g.keep) title.append(el('em', 'tr-keep-star', '★'));
      const meta = el('span', 'tr-saved-meta'); meta.append(el('span', '', 'Move ' + (Math.floor(g.moves.length / 2) + 1) + ' · ' + sideName(turnOf(g)) + ' to move'), el('span', 'tr-saved-when', whenOf(g)));
      txt.append(title, meta);

      const thumb = el('span', 'tr-saved-thumb'); thumb.innerHTML = miniBoard(g);
      go.append(thumb, txt, el('span', 'tr-chev', '›'));
      const canSend = g.source === 'online' && !!g.opponent_id;
      const under = el('div', 'tr-swipe-under');
      under.append(el('span', 'tr-swipe-send', canSend ? '↗ Send to ' + oppName(g) : 'Online games only'), el('span', 'tr-swipe-del', 'Delete 🗑'));
      row.append(under, go); box.append(row);
      swipeRow(row, go, { canSend, onDelete: () => swipeDelete(row, g), onSend: () => swipeSend(row, g) });
    }
    hub.append(box, el('p', 'tr-about-foot', 'Swipe left to delete or right to send back. Games marked ★ are kept.'));
  }
  /* swipe a row: left (red) removes it, right (green) re-sends a saved game. Like iPhone Mail: a long swipe or a
     quick flick acts at once; a shorter swipe leaves the row open on a Remove button (tap it, or tap the row to close) */
  function swipeRow(row, go, { canSend, onDelete, onSend }) {
    let d = null, open = false;
    const REVEAL = 104;
    const W = () => row.getBoundingClientRect().width || 300;
    const set = (x, anim) => { go.style.transition = anim ? 'transform .22s ease' : 'none'; go.style.transform = x ? 'translateX(' + x + 'px)' : ''; row.dataset.dir = x < 0 ? 'del' : x > 0 && onSend ? 'send' : ''; row.classList.toggle('armed', x < -W() * 0.35 || (x > W() * 0.35 && canSend)); };
    const shut = () => { open = false; row.classList.remove('open'); set(0, true); };
    row.addEventListener('pointerdown', (e) => { if (e.button > 0 || row.dataset.busy) return; d = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, dx: 0, base: open ? -REVEAL : 0, t: e.timeStamp, vx: 0, lx: e.clientX, lt: e.timeStamp }; });
    row.addEventListener('pointermove', (e) => {
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { d = null; return; } if (Math.abs(dx) < 10) return; d.on = true; try { row.setPointerCapture(e.pointerId); } catch { } }
      const dt = e.timeStamp - d.lt; if (dt > 0) { d.vx = (e.clientX - d.lx) / dt; d.lx = e.clientX; d.lt = e.timeStamp; }
      let x = d.base + dx; if (x > 0 && !canSend) x = onSend ? Math.min(x, 60) * 0.5 : 0;   /* saved games hint 'Online games only'; Review rows don't move right */
      d.dx = x; set(x);
    });
    const end = (e) => {
      if (!d || (e && e.pointerId !== d.id)) return;
      const was = d; d = null; if (!was.on) return;
      go.dataset.swiped = '1'; setTimeout(() => delete go.dataset.swiped, 50);
      const x = was.dx, flick = was.vx < -0.6 && x < -40;
      if (x < -W() * 0.45 || flick) { open = false; row.classList.remove('open'); set(-W(), true); setTimeout(onDelete, 200); return; }
      if (x > W() * 0.35 && canSend) { shut(); onSend(); return; }
      if (x < -56) { open = true; row.classList.add('open'); set(-REVEAL, true); return; }
      shut();
    };
    row.addEventListener('pointerup', end); row.addEventListener('pointercancel', () => { d = null; open ? set(-REVEAL, true) : set(0, true); });
    /* tapping the row while it is open just closes it; tapping the revealed Remove removes */
    go.addEventListener('click', (e) => { if (go.dataset.swiped || open) { e.stopImmediatePropagation(); e.preventDefault(); if (open && !go.dataset.swiped) shut(); } }, true);
    row.querySelector('.tr-swipe-del')?.addEventListener('click', (e) => { if (!open) return; e.stopPropagation(); open = false; row.classList.remove('open'); set(-W(), true); setTimeout(onDelete, 200); });
  }
  function swipeDelete(row, g) {
    row.dataset.busy = '1'; row.replaceChildren();
    const bar = el('div', 'tr-swipe-undo'); bar.append(el('span', '', 'Deleted ' + savedTitle(g)));
    let undone = false;
    bar.append(btn('Undo', 'tr-chip', () => { undone = true; openSaved(); }));
    row.append(bar);
    setTimeout(async () => {
      if (undone) return;
      const { error } = await api().from('chess_saved_games').delete().eq('id', g.id);
      if (error) { window.familyChessToast?.('Couldn’t delete: ' + error.message); if (screen === 'saved' || hub.contains(row)) openSaved(); return; }
      savedCount = Math.max(0, savedCount - 1);
      row.classList.add('gone'); setTimeout(() => row.remove(), 260);
    }, 3500);
  }
  function swipeSend(row, g) {
    row.dataset.busy = '1'; row.classList.add('sending');
    const t = row.querySelector('.tr-saved-meta span'); const old = t ? t.textContent : '';
    if (t) t.textContent = 'Sending to ' + oppName(g) + '…';
    void sendSaved(g, g.opponent_id, g.owner_side, oppName(g), (msg, bad) => {
      if (!bad) return;
      delete row.dataset.busy; row.classList.remove('sending'); if (t) t.textContent = old;
      window.familyChessToast?.(msg);
    });
  }
  function openSavedGame(g) {
    session++; hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren(); hub.append(subHead(savedTitle(g), () => openSaved(), 'Saved games'));
    const top = el('div', 'tr-sg-top');
    const board = el('div', 'tr-sg-board'); board.innerHTML = miniBoard(g);
    const info = el('div', 'tr-sg-info');
    info.append(el('span', 'tr-sg-label', g.moves.length ? 'Last moves' : 'Custom position'));
    for (const m of lastTwo(g)) { const c = el('span', 'tr-sg-move ' + m.color); c.append(el('i'), document.createTextNode(sideName(m.color) + ' · ' + m.san)); info.append(c); }
    info.append(el('span', 'tr-sg-turn', sideName(turnOf(g)) + ' to move'), el('span', 'tr-sg-meta', (g.source === 'custom' ? 'You play ' : 'You were ') + sideName(g.owner_side) + ' · saved ' + whenOf(g)));
    top.append(board, info); hub.append(top);
    const note = el('p', 'tr-sg-note'); const say = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); };
    // Primary: pick it straight back up the way it was being played.
    const actions = el('div', 'tr-sg-actions');
    const inviteBtn = btn('Invite ' + oppName(g), 'tr-sg-primary', () => void sendSaved(g, g.opponent_id, g.owner_side, oppName(g), say));
    if (g.source === 'online' && g.opponent_id) {
      actions.append(inviteBtn);
      // Only friends can be invited: swap to the computer if this opponent isn't a friend any more.
      void Promise.resolve(api()?.rpc('chess_are_friends', { p_a: uid, p_b: g.opponent_id })).then((r) => {
        if (r && r.data === false && inviteBtn.isConnected) {
          inviteBtn.replaceWith(btn('Play vs computer', 'tr-sg-primary', () => resumeHere(g, 'cpu', 2, g.owner_side)));
          say('Add ' + oppName(g) + ' as a friend to invite them (Play online → Friend’s code).');
        }
      }).catch(() => {});
    }
    else if (g.source === 'computer') actions.append(btn('Continue', 'tr-sg-primary', () => resumeHere(g, 'cpu', g.level || 2, g.owner_side)));
    else if (g.source === 'custom') actions.append(btn('Play vs computer', 'tr-sg-primary', () => resumeHere(g, 'cpu', 2, g.owner_side)));
    else actions.append(btn('Continue on this screen', 'tr-sg-primary', () => resumeHere(g, 'local', 2, g.owner_side)));
    actions.append(btn('Edit position', 'tr-sg-edit', () => openEditor(g)));
    hub.append(actions, note);
    // Other ways to play this position.
    hub.append(el('div', 'tr-section', 'Play it another way'));
    const list = el('div', 'tr-sg-list');
    let side = g.owner_side, level = g.level || 2;
    const sideSeg = el('div', 'tr-sg-seg');
    const paintSide = () => [...sideSeg.children].forEach((b) => b.classList.toggle('on', b.dataset.v === side));
    for (const v of ['w', 'b']) { const b = btn('Play ' + sideName(v), '', () => { side = v; paintSide(); }); b.dataset.v = v; sideSeg.append(b); }
    paintSide();
    const sideRow = el('div', 'tr-sg-item'); sideRow.append(el('span', 'tr-sg-item-label', 'Your side'), sideSeg); list.append(sideRow);
    const cpuRow = el('div', 'tr-sg-item');
    const lvSeg = el('div', 'tr-sg-seg lv');
    const paintLv = () => [...lvSeg.children].forEach((b) => b.classList.toggle('on', +b.dataset.v === level));
    for (let v = 1; v <= 5; v++) { const b = btn(String(v), '', () => { level = v; paintLv(); }); b.dataset.v = v; lvSeg.append(b); }
    paintLv();
    const cpuGo = btn('Play vs computer', 'tr-sg-go', () => resumeHere(g, 'cpu', level, side));
    cpuRow.append(el('span', 'tr-sg-item-label', 'Computer level'), lvSeg, cpuGo); list.append(cpuRow);
    const localRow = el('div', 'tr-sg-item');
    localRow.append(btn('Two players on this screen', 'tr-sg-go wide', () => resumeHere(g, 'local', 2, side))); list.append(localRow);
    const sendRow = el('div', 'tr-sg-item');
    const pick = el('select', 'tr-sg-pick'); pick.append(new Option('Choose a player…', ''));
    const sendGo = btn('Send', 'tr-sg-go', () => { const t = pick.value; if (!t) { say('Choose who to send it to.', true); return; } void sendSaved(g, t, side, pick.selectedOptions[0].textContent, say); });
    sendRow.append(el('span', 'tr-sg-item-label', 'Send to a player'), pick, sendGo); list.append(sendRow);
    hub.append(list);
    void (async () => { const c = api(); if (!c) return;
      // Friends only: games can only be sent to people you're friends with.
      const { data: fr } = await c.from('chess_friendships').select('user_a,user_b').eq('status', 'accepted');
      const ids = (fr || []).map((f) => (f.user_a === uid ? f.user_b : f.user_a));
      if (!ids.length) { pick.options[0].textContent = 'Add a friend first'; return; }
      const { data } = await c.from('chess_profiles').select('id,display_name').in('id', ids).order('display_name');
      for (const p of data || []) pick.add(new Option(p.display_name || 'Player', p.id)); if (g.opponent_id && ids.includes(g.opponent_id)) pick.value = g.opponent_id; })();
    // Keep + delete
    const keepRow = el('label', 'tr-sg-keep');
    const keep = el('input'); keep.type = 'checkbox'; keep.checked = !!g.keep;
    const kt = el('span', 'tr-card-text'); kt.append(el('b', '', 'Keep'), el('span', '', g.keep ? 'On: kept so you can replay it any time' : 'Off: removed once picked up'));
    keepRow.append(kt, keep, el('i', 'tr-switch'));
    keep.addEventListener('change', async () => { const c = api(); const { error } = await c.rpc('chess_saved_set_keep', { p_id: g.id, p_keep: keep.checked });
      if (error) { keep.checked = !keep.checked; say('Couldn’t update: ' + error.message, true); } else { g.keep = keep.checked; kt.lastChild.textContent = keep.checked ? 'On: kept so you can replay it any time' : 'Off: removed once picked up'; } });
    const del = btn('Delete', 'tr-sg-delete', async () => {
      if (!del.classList.contains('arm')) { del.classList.add('arm'); del.textContent = 'Tap to confirm'; setTimeout(() => { if (del.isConnected) { del.classList.remove('arm'); del.textContent = 'Delete'; } }, 2500); return; }
      const { error } = await api().from('chess_saved_games').delete().eq('id', g.id);
      if (error) say('Couldn’t delete: ' + error.message, true); else openSaved();
    });
    const foot = el('div', 'tr-sg-foot'); foot.append(keepRow, del); hub.append(foot);
    hub.classList.add('tr-sg-page'); hub.scrollTop = 0;
  }
  function resumeHere(g, mode, level, side) {
    if (!window.familyChessSaved) return;
    close();
    setTimeout(() => { window.familyChessSaved.load(g, { mode, level, side }); }, 60);
    if (!g.keep) void Promise.resolve(api()?.rpc('chess_saved_consume', { p_id: g.id })).catch(() => {});
  }
  async function sendSaved(g, target, side, name, say) {
    const c = api(); if (!c) return;
    say('Sending…');
    try {
      const { data, error } = await c.functions.invoke('chess-saved-game', { body: { saved_id: g.id, target_id: target, side } });
      if (error || !data?.ok) throw new Error(data?.error || (error && (await error.context?.json?.().catch(() => null))?.error) || error?.message || 'Couldn’t send.');
      void c.functions.invoke('chess-notify-challenge', { body: { challenge_id: data.challenge_id } }).catch(() => {});
      close();
      await window.familyChessOpenMatch?.(data.game_id, 'play');
      window.familyChessToast?.('Invite sent to ' + name + '. They have 10 minutes to accept.');
    } catch (e) { say(e.message || 'Couldn’t send.', true); }
  }
  function openAbout() {
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const head = el('div', 'tr-head'); const back = btn('', 'tr-back', () => openHub());
    back.innerHTML = '<svg width="12" height="20" viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Training';
    head.append(back, el('h2', '', 'About'));
    hub.append(head);
    /* a row: title, what it does, and (optionally) why it works, set apart in a quieter line */
    const sec = (title, rows) => {
      hub.append(el('div', 'tr-section', title));
      const box = el('div', 'tr-about');
      for (const [t, d, why] of rows) {
        const r = el('div', 'tr-about-item'); r.append(el('b', '', t), el('p', '', d));
        if (why) r.append(el('p', 'tr-about-why', why));
        box.append(r);
      }
      hub.append(box);
    };
    const pz = P.puzzle, n = Math.round(pz.rating), peak = Math.round(pz.peak), tried = pz.attempted;
    const band = Object.values(BANDS).find(([lo, hi]) => n >= lo && n <= hi) || (n < 400 ? BANDS[1] : BANDS[5]);
    const K = tried < 20 ? 40 : 24, odds = (gap) => 1 / (1 + Math.pow(10, gap / 400));
    const gain = (gap) => Math.round(K * (1 - odds(gap))), loss = (gap) => Math.round(K * odds(gap));
    /* your numbers: rating on the five-band scale, and what the next puzzle is worth at three difficulties */
    const me = el('div', 'tr-ab-hero');
    const top1 = el('div', 'tr-ab-top');
    const big = el('div', 'tr-ab-big'); big.append(el('b', '', String(n)), el('span', '', band[2] + ' · peak ' + peak));
    const settle = el('div', 'tr-ab-settle');
    if (tried < 20) settle.append(el('b', '', tried + '/20'), el('span', '', 'settling in'));
    else settle.append(el('b', '', String(tried)), el('span', '', 'puzzles rated'));
    top1.append(big, settle);
    const scale = el('div', 'tr-ab-scale'), lo = 400, hi = 2600;
    for (const [a1, b1, name] of Object.values(BANDS)) {
      const seg = el('div', 'tr-ab-seg' + (band[2] === name ? ' on' : ''));
      seg.style.flex = String(Math.min(b1, hi) - a1 + 1); seg.append(el('span', '', band[2] === name ? name : String(a1))); seg.title = name; scale.append(seg);
    }
    const mark = el('i', 'tr-ab-mark'); mark.style.left = ((Math.max(lo, Math.min(hi, n)) - lo) / (hi - lo) * 100).toFixed(1) + '%'; scale.append(mark);
    const tbl = el('div', 'tr-ab-odds');
    for (const [label, gap] of [['200 below you', -200], ['Your level', 0], ['200 above you', 200]]) {
      const c = el('div', 'tr-ab-odd' + (gap === 0 ? ' mid' : ''));
      c.append(el('span', '', label), el('b', '', Math.round(odds(gap) * 100) + '%'), el('em', 'up', '+' + gain(gap)), el('em', 'dn', '−' + loss(gap)));
      tbl.append(c);
    }
    me.append(top1, scale, tbl, el('p', 'tr-ab-note', 'Your chance of solving a puzzle at each level, and what a clean solve or a miss would do to your rating right now.'));
    hub.append(me);

    sec('How your rating moves', [
      ['It’s Elo', 'Before each puzzle the app works out how likely you are to solve it from the gap between your rating and the puzzle’s. Solve it and you gain the part you weren’t expected to get; miss it and you lose the part you were. That’s why the numbers above aren’t the same both ways.', 'It’s the same idea chess federations have used for players since the 1960s, so an easy solve barely moves you and an upset moves you a lot.'],
      ['Settles in', 'For your first 20 puzzles a result can move you up to 40 points, so your rating finds your level quickly. After that the most it moves is 24.' + (tried < 20 ? ' You have ' + (20 - tried) + ' to go.' : '')],
      ['Hints and solutions', 'A hint, the solution or a retry makes that puzzle unrated. It still counts as practice and still goes to Review if you missed it.'],
      ['Peak', 'Your highest rating so far. It never goes down.'],
    ]);
    sec('Where the puzzles come from', [
      ['Real games', 'Every puzzle is a moment from a game people played on Lichess, where one side had a winning shot. An engine checks that there is exactly one move that works at each step, so if you find a different winning move you’re told it also wins and asked to look for the most forcing one.'],
      ['Rated by players', 'A puzzle’s rating comes from how real players did on it: when strong players keep missing it, its rating climbs. Because of that, your number lines up roughly with Lichess puzzle ratings.', 'Everyone starts at 1200 here (Lichess starts players at 1500), which puts your first puzzles in the Easy band.'],
    ]);
    sec('Difficulty', [
      ['Adaptive', 'Picks puzzles within 150 points of your rating, so they get harder as you improve. Every third one comes from the theme you miss most.', 'Within 150 points you\u2019ll solve somewhere between a third and two thirds of what you\u2019re given: hard enough to teach you something, not so hard it turns into guessing.'],
      ['Fixed levels', 'Beginner 400–999 · Easy 1000–1399 · Intermediate 1400–1799 · Advanced 1800–2199 · Expert 2200+. You’re in ' + band[2] + '.'],
      ['Categories', 'Mixed gives every theme. Pick one (mates, forks, pins and more) to drill a single idea until you see it without looking for it.'],
    ]);
    const deck = (P.review || []).length, due = reviewDue().length;
    sec('Sharpen', [
      ['Review', 'Every puzzle, drill or game move you miss comes back the next day, then after 3 days, then after a week. Get it right three times in a row and it counts as learned. Review never changes your rating; swipe a row left on the Review page to drop a card.' + (deck ? ' Your deck has ' + deck + (deck === 1 ? ' card' : ' cards') + (due ? ', ' + due + ' due today.' : ', none due today.') : ''), 'Each return lands just as you’d start to forget it. Pulling a pattern back from memory at that point fixes it far better than seeing it again the same day.'],
      ['Spot the threat', 'Your opponent has a tactic ready. Tap the piece that would strike, then play a move that stops it.', 'Most puzzles train your attacks. This trains the other half: noticing what the other side is setting up before it happens.'],
      ['Blunder check', 'You’re shown a move you might play. Decide whether it’s safe or loses something; if it loses something, tap the piece that punishes it.', 'This is the check strong players run before every move: what does this allow?'],
      ['Speed rounds', 'Five easy puzzles on one pattern with a soft clock: aim for under 15 seconds each. Unrated.', 'Quick, correct repetition is what turns a pattern you can work out into one you simply see.'],
    ]);
    sec('Endgames', [
      ['Endgame Academy', LESSONS.length + ' lessons: check and stalemate, the basic mates, pawn endings, queen and rook endings and the defender’s side. A lesson is mastered when you pass its final test.', 'Two rook-ending positions carry a lot of weight: Lucena, where the stronger side wins by building a bridge with the rook to shelter the king, and Philidor, where the defender holds the draw by keeping the rook on the third rank, then checking from behind once the pawn advances.'],
      ['Endgame Challenges', 'Win a set ending (basic mates, stalemate traps, pawn endings) against a computer that fights back.', 'King and queen, king and rook, and king and pawn against a lone king use exact tables built into the app, so the computer always makes the best defense and only precise play wins.'],
      ['Overall', 'The ring on the Training page averages three things: puzzles solved (up to 100), lessons mastered and challenges won (up to 20).'],
    ]);
    sec(COURSE_LEN + '-day course', [
      ['Two sessions a day', 'A morning and an evening session, each under 90 minutes. The morning teaches an idea; the evening makes it stick. On two-chapter days the morning is the attack and the evening is how to stop it. Each unit ends with a test.', 'Coming back to an idea hours later, after a break, makes it stick far better than the same time spent in one sitting.'],
      ['Opens as you go', 'Finish a day to open the next one. Chapters, Endgame Academy lessons and Endgame Challenges open on the day the course uses them; the rest open when the course is done.'],
      ['Your path', CHAPTERS.length + ' chapters in course order, including ' + CHAPTERS.filter((c) => c.defend).length + ' defense chapters (🛡). Each one: learn the idea, practice it, then prove it in a row with no help. The first open, unfinished chapter is recommended next, or once your style profile has enough games, the open chapter that fixes what keeps costing you.'],
    ]);
    sec('Your games', [
      ['Your plan', 'After each game the end card reads it from your side: what you were trying to do in the opening, middlegame and endgame, how it went, and one way to do it better, with a link to the drill that fixes it.'],
      ['Your style', 'Collects those reads from your recent games: the plans you go for, the mistakes that keep costing you, and your weakest phase. Positions where you missed a much better move go into your Review deck.'],
    ]);
    hub.scrollTop = 0;
  }

  /* ------------------------------------------------------------------ puzzles */
  const BANDS = { 1: [400, 999, 'Beginner'], 2: [1000, 1399, 'Easy'], 3: [1400, 1799, 'Intermediate'], 4: [1800, 2199, 'Advanced'], 5: [2200, 3200, 'Expert'] };
  const CATS = [
    ['mixed', 'Mixed', () => true, null], ['mate1', 'Mate in 1', (t) => t.includes('mateIn1'), 'mateIn1'],
    ['mate2', 'Mate in 2', (t) => t.includes('mateIn2'), 'mateIn2'], ['mate3', 'Mate in 3+', (t) => /mateIn[345]/.test(t), 'mateIn3'],
    ['fork', 'Forks', (t) => /\bfork\b/.test(t), 'fork'], ['pin', 'Pins', (t) => /\bpin\b/.test(t), 'pin'],
    ['skewer', 'Skewers', (t) => /\bskewer\b/.test(t), 'skewer'], ['discovered', 'Discovered attacks', (t) => /discoveredAttack/.test(t), 'discoveredAttack'],
    ['double', 'Double attacks', (t) => /doubleCheck|\bfork\b/.test(t), 'doubleCheck'], ['sacrifice', 'Sacrifices', (t) => /sacrifice/.test(t), 'sacrifice'],
    ['defense', 'Defensive tactics', (t) => /defensiveMove/.test(t), 'defensiveMove'], ['promotion', 'Promotion', (t) => /promotion/i.test(t), 'promotion'],
    ['endgame', 'Endgame tactics', (t) => /endgame/.test(t), 'endgame'],
  ];
  const IDEA = {
    mateIn1: 'There is a checkmate right now. Look at every check.', mateIn2: 'Checkmate in two: a forcing first move leaves the king no escape.',
    mateIn3: 'A forced mate: keep checking and take away flight squares.', mateIn4: 'A long forced mate: every move should check or threaten mate.',
    fork: 'One piece can attack two targets at once.', pin: 'A piece is stuck in front of something more valuable. Attack it or win it.',
    skewer: 'Attack a valuable piece so that it moves and exposes the piece behind it.', discoveredAttack: 'Move one piece out of the way to unleash an attack from the piece behind it.',
    doubleCheck: 'Two pieces can give check at once; only a king move answers that.', sacrifice: 'Giving up material here opens the way to something bigger.',
    defensiveMove: 'You are under threat. Find the move that defends everything.', promotion: 'A pawn is close to queening. Clear its path or force it through.',
    advancedPawn: 'An advanced pawn is the key. Push it or support it.', hangingPiece: 'Something is unprotected. Win it.', trappedPiece: 'A piece has no safe squares. Attack it.',
    backRankMate: "The king is stuck behind its own pawns. Use the back rank.", deflection: 'Lure a defender away from what it protects.', attraction: 'Drag the king or a piece onto a square where it can be hit.',
    clearance: 'Clear a square or line for another piece.', interference: 'Put a piece between a defender and what it guards.', xRayAttack: 'Attack through an enemy piece.',
    zugzwang: 'Any move your opponent makes will hurt their position. Find the quiet waiting move.', quietMove: 'The strongest move is quiet: no check, no capture, but a big threat.',
    intermezzo: 'Before recapturing, insert a stronger in-between move.', capturingDefender: 'Take the piece that defends the key square.', exposedKing: 'The king is exposed. Attack it.',
    endgame: 'Endgame tactic: count tempi and use your king actively.', crushing: 'A strong blow decides the game.',
    opening: 'An opening trick: something is loose or the king is still in the middle. Punish it.', attackingF2F7: 'Aim at f2 or f7 — the square only the king defends.',
    kingsideAttack: 'Go after the king: count attackers against defenders and open a line.', rookEndgame: 'Rook endgame: active rook, active king, and watch the checks.',
    pawnEndgame: 'Pawn endgame: count moves to the queening square and use the opposition.',
  };
  const NAME = { opening: 'Opening', attackingF2F7: 'f2/f7 attack', kingsideAttack: 'King attack', rookEndgame: 'Rook endgame', pawnEndgame: 'Pawn endgame', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', mateIn4: 'Mate in 4', mateIn5: 'Mate in 5', fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discoveredAttack: 'Discovered attack', doubleCheck: 'Double check', sacrifice: 'Sacrifice', defensiveMove: 'Defensive move', promotion: 'Promotion', hangingPiece: 'Hanging piece', backRankMate: 'Back-rank mate', deflection: 'Deflection', attraction: 'Attraction', zugzwang: 'Zugzwang', quietMove: 'Quiet move', trappedPiece: 'Trapped piece', clearance: 'Clearance', interference: 'Interference', intermezzo: 'In-between move', xRayAttack: 'X-ray attack', capturingDefender: 'Remove the defender', exposedKing: 'Exposed king', advancedPawn: 'Advanced pawn', endgame: 'Endgame' };
  let devSet = null;
  async function loadDev() {
    if (devSet) return devSet;
    try { const r = await fetch('chess-puzzles-dev.json?v=1'); const j = await r.json(); devSet = j.puzzles.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes })); }
    catch { devSet = []; }
    return devSet;
  }
  let remotePuzzles = true;
  function band() {
    const lv = P.settings.level;
    if (lv === 'adaptive') { const r = Math.round(P.puzzle.rating); return [r - 150, r + 150]; }
    return BANDS[lv].slice(0, 2);
  }
  /* opt (drills, speed rounds): { theme: string | string[], lo, hi } instead of the puzzle settings */
  let focusName = '';
  async function nextPuzzle(opt = null) {
    if (PATH && PATH.themes) PATH.theme = PATH.themes[Math.floor(Math.random() * PATH.themes.length)];   /* course blocks mix their themes */
    focusName = '';
    let cat = CATS.find((c) => c[0] === P.settings.cat) || CATS[0];
    const recent = new Set(P.puzzle.history.slice(-300).map((h) => h.id).concat((P.seen || []).slice(-200)));
    let [lo, hi] = band();
    if (opt) {
      const th = Array.isArray(opt.theme) ? pick(opt.theme) : opt.theme;
      if (th) { const re = new RegExp('\\b' + th + '\\b'); cat = [th, th, (t) => re.test(t), th]; } else cat = CATS[0];
      lo = Math.max(400, opt.lo); hi = Math.max(lo + 200, opt.hi);
    } else if (!PATH && cat[0] === 'mixed' && P.settings.level === 'adaptive' && P.puzzle.attempted % 3 === 2) {
      /* every third adaptive puzzle comes from your weakest theme (seen 6+ times, under 70% solved) */
      const weak = CATS.filter((c) => c[3] && c[0] !== 'mixed').map((c) => [c, P.puzzle.cats[c[0]]])
        .filter(([, st]) => st && st.a >= 6 && st.s / st.a < 0.7).sort((a, b) => a[1].s / a[1].a - b[1].s / b[1].a);
      if (weak.length) { cat = weak[0][0]; focusName = cat[1]; }
    } else if (PATH && PATH.theme) { const th = PATH.theme, re = new RegExp('\\b' + th + '\\b'); cat = [th, th, (t) => re.test(t), th]; const up = Math.max(0, Math.min(400, Math.round(P.puzzle.rating) - 1300)); lo = PATH.lo + up; hi = PATH.hi + up; }
    /* skewer practice and speed rounds want the skewer on your first move (the pattern itself, no setup moves);
       about a third of skewer puzzles start with a setup, so a few of those are passed over */
    const pure = cat[3] === 'skewer' && !!(opt || (PATH && PATH.step === 'practice'));
    const fits = (p) => !pure || skewerIn(p.fen, p.moves, 1)?.set === 1;
    const c = api();
    if (c && remotePuzzles && uid !== 'local') {
      let spare = null; const skip = [];
      try {
        for (let widen = 0; widen < 3;) {
          const { data, error } = await c.rpc('chess_next_puzzle', { p_min: lo - widen * 200, p_max: hi + widen * 200, p_theme: cat[3], p_exclude: [...recent].slice(-200).concat(skip) });
          if (error) { remotePuzzles = false; break; }
          const row = Array.isArray(data) ? data[0] : data;
          if (!row || !row.fen) { widen++; continue; }
          const p = { id: row.id, fen: row.fen, moves: row.moves.split(' '), rating: row.rating, themes: (row.themes || []).join(' '), src: 'db' };
          if (fits(p)) return p;
          spare = spare || p; skip.push(p.id);
          if (skip.length >= 4) break;
        }
      } catch { remotePuzzles = false; }
      if (spare) return spare;
    }
    const any = (await loadDev()).filter((p) => cat[2](p.themes)), clean = any.filter(fits);
    const all = clean.length >= 3 ? clean : any;
    for (let widen = 0; widen < 6; widen++) {
      const inBand = all.filter((p) => p.rating >= lo - widen * 150 && p.rating <= hi + widen * 150);
      const unseen = inBand.filter((p) => !recent.has(p.id));
      if (unseen.length) return { ...pick(unseen), src: 'dev' };
      if (widen === 5 && inBand.length) { /* everything seen: oldest first */
        const order = new Map(P.puzzle.history.map((h, i) => [h.id, i]));
        return { ...inBand.sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1))[0], src: 'dev' };
      }
    }
    return all.length ? { ...pick(all), src: 'dev' } : null;
  }

  let PZ = null; /* current puzzle state */
  function openPuzzles() {
    hub.hidden = true; screen = 'puzzle';
    void startPuzzle();
  }
  function puzzleTop() {
    if (PATH && PATH.speed) { setTop('Speed · ' + PATH.label, el('span', 'tr-chip dim', Math.min(PATH.res.length + 1, SPEED_N) + '/' + SPEED_N)); return; }
    if (PATH && PATH.speedFix) { setTop('Missed · ' + PATH.label, el('span', 'tr-chip dim', (PATH.i + 1) + '/' + PATH.list.length)); return; }
    if (PATH && PATH.review) { setTop('Review', el('span', 'tr-chip dim', (RV ? RV.i + 1 : 1) + '/' + (RV ? RV.items.length : 1))); return; }
    if (PATH && PATH.daily) { setTop('Daily puzzle', el('span', 'tr-chip dim', '🔥 ' + (P.daily.streak || 0))); return; }
    if (PATH && PATH.course) { const S = cstate(PATH.course); setTop(PATH.label, el('span', 'tr-chip dim', PATH.exam ? (S.streak || 0) + '/' + PATH.count + ' in a row' : Math.min(S.n || 0, PATH.count) + '/' + PATH.count)); return; }
    if (PATH) { setTop(PATH.ch.title, el('span', 'tr-chip dim', pathPill())); return; }
    const r = el('button', 'tr-chip', Math.round(P.puzzle.rating) + ''); r.type = 'button'; r.title = 'Puzzle rating · settings';
    r.addEventListener('click', puzzleSettings);
    setTop('Puzzles', r);
  }
  function puzzleSettings() {
    const ov = el('div', 'tr-pop-ov'), card = el('div', 'tr-pop');
    const close = () => ov.remove();
    ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
    const hd = el('div', 'tr-pop-head'); hd.append(el('h3', '', 'Puzzle settings'), el('span', 'tr-pop-sub', 'Rating ' + Math.round(P.puzzle.rating)));
    card.append(el('i', 'tr-grab'), hd);
    const lv = el('div', 'tr-seg tr-lv');
    for (const [v, label] of [['adaptive', 'Adaptive'], [1, 'Beginner'], [2, 'Easy'], [3, 'Intermediate'], [4, 'Advanced'], [5, 'Expert']]) {
      const b = btn('', P.settings.level === v ? 'on' : '', () => { P.settings.level = v; save(); close(); void startPuzzle(); });
      b.append(el('b', '', label), el('small', '', v === 'adaptive' ? 'Matches you' : BANDS[v][0] + (v === 5 ? '+' : '–' + BANDS[v][1])));
      lv.append(b);
    }
    card.append(el('span', 'tr-label', 'Difficulty'), lv);
    const cs = el('div', 'tr-seg wrap');
    for (const [v, label] of CATS) { const b = btn(label, P.settings.cat === v ? 'on' : '', () => { P.settings.cat = v; save(); close(); void startPuzzle(); }); cs.append(b); }
    card.append(el('span', 'tr-label', 'Category'), cs, btn('Done', 'primary', close));
    ov.append(card); root.append(ov);
  }
  async function startPuzzle(retry = false) {
    const my = ++session; screen = 'puzzle';
    puzzleTop(); panel.hidden = false; panel.replaceChildren();
    const msg = el('div', 'tr-say', 'Loading a puzzle…'); panel.append(msg);
    const p = retry && PZ ? PZ.p : PATH && PATH.review ? unpackP(PATH.item.data) : PATH && PATH.speedFix ? PATH.list[PATH.i] : await nextPuzzle(PATH && PATH.opt || null);
    if (my !== session) return;
    if (!p && PATH) { say(msg, 'Couldn’t load a puzzle for this chapter. Check your connection and try again.', 'bad'); const r = el('div', 'tr-actions'); r.append(btn('Try again', 'primary', () => void startPuzzle()), btn('Back to chapter', 'quiet', () => RETURN && RETURN())); panel.append(r); return; }
    if (!p) { say(msg, 'No puzzles available for this filter. Try Mixed.', 'bad'); panel.append(btn('Settings', '', puzzleSettings)); return; }
    const C = B().Chess, c0 = new C(p.fen);
    const side = other(c0.turn());
    const casual = !!(PATH && (PATH.review || PATH.speed || PATH.speedFix));   /* review cards and speed rounds never move your rating */
    PZ = { p, side, i: 1, hints: 0, failed: !!retry, done: false, retry, rated: !retry && !casual, recorded: !!retry || !!(PATH && PATH.speedFix) };   /* a speed-round miss was already counted (and put in the review deck) */
    /* skewer puzzles (not mates) know their skewer: hints point at the line, the result says what happened */
    if (/\bskewer\b/.test(p.themes) && ((PATH && PATH.theme === 'skewer') || !/mate/i.test(p.themes))) PZ.sk = skewerIn(p.fen, p.moves, 1);
    if (PATH && PATH.opt) { P.seen = (P.seen || []).concat(p.id).slice(-300); }
    B().setup({ fen: p.fen, side, opponent: 'Puzzle' }); B().busy(true); mark({});
    const level = Object.entries(BANDS).find(([, [lo, hi]]) => p.rating >= lo && p.rating <= hi)?.[1][2] || '';
    renderPuzzlePanel(level);
    await sleep(650); if (my !== session) return;
    B().play(p.moves[0]); /* the opponent's last move, then the player's turn */
    await sleep(350); if (my !== session) return;
    B().busy(false);
    if (PATH && PATH.speed) say(PZ.msgNode, 'Go!');
    else say(PZ.msgNode, PATH && PATH.speedFix ? 'You missed this one in the round. No clock now — take your time.' : PATH && PATH.review ? 'You missed this one before. Find the best move.' : focusName && !retry ? 'Find the best move. Practicing ' + focusName.toLowerCase() + ', a theme you miss more often.' : 'Find the best move.');
    if (PATH && PATH.speed) { PATH.t0 = performance.now(); speedTick(my); }
    B().onMove((uci) => void onPuzzleMove(uci, my));
  }
  function renderPuzzlePanel(level) {
    panel.replaceChildren();
    if (PATH && PATH.speed) return speedPanel();
    const head = el('div', 'tr-head2');
    head.append(el('span', 'tr-turn ' + PZ.side, PZ.side === 'w' ? '♔' : '♚'), el('b', 'tr-h-title', (PZ.side === 'w' ? 'White' : 'Black') + ' to move'));
    const tags = el('span', 'tr-h-tags'); tags.append(el('span', 'tr-tag', level + ' ' + PZ.p.rating));
    if (P.puzzle.streak) tags.append(el('span', 'tr-tag hot', '🔥 ' + P.puzzle.streak));
    head.append(tags);
    const msg = el('div', 'tr-say', 'Find the best move.'); PZ.msgNode = msg;
    const row = el('div', 'tr-actions');
    PZ.hintBtn = btn('Hint', 'hint', () => hint(), 'hint'); PZ.hintBtn.setAttribute('aria-label', 'Hint (level 1 of 3)');
    const pips = el('span', 'tr-pips'); for (let k = 0; k < 3; k++) pips.append(el('i')); PZ.hintBtn.append(pips);
    row.append(PZ.hintBtn, btn('Solution', 'quiet', () => void showSolution(), 'eye'), btn(PATH && PATH.review ? 'Next card' : PATH && PATH.speedFix ? 'Next' : 'Skip', 'quiet', () => { if (PATH && PATH.speedFix) return speedFixNext(); if (PATH && PATH.review) { reviewResult(PATH.item, false); return reviewNext(); } if (PATH && PATH.step === 'prove' && !pathState(PATH.ch).prove) { pathState(PATH.ch).streak = 0; save(); } if (PATH && PATH.exam && !cstate(PATH.course).done) { cstate(PATH.course).streak = 0; save(); } void startPuzzle(); }, 'skip'));
    PZ.rowNode = row;
    panel.append(head, msg, row);
  }
  /* a puzzle's ideas, most useful first: the chapter's own theme, then the tactics, then broad tags like "endgame" */
  const BROAD = new Set(['endgame', 'crushing']);
  function themesList(t) {
    const lead = PATH && typeof PATH.theme === 'string' ? PATH.theme : '';
    return t.split(' ').filter((x) => IDEA[x]).sort((a, b) => (b === lead) - (a === lead) || BROAD.has(a) - BROAD.has(b));
  }
  /* level-1 hint for a skewer puzzle, by where you are in it: the setup, the skewer itself, or the capture */
  function skewerHint() {
    const s = PZ.sk; if (!s) return null;
    const F = PNAME[s.front.type], K = PNAME[s.back.type];
    if (s.set > 0 && PZ.i < s.set) return { text: 'Set it up first: one forcing move lines things up, then a skewer wins the ' + K + '.' };
    if (PZ.i === s.set) return { text: 'The ' + F + ' on ' + s.front.sq + ' and the ' + K + ' on ' + s.back.sq + ' stand on the same ' + s.line.replace(/^.*(file|rank)$/, '$1') + '. ' + (s.front.type === 'k' ? 'Check the king along it.' : 'Attack the ' + F + ' along it.'), rings: [s.front.sq, s.back.sq], legend: 'Ringed: the two pieces on one line' };
    if (PZ.i === s.take) return { text: 'The ' + F + ' stepped off the line. Take the ' + K + ' that stood behind it.', rings: [s.back.sq], legend: 'Ringed: the piece left behind' };
    return null;
  }
  /* after a skewer puzzle: what the skewer was, in this position */
  function skewerSay(s) {
    const F = PNAME[s.front.type], K = PNAME[s.back.type];
    if (s.set < 0) return 'Skewer — the ' + F + ' on ' + s.front.sq + ' had to step off the line, and ' + s.sans[s.take] + ' took the ' + K + ' behind it.';
    const lead = s.set === 3 ? s.sans[1] + ' set it up. Then ' : s.set > 3 ? 'The first moves set it up. Then ' : '';
    return 'Skewer — ' + lead + s.sans[s.set] + (s.front.type === 'k' ? ' checked the king on ' : ' attacked the ' + F + ' on ') + s.front.sq + ', with the ' + K + ' on ' + s.back.sq + ' behind it on the ' + (s.line === 'diagonal' ? 'same diagonal' : s.line) + '. '
      + (s.front.type === 'k' ? 'The king stepped aside, and ' : 'The ' + F + ' moved away, and ') + s.sans[s.take] + ' took the ' + K + '.';
  }
  function hint() {
    if (!PZ || PZ.done) return;
    const want = PZ.p.moves[PZ.i]; if (!want) return;
    PZ.hints = Math.min(3, PZ.hints + 1); P.puzzle.hints++; save();
    const sk = PZ.hints === 1 ? skewerHint() : null;
    if (sk) { mark(sk.rings ? { rings: sk.rings, ringColor: '#ffd60a', legend: [['ring', sk.legend]] } : {}); say(PZ.msgNode, sk.text, 'idea'); }
    else if (PZ.hints === 1) { const th = themesList(PZ.p.themes); say(PZ.msgNode, '' + (IDEA[th.find((x) => /mate/.test(x))] || IDEA[th[0]] || 'Look for checks, captures and threats.'), 'idea'); }
    else if (PZ.hints === 2) { mark({ sel: want.slice(0, 2), lift: want.slice(0, 2) }); say(PZ.msgNode, 'Hint: move the highlighted piece.'); }
    else { mark({ arrows: [[want.slice(0, 2), want.slice(2, 4)]], lift: want.slice(0, 2) }); say(PZ.msgNode, 'Hint: play the move the arrow shows.'); }
    PZ.hintBtn.querySelectorAll('.tr-pips i').forEach((p, k) => p.classList.toggle('on', k < PZ.hints));
    if (PZ.hints >= 3) PZ.hintBtn.classList.add('used');
  }
  async function onPuzzleMove(uci, my) {
    if (!PZ || PZ.done || my !== session) return;
    const want = PZ.p.moves[PZ.i];
    mark({});
    const C = B().Chess, c = new C(B().fen());
    const mateNow = c.isCheckmate();
    if (uci === want || (mateNow && PZ.i === PZ.p.moves.length - 1) || (mateNow)) {
      PZ.i += 2;
      if (PZ.i - 1 >= PZ.p.moves.length || mateNow) return void solved();
      say(PZ.msgNode, 'Correct. Keep going.', 'good');
      B().busy(true); await sleep(450); if (my !== session) return;
      B().play(PZ.p.moves[PZ.i - 1]); await sleep(300); if (my !== session) return;
      B().busy(false); return;
    }
    /* a different move: is it an equally good alternative (not just a "still winning" one)? */
    B().busy(true);
    const fenBefore = (() => { const h = new C(PZ.p.fen); for (let k = 0; k < PZ.i; k++) h.move({ from: PZ.p.moves[k].slice(0, 2), to: PZ.p.moves[k].slice(2, 4), promotion: PZ.p.moves[k][4] }); return h.fen(); })();
    say(PZ.msgNode, 'Checking your move…');
    const a = await engine(fenBefore, 5, 900, uci);
    if (my !== session) return;
    const close = a && a.playedScore != null && a.playedScore >= a.bestScore - 25 && a.playedScore >= 250 && Math.abs(a.bestScore) < MATE - 500;
    await sleep(250); B().takeBack(1); B().busy(false);
    if (close) { say(PZ.msgNode, 'That also wins, but this puzzle has a more forcing move. Try again.', 'warn'); return; }
    fail();
  }
  function ratingChange(ok) {
    const r = P.puzzle.rating, pr = PZ.p.rating, n = P.puzzle.attempted;
    const E = 1 / (1 + Math.pow(10, (pr - r) / 400)), K = n < 20 ? 40 : 24;
    return Math.round(ok ? K * (1 - E) : -K * E);
  }
  function record(ok) {
    const pz = P.puzzle, rated = PZ.rated && !PZ.hints && !PZ.recorded;
    let delta = 0;
    if (!PZ.recorded) {
      pz.attempted++;
      if (ok) { pz.solved++; if (!PZ.hints) pz.clean++; pz.streak++; pz.best = Math.max(pz.best, pz.streak); }
      else { pz.failed++; pz.streak = 0; }
      courseTick('puzzle', ok, ok && !PZ.hints);
      for (const t of themesList(PZ.p.themes).concat(CATS.filter((c) => c[0] !== 'mixed' && c[2](PZ.p.themes)).map((c) => c[0]))) {
        const s = pz.cats[t] || (pz.cats[t] = { a: 0, s: 0 }); s.a++; if (ok) s.s++;
      }
      if (rated) { delta = ratingChange(ok); pz.rating = Math.max(100, pz.rating + delta); pz.peak = Math.max(pz.peak, pz.rating); }
      if (!ok && !(PATH && (PATH.review || PATH.speedFix))) reviewAdd('puzzle', PZ.p);
      pz.history.push({ id: PZ.p.id, ok, h: PZ.hints, r: PZ.p.rating, d: delta, t: Date.now() });
      if (pz.history.length > 400) pz.history = pz.history.slice(-400);
      PZ.recorded = true; save();
      const c = api();
      if (c && uid !== 'local' && remoteOk) Promise.resolve(c.from('chess_puzzle_attempts').insert({ user_id: uid, puzzle_id: PZ.p.id, solved: ok, hints: PZ.hints, rated, rating_before: Math.round(pz.rating - delta), rating_after: Math.round(pz.rating) })).catch(() => { });
    }
    return { delta, rated };
  }
  function solved() {
    if (PATH && PATH.speed) return speedResult(!PZ.failed);
    PZ.done = true; B().busy(true);
    const { delta, rated } = record(!PZ.failed);
    const th = themesList(PZ.p.themes);
    panel.replaceChildren();
    const head = el('div', 'tr-result ' + (PZ.failed ? 'bad' : 'good'), PZ.retry ? 'Solved on retry' : PZ.failed ? 'Solved after a miss' : PZ.hints ? 'Solved with hints' : 'Solved!');
    const meta = el('div', 'tr-meta');
    meta.append(el('span', 'tr-pill', 'Puzzle ' + PZ.p.rating), el('span', 'tr-pill', rated ? (delta >= 0 ? '+' : '') + delta + ' → ' + Math.round(P.puzzle.rating) : 'Unrated'), el('span', 'tr-pill', 'Streak ' + P.puzzle.streak));
    const ex = el('div', 'tr-say', PZ.sk ? skewerSay(PZ.sk) : th.length ? th.slice(0, 2).map((x) => NAME[x] || x).join(' · ') + ' — ' + (IDEA[th.find((x) => /mate/.test(x))] || IDEA[th[0]]) : '');
    const row = el('div', 'tr-actions'); row.append(btn('Next puzzle', 'primary', () => void startPuzzle(), 'next'), btn('Retry', 'quiet', () => void startPuzzle(true), 'retry'));
    const pathNote = PATH ? pathPuzzleResult(!PZ.failed, !PZ.hints, row) : null;
    panel.append(head, meta, ex); if (pathNote) panel.append(pathNote); panel.append(row); puzzleTop();
  }
  function fail() {
    if (PATH && PATH.speed) { PZ.failed = true; return speedResult(false); }
    const first = !PZ.failed; PZ.failed = true;
    if (first && PATH && PATH.step === 'prove') { pathState(PATH.ch).streak = 0; save(); }
    const { delta, rated } = first ? record(false) : { delta: 0, rated: false };
    say(PZ.msgNode, first && rated ? 'Not the move. ' + delta + ' rating. Try again or see the solution.' : 'Not the move. Try again.', 'bad');
    puzzleTop();
    if (!PZ.rowNode.querySelector('.retry')) { const r = btn('Retry', 'quiet retry', () => void startPuzzle(true), 'retry'); PZ.rowNode.prepend(r); }
  }
  async function showSolution() {
    if (!PZ || PZ.done) return;
    const my = session;
    if (!PZ.failed) { PZ.failed = true; record(false); if (PATH && PATH.step === 'prove') { pathState(PATH.ch).streak = 0; save(); } }
    PZ.done = true; B().busy(true); say(PZ.msgNode, 'Solution:');
    for (let k = PZ.i; k < PZ.p.moves.length; k++) {
      const u = PZ.p.moves[k];
      mark({ arrows: [[u.slice(0, 2), u.slice(2, 4)]] }); await sleep(700); if (my !== session) return;
      B().play(u); await sleep(650); if (my !== session) return;
    }
    mark({});
    panel.replaceChildren();
    const th = themesList(PZ.p.themes);
    panel.append(el('div', 'tr-result bad', 'Puzzle failed'), el('div', 'tr-say', PZ.sk ? skewerSay(PZ.sk) : th.length ? (NAME[th[0]] || th[0]) + ' — ' + IDEA[th[0]] : ''));
    const row = el('div', 'tr-actions');
    if (PATH && PATH.review) { reviewResult(PATH.item, false); panel.append(el('div', 'tr-say', 'It will come back tomorrow.')); row.append(btn('Next card', 'primary', reviewNext, 'next')); }
    else if (PATH && PATH.speedFix) row.append(speedFixBtn(), btn('Retry', 'quiet', () => void startPuzzle(true), 'retry'));
    else row.append(btn('Next puzzle', 'primary', () => void startPuzzle(), 'next'), btn('Retry', 'quiet', () => void startPuzzle(true), 'retry'));
    panel.append(row);
    puzzleTop();
  }

  /* ------------------------------------------------------------------ endgame positions */
  /* random legal start for a mating-material ending: player (White) to move, nothing in check, no stalemate */
  function genEnding(pieces, opts = {}) {
    const C = B().Chess;
    for (let tries = 0; tries < 4000; tries++) {
      const c = new C(); c.clear();
      const used = new Set();
      const place = (type, color, sq) => { c.put({ type, color }, sq); used.add(sq); };
      const free = () => { let s; do s = pick(SQS); while (used.has(s)); return s; };
      const bk = opts.bk ? pick(opts.bk) : free(); place('k', 'b', bk);
      let wk; do wk = free(); while (dist(wk, bk) < 2); place('k', 'w', wk);
      let bad = false; const lightSq = (s) => { const [f, r] = fr(s); return (f + r) % 2 === 1; };
      const bishops = [];
      for (const t of pieces) { let s; do s = free(); while (dist(s, bk) < 2); if (t === 'b') bishops.push(s); if (t === 'p') { const r = fr(s)[1]; if (r === 0 || r === 7) { bad = true; break; } } place(t, 'w', s); }
      if (bad) continue;
      if (bishops.length === 2 && lightSq(bishops[0]) === lightSq(bishops[1])) continue;
      const fen = c.fen().replace(/ w .*$/, ' w - - 0 1');
      let x; try { x = new C(fen); } catch { continue; }
      const blackView = new C(fen.replace(' w ', ' b '));
      if (blackView.inCheck() || x.inCheck() || x.isGameOver()) continue;
      if (opts.minBox && box(fen, 'b').area < opts.minBox) continue;
      if (opts.test && !opts.test(x, fen)) continue;
      return fen;
    }
    return null;
  }
  const EDGE = SQS.filter(onEdge), CORNER = ['a1', 'a2', 'b1', 'b2', 'a8', 'a7', 'b8', 'b7', 'g1', 'h1', 'h2', 'g2', 'h8', 'g8', 'h7', 'g7'];

  /* ------------------------------------------------------------------ move judgement for endgames */
  async function assess(fenBefore, uci, goal, me) {
    const C = B().Chess, c = new C(fenBefore), def = other(me);
    const mates = mateMoves(new C(fenBefore));
    const bxBefore = box(fenBefore, def).area;
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    const fenAfter = c.fen();
    const out = { kind: 'ok', text: '', fenAfter, missedMate: mates.length && !c.isCheckmate() ? mates.map(uciOf) : null };
    if (c.isCheckmate()) return { ...out, kind: 'mate', text: 'Checkmate!' };
    if (c.isStalemate()) return { ...out, kind: 'stalemate', text: 'Stalemate — the king has no legal move but is not in check, so it is a draw. ' + (m.piece === 'q' ? 'Leave the king a square, or bring your king closer before the final check.' : 'Always leave the king one square until you can give mate.') };
    if (c.isDraw() || c.isInsufficientMaterial()) return goal === 'hold' ? { ...out, kind: 'held', text: 'The pawn is gone — draw secured!' } : { ...out, kind: 'draw', text: 'That position is a draw.' };
    const pawnEnding = /p/i.test(fenBefore.split(' ')[0].replace(/[kK]/g, '')) && probe(fenBefore)?.src === 'table';
    if (goal === 'hold') {
      const j = await judge(fenAfter); /* computer (attacker) to move */
      if (j.r === 'win') return { ...out, kind: 'lost', text: pawnEnding ? explainPawn(fenBefore, uci, fenAfter, false) : 'That lets the computer win. Keep your king in front of the pawn and take the opposition.' };
      return { ...out, kind: 'good', text: pawnEnding ? explainPawn(fenBefore, uci, fenAfter, true) : 'Good defense. The draw holds.' };
    }
    const jb = probe(fenBefore);
    const j = await judge(fenAfter); /* defender to move: 'loss' means you are still winning */
    if (j.r !== 'loss') {
      if (pawnEnding) return { ...out, kind: 'lost', text: explainPawn(fenBefore, uci, fenAfter, false) };
      const why = hangs(new C(fenBefore), m, me) ? 'Your ' + PIECE[m.piece] + ' can simply be taken.' : j.src === 'engine' ? 'That makes the win much harder.' : 'This throws away the win.';
      return { ...out, kind: 'lost', text: why + ' Take it back and keep your pieces protected.' };
    }
    if (pawnEnding && goal !== 'mate') return { ...out, kind: 'good', text: m.promotion ? 'Promoted!' : explainPawn(fenBefore, uci, fenAfter, true) };
    /* exact distance: a winning move that is much slower than the best is "inefficient", never "wrong" */
    if (jb && jb.src === 'table' && j.src === 'table' && jb.plies != null && j.plies != null && j.plies > jb.plies - 1 + 6 && !out.missedMate) {
      return { ...out, kind: 'inefficient', text: 'Still winning, but slower: mate in ' + Math.ceil(j.plies / 2) + ' now (it was ' + Math.ceil(jb.plies / 2) + '). ' + (box(fenAfter, def).area >= bxBefore ? 'Keep the box shrinking.' : 'Bring your king closer.') };
    }
    const bxAfter = box(fenAfter, def).area;
    if (out.missedMate) return { ...out, kind: 'inefficient', text: 'Still winning, but you had checkmate with ' + sanOf(fenBefore, out.missedMate[0]) + '.' };
    if (goal === 'promote' || goal === 'win') return { ...out, kind: 'good', text: m.promotion ? 'Promoted!' : 'Good — still winning.' };
    if (bxAfter < bxBefore) return { ...out, kind: 'good', text: 'Good — the king\'s box shrinks to ' + bxAfter + ' squares.' };
    if (bxAfter > bxBefore) return { ...out, kind: 'inefficient', text: (c.inCheck() ? 'You checked the king, but ' : '') + 'the box grew to ' + bxAfter + ' squares — the king escapes toward the center. Restrict a rank or file first.' };
    if (m.piece === 'k') return { ...out, kind: 'good', text: 'Good — your king joins the attack.' };
    return { ...out, kind: 'ok', text: c.inCheck() ? 'Check, but the red zone did not shrink. Checks alone rarely help.' : 'Still winning. Look for a move that takes squares away.' };
  }
  const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  function sanOf(fen, uci) { try { const c = new (B().Chess)(fen); return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }).san; } catch { return uci; } }
  async function suggest(fen, kind) {
    if (kind === 'teacher') {
      /* teach the box method; the exact table vetoes any box move that would spoil the win */
      await loadTables();
      const t = teacherMove(fen);
      const here = probe(fen);
      if (t && here?.src === 'table') {
        /* accept the box move only if it still makes progress (distance to mate never grows): no endless shuffling */
        const c = new (B().Chess)(fen); c.move({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t[4] || 'q' });
        const j = c.isCheckmate() ? { r: 'loss', plies: 0 } : probe(c.fen());
        if (j && j.r === 'loss' && j.plies <= here.plies) return t;
        return tableBest(fen);
      }
      if (t) return t;
      const tb = await tablebase(fen); if (tb?.moves?.length) return tb.moves[0].uci; return null;
    }
    return bestMove(fen);
  }

  /* ------------------------------------------------------------------ Endgame Academy */
  /* ------------------------------------------------------------------ pawn-ending teaching (exact tables) */
  const fileOf = (sq) => FILES.indexOf(sq[0]), rankOf = (sq) => Number(sq[1]);
  function kpkPieces(fen) { const c = new (B().Chess)(fen); const b = c.board().flat().filter(Boolean); return { c, wk: b.find((x) => x.type === 'k' && x.color === 'w')?.square, bk: b.find((x) => x.type === 'k' && x.color === 'b')?.square, p: b.find((x) => x.type === 'p')?.square }; }
  const inOpposition = (a, b) => (fileOf(a) === fileOf(b) && Math.abs(rankOf(a) - rankOf(b)) === 2) || (rankOf(a) === rankOf(b) && Math.abs(fileOf(a) - fileOf(b)) === 2);
  /* key squares of a white pawn (not a rook pawn): two ranks ahead on ranks 2-4, one rank ahead from the 5th */
  function keySquares(p) {
    const f = fileOf(p), r = rankOf(p), kr = r >= 5 ? Math.min(8, r + 1) : r + 2; const out = [];
    for (const df of [-1, 0, 1]) { const ff = f + df; if (ff >= 0 && ff < 8) out.push(FILES[ff] + kr); if (r >= 5 && ff >= 0 && ff < 8 && r + 2 <= 8) out.push(FILES[ff] + (r + 2)); }
    return out;
  }
  /* the pawn's square: can the black king (to move or not) catch the pawn without help? */
  function insideSquare(p, bk, blackToMove) {
    let steps = 8 - rankOf(p); if (rankOf(p) === 2) steps--;
    const kd = Math.max(Math.abs(fileOf(bk) - fileOf(p)), 8 - rankOf(bk));
    return kd - (blackToMove ? 1 : 0) <= steps;
  }
  /* why a move in a K+P ending threw the result away (or why it was right), from the actual position */
  function explainPawn(fenBefore, uci, fenAfter, good) {
    const before = kpkPieces(fenBefore), after = kpkPieces(fenAfter);
    if (!after.p) return good ? 'Good.' : 'The pawn is lost — a lone king cannot win.';
    const mover = before.c.turn();
    if (mover === 'w') {
      if (good) {
        if (uci.slice(0, 2) === before.p) return !insideSquare(after.p, after.bk, true) ? 'Correct — the black king is outside the square: the pawn runs home alone.' : 'Correct — the pawn advances with the king\'s support.';
        if (inOpposition(after.wk, after.bk)) return 'Correct — you took the opposition. Black\'s king must give way.';
        if (keySquares(after.p).includes(after.wk)) return 'Correct — your king stands on a key square. The pawn will queen.';
        return 'Correct — the only winning move. Your king heads for the key squares.';
      }
      if (uci.slice(0, 2) === before.p) return insideSquare(after.p, after.bk, true) ? 'The black king is inside the pawn\'s square and catches it. Bring your king first.' : 'The pawn ran ahead of its king — Black blocks it in front and the draw is certain.';
      const c = new (B().Chess)(fenAfter);
      for (const m of c.moves({ verbose: true })) { c.move(m); const pk = kpkPieces(c.fen()); const j = probe(c.fen()); c.undo(); if (j && j.r === 'draw' && pk.wk && inOpposition(pk.wk, pk.bk) && m.piece === 'k') return 'This hands Black the opposition (' + m.san + '). Facing your king with you to move, Black blocks the way forward.'; }
      return 'Your king does not reach the key squares (' + keySquares(before.p).join(', ') + ') in time. That is a draw.';
    }
    /* the player defends with Black */
    if (good) return inOpposition(after.wk, after.bk) ? 'Correct — you hold the opposition.' : 'Correct — your king stays in front of the pawn.';
    return 'That lets the white king reach a key square (' + keySquares(after.p).join(', ') + '). Keep your king in front of the pawn and take the opposition when the kings face each other.';
  }
  /* random positions from an exact table: type q/r/p, wanted result for the side to move */
  function genTable(type, { stm = 'w', want = 'win', minPlies = 0, maxPlies = 99, minLegal = 4, test } = {}) {
    const C = B().Chess;
    for (let i = 0; i < 6000; i++) {
      const wk = pick(SQS), bk = pick(SQS), ps = pick(SQS); if (new Set([wk, bk, ps]).size < 3 || dist(wk, bk) < 2) continue;
      if (type === 'p' && (rankOf(ps) === 1 || rankOf(ps) === 8 || fileOf(ps) === 0 || fileOf(ps) === 7)) continue;
      const c = new C(); c.clear(); c.put({ type: 'k', color: 'w' }, wk); c.put({ type: 'k', color: 'b' }, bk); c.put({ type, color: 'w' }, ps);
      const fen = c.fen().replace(/ [wb] .*$/, ' ' + stm + ' - - 0 1');
      const j = probe(fen); if (!j || j.r !== want) continue;
      if (want !== 'draw' && (j.plies < minPlies || j.plies > maxPlies)) continue;
      let x; try { x = new C(fen); } catch { continue; } if (x.isGameOver() || x.moves().length < minLegal) continue;
      if (test && !test(x, fen)) continue;
      return fen;
    }
    return null;
  }
  /* how many moves keep the result for the side to move (used to find positions that need thought) */
  function keepers(fen) {
    const C = B().Chess, c = new C(fen), here = probe(fen); if (!here) return [];
    return c.moves({ verbose: true }).filter((m) => { c.move(m); const j = c.isCheckmate() ? { r: 'loss' } : probe(c.fen()); c.undo(); return j && (here.r === 'win' ? j.r === 'loss' : here.r === 'draw' ? j.r !== 'win' : true); });
  }

  /* ------------------------------------------------------------------ Endgame Academy */
  /* scripted lines (rook endings): user steps accept listed moves; reply steps are the defense. Texts name ranks and
     pieces, never files, so a line can be mirrored or shifted to another file (vary). */
  const LUCENA = { fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', mid: '1K6/1P2k3/8/8/3R4/8/8/r7 w - - 0 1', steps: [
    { ok: ['c1d1'], ask: 'First, check the black king to push it one more file away.', say: 'Check — the king is pushed another file away.', no: 'Start with a rook check that pushes the king further from the pawn.' },
    { reply: 'd7e7' },
    { ok: ['d1d4'], ask: 'Now build the bridge: put your rook on the 4th rank.', say: 'The bridge is ready. Later the rook will block the checks.', no: 'The rook belongs on the 4th rank — that is the bridge.' },
    { reply: 'a2a1' },
    { ok: ['b8c7'], ask: 'Step your king out from in front of the pawn.', say: 'The king is out. Black can only check.', no: 'Walk the king off the queening square, away from the black rook\'s side.' },
    { reply: 'a1c1' },
    { ok: ['c7b6'], ask: 'Keep walking up the board next to your pawn.', say: 'Good — up the board, beside the pawn.', no: 'Walk up the board, staying beside the pawn.' },
    { reply: 'c1b1' },
    { ok: ['b6c6'], ask: 'Step off the file the rook is checking on.', say: 'The checks keep coming…', no: 'Step off the checking file, toward your rook.' },
    { reply: 'b1c1' },
    { ok: ['c6b5'], ask: 'One more step up — toward your rook.', say: 'Now one more check will come…', no: 'Head up the board toward your rook on the 4th rank.' },
    { reply: 'c1b1' },
    { ok: ['d4b4'], ask: 'Block the check with your rook.', say: 'The bridge! No more checks — the pawn will queen.', no: 'Use the rook on the 4th rank to block the check.' },
  ] };
  const PHILIDOR = { fen: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1', steps: [
    { ok: ['a1a6'], ask: 'Put your rook on the 6th rank to keep the white king out.', say: 'The Philidor position: the white king cannot come forward.', no: 'Guard the 6th rank with your rook.' },
    { reply: 'e5e6', say: 'White pushes the pawn to the 6th rank.' },
    { ok: ['a6a1'], ask: 'The king has lost its shelter. Drop your rook all the way back.', say: 'Right — far away, ready to check from behind.', no: 'Go all the way back: the further the rook, the better the checks.' },
    { reply: 'd5d6' },
    { ok: ['a1d1'], ask: 'Check the king from behind.', say: 'Check.', no: 'Give a check from behind, along the file.' },
    { reply: 'd6e5' },
    { ok: ['d1e1'], ask: 'Keep checking.', say: 'The checks never end — a draw.', no: 'Keep checking from behind.' },
  ] };
  /* mastery series pools (s2 king activity, s3 blockade, s4 trading) */
  const SERIES = {
    s2a: { fen: '8/p4pk1/1p4p1/8/8/1P4P1/P4PK1/8 w - - 0 1', type: 'best', prefer: ['g2f3'], vary: true, task: 'Best plan?', why: 'King to the center.' },
    s2b: { fen: '8/5k2/1p3p2/p1p3p1/P1P3P1/1P3P2/5K2/8 w - - 0 1', type: 'best', prefer: ['f2e3'], vary: true, task: 'Best plan?', why: 'King to the center.' },
    s2c: { fen: '8/pp3k2/2p5/8/8/2P5/PP3K2/8 w - - 0 1', type: 'best', prefer: ['f2e3', 'f2f3'], vary: true, task: 'Best plan?', why: 'King to the center.' },
    s2d: { fen: '8/1p3pk1/6p1/8/8/6P1/1P3PK1/8 w - - 0 1', type: 'best', prefer: ['g2f3'], vary: true, task: 'Best plan?', why: 'King to the center.' },
    s3a: { fen: '8/4k3/8/3P4/2K5/8/4B3/2b5 b - - 0 1', side: 'b', type: 'best', prefer: ['e7d6'], vary: true, task: 'Blockade square?', why: 'King in front of the pawn, on your bishop\'s color.' },
    s4a: { fen: '4r1k1/5pp1/4q2p/8/8/P3Q2P/5PP1/4R1K1 w - - 0 1', type: 'best', prefer: ['e3e6'], vary: true, task: 'You are ahead. Best move?', why: 'Trade queens.' },
    s4b: { fen: '3r4/4kpp1/7p/8/8/2N4P/5PP1/3R2K1 w - - 0 1', type: 'best', prefer: ['d1d8'], vary: true, task: 'You are ahead. Best move?', why: 'Trade rooks.' },
    s4c: { fen: '3rk3/5ppp/8/8/8/8/P4PPP/3R2K1 w - - 0 1', type: 'best', prefer: ['d1d8'], vary: true, task: 'You are ahead. Best move?', why: 'Trade into a won pawn ending.' },
  };
  const ALL_LESSONS = [
    { group: 'Fundamentals' },
    { id: 'l1', title: 'Check, mate and stalemate',
      intro: ['Check: the king is attacked. Checkmate: it is attacked and has no legal move. Stalemate: it is NOT attacked but has no legal move — that is a draw.', 'A king may only step to squares that are empty (or hold an enemy piece) and are not attacked.'],
      demo: { fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', steps: [
        { say: 'The black king sits behind its own pawns. Its flight squares f7, g7 and h7 are blocked.', rings: ['f7', 'g7', 'h7'] },
        { move: 'a1a8', say: 'Ra8+ attacks the king along the back rank. f8 and h8 are covered by the rook too — checkmate.', rings: ['f8', 'h8'] },
        { fen: '7k/8/6Q1/8/8/8/8/6K1 b - - 0 1', say: 'Stalemate: Black to move, not in check, but g8, g7 and h7 are all attacked. Draw!', tint: ['g8', 'g7', 'h7'] },
      ] },
      guided: [{ fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', task: 'Find checkmate in one.', type: 'mate1' }],
      harder: { fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', task: 'Mate in one — but several queen moves are stalemate!', type: 'mate1' },
      mastery: { fen: '6k1/8/5K2/8/8/8/8/7Q w - - 0 1', task: 'Checkmate the king. The computer will defend.', goal: 'mate', kind: 'teacher' } },
    { id: 'l2', title: 'Restricting the king',
      intro: ['Before you can mate, the king must be trapped. Rooks and queens cut off whole ranks and files; your king takes away the rest.', 'The red zone is the king\'s "box": every square it can still reach. Make it smaller with each move.'],
      demo: { fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', auto: 'teacher', plies: 8, say: 'Watch the red zone shrink as the rook cuts off files and ranks and the king walks up.' },
      guided: [{ fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', task: 'Make the red zone smaller without losing your rook.', type: 'shrink' },
        { fen: '8/8/2k5/8/8/8/8/4K1Q1 w - - 0 1', task: 'Use the queen to cut the king off and make the red zone smaller.', type: 'shrink' }],
      harder: { fen: '8/8/8/4k3/8/8/8/4K2R w - - 0 1', task: 'Make the red zone smaller on two moves in a row.', type: 'shrink', count: 2 },
      mastery: { fen: '8/8/8/3k4/8/8/8/2Q1K3 w - - 0 1', task: 'Drive the king to the edge of the board.', goal: 'edge', kind: 'teacher' } },
    { id: 'f3', title: 'The opposition',
      intro: ['When the two kings face each other with ONE square between them, they are in opposition. Neither may step forward.', 'The side that does NOT have to move holds the opposition — the other king must give way. In pawn endings this single tempo decides win or draw.'],
      demo: { fen: '8/5k2/8/8/4K1P1/8/8/8 w - - 0 1', auto: 'table', plies: 14, say: 'Watch the white king take the opposition, then outflank — the pawn only moves when its path is safe.' },
      guided: [
        { fen: '8/5k2/8/8/4K1P1/8/8/8 w - - 0 1', task: 'Take the opposition: face the black king with one square between you. Only one move wins.', type: 'keep' },
        { fen: '8/6k1/8/8/5PK1/8/8/8 w - - 0 1', task: 'Find the only winning move.', type: 'keep' },
        { fen: '8/8/5k2/8/4K3/6P1/8/8 w - - 0 1', task: 'Distant opposition: only one king move wins.', type: 'keep' },
      ],
      harder: { fen: '8/8/8/2k5/8/8/2K1P3/8 w - - 0 1', task: 'Opposition from far away — find the only winning move.', type: 'keep' },
      mastery: { table: 'p', minPlies: 22, task: 'Win the pawn ending against perfect defense.', goal: 'promote', kind: 'engine' } },
    { id: 'f4', title: 'The square rule',
      intro: ['Draw a square from the pawn to its queening rank. If the defending king can step into that square, it catches the pawn. If not, the pawn runs home alone.', 'A pawn on its starting square can move two squares, so count the square from where it lands. And it matters whose move it is.'],
      demo: { fen: '8/8/8/3P4/k7/8/8/6K1 w - - 0 1', steps: [
        { say: 'The d5-pawn\'s square: d5–d8–a8–a5. The king on a4 is just outside it.', tint: ['a5', 'b5', 'c5', 'd5', 'a6', 'b6', 'c6', 'd6', 'a7', 'b7', 'c7', 'd7', 'a8', 'b8', 'c8', 'd8'] },
        { move: 'd5d6', say: 'd6! The square shrinks to d6–d8–b8–b6. The king cannot step into it.', tint: ['b6', 'c6', 'd6', 'b7', 'c7', 'd7', 'b8', 'c8', 'd8'] },
        { move: 'a4b5', say: 'Black runs, but always one step behind.' },
        { move: 'd6d7', say: 'd7 — and the pawn queens next move. No help from the white king needed.' },
      ] },
      guided: [
        { fen: '8/8/8/4P3/1k6/8/8/6K1 w - - 0 1', task: 'Can the king be outrun? Only one move wins.', type: 'keep' },
        { fen: '8/K7/8/8/8/k7/6P1/8 w - - 0 1', task: 'Your king is far away. Find the only winning move.', type: 'keep' },
        { fen: '8/8/8/1P3k2/8/8/4K3/8 w - - 0 1', task: 'Count the square — only one move wins.', type: 'keep' },
      ],
      harder: { fen: '8/8/5P2/2k5/8/8/2K5/8 w - - 0 1', task: 'One move wins. Everything else lets the king in.', type: 'keep' },
      mastery: { table: 'p', minPlies: 14, test: (c, f) => { const k = kpkPieces(f); return !insideSquare(k.p, k.bk, false) && dist(k.wk, k.p) > 3; }, task: 'Race the pawn home.', goal: 'promote', kind: 'engine' } },
    { id: 'f5', title: 'Key squares',
      intro: ['Every pawn has key squares: if your king reaches one, the pawn queens no matter whose move it is.', 'For a pawn on ranks 2–4 they are the three squares two ranks in front of it. From the 5th rank on, the squares one and two ranks in front. Race your king there — the pawn can wait.'],
      demo: { fen: '8/3k4/8/8/4PK2/8/8/8 w - - 0 1', auto: 'table', plies: 14, rings: ['d6', 'e6', 'f6'], say: 'Pawn on e4: its key squares are d6, e6 and f6. The king races for them first.' },
      guided: [
        { fen: '8/3k4/8/8/4PK2/8/8/8 w - - 0 1', task: 'Head for the key squares. Only one move wins.', type: 'keep' },
        { fen: '8/8/k7/3P4/1K6/8/8/8 w - - 0 1', task: 'Only one king move reaches the key squares in time.', type: 'keep' },
        { fen: '7k/8/8/8/4P3/6K1/8/8 w - - 0 1', task: 'Find the only winning move.', type: 'keep' },
      ],
      harder: { fen: '1k6/8/8/8/8/2P2K2/8/8 w - - 0 1', task: 'Key squares of a c3-pawn: b5, c5, d5. Only one move wins.', type: 'keep' },
      mastery: { table: 'p', minPlies: 26, task: 'Win from a fresh position — key squares first, pawn second.', goal: 'promote', kind: 'engine' } },
    { group: 'Basic checkmates' },
    { id: 'l4', title: 'King and queen vs king',
      intro: ['The box method: put the queen a knight\'s jump from the king and follow it, shrinking the box each move.', 'When the king is on the edge, STOP shrinking — bring your king next to it, then mate. A queen move that takes away every square without giving check is stalemate.'],
      demo: { fen: '8/8/8/4k3/8/8/8/1Q2K3 w - - 0 1', auto: 'teacher', plies: 30, say: 'The queen shadows the king; the white king walks up; mate on the edge.' },
      guided: [{ fen: '8/8/8/2k5/8/8/8/4K2Q w - - 0 1', task: 'Make the red zone smaller with the queen.', type: 'shrink' }],
      harder: { fen: 'k7/8/1K6/8/8/8/7Q/8 w - - 0 1', task: 'Mate in one — one wrong queen move is stalemate.', type: 'mate1' },
      mastery: { gen: ['q'], task: 'Checkmate with king and queen.', goal: 'mate', kind: 'teacher' } },
    { id: 'l5', title: 'King and rook vs king',
      intro: ['The rook cuts the board; the kings face each other (opposition). When the kings are in opposition, a rook check drives the king back one rank.', 'If the defending king attacks your rook, move the rook to the far side along the same line — never give up the cut.'],
      demo: { fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', auto: 'teacher', plies: 40, say: 'Cut, approach with the king, check in opposition, repeat.' },
      guided: [{ fen: '8/8/8/8/4k3/8/8/R3K3 w - - 0 1', task: 'Cut the king off with the rook.', type: 'shrink' }],
      harder: { fen: '4k3/8/4K3/8/8/8/8/7R w - - 0 1', task: 'The kings are in opposition. Mate in one.', type: 'mate1' },
      mastery: { gen: ['r'], task: 'Checkmate with king and rook.', goal: 'mate', kind: 'teacher' } },
    { id: 'l3', title: 'Two-rook ladder',
      intro: ['Two rooks mate without help from the king. One rook guards a rank, the other checks on the next rank — like climbing a ladder.', 'If the king comes close to a rook, move that rook to the far side of the board and continue.'],
      demo: { fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', steps: [
        { say: 'The rooks will take turns: one cuts a rank, the other gives check one rank further.' },
        { move: 'a1a4', say: 'Ra4 cuts off the 4th rank. The king must stay on ranks 5–8.', rings: ['a4'] },
        { move: 'd5e5', say: 'The king steps aside.' },
        { move: 'h1h5', say: 'Rh5+ checks on the 5th rank; the a-rook still guards the 4th.' },
        { move: 'e5d6', say: 'Forced up a rank.' },
        { move: 'a4a6', say: 'Ra6+ — the other rook climbs.' },
        { move: 'd6c7', say: 'Up again.' },
        { move: 'h5h7', say: 'Rh7+ — the 7th rank.' },
        { move: 'c7d8', say: 'The king reaches the back rank.' },
        { move: 'a6a8', say: 'Ra8# — the 7th and 8th ranks are both controlled. Checkmate!' },
      ] },
      guided: [{ fen: '8/8/8/8/3k4/8/R7/1R2K3 w - - 0 1', task: 'Take the next rung: cut the king off a rank higher.', type: 'shrink' }],
      harder: { fen: '4k3/R7/8/8/8/8/8/1R2K3 w - - 0 1', task: 'The 7th rank is cut. Deliver mate in one.', type: 'mate1' },
      mastery: { gen: ['r', 'r'], task: 'Mate with two rooks from a new position.', goal: 'mate', kind: 'teacher' } },
    { group: 'Pawn endgames' },
    { id: 'l8', title: 'Winning king and pawn',
      intro: ['Put it together: king in front of the pawn, take the opposition, reach a key square, and only then push.', 'A pawn that runs ahead of its king is caught; a king that wanders off the pawn loses it.'],
      demo: { fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', auto: 'engine', plies: 10, say: 'King on the 6th in front of the pawn: it always wins.' },
      guided: [
        { fen: '8/1k6/8/8/K7/6P1/8/8 w - - 0 1', task: 'Only one move wins. Think opposition.', type: 'keep' },
        { fen: '8/8/8/8/8/5k2/2P5/4K3 w - - 0 1', task: 'Only one move wins.', type: 'keep' },
      ],
      harder: { table: 'p', minPlies: 30, task: 'Win against perfect defense.', goal: 'promote', kind: 'engine' },
      mastery: { table: 'p', minPlies: 36, task: 'Mastery: a long win against perfect defense.', goal: 'promote', kind: 'engine' } },
    { id: 'p2', title: 'Defending against the pawn',
      intro: ['With the lone king, stand IN FRONT of the pawn. When the kings face each other, keep the opposition; when the pawn reaches the rank next to your back rank, step straight back.', 'Every endgame of king and pawn against king is either a forced win or a draw — your job is to make no mistake.'],
      demo: { fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', auto: 'engine', plies: 6, say: 'When the attacker already owns a key square, nothing helps — so stop it earlier.' },
      guided: [
        { fen: '5k2/8/2K5/8/4P3/8/8/8 b - - 0 1', task: 'You are Black. Only one move holds the draw.', type: 'keep', side: 'b' },
        { fen: '2k5/8/4P3/1K6/8/8/8/8 b - - 0 1', task: 'Only one move draws.', type: 'keep', side: 'b' },
        { fen: '6k1/3K4/8/8/8/8/5P2/8 b - - 0 1', task: 'Only one move draws.', type: 'keep', side: 'b' },
      ],
      harder: { fen: '4k3/8/2P5/5K2/8/8/8/8 b - - 0 1', task: 'Only one move draws — which way does the king go?', type: 'keep', side: 'b' },
      mastery: { table: 'p', want: 'draw', side: 'b', task: 'Hold the draw for 25 moves against perfect play.', goal: 'hold', kind: 'engine' } },
    { group: 'Advanced mates' },
    { id: 'l6', title: 'Two bishops',
      intro: ['Side by side, two bishops make an unbreakable wall of diagonals. Push the king to the edge, then into any corner.', 'Your king must help: it covers the squares the bishops cannot.'],
      demo: { fen: '8/8/8/3k4/8/8/8/2B1KB2 w - - 0 1', auto: 'engine', plies: 12, say: 'The bishops work together, the king comes forward.' },
      guided: [{ fen: '8/8/8/3k4/8/8/8/2B1KB2 w - - 0 1', task: 'Put a bishop where it takes squares from the king.', type: 'shrink' }],
      harder: { fen: '7k/8/5K2/4BB2/8/8/8/8 w - - 0 1', task: 'Finish it: checkmate in the corner.', goal: 'mate', kind: 'engine' },
      mastery: { gen: ['b', 'b'], bk: CORNER, task: 'Mate with two bishops.', goal: 'mate', kind: 'engine' } },
    { id: 'l7', title: 'Bishop and knight',
      intro: ['The hardest basic mate. It only works in a corner of the SAME color as your bishop.', 'Drive the king to the edge, then walk it along the edge toward the right corner with the knight\'s "W" maneuver.'],
      demo: { fen: 'k7/3N4/1K6/8/8/8/8/5B2 w - - 0 1', steps: [
        { say: 'Light-squared bishop → mate happens on a8 or h1 (light corners).', rings: ['a8', 'h1'] },
        { say: 'Here a7 and b7 are covered by the king, b8 by the knight on d7.', rings: ['a7', 'b7', 'b8'] },
        { move: 'f1g2', say: 'Bg2# — the long diagonal. Checkmate!' },
      ] },
      guided: [{ fen: 'k7/3N4/1K6/8/8/8/8/5B2 w - - 0 1', task: 'Mate in one. Many moves here are stalemate!', type: 'mate1' }],
      harder: { fen: '1k6/8/1K1N4/8/8/8/8/5B2 w - - 0 1', task: 'Force mate in the light corner.', goal: 'mate', kind: 'engine' },
      mastery: { gen: ['b', 'n'], bk: CORNER, task: 'Mate with bishop and knight.', goal: 'mate', kind: 'engine' } },
    { group: 'Queen and rook endings' },
    { id: 'q1', title: 'Queen vs pawn on the 7th', noBox: true,
      intro: ['A queen beats a pawn on the 7th rank. Check the king, or pin the pawn, until the king has to step IN FRONT of its own pawn.', 'Each time the king blocks its pawn, you get one free move: bring your king a step closer. Repeat until your king arrives, then win the pawn.'],
      demo: { fen: 'K7/8/8/8/8/8/3pk3/7Q w - - 0 1', auto: 'engine', plies: 14, say: 'Checks and pins force the king in front of its pawn; each time, the white king steps closer.' },
      guided: [
        { fen: 'K7/8/8/8/8/8/3pk3/7Q w - - 0 1', type: 'best', prefer: ['h1e4', 'h1h5', 'h1g2', 'h1h2'], task: 'The pawn is one step from queening. Stop it with a check.', why: 'Check first — the king must answer, and the pawn cannot move.' },
        { fen: 'K7/8/8/8/8/4Q3/3p4/3k4 w - - 0 1', type: 'best', prefer: ['a8b7', 'a8a7'], task: 'The king is stuck in front of its own pawn. Use your free move.', why: 'The king blocks its own pawn, so you have time: bring your king one step closer.' },
      ],
      harder: { fen: '8/8/8/8/1K6/8/2kp4/5Q2 w - - 0 1', type: 'best', prefer: ['f1e2', 'f1c4'], task: 'Find the move that stops the pawn for good.', why: 'The queen covers the queening square (or checks), so the pawn cannot move.' },
      mastery: { make: () => genQvP(), task: 'Win with the queen against the pawn on the 7th.', goal: 'mate', kind: 'engine', intro: 'Your move. Check or pin until the king has to block its own pawn — then step your king closer. Win the pawn, then mate.' } },
    { id: 'r1', title: 'Lucena: building a bridge', noBox: true,
      intro: ['Rook and pawn against rook. Your king stands in front of your pawn on the 7th rank, and the enemy king is cut off by your rook. To get your king out, you need a "bridge".', 'Check the enemy king one more file away, then put your rook on the 4th rank. Walk your king out; when the checks run out of room, your rook steps in front of your king and blocks them.'],
      demo: { fen: LUCENA.fen, steps: [
        { say: 'Your king is in front of the pawn, and the black king is cut off by your rook. But the king cannot get out: the black rook checks it.' },
        { move: 'c1d1', say: 'Check — the black king is pushed one more file away.' }, { move: 'd7e7', say: 'The king must step aside.' },
        { move: 'd1d4', say: 'The rook goes to the 4th rank. This is the bridge.' }, { move: 'a2a1', say: 'Black waits for a chance to check.' },
        { move: 'b8c7', say: 'Now the king walks out.' }, { move: 'a1c1', say: 'Check.' }, { move: 'c7b6', say: 'The king walks up next to the pawn.' },
        { move: 'c1b1', say: 'Check.' }, { move: 'b6c6', say: 'Away from the file.' }, { move: 'b1c1', say: 'Check.' }, { move: 'c6b5', say: 'One more step.' },
        { move: 'c1b1', say: 'Check — but now…' }, { move: 'd4b4', say: 'The bridge! The rook blocks, the checks are over and the pawn queens.' },
      ] },
      guided: [
        { type: 'line', ...LUCENA, steps: LUCENA.steps.slice(0, 3), task: 'Start the Lucena: check, then build the bridge.' },
        { type: 'line', fen: LUCENA.mid, steps: LUCENA.steps.slice(4), task: 'The bridge is built. Walk the king out and finish it.' },
      ],
      harder: { type: 'line', ...LUCENA, vary: true, task: 'The whole Lucena, on a different file.' },
      mastery: { line: true, ...LUCENA, vary: true, task: 'Play the Lucena from start to finish — no hints, no mistakes.' } },
    { id: 'r2', title: 'Philidor: the drawing defense', side: 'b', noBox: true,
      intro: ['Defending rook and pawn with your rook: keep your king in front of the pawn and your rook on your 3rd rank (the 6th, when you are Black). The white king cannot come forward.', 'When the pawn steps onto that rank, the white king loses its shelter. Drop your rook to the far end of the board and check from behind — the checks never end. Draw.'],
      demo: { fen: PHILIDOR.fen, steps: [
        { say: 'You are Black. The white king wants to reach the 6th rank and help the pawn.' },
        { move: 'a1a6', say: 'Ra6! The rook guards the whole 6th rank. The king cannot advance.' },
        { move: 'e5e6', say: 'White pushes the pawn to the 6th — but now the king has no cover from behind.' },
        { move: 'a6a1', say: 'The rook drops all the way back…' }, { move: 'd5d6', say: 'The king tries to hide in front of the pawn.' },
        { move: 'a1d1', say: 'Check from behind.' }, { move: 'd6e5', say: 'The king steps away…' },
        { move: 'd1e1', say: 'And check again. White can never get rid of the checks: a draw.' },
      ] },
      guided: [
        { type: 'line', side: 'b', ...PHILIDOR, task: 'Hold the Philidor: rook to the 6th, then checks from behind.' },
        { type: 'line', side: 'b', fen: '4k3/1R6/r7/3KP3/8/8/8/8 b - - 0 1', steps: [{ ok: ['e8f8', 'e8d8', 'a6g6', 'a6h6'], ask: 'White is waiting. Make a safe waiting move — and keep your rook on the 6th rank.', say: 'Right: the rook stays on the 6th rank and the white king still cannot come forward.', no: 'Keep the rook on the 6th rank and do not leave it where it can be taken.' }], task: 'White waits. What do you do?' },
      ],
      harder: { type: 'line', side: 'b', fen: '4k3/7R/r3P3/3K4/8/8/8/8 b - - 0 1', steps: [{ ok: ['a6a1', 'a6a2', 'a6a3'], ask: 'The pawn is already on the 6th. What now?', say: 'Yes — far back, ready to check from behind.', no: 'The king has no shelter now. Drop the rook far back and check from behind.' }], task: 'The pawn has stepped forward. Find the drawing idea.' },
      mastery: { line: true, side: 'b', ...PHILIDOR, vary: true, task: 'Hold the Philidor from start to finish — no hints, no mistakes.' } },
    { group: 'Pawn structure' },
    { id: 's1', title: 'The outside passed pawn', noBox: true,
      intro: ['A passed pawn far away from the other pawns is a decoy. The enemy king has to run over and stop it.', 'While it is busy, your king walks to the other side and eats the pawns there. Push the outside pawn first; bring the king second.'],
      demo: { fen: '8/5pk1/6p1/8/P7/6P1/5PK1/8 w - - 0 1', auto: 'engine', plies: 14, say: 'The a-pawn runs; the black king must chase it; the white king takes the kingside.' },
      guided: [
        { fen: '8/5pk1/6p1/8/P7/6P1/5PK1/8 w - - 0 1', type: 'best', prefer: ['a4a5'], task: 'You have an outside passed pawn. Use it.', why: 'Push it! The black king has to run after it — far away from its own pawns.' },
        { fen: '8/5pk1/6p1/8/1P6/6P1/5PK1/8 w - - 0 1', type: 'best', prefer: ['b4b5'], task: 'Same idea, different pawn.', why: 'Push the passed pawn: it drags the enemy king away.' },
      ],
      harder: { fen: '8/5p2/6p1/P7/1k6/6P1/5PK1/8 w - - 0 1', type: 'best', prefer: ['a5a6'], task: 'The black king is coming. Keep it busy.', why: 'Push on: the king must chase the pawn, and your king gets the other side.' },
      mastery: { make: () => pick(['8/5pk1/6p1/8/P7/6P1/5PK1/8 w - - 0 1', '8/5pk1/6p1/8/1P6/6P1/5PK1/8 w - - 0 1', '8/5p2/6p1/P7/1k6/6P1/5PK1/8 w - - 0 1']), task: 'Win it: make a new queen.', goal: 'promote', kind: 'engine', intro: 'Your move. Push the outside pawn to drag the king away, then take the other side with your king.' } },
    { id: 's2', title: 'King activity', noBox: true,
      intro: ['In the endgame the king stops hiding and becomes a fighting piece. A king in the center reaches both sides of the board.', 'When there is nothing urgent, ask: can my king come closer to the center or to the pawns? It is usually the best move on the board.'],
      demo: { fen: '8/5k2/1p3p2/p1p3p1/P1P3P1/1P3P2/5K2/8 w - - 0 1', auto: 'engine', plies: 10, say: 'Both kings race for the center: whoever arrives first gets to the pawns.' },
      guided: [
        { fen: '8/p4pk1/1p4p1/8/8/1P4P1/P4PK1/8 w - - 0 1', type: 'best', prefer: ['g2f3'], task: 'Nothing is attacked. Find the best plan.', why: 'Kf3 — the king heads for the center, where it will be needed.' },
        { fen: '8/5k2/1p3p2/p1p3p1/P1P3P1/1P3P2/5K2/8 w - - 0 1', type: 'best', prefer: ['f2e3'], task: 'The pawns are locked. Which piece matters now?', why: 'Ke3 — the king walks to the center, toward the squares it needs.' },
      ],
      harder: { fen: '8/pp3k2/2p5/8/8/2P5/PP3K2/8 w - - 0 1', type: 'best', prefer: ['f2e3', 'f2f3'], task: 'Find the move that matters most.', why: 'The king comes to the center first — then it can go to whichever side needs it.' },
      mastery: { series: ['s2a', 's2b', 's2c', 's2d'], need: 3, task: 'Three positions in a row, first try, no hints.' } },
    { id: 's3', title: 'Opposite-colored bishops', side: 'b', noBox: true,
      intro: ['When each side has one bishop and they run on different colors, the defender can often hold even a pawn down.', 'Build a blockade: put your king in front of the passed pawn, on a square your bishop also guards. The other bishop can never chase you away from it.'],
      demo: { fen: '8/4k3/8/3P4/2K5/8/4B3/2b5 b - - 0 1', steps: [
        { say: 'You are Black, a pawn down. The bishops run on opposite colors.' },
        { move: 'e7d6', say: 'Kd6! The king stands in front of the pawn — on a dark square your bishop controls. The light bishop can never attack it.' },
        { move: 'c4b5', say: 'White tries to go around…' }, { move: 'c1g5', say: '…and your bishop simply keeps guarding. Nothing gets through: a draw.' },
      ] },
      guided: [
        { fen: '8/4k3/8/3P4/2K5/8/4B3/2b5 b - - 0 1', side: 'b', type: 'best', prefer: ['e7d6'], task: 'You are a pawn down. Set up the blockade.', why: 'King in front of the pawn, on your bishop\'s color. White\'s bishop can never chase it away.' },
        { fen: '8/4k3/8/3P4/2K5/8/4B3/2b5 b - - 0 1', side: 'b', type: 'best', prefer: ['e7d6'], vary: true, task: 'Same idea, new place.', why: 'King in front of the pawn, on your bishop\'s color.' },
      ],
      harder: { fen: '8/4k3/8/3P4/2K5/8/4B3/2b5 b - - 0 1', side: 'b', type: 'best', prefer: ['e7d6'], vary: true, task: 'Find the blockade square.', why: 'The blockade holds: the pawn cannot move and nothing can chase your king.' },
      mastery: { series: ['s3a', 's3a', 's3a'], need: 3, task: 'Three blockades in a row, first try, no hints.' } },
    { id: 's4', title: 'Trading down', noBox: true,
      intro: ['When you are ahead, trade pieces — not pawns. Fewer pieces means fewer tricks for your opponent, and your extra material counts for more.', 'When you are behind, do the opposite: keep pieces on and look for chances.'],
      demo: { fen: '3rk3/5ppp/8/8/8/8/P4PPP/3R2K1 w - - 0 1', steps: [
        { say: 'White is a pawn up. With rooks on, Black still has chances.' },
        { move: 'd1d8', say: 'Rxd8+! Trade the rooks.' }, { move: 'e8d8', say: 'The king takes back…' },
        { say: '…and now it is a pawn ending with an extra outside pawn. That wins easily.' },
      ] },
      guided: [
        { fen: '4r1k1/5pp1/4q2p/8/8/P3Q2P/5PP1/4R1K1 w - - 0 1', type: 'best', prefer: ['e3e6'], task: 'You are a pawn up. Simplify.', why: 'Trade queens: with fewer pieces, your extra pawn decides.' },
        { fen: '3r4/4kpp1/7p/8/8/2N4P/5PP1/3R2K1 w - - 0 1', type: 'best', prefer: ['d1d8'], task: 'You are a knight up. Make it simple.', why: 'Trade the rooks. Knight against nothing is an easy win.' },
      ],
      harder: { fen: '3rk3/5ppp/8/8/8/8/P4PPP/3R2K1 w - - 0 1', type: 'best', prefer: ['d1d8'], task: 'A pawn up. Turn it into a win.', why: 'Rxd8+ — the pawn ending with an outside passed pawn is a simple win.' },
      mastery: { series: ['s4a', 's4b', 's4c'], need: 3, task: 'Three positions in a row, first try, no hints.' } },
    { group: 'Defender\'s side' },
    { id: 'dq', title: 'Survive the queen', side: 'b', noBox: true,
      intro: ['Play the lone king against king and queen. You will lose — but seeing the mate from the other side teaches you how it works.', 'Stay in the middle of the board, away from the edges and corners, and keep close to the enemy king: the queen can\'t mate you on her own.'],
      demo: { fen: '8/8/8/3k4/8/8/8/1Q2K3 w - - 0 1', auto: 'engine', plies: 16, say: 'The best defense heads for the center every time it gets the chance.' },
      guided: [{ type: 'longest', table: 'q', minPlies: 12, task: 'You are the lone king. Pick the move that survives longest.' }, { type: 'longest', table: 'q', minPlies: 14, task: 'Again: the longest defense.' }],
      harder: { type: 'longest', table: 'q', minPlies: 16, task: 'Find the longest defense.' },
      mastery: { survive: 'q', task: 'Survive as long as you can: 7 of every 10 moves must be the longest defense.' } },
    { id: 'dr', title: 'Survive the rook', side: 'b', noBox: true,
      intro: ['Now the lone king against king and rook. The rook mate takes longer — make it as long as possible.', 'Attack the rook when you can, step away from the rook\'s line, and avoid facing the white king (opposition) on the edge.'],
      demo: { fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', auto: 'engine', plies: 16, say: 'The defending king keeps to the center and makes the rook work for every square.' },
      guided: [{ type: 'longest', table: 'r', minPlies: 20, task: 'Pick the move that survives longest.' }, { type: 'longest', table: 'r', minPlies: 24, task: 'Again: the longest defense.' }],
      harder: { type: 'longest', table: 'r', minPlies: 28, task: 'Find the longest defense.' },
      mastery: { survive: 'r', task: 'Survive as long as you can: 7 of every 10 moves must be the longest defense.' } },
  ];

  const LESSONS = ALL_LESSONS.filter((l) => l.id);
  function openAcademy() {
    session++; screen = 'academy'; top.hidden = true; panel.hidden = true; B().onMove(null);
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const head = el('div', 'tr-head'); const back = btn('', 'tr-back', () => openHub());
    back.innerHTML = BACK_TRAINING;
    head.append(back, el('h2', '', 'Endgame Academy'));
    const list = el('div', 'tr-list');
    let n = 0; const cd = courseDay();
    ALL_LESSONS.forEach((l) => {
      if (l.group) { list.append(el('div', 'tr-group', l.group)); return; }
      const i = n++;
      const st = P.lessons[l.id] || {}, open = lessonOpen(l.id, cd);
      const b = btn('', 'tr-item' + (open ? '' : ' locked'), () => (open ? startLesson(l) : openCourse()));
      b.innerHTML = '<span class="tr-num"></span><span class="tr-card-text"><b></b><span></span></span><span class="tr-badge"></span>';
      b.querySelector('.tr-num').textContent = String(i + 1); b.querySelector('b').textContent = l.title;
      b.querySelector('.tr-card-text span').textContent = !open ? opensOn(LESSON_DAY[l.id]) : (st.mastered ? 'Mastered' : st.stage ? 'In progress' : 'Not started') + (lessonSide(l) === 'b' ? ' · you defend' : '');
      if (!open) b.querySelector('.tr-badge').innerHTML = LOCK_SVG; else b.querySelector('.tr-badge').textContent = st.mastered ? '✓' : '';
      list.append(b);
    });
    hub.append(head, list); hub.hidden = false;
  }

  /* lesson stages: intro → demo → guided → harder → mastery */
  let LS = null;
  function startLesson(l, stage = 0) {
    if (!lessonOpen(l.id)) return openCourse();
    hub.hidden = true; screen = 'lesson';
    LS = { l, stage, task: 0, shrinks: 0 };
    runStage();
  }
  const STAGES = ['Concept', 'Demo', 'Guided', 'Harder', 'Mastery'];
  function stageTop() {
    const s = el('span', 'tr-chip dim', (LS.stage + 1) + '/5 ' + STAGES[LS.stage]);
    setTop(LS.l.title, s);
  }
  function lessonPanel(title, buttons = [], sub = '') {
    panel.hidden = false; panel.replaceChildren();
    const head = el('div', 'tr-head2'); head.append(el('span', 'tr-turn lesson', '♔'), el('b', 'tr-h-title', title));
    const msg = el('div', 'tr-say', sub); const row = el('div', 'tr-actions'); buttons.forEach((b) => row.append(b));
    panel.append(head, msg, row); return msg;
  }
  function nextStage() {
    const st = P.lessons[LS.l.id] || (P.lessons[LS.l.id] = {});
    LS.stage++; LS.task = 0; LS.shrinks = 0; st.stage = Math.max(st.stage || 0, LS.stage); save();
    runStage();
  }
  async function runStage() {
    const my = ++session; const l = LS.l; stageTop(); B().onMove(null); mark({});
    if (LS.stage === 0) {
      const f = l.demo.fen || (l.guided[0] && l.guided[0].fen);
      B().setup({ fen: f, side: lessonSide(l), opponent: 'Defender' }); B().busy(true);
      if (!isPawnLesson(l) && !l.noBox) tintBox(); else mark({});
      lessonPanel('The idea', [btn('Show me', 'primary', nextStage, 'play'), btn('Skip ahead', 'quiet', () => { LS.stage = 3; nextStage(); }, 'skip')], l.intro.join('\n\n'));
      return;
    }
    if (LS.stage === 1) return void runDemo(my);
    if (LS.stage === 2) { LS.task = 0; const step = () => { if (LS.task < l.guided.length) { const g = l.guided[LS.task++]; void runTask(g, ++session, step); } else nextStage(); }; return step(); }
    if (LS.stage === 3) return void runTask(l.harder, my, nextStage);
    if (LS.stage === 4) {
      await loadTables(); if (my !== session) return;
      const m = l.mastery;
      /* the mastery result panel; the board is released first unless the ending already did */
      const mastered = (res, lock = true) => {
        if (res.win) { const st = P.lessons[l.id] || (P.lessons[l.id] = {}); st.mastered = true; st.stage = 5; save(); }
        if (lock) { B().onMove(null); B().busy(true); }
        const msg = lessonPanel(res.win ? 'Lesson mastered! ' + res.summary : res.summary, [btn(res.win ? (RETURN ? backName() : 'Back to lessons') : 'Try again', 'primary', res.win ? (RETURN || openAcademy) : () => runStage()), btn('New position', 'quiet', () => runStage())]);
        msg.classList.add(res.win ? 'good' : 'bad');
      };
      if (m.survive) return void playSurvive(m.survive, m.task, mastered);
      if (m.series) return void runSeries(m, my, mastered);
      if (m.line) {
        const L = m.vary ? varyLine(m) : m;
        B().setup({ fen: L.fen, side: m.side || 'w', opponent: 'Defender' }); B().busy(true);
        return void runLine(L, my, () => mastered({ win: true, summary: 'Played without a mistake.' }), true, () => mastered({ win: false, summary: 'One wrong move ends a mastery attempt. Try a fresh one.' }));
      }
      const fen = masteryFen(m);
      return void playEnding({ fen, goal: m.goal, kind: m.kind, task: m.task, mode: 'practice', side: m.side || 'w', intro: m.intro, noBox: l.noBox, onDone: (res) => mastered(res, false) });
    }
  }
  const isPawnLesson = (l) => /^(f3|f4|f5|l8|p2)$/.test(l.id);
  const lessonSide = (l) => l.side || (l.id === 'p2' ? 'b' : 'w');
  function masteryFen(m) {
    if (m.fen) return m.fen;
    if (m.make) return m.make();
    if (m.table) {
      const want = m.want || 'win', stm = m.side === 'b' ? 'b' : 'w';
      /* positions that need thought: few moves keep the result */
      const fair = (c, f) => { const k = kpkPieces(f); return dist(k.bk, k.p) >= 2 && (!m.test || m.test(c, f)); };
      for (let k = 0; k < 80; k++) { const f = genTable(m.table, { stm, want, minPlies: m.minPlies || 0, test: fair }); if (!f) continue; const n = keepers(f).length; if (n >= 1 && n <= 2 && new (B().Chess)(f).moves().length - n >= 3) return f; }
      return genTable(m.table, { stm, want, minPlies: m.minPlies || 0, test: m.test });
    }
    return genEnding(m.gen, { bk: m.bk, minBox: m.gen.length === 1 ? 12 : 8 });
  }
  function tintBox(def = 'b') {
    const bx = box(B().fen(), def); mark({ tint: bx.squares });
  }
  async function runDemo(my) {
    const d = LS.l.demo;
    B().setup({ fen: d.fen, side: lessonSide(LS.l), opponent: 'Defender' }); B().busy(true);
    const msg = lessonPanel('Watch', [btn('Your turn', 'primary', nextStage, 'next'), btn('Replay', 'quiet', () => runStage(), 'retry')], d.say || '');
    await sleep(700); if (my !== session) return;
    if (d.steps) {
      for (const s of d.steps) {
        if (my !== session) return;
        if (s.fen) { B().setup({ fen: s.fen, side: 'w', opponent: 'Defender' }); B().busy(true); }
        if (s.move) { mark({ arrows: [[s.move.slice(0, 2), s.move.slice(2, 4)]] }); await sleep(600); if (my !== session) return; B().play(s.move); await sleep(500); }
        mark({ rings: s.rings || [], tint: s.tint || [], noLegend: true });
        say(msg, s.say); await sleep(2600);
      }
      return;
    }
    const seen = new Set();
    for (let i = 0; i < (d.plies || 10); i++) {
      if (my !== session) return;
      const fen = B().fen(), C = B().Chess, c = new C(fen);
      if (c.isGameOver()) break;
      const white = c.turn() === 'w';
      const u = white ? (d.auto === 'teacher' ? (await suggest(fen, 'teacher')) : await bestMove(fen)) : await bestMove(fen);
      if (my !== session || !u) return;
      seen.add(fen.split(' ').slice(0, 2).join(' '));
      const before = box(fen, 'b').area;
      if (white) { mark({ arrows: [[u.slice(0, 2), u.slice(2, 4)]] }); await sleep(450); }
      B().play(u); await sleep(350);
      const after = new C(B().fen());
      const bx = box(B().fen(), 'b');
      mark(LS.l.noBox ? {} : { tint: bx.squares });
      if (after.isCheckmate()) { say(msg, 'Checkmate! ' + (d.say || '')); break; }
      if (isPawnLesson(LS.l)) { say(msg, (white ? '' : 'Black: ') + sanOf(fen, u) + (white ? ' — ' + explainPawn(fen, u, B().fen(), true).replace(/^Correct — /, '') : ' — the best defense.')); mark(d.rings && white && i < 2 ? { rings: d.rings } : {}); }
      else if (white && d.auto !== 'teacher') { say(msg, sanOf(fen, u) + (after.inCheck() ? ' — check. ' : '. ') + (d.say || '')); mark(new C(B().fen()).moves().length && /p/i.test(fen.split(' ')[0].replace(/[^pP]/g, '')) ? {} : { tint: bx.squares }); }
      else if (white) say(msg, (after.inCheck() ? 'Check. ' : '') + (bx.area < before ? 'Box: ' + before + ' → ' + bx.area + ' squares.' : 'Box ' + bx.area + ' squares — ' + (u.length && new C(fen).get(u.slice(0, 2))?.type === 'k' ? 'the king steps up to help.' : 'keeping the cut.')));
      await sleep(900);
    }
  }
  async function runTask(g, my, done) {
    await loadTables(); if (my !== session) return;
    if (g.type === 'line') { const L = g.vary ? varyLine(g) : g; B().setup({ fen: L.fen, side: g.side || 'w', opponent: 'Defender' }); B().busy(true); return void runLine(L, my, () => done()); }
    if (g.type === 'best') { const G2 = g.vary ? varyBest(g) : g; B().setup({ fen: G2.fen, side: g.side || 'w', opponent: 'Defender' }); B().busy(false); mark({}); return void runBest(G2, my, () => done()); }
    if (g.type === 'longest') { const f = genDefense(g.table, g.minPlies || 12); B().setup({ fen: f, side: 'b', opponent: 'Computer' }); B().busy(false); mark({}); return void runLongest(g, my, done); }
    const fen0 = g.fen || masteryFen(g);
    B().setup({ fen: fen0, side: g.side || 'w', opponent: 'Defender' }); B().busy(false);
    if (g.type === 'keep') return void runKeep(g, my, done);
    if (g.goal) {
      return void playEnding({ fen: fen0, goal: g.goal, kind: g.kind, task: g.task, limit: g.limit, side: g.side || 'w', mode: 'guided', onDone: (res) => {
        const msg = lessonPanel(res.summary, [btn(res.win ? 'Continue' : 'Try again', 'primary', res.win ? done : () => runStage())]); msg.classList.add(res.win ? 'good' : 'bad');
      } });
    }
    tintBox();
    let need = g.count || 1;
    const msg = lessonPanel(g.task, [btn('Hint', 'hint', async () => {
      const u = g.type === 'mate1' ? uciOf(mateMoves(B().chess())[0]) : await suggest(B().fen(), 'teacher');
      if (u) mark({ tint: box(B().fen(), 'b').squares, arrows: [[u.slice(0, 2), u.slice(2, 4)]], lift: u.slice(0, 2) });
    }, 'hint'), btn('Skip', 'quiet', done, 'skip')]);
    B().onMove(async (uci) => {
      if (my !== session) return;
      B().busy(true);
      const fenBefore = B().prevFen();
      const C = B().Chess, after = new C(B().fen());
      if (g.type === 'mate1') {
        if (after.isCheckmate()) { say(msg, 'Checkmate! ' + (g.type === 'mate1' ? 'Every escape square is covered.' : ''), 'good'); mark({}); await sleep(900); if (my === session) done(); return; }
        const text = after.isStalemate() ? 'Stalemate! The king has no move but is not in check — a draw. Give check while taking the last squares.' : after.inCheck() ? 'Check, but the king escapes to ' + after.moves({ verbose: true }).filter((m) => m.piece === 'k').map((m) => m.to).join(', ') + '.' : 'That isn’t check. Look for a check that leaves no escape.';
        say(msg, text, after.isStalemate() ? 'bad' : 'warn'); await sleep(1300); if (my !== session) return;
        B().takeBack(1); tintBox(); B().busy(false); return;
      }
      const a = await assess(fenBefore, uci, 'mate', 'w'); if (my !== session) return;
      if (a.kind === 'mate') { say(msg, 'Checkmate!', 'good'); await sleep(900); if (my === session) done(); return; }
      if (a.kind === 'good' && (a.text.startsWith('Good — the king') || box(a.fenAfter, 'b').area < box(fenBefore, 'b').area)) {
        need--; say(msg, a.text + (need > 0 ? ' Once more.' : ''), 'good'); mark({ tint: box(B().fen(), 'b').squares });
        if (need <= 0) { await sleep(1100); if (my === session) done(); return; }
        const reply = await bestMove(B().fen()); if (my !== session) return;
        if (reply) B().play(reply); await sleep(300); tintBox(); B().busy(false); return;
      }
      say(msg, a.text, a.kind === 'lost' || a.kind === 'stalemate' ? 'bad' : 'warn'); await sleep(1500); if (my !== session) return;
      B().takeBack(1); tintBox(); B().busy(false);
    });
  }

  /* one-move exercise judged by the exact table: any move that keeps the result is right (not just the "book" move) */
  function runKeep(g, my, done) {
    mark({});
    let tries = 0;
    const msg = lessonPanel(g.task, [btn('Hint', 'hint', () => {
      const ks = keepers(B().fen()); if (!ks.length) return;
      tries++;
      const m = ks[0]; mark(tries === 1 ? { lift: m.from } : { lift: m.from, arrows: [[m.from, m.to]] });
      say(msg, tries === 1 ? 'Hint: move the highlighted piece.' : 'Hint: play the move the arrow shows.');
    }, 'hint'), btn('Skip', 'quiet', done, 'skip')]);
    B().onMove(async (uci) => {
      if (my !== session) return;
      B().busy(true);
      const fenBefore = B().prevFen(), fenAfter = B().fen();
      const before = probe(fenBefore), j = probe(fenAfter) || (await judge(fenAfter));
      const ok = before && (before.r === 'win' ? j.r === 'loss' : j.r !== 'win');
      const text = /p/i.test(fenBefore.split(' ')[0].replace(/[kK]/g, '')) ? explainPawn(fenBefore, uci, fenAfter, ok) : ok ? 'Correct.' : 'That gives away the result.';
      if (ok) {
        const alt = keepers(fenBefore).length;
        say(msg, text + (alt > 1 ? ' (' + alt + ' moves work here.)' : ''), 'good'); mark({});
        await sleep(1700); if (my === session) done(); return;
      }
      say(msg, text, 'bad');
      await sleep(2300); if (my !== session) return;
      B().takeBack(1); B().busy(false);
    });
  }

  /* ------------------------------------------------------------------ play an ending against the defending computer */
  async function playEnding({ fen, goal, kind = 'engine', task, limit, mode = 'practice', side = 'w', onDone, intro, noBox }) {
    const my = ++session;
    if (!fen) { lessonPanel('Couldn’t create a position. Try again.', [btn('Try again', 'primary', () => runStage())]); return; }
    const C = B().Chess;
    const start = new C(fen);
    B().setup({ fen, side, opponent: 'Computer' }); B().busy(true);
    const stats = { moves: 0, mistakes: [], missed: 0, stalemates: 0, hints: 0, inefficient: 0, log: [] };
    let msg; let done = false;
    const buttons = [];
    if (mode !== 'challenge') buttons.push(btn('Hint', 'hint', async () => {
      if (done || B().turn() !== side) return;
      stats.hints++; const u = await suggest(B().fen(), kind === 'teacher' ? 'teacher' : 'engine');
      if (u && my === session) { mark({ tint: goal === 'hold' ? [] : box(B().fen(), other(side)).squares, arrows: [[u.slice(0, 2), u.slice(2, 4)]], lift: u.slice(0, 2) }); say(msg, 'Hint: play ' + sanOf(B().fen(), u) + ', following the arrow.'); }
    }, 'hint'));
    buttons.push(btn('Restart', 'quiet', () => void playEnding({ fen, goal, kind, task, limit, mode, side, onDone, intro, noBox }), 'retry'));
    buttons.push(btn('Give up', 'quiet', () => finish(false, 'You stopped this attempt.'), 'flag'));
    msg = lessonPanel(task, buttons, mode === 'challenge' ? 'No hints. You get a full review afterwards.' : intro || ({ mate: 'Your move. Shrink the red zone until the king has nowhere to go.', edge: 'Your move. Push the red zone toward the edge of the board.', promote: 'Your move. Walk the pawn to the last rank safely.', hold: 'Your move. Stop the pawn: a draw counts as a win here.' }[goal] || 'Your move.'));
    const guided = mode === 'guided';
    const showBox = () => { if (mode !== 'challenge' && goal !== 'hold' && goal !== 'promote' && !noBox) mark({ tint: box(B().fen(), other(side)).squares }); else mark({}); };
    const finish = (win, why) => {
      if (done) return; done = true; B().busy(true); B().onMove(null);
      const parts = [why];
      parts.push(stats.moves + ' move' + (stats.moves === 1 ? '' : 's'));
      if (stats.mistakes.length) parts.push(stats.mistakes.length + ' major mistake' + (stats.mistakes.length === 1 ? '' : 's'));
      if (stats.missed) parts.push(stats.missed + ' missed mate' + (stats.missed === 1 ? '' : 's'));
      if (stats.stalemates) parts.push(stats.stalemates + ' stalemate error' + (stats.stalemates === 1 ? '' : 's'));
      if (stats.hints) parts.push(stats.hints + ' hint' + (stats.hints === 1 ? '' : 's'));
      const perf = win ? Math.max(1, 5 - stats.mistakes.length - stats.stalemates - (stats.missed ? 1 : 0) - (stats.hints ? 1 : 0) - (stats.inefficient > 6 ? 1 : 0)) : 0;
      onDone({ win, perf, stats, summary: parts.join(' · ') + (win ? ' · ' + '★'.repeat(perf) + '☆'.repeat(5 - perf) : '') });
    };
    const boardOver = () => { const o = B().over(); if (!o || done) return false; finish(goal === 'hold', o === 'checkmate' ? 'Checkmate.' : 'Draw (' + o + ').'); return true; };
    const reply = async () => {
      const f = B().fen(), c = new C(f);
      if (boardOver() || c.isGameOver()) return;
      const u = await bestMove(f); if (my !== session || done) return;
      if (!u) return;
      B().play(u); await sleep(320); if (boardOver()) return;
      const after = new C(B().fen());
      if (after.isCheckmate()) return finish(false, 'You were checkmated.');
      if (after.isGameOver()) return finish(goal === 'hold', goal === 'hold' ? 'Draw — you held it!' : 'Draw.');
      if (goal === 'hold' && u.length === 5) { const j = await judge(B().fen()); if (j.r === 'loss') return finish(false, 'The pawn promoted.'); }
      showBox();
      if (guided && !done) { const s = await suggest(B().fen(), kind === 'teacher' ? 'teacher' : 'engine'); if (s && my === session && !done) mark({ tint: goal === 'hold' || goal === 'promote' ? [] : box(B().fen(), other(side)).squares, arrows: [[s.slice(0, 2), s.slice(2, 4), 'rgba(255,214,10,.75)']] }); }
      B().busy(false);
    };
    B().onMove(async (uci) => {
      if (my !== session || done) return;
      B().busy(true); stats.moves++;
      if (B().over() && !['checkmate', 'stalemate'].includes(B().over())) return void boardOver();
      const fenBefore = B().prevFen();
      say(msg, 'Thinking…');
      const a = await assess(fenBefore, uci, goal, side); if (my !== session || done) return;
      stats.log.push({ uci, kind: a.kind });
      if (a.missedMate) stats.missed++;
      if (a.kind === 'mate') return finish(goal !== 'hold', 'Checkmate!');
      if (a.kind === 'held') return finish(true, a.text);
      if (a.kind === 'stalemate') { stats.stalemates++; if (mode === 'challenge') return finish(false, 'Stalemate — a draw.'); say(msg, a.text, 'bad'); await sleep(1600); if (my !== session) return; B().takeBack(1); showBox(); B().busy(false); return; }
      if (a.kind === 'lost' || a.kind === 'draw') {
        stats.mistakes.push(uci);
        if (mode === 'challenge') return finish(false, a.kind === 'draw' ? 'Draw — the win is gone.' : 'That move gave away the result.');
        say(msg, a.text, 'bad'); await sleep(1600); if (my !== session) return; B().takeBack(1); showBox(); B().busy(false); return;
      }
      if (a.kind === 'inefficient') stats.inefficient++;
      if (mode !== 'challenge') say(msg, a.text, a.kind === 'good' ? 'good' : 'warn'); else say(msg, 'Move ' + stats.moves);
      const nowC = new C(B().fen());
      if (goal === 'edge') { const k = kingSq(nowC, other(side)); if (k && onEdge(k)) return finish(true, 'The king is on the edge!'); }
      if (goal === 'promote' && uci.length === 5) return finish(true, 'Promoted — and the new queen is safe.');
      if (goal === 'hold' && stats.moves >= 25) return finish(true, 'You held the draw for 25 moves!');
      if (limit && stats.moves >= limit) return finish(false, 'Not mate within ' + limit + ' moves. Look for the most forcing line.');
      if (stats.moves >= 60) return finish(false, 'Too many moves. Keep shrinking the red zone to finish faster.');
      await reply();
    });
    await sleep(500); if (my !== session) return;
    if (start.turn() !== side) await reply(); else { showBox(); if (guided) { const s = await suggest(fen, kind === 'teacher' ? 'teacher' : 'engine'); if (s && my === session) mark({ tint: goal === 'hold' || goal === 'promote' ? [] : box(fen, other(side)).squares, arrows: [[s.slice(0, 2), s.slice(2, 4), 'rgba(255,214,10,.75)']] }); } B().busy(false); }
  }

  /* ------------------------------------------------------------------ Endgame Challenges */
  const CHALLENGES = [
    { id: 'kq', title: 'King and queen mate', task: 'Checkmate with king and queen.', goal: 'mate', kind: 'teacher', gen: () => genTable('q', { minPlies: 15 }) || genEnding(['q'], { minBox: 14 }) },
    { id: 'kr', title: 'King and rook mate', task: 'Checkmate with king and rook.', goal: 'mate', kind: 'teacher', gen: () => genTable('r', { minPlies: 25 }) || genEnding(['r'], { minBox: 14 }) },
    { id: 'krr', title: 'Two-rook ladder', task: 'Ladder mate with two rooks.', goal: 'mate', kind: 'teacher', gen: () => genEnding(['r', 'r'], { minBox: 10 }) },
    { id: 'kbb', title: 'Two bishops mate', task: 'Checkmate with two bishops.', goal: 'mate', kind: 'engine', gen: () => genEnding(['b', 'b'], { bk: EDGE, minBox: 6 }) },
    { id: 'kbn', title: 'Bishop and knight mate', task: 'Checkmate with bishop and knight.', goal: 'mate', kind: 'engine', gen: () => genEnding(['b', 'n'], { bk: CORNER }) },
    { id: 'stale', title: 'Stalemate avoidance', task: 'Mate the cornered king — without stalemating it.', goal: 'mate', kind: 'teacher', gen: () => genEnding(['q'], { bk: ['a8', 'h8', 'a1', 'h1'], test: (c, f) => { const k = kingSq(c, 'b'); return dist(k, kingSq(c, 'w')) <= 3 && box(f, 'b').area <= 4; } }) },
    { id: 'promo', title: 'King and pawn: win it', task: 'Promote the pawn — perfect defense, only precise moves win.', goal: 'promote', kind: 'engine', gen: () => hardKPK('w', 'win') },
    { id: 'pawns', title: 'Winning pawn endgames', task: 'Win the pawn ending: promote a pawn.', goal: 'promote', kind: 'engine', gen: () => pick(['8/8/8/4k3/8/p7/P3K1P1/8 w - - 0 1', '8/5pk1/8/8/8/1P6/5PK1/8 w - - 0 1', '8/8/2k5/p7/P7/2K5/6P1/8 w - - 0 1', '8/8/4k3/8/4KP2/6P1/8/8 w - - 0 1', '8/5p2/5k2/8/5K2/5P2/5P2/8 w - - 0 1', '8/8/8/2k5/8/1PK5/1P6/8 w - - 0 1']) },
    { id: 'hold', title: 'King and pawn: hold it', task: 'You are Black. Hold the draw for 25 moves.', goal: 'hold', kind: 'engine', side: 'b', gen: () => hardKPK('b', 'draw') },
  ];
  function hardKPK(stm, want) {
    const fair = (c, f) => { const k = kpkPieces(f); return dist(k.bk, k.p) >= 2 && dist(k.wk, k.p) <= 4; };
    for (let k = 0; k < 120; k++) {
      const f = genTable('p', { stm, want, minPlies: want === 'win' ? 20 : 0, test: fair }); if (!f) continue;
      const n = keepers(f).length, legal = new (B().Chess)(f).moves().length;
      if (n >= 1 && n <= 2 && legal - n >= 3) return f;
    }
    return genTable('p', { stm, want });
  }
  function openChallenges() {
    session++; screen = 'challenges'; top.hidden = true; panel.hidden = true; B().onMove(null);
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const head = el('div', 'tr-head'); const back = btn('', 'tr-back', () => openHub());
    back.innerHTML = BACK_TRAINING;
    head.append(back, el('h2', '', 'Endgame Challenges'));
    const modes = el('div', 'tr-seg');
    for (const [v, label] of [['guided', 'Guided'], ['practice', 'Practice'], ['challenge', 'Challenge']]) modes.append(btn(label, P.settings.mode === v ? 'on' : '', () => { P.settings.mode = v; save(); openChallenges(); }));
    const desc = { guided: 'Suggested moves and explanations as you play.', practice: 'Play on your own; hints when you want them.', challenge: 'No help during the attempt; full review afterwards.' }[P.settings.mode];
    const list = el('div', 'tr-list');
    const cd = courseDay();
    for (const ch of CHALLENGES) {
      const st = P.challenges[ch.id] || {}, open = challengeOpen(ch.id, cd);
      const b = btn('', 'tr-item' + (open ? '' : ' locked'), () => (open ? startChallenge(ch) : openCourse()));
      b.innerHTML = '<span class="tr-card-text"><b></b><span></span></span><span class="tr-badge"></span>';
      b.querySelector('b').textContent = ch.title;
      b.querySelector('.tr-card-text span').textContent = !open ? opensOn(CHALLENGE_DAY[ch.id]) : st.attempts ? (st.wins || 0) + ' won of ' + st.attempts + (st.best ? ' · best ' + '★'.repeat(st.best) : '') : 'Not tried';
      if (!open) b.querySelector('.tr-badge').innerHTML = LOCK_SVG; else b.querySelector('.tr-badge').textContent = st.wins ? '✓' : '';
      list.append(b);
    }
    hub.append(head, modes, el('p', 'tr-note', desc), list); hub.hidden = false;
  }
  async function startChallenge(ch, forced) {
    if (!challengeOpen(ch.id)) return openCourse();
    hub.hidden = true; screen = 'challenge';
    await loadTables();
    const mode = forced || P.settings.mode;
    setTop(ch.title, el('span', 'tr-chip dim', { guided: 'Guided', practice: 'Practice', challenge: 'Challenge' }[mode]));
    void playEnding({ fen: ch.gen(), goal: ch.goal, kind: ch.kind, task: ch.task, mode, side: ch.side || 'w', onDone: (res) => {
      const st = P.challenges[ch.id] || (P.challenges[ch.id] = { attempts: 0, wins: 0, best: 0 });
      st.attempts++; if (res.win) { st.wins++; st.best = Math.max(st.best || 0, res.perf); } save();
      panel.replaceChildren();
      panel.append(el('div', 'tr-result ' + (res.win ? 'good' : 'bad'), res.win ? (ch.goal === 'hold' ? 'Draw held' : 'Won') : (/draw/i.test(res.summary) ? 'Draw' : 'Not won')), el('div', 'tr-say', res.summary));
      if (mode === 'challenge' && res.stats.log.length) {
        const rev = el('div', 'tr-review'); rev.append(el('span', 'tr-label', 'Review'));
        res.stats.log.forEach((m, i) => { const tag = { mate: 'mate', good: '✓', ok: '·', inefficient: 'slow', lost: '✗ lost win', stalemate: '✗ stalemate', draw: '✗ draw' }[m.kind] || m.kind; rev.append(el('span', 'tr-rev ' + m.kind, (i + 1) + '. ' + m.uci + ' ' + tag)); });
        panel.append(rev);
      }
      const row = el('div', 'tr-actions'); if (RETURN && res.win) row.append(btn(backName(), 'primary', RETURN, 'next'), btn('New position', 'quiet', () => startChallenge(ch, forced)));
      else row.append(btn(RETURN ? 'Try again' : 'New position', 'primary', () => startChallenge(ch, forced), 'next'), btn(RETURN ? backName() : 'All challenges', 'quiet', RETURN || openChallenges));
      panel.append(row);
    } });
  }

  /* ------------------------------------------------------------------ the path
     One route through everything: each chapter teaches one idea (Learn), drills it (Practice) and tests it
     (Prove it). Chapters open as the 21-day course reaches them; the first open, unfinished one is marked "Recommended next". */
  let PATH = null;   /* { ch, step, theme, lo, hi, count } while a path puzzle set is running */
  let RETURN = null; /* where Back / Done go while working through a chapter */
  /* demo (optional): worked examples on the board, a tap per step: [{ title, fen, steps: [{ say, rings, moves }] }] */
  const learn = (text, look, demo) => ({ text, look, demo });
  const CHAPTERS = [
    { id: 'c1', title: 'Checkmate basics', blurb: 'What check, mate and stalemate are, and finishing a game.',
      learn: { lesson: 'l1' }, practice: { theme: 'mateIn1', lo: 400, hi: 1300, count: 6 }, prove: { challenge: 'stale' } },
    { id: 'c2', title: 'Free pieces', blurb: 'Spot pieces that are left unprotected, and take them.',
      learn: learn(['Before every move, ask: what did my opponent just leave undefended?', 'Count attackers and defenders on each piece. If a piece is attacked more times than it is defended, it can be won.'], ['Every capture', 'Pieces with no defender', 'Pieces defended only once']),
      practice: { theme: 'hangingPiece', lo: 400, hi: 1300, count: 6 }, prove: { theme: 'hangingPiece', lo: 800, hi: 1600, count: 3 } },
    { id: 'd1', title: 'Guard your pieces', blurb: 'See what your opponent can take — before you move.', defend: true,
      learn: learn(['Most games between beginners are lost to a piece left unprotected, not to a deep plan.', 'Before every move, look at your opponent\'s pieces one by one: what can each of them capture next move? If something of yours is attacked and not defended — or attacked more times than defended — deal with it first.'], ['Your pieces with no defender', 'What the opponent\'s last move attacks', 'Captures your opponent has next move']),
      practice: { drill: 'threat', theme: ['hangingPiece'], count: 5 }, prove: { drill: 'blunder', theme: ['hangingPiece', 'fork'], count: 4 } },
    { id: 'c3', title: 'Forks', blurb: 'One piece attacking two things at once.',
      learn: learn(['A fork is one move that attacks two targets. They can only save one.', 'Knights are the classic forkers, but queens, pawns and even kings fork too. Look for a square that touches two loose pieces, or the king and a piece.'], ['Knight jumps near the king', 'Two pieces on the same color square', 'Checks that also attack']),
      practice: { theme: 'fork', lo: 600, hi: 1400, count: 6 }, prove: { theme: 'fork', lo: 1000, hi: 1700, count: 3 } },
    { id: 'c4', title: 'King and queen mate', blurb: 'The first mate everyone needs: push the king to the edge.',
      learn: { lesson: 'l2' }, practice: { lesson: 'l4' }, prove: { challenge: 'kq' } },
    { id: 'c5', title: 'Pins', blurb: 'Freeze a piece in front of something more valuable.',
      learn: learn(['A pinned piece cannot move without exposing something bigger behind it — often the king, so it cannot legally move at all.', 'Pile up on a pinned piece: it cannot run, so attack it again and again.'], ['Pieces lined up with the king or queen', 'Bishops and rooks behind them', 'Attacking a piece that cannot move']),
      practice: { theme: 'pin', lo: 700, hi: 1500, count: 6 }, prove: { theme: 'pin', lo: 1100, hi: 1800, count: 3 } },
    { id: 'c6', title: 'Back-rank mates', blurb: 'The king trapped behind its own pawns.',
      learn: learn(['A king that has castled and never moved its pawns has no escape square. A rook or queen landing on the back rank can be mate.', 'Check whether the back rank is guarded. If the only defender can be distracted, the mate works.'], ['Kings with no "luft" (escape square)', 'Rooks and queens on open files', 'The one piece guarding the back rank']),
      practice: { theme: 'backRankMate', lo: 600, hi: 1500, count: 6 }, prove: { theme: 'backRankMate', lo: 1100, hi: 1900, count: 3 } },
    { id: 'd2', title: 'Back-rank danger', blurb: 'Spot the back-rank mate coming at you, and stop it.', defend: true,
      learn: learn(['If your king sits behind unmoved pawns, one rook or queen on your back rank can be checkmate.', 'Fix it before it happens: make an escape square (a "luft") by pushing a pawn in front of your king, or keep a rook guarding the back rank.'], ['Your king with no escape square', 'Enemy rooks and queens on open files', 'The one piece guarding your back rank']),
      practice: { drill: 'threat', theme: ['backRankMate'], count: 5 }, prove: { drill: 'blunder', theme: ['backRankMate'], count: 3 } },
    { id: 'c7', title: 'Rook mates', blurb: 'Mate with one rook, and the two-rook ladder.',
      learn: { lesson: 'l5' }, practice: { lesson: 'l3' }, prove: { challenge: 'kr' } },
    { id: 'c8', title: 'Mate in two', blurb: 'A forcing first move, then mate.',
      learn: learn(['Most mates in two start with a check or a capture that leaves the king no choice.', 'Try every check first, even ones that give up material. Then ask what the king can do, and whether you have mate after each reply.'], ['Checks, then captures, then threats', 'Squares the king can still reach', 'Sacrifices that open the king']),
      practice: { theme: 'mateIn2', lo: 800, hi: 1500, count: 6 }, prove: { theme: 'mateIn2', lo: 1300, hi: 2000, count: 3 } },
    { id: 'd4', title: 'Escaping mate threats', blurb: 'When your king is in danger, find the defense.', defend: true,
      learn: learn(['A mate threat comes before the mate. When your opponent piles pieces toward your king, ask: if it were their move, could they checkmate me?', 'Defend with the most forcing answer: take the attacker, block the line, give your king a square, or check back.'], ['Enemy pieces near your king', 'Squares your king can escape to', 'Checks they could give next move']),
      practice: { drill: 'threat', theme: ['mateIn1', 'mateIn2', 'backRankMate'], count: 5 }, prove: { theme: 'defensiveMove', lo: 800, hi: 1600, count: 3 } },
    { id: 'c9', title: 'Skewers', blurb: 'Attack a valuable piece so it has to move, then take the piece behind it.',
      learn: learn(['A skewer is a pin in reverse: the more valuable piece stands in front. Attack it along a line, it has to move, and you take the piece behind it.',
        'Checks make the best skewers: a king in check must step aside, so whatever stood behind it on that line is lost. Only bishops, rooks and queens skewer, because they attack along lines.',
        'Before you play it, check two things: your attacking piece can’t simply be taken, and the piece behind is worth winning — unprotected, or worth more than your attacker.'],
      ['The king on one line with a queen or rook', 'A check along a file, rank or diagonal', 'A safe square for your bishop, rook or queen'], [
        { title: 'King in front', fen: 'q7/5p1p/6p1/3k4/8/8/5PPP/3B2K1 w - - 0 1', steps: [
          { say: 'The black king on d5 and the queen on a8 stand on the same diagonal.', rings: ['d5', 'a8'] },
          { moves: ['d1f3'], say: 'Bf3+ checks the king along that diagonal. Nothing can block, so the king has to step off the line…', rings: ['d5', 'a8'] },
          { moves: ['d5d6', 'f3a8'], say: '…and Bxa8 takes the queen that stood behind it. That is a skewer.', rings: ['a8'] }] },
        { title: 'Queen in front', fen: 'rn4k1/p4ppp/1p6/3q4/8/P7/1P2BPPP/6K1 w - - 0 1', steps: [
          { say: 'Any valuable piece can be in front. Here the queen on d5 and the rook on a8 share a diagonal.', rings: ['d5', 'a8'] },
          { moves: ['e2f3'], say: 'Bf3 attacks the queen. She can’t take the bishop, because the pawn on g2 guards it, so she has to move…', rings: ['d5', 'a8', 'g2'] },
          { moves: ['d5e6', 'f3a8'], say: '…and Bxa8 wins the rook behind her.', rings: ['a8'] }] },
      ]),
      practice: { theme: 'skewer', lo: 800, hi: 1600, count: 6 }, prove: { theme: 'skewer', lo: 1200, hi: 1900, count: 3 } },
    { id: 'd3', title: 'Forks and pins coming', blurb: 'See a fork or pin before it lands on you.', defend: true,
      learn: learn(['A fork needs a square that touches two of your pieces. A pin needs your pieces lined up with your king or queen.', 'Look for enemy knight jumps that land next to two of your pieces, and for your king and queen standing on the same line as an enemy bishop, rook or queen. Move one of them first.'], ['Your pieces a knight\'s jump from one square', 'Your king and queen on one line', 'Checks that also attack something']),
      practice: { drill: 'threat', theme: ['fork', 'pin', 'skewer'], count: 5 }, prove: { drill: 'blunder', theme: ['fork', 'pin'], count: 4 } },
    { id: 'c10', title: 'Discovered attacks', blurb: 'Move one piece to unleash another behind it.',
      learn: learn(['When a piece steps out of the way, the piece behind it suddenly attacks. If the moving piece also threatens something, the opponent faces two threats at once.', 'A discovered check is the strongest version: the moving piece can go almost anywhere, even grab material.'], ['Your pieces lined up behind each other', 'Lines toward the enemy king or queen', 'Where the front piece can go with a threat']),
      practice: { theme: 'discoveredAttack', lo: 900, hi: 1600, count: 6 }, prove: { theme: 'discoveredAttack', lo: 1300, hi: 2000, count: 3 } },
    { id: 'c11', title: 'King and pawn basics', blurb: 'The opposition and the square rule.',
      learn: { lesson: 'f3' }, practice: { lesson: 'f4' }, prove: { challenge: 'promo' } },
    { id: 'c12', title: 'Winning pawn endings', blurb: 'Key squares and turning a pawn into a queen.',
      learn: { lesson: 'f5' }, practice: { lesson: 'l8' }, prove: { challenge: 'pawns' } },
    { id: 'c13', title: 'Deflection and sacrifice', blurb: 'Lure a defender away; give material to break through.',
      learn: learn(['Every defender has a job. If you attack it, or offer it something juicy, it may have to leave that job.', 'A sacrifice is worth it when what you get back — mate, a bigger piece, a queen — is more than you gave.'], ['Pieces doing two jobs', 'What each defender is guarding', 'Forcing moves after a sacrifice']),
      practice: { theme: 'deflection', lo: 900, hi: 1700, count: 6 }, prove: { theme: 'sacrifice', lo: 1300, hi: 2000, count: 3 } },
    { id: 'c14', title: 'Defending', blurb: 'Hold the position when you are the one under pressure.',
      learn: learn(['When your opponent has a combination ready, it starts with a forcing move: a check, a capture or a threat. Before every move, list theirs first.', 'Look for your overloaded pieces — one defender guarding two things. Give it help, or move one of the targets. And when they offer a piece, count what they get if you take it: declining is often the best defense.'], ['Their checks, captures and threats', 'Your pieces doing two jobs', 'What a sacrifice is really after']),
      practice: { theme: 'defensiveMove', lo: 900, hi: 1700, count: 6 }, prove: { theme: 'defensiveMove', lo: 1200, hi: 1900, count: 3 } },
    { id: 'c15', title: 'Longer mates', blurb: 'Mate in three and beyond: keep forcing.',
      learn: learn(['Long mates are a chain of forcing moves. Every move should be a check or a threat the opponent must answer.', 'Picture the final mating net first, then work backwards: which checks drive the king there?'], ['Checks that take away squares', 'Where the king ends up', 'Quiet moves that threaten unstoppable mate']),
      practice: { theme: 'mateIn3', lo: 1100, hi: 1900, count: 6 }, prove: { theme: 'mateIn3', lo: 1500, hi: 2200, count: 3 } },
    { id: 'c16', title: 'Two bishops and B + N', blurb: 'The hardest basic mates.',
      learn: { lesson: 'l6' }, practice: { lesson: 'l7' }, prove: { challenge: 'kbb' } },
    { id: 'o1', title: 'Develop and castle', blurb: 'The first ten moves: center, pieces out, king safe.',
      learn: learn(['The opening has one job: get ready to fight. Put a pawn in the center, bring your knights and bishops out, and castle — usually all within the first ten moves.',
        'Move each piece once before you move any piece twice. Keep your queen at home early: when she comes out first, your opponent develops while chasing her.',
        'Once your king is castled and your rooks see each other along the back rank, the opening is over and you are ready for the middlegame.'],
      ['A pawn on e4 or d4 (e5 or d5 for Black)', 'Knights before bishops, toward the center', 'Castled by move 10, rooks connected'], [
        { title: 'A model opening', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', steps: [
          { moves: ['e2e4', 'e7e5'], say: 'Both sides start by taking the center with a pawn.', rings: ['e4', 'e5'] },
          { moves: ['g1f3', 'b8c6'], say: 'A knight comes out with a threat (the e5 pawn), and Black defends with a knight of their own.', rings: ['f3', 'c6'] },
          { moves: ['f1c4', 'f8c5'], say: 'Bishops out to active squares, aiming at the center and the opponent’s king side.', rings: ['c4', 'c5'] },
          { moves: ['e1g1', 'g8f6'], say: 'White castles: the king is safe and the rook comes toward the center. Four moves: a center pawn, two pieces out, king tucked away.', rings: ['g1', 'f1'] },
          { moves: ['d2d3', 'e8g8'], say: 'Black castles too. Both kings are safe and the pieces are coming out — this is what a good opening looks like.', rings: ['g8', 'f8'] }] },
      ]),
      practice: { theme: 'opening', lo: 500, hi: 1300, count: 6 }, prove: { theme: 'opening', lo: 900, hi: 1600, count: 3 } },
    { id: 'o2', title: 'Attacking f2 and f7', blurb: 'The weakest square at the start of the game, and how to aim at it.',
      learn: learn(['At the start, f7 (f2 for White) is guarded only by the king. That makes it the favorite target of early attacks — a bishop on c4 and a queen on h5 or f3 can mate there.',
        'When you attack it, bring two pieces at it. When you defend, a knight on f6, the queen on e7, or castling early takes the danger away.'],
      ['A bishop on c4 (or c5) aimed at f7 (f2)', 'Queen and bishop on the same target', 'Knight on f6 / f3 as the guard'], [
        { title: 'The four-move mate', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', steps: [
          { moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6'], say: 'White’s bishop on c4 already looks at f7.', rings: ['c4', 'f7'] },
          { moves: ['d1h5', 'g8f6'], say: 'The queen joins in: two pieces now aim at f7. Nf6 attacks the queen but does not defend f7…', rings: ['h5', 'c4', 'f7'] },
          { moves: ['h5f7'], say: 'Qxf7 is checkmate. The defense was …Qe7, which guards f7, or …g6, which chases the queen away — always ask what the queen threatens.', rings: ['f7'] }] },
      ]),
      practice: { theme: 'attackingF2F7', lo: 500, hi: 1400, count: 6 }, prove: { theme: 'attackingF2F7', lo: 900, hi: 1800, count: 3 } },
    { id: 'o3', title: 'Trapped pieces', blurb: 'Win a piece that has nowhere to go.',
      learn: learn(['A piece is trapped when every square it can reach is attacked. Then you do not need to capture it right away — just attack it, and it is lost.',
        'Bishops that grab a pawn on a7 or h7, knights on the edge and queens that wander deep into the enemy camp get trapped most often. Count a piece’s escape squares before you send it in.'],
      ['A piece on the edge or in the corner', 'A greedy capture deep in enemy territory', 'Pawns that take away escape squares']),
      practice: { theme: 'trappedPiece', lo: 800, hi: 1600, count: 6 }, prove: { theme: 'trappedPiece', lo: 1000, hi: 1900, count: 3 } },
    { id: 'm1', title: 'Attack the king', blurb: 'Bring more attackers than defenders, then break through.',
      learn: learn(['An attack on the king works when you have more pieces near it than your opponent has defending it. Count them before you start.',
        'Open lines toward the king with pawn pushes or sacrifices, bring the queen and rooks over, and look for checks that drag the king out into the open.'],
      ['More attackers than defenders', 'Open files and diagonals toward the king', 'Checks that pull the king forward']),
      practice: { theme: 'kingsideAttack', lo: 700, hi: 1500, count: 6 }, prove: { theme: 'kingsideAttack', lo: 1100, hi: 1900, count: 3 } },
    { id: 'e1', title: 'Winning rook endings', blurb: 'The most common endgame: build a bridge and promote.',
      learn: { lesson: 'r1' }, practice: { theme: 'rookEndgame', lo: 800, hi: 1600, count: 6 }, prove: { theme: 'rookEndgame', lo: 1000, hi: 1800, count: 3 } },
    { id: 'e2', title: 'Holding rook endings', blurb: 'Down a pawn with rooks on? Hold the third rank and draw.', defend: true,
      learn: { lesson: 'r2' }, practice: { drill: 'threat', theme: ['rookEndgame'], count: 5 }, prove: { drill: 'blunder', theme: ['rookEndgame'], count: 3 } },
    { id: 'o4', title: 'Stopping early attacks', blurb: 'Guard f7, chase the queen, and never fall for the four-move mate.', defend: true,
      learn: learn(['Early attacks almost always aim at f7 (f2 for White) with a queen and a bishop. Before every move in the opening, look at what the enemy queen and bishops point at.',
        'Three answers: guard the square (…Qe7, …Nf6 when it also blocks), chase the queen with a developing move or a pawn (…g6, …Nf6), or block the bishop’s line. Then keep developing — a queen out early is a target, not a threat, once f7 is safe.'],
      ['The enemy queen and bishop both aiming at f7', 'A developing move that also attacks the queen', 'Castling to take the king off the target'], [
        { title: 'Beating the four-move mate', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', steps: [
          { moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5'], say: 'The queen and bishop both hit f7 — Qxf7 would be mate. Black has to deal with it now.', rings: ['h5', 'c4', 'f7'] },
          { moves: ['g7g6'], say: '…g6 attacks the queen and stops Qxf7. She has to move again.', rings: ['g6', 'h5'] },
          { moves: ['h5f3', 'g8f6'], say: 'Qf3 aims at f7 again — and …Nf6 blocks the line and develops. f7 is safe, and Black is ahead in development.', rings: ['f3', 'f6', 'f7'] }] },
      ]),
      practice: { drill: 'threat', theme: ['attackingF2F7', 'opening'], count: 5 }, prove: { drill: 'blunder', theme: ['attackingF2F7', 'opening'], count: 3 } },
    { id: 'e3', title: 'Stopping a pawn', blurb: 'Catch a runaway pawn with your king, or block it in time.', defend: true,
      learn: { lesson: 'p2' }, practice: { drill: 'threat', theme: ['advancedPawn', 'promotion'], count: 5 }, prove: { challenge: 'hold' } },
  ];
  const pathState = (ch) => P.path[ch.id] || (P.path[ch.id] = { learn: false, practice: 0, prove: false, streak: 0 });
  const lessonById = (id) => LESSONS.find((l) => l.id === id);
  const challengeById = (id) => CHALLENGES.find((c) => c.id === id);
  function stepDone(ch, step) {
    const st = pathState(ch), s = ch[step];
    if (s.lesson) return !!P.lessons[s.lesson]?.mastered;
    if (s.challenge) return (P.challenges[s.challenge]?.wins || 0) > 0;
    if (step === 'learn') return !!st.learn || (st.practice || 0) >= ch.practice.count;   /* practiced it all: the idea has landed */
    if (step === 'practice') return (st.practice || 0) >= s.count;
    return !!st.prove;
  }
  const STEPS = ['learn', 'practice', 'prove'];
  const chapterDone = (ch) => STEPS.every((k) => stepDone(ch, k));
  const nextStep = (ch) => STEPS.find((k) => !stepDone(ch, k)) || null;
  const recommended = () => {
    const cd = courseDay(), today = CHAPTERS.find((c) => c.id === DAYS[cd]?.topic);
    if (today && !chapterDone(today)) return today;
    try { const f = styleFocus(); if (f && f.ch) return f.ch; } catch { /* no profile yet */ }
    return CHAPTERS.find((ch) => chapterOpen(ch, cd) && !chapterDone(ch)) || null;
  };

  /* ------------------------------------------------------------------ 21-day course (D-43, D-44)
     One locked course for every account. Each day teaches one topic: a morning session to learn it and an evening
     session to make it stick (each well under 90 minutes; estimates come from estMin). A day opens when the day before is finished; chapters,
     Academy lessons and endgame challenges open on the day the course reaches them, and everything else once it's done. */
  /* 21 days, each skill resting on the ones before it. 'a+b' days pair two chapters that belong together: the morning
     teaches the first (usually the attack), the evening the second (usually how to stop it). */
  const UNITS = [
    /* what a beginner needs before anything else: mate, safe pieces, a sound opening and the early f7 danger */
    { title: 'Foundations', days: ['c1+o1', 'c2+d1', 'o2+o4', 'test'] },
    /* the basic tactics, simplest first; once all three line tactics are known, spot them coming at you */
    { title: 'First tactics', days: ['c3', 'c5', 'c9+d3', 'c10', 'o3', 'test'] },
    /* the most common mate first, then mating technique, then two-move mates and full king attacks */
    { title: 'Checkmates and attack', days: ['c6+d2', 'c4+c7', 'c8+c15', 'm1+d4', 'test'] },
    /* combining ideas: sacrifice to break through, then hold on when it's done to you; longer forcing lines */
    { title: 'Combinations', days: ['c13+c14', 'test'] },
    /* endings, from king and pawn up to rook endgames, then the final test */
    { title: 'Endgames', days: ['c11+e3', 'c12', 'e1+e2', 'final'] },
  ];
  const DAYS = []; UNITS.forEach((u, unit) => u.days.forEach((t) => DAYS.push({ unit, topic: t.split('+')[0], topics: t.split('+') })));
  const COURSE_LEN = DAYS.length;
  const TOPIC_THEME = { c1: 'mateIn1', c2: 'hangingPiece', d1: 'hangingPiece', o1: 'opening', c3: 'fork', c5: 'pin', c9: 'skewer', d3: 'fork', c4: 'mateIn1', c7: 'mateIn2',
    c6: 'backRankMate', d2: 'backRankMate', c8: 'mateIn2', o2: 'attackingF2F7', o3: 'trappedPiece', m1: 'kingsideAttack', d4: 'defensiveMove', c10: 'discoveredAttack',
    c13: 'deflection', c15: 'mateIn3', c11: 'pawnEndgame', c12: 'pawnEndgame', e1: 'rookEndgame', c14: 'defensiveMove', e2: 'rookEndgame', o4: 'attackingF2F7', e3: 'advancedPawn' };
  const TOPIC_DAY = {}, TOPIC_ORDER = {}; DAYS.forEach((D, i) => D.topics.forEach((t, k) => { if (!(t in TOPIC_DAY)) { TOPIC_DAY[t] = i; TOPIC_ORDER[t] = i + k / 10; } }));
  /* chapters in course order (chapters outside the course go last) */
  CHAPTERS.sort((a, b) => (TOPIC_ORDER[a.id] ?? 99) - (TOPIC_ORDER[b.id] ?? 99));
  /* the day an Academy lesson or endgame challenge opens: the day its chapter is taught */
  const LESSON_DAY = {}, CHALLENGE_DAY = {};
  for (const ch of CHAPTERS) {
    const d = TOPIC_DAY[ch.id]; if (d == null) continue;
    for (const k of STEPS) { if (ch[k].lesson && !(ch[k].lesson in LESSON_DAY)) LESSON_DAY[ch[k].lesson] = d; if (ch[k].challenge && !(ch[k].challenge in CHALLENGE_DAY)) CHALLENGE_DAY[ch[k].challenge] = d; }
  }
  const themesThrough = (d) => [...new Set(DAYS.slice(0, d + 1).flatMap((D) => D.topics.map((t) => TOPIC_THEME[t])).filter(Boolean))];
  const cstate = (id) => { const C = P.course || (P.course = { b: {} }); return C.b[id] || (C.b[id] = {}); };
  /* what each session holds: [{ id, kind, title, sub, min, ... }] */
  function dayPlan(d) {
    const D = DAYS[d], ch = CHAPTERS.find((c) => c.id === D.topic), ch2 = D.topics[1] && CHAPTERS.find((c) => c.id === D.topics[1]), unit = D.unit;
    const lo = 600 + unit * 100, hi = 1300 + unit * 100, today = TOPIC_THEME[D.topic], past = themesThrough(d - 1), topicName = (NAME[today] || today || '').toLowerCase();
    const blk = (id, kind, title, sub, _min, x = {}) => { const b = { id: 'd' + (d + 1) + id, kind, title, sub, lo, hi, ...x }; b.min = estMin(b); return b; };
    const warm = blk('m1', 'review', 'Warm-up', d ? 'Your review cards, or 10 puzzles from earlier days' : '10 easy mate-in-one puzzles', 15, { n: 10, themes: d ? past : ['mateIn1'], lo: 400, hi: 1100 });
    const game = (id, after, sub) => blk(id, 'game', 'Play a full game', sub + ' It’s checked off when the game ends.', 35, { after: 'd' + (d + 1) + after });
    if (!ch) {
      const pool = D.topic === 'final' ? themesThrough(d) : [...new Set(UNITS[unit].days.flatMap((t) => t.split('+').map((x) => TOPIC_THEME[x])).filter(Boolean))];
      const what = D.topic === 'final' ? 'everything in the course' : 'this unit';
      return {
        test: true, title: D.topic === 'final' ? 'Final test' : 'Unit test: ' + UNITS[unit].title,
        morning: [warm, blk('m2', 'puzzles', 'Unit review', '20 puzzles from ' + what, 40, { n: 20, themes: pool }),
          blk('m3', 'exam', D.topic === 'final' ? 'Final test' : 'Unit test', 'Solve 6 in a row with no hints and no misses', 30, { n: 6, themes: pool }),
          game('m4', 'm3', 'Against the computer or a friend.')],
        evening: [blk('e1', 'threat', 'Spot the threat', '10 positions', 20, { n: 10 }), blk('e2', 'blunder', 'Blunder check', '10 positions', 20, { n: 10 }),
          blk('e3', 'puzzles', 'Mixed puzzles', '25 from everything so far', 45, { n: 25, themes: themesThrough(d) }), game('e4', 'e3', 'A slow, careful game.')],
      };
    }
    const steps = (c, p, mins) => [blk(p + 'l', 'step', 'Learn: ' + c.title, stepLabel(c, 'learn'), mins[0], { ch: c, step: 'learn' }),
      blk(p + 'p', 'step', 'Practice: ' + c.title, stepLabel(c, 'practice'), mins[1], { ch: c, step: 'practice' }),
      blk(p + 'v', 'step', 'Prove it: ' + c.title, stepLabel(c, 'prove'), mins[2], { ch: c, step: 'prove' })];
    if (ch2) {   /* a paired day: one chapter each session */
      const stop = chapterKind(ch2) === 'defense';
      return {
        stop, title: ch.title + ' + ' + ch2.title, ch, blurb: ch.blurb + ' Then: ' + ch2.blurb.charAt(0).toLowerCase() + ch2.blurb.slice(1),
        morning: [warm, ...steps(ch, 'm', [20, 30, 20]), game('m5', 'mv', 'Look for today’s idea in a real game.')],
        evening: [blk('e1', 'speed', 'Speed round', '5 quick ' + topicName + ' puzzles' + (stop ? ' — this morning’s attack' : ' from this morning'), 10, { theme: today, n: 1 }),
          ...steps(ch2, 'e', [20, 30, 20]),
          blk('e5', 'puzzles', 'Mixed review', '12 puzzles from today and earlier days', 25, { n: 12, themes: [...new Set([today, TOPIC_THEME[ch2.id], ...past].filter(Boolean))] }),
          stop ? blk('e6', 'threat', 'Spot the threat', '6 positions — see the attack coming', 15, { n: 6 }) : blk('e6', d % 2 ? 'blunder' : 'threat', d % 2 ? 'Blunder check' : 'Spot the threat', '6 positions', 15, { n: 6 })],
      };
    }
    return {
      title: ch.title, ch, blurb: ch.blurb,
      morning: [warm,
        blk('m2', 'step', 'Learn: ' + ch.title, stepLabel(ch, 'learn'), 20, { ch, step: 'learn' }),
        blk('m3', 'step', 'Practice', stepLabel(ch, 'practice'), 30, { ch, step: 'practice' }),
        blk('m4', 'step', 'Prove it', stepLabel(ch, 'prove'), 20, { ch, step: 'prove' }),
        game('m5', 'm4', 'Look for today’s idea in a real game.')],
      evening: [blk('e1', 'speed', 'Speed round', '5 quick ' + topicName + ' puzzles', 10, { theme: today, n: 1 }),
        blk('e2', 'puzzles', 'More of today’s topic', '15 more ' + topicName + ' puzzles', 30, { n: 15, themes: [today] }),
        blk('e3', 'puzzles', 'Mixed review', '15 puzzles from earlier days', 25, { n: 15, themes: past.length ? past : [today] }),
        blk('e4', d % 2 ? 'blunder' : 'threat', d % 2 ? 'Blunder check' : 'Spot the threat', '8 positions', 20, { n: 8 }),
        game('e5', 'e4', 'Against the computer or a friend.')],
    };
  }
  /* honest time estimates, from what a block holds (timed against real sessions: an easy puzzle is well under a minute) */
  function estMin(b) {
    const n = b.n || 0;
    if (b.kind === 'review') return Math.max(3, Math.round(n * 0.4));
    if (b.kind === 'puzzles') return Math.max(5, Math.round(n * 0.7));
    if (b.kind === 'exam') return 10;
    if (b.kind === 'threat' || b.kind === 'blunder') return Math.max(4, n);
    if (b.kind === 'speed') return 3;
    if (b.kind === 'game') return 20;
    const s = b.ch[b.step];
    if (s.lesson) return 6;
    if (s.challenge) return 8;
    if (s.drill) return Math.max(4, s.count + 1);
    if (b.step === 'learn') return s.demo ? 5 : 3;
    return Math.max(4, Math.round(s.count * (b.step === 'prove' ? 1.5 : 1)));
  }
  const minsLabel = (m) => (m < 90 ? 'about ' + Math.max(5, Math.round(m / 5) * 5) + ' min' : 'about ' + Math.round(m / 30) / 2 + ' hours');
  function blockDone(b) {
    const S = cstate(b.id); if (S.done) return true;
    const ok = b.kind === 'step' ? stepDone(b.ch, b.step)
      : b.kind === 'game' ? (P.games || []).some((g) => g.at > (S.base || cstate(b.after).at || Infinity))
      : b.kind === 'exam' ? (S.streak || 0) >= b.n : (S.n || 0) >= b.n;
    if (ok) { S.done = true; S.at = Date.now(); save(); }
    return ok;
  }
  const sessionDone = (list) => list.every(blockDone);
  const dayDone = (d) => { const pl = dayPlan(d); return sessionDone(pl.morning) && sessionDone(pl.evening); };
  function courseDay() { for (let d = 0; d < DAYS.length; d++) if (!dayDone(d)) return d; return DAYS.length; }
  const chapterOpen = (ch, cd = courseDay()) => (TOPIC_DAY[ch.id] == null ? cd >= DAYS.length : TOPIC_DAY[ch.id] <= cd);
  const lessonOpen = (id, cd = courseDay()) => (LESSON_DAY[id] == null ? cd >= DAYS.length : LESSON_DAY[id] <= cd);
  const challengeOpen = (id, cd = courseDay()) => (CHALLENGE_DAY[id] == null ? cd >= DAYS.length : CHALLENGE_DAY[id] <= cd);
  const opensOn = (day) => (day == null ? 'Opens after the ' + COURSE_LEN + '-day course' : 'Opens on day ' + (day + 1) + ' of the course');

  /* the block being worked on: puzzles, drills and speed rounds finished while it's active count toward it */
  let ACTIVE = null;
  function courseTick(kind, ok, clean) {
    const b = ACTIVE; if (!b) return;
    const S = cstate(b.id); if (S.done) return;
    if (b.kind === 'exam' && kind === 'puzzle') S.streak = clean ? (S.streak || 0) + 1 : 0;
    else if ((kind === 'puzzle' && (b.kind === 'puzzles' || b.kind === 'review')) || (b.kind === 'review' && (kind === 'threat' || kind === 'blunder'))) { if (!ok) return; S.n = (S.n || 0) + 1; }
    else if (kind === b.kind && (kind === 'threat' || kind === 'blunder' || kind === 'speed')) S.n = (S.n || 0) + 1;
    else return;
    save();
    if (blockDone(b)) setTimeout(courseBlockFinished, 0);
  }
  /* a finished block: put "back to today" first on whatever result panel is showing */
  function courseBlockFinished() {
    const row = panel.querySelector('.tr-actions'); if (!row || row.querySelector('.tr-course-back') || row.classList.contains('tr-later')) return;   /* tr-later: misses to go over first */
    row.querySelectorAll('.primary').forEach((x) => x.classList.replace('primary', 'quiet'));
    row.prepend(btn('Done ✓ Back to today', 'primary tr-course-back', () => openCourse(), 'next'));
  }
  function startBlock(b) {
    ACTIVE = b;
    const back = withLabel(() => openCourse(), 'Today'), S = cstate(b.id);
    if (b.kind === 'step') return runStep(b.ch, b.step, back);
    if (b.kind === 'game') { S.base = Date.now(); save(); ACTIVE = null; close(); return; }
    if (b.kind === 'threat') { PATH = null; RETURN = back; return startThreat(); }
    if (b.kind === 'blunder') { PATH = null; RETURN = back; return startBlunder(); }
    if (b.kind === 'speed') { startSpeed(b.theme, NAME[b.theme] || b.theme); RETURN = back; return; }
    if (b.kind === 'review' && reviewDue().length) { openReview(); ACTIVE = b; RETURN = back; return; }
    PATH = { course: b.id, themes: b.themes, lo: b.lo, hi: b.hi, step: 'course', exam: b.kind === 'exam', count: b.n, label: b.title };
    RETURN = back; hub.hidden = true; screen = 'puzzle'; void startPuzzle();
  }
  /* course puzzle results: progress toward the block, or the test streak */
  function coursePuzzleResult(clean, noHints, row) {
    const S = cstate(PATH.course), n = PATH.count, done = !!S.done;
    if (done) row.replaceChildren(btn('Done ✓ Back to today', 'primary tr-course-back', () => openCourse(), 'next'), btn('One more', 'quiet', () => void startPuzzle(), 'retry'));
    if (PATH.exam) return el('div', 'tr-say' + (done ? ' good' : ''), done ? 'Test passed!' : (clean && noHints ? 'In a row: ' : 'Streak reset — no misses or hints in a test: ') + (S.streak || 0) + '/' + n);
    return el('div', 'tr-say' + (done ? ' good' : ''), done ? 'Block complete!' : (clean ? 'Today: ' : 'Solve it to count it: ') + Math.min(S.n || 0, n) + '/' + n);
  }

  function courseCard() {
    const cd = courseDay();
    const c = btn('', 'tr-path-card tr-course-card', () => openCourse());
    c.innerHTML = '<b></b><em class="tr-cc-day"></em><span class="tr-path-sub"></span><span class="tr-path-bar"><i></i></span>';
    if (cd >= DAYS.length) {
      c.querySelector('em').textContent = COURSE_LEN + ' of ' + COURSE_LEN + ' days'; c.querySelector('b').textContent = 'Course complete'; c.querySelector('.tr-path-sub').textContent = 'Everything is open. Keep sharp with the drills below.';
      c.querySelector('.tr-path-bar i').style.width = '100%'; return c;
    }
    const pl = dayPlan(cd), morning = !sessionDone(pl.morning), list = morning ? pl.morning : pl.evening, nb = list.find((b) => !blockDone(b));
    const all = pl.morning.concat(pl.evening), done = all.filter(blockDone).length;
    const em = c.querySelector('em'); em.append(el('b', '', 'Day ' + (cd + 1)), el('small', '', 'of ' + DAYS.length));
    const two = !pl.test && pl.title.includes(' + ') ? pl.title.split(' + ') : null;
    c.querySelector('b').textContent = (morning ? 'Morning: ' : 'Evening: ') + (two ? two[morning ? 0 : 1] : pl.title);
    c.querySelector('.tr-path-sub').textContent = 'Next: ' + nb.title + ' · ' + done + ' of ' + all.length + ' done today';
    c.querySelector('.tr-path-bar i').style.width = Math.round(done / all.length * 100) + '%';
    return c;
  }
  function openCourse(view) {
    session++; screen = 'course'; PATH = null; ACTIVE = null; RETURN = null; RV = null; top.hidden = true; panel.hidden = true; B().onMove(null); B().onTap(null); mark({});
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const cd = courseDay(), d = Math.min(view ?? cd, DAYS.length - 1), D = DAYS[d], pl = dayPlan(d);
    hub.append(subHead(COURSE_LEN + '-day course', openHub, 'Training'));
    hub.append(el('p', 'tr-note', cd >= DAYS.length ? 'Course complete — every chapter, lesson and challenge is open.' : 'One topic a day: learn it in the morning, make it stick in the evening. Finish a day to open the next one.'));
    /* today */
    const hero = el('div', 'tr-course-hero');
    const daysDone = Math.min(cd, DAYS.length);
    hero.append(el('span', 'tr-label', 'Day ' + (d + 1) + ' of ' + DAYS.length + ' · Unit ' + (D.unit + 1) + ': ' + UNITS[D.unit].title), el('b', '', pl.title),
      el('span', 'tr-course-sub', d < cd ? 'Finished ✓' : d === cd ? (pl.test ? (D.topic === 'final' ? 'Show what you learned in the whole course.' : 'Show what you learned in this unit.') : pl.blurb) : 'Locked'));
    const bar = el('span', 'tr-path-bar'); const bi = el('i'); bi.style.width = Math.round(daysDone / DAYS.length * 100) + '%'; bar.append(bi);
    hero.append(bar, el('span', 'tr-course-sub', daysDone + ' of ' + DAYS.length + ' days finished'));
    hub.append(hero);
    let first = null;
    const names = pl.stop ? ['Morning · the attack', 'Evening · how to stop it'] : pl.ch && pl.title.includes(' + ') ? ['Morning · ' + pl.ch.title, 'Evening · ' + pl.title.split(' + ')[1]] : ['Morning · learn it', 'Evening · make it stick'];
    for (const [label, list, open] of [[names[0], pl.morning, d <= cd], [names[1], pl.evening, d <= cd && sessionDone(pl.morning)]]) {
      const sec = el('div', 'tr-course-session');
      const mins = list.reduce((a, b) => a + b.min, 0);
      const h = el('div', 'tr-course-sec'); const em = el('em', '', sessionDone(list) ? 'Done ✓' : open ? minsLabel(mins) : ' after the morning'); if (!open && !sessionDone(list)) em.insertAdjacentHTML('afterbegin', LOCK_SM); h.append(el('span', '', label), em);
      sec.append(h);
      let lockRest = !open;
      list.forEach((b, i) => {
        const done = blockDone(b), S = cstate(b.id), locked = lockRest && !done, isNext = !done && !locked && !first;
        if (!done && !locked && !first) first = b;
        if (!done) lockRest = true;
        const row = btn('', 'tr-step tr-course-row' + (done ? ' done' : '') + (isNext ? ' next' : '') + (locked ? ' locked' : ''), () => { if (!locked) startBlock(b); });
        row.innerHTML = '<span class="tr-step-num"></span><span class="tr-card-text"><b></b><span></span></span><span class="tr-course-prog"></span>';
        { const sn = row.querySelector('.tr-step-num'); if (locked && !done) { sn.classList.add('lock'); sn.innerHTML = LOCK_SVG; } else sn.textContent = done ? '✓' : String(i + 1); }
        row.querySelector('b').textContent = b.title;
        row.querySelector('.tr-card-text span').textContent = b.sub + ' · ~' + b.min + ' min';
        const prog = b.kind === 'exam' ? (S.streak || 0) + '/' + b.n : (b.kind === 'puzzles' || b.kind === 'review' || b.kind === 'threat' || b.kind === 'blunder') && !done && S.n ? Math.min(S.n, b.n) + '/' + b.n : '';
        row.querySelector('.tr-course-prog').textContent = prog;
        if (locked) row.setAttribute('aria-disabled', 'true');
        sec.append(row);
      });
      hub.append(sec);
    }
    const act = el('div', 'tr-actions tr-chap-actions');
    if (first) act.append(btn('Start: ' + first.title, 'primary', () => startBlock(first), 'play'));
    else if (d < cd && cd < DAYS.length) act.append(btn('Go to day ' + (cd + 1), 'primary', () => openCourse(cd), 'next'));
    hub.append(act);
    /* every day, by unit */
    const map = el('div', 'tr-course-map');
    UNITS.forEach((u, ui) => {
      map.append(el('div', 'tr-group', 'Unit ' + (ui + 1) + ' · ' + u.title));
      const grid = el('div', 'tr-course-days');
      DAYS.forEach((x, i) => {
        if (x.unit !== ui) return;
        const name = x.topic === 'final' ? 'Final test' : x.topic === 'test' ? 'Unit test' : x.topics.map((t) => CHAPTERS.find((c) => c.id === t)?.title).join(' + ');
        const st = i < cd ? 'done' : i === cd ? 'now' : 'locked';
        const b = btn('', 'tr-course-day ' + st + (i === d ? ' on' : ''), () => { if (st !== 'locked') openCourse(i); });
        b.innerHTML = '<small></small><b></b>';
        b.querySelector('small').textContent = (st === 'done' ? '✓ ' : st === 'locked' ? ' ' : '') + 'Day ' + (i + 1); if (st === 'locked') b.querySelector('small').insertAdjacentHTML('afterbegin', LOCK_SM);
        b.querySelector('b').textContent = name;
        if (st === 'locked') b.setAttribute('aria-disabled', 'true');
        grid.append(b);
      });
      map.append(grid);
    });
    /* each unit's strip starts on today's day (or the one shown) */
    requestAnimationFrame(() => { for (const g of map.querySelectorAll('.tr-course-days')) { const c = g.querySelector('.on') || g.querySelector('.now'); if (c) g.scrollLeft = Math.max(0, c.offsetLeft - g.offsetLeft - 8); } });
    hub.append(el('div', 'tr-section', 'All ' + COURSE_LEN + ' days'), map, btn('All chapters ›', 'tr-link', () => openPath()));
    hub.hidden = false; hub.scrollTop = 0;
  }
  const fromGames = (ch) => { try { const f = styleFocus(); return !!(f && f.ch === ch); } catch { return false; } };
  function stepLabel(ch, step) {
    const s = ch[step];
    if (s.drill) return (s.drill === 'threat' ? 'Spot the threat: ' + s.count + ' positions' : 'Blunder check: ' + s.count + ' in a row');
    if (s.lesson) return 'Lesson: ' + (lessonById(s.lesson)?.title || 'Lesson');
    if (s.challenge) return 'Challenge: ' + (challengeById(s.challenge)?.title || 'Challenge');
    if (step === 'learn') return 'The idea';
    const name = NAME[s.theme] || s.theme;
    return step === 'practice' ? 'Solve ' + s.count + ' ' + name.toLowerCase() + ' puzzles' : 'Solve ' + s.count + ' in a row, no hints';
  }
  function stepSub(ch, step) {
    const s = ch[step], st = pathState(ch);
    if (stepDone(ch, step)) return 'Done';
    if (s.lesson) return P.lessons[s.lesson]?.stage ? 'In progress' : 'Concept, demo, guided, mastery';
    if (s.challenge) return (P.challenges[s.challenge]?.attempts ? 'Not won yet' : 'Win it once') + ' · against a defending computer';
    if (step === 'learn') return ch.learn.demo ? 'A short read, then ' + (['an example', 'two examples', 'three examples'][ch.learn.demo.length - 1] || ch.learn.demo.length + ' examples') + ' on the board' : 'A short read: what to look for';
    if (s.drill) return step === 'practice' ? (st.practice || 0) + ' of ' + s.count + ' stopped without help' : (st.streak || 0) + ' of ' + s.count + ' in a row · no help';
    if (step === 'practice') return (st.practice || 0) + ' of ' + s.count + ' solved without a miss';
    return (st.streak || 0) + ' of ' + s.count + ' in a row · harder puzzles';
  }
  function pathPill() {
    const st = pathState(PATH.ch), s = PATH.ch[PATH.step];
    return PATH.step === 'practice' ? Math.min(st.practice || 0, s.count) + '/' + s.count : Math.min(st.streak || 0, s.count) + '/' + s.count + ' in a row';
  }
  /* after a path puzzle: count it, and offer the next step when this one is done */
  function pathPuzzleResult(clean, noHints, row) {
    if (PATH.daily) return dailyResult(row);
    if (PATH.course) return coursePuzzleResult(clean, noHints, row);
    if (PATH.speedFix) { row.replaceChildren(speedFixBtn(), btn('Retry', 'quiet', () => void startPuzzle(true), 'retry')); return null; }
    if (PATH.review) {
      const ok = clean && noHints && !PZ.retry; if (!PZ.retry) reviewResult(PATH.item, ok);
      row.replaceChildren(btn('Next card', 'primary', reviewNext, 'next'));
      return el('div', 'tr-say ' + (ok ? 'good' : ''), ok ? reviewNote(PATH.item) : 'Not clean yet — it comes back tomorrow.');
    }
    const ch = PATH.ch, st = pathState(ch), s = ch[PATH.step];
    if (PZ.retry) return el('div', 'tr-say', 'Retries are for practice and don’t change your chapter progress.');
    let done = false;
    if (PATH.step === 'practice') { if (clean) st.practice = (st.practice || 0) + 1; done = st.practice >= s.count; }
    else { if (clean && noHints) st.streak = (st.streak || 0) + 1; else st.streak = 0; if (st.streak >= s.count) { st.prove = true; done = true; } }
    save();
    const note = el('div', 'tr-say ' + (done ? 'good' : ''), done ? (PATH.step === 'practice' ? 'Practice complete! ' : 'Proven! ') + (chapterDone(ch) ? 'Chapter finished.' : 'Next step is open.')
      : PATH.step === 'practice' ? (clean ? 'Counts toward the chapter: ' : 'Solve it without a miss to count it: ') + Math.min(st.practice || 0, s.count) + '/' + s.count
      : (clean && noHints ? 'In a row: ' : 'Streak reset — no misses or hints here: ') + (st.streak || 0) + '/' + s.count);
    if (done && ACTIVE) { row.replaceChildren(btn('Done ✓ Back to today', 'primary tr-course-back', () => openCourse(), 'next'), btn('One more', 'quiet', () => void startPuzzle(), 'retry')); }
    else if (done) { row.replaceChildren(btn(chapterDone(ch) ? 'Back to the path' : 'Back to chapter', 'primary', chapterDone(ch) ? openPath : () => openChapter(ch), 'next'), btn('One more', 'quiet', () => void startPuzzle(), 'retry')); }
    return note;
  }
  /* ---- daily puzzle: one a day from the chapter you're on, with a streak ---- */
  const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
  function dailyState() {
    const D = P.daily || (P.daily = { day: '', done: false, streak: 0, best: 0, last: '' });
    const today = dayKey();
    if (D.day !== today) { D.day = today; D.done = false; }
    if (D.last && D.last !== today && D.last !== yesterday()) D.streak = 0;   /* missed a day: the flame goes out */
    return D;
  }
  function dailyTheme() {
    const rec = recommended() || CHAPTERS[CHAPTERS.length - 1];
    const s = rec.practice.theme && !rec.practice.drill ? rec.practice : rec.prove.theme && !rec.prove.drill ? rec.prove : rec.practice.drill ? { theme: [].concat(rec.practice.theme)[0], lo: 600, hi: 1400 } : null;
    return s ? { theme: s.theme, lo: s.lo, hi: s.hi, label: rec.title } : { theme: 'mateIn2', lo: 900, hi: 1600, label: rec.title };
  }
  /* today's puzzle lives in the rating card: one tap on Play */
  function dailyPlay() {
    const D = dailyState(), w = el('div', 'tr-hero-daily' + (D.done ? ' done' : ''));
    const b = btn(D.done ? '✓ Done' : 'Play', 'tr-hero-play', () => (D.done ? null : startDaily()));
    if (D.done) b.disabled = true;
    b.setAttribute('aria-label', D.done ? 'Daily puzzle done' : 'Play the daily puzzle');
    w.append(b);
    return w;
  }
  function startDaily() {
    const t = dailyTheme();
    RETURN = withLabel(() => openHub(), 'Training');
    PATH = { daily: true, theme: t.theme, lo: t.lo, hi: t.hi, step: 'daily' };
    hub.hidden = true; screen = 'puzzle'; void startPuzzle();
  }
  function dailyResult(row) {
    const D = dailyState(), today = dayKey();
    if (!D.done) { D.streak = D.last === yesterday() ? (D.streak || 0) + 1 : 1; D.best = Math.max(D.best || 0, D.streak); D.last = today; D.done = true; save(); }
    row.replaceChildren(btn('Back to Training', 'primary', () => openHub(), 'next'), btn('Keep going', 'quiet', () => { PATH = null; RETURN = null; void startPuzzle(); }, 'retry'));
    return el('div', 'tr-say good', '🔥 ' + D.streak + (D.streak === 1 ? ' day' : ' days') + ' in a row' + (D.streak > 1 && D.streak === D.best ? ' — your best yet!' : '') + ' See you tomorrow.');
  }
  /* Your path filter: which kind of chapter each one is */
  let PATH_FILTER = 'all';
  const CHAPTER_KIND = { c1: 'mates', c4: 'mates', c6: 'mates', c7: 'mates', c8: 'mates', c15: 'mates', c16: 'mates', c11: 'endgames', c12: 'endgames', e1: 'endgames', c14: 'defense', o4: 'defense', o1: 'openings', o2: 'openings', o3: 'openings' };
  const chapterKind = (ch) => (ch.defend ? 'defense' : CHAPTER_KIND[ch.id] || 'tactics');
  /* chapter page: what you can do once the chapter is finished */
  const CHAPTER_GOAL = {
    c1: 'Tell check, mate and stalemate apart, and spot a mate in one.', c2: 'Never miss a free piece — and take it safely.',
    d1: 'Check what your opponent can take before every move.', c3: 'Find a move that attacks two things at once.',
    c4: 'Checkmate with king and queen against a lone king.', c5: 'Freeze a piece in front of a bigger one, and win it.',
    c6: 'Mate a king trapped behind its own pawns.', d2: 'See a back-rank mate coming and give your king air in time.',
    c7: 'Mate with one rook, and with two rooks using the ladder.', c8: 'Find the forcing first move that leads to mate.',
    d4: 'Find the defense when your king is in danger.', c9: 'Line up a king or queen with the piece behind it, and win that piece.',
    d3: 'Notice a fork or pin before it lands on you.', c10: 'Move one piece to unleash an attack from the piece behind it.',
    c11: 'Use the opposition and the square rule in king and pawn endings.', c12: 'Win king and pawn endings with key squares.',
    c13: 'Lure a defender away, or give material to break through.', c14: 'Hold a worse position with the best defensive move.',
    c15: 'Keep forcing with checks until mate in three or more.', c16: 'Mate with two bishops, and with bishop and knight.',
    o1: 'Start every game well: center pawn, pieces out, castled by move 10.', o2: 'Use an early attack on f2/f7 — and stop one against you.',
    o3: 'Spot a piece with no escape squares and win it.', m1: 'Count attackers and defenders, open lines, and break through to the king.',
    e1: 'Win a rook ending by building a bridge for your king.', e2: 'Hold a rook ending a pawn down with the third-rank defense.',
    o4: 'Shut down an early attack on f7 and come out ahead in development.', e3: 'Stop a passed pawn with your king or by blocking it.',
  };
  function openPath() {
    session++; screen = 'path'; PATH = null; RETURN = null; top.hidden = true; panel.hidden = true; B().onMove(null); mark({});
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const rec = recommended(), cd = courseDay();
    hub.append(subHead('Your path', openHub), el('p', 'tr-note', 'Each chapter: learn the idea, practice it, then prove it. Chapters open as the course reaches them. 🛡 marks defense.'));
    const seg = el('div', 'tr-seg tr-path-seg');
    for (const [v, label] of [['all', 'All'], ['openings', 'Openings'], ['tactics', 'Tactics'], ['mates', 'Mates'], ['endgames', 'Endings'], ['defense', 'Defense']])
      seg.append(btn(label, PATH_FILTER === v ? 'on' : '', () => { PATH_FILTER = v; openPath(); }));
    hub.append(seg);
    const list = el('div', 'tr-path-list');
    CHAPTERS.forEach((ch, i) => {
      if (PATH_FILTER !== 'all' && chapterKind(ch) !== PATH_FILTER) return;
      const open = chapterOpen(ch, cd);
      const b = btn('', 'tr-chap' + (chapterDone(ch) ? ' done' : '') + (ch === rec ? ' next' : '') + (open ? '' : ' locked'), () => (open ? openChapter(ch) : openCourse()));
      b.innerHTML = '<span class="tr-chap-num"></span><span class="tr-card-text"><b></b><span></span></span><span class="tr-dots"><i></i><i></i><i></i></span>';
      const cn = b.querySelector('.tr-chap-num');
      if (chapterDone(ch)) cn.textContent = '✓'; else if (!open) { cn.classList.add('lock'); cn.innerHTML = LOCK_SVG; } else if (TOPIC_DAY[ch.id] != null) { cn.classList.add('day'); cn.append(el('small', '', 'Day'), String(TOPIC_DAY[ch.id] + 1)); } else cn.textContent = '+';
      b.querySelector('b').textContent = (ch.defend ? '🛡 ' : '') + ch.title;
      b.querySelector('.tr-card-text span').textContent = !open ? opensOn(TOPIC_DAY[ch.id]) : ch === rec ? (fromGames(ch) ? 'Recommended from your games · ' : 'Recommended next · ') + ch.blurb : ch.blurb;
      b.querySelectorAll('.tr-dots i').forEach((d, k) => d.classList.toggle('on', stepDone(ch, STEPS[k])));
      list.append(b);
    });
    hub.append(list); hub.hidden = false;
    if (PATH_FILTER === 'all') hub.querySelector('.tr-chap.next')?.scrollIntoView({ block: 'center' });
  }
  function openChapter(ch) {
    if (!chapterOpen(ch)) return openCourse();
    session++; screen = 'chapter'; PATH = null; RETURN = () => openChapter(ch); top.hidden = true; panel.hidden = true; B().onMove(null); mark({});
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const nx = nextStep(ch);
    hub.append(subHead(ch.title, openPath, 'Path'), el('p', 'tr-note', (TOPIC_DAY[ch.id] != null ? 'Day ' + (TOPIC_DAY[ch.id] + 1) + ' of the course' : 'After the course') + ' · ' + ch.blurb));
    const list = el('div', 'tr-steps');
    STEPS.forEach((k, j) => {
      const b = btn('', 'tr-step' + (stepDone(ch, k) ? ' done' : '') + (k === nx ? ' next' : ''), () => runStep(ch, k));
      b.innerHTML = '<span class="tr-step-num"></span><span class="tr-card-text"><small></small><b></b><span></span></span><span class="tr-chev" aria-hidden="true">›</span>';
      b.querySelector('.tr-step-num').textContent = stepDone(ch, k) ? '✓' : String(j + 1);
      b.querySelector('small').textContent = ['Learn', 'Practice', 'Prove it'][j];
      b.querySelector('b').textContent = stepLabel(ch, k);
      b.querySelector('.tr-card-text span').textContent = stepSub(ch, k);
      list.append(b);
    });
    hub.append(list);
    if (CHAPTER_GOAL[ch.id]) { const g = el('div', 'tr-chap-goal'); g.append(el('span', 'tr-label', 'After this chapter'), el('p', '', CHAPTER_GOAL[ch.id])); hub.append(g); }
    if (!nx) hub.append(el('div', 'tr-chap-done', '★ Chapter complete'));
    const row = el('div', 'tr-actions tr-chap-actions');
    if (nx) row.append(btn('Start: ' + ['Learn', 'Practice', 'Prove it'][STEPS.indexOf(nx)], 'primary', () => runStep(ch, nx), 'play'));
    else { const nc = recommended(); row.append(btn(nc ? 'Next chapter: ' + nc.title : 'Back to the path', 'primary', () => (nc ? openChapter(nc) : openPath()), 'next')); }
    hub.append(row); hub.hidden = false; hub.scrollTop = 0;
  }
  let LEARN_BACK = null;
  function runStep(ch, step, ret = null) {
    const s = ch[step];
    RETURN = ret || (() => openChapter(ch));
    if (s.lesson) { const l = lessonById(s.lesson); if (l) { PATH = null; return startLesson(l); } }
    if (s.challenge) { const c = challengeById(s.challenge); if (c) { PATH = null; return void startChallenge(c, P.settings.mode === 'guided' ? 'practice' : undefined); } }
    if (step === 'learn') { LEARN_BACK = RETURN; return openLearn(ch); }
    if (step === 'prove') pathState(ch).streak = 0;
    if (s.drill) { PATH = { ch, step, drill: s.drill, theme: s.theme, count: s.count }; hub.hidden = true; return void (s.drill === 'threat' ? startThreat() : startBlunder()); }
    PATH = { ch, step, theme: s.theme, lo: s.lo, hi: s.hi, count: s.count };
    hub.hidden = true; screen = 'puzzle'; void startPuzzle();
  }
  function openLearn(ch) {
    session++; screen = 'learn'; top.hidden = true; panel.hidden = true; B().onMove(null);
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const back = LEARN_BACK || (() => openChapter(ch));
    hub.append(subHead('The idea', back, back.label || ch.title));
    /* iOS reading layout: the chapter and a short meta line, the text in one inset card, then what to look for as a list */
    const words = ch.learn.text.join(' ').split(/\s+/).length, nd = ch.learn.demo ? ch.learn.demo.length : 0;
    const head = el('div', 'tr-idea-head');
    head.append(el('h3', '', ch.title), el('span', '', Math.max(1, Math.round(words / 200)) + ' min read' + (nd ? ' · then ' + (nd === 1 ? 'an example' : nd + ' examples') + ' on the board' : '')));
    const card = el('div', 'tr-learn tr-idea');
    ch.learn.text.forEach((t, i) => card.append(el('p', i ? '' : 'lead', t)));
    hub.append(head, card);
    if (ch.learn.look) {
      hub.append(el('div', 'tr-section tr-idea-sec', 'What to look for'));
      const ul = el('ul', 'tr-idea-look');
      for (const t of ch.learn.look) { const li = el('li'); li.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="m6 10.3 2.6 2.6L14 7.5"/></svg>'; li.append(el('span', '', t)); ul.append(li); }
      hub.append(ul);
    }
    const row = el('div', 'tr-actions tr-chap-actions');
    const go = () => { pathState(ch).learn = true; save(); runStep(ch, 'practice', LEARN_BACK && LEARN_BACK.label === 'Today' ? LEARN_BACK : null); };
    if (ch.learn.demo) { row.classList.add('tr-stack'); row.append(btn('See it on the board', 'primary', () => openLearnDemo(ch), 'play'), btn('Start practice', 'tinted', go, 'next')); }
    else row.append(btn('Start practice', 'primary', go, 'play'));
    row.classList.add('tr-idea-act');
    hub.append(row); hub.hidden = false; hub.scrollTop = 0;
  }
  /* the chapter's worked examples on the board: each tap plays the next step and says what it shows */
  async function openLearnDemo(ch, ex = 0, st = 0) {
    const my = ++session, demo = ch.learn.demo, D = demo[ex], step = D.steps[st];
    const last = ex === demo.length - 1 && st === D.steps.length - 1;
    screen = 'learn'; hub.hidden = true; B().onMove(null); B().onTap(null);
    RETURN = withLabel(() => openLearn(ch), 'The idea');
    setTop(ch.title, el('span', 'tr-chip dim', 'Example ' + (ex + 1) + '/' + demo.length));
    const go = () => { pathState(ch).learn = true; save(); runStep(ch, 'practice', LEARN_BACK && LEARN_BACK.label === 'Today' ? LEARN_BACK : null); };
    const next = () => (st + 1 < D.steps.length ? openLearnDemo(ch, ex, st + 1) : openLearnDemo(ch, ex + 1, 0));
    const buttons = last ? [btn('Start practice', 'primary', go, 'play'), btn('Watch again', 'quiet', () => openLearnDemo(ch), 'retry')] : [btn('Next', 'primary', next, 'next')];
    const msg = lessonPanel(D.title, buttons, '');
    buttons.forEach((b) => { b.disabled = true; });
    /* start from the position this step begins in (no flash when it is already on the board) */
    const C = B().Chess, c = new C(D.fen);
    for (let k = 0; k < st; k++) for (const u of D.steps[k].moves || []) c.move(mvOf(u));
    if (B().fen() !== c.fen() || st === 0) { B().setup({ fen: c.fen(), side: 'w', opponent: 'Example' }); }
    B().busy(true); mark({});
    if (st === 0) await sleep(350);
    for (const u of step.moves || []) {
      if (my !== session) return;
      mark({ arrows: [[u.slice(0, 2), u.slice(2, 4)]], noLegend: true }); await sleep(550); if (my !== session) return;
      B().play(u); await sleep(420);
    }
    if (my !== session) return;
    mark({ rings: step.rings || [], ringColor: '#ffd60a', noLegend: true });
    say(msg, step.say);
    buttons.forEach((b) => { b.disabled = false; });
  }

  /* ================================================================== sharpen: review, drills, speed, style */
  const mvOf = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
  const secs = (ms) => (ms / 1000).toFixed(1) + ' s';
  const backHead = (title, fn, label) => subHead(title, fn, label);
  const withLabel = (fn, label) => { fn.label = label; return fn; };
  const backName = () => (RETURN && RETURN.label === 'Today' ? 'Back to today' : 'Back to chapter');
  function choice(label, cls, fn) { const b = btn(label, 'tr-choice ' + (cls || ''), fn); return b; }

  /* ---------------- mistakes come back: 1 day, then 3, then 7; right three times = learned ---------------- */
  const GAPS = [1, 3, 7];
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dayKey(d); };
  const packP = (p) => ({ id: p.id, fen: p.fen, moves: Array.isArray(p.moves) ? p.moves.join(' ') : p.moves, rating: p.rating, themes: p.themes, ...(p.cand ? { cand: p.cand, unsafe: !!p.unsafe } : {}) });
  const unpackP = (d) => ({ ...d, moves: String(d.moves).split(' ') });
  function reviewAdd(kind, data, id) {
    const R = P.review || (P.review = []);
    const key = kind + ':' + (id || data.id);
    const ex = R.find((x) => x.key === key);
    if (ex) { ex.box = 0; ex.due = addDays(1); ex.miss = (ex.miss || 0) + 1; }
    else R.push({ key, kind, data: kind === 'game' ? data : packP(data), box: 0, due: addDays(1), miss: 1, at: Date.now() });
    if (R.length > 160) R.splice(0, R.length - 160);
    save();
  }
  const reviewDue = () => { const t = dayKey(); return (P.review || []).filter((x) => x.due <= t); };
  function reviewResult(item, ok) {
    if (!item || item.seen === dayKey() + (RV ? RV.id : '')) return;
    item.seen = dayKey() + (RV ? RV.id : '');
    if (ok) { item.box = (item.box || 0) + 1; if (item.box >= GAPS.length) { P.review = (P.review || []).filter((x) => x !== item); P.learned = (P.learned || 0) + 1; item.learned = true; } else item.due = addDays(GAPS[item.box]); }
    else { item.box = 0; item.due = addDays(1); item.miss = (item.miss || 0) + 1; }
    if (RV) { if (ok) RV.ok++; else RV.miss++; }
    save();
  }
  const reviewNote = (item) => (item.learned ? 'Learned — this one won\'t come back.' : 'Got it. Back in ' + GAPS[item.box] + (GAPS[item.box] === 1 ? ' day' : ' days') + ' to make sure.');
  let RV = null;
  function openReview() {
    session++; screen = 'review'; PATH = null; RETURN = null; RV = null; top.hidden = true; panel.hidden = true; B().onMove(null); B().onTap(null); mark({});
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    const due = reviewDue(), all = P.review || [], soon = all.filter((x) => x.due === addDays(1)).length;
    hub.append(backHead('Review', openHub), el('p', 'tr-note', 'Everything you miss comes back: the next day, then after 3 days, then after a week. Get it right three times in a row and it counts as learned.'));
    const mini = el('div', 'tr-mini');
    const m = (v, l) => { const d = el('div'); d.append(el('b', '', String(v)), el('span', '', l)); mini.append(d); };
    m(due.length, 'Due now'); m(soon, 'Tomorrow'); m(all.length, 'In the deck'); m(P.learned || 0, 'Learned');
    hub.append(mini);
    const kinds = { puzzle: 'Puzzles', threat: 'Spot the threat', blunder: 'Blunder checks', game: 'From your games' };
    mini.classList.add('tr-rv-mini');
    const list = el('div', 'tr-list tr-rv-list');
    for (const [k, label] of Object.entries(kinds)) {
      const n = due.filter((x) => x.kind === k).length, tot = all.filter((x) => x.kind === k).length;
      if (!tot) continue;
      const row = el('div', 'tr-saved-row tr-rv-row');
      const r = el('div', 'tr-item static tr-rv-go'); r.innerHTML = '<span class="tr-card-text"><b></b><span></span></span><span class="tr-badge"></span>';
      r.querySelector('b').textContent = label; r.querySelector('.tr-card-text span').textContent = tot + ' in the deck'; r.querySelector('.tr-badge').textContent = n ? n + ' due' : '';
      const under = el('div', 'tr-swipe-under'); under.append(el('span', 'tr-swipe-send', ''), el('span', 'tr-swipe-del', 'Remove 🗑'));
      row.append(under, r); list.append(row);
      swipeRow(row, r, { canSend: false, onDelete: () => reviewRemove(row, k, label, tot) });
      if (k === 'game') { r.classList.remove('static'); r.setAttribute('role', 'button'); r.tabIndex = 0; r.addEventListener('click', openGameCards); r.querySelector('.tr-card-text span').textContent = tot + ' in the deck · tap to see them or disagree'; }
    }
    if (list.childNodes.length) hub.append(list, el('p', 'tr-about-foot tr-rv-foot', 'Swipe a row left to remove those cards from your review.'));
    else hub.append(el('div', 'tr-empty', 'Nothing here yet. Puzzles, drills and game moves you miss will land here automatically.'));
    const row = el('div', 'tr-actions tr-chap-actions');
    const go = btn(due.length ? 'Start review · ' + Math.min(due.length, 15) : 'Nothing due today', 'primary', () => startReview(), 'play'); go.disabled = !due.length;
    row.append(go); hub.append(row); hub.hidden = false; hub.scrollTop = 0;
  }
  /* swipe-left on a Review row: those cards leave the deck (with a few seconds to undo) */
  function reviewRemove(row, kind, label, tot) {
    row.dataset.busy = '1'; row.replaceChildren();
    const bar = el('div', 'tr-swipe-undo'); bar.append(el('span', '', 'Removed ' + label + ' · ' + tot + ' card' + (tot === 1 ? '' : 's')));
    let undone = false;
    bar.append(btn('Undo', 'tr-chip', () => { undone = true; openReview(); }));
    row.append(bar);
    setTimeout(() => {
      if (undone) return;
      P.review = (P.review || []).filter((x) => x.kind !== kind); save();
      if (screen === 'review' && hub.contains(row)) openReview();
    }, 3500);
  }
  function startReview() {
    const due = reviewDue().sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : (b.miss || 0) - (a.miss || 0))).slice(0, 15);
    if (!due.length) return openReview();
    RV = { id: Date.now().toString(36), items: due, i: -1, ok: 0, miss: 0 };
    reviewNext();
  }
  function reviewNext() {
    if (!RV) return openReview();
    RV.i++; B().onTap(null); B().onMove(null); mark({});
    if (RV.i >= RV.items.length) return reviewDone();
    const item = RV.items[RV.i];
    RETURN = withLabel(() => openReview(), 'Review'); hub.hidden = true;
    if (item.kind === 'puzzle') { PATH = { review: true, item }; screen = 'puzzle'; return void startPuzzle(); }
    PATH = null;
    if (item.kind === 'threat') return void startThreat({ review: item });
    if (item.kind === 'blunder') return void startBlunder({ review: item });
    return void startGameCard(item);
  }
  function reviewDone() {
    const r = RV; RV = null; PATH = null; RETURN = null; B().busy(true);
    setTop('Review', el('span', 'tr-chip dim', 'Done'));
    const msg = lessonPanel('Review done', ACTIVE ? [btn('Back to today', 'primary', () => openCourse(), 'next')] : [btn('Back to Training', 'primary', openHub, 'next'), btn('Review page', 'quiet', openReview)]);
    say(msg, r.ok + ' right, ' + r.miss + ' to see again.' + (reviewDue().length ? ' ' + reviewDue().length + ' more are due.' : ' Come back tomorrow for the next ones.'), r.miss ? '' : 'good');
  }

  /* ---------------- a position from your own game: find the move you missed ---------------- */
  async function startGameCard(item) {
    const my = ++session; screen = 'drill';
    const d = item.data, C = B().Chess; let c0; try { c0 = new C(d.fen); } catch { reviewResult(item, true); return reviewNext(); }
    const side = c0.turn(), playedSan = sanOf(d.fen, d.played);
    setTop('From your game', el('span', 'tr-chip dim', (RV ? RV.i + 1 : 1) + '/' + (RV ? RV.items.length : 1)));
    B().setup({ fen: d.fen, side, opponent: 'Your game' }); B().busy(false); mark({});
    let misses = 0, hints = 0;
    const msg = lessonPanel('Move ' + Math.ceil(d.ply / 2) + ' of your game', [
      btn('Hint', 'hint', () => { hints++; mark(hints === 1 ? { lift: d.best.slice(0, 2) } : { lift: d.best.slice(0, 2), arrows: [[d.best.slice(0, 2), d.best.slice(2, 4)]] }); say(msg, hints === 1 ? 'Hint: move the highlighted piece.' : 'Hint: play the move the arrow shows.'); }, 'hint'),
      btn('I disagree', 'quiet', () => disagree(item, () => startGameCard(item)), 'flag'),
      btn('Next card', 'quiet', () => { reviewResult(item, false); reviewNext(); }, 'skip')],
      'In the game you played ' + playedSan + '. There was something much better. Find it.');
    B().onMove(async (uci) => {
      if (my !== session) return;
      B().busy(true); say(msg, 'Checking…');
      let ok = uci === d.best;
      if (!ok) { const a = await engine(d.fen, 5, 900, uci); if (my !== session) return; ok = !!(a && a.playedScore != null && a.bestScore != null && a.playedScore >= a.bestScore - 40 - tune().cp); }
      if (ok) {
        const clean = !misses && !hints; reviewResult(item, clean);
        say(msg, (uci === d.best ? 'Yes — ' + sanOf(d.fen, d.best) + '.' : 'That works too (' + sanOf(d.fen, d.best) + ' was the engine\'s choice).') + ' ' + (clean ? reviewNote(item) : 'It comes back tomorrow.'), 'good');
        mark({}); panel.querySelector('.tr-actions')?.replaceChildren(btn('Next card', 'primary', reviewNext, 'next'));
        return;
      }
      misses++;
      say(msg, uci === d.played ? 'That’s the move you played in the game. Look again — there’s something stronger.' : 'Not it. Look at checks, captures and threats first.', 'bad');
      await sleep(1500); if (my !== session) return; B().takeBack(1); B().busy(false);
    });
  }

  /* ---------------- disagree: tell the engine why your game move was fine; it looks deeper and learns ----------------
     P.tune = { minDrop: smallest flagged loss of winning chances (starts at 15%), cp: extra slack when checking a review
     answer, ok: { position: [moves you showed are fine] }, log: [what you said and what the engine found] } */
  const tune = () => P.tune || (P.tune = { minDrop: 15, cp: 0, ok: {}, log: [] });
  const posKey = (fen) => fen.split(' ').slice(0, 4).join(' ');
  const tunedAway = (m) => (m.drop != null && m.drop < tune().minDrop) || (tune().ok[posKey(m.fen)] || []).includes(m.played);
  const REASONS = [['safer', 'It’s safer'], ['plan', 'I had a plan'], ['wins', 'It wins too'], ['risky', 'The engine’s move looks risky'], ['other', 'Something else']];
  const daysUntil = (k) => Math.round((Date.parse(k) - Date.parse(dayKey())) / 864e5);
  function openGameCards() {
    session++; screen = 'review'; PATH = null; RV = null; top.hidden = true; panel.hidden = true; B().onMove(null); B().onTap(null); mark({});
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    hub.append(subHead('From your games', openReview, 'Review'), el('p', 'tr-note', 'Moves from your games where the engine found something better. Think your move was fine? Open it and tap I disagree: the engine looks deeper and, if you’re right, learns from it.'));
    const items = (P.review || []).filter((x) => x.kind === 'game');
    const list = el('div', 'tr-list');
    for (const it of items) {
      const d = it.data, n = daysUntil(it.due);
      const b = btn('', 'tr-item', () => openGameCard(it));
      b.innerHTML = '<span class="tr-card-text"><b></b><span></span></span><span class="tr-badge"></span>';
      b.querySelector('b').textContent = 'Move ' + Math.ceil(d.ply / 2) + ' · you played ' + sanOf(d.fen, d.played);
      b.querySelector('.tr-card-text span').textContent = 'Engine: ' + sanOf(d.fen, d.best) + (d.drop ? ' · cost ' + d.drop + '% of your winning chances' : '');
      b.querySelector('.tr-badge').textContent = n <= 0 ? 'Due' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days';
      list.append(b);
    }
    hub.append(items.length ? list : el('div', 'tr-empty', 'No game moves in your deck right now.'));
    const T = tune(), log = T.log || [];
    if (log.length || T.minDrop !== 15) {
      hub.append(el('div', 'tr-dis-sec', 'What the engine learned from you'));
      const box = el('div', 'tr-about');
      const head = el('div', 'tr-about-item'); head.append(el('b', '', T.minDrop > 15 ? 'Flags moves that cost ' + T.minDrop + '% or more' : 'Flags moves that cost 15% or more'),
        el('p', '', (T.minDrop > 15 ? 'Up from 15%, because you showed smaller slips were fine. ' : '') + Object.values(T.ok).reduce((a, x) => a + x.length, 0) + ' of your moves are remembered as fine and won’t be flagged again.'));
      box.append(head);
      for (const e of log.slice(-6).reverse()) {
        const r = el('div', 'tr-about-item');
        r.append(el('b', '', e.san + (e.upheld ? ' — you were right' : e.kept ? ' — engine still disagrees' : ' — removed anyway')),
          el('p', '', '“' + (e.text || (REASONS.find((x) => x[0] === e.reason) || [, ''])[1]) + '” · ' + (e.gap / 100).toFixed(1) + ' pawns apart on a deeper look'));
        box.append(r);
      }
      hub.append(box);
      const rs = el('div', 'tr-actions'); rs.append(btn('Forget what it learned', 'quiet', () => { P.tune = null; save(); openGameCards(); }, 'retry')); hub.append(rs);
    }
    hub.hidden = false; hub.scrollTop = 0;
  }
  function openGameCard(item) {
    session++; screen = 'drill'; hub.hidden = true; RV = null;
    const d = item.data, back = withLabel(() => openGameCards(), 'Your games'); RETURN = back;
    setTop('From your game', el('span', 'tr-chip dim', 'Move ' + Math.ceil(d.ply / 2)));
    B().setup({ fen: d.fen, side: new (B().Chess)(d.fen).turn(), opponent: 'Your game' }); B().busy(true);
    mark({ arrows: [[d.played.slice(0, 2), d.played.slice(2, 4)]] });
    lessonPanel('Move ' + Math.ceil(d.ply / 2) + ' of your game', [btn('Find the better move', 'primary', () => { RETURN = back; startGameCard(item); }, 'play'), btn('I disagree', 'quiet', () => disagree(item, () => openGameCard(item)), 'flag')],
      'You played ' + sanOf(d.fen, d.played) + ' (the arrow). The engine thinks there was something much better.');
  }
  function disagree(item, back) {
    const my = ++session, d = item.data; B().busy(true); B().onMove(null);
    B().setup({ fen: d.fen, side: new (B().Chess)(d.fen).turn(), opponent: 'Your game' }); B().busy(true);
    mark({ arrows: [[d.played.slice(0, 2), d.played.slice(2, 4)]] });
    setTop('I disagree', el('span', 'tr-chip dim', sanOf(d.fen, d.played)));
    panel.hidden = false; panel.replaceChildren(); panel.classList.add('tr-dis-panel');
    const head = el('div', 'tr-head2'); head.append(el('span', 'tr-turn lesson', '♔'), el('b', 'tr-h-title', 'Why was ' + sanOf(d.fen, d.played) + ' good?'));
    let reason = '';
    const seg = el('div', 'tr-seg tr-dis-seg');
    for (const [k, label] of REASONS) { const b = btn(label, '', () => { reason = k; seg.querySelectorAll('.tr-btn').forEach((x) => x.classList.toggle('on', x === b)); go.disabled = false; }); seg.append(b); }
    const ta = el('textarea', 'tr-dis-text'); ta.rows = 2; ta.maxLength = 200; ta.placeholder = 'Say more (optional): what were you going for?';
    ta.addEventListener('input', () => { if (ta.value.trim()) go.disabled = false; });
    const row = el('div', 'tr-actions');
    const go = btn('Check again', 'primary', () => void disagreeCheck(item, reason || 'other', ta.value.trim(), back, my), 'eye'); go.disabled = true;
    row.append(go, btn('Cancel', 'quiet', back, 'skip'));
    panel.append(head, el('div', 'tr-say', 'Pick a reason. The engine will look much deeper at both moves and show you what it finds.'), seg, ta, row);
  }
  /* a deep look at both moves: score, the line, and what it means in material */
  async function deepLook(fen, uci) {
    const SF = window.ChessStockfish;
    if (SF && SF.available()) {
      try {
        const best = await SF.search({ fen, ms: 2200 });
        const mine = uci === best.move ? best : await SF.search({ fen, ms: 2200, searchmoves: uci });
        return { best: best.move, bestScore: best.score, bestPv: (best.pv || best.move || '').split(' ').filter(Boolean), score: mine.score, pv: (mine.pv || uci).split(' ').filter(Boolean) };
      } catch { /* fall back */ }
    }
    const a = await jsEngine(fen, 5, 2500, uci);
    return a && { best: a.move, bestScore: a.bestScore, bestPv: [a.move], score: a.playedScore, pv: [uci] };
  }
  function lineWords(fen, pv, score) {
    const C = B().Chess, c = new C(fen), me = c.turn(), sans = [];
    const mat = () => { let m = 0; for (const r of c.board()) for (const q of r) if (q && q.type !== 'k') m += (q.color === me ? 1 : -1) * VAL[q.type]; return m; };
    const m0 = mat(); let dm = 0;
    /* the material count is read where the line settles: after the last move that wasn't a capture */
    for (const u of pv.slice(0, 8)) { let mv = null; try { mv = c.move(mvOf(u)); } catch { } if (!mv) break; sans.push(mv.san); if (!mv.captured) dm = mat() - m0; }
    const what = (v) => (v >= 9 ? 'a queen' : v >= 5 ? 'a rook' : v >= 3 ? 'a knight or bishop' : v === 1 ? 'a pawn' : v + ' pawns');
    if ((dm < 0 && score > -60) || (dm > 0 && score < 60)) dm = 0;   /* a short line can stop mid-trade; trust the score */
    const said = Math.abs(score) >= MATE - 1500 ? (score > 0 ? 'it leads to mate for you' : 'it runs into mate') : dm <= -1 ? 'you end up ' + what(-dm) + ' down' : dm >= 1 ? 'you come out ' + what(dm) + ' up' : 'material stays even';
    return { sans: sans.slice(0, 6), said, pawns: Math.abs(score) >= MATE - 1500 ? (score > 0 ? 'mate' : '−mate') : (score >= 0 ? '+' : '−') + Math.abs(score / 100).toFixed(1) };
  }
  async function disagreeCheck(item, reason, text, back, my) {
    if (my !== session) return;
    const d = item.data, T = tune();
    panel.querySelector('.tr-say').textContent = 'Taking a deeper look at both moves…'; panel.querySelectorAll('.tr-btn, textarea').forEach((x) => { x.disabled = true; });
    const a = await deepLook(d.fen, d.played);
    if (my !== session) return;
    if (!a || a.score == null || a.bestScore == null) { panel.querySelector('.tr-say').textContent = 'The engine couldn’t finish. Try again in a moment.'; panel.querySelectorAll('.tr-btn').forEach((x) => { x.disabled = false; }); return; }
    const gap = Math.max(0, a.bestScore - a.score), mineW = lineWords(d.fen, a.pv, a.score), bestW = lineWords(d.fen, a.bestPv, a.bestScore);
    const bestSan = sanOf(d.fen, a.best || d.best), mySan = sanOf(d.fen, d.played);
    const upheld = gap <= 60 + T.cp || (reason === 'wins' && a.score >= 300 && gap <= 200) || (reason === 'safer' && a.score >= 150 && gap <= 120);
    const entry = { at: Date.now(), fen: d.fen, played: d.played, san: mySan, reason, text, gap, upheld };
    T.log = (T.log || []).concat(entry).slice(-30);
    if (upheld) {
      const k = posKey(d.fen); T.ok[k] = [...new Set([...(T.ok[k] || []), d.played])];
      if (d.drop != null && d.drop >= T.minDrop) T.minDrop = Math.min(25, Math.max(T.minDrop, Math.min(d.drop + 1, T.minDrop + 3)));
      T.cp = Math.min(40, T.cp + 10);
      P.review = (P.review || []).filter((x) => x !== item);
    }
    save();
    panel.replaceChildren(); panel.classList.add('tr-dis-panel');
    panel.append(el('div', 'tr-result ' + (upheld ? 'good' : 'bad'), upheld ? 'You’re right' : 'The engine still prefers ' + bestSan));
    const cmp = el('div', 'tr-dis-cmp');
    const col = (label, w, cls) => { const c = el('div', 'tr-dis-col ' + cls); c.append(el('span', '', label), el('b', '', w.pawns), el('em', '', w.sans.join(' ')), el('small', '', w.said)); return c; };
    cmp.append(col('Your ' + mySan, mineW, 'tr-dis-you'), col('Engine ' + bestSan, bestW, 'tr-dis-eng'));
    panel.append(cmp);
    panel.append(el('div', 'tr-say', upheld
      ? (gap <= 30 ? 'On a deeper look the two moves are practically equal. ' : 'On a deeper look your move holds up — only ' + (gap / 100).toFixed(1) + ' pawns apart' + (reason === 'safer' || reason === 'wins' ? ', and you stay clearly better. ' : '. ')) + 'The card is gone, and this move won’t be flagged again.'
      : 'Even looking deeper, ' + mySan + ' costs about ' + (gap / 100).toFixed(1) + ' pawns. Play both lines to see why.'));
    const row = el('div', 'tr-actions tr-dis-act');
    const show = (pv, label) => btn(label, 'quiet', async () => { const me2 = ++session; B().setup({ fen: d.fen, side: new (B().Chess)(d.fen).turn(), opponent: 'Your game' }); B().busy(true); mark({}); for (const u of pv.slice(0, 6)) { await sleep(650); if (me2 !== session) return; B().play(u); } }, 'play');
    if (upheld) row.append(btn('Done', 'primary', () => (RV ? reviewNext() : openGameCards()), 'next'), show(a.pv, 'Show my line'));
    else row.append(btn('Keep the card', 'primary', () => { entry.kept = true; save(); back(); }, 'next'), show(a.pv, 'My line'), show(a.bestPv, 'Engine line'),
      btn('Remove anyway', 'quiet', () => { const k = posKey(d.fen); T.ok[k] = [...new Set([...(T.ok[k] || []), d.played])]; P.review = (P.review || []).filter((x) => x !== item); save(); if (RV) reviewNext(); else openGameCards(); }, 'skip'));
    panel.append(row);
  }

  /* ---------------- spot the threat: the opponent has a tactic ready; see it, then stop it ---------------- */
  const THREAT_THEMES = ['hangingPiece', 'fork', 'pin', 'skewer', 'mateIn1', 'mateIn2', 'backRankMate', 'discoveredAttack', 'trappedPiece'];
  const drillBand = () => { const r = Math.round(P.puzzle.rating); return { lo: Math.max(400, r - 450), hi: Math.max(900, r - 50) }; };
  function threatIdea(themes) {
    const t = themes || [];
    if (t.some((x) => /mate/i.test(x))) return 'checkmate.';
    if (t.includes('fork')) return 'a fork — one piece hitting two of yours.';
    if (t.includes('pin')) return 'a pin — your piece can’t move without losing what is behind it.';
    if (t.includes('skewer')) return 'a skewer — your big piece moves and the one behind it falls.';
    if (t.includes('discoveredAttack')) return 'a discovered attack — one piece moves and uncovers another.';
    if (t.includes('trappedPiece')) return 'a trapped piece — it has no safe square.';
    if (t.includes('hangingPiece')) return 'a free capture — that piece is not protected.';
    if (t.includes('promotion') || t.includes('advancedPawn')) return 'a pawn about to queen.';
    return 'it wins material.';
  }
  /* name the tactic from what the move really does on the board; puzzle tags describe the whole line, not move one */
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const PNAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const ORD = (r) => r + (r === '1' ? 'st' : r === '2' ? 'nd' : r === '3' ? 'rd' : 'th');
  /* the skewer in a line of moves, read from what the line really does (the same test Lichess uses to tag them):
     one of our bishops, rooks or queens attacks along a line, the piece in front (worth more than the one behind)
     steps off it, and we take the piece behind. moves[from], moves[from + 2], ... are ours.
     -> { set: index of our move that lined it up (-1: the attacker was already there), take: index of the capture,
          front/back: { type, sq } at the moment of the skewer, line: 'f-file' | '7th rank' | 'diagonal', sans } */
  function skewerIn(fen, moves, from = 0) {
    const C = B()?.Chess; if (!C || !Array.isArray(moves)) return null;
    let c; try { c = new C(fen); } catch { return null; }
    const H = [];
    for (const u of moves) { let m = null; try { m = c.move(mvOf(u)); } catch { /* stop at a bad move */ } if (!m) break; H.push(m); }
    const xy = (q) => ['abcdefgh'.indexOf(q[0]), +q[1] - 1];
    const between = (a, z, q) => {
      const [x0, y0] = xy(a), [x1, y1] = xy(z), [x, y] = xy(q), dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
      if (!(x0 === x1 || y0 === y1 || Math.abs(x1 - x0) === Math.abs(y1 - y0))) return false;
      for (let i = x0 + dx, j = y0 + dy; i !== x1 || j !== y1; i += dx, j += dy) if (i === x && j === y) return true;
      return false;
    };
    for (let k = from + 2; k < H.length; k += 2) {
      const me = H[k], op = H[k - 1];
      if (!me.captured || !'brq'.includes(me.piece) || op.to === me.to || !between(me.from, me.to, op.from) || VAL[op.piece] <= VAL[me.captured]) continue;
      const line = op.from[0] === me.to[0] ? me.to[0] + '-file' : op.from[1] === me.to[1] ? ORD(me.to[1]) + ' rank' : 'diagonal';
      return { set: H[k - 2].to === me.from ? k - 2 : -1, take: k, front: { type: op.piece, sq: op.from }, back: { type: me.captured, sq: me.to }, line, sans: H.map((m) => m.san) };
    }
    return null;
  }
  /* line (optional): the puzzle's solution from this move on. A skewer, pin or fork is only named when the
     solution really goes on to win the piece it names; otherwise the move is described as what it is. */
  function moveIdea(fen, uci, themes, line = null) {
    const C = B()?.Chess; let c, mv;
    try { c = new C(fen); mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }); } catch { return threatIdea(themes); }
    if (!mv) return threatIdea(themes);
    const me = mv.color, you = me === 'w' ? 'b' : 'w', at = mv.to;
    const xy = (q) => ['abcdefgh'.indexOf(q[0]), +q[1] - 1], sq = (x, y) => (x >= 0 && x < 8 && y >= 0 && y < 8 ? 'abcdefgh'[x] + (y + 1) : null);
    const guarded = (q, by) => { try { return c.attackers(q, by).length > 0; } catch { return false; } };
    if (c.isCheckmate()) return 'checkmate.';
    /* the line itself shows a skewer starting with this move: name it, even where a block was possible but worse */
    const sk = line && line[0] === uci ? skewerIn(fen, line, 0) : null;
    if (sk && sk.set === 0) return 'a skewer — ' + (sk.front.type === 'k' ? 'it checks your king on ' + sk.front.sq + ', and when the king moves' : 'your ' + PNAME[sk.front.type] + ' on ' + sk.front.sq + ' is attacked, and when it moves') + ' your ' + PNAME[sk.back.type] + ' on ' + sk.back.sq + ' behind it falls.';
    const check = c.inCheck();
    const mate = (themes || []).some((x) => /mate/i.test(x)), gain = (themes || []).includes('equality') ? '.' : ', which wins material.';
    /* safe = nothing of theirs can take the attacker profitably (a cheaper piece, or any piece when it's undefended) */
    let takers = []; try { takers = c.attackers(at, you).map((q) => c.get(q).type); } catch { /* old chess.js */ }
    const safe = !takers.length || (guarded(at, me) && takers.every((t) => VAL[t] >= VAL[mv.piece]));
    /* a skewering check only works if the king must step aside: no capture of the checker, no block */
    const kingMustMove = check && c.moves({ verbose: true }).every((m) => m.piece === 'k');
    const others = (q, skip) => { try { return c.attackers(q, you).filter((a) => a !== skip).length; } catch { return 0; } };
    /* does the solution win one of these pieces? follow them if they move, look for our capture on their square */
    const wins = (targets) => {
      if (!line) return true;
      const d = new C(fen), pos = new Set(targets.filter((q) => c.get(q)?.type !== 'k'));
      if (!pos.size) return false;
      for (let i = 0; i < line.length; i++) {
        let x; try { x = d.move({ from: line[i].slice(0, 2), to: line[i].slice(2, 4), promotion: line[i][4] || undefined }); } catch { return false; }
        if (!x) return false;
        if (i % 2) { if (pos.has(x.from)) { pos.delete(x.from); pos.add(x.to); } }
        else if (i && x.captured && pos.has(x.to)) return true;
      }
      return false;
    };
    /* rays from the moved slider: the first and second pieces it meets */
    const dirs = { r: [[1,0],[-1,0],[0,1],[0,-1]], b: [[1,1],[1,-1],[-1,1],[-1,-1]] }; dirs.q = dirs.r.concat(dirs.b);
    const [x0, y0] = xy(at);
    for (const [dx, dy] of dirs[mv.piece] || []) {
      let x = x0 + dx, y = y0 + dy, first = null;
      for (; sq(x, y); x += dx, y += dy) {
        const pc = c.get(sq(x, y)); if (!pc) continue;
        if (!first) { if (pc.color !== you) break; first = { q: sq(x, y), pc }; continue; }
        if (pc.color !== you) break;
        const front = first.pc, back = pc, bq = sq(x, y);
        if (check && front.type !== 'k') break;   /* a check is the point: don't name a side line on another ray */
        if (!safe || (front.type === 'k' && !kingMustMove)) break;
        /* the piece behind must be winnable: worth more than the attacker, or not defended by anything but the front piece */
        if ((front.type === 'k' || VAL[front.type] > VAL[back.type]) && VAL[back.type] >= 3 && (VAL[back.type] > VAL[mv.piece] || !others(bq, first.q)) && wins([bq]))
          return 'a skewer — your ' + PNAME[front.type] + ' on ' + first.q + ' is attacked, and when it moves your ' + PNAME[back.type] + ' on ' + bq + ' behind it falls.';
        if (front.type !== 'p' && (back.type === 'k' || VAL[back.type] > VAL[front.type] + 1) && wins([first.q, bq]))
          return 'a pin — your ' + PNAME[front.type] + ' on ' + first.q + ' is pinned to your ' + PNAME[back.type] + ' on ' + bq + ': if it steps off that line, the ' + PNAME[back.type] + ' is exposed.';
        break;
      }
    }
    /* fork: the moved piece hits two targets worth having */
    const hits = [];
    for (const row of c.board()) for (const pc of row) {
      if (!pc || pc.color !== you) continue;
      let by = []; try { by = c.attackers(pc.square, me); } catch { /* old chess.js */ }
      if (!by.includes(at)) continue;
      if (pc.type === 'k' || (pc.type !== 'p' && (VAL[pc.type] > VAL[mv.piece] || !guarded(pc.square, you)))) hits.push(pc);
    }
    const won = safe && hits.length >= 2 ? hits.find((h) => h.type !== 'k' && wins([h.square])) : null;
    if (won) {   /* name the piece the solution really wins, with the king (or another target) */
      const pair = [hits.find((h) => h.type === 'k') || hits.find((h) => h !== won), won];
      return 'a fork — the ' + PNAME[mv.piece] + ' on ' + at + ' hits your ' + pair.map((h) => PNAME[h.type] + ' on ' + h.square).join(' and ') + '.';
    }
    const answer = kingMustMove ? 'your king has to move' : 'you have to answer the check';
    if (mv.captured) {
      const what = 'your ' + PNAME[mv.captured] + ' on ' + at;
      if (check) return 'it takes ' + what + ' with check — ' + answer + ', and the attack goes on.';
      return !guarded(at, you) ? 'a free capture — ' + what + ' isn’t protected.' : 'it takes ' + what + '.';
    }
    if (mv.promotion) return 'the pawn queens.';
    if (check) return 'a check — ' + answer + (mate ? ', and the attack ends in checkmate.' : ', and that sets up the next blow' + gain);
    return mate ? 'it starts an attack that ends in checkmate.' : gain === '.' ? 'it starts a forcing line you have to answer exactly.' : 'it starts an attack that wins material.';
  }
  async function threatPosition(theme, given) {
    const C = B().Chess;
    for (let t = 0; t < (given ? 1 : 6); t++) {
      const p = given || await nextPuzzle({ theme: theme || THREAT_THEMES, ...drillBand() });
      if (!p) return null;
      try {
        const c = new C(p.fen); c.move(mvOf(p.moves[0]));
        if (c.inCheck()) continue;   /* the attacker is in check: the move can't be handed over */
        const attacker = c.turn(), parts = c.fen().split(' '); parts[1] = other(attacker); parts[3] = '-';
        const fen = parts.join(' '); const x = new C(fen); if (x.isGameOver()) continue;
        if (!given) { const e = await engine(fen, 5, 700, '0000'); if (e && Number.isFinite(e.bestScore) && e.bestScore < -350 && t < 5) continue; }   /* nothing saves you: not a fair drill */
        return { p, fen, threat: p.moves[1], attacker, defender: other(attacker), before: c.fen(), last: p.moves[0] };
      } catch { /* odd puzzle: try another */ }
    }
    return null;
  }
  let TD = null;
  const drillTop = (title, stat) => setTop(title, el('span', 'tr-chip dim', RV ? (RV.i + 1) + '/' + RV.items.length : PATH && PATH.drill ? pathPill() : '🔥 ' + (stat.streak || 0)));
  async function startThreat(opts = {}) {
    const my = ++session; screen = 'drill'; hub.hidden = true;
    const ST = P.drills.threat || (P.drills.threat = { a: 0, s: 0, streak: 0, best: 0 });
    drillTop('Spot the threat', ST);
    panel.hidden = false; panel.replaceChildren(el('div', 'tr-say', 'Setting up a position…'));
    B().onTap(null); B().onMove(null); mark({});
    document.body.classList.add('tr-setting');   /* the board fades while the position loads, so it doesn't look like a new game */
    const pos = await threatPosition(PATH && PATH.drill === 'threat' ? PATH.theme : null, opts.review ? unpackP(opts.review.data) : null);
    document.body.classList.remove('tr-setting');
    if (my !== session) return;
    if (!pos) {
      if (opts.review) { reviewResult(opts.review, true); return reviewNext(); }
      const msg = lessonPanel('Couldn’t load a position', [btn('Try again', 'primary', () => startThreat(opts)), btn('Back', 'quiet', () => (RETURN ? RETURN() : openHub()))]); say(msg, 'Check your connection and try again.', 'bad'); return;
    }
    TD = { ...pos, review: opts.review || null, taps: 0, misses: 0, hints: 0, stage: 'spot', my, tries: 0 };
    B().setup({ fen: pos.fen, side: pos.defender, opponent: 'Opponent' }); B().busy(true);
    const lastSan = sanOf(pos.p.fen, pos.last);
    const grey = [[pos.last.slice(0, 2), pos.last.slice(2, 4), 'rgba(170,170,180,.6)']];
    mark({ arrows: grey, legend: [['arrow grey', 'Gray arrow: your last move']] });
    TD.msg = lessonPanel('You’re playing ' + (pos.defender === 'w' ? 'White' : 'Black'), [
      btn('Hint', 'hint', () => threatHint(), 'hint'), btn('Show me', 'quiet', () => { TD.misses++; threatReveal('Here it is.'); }, 'eye'),
      btn(opts.review ? 'Next card' : 'Skip', 'quiet', () => { if (opts.review) { reviewResult(opts.review, false); return reviewNext(); } if (PATH && PATH.drill && PATH.step === 'prove') { pathState(PATH.ch).streak = 0; save(); } startThreat(); }, 'skip')],
      '');
    const me = pos.defender === 'w' ? 'White' : 'Black', them = pos.defender === 'w' ? 'Black' : 'White';
    TD.me = me; TD.them = them;
    TD.steps = threatSteps(1); TD.msg.before(TD.steps);
    TD.msg.replaceChildren(
      el('div', 'tr-th-line', 'You (' + me + ') just played ' + lastSan + ' — the gray arrow.'),
      el('div', 'tr-th-line', 'That gave ' + them + ' a strong threat for their next move.'),
      el('b', 'tr-th-ask', 'Tap the ' + them.toLowerCase() + ' piece that’s about to strike.'));
    B().onTap((sq) => threatTap(sq, my));
  }
  /* two steps, always on screen: find what they threaten, then stop it with your move */
  function threatSteps(n) {
    const box = el('div', 'tr-th-steps');
    [['1', 'Find their threat'], ['2', 'Your move: stop it']].forEach(([k, t], i) => {
      const s = el('div', 'tr-th-step' + (i + 1 === n ? ' on' : i + 1 < n ? ' done' : ''));
      s.append(el('span', 'tr-th-num', i + 1 < n ? '✓' : k), el('span', '', t)); box.append(s);
    });
    return box;
  }
  function threatHint() {
    if (!TD) return; TD.hints++;
    if (TD.stage === 'spot') {
      if (TD.hints === 1) say(TD.msg, 'Hint: for each ' + TD.them.toLowerCase() + ' piece, ask what it could capture or check next move. Unprotected pieces and your king are the usual targets.', 'idea');
      else { mark({ rings: [TD.threat.slice(0, 2)], legend: [['ring', 'Ring: the dangerous piece']] }); say(TD.msg, 'Hint: the ringed piece is the danger. Tap it.'); }
    } else void (async () => { const e = await engine(TD.fen, 5, 900); if (e && e.move && TD) { mark({ arrows: [[TD.threat.slice(0, 2), TD.threat.slice(2, 4), 'rgba(255,69,58,.85)'], [e.move.slice(0, 2), e.move.slice(2, 4), 'rgba(255,214,10,.85)']], lift: e.move.slice(0, 2), legend: [['arrow red', 'Red: the threat'], ['arrow', 'Yellow: a move that stops it']] }); say(TD.msg, 'Hint: ' + sanOf(TD.fen, e.move) + ' stops it.'); } })();
  }
  function threatTap(sq, my) {
    if (!TD || TD.stage !== 'spot' || my !== session) return;
    const from = TD.threat.slice(0, 2), to = TD.threat.slice(2, 4);
    if (sq === from) return threatReveal(TD.taps ? 'There it is.' : 'Yes — that piece.');
    if (sq === to) return threatReveal('Yes — that is the target. The danger comes from the piece behind the red arrow.');
    TD.taps++; if (TD.taps === 1) TD.misses++;
    const pc = B().chess().get(sq);
    say(TD.msg, !pc ? 'That square is empty. Tap a piece.' : pc.color === TD.defender ? 'That’s one of your pieces. Tap a ' + TD.them.toLowerCase() + ' piece — the danger comes from their side.' : 'Not that one. Look at what each ' + TD.them.toLowerCase() + ' piece could take or check.', 'warn');
    if (TD.taps >= 3) threatReveal('Here it is.');
  }
  function threatReveal(prefix) {
    if (!TD || TD.stage !== 'spot') return;
    TD.stage = 'stop'; B().onTap(null);
    const from = TD.threat.slice(0, 2), to = TD.threat.slice(2, 4), san = sanOf(TD.before, TD.threat);
    TD.idea = moveIdea(TD.before, TD.threat, themesList(TD.p.themes).concat(TD.p.themes.split(' ')), TD.p.moves.slice(1));
    mark({ arrows: [[from, to, 'rgba(255,69,58,.9)']], rings: [to], legend: [['arrow red', 'Red arrow: the threat']] });
    TD.steps.replaceWith(TD.steps = threatSteps(2));
    say(TD.msg, prefix + ' ' + TD.them + ' threatens ' + san + ' (red arrow) — ' + TD.idea, prefix === 'Here it is.' ? 'idea' : 'idea win');
    TD.msg.append(el('b', 'tr-th-ask', 'Now it’s your move as ' + TD.me + ': play a move that stops it.'));
    B().busy(false); const my = TD.my; B().onMove((uci) => void threatDefend(uci, my));
  }
  async function threatDefend(uci, my) {
    if (!TD || my !== session) return;
    B().busy(true); say(TD.msg, 'Checking…');
    const a = await engine(TD.fen, 5, 1000, uci); if (my !== session || !TD) return;
    const ok = !!(a && a.playedScore != null && a.bestScore != null && (a.playedScore >= a.bestScore - 70 || a.move === uci));
    if (ok) return threatDone(!TD.misses && !TD.hints && !TD.tries, a.move !== uci && a.bestScore - a.playedScore > 25 ? sanOf(TD.fen, a.move) : null);
    TD.tries++;
    const e = await engine(B().fen(), 5, 700); if (my !== session || !TD) return;
    if (e && e.move) mark({ arrows: [[e.move.slice(0, 2), e.move.slice(2, 4), 'rgba(255,69,58,.9)']], legend: [['arrow red', 'Red arrow: how they punish it']] });
    say(TD.msg, 'That doesn’t stop it: ' + (e && e.move ? sanOf(B().fen(), e.move) + ' still wins.' : 'they still win material.') + ' Try again.', 'bad');
    await sleep(2000); if (my !== session || !TD) return;
    B().takeBack(1); mark({ arrows: [[TD.threat.slice(0, 2), TD.threat.slice(2, 4), 'rgba(255,69,58,.9)']], legend: [['arrow red', 'Red arrow: the threat']] }); B().busy(false);
    if (TD.tries >= 2) threatHint();
  }
  /* drill score: attempts, solved, the current streak and the best one */
  const tally = (ST, clean) => { ST.a++; if (clean) { ST.s++; ST.streak++; ST.best = Math.max(ST.best, ST.streak); } else ST.streak = 0; };
  const streakPills = (ST) => { const meta = el('div', 'tr-meta'); meta.append(el('span', 'tr-pill', 'Streak ' + ST.streak), el('span', 'tr-pill', 'Best ' + ST.best)); return meta; };
  function threatDone(clean, better) {
    const t = TD; TD = null; B().onMove(null); B().busy(true);
    const ST = P.drills.threat;
    tally(ST, clean);
    courseTick('threat', clean);
    if (!clean && !t.review) reviewAdd('threat', t.p);
    save();
    panel.replaceChildren();
    panel.append(el('div', 'tr-result ' + (clean ? 'good' : 'bad'), clean ? 'Threat stopped!' : 'Stopped — with help'));
    panel.append(streakPills(ST));
    panel.append(el('div', 'tr-say', 'The threat was ' + sanOf(t.before, t.threat) + ' — ' + t.idea + (better ? ' (' + better + ' was even stronger.)' : '') + (clean ? '' : ' It will come back for review.')));
    const row = el('div', 'tr-actions');
    let note = null;
    if (t.review) { reviewResult(t.review, clean); note = el('div', 'tr-say ' + (clean ? 'good' : ''), clean ? reviewNote(t.review) : 'Comes back tomorrow.'); row.append(btn('Next card', 'primary', reviewNext, 'next')); }
    else {
      row.append(btn('Next position', 'primary', () => startThreat(), 'next'));
      if (PATH && PATH.drill) note = pathDrillResult(clean, row);
      else row.append(btn('Training', 'quiet', openHub));
    }
    if (note) panel.append(note); panel.append(row); drillTop('Spot the threat', ST);
  }

  /* ---------------- blunder check: is the move you're about to play safe? ---------------- */
  /* Blunder check answers are checked offline by Stockfish 16.1 at depth 18 (tools/verify-blunder-check.py):
     bad = the puzzle's first move really loses 1.5+ pawns; safe = [the best move, their best reply]. */
  let blunderSet = null;
  async function blunderFacts(p) {
    if (!blunderSet) {
      try { const j = await (await fetch('chess-blunder-check.json?v=1')).json(); blunderSet = { safe: j.safe, lost: new Set(j.lost), notBad: new Set(j.notBad) }; }
      catch { return null; }   /* offline: the quick engine decides, as before */
    }
    const S = blunderSet;
    if (S.safe[p.id]) return { bad: true, safe: S.safe[p.id].split(' ') };
    if (S.lost.has(p.id)) return { bad: true, safe: null };
    if (S.notBad.has(p.id)) return { bad: false, safe: null };
    return null;
  }
  async function blunderPosition(theme, given) {
    const C = B().Chess;
    for (let t = 0; t < (given ? 1 : 10); t++) {
      const p = given || await nextPuzzle({ theme: theme || THREAT_THEMES, ...drillBand() });
      if (!p) return null;
      try {
        const c0 = new C(p.fen); if (c0.isGameOver()) continue;
        const v = await blunderFacts(p);
        if (given) {   /* old review cards were set up by the quick engine: re-check them against the verified answer */
          if (v && v.bad === false) return null;
          if (v && !p.unsafe) { if (!v.safe) return null; return { p, cand: v.safe[0], reply: v.safe[1] || null, unsafe: false, mover: c0.turn() }; }
          return { p, cand: p.cand, unsafe: !!p.unsafe, mover: c0.turn() };
        }
        if (v && v.bad === false) continue;   /* its first move isn't really a mistake */
        if (v) { const unsafe = !v.safe || Math.random() < 0.55; return { p, cand: unsafe ? p.moves[0] : v.safe[0], reply: unsafe ? null : v.safe[1] || null, unsafe, mover: c0.turn() }; }
        /* not checked offline: fall back to the quick in-browser engine */
        const unsafe = Math.random() < 0.55;
        const e = await engine(p.fen, 5, 800, p.moves[0]);
        if (!e || !e.move || e.playedScore == null || e.bestScore == null) continue;
        if (e.bestScore - e.playedScore < 150) continue;   /* the puzzle's first move must really be a mistake */
        if (!unsafe && (e.move === p.moves[0] || e.bestScore < -200)) continue;
        return { p, cand: unsafe ? p.moves[0] : e.move, unsafe, mover: c0.turn() };
      } catch { /* odd puzzle */ }
    }
    return null;
  }
  let BD = null;
  async function startBlunder(opts = {}) {
    const my = ++session; screen = 'drill'; hub.hidden = true;
    const ST = P.drills.blunder || (P.drills.blunder = { a: 0, s: 0, streak: 0, best: 0 });
    drillTop('Blunder check', ST);
    panel.hidden = false; panel.replaceChildren(el('div', 'tr-say', 'Setting up a position…'));
    B().onTap(null); B().onMove(null); mark({});
    document.body.classList.add('tr-setting');   /* the board fades while the position loads, so it doesn't look like a new game */
    const pos = await blunderPosition(PATH && PATH.drill === 'blunder' ? PATH.theme : null, opts.review ? unpackP(opts.review.data) : null);
    document.body.classList.remove('tr-setting');
    if (my !== session) return;
    if (!pos) {
      if (opts.review) { reviewResult(opts.review, true); return reviewNext(); }
      const msg = lessonPanel('Couldn’t load a position', [btn('Try again', 'primary', () => startBlunder(opts)), btn('Back', 'quiet', () => (RETURN ? RETURN() : openHub()))]); say(msg, 'Check your connection and try again.', 'bad'); return;
    }
    BD = { ...pos, review: opts.review || null, my, taps: 0 };
    B().setup({ fen: pos.p.fen, side: pos.mover, opponent: 'Opponent' }); B().busy(true);
    const f = pos.cand.slice(0, 2), t = pos.cand.slice(2, 4);
    mark({ arrows: [[f, t, 'rgba(255,214,10,.85)']], lift: f, legend: [['arrow', 'Yellow arrow: the move you’re thinking about']] });
    BD.msg = lessonPanel('Safe, or a blunder?', [choice('Safe ✓', 'safe', () => blunderAnswer(false)), choice('Blunder ✗', 'unsafe', () => blunderAnswer(true)),
      btn(opts.review ? 'Next card' : 'Skip', 'quiet', () => { if (opts.review) { reviewResult(opts.review, false); return reviewNext(); } if (PATH && PATH.drill && PATH.step === 'prove') { pathState(PATH.ch).streak = 0; save(); } startBlunder(); }, 'skip')],
      'You are ' + (pos.mover === 'w' ? 'White' : 'Black') + ' and thinking about ' + sanOf(pos.p.fen, pos.cand) + '. Before you play it: is it safe, or does it lose something?');
  }
  async function blunderAnswer(saidUnsafe) {
    if (!BD || BD.answered) return; BD.answered = true;
    const my = BD.my, right = saidUnsafe === BD.unsafe, p = BD.p, candSan = sanOf(p.fen, BD.cand);
    panel.querySelector('.tr-actions')?.replaceChildren();
    mark({}); B().play(BD.cand); await sleep(500); if (my !== session || !BD) return;
    if (BD.unsafe) {
      const pun = p.moves[1], punFen = B().fen(), punSan = sanOf(punFen, pun);
      BD.idea = moveIdea(punFen, pun, themesList(p.themes).concat(p.themes.split(' ')), p.moves.slice(1));
      if (right) {
        say(BD.msg, 'Right — ' + candSan + ' loses something. Now show why: tap the enemy piece that punishes it.', 'good');
        B().onTap((sq) => {
          if (!BD || my !== session) return;
          if (sq === pun.slice(0, 2) || sq === pun.slice(2, 4)) { B().onTap(null); return void blunderShow(true, 'Exactly: ' + punSan + ' — ' + BD.idea); }
          BD.taps++; say(BD.msg, BD.taps >= 2 ? 'Here it is.' : 'Not that one. Which enemy piece can now take or check?', 'warn');
          if (BD.taps >= 2) { B().onTap(null); void blunderShow(false, 'The punishment: ' + punSan + ' — ' + BD.idea); }
        });
        return;
      }
      return void blunderShow(false, 'It loses: ' + punSan + ' — ' + BD.idea + ' Before every move, check what your opponent can do next.');
    }
    const e = BD.reply ? { move: BD.reply } : await engine(B().fen(), 5, 700); if (my !== session || !BD) return;
    if (e && e.move) mark({ arrows: [[e.move.slice(0, 2), e.move.slice(2, 4), 'rgba(170,170,180,.7)']], legend: [['arrow grey', 'Gray arrow: their best reply']] });
    blunderDone(right, right ? 'Right — ' + candSan + ' is safe. Their best reply' + (e && e.move ? ', ' + sanOf(B().fen(), e.move) + ',' : '') + ' doesn’t win anything.'
      : 'Actually it’s safe: their best reply' + (e && e.move ? ', ' + sanOf(B().fen(), e.move) + ',' : '') + ' wins nothing. Not every move is a trap — check, then trust it.');
  }
  async function blunderShow(clean, text) {
    if (!BD) return; const my = BD.my, pun = BD.p.moves[1];
    mark({ arrows: [[pun.slice(0, 2), pun.slice(2, 4), 'rgba(255,69,58,.9)']], legend: [['arrow red', 'Red arrow: the punishment']] });
    await sleep(700); if (my !== session || !BD) return;
    B().play(pun); await sleep(300);
    blunderDone(clean, text);
  }
  function blunderDone(clean, text) {
    const b = BD; BD = null; B().onTap(null); B().busy(true);
    const ST = P.drills.blunder;
    tally(ST, clean);
    courseTick('blunder', clean);
    if (!clean && !b.review) reviewAdd('blunder', { ...b.p, cand: b.cand, unsafe: b.unsafe });
    save();
    panel.replaceChildren();
    panel.append(el('div', 'tr-result ' + (clean ? 'good' : 'bad'), clean ? 'Well spotted!' : 'Not this time'));
    panel.append(streakPills(ST));
    panel.append(el('div', 'tr-say', text));
    const row = el('div', 'tr-actions'); let note = null;
    if (b.review) { reviewResult(b.review, clean); note = el('div', 'tr-say ' + (clean ? 'good' : ''), clean ? reviewNote(b.review) : 'Comes back tomorrow.'); row.append(btn('Next card', 'primary', reviewNext, 'next')); }
    else { row.append(btn('Next position', 'primary', () => startBlunder(), 'next')); if (PATH && PATH.drill) note = pathDrillResult(clean, row); else row.append(btn('Training', 'quiet', openHub)); }
    if (note) panel.append(note); panel.append(row); drillTop('Blunder check', ST);
  }

  /* ---------------- speed rounds: five easy puzzles on one pattern, against a soft clock ---------------- */
  const SPEED = [['mateIn1', 'Mate in 1'], ['hangingPiece', 'Free pieces'], ['fork', 'Forks'], ['pin', 'Pins'], ['skewer', 'Skewers'], ['backRankMate', 'Back-rank mates'], ['mateIn2', 'Mate in 2'], ['defensiveMove', 'Defense']];
  const SPEED_N = 5, PACE = 15000;
  function openSpeed() {
    session++; screen = 'speed'; PATH = null; RETURN = null; top.hidden = true; panel.hidden = true; B().onMove(null); B().onTap(null); mark({});
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    hub.append(backHead('Speed rounds', openHub), el('p', 'tr-note', 'Five easy puzzles on one pattern. The clock is soft — nothing fails on time — but aim for under 15 seconds each. Fast, correct and often: that is how patterns stick.'));
    const list = el('div', 'tr-list');
    for (const [th, label] of SPEED) {
      const st = P.speed[th] || {};
      const b = btn('', 'tr-item', () => startSpeed(th, label));
      b.innerHTML = '<span class="tr-card-text"><b></b><span></span></span><span class="tr-badge"></span>';
      b.querySelector('b').textContent = label;
      b.querySelector('.tr-card-text span').textContent = st.runs ? (st.best ? 'Best ' + secs(st.best) + ' for 5' : 'No perfect round yet') + ' · ' + st.runs + (st.runs === 1 ? ' round' : ' rounds') : 'Not tried';
      b.querySelector('.tr-badge').textContent = st.best && st.best <= SPEED_N * PACE ? '⚡' : '';
      list.append(b);
    }
    hub.append(list); hub.hidden = false; hub.scrollTop = 0;
  }
  function startSpeed(theme, label) {
    const r = Math.round(P.puzzle.rating);
    PATH = { speed: true, theme0: theme, label, opt: { theme, lo: Math.max(400, r - 550), hi: Math.max(900, r - 150) }, res: [], missed: [], t0: 0 };
    RETURN = withLabel(() => openSpeed(), 'Speed');
    hub.hidden = true; screen = 'puzzle'; void startPuzzle();
  }
  /* during a round: a big clock that fills toward the 15-second pace, and one dot per puzzle */
  function speedPanel() {
    panel.replaceChildren();
    const live = el('div', 'tr-sp-live'), clock = el('div', 'tr-sp-clock'), num = el('b', '', '0.0');
    clock.append(num, el('small', '', 's'));
    const track = el('div', 'tr-sp-track'), fill = el('i'); track.append(fill);
    const dots = el('div', 'tr-sp-dots');
    for (let k = 0; k < SPEED_N; k++) { const x = PATH.res[k]; dots.append(el('i', x ? (x.ok ? (x.t <= PACE ? 'fast' : 'ok') : 'miss') : k === PATH.res.length ? 'now' : '')); }
    const side = el('div', 'tr-sp-side'); side.append(el('b', '', (PZ.side === 'w' ? 'White' : 'Black') + ' to move'), el('span', '', 'Target: under 15 s'));
    live.append(clock, side, track, dots);
    const msg = el('div', 'tr-say', ''); PZ.msgNode = msg;
    const row = el('div', 'tr-actions'); row.append(btn('Pass', 'quiet', () => speedResult(false), 'skip'), btn('Stop round', 'quiet', () => openSpeed(), 'flag'));
    PZ.rowNode = row; PATH.clock = { live, num, fill };
    panel.append(live, msg, row);
  }
  function speedTick(my) {
    if (my !== session || !PATH || !PATH.speed || !PZ || PZ.done) return;
    const t = performance.now() - PATH.t0, C = PATH.clock;
    if (C) { C.num.textContent = (t / 1000).toFixed(1); C.fill.style.transform = 'scaleX(' + Math.min(1, t / PACE) + ')'; C.live.classList.toggle('slow', t > PACE); }
    setTimeout(() => speedTick(my), 100);
  }
  /* a miss doesn't stop the round: no answer shown, it's saved for the end */
  async function speedResult(ok) {
    if (!PZ || PZ.done || !PATH || !PATH.speed) return;
    PZ.done = true; B().busy(true); B().onMove(null);
    const my = session, t = PATH.t0 ? performance.now() - PATH.t0 : 0;
    PATH.res.push({ ok, t }); record(ok);
    if (!ok) PATH.missed.push(PZ.p);
    const C = PATH.clock;
    if (C) { C.num.textContent = (t / 1000).toFixed(1); C.live.classList.add(ok ? 'hit' : 'miss'); const d = C.live.querySelector('.tr-sp-dots .now'); if (d) d.className = ok ? (t <= PACE ? 'fast' : 'ok') : 'miss'; }
    say(PZ.msgNode, ok ? '✓ ' + secs(t) : 'Missed — you’ll go over it at the end.', ok ? 'good' : 'bad');
    await sleep(ok ? 550 : 800); if (my !== session || !PATH || !PATH.speed) return;
    if (PATH.res.length >= SPEED_N) return speedDone();
    void startPuzzle();
  }
  function speedDone() {
    const R = PATH.res, th = PATH.theme0, label = PATH.label, missed = PATH.missed;
    const right = R.filter((x) => x.ok).length, total = R.reduce((a, x) => a + x.t, 0);
    const st = P.speed[th] || (P.speed[th] = { runs: 0, best: 0, last: 0 });
    st.runs++; st.last = Math.round(total);
    const record = right === SPEED_N && (!st.best || total < st.best);
    if (record) st.best = Math.round(total);
    save(); B().busy(true); mark({});
    setTop('Speed · ' + label, el('span', 'tr-chip dim', right + '/' + SPEED_N));
    panel.hidden = false; panel.replaceChildren();
    panel.append(el('div', 'tr-result ' + (right === SPEED_N ? 'good' : 'bad'), right === SPEED_N ? (record ? 'New best: ' + secs(total) + '!' : 'Perfect round · ' + secs(total)) : right + ' of ' + SPEED_N + ' · ' + secs(total)));
    const strip = el('div', 'tr-speed'); R.forEach((x) => strip.append(el('span', 'tr-speed-cell ' + (x.ok ? (x.t <= PACE ? 'fast' : 'ok') : 'miss'), x.ok ? secs(x.t) : '✗')));
    panel.append(strip);
    panel.append(el('div', 'tr-say', missed.length ? 'Go over ' + (missed.length === 1 ? 'the one you missed' : 'the ' + missed.length + ' you missed') + ' now, with no clock. ' + (missed.length === 1 ? 'It’s' : 'They’re') + ' in your review deck too.' : total <= SPEED_N * PACE ? 'Under the target pace — this pattern is sticking.' : 'All right. Next time aim for under 15 seconds each.'));
    const row = el('div', 'tr-actions' + (missed.length ? ' tr-later' : ''));
    if (missed.length) row.append(btn('Go over ' + (missed.length === 1 ? 'the miss' : missed.length + ' misses'), 'primary', () => startSpeedFix(missed, th, label), 'play'), btn('Go again', 'quiet', () => startSpeed(th, label), 'retry'));
    else row.append(btn('Go again', 'primary', () => startSpeed(th, label), 'retry'), btn('All rounds', 'quiet', openSpeed));
    panel.append(row);
    PATH = null;
    courseTick('speed', true);
  }
  /* after the round: the misses one by one, untimed, with hints and the solution */
  function startSpeedFix(list, th, label) {
    PATH = { speedFix: true, list, i: 0, th, label };
    hub.hidden = true; screen = 'puzzle'; void startPuzzle();
  }
  const speedFixBtn = () => (PATH.i + 1 < PATH.list.length ? btn('Next miss', 'primary', speedFixNext, 'next') : btn('Finish', 'primary', speedFixNext, 'next'));
  function speedFixNext() {
    if (!PATH || !PATH.speedFix) return;
    if (++PATH.i < PATH.list.length) return void startPuzzle();
    const { th, label } = PATH; PATH = null; session++; B().busy(true); B().onMove(null); mark({});
    setTop('Speed · ' + label, el('span', 'tr-chip dim', 'Done'));
    panel.replaceChildren(el('div', 'tr-result good', 'Round finished'), el('div', 'tr-say', 'Your misses come back in review tomorrow, then after 3 days and a week.'));
    const row = el('div', 'tr-actions');
    const blk = ACTIVE && ACTIVE.kind === 'speed' && blockDone(ACTIVE);
    if (blk) row.append(btn('Done ✓ Back to today', 'primary tr-course-back', () => openCourse(), 'next'), btn('Go again', 'quiet', () => startSpeed(th, label), 'retry'));
    else row.append(btn('Go again', 'primary', () => startSpeed(th, label), 'retry'), btn('All rounds', 'quiet', openSpeed));
    panel.append(row);
  }

  /* ---------------- path steps that use the drills ---------------- */
  function pathDrillResult(clean, row) {
    const ch = PATH.ch, st = pathState(ch), s = ch[PATH.step]; let done = false;
    if (PATH.step === 'practice') { if (clean) st.practice = (st.practice || 0) + 1; done = st.practice >= s.count; }
    else { if (clean) st.streak = (st.streak || 0) + 1; else st.streak = 0; if (st.streak >= s.count) { st.prove = true; done = true; } }
    save();
    if (done && ACTIVE) row.replaceChildren(btn('Done ✓ Back to today', 'primary tr-course-back', () => openCourse(), 'next'));
    else if (done) row.replaceChildren(btn(chapterDone(ch) ? 'Back to the path' : 'Back to chapter', 'primary', chapterDone(ch) ? openPath : () => openChapter(ch), 'next'), btn('One more', 'quiet', () => (PATH.drill === 'threat' ? startThreat() : startBlunder()), 'retry'));
    return el('div', 'tr-say ' + (done ? 'good' : ''), done ? (PATH.step === 'practice' ? 'Practice complete! ' : 'Proven! ') + (chapterDone(ch) ? 'Chapter finished.' : 'Next step is open.')
      : PATH.step === 'practice' ? (clean ? 'Counts: ' : 'Do it without help to count it: ') + Math.min(st.practice || 0, s.count) + '/' + s.count
      : (clean ? 'In a row: ' : 'Streak reset — no help here: ') + (st.streak || 0) + '/' + s.count);
  }

  /* ---------------- lesson task types: scripted lines, engine-checked best moves, longest defense ---------------- */
  /* mirror and/or shift a position (and its moves) to another file so the idea is learned, not the squares */
  function transform(fen, moves) {
    const sqs = []; fen.split(' ')[0].split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { sqs.push(f); f++; } } });
    for (const u of moves) { sqs.push(FILES.indexOf(u[0]), FILES.indexOf(u[2])); }
    const mirror = Math.random() < 0.5;
    const fs = sqs.map((f) => (mirror ? 7 - f : f)); const lo = -Math.min(...fs), hi = 7 - Math.max(...fs);
    const df = lo + Math.floor(Math.random() * (hi - lo + 1));
    const mapF = (f) => (mirror ? 7 - f : f) + df;
    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    fen.split(' ')[0].split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { grid[ri][mapF(f)] = ch; f++; } } });
    const board = grid.map((r) => { let out = '', e = 0; for (const x of r) { if (!x) e++; else { if (e) out += e; e = 0; out += x; } } return out + (e || ''); }).join('/');
    const parts = fen.split(' '); parts[0] = board; parts[2] = '-'; parts[3] = '-';
    const mu = (u) => FILES[mapF(FILES.indexOf(u[0]))] + u[1] + FILES[mapF(FILES.indexOf(u[2]))] + u[3] + (u[4] || '');
    return { fen: parts.join(' '), map: mu };
  }
  function varyLine(g) {
    const all = []; for (const s of g.steps) { if (s.reply) all.push(s.reply); (s.ok || []).forEach((u) => all.push(u)); }
    const T = transform(g.fen, all);
    return { ...g, fen: T.fen, steps: g.steps.map((s) => ({ ...s, reply: s.reply ? T.map(s.reply) : undefined, ok: s.ok ? s.ok.map(T.map) : undefined })) };
  }
  function varyBest(g) { const T = transform(g.fen, g.prefer || []); return { ...g, fen: T.fen, prefer: (g.prefer || []).map(T.map) }; }
  function runLine(L, my, done, strict = false, onFail) {
    let k = 0, hints = 0, errors = 0, lead = '';
    const msg = lessonPanel(L.task, strict ? [btn('Give up', 'quiet', () => onFail && onFail(), 'flag')] : [btn('Hint', 'hint', () => {
      const s = L.steps[k]; if (!s || !s.ok) return; hints++;
      const u = s.ok[0]; mark(hints % 2 ? { lift: u.slice(0, 2) } : { lift: u.slice(0, 2), arrows: [[u.slice(0, 2), u.slice(2, 4)]] });
    }, 'hint'), btn('Skip', 'quiet', done, 'skip')]);
    const advance = async () => {
      while (k < L.steps.length && L.steps[k].reply) {
        const s = L.steps[k++]; B().busy(true); await sleep(650); if (my !== session) return;
        B().play(s.reply); if (s.say) { lead = (lead + ' ' + s.say).trim(); say(msg, lead); } await sleep(450); if (my !== session) return;
      }
      if (k >= L.steps.length) { mark({}); await sleep(900); if (my === session) done({ errors, hints }); return; }
      const s = L.steps[k]; say(msg, (lead ? lead + ' ' : '') + (s.ask || ''), lead ? 'good' : ''); lead = '';
      B().busy(false);
    };
    B().onMove(async (uci) => {
      if (my !== session) return;
      const s = L.steps[k]; if (!s || !s.ok) return;
      B().busy(true); mark({});
      if (s.ok.includes(uci) || s.ok.includes(uci.slice(0, 4))) { k++; lead = s.say || 'Correct.'; say(msg, lead, 'good'); await sleep(900); if (my === session) void advance(); return; }
      errors++; say(msg, s.no || 'Not this time. Think about the idea above.', 'bad');
      await sleep(1700); if (my !== session) return;
      B().takeBack(1);
      if (strict) { if (onFail) onFail(); return; }
      say(msg, s.ask || L.task); B().busy(false);
    });
    void advance();
  }
  function runBest(g0, my, done, strict = false, onFail) {
    const g = g0;
    let hints = 0, misses = 0;
    const msg = lessonPanel(g.task, strict ? [btn('Give up', 'quiet', () => onFail && onFail(), 'flag')] : [btn('Hint', 'hint', async () => {
      hints++; const u = (g.prefer && g.prefer[0]) || (await engine(B().fen(), 5, 900))?.move; if (!u || my !== session) return;
      mark(hints === 1 ? { lift: u.slice(0, 2) } : { lift: u.slice(0, 2), arrows: [[u.slice(0, 2), u.slice(2, 4)]] }); say(msg, hints === 1 ? 'Hint: move the highlighted piece.' : 'Hint: play the move the arrow shows.');
    }, 'hint'), btn('Skip', 'quiet', () => done({ skipped: true }), 'skip')]);
    B().onMove(async (uci) => {
      if (my !== session) return;
      B().busy(true); mark({});
      const fenBefore = B().prevFen(), pref = (g.prefer || []).some((u) => u === uci || u === uci.slice(0, 4));
      let ok = pref, a = null;
      if (!ok) { say(msg, 'Checking…'); a = await engine(fenBefore, 5, 1200, uci); if (my !== session) return; ok = !!(a && a.playedScore != null && a.bestScore != null && a.playedScore >= a.bestScore - (g.tol || 60)) && !(g.avoid || []).includes(uci) && !(strict && g.prefer); }
      if (ok) {
        say(msg, pref ? (g.why || 'Correct.') : 'That works too. The lesson move was ' + sanOf(fenBefore, g.prefer?.[0] || a?.move || uci) + ' — ' + (g.why || 'the engine\'s choice.'), 'good');
        await sleep(pref ? 1800 : 2800); if (my === session) done({ hints, misses }); return;
      }
      misses++;
      const cost = a && a.bestScore != null && a.playedScore != null ? a.bestScore - a.playedScore : 0;
      say(msg, (strict ? 'Not this one. ' : 'Not the idea. ') + (cost >= 150 ? 'That gives away about ' + Math.max(1, Math.round(cost / 100)) + (Math.round(cost / 100) === 1 ? ' pawn.' : ' pawns.') : 'Think about the idea above.'), 'bad');
      await sleep(1800); if (my !== session) return;
      B().takeBack(1);
      if (strict) { if (onFail) onFail(); return; }
      say(msg, g.task); B().busy(false);
    });
  }
  /* the lone king: every move is measured by how long it delays mate (exact tables) */
  function defenseOptions(fen) {
    const C = B().Chess, c = new C(fen), out = [];
    for (const m of c.moves({ verbose: true })) { c.move(m); const mate = c.isCheckmate(); const j = mate ? { r: 'win', plies: 0 } : (c.isStalemate() || c.isInsufficientMaterial()) ? { r: 'draw', plies: 999 } : probe(c.fen()); c.undo(); if (j) out.push({ uci: uciOf(m), plies: j.r === 'draw' ? 999 : j.plies ?? 0, m }); }
    return out.sort((a, b) => b.plies - a.plies);
  }
  function genDefense(table, minPlies) {
    for (let k = 0; k < 60; k++) {
      const f = genTable(table, { stm: 'b', want: 'loss', minPlies, test: (x) => !x.inCheck() }); if (!f) continue;
      const o = defenseOptions(f); if (o.length >= 3 && o[0].plies - o[o.length - 1].plies >= 6) return f;
    }
    return genTable(table, { stm: 'b', want: 'loss', minPlies });
  }
  function runLongest(g, my, done) {
    let hints = 0, tries = 0;
    const msg = lessonPanel(g.task, [btn('Hint', 'hint', () => { hints++; const o = defenseOptions(B().fen()); if (!o.length) return; mark(hints === 1 ? { lift: o[0].m.from } : { lift: o[0].m.from, arrows: [[o[0].m.from, o[0].m.to]] }); say(msg, hints === 1 ? 'Hint: move the highlighted piece.' : 'Hint: the arrow shows the longest defense.'); }, 'hint'), btn('Skip', 'quiet', done, 'skip')],
      'Mate is coming. Make it take as long as possible.');
    B().onMove(async (uci) => {
      if (my !== session) return; B().busy(true); mark({});
      const fenBefore = B().prevFen(), o = defenseOptions(fenBefore), best = o[0], mine = o.find((x) => x.uci === uci.slice(0, 4) || x.uci === uci);
      if (best && mine && mine.plies >= best.plies - 2) { say(msg, 'Longest defense — mate is still ' + Math.ceil(mine.plies / 2) + ' moves away. ' + (dist(kingSq(new (B().Chess)(B().fen()), 'b'), 'e4') <= 2 ? 'Staying central is what makes it last.' : ''), 'good'); await sleep(1900); if (my === session) done(); return; }
      tries++;
      say(msg, 'This shortens it: mate in ' + Math.ceil((mine?.plies || 0) / 2) + ' now — the best defense lasts ' + Math.ceil((best?.plies || 0) / 2) + '. ' + (tries > 1 ? 'Head for the center, away from the edge.' : 'Try again.'), 'bad');
      await sleep(2000); if (my !== session) return; B().takeBack(1); B().busy(false);
    });
  }
  /* mastery: survive a whole mate against perfect play */
  async function playSurvive(type, task, onDone) {
    const my = ++session; await loadTables(); if (my !== session) return;
    const fen = genDefense(type, type === 'q' ? 16 : 30);
    if (!fen) { lessonPanel('Couldn’t create a position.', [btn('Try again', 'primary', () => runStage())]); return; }
    B().setup({ fen, side: 'b', opponent: 'Computer' }); B().busy(false); mark({});
    const start = probe(fen); let good = 0, moves = 0;
    const msg = lessonPanel(task, [btn('Give up', 'quiet', () => onDone({ win: false, summary: 'You stopped this attempt.' }), 'flag')], 'Best defense lasts ' + Math.ceil((start?.plies || 0) / 2) + ' moves. Make it last.');
    B().onMove(async (uci) => {
      if (my !== session) return; B().busy(true);
      const fenBefore = B().prevFen(), o = defenseOptions(fenBefore), best = o[0], mine = o.find((x) => x.uci === uci.slice(0, 4) || x.uci === uci);
      moves++; const ok = best && mine && mine.plies >= best.plies - 2; if (ok) good++;
      say(msg, (ok ? '✓ Longest defense.' : '✗ Shorter — the best lasted ' + Math.ceil((best?.plies || 0) / 2) + ' moves.') + ' ' + good + '/' + moves + ' best so far.', ok ? 'good' : 'warn');
      await sleep(450); if (my !== session) return;
      const u = tableBest(B().fen()) || (await bestMove(B().fen())); if (my !== session || !u) return;
      B().play(u); await sleep(380); if (my !== session) return;
      const c = new (B().Chess)(B().fen());
      if (c.isCheckmate() || c.isGameOver()) {
        const pct = Math.round(good / Math.max(1, moves) * 100), win = moves >= 4 && pct >= 70;
        return onDone({ win, summary: 'You lasted ' + moves + ' moves (perfect defense: ' + Math.ceil((start?.plies || 0) / 2) + ') · ' + pct + '% longest-defense moves' });
      }
      B().busy(false);
    });
  }
  /* mastery: several positions in a row, first try, no hints */
  function runSeries(m, my, onDone) {
    const pool = m.series.map((k) => SERIES[k]).filter(Boolean);
    const order = pool.slice().sort(() => Math.random() - 0.5); let i = 0;
    const next = async () => {
      if (my !== session) return;
      if (i >= (m.need || order.length)) return onDone({ win: true, summary: (m.need || order.length) + ' in a row' });
      const g0 = order[i % order.length], g = g0.vary ? varyBest(g0) : g0; i++;
      await loadTables(); if (my !== session) return;
      B().setup({ fen: g.fen, side: g.side || 'w', opponent: 'Defender' }); B().busy(false); mark({});
      runBest({ ...g, task: i + ' of ' + (m.need || order.length) + ' · ' + g.task }, my, () => next(), true, () => onDone({ win: false, summary: 'Missed on ' + i + ' of ' + (m.need || order.length) + '. First try counts here.' }));
    };
    void next();
  }
  /* king and queen against a pawn on the 7th (centre files: always a win) */
  function genQvP() {
    const C = B().Chess;
    for (let t = 0; t < 3000; t++) {
      const pawn = pick(['d2', 'e2']), c = new C(); c.clear();
      const nb = SQS.filter((s) => dist(s, pawn) === 1 && s !== pawn[0] + '1'); const bk = pick(nb);
      let wk; do wk = pick(SQS); while (dist(wk, pawn) < 5 || dist(wk, bk) < 2);
      let q; do q = pick(SQS); while ([pawn, bk, wk].includes(q) || dist(q, bk) < 2);
      c.put({ type: 'p', color: 'b' }, pawn); c.put({ type: 'k', color: 'b' }, bk); c.put({ type: 'k', color: 'w' }, wk); c.put({ type: 'q', color: 'w' }, q);
      const fen = c.fen().replace(/ [wb] .*$/, ' w - - 0 1');
      let x; try { x = new C(fen); } catch { continue; }
      if (x.inCheck() || x.isGameOver() || new C(fen.replace(' w ', ' b ')).inCheck()) continue;
      return fen;
    }
    return 'K7/8/8/8/8/8/3pk3/7Q w - - 0 1';
  }

  /* ---------------- your style: what you go for, what costs you, where to focus ---------------- */
  function recordGame(g) {
    const apply = () => {
      const G = P.games || (P.games = []);
      const i = G.findIndex((x) => x.key === g.key); const prev = i >= 0 ? G[i] : null;
      const row = { key: g.key, at: prev?.at || g.at, side: g.side, res: g.res, mode: g.mode, plies: g.plies, acc: g.acc ?? prev?.acc ?? null, tags: g.tags, tip: g.tip, notes: g.notes || prev?.notes || undefined };
      if (i >= 0) G[i] = row; else G.push(row);
      if (G.length > 30) G.splice(0, G.length - 30);
      if (g.misses && g.misses.length && !(prev && prev.misses)) { row.misses = g.misses.length; for (const m of g.misses) if (m.fen && m.best && !tunedAway(m)) reviewAdd('game', m, g.key + ':' + m.ply); }
      else if (prev && prev.misses) row.misses = prev.misses;
      save();
    };
    if (screen) apply(); else void loadProfile().then(apply);
  }
  /* computer games already on this device: read them once so the profile has history from day one */
  function backfillGames() {
    const PL = window.familyChessPlan, log = window.familyChessCpuGames?.() || [];
    if (!PL || !log.length) return;
    const C = B().Chess, have = new Set((P.games || []).map((x) => x.key));
    for (const g of log.slice(-20)) {
      const key = 'c:' + g.id; if (have.has(key) || !Array.isArray(g.fens) || g.fens.length < 9) continue;
      try {
        const moves = movesFromFens(g.fens);
        if (moves.length < 8) continue;
        let acc = null; try { acc = JSON.parse(localStorage.getItem('chess.acc2.' + key) || 'null'); } catch { }
        const R = PL.read({ Chess: C, moves, side: g.color, acc, fens: g.fens.slice(0, moves.length), result: g.result === 'w' ? 'win' : g.result === 'l' ? 'loss' : 'draw' });
        if (!R) continue;
        P.games.push({ key, at: g.at || 0, side: g.color, res: g.result === 'w' ? 'win' : g.result === 'l' ? 'loss' : 'draw', mode: 'cpu', plies: moves.length, acc: g.acc ?? (acc ? acc[g.color] : null), tags: R.tags, tip: R.tip ? { code: R.tip.code } : null, notes: styleNotes(R) });
      } catch { /* skip odd games */ }
    }
    P.games.sort((a, b) => (a.at || 0) - (b.at || 0)); if (P.games.length > 30) P.games.splice(0, P.games.length - 30);
    save();
  }
  /* one concrete example per finding, so the profile can show "last time" */
  function styleNotes(R) { const seen = new Set(); return (R?.issues || []).filter((x) => !seen.has(x.code) && seen.add(x.code)).slice(0, 5).map((x) => ({ code: x.code, ply: x.ply, text: String(x.text || '').slice(0, 200) })); }
  /* plans fall into five broad styles */
  const STYLE_FAMILY = {
    build: { name: 'Builder', plans: ['center', 'develop', 'castle', 'centre', 'rooks'], says: 'you set up first — center pawns, pieces out, king safe' },
    attack: { name: 'Attacker', plans: ['attackK', 'attackQ', 'wing', 'checks', 'hunt'], says: 'you go after the king and look for action' },
    finish: { name: 'Finisher', plans: ['convert', 'simplify', 'passer', 'promote', 'kingUp'], says: 'you turn an edge into a win — trade down, push pawns, use your king' },
    trade: { name: 'Trader', plans: ['trades'], says: 'you like to clear the board by trading pieces' },
    defend: { name: 'Defender', plans: ['defend'], says: 'you hold firm under pressure and wait for your chance' },
  };
  /* what each plan means, and how to get more out of it */
  const PLAN_HELP = {
    center: 'Pawns on d4/e4 (or d5/e5) early. Next step: back them up with pieces so they can’t be knocked away.',
    develop: 'Knights and bishops out in the first moves. Next step: aim each one at a square or a target, not just off the back rank.',
    castle: 'King tucked away early. Next step: keep the pawns in front of it on their squares until the middlegame is settled.',
    centre: 'Pieces working through the middle. Next step: use the space — rooks to open files, pieces toward the king.',
    rooks: 'Rooks on files with no pawns. Next step: double them, or push one to the 7th rank.',
    attackK: 'Pieces and pawns aimed at the castled king. Before you push, count attackers against defenders.',
    attackQ: 'Pressure on the queenside. It works best when the center is closed and you have more space there.',
    wing: 'Most of your moves on one side of the board. Make sure the center is quiet before you commit.',
    checks: 'Lots of checks. Check when it wins something or forces the king somewhere worse — otherwise it just helps them.',
    hunt: 'You picked up material. Next step: once ahead, trade pieces and simplify.',
    simplify: 'Trading while ahead — the right idea. Keep going until it’s a simple pawn ending.',
    trades: 'Lots of trades. Great when you’re ahead; when you’re behind, keep pieces on and look for tactics.',
    defend: 'Holding off pressure. First ask what they threaten, then swap off their most dangerous piece.',
    passer: 'A pawn with nothing in its way. Push it, with the king or a rook behind it.',
    kingUp: 'Your king joined the fight in the endgame — exactly right.',
    convert: 'Extra material turned into a win. Trade pieces (not pawns) and bring your king.',
    promote: 'You made a new queen. Next step: do it faster by clearing the path first.',
  };
  function styleStats(filter = 'all') {
    const PL = window.familyChessPlan;
    const ALL = (P.games || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
    const kinds = { cpu: ALL.filter((g) => g.mode === 'cpu').length, online: ALL.filter((g) => g.mode === 'live').length };
    const G = ALL.filter((g) => filter === 'all' || (filter === 'cpu' ? g.mode === 'cpu' : g.mode === 'live')).slice(-20), N = G.length;
    const plans = {}, issues = {}, phases = { opening: { n: 0, bad: 0, loss: 0, ln: 0 }, middlegame: { n: 0, bad: 0, loss: 0, ln: 0 }, endgame: { n: 0, bad: 0, loss: 0, ln: 0 } };
    const half = Math.floor(N / 2);
    G.forEach((g, gi) => {
      for (const p of g.tags?.plans || []) { const x = plans[p] || (plans[p] = { n: 0, w: 0 }); x.n++; if (g.res === 'win') x.w++; }
      for (const k of Object.keys(g.tags?.issues || {})) { const x = issues[k] || (issues[k] = { n: 0, early: 0, late: 0, last: null }); x.n++; if (gi < half) x.early++; else x.late++; x.last = g; }
      for (const [k, v] of Object.entries(g.tags?.verdicts || {})) { const ph = phases[k]; if (!ph) continue; ph.n++; if (v === 'bad') ph.bad++; }
      for (const [k, v] of Object.entries(g.tags?.loss || {})) { const ph = phases[k]; if (ph && Number.isFinite(v) && g.acc != null) { ph.loss += v; ph.ln++; } }
    });
    const order = PL ? PL.ORDER : [];
    const costs = Object.entries(issues).map(([k, v]) => {
      /* trend only once there are enough games to compare halves */
      const trend = N >= 6 && v.n >= 2 ? (v.late / (N - half) <= v.early / half - 0.2 ? 'down' : v.late / (N - half) >= v.early / half + 0.2 ? 'up' : 'flat') : null;
      return { code: k, n: v.n, trend, last: v.last, fix: PL?.FIX[k] || { what: k } };
    }).sort((a, b) => b.n - a.n || order.indexOf(a.code) - order.indexOf(b.code));
    const goes = Object.entries(plans).map(([k, v]) => ({ code: k, ...v, name: PL?.PLAN_NAME[k] || k })).sort((a, b) => b.n - a.n);
    const best = goes.filter((g) => g.code !== 'drift' && g.n >= 2 && g.w / g.n >= 0.6).sort((a, b) => b.w / b.n - a.w / a.n || b.n - a.n)[0] || null;
    const ph = Object.entries(phases).filter(([, v]) => v.n >= 2).map(([k, v]) => ({ key: k, ...v, rate: v.bad / v.n, avg: v.ln ? v.loss / v.ln : null }));
    const score = (x) => x.rate + (x.avg != null ? x.avg / 40 : 0);
    const weakest = ph.filter((x) => x.bad > 0).sort((a, b) => score(b) - score(a))[0] || null;
    if (weakest) weakest.tie = ph.filter((x) => x !== weakest && x.rate === weakest.rate).map((x) => x.key);
    /* style: which family of plans shows up in the most games */
    const fam = Object.entries(STYLE_FAMILY).map(([k, f]) => ({ key: k, ...f, n: G.filter((g) => (g.tags?.plans || []).some((p) => f.plans.includes(p))).length })).filter((f) => f.n).sort((a, b) => b.n - a.n);
    const style = fam.length ? (fam[1] && fam[1].n >= fam[0].n * 0.75 ? [fam[0], fam[1]] : [fam[0]]) : [];
    const res = { w: 0, l: 0, d: 0 }, bySide = { w: { w: 0, l: 0, d: 0 }, b: { w: 0, l: 0, d: 0 } };
    for (const g of G) { const r = g.res === 'win' ? 'w' : g.res === 'loss' ? 'l' : 'd'; res[r]++; if (bySide[g.side]) bySide[g.side][r]++; }
    const accs = G.map((g) => g.acc).filter((v) => Number.isFinite(v));
    const series = G.filter((g) => Number.isFinite(g.acc)).map((g) => ({ acc: g.acc, res: g.res, at: g.at, g }));
    return { N, kinds, goes, costs, best, phases: ph, weakest, style, res, bySide, accs, series, wins: res.w, axes: styleAxes(G) };
  }
  /* your style as five sliders between opposites, read from the plans and mistakes in each game.
     pos: 0 = all the way left, 100 = all the way right; say: what that means for you; why: the games behind it */
  function styleAxes(G) {
    const N = G.length; if (N < 3) return { play: [], finish: [], ahead: 0 };
    const has = (g, list, k = 'plans') => list.some((x) => (k === 'plans' ? (g.tags?.plans || []).includes(x) : (g.tags?.issues || {})[x]));
    const count = (f) => G.filter(f).length, pct = (n) => Math.round(n / N * 100);
    const of = (n) => n + ' of ' + N + (N === 1 ? ' game' : ' games');
    const pick = (pos, l, m, r) => (pos < 35 ? l : pos > 65 ? r : m);
    const AGG = ['attackK', 'attackQ', 'wing', 'checks', 'hunt', 'earlyQueen'], PAT = ['center', 'develop', 'castle', 'centre', 'rooks', 'defend'];
    const out = [];
    /* 1. patient or aggressive: how each game's plans split between building up and going after things */
    let a = 0, built = 0, went = 0;
    for (const g of G) {
      const pl = g.tags?.plans || [], ag = pl.filter((x) => AGG.includes(x)).length + ((g.tags?.issues || {}).earlyQueen ? 1 : 0), pa = pl.filter((x) => PAT.includes(x)).length;
      if (pa) built++; if (ag) went++; a += ag + pa ? ag / (ag + pa) : 0.5;
    }
    const p1 = Math.round(a / N * 100);
    out.push({ l: 'Patient', r: 'Aggressive', pos: p1, why: 'Built up first in ' + of(built) + (went ? '; went after the king or material in ' + went + '.' : '; never went straight for the king or material.'),
      say: pick(p1, 'You build before you strike: center pawns, pieces out, king safe. A strong habit. Once you’re set up, pick a target, or the game drifts.',
        'You mix setting up with going on the attack.', 'You go after the king and material early. Exciting — but count your attackers against their defenders first, and finish developing so the attack doesn’t run dry.') });
    /* 2. keeps pieces or trades them */
    const tr = count((g) => has(g, ['trades', 'simplify', 'convert'])), behind = count((g) => has(g, ['tradeBehind'], 'issues')), p2 = pct(tr);
    out.push({ l: 'Keeps pieces', r: 'Trades pieces', pos: p2, why: 'Traded pieces off in ' + of(tr) + (behind ? ', ' + behind + ' of them while behind' : '') + '.',
      say: pick(p2, 'You keep pieces on the board. More pieces means more tactics, for both sides, so check what’s hanging every move.',
        'You trade when it suits you.', 'You like to swap pieces off. Perfect when you’re ahead') + (p2 > 65 ? (behind ? ', but you also trade when behind — then keep pieces on and look for chances.' : '; when you’re behind, keep pieces on instead.') : '') });
    /* 3. solid or loose: pieces left hanging, forks walked into, mates allowed */
    const loose = count((g) => has(g, ['hung', 'forked', 'backRank', 'mated'], 'issues')), p3 = pct(loose);
    out.push({ l: 'Solid', r: 'Loose', pos: p3, why: 'A piece was left loose, forked or mated in ' + of(loose) + '.',
      say: pick(p3, 'You rarely leave pieces loose — opponents have to earn their wins.', 'Now and then a piece gets left unprotected.',
        'Loose pieces decide more of your games than anything else. Before each move, ask: what can my opponent take next?') });
    /* 4. punishes slips or misses them */
    const missed = count((g) => has(g, ['missedMate', 'missedFree', 'missedFork', 'missedBest'], 'issues')), p4 = pct(missed);
    out.push({ l: 'Punishes mistakes', r: 'Misses chances', pos: p4, why: 'A free piece, fork or mate went unplayed in ' + of(missed) + '.',
      say: pick(p4, 'When your opponent slips, you usually make them pay.', 'Sometimes a chance your opponent gives you goes by.',
        'Your opponents often hand you something — a free piece, a fork, a mate — and it slips by. Start each move by looking at every check and capture.') });
    /* 5. quick games or long grinds: game length and how often it reaches an endgame */
    const avgPly = G.reduce((x, g) => x + (g.plies || 0), 0) / N, ends = count((g) => g.tags?.verdicts?.endgame);
    const p5 = Math.round(Math.max(0, Math.min(100, (avgPly - 40) / 80 * 100)) * 0.6 + pct(ends) * 0.4);
    out.push({ l: 'Quick games', r: 'Long grinds', pos: p5, why: 'Games last ' + Math.round(avgPly / 2) + ' moves on average; ' + of(ends) + ' reached an endgame.',
      say: pick(p5, 'Your games are decided early, in the opening or middlegame, so the first 20 moves matter most for you.', 'Your games run a normal length; some reach an endgame.',
        'You play long games and grind toward the endgame — a patient style. Endgame skills (an active king, pawn races) pay off most for you.') });
    /* 6. how the opening goes: pieces out early, or a slow / queen-first start */
    const dev = count((g) => has(g, ['develop', 'castle'])), slow = count((g) => has(g, ['slowDev', 'earlyQueen'], 'issues'));
    const p6 = Math.round(Math.max(0, Math.min(100, ((dev - slow) / N + 1) / 2 * 100)));
    out.push({ l: 'Slow start', r: 'Quick development', pos: p6, why: 'Got pieces out or castled early in ' + of(dev) + (slow ? '; a slow or queen-first start in ' + slow + '.' : '.'),
      say: pick(p6, 'Your openings start slowly — pieces stay home or the queen comes out first. Knights and bishops out, castle, then the queen.',
        'Some openings go smoothly, some start slowly.', 'You get your pieces out and your king safe quickly. That gives you an easy middlegame.') });

    /* how you finish: from games where you got a rook or more ahead (tags.finish, read since 2026-11-19) */
    const F = G.filter((g) => g.tags?.finish), fin = [];
    if (F.length >= 2) {
      const won = F.filter((g) => g.res === 'win'), mates = F.filter((g) => g.tags.finish.mate).length;
      const f1 = Math.round(won.length / F.length * 100);
      fin.push({ l: 'Lets wins slip', r: 'Closes out wins', pos: f1, why: 'A rook or more ahead in ' + F.length + ' games: won ' + won.length + (mates ? ', ' + mates + ' by checkmate' : '') + '.',
        say: pick(f1, 'Big leads often don’t turn into wins. Once you’re well ahead, slow down: guard your pieces, trade, and walk the king into a mate.',
          'You win some big leads and let others get away.', 'When you get well ahead, you bring it home.') });
      const mv = F.reduce((x, g) => x + g.tags.finish.mine, 0), ck = F.reduce((x, g) => x + g.tags.finish.checks, 0);
      const room = F.reduce((x, g) => x + g.tags.finish.room, 0) / F.length, cr = ck / Math.max(1, mv);
      const f2 = Math.round(Math.max(0, Math.min(100, 100 - room / 5 * 70 - cr * 30)));
      fin.push({ l: 'Chases with checks', r: 'Boxes the king in', pos: f2, why: 'Once ahead, ' + ck + ' of your ' + mv + ' moves were checks; their king had about ' + room.toFixed(1) + ' moves left each turn.',
        say: pick(f2, 'Once you’re winning, you chase the king with checks and it keeps finding room. Take its squares away first — like the rook ladder — then check.',
          'You mix checks with taking squares away.', 'You squeeze the king before you check — exactly how mates are built.') });
      if (won.length) {
        const m = won.reduce((x, g) => x + Math.max(0, (g.plies || 0) - g.tags.finish.up) / 2, 0) / won.length;
        const f3 = Math.round(Math.max(0, Math.min(100, 100 - (m - 6) / 30 * 100)));
        fin.push({ l: 'Slow to finish', r: 'Finishes fast', pos: f3, why: 'From a rook up, your wins took about ' + Math.round(m) + ' more moves.',
          say: pick(f3, 'Won positions take you a while to finish. The queen, rook and two-rook mates in the Endgame Academy make this much quicker.',
            'You finish wins at a steady pace.', 'Once you’re ahead, you finish quickly.') });
      }
    }
    const up = count((g) => has(g, ['kingUp'])), passive = count((g) => has(g, ['passiveKing'], 'issues'));
    if (up + passive >= 2) {
      const f4 = Math.round(up / (up + passive) * 100);
      fin.push({ l: 'King hides', r: 'King joins in', pos: f4, why: 'In the endgame your king got active in ' + up + (up === 1 ? ' game' : ' games') + ' and stayed back in ' + passive + '.',
        say: pick(f4, 'In endgames your king stays home. With the queens gone it’s a strong piece — walk it to the center.',
          'Sometimes your king helps in the endgame, sometimes it waits.', 'Your king joins the fight in the endgame — exactly right.') });
    }
    return { play: out, finish: fin, ahead: F.length };
  }
  /* which end of a slider is a strength, which is costing you games, and which is just a style */
  const TRAIT_GOOD = new Set(['Solid', 'Punishes mistakes', 'Quick development', 'Closes out wins', 'Boxes the king in', 'Finishes fast', 'King joins in']);
  const TRAIT_BAD = new Set(['Loose', 'Misses chances', 'Slow start', 'Lets wins slip', 'Chases with checks', 'Slow to finish', 'King hides']);
  const traitTone = (t) => (TRAIT_GOOD.has(t) ? 'good' : TRAIT_BAD.has(t) ? 'bad' : '');
  /* games read before finishing was tracked: read computer games again (their positions are on this device) */
  function fillFinish() {
    const PL = window.familyChessPlan, C = B()?.Chess, log = window.familyChessCpuGames?.() || []; if (!PL || !C) return;
    let changed = false;
    for (const g of P.games || []) {
      if (g.fin || !g.tags || g.tags.finish || !g.key?.startsWith('c:')) continue;
      g.fin = 1; changed = true;
      const x = log.find((y) => y.id === g.key.slice(2)); if (!x || !Array.isArray(x.fens)) continue;
      try {
        const moves = movesFromFens(x.fens);
        const R = PL.read({ Chess: C, moves, side: x.color, fens: x.fens.slice(0, moves.length) });
        if (R?.tags.finish) g.tags.finish = R.tags.finish;
      } catch { /* optional */ }
    }
    if (changed) save();
  }
  /* the profile's top finding (with practice behind it) becomes the recommended chapter */
  function styleFocus(S = styleStats()) {
    if (S.N < 3) return null;
    const top = S.costs.find((c) => (c.fix.chapter || c.fix.lesson) && c.n / S.N >= 0.3);
    if (!top) return null;
    if (top.fix.chapter) { const ch = CHAPTERS.find((c) => c.id === top.fix.chapter); if (!ch || chapterDone(ch) || !chapterOpen(ch)) return null; return { ...top, ch }; }
    if (P.lessons[top.fix.lesson]?.mastered || !lessonOpen(top.fix.lesson)) return null;
    return { ...top, lesson: top.fix.lesson };
  }
  /* what to work on: the recommendation above, else the most frequent finding that has practice behind it */
  function focusPick(S) {
    const F = styleFocus(S); if (F) return { ...F, strict: true };
    const c = S.costs[0]; if (!c || !(c.fix.chapter || c.fix.lesson)) return null;
    return { ...c, ch: c.fix.chapter ? CHAPTERS.find((x) => x.id === c.fix.chapter) : null, lesson: c.fix.lesson };
  }
  /* the hub card's line: your style, then the thing to work on (or your record) */
  function styleLine() {
    let S; try { S = styleStats(); } catch { return 'What you go for, what costs you, what to fix'; }
    if (S.N < 3) return 'Builds up from your games' + (S.N ? ' · ' + (3 - S.N) + ' more to go' : '');
    const F = focusPick(S), name = S.style.length ? S.style.map((f) => f.name).join(' & ') : 'Still forming';
    return name + ' · ' + (F && (F.ch || F.fix.title) ? 'focus: ' + (F.ch ? F.ch.title : F.fix.title).toLowerCase() : S.res.w + '–' + S.res.l + '–' + S.res.d + ' in your last ' + S.N);
  }
  let STYLE_FILTER = 'all';
  /* open the game a profile entry came from (computer games are read again; online games open on the board) */
  function openStyleGame(g) {
    if (!g?.key) return;
    if (g.key.startsWith('c:')) {
      const c = (window.familyChessCpuGames?.() || []).find((x) => x.id === g.key.slice(2));
      if (c) openCpuRead({ fens: c.fens, side: c.color, res: c.result, title: 'vs Computer · Level ' + c.level });
    } else if (g.key.startsWith('g:')) { close(); setTimeout(() => window.familyChessOpenMatch?.(g.key.slice(2), 'play'), 60); }
  }
  const canOpen = (g) => !!g && (g.key?.startsWith('g:') || (g.key?.startsWith('c:') && (window.familyChessCpuGames?.() || []).some((x) => x.id === g.key.slice(2))));
  /* the concrete example for a finding: stored with newer games, read again for older computer games */
  function styleExample(c) {
    const g = c.last; if (!g) return null;
    const n = (g.notes || []).find((x) => x.code === c.code); if (n) return n.text;
    if (g.key?.startsWith('c:')) {
      try {
        const PL = window.familyChessPlan, C = B()?.Chess, x = (window.familyChessCpuGames?.() || []).find((y) => y.id === g.key.slice(2));
        if (PL && C && x && Array.isArray(x.fens)) {
          const moves = movesFromFens(x.fens);
          const R = PL.read({ Chess: C, moves, side: x.color, fens: x.fens.slice(0, moves.length) });
          const hit = R?.issues.find((y) => y.code === c.code); if (hit) { g.notes = styleNotes(R); save(); return hit.text; }
        }
      } catch { /* example is optional */ }
    }
    return null;
  }
  const shortDate = (t) => (t ? new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '');
  /* accuracy, game by game: a small line chart with one dot per game, colored by the result.
     Tap (or focus and press Enter on) a dot to see that game underneath, with a way to open it. -> [chart, caption] */
  function accSpark(series) {
    /* drawn at the chart's real width (no stretching), so dots stay round and the line keeps its weight */
    const H = 76, pad = 8, n = series.length;
    const lo = Math.max(0, Math.min(...series.map((s) => s.acc)) - 4), hi = Math.min(100, Math.max(...series.map((s) => s.acc)) + 4);
    const avg = series.reduce((a, s) => a + s.acc, 0) / n, f = (v) => v.toFixed(1);
    const what = (s) => [shortDate(s.at), s.g?.mode === 'cpu' ? 'vs computer' : s.g?.mode === 'live' ? 'online' : '', s.res === 'win' ? 'won' : s.res === 'loss' ? 'lost' : 'drawn', 'accuracy ' + Math.round(s.acc)].filter(Boolean).join(' · ');
    const draw = (W) => {
      const x = (i) => pad + (n === 1 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (n - 1)), y = (v) => H - pad - (v - lo) / Math.max(1, hi - lo) * (H - 2 * pad);
      /* a smooth line that never overshoots the dots (monotone cubic), with a soft fade underneath */
      const P = series.map((s, i) => [x(i), y(s.acc)]), slope = [], m = [];
      for (let i = 0; i < n - 1; i++) slope[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]);
      for (let i = 0; i < n; i++) m[i] = i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
      for (let i = 0; i < n - 1; i++) {
        if (!slope[i]) { m[i] = m[i + 1] = 0; continue; }
        const a = m[i] / slope[i], c = m[i + 1] / slope[i], q = a * a + c * c;
        if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * slope[i]; m[i + 1] = t * c * slope[i]; }
      }
      let line = n > 1 ? 'M' + f(P[0][0]) + ' ' + f(P[0][1]) : '';
      for (let i = 0; i < n - 1; i++) {
        const h = (P[i + 1][0] - P[i][0]) / 3;
        line += ' C' + f(P[i][0] + h) + ' ' + f(P[i][1] + m[i] * h) + ' ' + f(P[i + 1][0] - h) + ' ' + f(P[i + 1][1] - m[i + 1] * h) + ' ' + f(P[i + 1][0]) + ' ' + f(P[i + 1][1]);
      }
      const area = n > 1 ? line + ' L' + f(P[n - 1][0]) + ' ' + H + ' L' + f(P[0][0]) + ' ' + H + ' Z' : '';
      const at = (i) => 'cx="' + f(P[i][0]) + '" cy="' + f(P[i][1]) + '"';
      const dots = series.map((s, i) => '<circle ' + at(i) + ' r="' + (i === picked ? 5.6 : 4) + '" class="dot ' + (s.res === 'win' ? 'w' : s.res === 'loss' ? 'l' : 'd') + (i === picked ? ' on' : '') + '"/>').join('');
      const hits = series.map((s, i) => '<circle ' + at(i) + ' r="14" class="hit" tabindex="0" role="button" aria-label="' + what(s) + '"/>').join('');
      return '<svg viewBox="0 0 ' + f(W) + ' ' + H + '" role="group" aria-label="Accuracy in each of your last ' + n + ' games, average ' + avg.toFixed(1) + '">' +
        '<defs><linearGradient id="trSparkFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".9" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
        (n > 1 ? '<path d="' + area + '" class="area" fill="url(#trSparkFade)"/>' : '') +
        '<line x1="' + pad + '" x2="' + f(W - pad) + '" y1="' + f(y(avg)) + '" y2="' + f(y(avg)) + '" class="avg"/>' +
        (n > 1 ? '<path d="' + line + '" class="ln"/>' : '') + dots + hits + '</svg>';
    };
    let picked = -1, drawnW = 300;
    const box = el('div', 'tr-spark');
    const cap = el('div', 'tr-spark-pick', 'Tap a dot to see that game.');
    const pick = (i) => {
      picked = i;
      box.querySelectorAll('circle.dot').forEach((d, k) => { d.classList.toggle('on', k === i); d.setAttribute('r', k === i ? '5.6' : '4'); });
      const s = series[i]; cap.replaceChildren(el('span', '', what(s))); cap.classList.add('on');
      if (canOpen(s.g)) cap.append(btn('Open ›', 'tr-chip tr-mini-link', () => openStyleGame(s.g)));
    };
    const render = (W) => {
      drawnW = W; box.innerHTML = draw(W);
      box.querySelectorAll('circle.hit').forEach((h, i) => {
        h.addEventListener('click', () => pick(i));
        h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } });
      });
    };
    render(300);
    const fit = () => { const w = box.clientWidth; if (w > 40 && Math.abs(w - drawnW) > 1) render(w); };
    requestAnimationFrame(fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(box);
    return [box, cap];
  }
  function openStyle() {
    session++; screen = 'style'; PATH = null; RETURN = null; top.hidden = true; panel.hidden = true; B().onMove(null); B().onTap(null); mark({});
    try { backfillGames(); fillFinish(); } catch { /* history is optional */ }
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    hub.classList.add('tr-style-page');   /* its own calm palette: your color stays out of this page */
    let S = styleStats(STYLE_FILTER);
    if (STYLE_FILTER !== 'all' && S.N < 3) { STYLE_FILTER = 'all'; S = styleStats('all'); }
    hub.append(backHead('Your style', openHub), el('p', 'tr-note', S.N ? 'Read from your last ' + S.N + (S.N === 1 ? ' game' : ' games') + (STYLE_FILTER === 'cpu' ? ' against the computer' : STYLE_FILTER === 'online' ? ' online' : ' — online and against the computer') + '. Every finished game adds to it.' : 'Your style builds up from your games. After each game, the end card reads your plan — it all collects here.'));
    if (S.kinds.cpu >= 3 && S.kinds.online >= 3) {
      const seg = el('div', 'tr-seg tr-style-seg');
      for (const [v, label] of [['all', 'All'], ['online', 'Online'], ['cpu', 'Computer']]) seg.append(btn(label, STYLE_FILTER === v ? 'on' : '', () => { STYLE_FILTER = v; openStyle(); }));
      hub.append(seg);
    }
    if (S.N < 3) { hub.append(el('div', 'tr-empty', S.N ? 'Play ' + (3 - S.N) + ' more ' + (3 - S.N === 1 ? 'game' : 'games') + ' and your profile appears here.' : 'Finish a game against the computer or a friend to start your profile.')); hub.hidden = false; return; }
    const card = (title, cls) => { const c = el('div', 'tr-style-card' + (cls ? ' ' + cls : '')); if (title) c.append(el('span', 'tr-label', title)); hub.append(c); return c; };
    /* a row: the finding (with its Practice link on the right), then how often and any trend, then the bar */
    const bar = (label, n, of, sub, tone) => {
      const r = el('div', 'tr-bar-row' + (tone ? ' ' + tone : '')), t = el('div', 'tr-bar-top'), meta = el('div', 'tr-bar-meta');
      t.append(el('b', '', label)); meta.append(el('span', 'cnt', sub || n + ' of ' + of));
      const b = el('div', 'tr-bar'); const i = el('i'); i.style.width = Math.round(n / Math.max(1, of) * 100) + '%'; b.append(i);
      r.append(t, meta, b); return r;
    };
    /* tap a row to open its detail underneath */
    const expandable = (row, fill) => {
      row.classList.add('tap'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-expanded', 'false');
      const more = el('div', 'tr-row-more'); more.hidden = true; row.append(more);
      const toggle = (e) => { if (e.target.closest('button')) return; const on = more.hidden; if (on && !more.childNodes.length) fill(more); more.hidden = !on; row.setAttribute('aria-expanded', String(on)); row.classList.toggle('open', on); };
      row.addEventListener('click', toggle);
      row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(e); } });
      return row;
    };

    /* summary: your style in a word, your record, and accuracy game by game */
    const hero = card('', 'tr-style-hero');
    const kind = el('div', 'tr-style-kind');
    kind.append(el('span', 'tr-label', 'Your style'), el('b', '', S.style.length ? S.style.map((f) => f.name).join(' & ') : 'Still forming'));
    const says = S.style.map((f) => f.says);
    kind.append(el('p', '', says.length ? 'Across these games, ' + (says.length > 1 ? says[0] + ', and ' + says[1] : says[0]) + '.' : 'No style stands out yet — it sharpens as you play.'));
    hero.append(kind);
    /* your clearest traits from the sliders below, as chips: green = a strength, red = costing you games */
    const traits = [...S.axes.play, ...S.axes.finish].filter((x) => x.pos < 35 || x.pos > 65).map((x) => (x.pos < 35 ? x.l : x.r));
    if (traits.length) {
      const tw = el('div', 'tr-traits'), rank = { bad: 0, good: 1, '': 2 };
      for (const t of traits.sort((a, b) => rank[traitTone(a)] - rank[traitTone(b)]).slice(0, 6)) tw.append(el('span', 'tr-trait ' + traitTone(t), t));
      hero.append(tw);
    }
    const n = S.res.w + S.res.l + S.res.d, avg = S.accs.length ? S.accs.reduce((a, b) => a + b, 0) / S.accs.length : null;
    const stats = el('div', 'tr-style-stats');
    const stat = (big, small, cls) => { const x = el('div', cls || ''); x.append(el('b', '', big), el('span', '', small)); stats.append(x); };
    stat(S.res.w + '–' + S.res.l + '–' + S.res.d, 'W–L–D');
    stat(n ? Math.round(S.res.w / n * 100) + '%' : '–', 'win rate', S.res.w / Math.max(1, n) >= 0.5 ? 'good' : '');
    stat(avg != null ? avg.toFixed(0) : '–', 'avg accuracy');
    hero.append(stats);
    const sideLine = ['w', 'b'].filter((c) => S.bySide[c].w + S.bySide[c].l + S.bySide[c].d).map((c) => 'As ' + (c === 'w' ? 'White' : 'Black') + ' ' + S.bySide[c].w + '–' + S.bySide[c].l + '–' + S.bySide[c].d);
    if (sideLine.length) hero.append(el('p', 'tr-style-sides', sideLine.join('  ·  ')));
    if (S.series.length >= 2) {
      const sp = el('div', 'tr-spark-wrap'); const h = Math.floor(S.series.length / 2), mean = (a) => a.reduce((x, y) => x + y.acc, 0) / a.length;
      const before = mean(S.series.slice(0, h)), after = mean(S.series.slice(h));
      const head = el('div', 'tr-spark-head'); head.append(el('span', '', 'Accuracy, game by game'), el('em', after - before >= 1.5 ? 'up' : after - before <= -1.5 ? 'down' : '', after - before >= 1.5 ? '▲ ' + before.toFixed(0) + ' → ' + after.toFixed(0) : after - before <= -1.5 ? '▼ ' + before.toFixed(0) + ' → ' + after.toFixed(0) : 'Steady'));
      const key = el('div', 'tr-spark-key'); key.innerHTML = '<span><i class="w"></i>Won</span><span><i class="l"></i>Lost</span><span><i class="d"></i>Drawn</span><span><i class="avg"></i>Average</span>';
      const [chart, cap] = accSpark(S.series);
      sp.append(head, chart, key, cap); hero.append(sp);
    }

    /* focus: the one thing to work on */
    const F = focusPick(S);
    if (F) {
      const f = el('div', 'tr-focus'); f.append(el('span', 'tr-label', 'Focus next'), el('b', '', F.fix.what), el('p', '', 'Showed up in ' + F.n + ' of your last ' + S.N + ' games. ' + (F.ch ? 'The "' + F.ch.title + '" chapter drills exactly this' + (F.strict ? ', so it is now your recommended next step.' : '.') : 'The "' + F.fix.title + '" lesson in the Academy covers it.')));
      const shut = F.ch ? !chapterOpen(F.ch) : F.lesson ? !lessonOpen(F.lesson) : false;
      if (shut) f.append(el('p', 'tr-muted', opensOn(F.ch ? TOPIC_DAY[F.ch.id] : LESSON_DAY[F.lesson]) + ' — until then, Spot the threat trains the same habit.'), btn('Spot the threat', 'primary', () => { PATH = null; RETURN = withLabel(() => openStyle(), 'Your style'); startThreat(); }, 'play'));
      else f.append(btn('Practice: ' + (F.ch ? F.ch.title : F.fix.title), 'primary', () => (F.ch ? openChapter(F.ch) : (() => { const l = lessonById(F.lesson); if (l) startLesson(l); })()), 'play'));
      hub.append(f);
    }

    /* how you play and how you finish: sliders between opposites */
    const sliders = (title, list, note) => {
      const hp = card(title, 'tr-axes');
      if (note) hp.append(el('p', 'tr-muted tr-axes-note', note));
      for (const x of list) {
        const lean = x.pos < 35 ? 'l' : x.pos > 65 ? 'r' : 'm', tone = lean === 'm' ? '' : traitTone(lean === 'l' ? x.l : x.r);
        const row = el('div', 'tr-axis');
        const ends = el('div', 'tr-axis-ends'); ends.append(el('b', lean === 'l' ? 'on ' + tone : '', x.l), el('b', lean === 'r' ? 'on ' + tone : '', x.r));
        const track = el('div', 'tr-axis-track'), at = Math.max(4, Math.min(96, x.pos)), dot = el('i'), fill = el('em', tone);
        dot.style.left = at + '%'; fill.style.left = Math.min(50, at) + '%'; fill.style.width = Math.abs(at - 50) + '%'; track.append(el('span'), fill, dot);
        track.setAttribute('role', 'img'); track.setAttribute('aria-label', x.l + ' to ' + x.r + ': ' + (lean === 'm' ? 'in between' : 'leans ' + (lean === 'l' ? x.l : x.r).toLowerCase()));
        row.append(ends, track, el('p', '', x.say), el('p', 'tr-axis-why', x.why));
        hp.append(row);
      }
    };
    if (S.axes.play.length) sliders('How you play', S.axes.play);
    if (S.N >= 3) sliders('How you finish', S.axes.finish, S.axes.finish.length < 2 ? 'These fill in from games where you get a rook or more ahead' + (S.axes.ahead ? ' — ' + (2 - Math.min(2, S.axes.ahead)) + ' more to go.' : '. Every game from now on counts.') : '');

    const c1 = card('What you go for');
    S.goes.filter((g) => g.code !== 'drift').slice(0, 5).forEach((g) => {
      const r = bar(g.name, g.n, S.N, g.n + ' of ' + S.N + ' games' + (g.n >= 2 ? ' · won ' + g.w : ''));
      if (S.best && S.best.code === g.code) r.querySelector('.tr-bar-meta').append(el('span', 'tr-pill-good', 'Wins most'));
      if (PLAN_HELP[g.code]) expandable(r, (m) => {
        m.append(el('p', '', PLAN_HELP[g.code]));
        if (g.n >= 2) m.append(el('p', 'tr-row-stat', 'When you play this: won ' + g.w + ' of ' + g.n + ' (' + Math.round(g.w / g.n * 100) + '%).'));
      });
      c1.append(r);
    });
    if (!c1.querySelector('.tr-bar-row')) c1.append(el('p', 'tr-muted', 'No clear plan shows up yet — the profile sharpens as you play.'));
    else if (S.best) c1.append(el('p', 'tr-muted', 'You win most when you ' + ({ center: 'take the center', develop: 'develop quickly', castle: 'castle early', centre: 'play through the center', rooks: 'put rooks on open files', attackK: 'attack the king', attackQ: 'press on the queenside', wing: 'play on one wing', checks: 'keep checking', hunt: 'win material', simplify: 'trade down while ahead', trades: 'trade pieces', defend: 'defend first', passer: 'push a passed pawn', kingUp: 'use your king', convert: 'convert extra material', promote: 'make a queen' }[S.best.code] || S.best.name.toLowerCase()) + ' — ' + S.best.w + ' of ' + S.best.n + ' games.'));

    const c2 = card('What costs you');
    const practiceFor = (c) => () => { if (c.fix.chapter) { const ch = CHAPTERS.find((x) => x.id === c.fix.chapter); if (ch) openChapter(ch); } else { const l = lessonById(c.fix.lesson); if (l) startLesson(l); } };
    if (S.costs.length) S.costs.slice(0, 5).forEach((c) => {
      const r = bar(c.fix.what, c.n, S.N, c.n + ' of ' + S.N + ' games', 'warn');
      if (c.trend === 'down') r.querySelector('.tr-bar-meta').append(el('span', 'tr-pill-good', 'Improving'));
      else if (c.trend === 'up') r.querySelector('.tr-bar-meta').append(el('span', 'tr-pill-bad', 'More often lately'));
      const day = c.fix.chapter ? TOPIC_DAY[c.fix.chapter] : LESSON_DAY[c.fix.lesson];
      if (c.fix.chapter ? chapterOpen(CHAPTERS.find((x) => x.id === c.fix.chapter) || {}) : c.fix.lesson && lessonOpen(c.fix.lesson)) r.querySelector('.tr-bar-top').append(btn('Practice ›', 'tr-chip tr-mini-link', practiceFor(c)));
      else if (c.fix.chapter || c.fix.lesson) r.querySelector('.tr-bar-top').append((() => { const x = el('span', 'tr-chip dim', day != null ? ' Day ' + (day + 1) : ' After the course'); x.insertAdjacentHTML('afterbegin', LOCK_SM); return x; })());
      expandable(r, (m) => {
        const ex = styleExample(c);
        m.append(el('span', 'tr-row-sub', 'Latest' + (c.last?.at ? ' · ' + shortDate(c.last.at) : '') + (c.last ? ' · ' + (c.last.mode === 'cpu' ? 'vs computer' : 'online') + ', ' + (c.last.res === 'win' ? 'won' : c.last.res === 'loss' ? 'lost' : 'drawn') : '')));
        m.append(el('p', '', ex || 'This came up in that game — open it to see where.'));
        if (canOpen(c.last)) m.append(btn('Open that game ›', 'tr-chip tr-mini-link tr-row-open', () => openStyleGame(c.last)));
      });
      c2.append(r);
    });
    else c2.append(el('p', 'tr-muted', 'Nothing keeps repeating. Nice.'));

    const c3 = card('By phase');
    const NAMES = { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' };
    const tiles = el('div', 'tr-phase-tiles');
    for (const key of ['opening', 'middlegame', 'endgame']) {
      const p = S.phases.find((x) => x.key === key), weak = S.weakest && S.weakest.key === key;
      const t = el('div', 'tr-phase-tile' + (weak ? ' weak' : '') + (p ? '' : ' none'));
      t.append(el('span', 'nm', NAMES[key]));
      if (p) {
        const pct = Math.round((p.n - p.bad) / p.n * 100);
        t.append(el('b', '', pct + '%'), el('span', 'sub', 'solid in ' + (p.n - p.bad) + ' of ' + p.n));
        const m = el('div', 'tr-bar'); const i = el('i'); i.style.width = pct + '%'; m.append(i); t.append(m);
        if (weak) t.append(el('em', '', 'Weakest'));
      } else t.append(el('b', '', '–'), el('span', 'sub', 'not enough games yet'));
      tiles.append(t);
    }
    c3.append(tiles);
    const lo = (k) => 'the ' + NAMES[k].toLowerCase(), W = S.weakest;
    const why = W && (W.tie.length ? NAMES[W.key] + ' and ' + W.tie.map((k) => NAMES[k].toLowerCase()).join(' and ') + ' tie at ' + Math.round((1 - W.rate) * 100) + '%, but ' + lo(W.key) + ' cost you more accuracy. ' : NAMES[W.key] + ' is where things went wrong most often. ');
    if (S.weakest) c3.append(el('p', 'tr-muted', why + { opening: 'Develop knights and bishops first, castle early, and don’t move a piece twice.', middlegame: 'Before each move, check what your opponent threatens — the Spot the threat and Blunder check drills train exactly that.', endgame: 'The Academy’s pawn and rook lessons, plus king activity, turn these around fastest.' }[S.weakest.key]));
    /* and a way straight into the drill that trains it */
    const train = S.weakest && { middlegame: ['Spot the threat ›', () => { PATH = null; RETURN = withLabel(() => openStyle(), 'Your style'); startThreat(); }], endgame: ['Endgame Academy ›', () => openAcademy()] }[S.weakest.key];
    if (train) c3.append(btn(train[0], 'tr-chip tr-mini-link tr-card-link', train[1]));
    hub.hidden = false; hub.scrollTop = 0;
  }

  /* ================================================================== matches: your W/L/D record and every finished game
     Humans = online games that ended with a result (ended/abandoned games never count); Computer = games on this device. */
  let MATCH_FILTER = 'all';
  async function loadHumanMatches() {
    // The online-game query lives in chess-online.js (training never touches online game tables).
    if (uid === 'local' || !window.familyChessFinishedMatches) return [];
    return (await window.familyChessFinishedMatches(uid)).map((g) => ({ ...g, acc: g.acc ?? window.familyChessAccuracy?.cached?.('g:' + g.id)?.[g.side] ?? null }));
  }
  function computerMatches() {
    return (window.familyChessCpuGames?.() || []).filter((g) => ['w', 'l', 'd'].includes(g.result)).map((g) => ({
      kind: 'cpu', id: g.id, fens: g.fens, title: 'vs Computer · Level ' + g.level, side: g.color, res: g.result, reason: g.reason || '', at: g.at || 0, acc: typeof g.acc === 'number' ? g.acc : null,
    }));
  }
  async function openMatchesPage(filter) {
    if (filter) MATCH_FILTER = filter;
    session++; const my = session; screen = 'matches'; PATH = null; RETURN = null; top.hidden = true; panel.hidden = true; B().onMove(null); B().onTap(null); mark({});
    hub.classList.remove('tr-sg-page', 'tr-ed-page', 'tr-style-page'); hub.replaceChildren();
    hub.append(backHead('Matches', openHub), el('p', 'tr-note', 'Every game that finished with a win, loss or draw. Games that were ended early never count.'));
    const segRow = el('div', 'tr-seg tr-match-seg');
    for (const [v, label] of [['all', 'All'], ['human', 'Humans'], ['cpu', 'Computer']]) { const b = btn(label, MATCH_FILTER === v ? 'on' : '', () => openMatchesPage(v)); b.setAttribute('aria-pressed', String(MATCH_FILTER === v)); segRow.append(b); }
    hub.append(segRow);
    const body = el('div'); body.append(el('p', 'tr-about-foot', 'Loading…')); hub.append(body); hub.hidden = false; hub.scrollTop = 0;
    let human = [], err = null;
    if (MATCH_FILTER !== 'cpu') { try { human = await loadHumanMatches(); } catch (e) { err = e; } }
    if (my !== session) return;
    const cpu = MATCH_FILTER !== 'human' ? computerMatches() : [];
    const list = (MATCH_FILTER === 'human' ? human : MATCH_FILTER === 'cpu' ? cpu : human.concat(cpu)).sort((a, b) => b.at - a.at);
    body.replaceChildren();
    if (err) body.append(el('p', 'tr-note', 'Couldn’t load online games: ' + (err.message || err)));
    const w = list.filter((g) => g.res === 'w').length, l = list.filter((g) => g.res === 'l').length, d = list.filter((g) => g.res === 'd').length, n = w + l + d;
    const accs = list.map((g) => g.acc).filter((v) => Number.isFinite(v));
    /* the record: win rate beside the won / lost / drawn counts and the split as one bar; then the average
       accuracy and the full stats pages as rows of the same card */
    const rec = el('div', 'tr-record'), sum = el('div', 'tr-record-sum'), top2 = el('div', 'tr-record-top');
    const big = el('div', 'tr-record-big'); big.append(el('b', '', n ? Math.round(w / n * 100) + '%' : '–'), el('span', '', n ? 'won of ' + n + (n === 1 ? ' game' : ' games') : 'no games yet'));
    const nums = el('div', 'tr-record-nums');
    for (const [v, k, c] of [[w, 'Won', 'w'], [l, 'Lost', 'l'], [d, 'Drawn', 'd']]) { const x = el('div', c); x.append(el('b', '', String(v)), el('span', '', k)); nums.append(x); }
    const bar = el('div', 'tr-record-bar'); for (const [v, c] of [[w, 'w'], [d, 'd'], [l, 'l']]) if (v) { const i = el('i', c); i.style.flexGrow = String(v); bar.append(i); }
    bar.setAttribute('aria-hidden', 'true');
    top2.append(big, nums); sum.append(top2, bar); rec.append(sum);
    if (accs.length) { const a = el('div', 'tr-record-row'); a.append(el('span', '', 'Average accuracy'), el('b', '', (accs.reduce((a, b) => a + b, 0) / accs.length).toFixed(1))); rec.append(a); }
    const go = (label, fn) => { const b = el('button', 'tr-record-row tr-record-link'); b.type = 'button'; const c = el('span', 'tr-chev', '›'); c.setAttribute('aria-hidden', 'true'); b.append(el('span', '', label), c); b.addEventListener('click', fn); rec.append(b); };
    if (MATCH_FILTER !== 'cpu') go('Full stats vs humans', () => { if (uid !== 'local') void window.familyChessStats?.openPlayers(api(), uid); });
    if (MATCH_FILTER !== 'human') go('Full stats vs computer', () => window.familyChessStats?.openComputer(0));
    body.append(rec);
    if (!list.length) { body.append(el('div', 'tr-empty', MATCH_FILTER === 'cpu' ? 'Finish a game against the computer and it shows up here.' : 'Finish a game against a friend and it shows up here.')); return; }
    const REASON = { checkmate: 'Checkmate', resignation: 'Resigned', timeout: 'On time', stalemate: 'Stalemate', agreement: 'Agreed draw', repetition: 'Repetition', 'insufficient material': 'Insufficient material' };
    /* the games, newest first; accuracy is labelled once, over its column */
    const head = el('div', 'tr-match-head'); head.append(el('span', '', list.length > 100 ? 'Last 100 games' : 'Games'));
    if (accs.length) { const c = el('span', 'tr-chev', '›'); head.append(el('span', 'tr-match-acc', 'Accuracy'), c); }
    head.setAttribute('aria-hidden', 'true'); body.append(head);
    const box = el('div', 'tr-list tr-matches');
    for (const g of list.slice(0, 100)) {
      const row = btn('', 'tr-item tr-match', () => {
        if (g.kind === 'human') { close(); setTimeout(() => window.familyChessOpenMatch?.(g.id, 'play'), 60); }
        else openCpuRead(g);
      });
      row.innerHTML = '<span class="tr-match-badge" aria-hidden="true"></span><span class="tr-card-text"><b></b><span></span></span><span class="tr-match-acc"></span><span class="tr-chev" aria-hidden="true">›</span>';
      const bdg = row.querySelector('.tr-match-badge'); bdg.textContent = g.res.toUpperCase(); bdg.classList.add(g.res);
      row.querySelector('b').textContent = g.title;
      const dt = g.at ? new Date(g.at).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '', side = g.side === 'b' ? 'Black' : 'White', why = REASON[g.reason] || '';
      /* the badge already says won, lost or drawn: the line under the name is your side, how it ended and when */
      row.querySelector('.tr-card-text span').textContent = [side, why, dt].filter(Boolean).join(' · ');
      if (g.acc != null) row.querySelector('.tr-match-acc').textContent = g.acc.toFixed(1);
      row.setAttribute('aria-label', [{ w: 'Won', l: 'Lost', d: 'Drew' }[g.res] + ' ' + g.title.replace(' · ', ' ') + ' as ' + side, why.toLowerCase(), dt, g.acc != null ? 'accuracy ' + g.acc.toFixed(1) : ''].filter(Boolean).join(', '));
      box.append(row);
    }
    body.append(box);
  }
  /* a computer game is kept as its positions: rebuild the moves and open the plan read for it */
  function openCpuRead(g) {
    const PL = window.familyChessPlan, C = B()?.Chess, f = Array.isArray(g.fens) ? g.fens : [];
    const moves = PL && C ? movesFromFens(f) : [];
    let R = null;
    try { if (moves.length) R = PL.read({ Chess: C, moves, side: g.side, result: { w: 'win', l: 'loss', d: 'draw' }[g.res], fens: f.slice(0, moves.length) }); } catch { R = null; }
    if (!R) { window.familyChessStats?.openComputer(0); return; }
    PL.open(R, { title: g.title, onPractice: (tip) => { if (tip.chapter) openChapterId(tip.chapter); else if (tip.lesson) openLessonId(tip.lesson); } });
  }
  function openMatches(filter) {
    if (!B()) return;
    if (root.hidden) open();   // same entry as the Challenges button, so the board stays covered
    void openMatchesPage(filter);
  }

  /* ------------------------------------------------------------------ toolbar button */
  function mountButton() {
    if (document.getElementById('btnTrain') || !document.body) return;
    const b = document.createElement('button');
    b.className = 'train-top'; b.id = 'btnTrain'; b.type = 'button'; b.textContent = 'Training';
    b.setAttribute('aria-label', 'Training: the course, puzzles, lessons and challenges');
    b.addEventListener('click', () => (root.hidden ? open() : close()));
    document.body.append(b);
  }
  mountButton(); document.addEventListener('DOMContentLoaded', mountButton);
  /* open Training straight on one chapter (the end card's "Practice" link) */
  function openChapterId(id) {
    const ch = CHAPTERS.find((c) => c.id === id); if (!ch || !B()) return;
    root.hidden = false; document.body.classList.add('training-open'); B().enter();
    void loadProfile().then(() => { if (screen === 'chapter') openChapter(ch); });
    openChapter(ch);
  }
  function openLessonId(id) {
    const l = lessonById(id); if (!l || !B()) return;
    root.hidden = false; document.body.classList.add('training-open'); B().enter();
    void loadProfile().then(() => { if (screen === 'lesson' && LS && LS.l === l && LS.stage === 0) startLesson(l); });
    RETURN = null; startLesson(l);
  }
  window.familyChessTraining = { open, close, toggle: () => (root.hidden ? open() : close()), openChapterId, openLessonId, recordGame, openMatches, _test: { courseSkip: (n) => { for (let d = 0; d < n; d++) { const pl = dayPlan(d); for (const b of pl.morning.concat(pl.evening)) cstate(b.id).done = true; } save(); }, courseDay, dayPlan, openCourse, reviewDue, reviewAdd, startThreat, startBlunder, startSpeed, openStyle, styleStats, transform, varyLine, LUCENA, PHILIDOR, SERIES, CHAPTERS, defenseOptions, genDefense, genQvP, openReview, openSpeed, startLesson, lessonById, td: () => TD, bd: () => BD, suggest, keepers, probe, genTable, loadTables, genEnding, box, teacherMove, assess, LESSONS, CHALLENGES, nextPuzzle, P: () => P, judge, pz: () => PZ, ls: () => LS } };
})();
