// ver.3 coin: the "Monogram coin" from coins.html, coloured in the ver.3 palette
// (butter face, hot-pink stitched rim, chocolate "m"). Drawn a size up from the plain app's coin.
import { useId } from 'react';

const INK = '#3E2620';
const PINK = '#D94A86';

export default function V3CoinIcon({ size = 14 }: { size?: number }) {
  const id = 'coin' + useId().replace(/:/g, '');
  const px = size >= 20 ? 32 : 20; // the app asks for 20 (big numbers) or 14 (prices)
  return (
    <svg className="v3-coin" width={px} height={px} viewBox="0 0 32 32" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-0.28em', flexShrink: 0 }}>
      <defs>
        <radialGradient id={id} cx=".38" cy=".32" r=".8">
          <stop offset="0" stopColor="#FFF8DE" />
          <stop offset="1" stopColor="#F3E3A6" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="13" fill={`url(#${id})`} stroke={INK} strokeWidth="1.5" />
      <circle cx="16" cy="16" r="10.6" fill="none" stroke={PINK} strokeWidth="1" strokeDasharray="1.3 1.6" />
      <path d="M9.6 11.4a8 8 0 0 1 4.4-3.4" fill="none" stroke="#FFFDF8" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M10.4 20.6V12.4M10.4 14.6c0-1.6 1.2-2.6 2.8-2.6s2.8 1 2.8 2.6v6M16 14.6c0-1.6 1.2-2.6 2.8-2.6s2.8 1 2.8 2.6v6" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="9.2" r=".95" fill={PINK} />
      <circle cx="16" cy="22.8" r=".95" fill={PINK} />
    </svg>
  );
}
