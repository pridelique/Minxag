// ver.2 adds playful extras (page transitions, toasts, palette, celebrations).
// It is switched on only by the ver.2 entry (design/v2); the normal app leaves it off.
export const V2 = { on: false };

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
