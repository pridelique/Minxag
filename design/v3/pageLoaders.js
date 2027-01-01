// ver.3 page-change loaders: a full-screen animation that plays while the app moves to
// another page. Each sidebar group has its own (see GROUP below). Designed on loaders-5.html, loaders-6.html and loaders-7.html.
import { COIN_ICONS } from './coinIcons';
const coinPic = (id) => (COIN_ICONS.find((c) => c.id === id) ?? COIN_ICONS[0]).svg;
const svg32 = (inner, size, css = '') => `<svg viewBox="0 0 32 32" width="${size}" height="${size}" style="display:block;overflow:visible;${css}">${inner}</svg>`;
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
// 32 x 32 heart and star outlines
const HEART = 'M16 27S4 19.6 4 11.6C4 7.6 7 5 10.4 5c2.4 0 4.3 1.3 5.6 3.2C17.3 6.3 19.2 5 21.6 5 25 5 28 7.6 28 11.6 28 19.6 16 27 16 27z';
const STAR = 'M16 3.5l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3L16 22.6l-7.4 3.9 1.4-8.3-6-5.9 8.3-1.2z';
const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="#3E2620" stroke-width="1.6" stroke-linejoin="round"/>`;

const LOADERS = [
  { id: 'slots', name: 'Lucky reels', desc: 'Three slot-machine reels spin through coins, hearts and stars, stop one by one on three matching stars, and the jackpot bursts into sparkles.',
    build(stage) {
      const { W, H, S, el, go } = kit(stage);
      stage.style.background = 'radial-gradient(circle at 50% 40%, #6B4A40, #2A1814 75%)';
      const rw = S * .26, rh = S * .34, gap = S * .04, total = rw * 3 + gap * 2, x0 = (W - total) / 2, y0 = H / 2 - rh / 2;
      // the machine (frame and reels) comes in and leaves as one piece
      const machine = el('div', 'abs', { inset: 0, transformOrigin: '50% 50%' });
      go(machine, [{ transform: 'scale(.6)', opacity: 0, easing: 'cubic-bezier(.3,1.4,.5,1)' }, { transform: 'scale(1)', opacity: 1, offset: .12 }, { transform: 'scale(1)', opacity: 1, offset: .8, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'scale(1.5)', opacity: 0 }], { duration: LEN, easing: 'linear' });
      const frame = el('div', 'abs', { left: x0 - S * .06 + 'px', top: y0 - S * .08 + 'px', width: total + S * .12 + 'px', height: rh + S * .16 + 'px', borderRadius: S * .05 + 'px', border: '3px solid #3E2620', background: 'radial-gradient(circle, #FFFDF8 2.4px, transparent 3px) 0 0 / 16px 16px, #D94A86', boxShadow: '0 20px 40px -20px rgba(0,0,0,.8)' }, machine);
      const star = '<path d="M16 3.5l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3L16 22.6l-7.4 3.9 1.4-8.3-6-5.9 8.3-1.2z" fill="#F3E3A6" stroke="#3E2620" stroke-width="1.6" stroke-linejoin="round"/>';
      const heart = '<path d="M16 27S4 19.6 4 11.6C4 7.6 7 5 10.4 5c2.4 0 4.3 1.3 5.6 3.2C17.3 6.3 19.2 5 21.6 5 25 5 28 7.6 28 11.6 28 19.6 16 27 16 27z" fill="#E8A3B8" stroke="#3E2620" stroke-width="1.6"/>';
      const icons = [coinPic('coin'), heart, coinPic('bell'), star, coinPic('santa'), heart];
      for (let r = 0; r < 3; r++) {
        const win = el('div', 'abs', { left: x0 + r * (rw + gap) + 'px', top: y0 + 'px', width: rw + 'px', height: rh + 'px', overflow: 'hidden', borderRadius: '10px', border: '2px solid #3E2620', background: 'linear-gradient(rgba(62,38,32,.25), transparent 25%, transparent 75%, rgba(62,38,32,.25)), #FFFDF8', zIndex: 2 }, machine);
        const strip = el('div', 'abs', { left: 0, top: 0, width: '100%' }, win);
        const cells = 18 + r * 4, ih = rh;
        let html = '';
        for (let k = 0; k < cells; k++) html += `<div style="height:${ih}px;display:grid;place-items:center">${svg32(k === cells - 1 ? star : icons[(k + r * 2) % icons.length], rw * .6)}</div>`;
        strip.innerHTML = html;
        const endY = -(cells - 1) * ih;
        go(strip, [{ transform: 'translateY(0)' }, { transform: `translateY(${endY - ih * .25}px)`, offset: .9 }, { transform: `translateY(${endY}px)` }], { duration: 1100 + r * 250, delay: 250, easing: 'cubic-bezier(.3,.1,.3,1)' });
      }
      for (let i = 0; i < 24; i++) {
        const ang = rnd(0, Math.PI * 2), d = S * rnd(.35, .8), sz = S * rnd(.03, .07);
        const sp = el('div', 'abs spark', { left: W / 2 - sz / 2 + 'px', top: H / 2 - sz / 2 + 'px', width: sz + 'px', height: sz + 'px', background: pick(['#F3E3A6', '#FFFDF8', '#E8A3B8', '#CDD36A']), zIndex: 5 });
        go(sp, [{ transform: 'translate(0,0) scale(0)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * d}px, ${Math.sin(ang) * d}px) scale(1.2) rotate(180deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(ang) * d * 1.2}px, ${Math.sin(ang) * d * 1.2}px) scale(0) rotate(300deg)`, opacity: 0 }], { duration: 700, delay: 1650, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
    } },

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

  { id: 'lock', name: 'Heart padlock', desc: 'A big heart padlock drops in, a little key slides into it and turns, the shackle springs open and the heart bursts into stars, hearts and sparkles.',
    build(stage) {
      const { W, H, S, D, el, go, at } = kit(stage);
      stage.style.background = 'radial-gradient(circle, rgba(255,253,248,.55) 2px, transparent 2.6px) 0 0 / 20px 20px, #E8A3B8';
      const z = S * .62, all = at(el('div', 'abs', { zIndex: 3 }), z);
      go(all, [{ transform: `translateY(${-H}px) rotate(-14deg)`, easing: 'cubic-bezier(.3,1.35,.5,1)' }, { transform: 'none', offset: .2 }, { transform: 'none', offset: .5, easing: 'ease-in-out' }, { transform: 'scale(.9)', offset: .62, easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: 'scale(1.9)', opacity: 1, offset: .74 }, { transform: 'scale(3)', opacity: 0, offset: .84 }, { transform: 'scale(3)', opacity: 0 }], { duration: LEN, easing: 'linear' });
      const sh = el('div', 'abs', { inset: 0, transformOrigin: '70% 42%' }, all);
      sh.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block;overflow:visible"><path d="M31 42V22a19 19 0 0 1 38 0v20" fill="none" stroke="#3E2620" stroke-width="11"/><path d="M31 42V22a19 19 0 0 1 38 0v20" fill="none" stroke="#F3E3A6" stroke-width="7.5"/></svg>`;
      go(sh, [{ transform: 'none' }, { transform: 'none', offset: .5, easing: 'cubic-bezier(.3,1.8,.5,1)' }, { transform: 'translateY(-9%) rotate(24deg)', offset: .6 }, { transform: 'translateY(-9%) rotate(24deg)' }], { duration: LEN, easing: 'linear' });
      const body = el('div', 'abs', { inset: 0 }, all);
      body.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block;overflow:visible"><g transform="translate(2 20) scale(3)"><path d="${HEART}" fill="#D94A86" stroke="#3E2620" stroke-width="1"/><path d="${HEART}" transform="translate(2.4 2.3) scale(.85)" fill="none" stroke="#FFFDF8" stroke-width=".7" stroke-dasharray="1.4 1.3"/></g><circle cx="50" cy="58" r="6" fill="#3E2620"/><path d="M47.5 60h5l2 13h-9z" fill="#3E2620"/></svg>`;
      const key = el('div', 'abs', { inset: 0, transformOrigin: '50% 58%' }, all);
      key.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block;overflow:visible"><g stroke="#3E2620" stroke-width="1.6" stroke-linejoin="round" fill="#CDD36A"><path d="M47.6 56h4.8v28h-4.8z"/><path d="M52.4 58h6v4h-6zM52.4 65h4.5v4h-4.5z"/><path d="M50 84c-7-6-15 0-12 7 2 5 8 8 12 12 4-4 10-7 12-12 3-7-5-13-12-7z"/></g></svg>`;
      go(key, [{ transform: `translateY(${z * 1.3}px)`, opacity: 1 }, { transform: `translateY(${z * 1.3}px)`, offset: .2, easing: 'cubic-bezier(.3,.9,.4,1)' }, { transform: 'none', offset: .36, easing: 'cubic-bezier(.4,0,.3,1.3)' }, { transform: 'rotate(90deg)', offset: .5 }, { transform: 'rotate(90deg)' }], { duration: LEN, easing: 'linear' });
      for (let i = 0; i < 46; i++) {
        const a = i / 46 * Math.PI * 2 + rnd(-.1, .1), d = D * rnd(.12, .6), sz = S * rnd(.09, .2), p = at(el('div', 'abs', { zIndex: 2 }), sz);
        p.innerHTML = svg32(shape(i % 2 ? HEART : STAR, pick(['#D94A86', '#CDD36A', '#F3E3A6', '#FFFDF8', '#6E7B3C'])), '100%');
        go(p, [{ transform: 'scale(0)' }, { transform: `translate(${Math.cos(a) * d * .8}px, ${Math.sin(a) * d * .8}px) scale(1.2) rotate(${rnd(-160, 160)}deg)`, offset: .5 }, { transform: `translate(${Math.cos(a) * d * 1.25}px, ${Math.sin(a) * d * 1.25}px) scale(.9) rotate(${rnd(-300, 300)}deg)` }], { duration: LEN * .36, delay: LEN * .63, easing: 'cubic-bezier(.2,.7,.5,1)' });
      }
    } },

];
const BY_ID = Object.fromEntries(LOADERS.map((l) => [l.id, l]));

// Sidebar groups (same as in src/components/Layout.tsx), each with its own loader:
// every day, keepsakes, everything else, settings. 'polaroids' is a spare, not used by any group.
const GROUP = {
  '/': 'doily', '/calendar': 'doily', '/todo': 'doily', '/focus': 'doily', '/plan': 'doily', '/habits': 'doily',
  '/vision': 'vortex', '/collection': 'vortex', '/letters': 'vortex', '/notes': 'vortex',
  '/rewards': 'slots', '/review': 'slots', '/projects': 'slots', '/countdowns': 'slots',
  '/settings': 'lock',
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
