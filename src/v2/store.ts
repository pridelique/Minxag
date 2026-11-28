import { create } from 'zustand';
import type { SceneName } from '../scenes/illustrations';
import { prefersReduced } from './flag';

export interface Transition {
  id: number;
  label: string;
  scene: SceneName;
  x: number;
  y: number;
  phase: 'in' | 'hold' | 'out';
}
export type ToastTone = 'default' | 'done' | 'celebrate' | 'coin' | 'letter';
export interface Toast { id: number; text: string; tone: ToastTone }

interface FxState {
  transition: Transition | null;
  toasts: Toast[];
}

export const useFx = create<FxState>(() => ({ transition: null, toasts: [] }));

let seq = 0;

export function toast(text: string, tone: ToastTone = 'default') {
  const id = ++seq;
  useFx.setState((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
  window.setTimeout(() => useFx.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3000);
}

/**
 * Plays the loading screen; `go` runs while the screen fully covers the app
 * (so the page underneath can change), then it floats away.
 */
export function pageTransition(info: { label: string; scene: SceneName; x?: number; y?: number }, go: () => void) {
  if (prefersReduced() || useFx.getState().transition) {
    go();
    return;
  }
  const id = ++seq;
  const x = info.x ?? window.innerWidth / 2;
  const y = info.y ?? window.innerHeight / 2;
  const mine = (s: FxState) => s.transition?.id === id;
  useFx.setState({ transition: { id, label: info.label, scene: info.scene, x, y, phase: 'in' } });
  window.setTimeout(() => {
    go();
    useFx.setState((s) => (mine(s) ? { transition: { ...s.transition!, phase: 'hold' } } : s));
  }, 650);
  window.setTimeout(() => useFx.setState((s) => (mine(s) ? { transition: { ...s.transition!, phase: 'out' } } : s)), 1300);
  window.setTimeout(() => useFx.setState((s) => (mine(s) ? { transition: null } : s)), 1950);
}

export const isTransitioning = () => !!useFx.getState().transition;
