// A small decorative effect wherever the person clicks or taps.
// It never intercepts the click, and it is skipped when the system asks for
// reduced motion. Change EFFECT to switch between the options.

type Effect = 'ripple' | 'stars' | 'pastel';
const EFFECT: Effect = 'pastel';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function place(el: HTMLElement, x: number, y: number) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

/* ---- Ripple: two soft rings spread from the click, like a drop in a pond ---- */
function ripple(x: number, y: number) {
  ['click-ring', 'click-ring second'].forEach((cls) => {
    const el = document.createElement('span');
    el.className = cls;
    place(el, x, y);
  });
}

/* ---- Stars: five solid star icons of mixed sizes burst outward ---- */
const STAR_COLORS = ['#F8DE97', '#F2B880', '#FFE9A8'];
const STAR_SIZES = [9, 16, 12, 14, 10];
const star = (c: string) =>
  `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path d="M12 1.8l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17l-6.1 3.4 1.4-6.8L2.2 8.9l6.9-.8z" fill="${c}"/></svg>`;

function stars(x: number, y: number) {
  const start = rnd(0, Math.PI * 2);
  STAR_SIZES.forEach((base, i) => {
    const a = start + (i / STAR_SIZES.length) * Math.PI * 2 + rnd(-0.3, 0.3);
    const d = rnd(30, 54);
    const size = base + rnd(-1, 1);
    const el = document.createElement('span');
    el.className = 'click-star';
    el.style.width = el.style.height = `${size}px`;
    el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
    el.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    el.style.setProperty('--r', `${rnd(-120, 120)}deg`);
    el.style.setProperty('--s1', `${rnd(0.8, 1.2)}`);
    el.style.setProperty('--t', `${rnd(0.55, 0.8)}s`);
    el.innerHTML = star(STAR_COLORS[i % STAR_COLORS.length]);
    place(el, x, y);
  });
}

/* ---- Pastel stars: six rounded stars in every palette colour burst outward ---- */
const PASTEL_COLORS = ['#F8DE97', '#F2C4CE', '#A9D3EC', '#B5D29A', '#F2B880'];
const roundStar = (c: string) =>
  `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path d="M12 2.5c.6 0 1.1.4 1.4 1l2.2 4.6 5 .7c1.2.2 1.7 1.7.8 2.5l-3.6 3.6.9 5c.2 1.2-1.1 2.1-2.1 1.5L12 19l-4.6 2.4c-1 .6-2.3-.3-2.1-1.5l.9-5-3.6-3.6c-.9-.8-.4-2.3.8-2.5l5-.7 2.2-4.6c.3-.6.8-1 1.4-1z" fill="${c}"/></svg>`;

/** Pastel star burst at a point. `spread` scales distance and size (used for celebrations). */
export function pastelBurst(x: number, y: number, count = 6, spread = 1) {
  const start = rnd(0, Math.PI * 2);
  for (let i = 0; i < count; i++) {
    const a = start + (i / count) * Math.PI * 2 + rnd(-0.25, 0.25);
    const d = rnd(28, 50) * spread;
    const size = rnd(9, 16) * Math.min(spread, 1.5);
    const el = document.createElement('span');
    el.className = 'click-star';
    el.style.width = el.style.height = `${size}px`;
    el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
    el.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    el.style.setProperty('--r', `${rnd(-90, 90)}deg`);
    el.style.setProperty('--s1', '1');
    el.style.setProperty('--t', `${rnd(0.6, 0.85)}s`);
    el.innerHTML = roundStar(PASTEL_COLORS[i % PASTEL_COLORS.length]);
    place(el, x, y);
  }
}

const pastel = (x: number, y: number) => pastelBurst(x, y);

const EFFECTS: Record<Effect, (x: number, y: number) => void> = { ripple, stars, pastel };

export function installClickEffect() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (reduce.matches || e.button > 0) return;
      EFFECTS[EFFECT](e.clientX, e.clientY);
    },
    { passive: true },
  );
}
