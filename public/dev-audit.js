// Run in the page: lists layout problems in the visible app
(async () => {
  await document.fonts.ready;
  await new Promise((r) => setTimeout(r, 500));
  const out = [];
  const label = (el) => `${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).slice(0, 2).join('.')} "${(el.innerText || el.value || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 32)}"`;
  const skip = (el) => el.closest('.critter-layer, svg, .v3-loader') || getComputedStyle(el).display === 'none';
  const lines = (el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size; };
  const all = [...document.querySelectorAll('.main *, .sidebar *, .mobile-bar *')].filter((e) => !skip(e));
  for (const el of all) {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && !['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) && !['auto', 'scroll'].includes(cs.overflowX) && !el.classList.contains('truncate') && !el.classList.contains('main'))
      out.push(['clipped/overflows', label(el), el.scrollWidth - el.clientWidth]);
    const box = el.parentElement?.closest('.card, .page, .list-item, .btn, .tab, .chip, .nav-link, .cal-cell, .look-option, .note-item');
    if (box && cs.position !== 'absolute' && cs.position !== 'fixed') {
      const b = box.getBoundingClientRect();
      const o = Math.max(r.right - b.right, b.left - r.left);
      if (o > 2) out.push(['sticks out of ' + String(box.className).split(' ')[0], label(el), Math.round(o)]);
    }
    if (!el.children.length && el.innerText && !['INPUT', 'TEXTAREA'].includes(el.tagName)) {
      const n = lines(el), w = el.innerText.trim().split(/\s+/).length;
      if ((n >= 2 && w <= 3) || (n >= 4 && w <= 10) || (n > w && w > 1)) out.push(['wraps badly', label(el), `${n} lines / ${w} words`]);
      // a single word broken across lines
      if (w === 1 && n >= 2) out.push(['word broken', label(el), n + ' lines']);
    }
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(['page scrolls sideways', '', document.documentElement.scrollWidth - innerWidth]);
  const seen = new Set();
  return { w: innerWidth, path: location.pathname, issues: out.filter((o) => { const k = o.join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40) };
})()
