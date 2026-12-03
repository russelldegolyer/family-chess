/* Swipe down to close bottom sheets, like iOS: drag from the top of a sheet (or anywhere in it once its
   content is scrolled to the top), and it follows your finger; let go past a third of its height or with a
   quick flick and it closes through the sheet's own close action, otherwise it springs back. Touch only. */
(() => {
  'use strict';
  const SHEETS = [
    /* Play online (phones: it's a bottom sheet there) */
    { sel: '#cgLobby .cgPanel', ok: () => matchMedia('(max-width: 600px)').matches, close: () => document.querySelector('#cgLobby .cgShade')?.click() },
    /* "Your game, read" */
    { sel: '.pl-sheet', ok: () => matchMedia('(max-width: 699px)').matches, close: (s) => s.querySelector('.pl-x')?.click() },
    /* Training's small pop-up cards (load a saved game, replace, …): tapping the shade closes them */
    { sel: '.tr-pop', ok: () => true, close: (s) => { const ov = s.closest('.tr-pop-ov'); if (ov) ov.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } },
    /* chat as a bottom sheet on phones */
    { sel: 'body.compact.chat2d:not(.landscape) #panel', ok: () => true, close: () => document.getElementById('btnChatClose')?.click() },
  ];
  const HEAD = 56;   /* a drag that starts this close to the top always moves the sheet */
  let d = null;
  const scroller = (el, stop) => { for (let n = el; n && n !== stop.parentElement; n = n.parentElement) { const cs = getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) return n; } return null; };
  const isField = (el) => el.closest('input, textarea, select, [contenteditable="true"], input[type=range]');
  document.addEventListener('touchstart', (e) => {
    d = null;
    if (e.touches.length !== 1 || isField(e.target)) return;
    for (const c of SHEETS) {
      const s = e.target.closest(c.sel);
      if (!s || !c.ok()) continue;
      const t = e.touches[0], r = s.getBoundingClientRect();
      d = { c, s, x0: t.clientX, y0: t.clientY, head: t.clientY - r.top < HEAD, sc: scroller(e.target, s), h: r.height, on: false, dy: 0, t: performance.now(), v: 0, last: t.clientY, lt: performance.now() };
      return;
    }
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!d) return;
    const t = e.touches[0], dx = t.clientX - d.x0, dy = t.clientY - d.y0;
    if (!d.on) {
      if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      /* only a downward, mostly vertical drag from the header, or from content already scrolled to the top */
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || !(d.head || !d.sc || d.sc.scrollTop <= 0)) { d = null; return; }
      d.on = true; d.base = getComputedStyle(d.s).transform; d.s.style.transition = 'none'; d.y0 = t.clientY;
    }
    e.preventDefault();
    const now = performance.now(); d.v = (t.clientY - d.last) / Math.max(1, now - d.lt); d.last = t.clientY; d.lt = now;
    d.dy = Math.max(0, t.clientY - d.y0);
    d.s.style.transform = (d.base && d.base !== 'none' ? d.base + ' ' : '') + 'translateY(' + d.dy + 'px)';
  }, { passive: false });
  const end = () => {
    if (!d || !d.on) { d = null; return; }
    const { s, c, dy, v, h, base } = d; d = null;
    const go = dy > h * 0.33 || (v > 0.55 && dy > 40);
    s.style.transition = 'transform .28s cubic-bezier(.32,.72,0,1)';
    s.style.transform = (base && base !== 'none' ? base + ' ' : '') + 'translateY(' + (go ? h + 40 : 0) + 'px)';
    setTimeout(() => {
      if (go) c.close(s);
      s.style.transition = ''; s.style.transform = '';
    }, 280);
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });
})();
