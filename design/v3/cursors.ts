// ver.3 cursors and per-profile look preferences (cursor style, cursor size, click effect id, little animals on/off).
// Each cursor has a normal shape and a shape for things you can click. Shapes are drawn
// on a 32x32 grid and scaled to the chosen size; the hotspot scales with them.
import { useAuth } from '../../src/store/auth';
import { useData } from '../../src/store/data';

const I = '#3E2620', R = '#E8A3B8', P = '#D94A86', G = '#CDD36A', W = '#FFFDF8', B = '#F3E3A6';

const heart = (fill: string, x = 0, y = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M16 27S4 19.6 4 11.6C4 7.6 7 5 10.4 5c2.4 0 4.3 1.3 5.6 3.2C17.3 6.3 19.2 5 21.6 5 25 5 28 7.6 28 11.6 28 19.6 16 27 16 27z" fill="${fill}" stroke="${I}" stroke-width="1" stroke-linejoin="round"/></g>`;
const pencilBody = `<g stroke="${I}" stroke-width="1" stroke-linejoin="round"><path d="M3 29l3-8L22 5l5 5L11 26z" fill="${G}"/><path d="M22 5l2-2 5 5-2 2z" fill="${R}"/><path d="M3 29l3-8 5 5z" fill="${B}"/></g>`;
const nib = (body: string, shine: string) =>
  `<path d="M3 29l4-12L20 4l8 8-13 13z" fill="${body}" stroke="${I}" stroke-width="1" stroke-linejoin="round"/><path d="M3 29l8-8" stroke="${shine}" stroke-width="1.2" stroke-linecap="round"/><circle cx="12" cy="20" r="1.8" fill="${shine}" stroke="${I}" stroke-width="1"/><path d="M20 4l8 8" stroke="${I}" stroke-width="3" stroke-linecap="round"/>`;
const flower = (fill: string, d: number, r: number) => {
  let p = '';
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; p += `<circle cx="${16 + Math.cos(a) * d}" cy="${16 + Math.sin(a) * d}" r="${r}"/>`; }
  return `<g fill="${fill}" stroke="${I}" stroke-width="1">${p}</g><circle cx="16" cy="16" r="${r * 0.75}" fill="${B}" stroke="${I}" stroke-width="1"/>`;
};
const pin = (head: string) =>
  `<path d="M5 28l9-9" stroke="${I}" stroke-width="1.8" stroke-linecap="round"/><path d="M11 15l6 6" stroke="${I}" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="12" r="7" fill="${head}" stroke="${I}" stroke-width="1"/>`;

type Shape = [body: string, x: number, y: number];
export type CursorStyle = { id: string; name: string; normal: Shape; hover: Shape };

export const CURSORS: CursorStyle[] = [
  { id: 'rose-arrow', name: 'Rose arrow',
    normal: [`<path d="M4 3l20 9.5-8.6 2.4L11.5 24z" fill="${R}" stroke="${I}" stroke-width="1" stroke-linejoin="round"/>`, 4, 3],
    hover: [heart(P), 16, 16] },
  { id: 'pencil', name: 'Pencil',
    normal: [`${pencilBody}<path d="M3 29l1.3-3.4 2.1 2.1z" fill="${I}"/>`, 3, 29],
    hover: [`${pencilBody}<path d="M3 29l1.3-3.4 2.1 2.1z" fill="${P}"/>${heart(P, 18, 18, 0.42)}`, 3, 29] },
  { id: 'fountain-pen', name: 'Fountain pen',
    normal: [nib(I, B), 3, 29], hover: [nib(P, R) + heart(P, 18, 17, 0.4), 3, 29] },
  { id: 'sewing-button', name: 'Sewing button',
    normal: [`<circle cx="16" cy="16" r="9" fill="${R}" stroke="${I}" stroke-width="1"/><circle cx="16" cy="16" r="6.5" fill="none" stroke="${I}" stroke-width=".8" opacity=".5"/><circle cx="13.5" cy="16" r="1.5" fill="${I}"/><circle cx="18.5" cy="16" r="1.5" fill="${I}"/>`, 16, 16],
    hover: [`<circle cx="16" cy="16" r="10" fill="${G}" stroke="${I}" stroke-width="1"/><circle cx="16" cy="16" r="7.5" fill="none" stroke="${I}" stroke-width=".8" opacity=".5"/><circle cx="13" cy="13" r="1.4" fill="${I}"/><circle cx="19" cy="13" r="1.4" fill="${I}"/><circle cx="13" cy="19" r="1.4" fill="${I}"/><circle cx="19" cy="19" r="1.4" fill="${I}"/><path d="M13 13l6 6M19 13l-6 6" stroke="${P}" stroke-width="1.6" stroke-linecap="round"/>`, 16, 16] },
  { id: 'flower', name: 'Flower', normal: [flower(R, 6, 4.2), 16, 16], hover: [flower(P, 8, 5.2), 16, 16] },
  { id: 'push-pin', name: 'Push pin',
    normal: [pin(R), 5, 28], hover: [pin(P) + `<circle cx="18" cy="11" r="2" fill="${W}" opacity=".8"/>`, 5, 28] },
];

export const SIZES = [
  { label: 'Small', px: 32 },
  { label: 'Medium', px: 36 },
  { label: 'Large', px: 44 },
] as const;

export type LookPrefs = { cursor: string; size: number; clickFx: string; clickSound: string; critters: boolean; critterPick: string[]; coin: string };
export const DEFAULT_PREFS: LookPrefs = { cursor: 'rose-arrow', size: 36, clickFx: 'take-turns', clickSound: 'pop', critters: true, coin: 'santa',
  critterPick: ['Kitten', 'Bunny', 'Ladybug', 'Duckling', 'Puppy', 'Butterfly', 'Hamster', 'Bumblebee'] };

export const cursorSvg = (body: string, size: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">${body}</svg>`)}`;
const cursorCss = ([body, x, y]: Shape, size: number, fallback: string) => {
  const k = size / 32;
  return `url("${cursorSvg(body, size)}") ${Math.round(x * k)} ${Math.round(y * k)}, ${fallback}`;
};

// ---- preferences, stored per profile in this browser ----
const key = (profileId: string | null) => `minxag.v3.look.${profileId ?? 'guest'}`;
let current: LookPrefs = { ...DEFAULT_PREFS };
const listeners = new Set<() => void>();

export function getPrefs() { return current; }
export function subscribePrefs(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

function load(profileId: string | null): LookPrefs {
  try {
    // The signed-in account's saved settings come first (they travel with the account), then this browser's copy
    const fromAccount = profileId ? (useData.getState().prefs?.look as Partial<LookPrefs> | undefined) : undefined;
    const raw = fromAccount ? null : localStorage.getItem(key(profileId));
    if (fromAccount || raw) {
      const saved = fromAccount ? { ...fromAccount } : JSON.parse(raw!);
      // Earlier saves stored the click effect as on/off
      if (typeof saved.clickFx === 'boolean') saved.clickFx = saved.clickFx ? 'take-turns' : 'off';
      // Sounds that were removed: thock/clack became the one Keycap sound, Kalimba became Soft pop
      if (saved.clickSound === 'thock' || saved.clickSound === 'clack') saved.clickSound = 'clicky';
      if (saved.clickSound === 'kalimba') saved.clickSound = 'pop';
      return { ...DEFAULT_PREFS, ...saved };
    }
  } catch { /* storage unavailable: use defaults */ }
  return { ...DEFAULT_PREFS };
}

export function setPrefs(patch: Partial<LookPrefs>) {
  current = { ...current, ...patch };
  const id = useAuth.getState().currentId;
  try { localStorage.setItem(key(id), JSON.stringify(current)); } catch { /* ignore */ }
  // Saved with the account's data, so it is the same on every device
  if (id) useData.setState((s) => ({ prefs: { ...s.prefs, look: { ...current } } }));
  apply();
  listeners.forEach((fn) => fn());
}

let styleEl: HTMLStyleElement | null = null;
function apply() {
  styleEl ??= document.head.appendChild(document.createElement('style'));
  const c = CURSORS.find((x) => x.id === current.cursor);
  // v3.css reads these variables everywhere it sets a cursor, so classes like .btn or .tab follow along.
  styleEl.textContent = c
    ? `:root { --cur-normal: ${cursorCss(c.normal, current.size, 'auto')}; --cur-hover: ${cursorCss(c.hover, current.size, 'pointer')}; }`
    : ''; // 'system': leave the browser's own cursors
}

// Load the signed-in profile's prefs now, and again whenever the profile changes.
export function installLookPrefs() {
  let last: string | null | undefined;
  const sync = () => {
    const id = useAuth.getState().currentId;
    if (id === last) return;
    last = id;
    current = load(id);
    // Settings made in this browser before they were saved with the account: save them now
    if (id && !useData.getState().prefs?.look) useData.setState((s) => ({ prefs: { ...s.prefs, look: { ...current } } }));
    apply();
    listeners.forEach((fn) => fn());
  };
  sync();
  useAuth.subscribe(sync);
  // When the account's data arrives or changes on another device, pick up its settings
  useData.subscribe((s, prev) => {
    if (s.prefs?.look === prev.prefs?.look || !useAuth.getState().currentId) return;
    if (JSON.stringify(s.prefs?.look) === JSON.stringify(current)) return;
    current = load(useAuth.getState().currentId);
    apply();
    listeners.forEach((fn) => fn());
  });
}
