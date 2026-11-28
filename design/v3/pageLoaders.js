// ver.3 page-change loaders: a full-screen animation that plays while the app moves to
// another page. Each sidebar group has its own (see GROUP below). Designed on loaders-5.html.
const STICKERS = ['rosette', 'star-pink', 'star-dots', 'star-brown', 'bow-ribbon', 'bow-brown', 'heart-doily', 'heart-key', 'button', 'matcha-cup', 'tag-gingham', 'eight-ball', 'sunglasses', 'cassette', 'phone', 'wallet'].map((s) => `/v3/stickers/${s}.png`);
const COLOURS = ['#D94A86', '#E8A3B8', '#CDD36A', '#6E7B3C', '#F3E3A6', '#C2333B', '#2F4BB5', '#FFFDF8'];
const PAPERS = [
  'linear-gradient(90deg, rgba(232,163,184,.7) 50%, transparent 0) 0 0 / 16px 16px, linear-gradient(rgba(232,163,184,.7) 50%, #FFFDF8 0) 0 0 / 16px 16px',
  'linear-gradient(90deg, rgba(205,211,106,.7) 50%, transparent 0) 0 0 / 16px 16px, linear-gradient(rgba(205,211,106,.7) 50%, #FFFDF8 0) 0 0 / 16px 16px',
  'radial-gradient(circle, #E8A3B8 2.4px, transparent 2.8px) 0 0 / 12px 12px, radial-gradient(circle, #E8A3B8 2.4px, transparent 2.8px) 6px 6px / 12px 12px, #3E2620',
  'radial-gradient(circle, rgba(62,38,32,.7) 1.6px, transparent 2px) 0 0 / 9px 9px, #F3E3A6',
  'repeating-linear-gradient(90deg, #CDD36A 0 6px, #FFFDF8 6px 11px)',
  'repeating-linear-gradient(-45deg, #D94A86 0 7px, #FBF3E4 7px 14px)',
  'linear-gradient(rgba(110,123,60,.25) 1px, transparent 1px) 0 0 / 12px 12px, linear-gradient(90deg, rgba(110,123,60,.25) 1px, transparent 1px) 0 0 / 12px 12px, #F4F3DA',
  'radial-gradient(circle, rgba(255,253,248,.9) 1.8px, transparent 2.2px) 0 0 / 10px 10px, #D94A86',
  'repeating-linear-gradient(0deg, #6E7B3C 0 6px, #CDD36A 6px 12px)',
  '#DCC6A2',
];
const LEN = 2300;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function kit(stage) {
  const r = stage.getBoundingClientRect();
  const W = r.width, H = r.height, S = Math.min(W, H), D = Math.hypot(W, H);
  const el = (tag, cls = '', css = {}, parent = stage) => { const e = document.createElement(tag); if (cls) e.className = cls; Object.assign(e.style, css); parent.appendChild(e); return e; };
  const go = (e, frames, opts) => e.animate(frames, { fill: 'both', easing: 'ease', ...opts });
  const img = (src, w, css = {}, parent) => { const e = el('img', 'sticker abs', { width: w + 'px', ...css }, parent); e.src = src; e.alt = ''; return e; };
  const at = (e, w, h = w, x = W / 2, y = H / 2) => { Object.assign(e.style, { left: x - w / 2 + 'px', top: y - h / 2 + 'px', width: w + 'px', height: h + 'px' }); return e; };
  return { W, H, S, D, el, go, img, at };
}

// A paper doily: scalloped edge with rings of little cut-out holes
function doily(fill, bumps, holes) {
  let d = '';
  for (let i = 0; i < bumps; i++) {
    const a0 = i / bumps * Math.PI * 2, a1 = (i + 1) / bumps * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, r) => `${50 + Math.cos(a) * r} ${50 + Math.sin(a) * r}`;
    d += (i ? ' ' : 'M ' + p(a0, 44)) + ` Q ${p(am, 52)} ${p(a1, 44)}`;
  }
  let h = '';
  [[38, holes, 2.2], [30, Math.round(holes * .75), 1.9], [21, Math.round(holes * .5), 1.6]].forEach(([r, n, s]) => {
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; h += `<circle cx="${50 + Math.cos(a) * r}" cy="${50 + Math.sin(a) * r}" r="${s}"/>`; }
  });
  return `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block;overflow:visible"><defs><mask id="dm${bumps}${holes}"><rect width="100" height="100" fill="#fff"/><g fill="#000">${h}</g></mask></defs>
    <path d="${d}Z" fill="${fill}" stroke="#3E2620" stroke-width=".5" mask="url(#dm${bumps}${holes})"/>
    <circle cx="50" cy="50" r="13" fill="none" stroke="#3E2620" stroke-width=".4" stroke-dasharray="1 1.5"/><circle cx="50" cy="50" r="41" fill="none" stroke="#3E2620" stroke-width=".35" stroke-dasharray="1 1.6"/></svg>`;
}
const LOADERS = [
  { id: 'doily', name: 'Lace doily bloom', desc: 'Three paper doilies, rose, cream and butter, spin open from the centre in layers, each turning the other way, then flare out past the edges of the screen.',
    build(stage) {
      const { S, D, el, go, at } = kit(stage);
      stage.style.background = 'radial-gradient(circle, #FFFDF8, #F6D9E1 75%)';
      [['#E8A3B8', D * 1.05, 36, 40, 1], ['#FFFDF8', D * .72, 28, 32, -1], ['#F3E3A6', D * .44, 22, 24, 1], ['#D94A86', D * .2, 16, 14, -1]].forEach(([fill, size, b, h, dir], i) => {
        const d = at(el('div', 'abs', { filter: 'drop-shadow(0 8px 10px rgba(62,38,32,.25))' }), size);
        d.innerHTML = doily(fill, b, h);
        go(d, [{ transform: `scale(0) rotate(${dir * -180}deg)`, opacity: 1 }, { transform: `scale(1.06) rotate(${dir * 20}deg)`, offset: .35 }, { transform: `scale(1) rotate(${dir * 60}deg)`, opacity: 1, offset: .7 }, { transform: `scale(${2.6 + i * .5}) rotate(${dir * 120}deg)`, opacity: 0 }], { duration: LEN - i * 90, delay: i * 90, easing: 'cubic-bezier(.4,0,.2,1)' });
      });
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2, sz = S * .035;
        const p = at(el('div', 'abs', { borderRadius: '50%', background: pick(['#FFFDF8', '#D94A86', '#CDD36A']), border: '1px solid #3E2620' }), sz);
        go(p, [{ transform: 'translate(0,0) scale(0)' }, { transform: `translate(${Math.cos(a) * S * .38}px, ${Math.sin(a) * S * .38}px) scale(1)`, offset: .5 }, { transform: `translate(${Math.cos(a + .6) * S * .42}px, ${Math.sin(a + .6) * S * .42}px) scale(1)`, offset: .8 }, { transform: `translate(${Math.cos(a + .9) * D}px, ${Math.sin(a + .9) * D}px) scale(.5)` }], { duration: 1900, delay: 250, easing: 'cubic-bezier(.3,.8,.4,1)' });
      }
    } },

  { id: 'polaroids', name: 'Polaroid toss', desc: 'A stack of instant photos with scrapbook papers inside is tossed onto the screen, a camera flash goes off, and the photos scatter away in every direction.',
    build(stage) {
      const { W, H, S, D, el, go, img, at } = kit(stage);
      stage.style.background = 'radial-gradient(circle, rgba(62,38,32,.12) 1.6px, transparent 2px) 0 0 / 16px 16px, #DCC6A2';
      const n = 11, pw = S * .42;
      for (let i = 0; i < n; i++) {
        const x = W / 2 + rnd(-.42, .42) * W, y = H / 2 + rnd(-.32, .32) * H, r = rnd(-24, 24);
        const p = at(el('div', 'abs', { height: pw * 1.18 + 'px', background: '#FFFDF8', padding: `${pw * .06}px ${pw * .06}px ${pw * .22}px`, boxShadow: '0 14px 20px -12px rgba(62,38,32,.65)', border: '1px solid rgba(62,38,32,.3)', zIndex: i }), pw, pw * 1.18, x, y);
        const pic = el('div', '', { width: '100%', height: '100%', background: PAPERS[i % PAPERS.length], position: 'relative', border: '1px solid rgba(62,38,32,.25)' }, p);
        img(pick(STICKERS), pw * .5, { left: '25%', top: '18%' }, pic);
        const a = Math.atan2(y - H / 2, x - W / 2);
        go(p, [{ transform: `translate(${W / 2 - x}px, ${H}px) rotate(${r * 3}deg) scale(.7)` }, { transform: `rotate(${r}deg) scale(1.05)`, offset: .22 }, { transform: `rotate(${r}deg)`, offset: .28 }, { transform: `rotate(${r}deg)`, offset: .66 },
          { transform: `translate(${Math.cos(a) * D * .9}px, ${Math.sin(a) * D * .9}px) rotate(${r * 4}deg)` }], { duration: LEN, delay: i * 50, easing: 'cubic-bezier(.3,.9,.4,1)' });
      }
      const flash = el('div', 'abs', { inset: 0, background: 'radial-gradient(circle, #FFFFFF, #FFFDF8 50%, rgba(255,253,248,.85))', zIndex: 50 });
      go(flash, [{ opacity: 0 }, { opacity: 0, offset: .52 }, { opacity: 1, offset: .56 }, { opacity: 0, offset: .7 }, { opacity: 0 }], { duration: LEN, easing: 'ease-out' });
    } },

  { id: 'vortex', name: 'Glitter vortex', desc: 'Hundreds of glitter flakes spiral inwards like a snow globe being swirled, gather into a glowing knot in the middle, then explode back out across the screen.',
    build(stage) {
      const { W, H, S, D, el, go, at } = kit(stage);
      stage.style.background = 'radial-gradient(circle, #6B4A40, #2A1814 75%)';
      const glow = at(el('div', 'abs', { borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,253,248,.95), rgba(243,227,166,.5) 30%, rgba(217,74,134,.25) 55%, transparent 70%)' }), S * .9);
      go(glow, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(.4)', opacity: .6, offset: .4 }, { transform: 'scale(.7)', opacity: 1, offset: .58 }, { transform: 'scale(3)', opacity: 0 }], { duration: LEN, easing: 'ease-in-out' });
      const n = Math.round(Math.min(260, W * H / 1400));
      for (let i = 0; i < n; i++) {
        const a0 = rnd(0, Math.PI * 2), r0 = D * rnd(.45, .7), sz = S * rnd(.012, .03), turn = rnd(2.2, 3.4);
        const f = at(el('div', 'abs ' + (i % 3 ? 'spark' : ''), { borderRadius: i % 3 ? 0 : '50%', background: pick(['#FFFDF8', '#F3E3A6', '#E8A3B8', '#D94A86', '#CDD36A']), boxShadow: i % 3 ? '' : '0 0 6px rgba(255,253,248,.9)' }), sz);
        const frames = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8, a = a0 + turn * t, r = r0 * Math.pow(1 - t, 1.3) + S * .02;
          frames.push({ transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) rotate(${k * 60}deg) scale(${.6 + t * .6})`, opacity: k === 0 ? 0 : 1, offset: t * .58 });
        }
        const a1 = a0 + turn + rnd(-.4, .4), r1 = D * rnd(.5, .8);
        frames.push({ transform: `translate(${Math.cos(a1) * r1}px, ${Math.sin(a1) * r1}px) rotate(720deg) scale(1.4)`, opacity: 0, offset: 1 });
        go(f, frames, { duration: LEN, easing: 'cubic-bezier(.4,0,.6,1)' });
      }
    } },

];
const BY_ID = Object.fromEntries(LOADERS.map((l) => [l.id, l]));

// Sidebar groups: daily pages, keepsakes, settings
const GROUP = {
  '/': 'doily', '/focus': 'doily', '/todo': 'doily', '/calendar': 'doily', '/habits': 'doily', '/rewards': 'doily',
  '/vision': 'polaroids', '/countdowns': 'polaroids', '/letters': 'polaroids', '/notes': 'polaroids',
  '/settings': 'vortex',
};

const CSS = `
.v3-loader { position: fixed; inset: 0; z-index: 10000; overflow: hidden; isolation: isolate; pointer-events: auto; -webkit-text-stroke: 0; cursor: progress; }
.v3-loader > *, .v3-loader .abs { position: absolute; }
.v3-loader .sticker { display: block; filter: drop-shadow(0 3px 3px rgba(62,38,32,.25)); }
.v3-loader .spark { clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%); }
`;

let playing = null;
export function playPageLoader(id) {
  const l = BY_ID[id];
  if (!l || playing) return;
  const stage = document.createElement('div');
  stage.className = 'v3-loader';
  stage.setAttribute('aria-hidden', 'true');
  document.body.appendChild(stage);
  playing = stage;
  l.build(stage);
  setTimeout(() => {
    stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' }).onfinish = () => { stage.remove(); playing = null; };
  }, LEN);
}

// Plays the right loader when a sidebar link to another page is clicked.
// The page changes underneath while the loader covers the screen.
export function installPageLoaders(basename = '') {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  document.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('.nav-link');
    if (!a || a.classList.contains('active')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const path = new URL(a.href).pathname.slice(basename.length) || '/';
    const id = GROUP[path];
    if (id) playPageLoader(id);
  }, true);
}
