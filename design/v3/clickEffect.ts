// ver.3 click effects. Each profile picks one in Settings (default "Random mix", which plays
// any of the five at random), or turns them off. The id 'take-turns' is kept for saved prefs.
import { getPrefs } from './cursors';

const C = { ink: '#3E2620', rose: '#E8A3B8', pink: '#D94A86', chart: '#CDD36A', white: '#FFFDF8', cherry: '#C2333B', table: '#F4F3DA' };
const HEART = 'M16 27S4 19.6 4 11.6C4 7.6 7 5 10.4 5c2.4 0 4.3 1.3 5.6 3.2C17.3 6.3 19.2 5 21.6 5 25 5 28 7.6 28 11.6 28 19.6 16 27 16 27z';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const at = (x: number, y: number, extra = '') => `translate(${x}px,${y}px) ${extra}`;

function piece(html: string, style: string) {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed;left:0;top:0;pointer-events:none;z-index:9999;will-change:transform,opacity;${style}`;
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}
function run(el: HTMLElement, frames: Keyframe[], opts: KeyframeAnimationOptions) {
  const a = el.animate(frames, { easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards', ...opts });
  a.onfinish = () => el.remove();
}

const starSvg = (c: string, s: number) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 48 48"><path d="M24 4l5.8 12.6 13.7 1.5-10.2 9.3 2.9 13.5L24 34l-12.2 6.9 2.9-13.5L4.5 18.1l13.7-1.5z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/></svg>`;

function burst(x: number, y: number, n: number, make: (s: number) => string, dist: [number, number], size: [number, number], spin = 180, dur: [number, number] = [520, 760]) {
  for (let i = 0; i < n; i++) {
    const s = rnd(...size), a = (i / n) * Math.PI * 2 + rnd(-0.35, 0.35), d = rnd(...dist);
    const el = piece(make(s), `width:${s}px;height:${s}px;margin:${-s / 2}px 0 0 ${-s / 2}px`);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d, r = rnd(-spin, spin);
    run(el, [
      { transform: at(x, y, 'scale(.3) rotate(0deg)'), opacity: 1 },
      { transform: at(x + dx * 0.8, y + dy * 0.8, `scale(1) rotate(${r * 0.7}deg)`), opacity: 1, offset: 0.6 },
      { transform: at(x + dx, y + dy, `scale(.6) rotate(${r}deg)`), opacity: 0 },
    ], { duration: rnd(...dur) });
  }
}

function lace(x: number, y: number) {
  let d = '';
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; d += `<circle cx="${30 + Math.cos(a) * 22}" cy="${30 + Math.sin(a) * 22}" r="5.2"/>`; }
  const el = piece(
    `<svg width="60" height="60" viewBox="0 0 60 60"><g fill="${C.white}" stroke="${C.rose}" stroke-width="1.2">${d}</g><circle cx="30" cy="30" r="21" fill="${C.white}"/><circle cx="30" cy="30" r="16" fill="none" stroke="${C.rose}" stroke-width="1" stroke-dasharray="2 3"/></svg>`,
    'margin:-30px 0 0 -30px;filter:drop-shadow(0 2px 2px rgba(62,38,32,.15))',
  );
  run(el, [
    { transform: at(x, y, 'scale(.1) rotate(-30deg)'), opacity: 1 },
    { transform: at(x, y, 'scale(.9) rotate(0deg)'), opacity: 1, offset: 0.45 },
    { transform: at(x, y, 'scale(1.05) rotate(10deg)'), opacity: 0 },
  ], { duration: 800 });
}

function stars(x: number, y: number) {
  burst(x, y, 5, (s) => starSvg(pick([C.rose, C.pink, C.chart]), s), [22, 46], [10, 17]);
}

function blot(x: number, y: number) {
  let pts = '';
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? rnd(9, 12) : rnd(13, 17); pts += `${i ? 'L' : 'M'}${20 + Math.cos(a) * r} ${20 + Math.sin(a) * r}`; }
  const el = piece(`<svg width="40" height="40" viewBox="0 0 40 40"><path d="${pts}Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round" opacity=".85"/></svg>`, 'margin:-20px 0 0 -20px');
  run(el, [
    { transform: at(x, y, 'scale(.2)'), opacity: 1 },
    { transform: at(x, y, 'scale(1.1,.9)'), opacity: 0.9, offset: 0.25 },
    { transform: at(x, y, 'scale(.95,1.05)'), opacity: 0.8, offset: 0.45 },
    { transform: at(x, y, 'scale(.3)'), opacity: 0 },
  ], { duration: 700 });
  burst(x, y, 4, (s) => `<div style="width:${s}px;height:${s}px;border-radius:50%;background:${C.ink}"></div>`, [22, 32], [3, 5], 0, [400, 520]);
}

function stamp(x: number, y: number) {
  let sc = '';
  for (let i = 0; i <= 6; i++) sc += `<circle cx="${3 + i * 4.67}" cy="1.5" r="1.6"/><circle cx="${3 + i * 4.67}" cy="34.5" r="1.6"/>`;
  for (let i = 0; i <= 7; i++) sc += `<circle cx="1.5" cy="${3 + i * 4.3}" r="1.6"/><circle cx="32.5" cy="${3 + i * 4.3}" r="1.6"/>`;
  const el = piece(
    `<svg width="34" height="36" viewBox="0 0 34 36"><rect x="1.5" y="1.5" width="31" height="33" fill="${C.white}" stroke="${C.ink}" stroke-width="1"/><g fill="${C.table}">${sc}</g><rect x="6" y="6" width="22" height="24" fill="${C.rose}" opacity=".5"/><g transform="translate(9 9) scale(.5)"><path d="${HEART}" fill="${C.cherry}"/></g></svg>`,
    'margin:-18px 0 0 -17px;filter:drop-shadow(0 2px 2px rgba(62,38,32,.2))',
  );
  const r = rnd(-12, 12);
  run(el, [
    { transform: at(x, y, `scale(1.8) rotate(${r}deg)`), opacity: 0 },
    { transform: at(x, y, `scale(.92) rotate(${r}deg)`), opacity: 1, offset: 0.22 },
    { transform: at(x, y, `scale(1) rotate(${r}deg)`), opacity: 1, offset: 0.35 },
    { transform: at(x, y, `scale(1) rotate(${r}deg)`), opacity: 1, offset: 0.75 },
    { transform: at(x, y, `scale(.9) rotate(${r}deg)`), opacity: 0 },
  ], { duration: 1000 });
}

function ribbon(x: number, y: number) {
  const el = piece(
    `<svg width="50" height="50" viewBox="0 0 50 50" style="overflow:visible"><path d="M25 25c2-3 6-1 5 3s-7 6-10 2-1-11 6-12 13 5 11 13-10 13-17 11" fill="none" stroke="${C.pink}" stroke-width="2.4" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>`,
    'margin:-25px 0 0 -25px',
  );
  el.querySelector('path')!.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 450, fill: 'forwards', easing: 'ease-out' });
  run(el, [
    { transform: at(x, y, 'rotate(-40deg) scale(.8)'), opacity: 1 },
    { transform: at(x, y, 'rotate(0deg) scale(1)'), opacity: 1, offset: 0.55 },
    { transform: at(x, y, 'rotate(20deg) scale(1.1)'), opacity: 0 },
  ], { duration: 900 });
}

type Fx = (x: number, y: number) => void;

// "Random mix": any of the five, never the same one twice in a row.
const MIX: Fx[] = [lace, stars, blot, stamp, ribbon];
let lastMix = -1;
const randomMix: Fx = (x, y) => {
  let k = Math.floor(Math.random() * (MIX.length - 1));
  if (k >= lastMix && lastMix >= 0) k++;
  lastMix = k;
  MIX[k](x, y);
};

// Still pictures for the Settings picker (40x40)
const T = {
  lace: (s = 1, x = 0, y = 0) => {
    let d = '';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; d += `<circle cx="${20 + Math.cos(a) * 13}" cy="${20 + Math.sin(a) * 13}" r="3.6"/>`; }
    return `<g transform="translate(${x} ${y}) scale(${s})"><g fill="${C.white}" stroke="${C.rose}" stroke-width="1.1">${d}</g><circle cx="20" cy="20" r="12.5" fill="${C.white}"/><circle cx="20" cy="20" r="9" fill="none" stroke="${C.rose}" stroke-width="1" stroke-dasharray="2 2.5"/></g>`;
  },
  stars: () => [[20, 9, 9, C.pink], [9, 24, 7, C.rose], [30, 27, 8, C.chart], [18, 32, 5, C.rose]]
    .map(([x, y, r, c]) => `<g transform="translate(${+x - +r} ${+y - +r}) scale(${+r / 24})"><path d="M24 4l5.8 12.6 13.7 1.5-10.2 9.3 2.9 13.5L24 34l-12.2 6.9 2.9-13.5L4.5 18.1l13.7-1.5z" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/></g>`).join(''),
  ink: () => {
    const r = [12, 9, 13, 9.5, 11.5, 8.5, 12.5, 9, 11, 9.5];
    const pts = r.map((v, i) => { const a = (i / r.length) * Math.PI * 2; return `${i ? 'L' : 'M'}${(20 + Math.cos(a) * v).toFixed(1)} ${(20 + Math.sin(a) * v).toFixed(1)}`; }).join('');
    return `<path d="${pts}Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round" opacity=".85"/><circle cx="35" cy="9" r="1.8" fill="${C.ink}"/><circle cx="5" cy="32" r="1.5" fill="${C.ink}"/><circle cx="33" cy="33" r="1.2" fill="${C.ink}"/>`;
  },
  stamp: () => {
    let sc = '';
    for (let i = 0; i <= 5; i++) sc += `<circle cx="${10 + i * 4}" cy="7" r="1.4"/><circle cx="${10 + i * 4}" cy="33" r="1.4"/>`;
    for (let i = 0; i <= 6; i++) sc += `<circle cx="9" cy="${8 + i * 4.1}" r="1.4"/><circle cx="31" cy="${8 + i * 4.1}" r="1.4"/>`;
    return `<g transform="rotate(-8 20 20)"><rect x="9" y="7" width="22" height="26" fill="${C.white}" stroke="${C.ink}" stroke-width="1"/><g fill="${C.table}">${sc}</g><rect x="13" y="11" width="14" height="18" fill="${C.rose}" opacity=".5"/><g transform="translate(13.5 13) scale(.42)"><path d="${HEART}" fill="${C.cherry}"/></g></g>`;
  },
  ribbon: () => `<path d="M20 20c1.6-2.4 4.8-.8 4 2.4s-5.6 4.8-8 1.6-.8-8.8 4.8-9.6 10.4 4 8.8 10.4-8 10.4-13.6 8.8" fill="none" stroke="${C.pink}" stroke-width="2.4" stroke-linecap="round"/>`,
};
const thumb = (body: string) => `<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">${body}</svg>`;

export const CLICK_EFFECTS: { id: string; name: string; play: Fx | null; picture: string }[] = [
  { id: 'take-turns', name: 'Random mix', play: randomMix,
    picture: thumb(`${T.lace(0.55, -1, -1)}<g transform="translate(19 1) scale(.5)">${T.stars()}</g><g transform="translate(0 19) scale(.5)">${T.stamp()}</g><g transform="translate(19 19) scale(.5)">${T.ink()}</g>`) },
  { id: 'lace', name: 'Lace ring', play: lace, picture: thumb(T.lace()) },
  { id: 'stars', name: 'Dotted stars', play: stars, picture: thumb(T.stars()) },
  { id: 'ink', name: 'Ink blot', play: blot, picture: thumb(T.ink()) },
  { id: 'stamp', name: 'Postage stamp', play: stamp, picture: thumb(T.stamp()) },
  { id: 'ribbon', name: 'Ribbon swirl', play: ribbon, picture: thumb(T.ribbon()) },
  { id: 'off', name: 'Off', play: null,
    picture: thumb(`<circle cx="20" cy="20" r="12" fill="none" stroke="${C.ink}" stroke-width="1.6" opacity=".55"/><path d="M11.5 28.5l17-17" stroke="${C.ink}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`) },
];

const reduce = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
export function playClickEffect(id: string, x: number, y: number) {
  if (reduce?.matches) return;
  CLICK_EFFECTS.find((e) => e.id === id)?.play?.(x, y);
}

export function installV3ClickEffect() {
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // Picking an effect in Settings plays the new one itself
    if ((e.target as Element | null)?.closest?.('[data-fx-option]')) return;
    playClickEffect(getPrefs().clickFx, e.clientX, e.clientY);
  }, { passive: true });
}
