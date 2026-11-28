// ver.3 click sounds, made on the fly with Web Audio (no sound files).
// Each profile picks one in Settings, or turns them off. Kept short and quiet.
import { getPrefs } from './cursors';

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.22;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return { ac: ctx, dest: out! };
}

// one tone: wave, start/end pitch, length, loudness, delay
function tone(type: OscillatorType, from: number, to: number, len: number, vol = 1, delay = 0) {
  const { ac, dest } = audio();
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + len + 0.02);
}

// a short burst of filtered noise: the body of a keycap sound
let noiseBuf: AudioBuffer | null = null;
function noise(filter: BiquadFilterType, freq: number, q: number, len: number, vol = 1, delay = 0) {
  const { ac, dest } = audio();
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.25), ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf;
  f.type = filter; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random() * 0.15);
  src.stop(t + len + 0.02);
}
const vary = (v: number, by = 0.08) => v * (1 + (Math.random() - 0.5) * by * 2);

// Mechanical keyboard sound
const KEYCAPS = {
  // "clicky" blue switch: a sharp click, then the key hitting bottom
  clicky: () => { noise('highpass', vary(4200), 0.7, 0.012, 1.4); tone('square', vary(3200), 2600, 0.012, 0.08); noise('bandpass', vary(1800), 1, 0.03, 0.9, 0.018); },
};
export const isKeycap = (id: string) => id in KEYCAPS;

// "Huss": one "huss" cut from the clip on myinstants.com (public/v3/sounds/huss.mp3).
// It is fetched and decoded once, then played straight from memory so it starts instantly.
let hussBuf: AudioBuffer | null = null;
let hussLoading: Promise<void> | null = null;
function loadHuss() {
  hussLoading ??= fetch('/v3/sounds/huss.mp3')
    .then((r) => r.arrayBuffer())
    .then((b) => audio().ac.decodeAudioData(b))
    .then((buf) => { hussBuf = buf; })
    .catch(() => { hussLoading = null; });
  return hussLoading;
}
function playHuss() {
  const { ac } = audio();
  const go = () => {
    if (!hussBuf) return;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = hussBuf; g.gain.value = 2.6; // the clip is quieter than the made-up sounds
    src.connect(g).connect(out!);
    src.start();
  };
  if (hussBuf) go(); else void loadHuss()?.then(go);
}

export const CLICK_SOUNDS: { id: string; name: string; play: (() => void) | null }[] = [
  { id: 'pop', name: 'Soft pop', play: () => tone('sine', 520, 180, 0.09, 0.9) },
  { id: 'bubble', name: 'Bubble', play: () => tone('sine', 260, 900, 0.11, 0.8) },
  { id: 'tick', name: 'Pencil tick', play: () => { tone('triangle', 2100, 1600, 0.03, 0.5); tone('sine', 900, 700, 0.04, 0.25, 0.005); } },
  { id: 'chime', name: 'Little chime', play: () => { tone('sine', 1046.5, 1046.5, 0.45, 0.45); tone('sine', 1568, 1568, 0.4, 0.3, 0.06); } },
  { id: 'clicky', name: 'Keycap', play: KEYCAPS.clicky },
  { id: 'huss', name: 'Huss', play: playHuss },
  { id: 'off', name: 'Off', play: null },
];

// A cute two-note "boop" for the little animals, a bit different for each
export function playCritterSound(kind?: string) {
  if (getPrefs().clickSound === 'off' || document.hidden) return;
  const base = ({ paw: 880, carrot: 988, clover: 1175, note: 784, bone: 659, flower: 1319, seed: 1047, honey: 932 } as Record<string, number>)[kind ?? ''] ?? 880;
  tone('sine', base, base * 1.25, 0.08, 0.6);
  tone('sine', base * 1.5, base * 1.5, 0.14, 0.5, 0.08);
}

export function playClickSound(id: string) {
  if (document.hidden) return;
  CLICK_SOUNDS.find((s) => s.id === id)?.play?.();
}

export function installClickSounds() {
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // Choosing a sound in Settings plays the new one itself
    if ((e.target as Element | null)?.closest?.('[data-sound-option]')) return;
    playClickSound(getPrefs().clickSound);
  }, { passive: true });

  // With a keycap sound chosen, typing in a text box clicks too (not for held-down repeats)
  document.addEventListener('keydown', (e) => {
    const id = getPrefs().clickSound;
    if (!isKeycap(id) || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (!t || !(t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.key.length === 1 || ['Backspace', 'Enter', 'Delete', 'Tab'].includes(e.key)) playClickSound(id);
  });
}
