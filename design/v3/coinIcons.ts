// ver.3 coin icons: the picture shown next to coin amounts (Dashboard, Rewards).
// Chosen in Settings; all drawn on a 32 x 32 grid in the ver.3 palette with chocolate lines.
const I = '#3E2620', RED = '#C2333B', RED2 = '#A8262E', W = '#FFFDF8', CR = '#FBF3E4', PINK = '#D94A86', ROSE = '#E8A3B8';
const OLIVE = '#6E7B3C', GREEN = '#AEBB4C', BUTTER = '#F3E3A6', GOLD = '#E8BC4F', KRAFT = '#C98C3A', BLUE = '#2F4BB5';
const st = (w = 1.5) => `stroke="${I}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

export interface CoinPic { id: string; name: string; svg: string }

export const COIN_ICONS: CoinPic[] = [
  { id: 'santa', name: 'Santa hat', svg: `
    <path d="M7 21.4C7.6 13 12.6 6.8 19.6 6c4-.4 6.8 1.8 7 5.6-1.6-1.8-4.2-2-5.8-.2 2 2.8 3.6 6.4 4.2 10z" fill="${RED}" ${st()}/>
    <path d="M10.4 18.6c1.4-5.2 4.6-8.6 8.6-9.8" fill="none" stroke="${RED2}" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>
    <path d="M5.2 21.2c.8-1.2 2.2-1.4 3-.6.8-1.2 2.4-1.2 3.2-.2.8-1.2 2.4-1.2 3.2-.2.8-1.2 2.4-1.2 3.2-.2.8-1.2 2.4-1.2 3.2-.2.8-1.2 2.4-1.2 3.2 0 1.6.4 2 2.4.6 3.4.8 1.4-.4 3.4-2 3.2-.8 1.2-2.4 1.2-3.2.2-.8 1.2-2.4 1.2-3.2.2-.8 1.2-2.4 1.2-3.2.2-.8 1.2-2.4 1.2-3.2.2-.8 1.2-2.4 1-3-.4-1.6.2-2.8-1.4-2.2-3-.8-1-.6-2.4.6-3z" fill="${W}" ${st(1.3)}/>
    <circle cx="26.6" cy="12.4" r="3.2" fill="${W}" ${st(1.3)}/>
    <circle cx="10.2" cy="23.4" r=".8" fill="${ROSE}"/><circle cx="17" cy="23.6" r=".8" fill="${ROSE}"/><circle cx="23.6" cy="23.4" r=".8" fill="${ROSE}"/>` },

  { id: 'cane', name: 'Candy cane', svg: `
    <path d="M12.4 28V12.6a5.6 5.6 0 0 1 11.2 0v2" fill="none" stroke="${I}" stroke-width="6.6" stroke-linecap="round"/>
    <path d="M12.4 28V12.6a5.6 5.6 0 0 1 11.2 0v2" fill="none" stroke="${W}" stroke-width="4" stroke-linecap="round"/>
    <path d="M12.4 28V12.6a5.6 5.6 0 0 1 11.2 0v2" fill="none" stroke="${RED}" stroke-width="4" stroke-dasharray="2.2 2.6"/>` },

  { id: 'gingerbread', name: 'Gingerbread', svg: `
    <path d="M16 3.6a4.6 4.6 0 0 1 3.2 7.9c2.8.1 5.6.4 7.2 1.3 1.4.8.8 3-.8 3.2l-4.2.4.6 4.6 3 4.6c.9 1.4-.6 3-2 2.2L16 24.4l-7 3.4c-1.4.8-2.9-.8-2-2.2l3-4.6.6-4.6-4.2-.4c-1.6-.2-2.2-2.4-.8-3.2 1.6-.9 4.4-1.2 7.2-1.3A4.6 4.6 0 0 1 16 3.6z" fill="${KRAFT}" ${st()}/>
    <circle cx="14.4" cy="7.6" r=".9" fill="${I}"/><circle cx="17.6" cy="7.6" r=".9" fill="${I}"/>
    <path d="M14.4 9.6q1.6 1.2 3.2 0" fill="none" ${st(1)}/>
    <circle cx="16" cy="14.6" r="1" fill="${PINK}"/><circle cx="16" cy="18" r="1" fill="${GREEN}"/>
    <path d="M7.6 13.6l1 .8 1-.8M22.4 13.6l1 .8 1-.8M9.4 24.2l1 .8 1-.8M20.6 24.2l1 .8 1-.8" fill="none" stroke="${W}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>` },

  { id: 'tree', name: 'Christmas tree', svg: `
    <path d="M16 4.6l5 6.4h-2.4l4.6 6h-2.6l5 6.6H6.4l5-6.6H8.8l4.6-6H11z" fill="${OLIVE}" ${st()}/>
    <path d="M10.4 16.4q5.6 2.2 11.4-.6M8.8 22.4q7 2.4 14.4-.6" fill="none" stroke="${BUTTER}" stroke-width="1" stroke-dasharray="1.4 1.6" stroke-linecap="round"/>
    <rect x="13.8" y="23.6" width="4.4" height="4.4" rx=".8" fill="${KRAFT}" ${st(1.2)}/>
    <circle cx="13" cy="14.2" r="1.1" fill="${PINK}"/><circle cx="19.6" cy="19.6" r="1.1" fill="${RED}"/><circle cx="12.4" cy="20.4" r="1.1" fill="${BUTTER}"/><circle cx="18.6" cy="12.6" r="1" fill="${W}"/>
    <path d="M16 1.4l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" fill="${GOLD}" ${st(.9)}/>` },

  { id: 'present', name: 'Present', svg: `
    <rect x="5.4" y="13.4" width="21.2" height="14" rx="1.6" fill="${ROSE}" ${st()}/>
    <rect x="4.2" y="9.6" width="23.6" height="4.6" rx="1.4" fill="${PINK}" ${st()}/>
    <path d="M14 9.6h4v17.8h-4z" fill="${W}" ${st(1.2)}/>
    <path d="M16 9.4c-1.6-3.4-6-4.6-6.6-2.2-.5 2 3 2.6 6.6 2.2zM16 9.4c1.6-3.4 6-4.6 6.6-2.2.5 2-3 2.6-6.6 2.2z" fill="${W}" ${st(1.2)}/>
    <circle cx="9.4" cy="19.6" r=".8" fill="${W}"/><circle cx="22.2" cy="22.8" r=".8" fill="${W}"/><circle cx="9.6" cy="24.6" r=".8" fill="${W}"/><circle cx="22" cy="17.6" r=".8" fill="${W}"/>` },

  { id: 'bell', name: 'Jingle bell', svg: `
    <path d="M16 6.4c-5 0-7.8 3.6-7.8 8.6 0 4.4-1.6 6.6-3.2 8h22c-1.6-1.4-3.2-3.6-3.2-8 0-5-2.8-8.6-7.8-8.6z" fill="${GOLD}" ${st()}/>
    <path d="M11.2 13.4c.4-2.4 1.8-3.8 3.8-4.4" fill="none" stroke="${W}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>
    <path d="M13.2 23.2a2.8 2.8 0 0 0 5.6 0" fill="${KRAFT}" ${st(1.3)}/>
    <path d="M16 6.4c-2.6-3.4-6.2-3.6-6.4-1.6-.2 1.8 3.2 2.2 6.4 1.6zM16 6.4c2.6-3.4 6.2-3.6 6.4-1.6.2 1.8-3.2 2.2-6.4 1.6z" fill="${RED}" ${st(1.1)}/>
    <path d="M16 6.4l-2.4 4M16 6.4l2.4 4" ${st(1.1)} stroke="${RED2}"/>` },

  { id: 'mitten', name: 'Mitten', svg: `
    <path d="M9.4 21.6c-1.6-3.4-2.4-7.4-1.6-11 .9-4 4.4-6.6 8.2-5.8 3.6.8 5.6 4.2 5.2 8l2.4-2.4c1.4-1.4 3.6-.4 3.4 1.6-.2 1.6-1.6 3.6-3.8 5.8-1 1-1.6 2.4-1.8 3.8z" fill="${RED}" ${st()}/>
    <rect x="8.4" y="21" width="13.6" height="6.4" rx="2" transform="rotate(-6 15.2 24.2)" fill="${W}" ${st(1.3)}/>
    <path d="M10.6 24.6h9" stroke="${ROSE}" stroke-width="1.2" stroke-dasharray="1.2 1.6" stroke-linecap="round" transform="rotate(-6 15.2 24.2)"/>
    <path d="M12 11.2l1.4 1.4 1.4-1.4M12 15.4l1.4 1.4 1.4-1.4" fill="none" stroke="${W}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>` },

  { id: 'snowflake', name: 'Snowflake', svg: `
    <circle cx="16" cy="16" r="13" fill="${CR}" ${st()}/>
    <g stroke="${BLUE}" stroke-width="1.6" stroke-linecap="round" fill="none">
      ${[0, 60, 120].map((r) => `<path d="M16 6.4v19.2M13.6 8.6L16 11l2.4-2.4M13.6 23.4L16 21l2.4 2.4" transform="rotate(${r} 16 16)"/>`).join('')}
    </g>
    <circle cx="16" cy="16" r="1.6" fill="${W}" ${st(1)}/>` },

  { id: 'coin', name: 'Monogram coin', svg: `
    <circle cx="16" cy="16" r="13" fill="${BUTTER}" ${st()}/>
    <circle cx="16" cy="16" r="10.6" fill="none" stroke="${PINK}" stroke-width="1" stroke-dasharray="1.3 1.6"/>
    <path d="M9.6 11.4a8 8 0 0 1 4.4-3.4" fill="none" stroke="${W}" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M10.4 20.6V12.4M10.4 14.6c0-1.6 1.2-2.6 2.8-2.6s2.8 1 2.8 2.6v6M16 14.6c0-1.6 1.2-2.6 2.8-2.6s2.8 1 2.8 2.6v6" fill="none" ${st(1.6)}/>
    <circle cx="16" cy="9.2" r=".95" fill="${PINK}"/><circle cx="16" cy="22.8" r=".95" fill="${PINK}"/>` },
];

export const DEFAULT_COIN = 'santa';
export const coinSvg = (id: string) => (COIN_ICONS.find((c) => c.id === id) ?? COIN_ICONS[0]).svg;
