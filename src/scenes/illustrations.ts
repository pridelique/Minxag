// Hand-drawn gouache-style illustrations (inline SVG) used across the app.

export const P = {
  sky100: '#EAF4F7', sky300: '#A9D3EC', sky500: '#6FA8CF',
  leaf300: '#B5D29A', leaf500: '#7FAE6E', leaf700: '#4E7A4F', leaf900: '#35573A',
  sun300: '#F8DE97', sun500: '#F2B880',
  rose300: '#F2C4CE', plum500: '#9C6B98',
  ink900: '#2E3A4B', ink600: '#5A6576',
  paper: '#FFFDF8', wood: '#C99A6B', woodDark: '#8F6646', wall: '#EFE4CF',
  sea: '#7FB3C8', night: '#2E3A5C',
};

export type SceneName =
  | 'dawn' | 'meadow' | 'study' | 'kitchen' | 'living' | 'garden'
  | 'festival' | 'field' | 'seaside' | 'hill' | 'library' | 'attic';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const W = 1200;
const H = 320;

function defs(id: string, sky: [string, string, string?]) {
  const stops = sky.filter(Boolean).map((c, i, a) => `<stop offset="${(i / (a.length - 1)) * 100}%" stop-color="${c}"/>`).join('');
  return `<defs>
  <linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>
  <filter id="${id}-wc" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="2" seed="7" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="7" result="d"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.035 0.06" numOctaves="3" seed="12" result="m"/>
    <feColorMatrix in="m" type="saturate" values="0" result="mg"/>
    <feComposite in="d" in2="mg" operator="arithmetic" k1="0.42" k2="0.78" k3="0" k4="0" result="p"/>
    <feComposite in="p" in2="d" operator="in"/>
  </filter>
  <filter id="${id}-grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3"/>
    <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0.55 0"/>
  </filter>
  <linearGradient id="${id}-win" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#B9D3EA"/><stop offset="100%" stop-color="#F6D1A8"/></linearGradient>
  <radialGradient id="${id}-glow"><stop offset="0%" stop-color="${P.sun300}" stop-opacity=".9"/><stop offset="100%" stop-color="${P.sun300}" stop-opacity="0"/></radialGradient>
</defs>`;
}

function wrap(id: string, sky: [string, string, string?], body: string, label: string) {
  return `<svg class="scene-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
${defs(id, sky)}
<rect width="${W}" height="${H}" fill="url(#${id}-sky)"/>
<g filter="url(#${id}-wc)">${body}</g>
<rect width="${W}" height="${H}" filter="url(#${id}-grain)" opacity=".16" style="mix-blend-mode:multiply"/>
</svg>`;
}

function hill(base: number, amp: number, seed: number, fill: string, bumps = 4) {
  const r = rng(seed);
  const step = W / bumps;
  let d = `M -20 ${H} L -20 ${base}`;
  let x = -20;
  for (let i = 0; i < bumps; i++) {
    const nx = x + step + 20 / bumps;
    const peak = base - amp * (0.5 + r() * 0.6);
    d += ` Q ${x + step / 2} ${peak} ${nx} ${base - amp * r() * 0.25}`;
    x = nx;
  }
  return `<path d="${d} L ${W + 20} ${H} Z" fill="${fill}" stroke="#FFFFFF" stroke-opacity=".28" stroke-width="5"/>`;
}

function cloud(x: number, y: number, s: number, cls = 'drift', fill = '#FFFFFF', op = 0.92) {
  return `<g class="${cls}" opacity="${op}"><g transform="translate(${x} ${y}) scale(${s})" fill="${fill}">
  <ellipse cx="0" cy="0" rx="46" ry="26"/><ellipse cx="38" cy="-14" rx="36" ry="30"/>
  <ellipse cx="78" cy="-2" rx="40" ry="24"/><ellipse cx="40" cy="12" rx="62" ry="18"/>
  <ellipse cx="44" cy="20" rx="58" ry="9" fill="#C9DCEB" opacity=".55"/><ellipse cx="30" cy="-24" rx="18" ry="9" fill="#FFFFFF"/></g></g>`;
}

function tree(x: number, y: number, s: number, c1 = P.leaf500, c2 = P.leaf700) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="-10" width="10" height="46" rx="4" fill="${P.woodDark}"/>
  <g class="sway"><circle cx="0" cy="-40" r="34" fill="${c2}"/><circle cx="-22" cy="-22" r="24" fill="${c2}"/>
  <circle cx="22" cy="-24" r="26" fill="${c2}"/><circle cx="-6" cy="-50" r="22" fill="${c1}"/><circle cx="14" cy="-34" r="16" fill="${c1}"/></g></g>`;
}

function flowers(seed: number, n: number, y0: number, y1: number, colors: string[]) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W;
    const y = y0 + r() * (y1 - y0);
    const sz = 2 + r() * 3.5 * ((y - y0) / (y1 - y0) + 0.4);
    out += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${sz.toFixed(1)}" fill="${colors[Math.floor(r() * colors.length)]}"/>`;
  }
  return out;
}

function bird(x: number, y: number, s = 1) {
  return `<path class="bob" transform="translate(${x} ${y}) scale(${s})" d="M0 0 q6 -7 12 0 q6 -7 12 0" fill="none" stroke="${P.ink600}" stroke-width="2" stroke-linecap="round"/>`;
}

function windowFrame(x: number, y: number, w: number, h: number, sky: string, inner = '') {
  const cid = `win-${x}-${y}-${w}`;
  return `<g><clipPath id="${cid}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
  <rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="6" fill="${P.wood}"/>
  <g clip-path="url(#${cid})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${sky}"/>${inner}</g>
  <rect x="${x + w / 2 - 4}" y="${y}" width="8" height="${h}" fill="${P.wood}"/>
  <rect x="${x}" y="${y + h / 2 - 4}" width="${w}" height="8" fill="${P.wood}"/></g>`;
}

const scenes: Record<SceneName, () => string> = {
  dawn: () => wrap('dawn', ['#F6D4C8', '#F8E6CF', P.sky100], `
    <circle cx="880" cy="250" r="140" fill="url(#dawn-glow)"/><circle cx="880" cy="250" r="44" fill="${P.sun300}"/>
    ${cloud(160, 90, 0.9)}${cloud(620, 60, 0.6)}
    ${hill(250, 50, 3, '#C9D9B7', 3)}${hill(285, 40, 9, P.leaf500, 2)}
    ${tree(760, 248, 1.1)}${bird(420, 120)}${bird(450, 105, 0.7)}`, 'Dawn over a quiet hill'),

  // Hills and trees sit 50px higher than in the other scenes, leaving a wide meadow in front.
  meadow: () => wrap('meadow', [P.sky300, '#CFE6F1', P.sky100], `
    <circle cx="1040" cy="70" r="120" fill="url(#meadow-glow)"/><circle cx="1040" cy="70" r="34" fill="#FFF4CF"/>
    ${cloud(120, 70, 1.1)}${cloud(520, 45, 0.8)}${cloud(820, 95, 0.7)}
    <g transform="translate(0 -50)">
      ${hill(210, 60, 1, '#C6DDB7', 5)}${hill(250, 55, 5, P.leaf300, 4)}${hill(290, 40, 8, P.leaf500, 3)}
      ${tree(180, 232, 0.9)}${tree(240, 240, 0.6, P.leaf300, P.leaf500)}${tree(990, 250, 0.8)}
    </g>
    <rect x="-20" y="236" width="${W + 40}" height="${H - 236}" fill="${P.leaf500}"/>
    ${flowers(4, 150, 222, 316, [P.rose300, '#FFFFFF', P.sun300])}
    ${bird(640, 110)}${bird(668, 96, 0.7)}
    <g class="bob"><ellipse cx="560" cy="296" rx="9" ry="5" fill="#E9A3A0"/></g>`,
    'A sunny meadow with rolling hills'),

  study: () => wrap('study', [P.wall, P.wall], `
    ${windowFrame(380, 40, 440, 210, 'url(#study-win)', `
      ${cloud(430, 110, 0.6)}${hill(230, 30, 2, P.leaf300)}${tree(720, 230, 0.9)}`)}
    <rect x="0" y="270" width="${W}" height="50" fill="${P.wood}"/><rect x="0" y="262" width="${W}" height="10" fill="${P.woodDark}"/>
    <g transform="translate(420 262)"><ellipse cx="0" cy="-12" rx="30" ry="16" fill="#8A8F9E"/><circle cx="24" cy="-22" r="12" fill="#8A8F9E"/>
      <path d="M16 -32 l4 -10 l6 9 Z M28 -33 l5 -9 l4 10 Z" fill="#8A8F9E"/><path class="sway" d="M-28 -8 q-26 4 -20 -18" stroke="#8A8F9E" stroke-width="7" fill="none" stroke-linecap="round"/></g>
    <g transform="translate(1000 262)"><rect x="-6" y="-120" width="12" height="120" fill="${P.ink600}"/>
      <path d="M-50 -120 L50 -120 L30 -170 L-30 -170 Z" fill="${P.sun500}"/><circle cx="0" cy="-100" r="80" fill="url(#study-glow)" class="glow"/></g>
    <g transform="translate(160 262)"><rect x="-26" y="-50" width="52" height="50" rx="6" fill="#D88C6B"/><path class="sway" d="M0 -50 q-30 -40 -10 -70 M0 -50 q20 -50 30 -60 M0 -50 q-4 -40 4 -80" stroke="${P.leaf700}" stroke-width="8" fill="none" stroke-linecap="round"/></g>`,
    'A study room window in the late afternoon'),

  kitchen: () => wrap('kitchen', ['#F5EAD6', '#F2E4CC'], `
    ${Array.from({ length: 24 }, (_, i) => `<rect x="${(i % 12) * 100}" y="${180 + Math.floor(i / 12) * 50}" width="96" height="46" rx="4" fill="#FFFFFF" opacity=".45"/>`).join('')}
    ${windowFrame(760, 36, 300, 150, P.sky300, `${cloud(800, 100, 0.5)}<circle cx="1010" cy="80" r="20" fill="#FFF4CF"/>`)}
    <rect x="60" y="110" width="540" height="12" rx="3" fill="${P.wood}"/>
    <rect x="90" y="56" width="50" height="54" rx="10" fill="${P.sun300}"/><rect x="96" y="48" width="38" height="12" rx="3" fill="${P.woodDark}"/>
    <rect x="170" y="66" width="44" height="44" rx="8" fill="${P.rose300}"/><rect x="176" y="58" width="32" height="10" rx="3" fill="${P.woodDark}"/>
    <rect x="240" y="50" width="56" height="60" rx="12" fill="${P.leaf300}"/><rect x="250" y="42" width="36" height="10" rx="3" fill="${P.woodDark}"/>
    <circle cx="380" cy="86" r="24" fill="#FFFFFF"/><circle cx="380" cy="86" r="16" fill="${P.sky300}"/>
    <g transform="translate(500 84)"><path d="M-30 26 q0 -40 30 -40 q30 0 30 40 Z" fill="${P.plum500}"/><rect x="-6" y="-22" width="12" height="8" rx="3" fill="${P.ink900}"/><path d="M28 6 q22 -4 26 -20" stroke="${P.plum500}" stroke-width="7" fill="none"/></g>
    <rect x="0" y="282" width="${W}" height="38" fill="${P.wood}"/><rect x="0" y="276" width="${W}" height="8" fill="${P.woodDark}"/>
    <g transform="translate(900 276)"><rect x="-22" y="-36" width="44" height="36" rx="6" fill="#D88C6B"/><g class="sway"><circle cx="-10" cy="-50" r="14" fill="${P.leaf500}"/><circle cx="10" cy="-56" r="16" fill="${P.leaf700}"/><circle cx="2" cy="-70" r="12" fill="${P.leaf500}"/></g></g>`,
    'A sunny kitchen in the morning'),

  living: () => wrap('living', ['#E9EEE6', '#E4E8DD'], `
    ${windowFrame(140, 40, 260, 170, P.sky300, `${cloud(170, 110, 0.55)}${hill(200, 24, 4, P.leaf300)}`)}
    <rect x="560" y="50" width="150" height="120" rx="6" fill="${P.paper}"/><rect x="560" y="50" width="150" height="28" rx="6" fill="${P.rose300}"/>
    ${Array.from({ length: 12 }, (_, i) => `<rect x="${572 + (i % 4) * 34}" y="${88 + Math.floor(i / 4) * 26}" width="24" height="18" rx="3" fill="${i === 6 ? P.sun500 : '#E6E1D4'}"/>`).join('')}
    <path d="M760 286 q0 -86 110 -86 h170 q110 0 110 86 Z" fill="${P.sea}"/><rect x="740" y="250" width="440" height="40" rx="18" fill="#6E9FB6"/>
    <g transform="translate(470 290)"><rect x="-28" y="-46" width="56" height="46" rx="8" fill="${P.paper}"/><g class="sway">
      <path d="M0 -46 q-50 -40 -40 -110 M0 -46 q40 -60 50 -120 M0 -46 q-6 -70 8 -140 M0 -46 q-30 -20 -60 -50 M0 -46 q30 -30 62 -40" stroke="${P.leaf700}" stroke-width="12" fill="none" stroke-linecap="round"/></g></g>
    <rect x="0" y="290" width="${W}" height="30" fill="${P.wood}"/>
    <ellipse cx="600" cy="306" rx="260" ry="12" fill="${P.sun300}" opacity=".7"/>`,
    'A calm living room with a wall calendar'),

  garden: () => wrap('garden', [P.sky300, P.sky100], `
    ${cloud(220, 70, 0.8)}${cloud(780, 50, 0.6)}
    ${hill(200, 40, 11, '#C6DDB7', 4)}
    <g fill="${P.wood}">${Array.from({ length: 30 }, (_, i) => `<rect x="${i * 42}" y="168" width="14" height="70" rx="6"/>`).join('')}<rect x="0" y="186" width="${W}" height="10"/><rect x="0" y="214" width="${W}" height="10"/></g>
    <rect x="0" y="232" width="${W}" height="90" fill="${P.leaf300}"/>
    ${[250, 280, 306].map((y, row) => `<rect x="0" y="${y}" width="${W}" height="16" rx="8" fill="#B08A64"/>${Array.from({ length: 22 }, (_, i) => `<g class="sway" transform="translate(${30 + i * 54 + row * 18} ${y + 2})"><path d="M0 0 q-10 -12 -2 -18 q6 6 2 18 q10 -14 14 -10 q-4 8 -14 10" fill="${row === 1 ? P.leaf700 : P.leaf500}"/></g>`).join('')}`).join('')}
    <g transform="translate(1040 236)"><path d="M-30 0 h50 l-6 -40 h-38 Z" fill="${P.sky500}"/><path d="M20 -30 l40 -20" stroke="${P.sky500}" stroke-width="8"/><path d="M-26 -40 q20 -26 40 0" stroke="${P.sky500}" stroke-width="6" fill="none"/></g>
    <g transform="translate(140 252)"><path d="M0 0 q-4 -16 12 -16 q14 0 10 16 Z" fill="${P.sun500}"/><path d="M-10 0 h40" stroke="#C9B9A0" stroke-width="5" stroke-linecap="round"/><path d="M-8 -2 l-6 -10 M-4 -2 l-2 -12" stroke="#C9B9A0" stroke-width="2"/></g>`,
    'A vegetable garden with rows of seedlings'),

  festival: () => wrap('festival', ['#26314F', P.night, '#56608D'], `
    ${Array.from({ length: 40 }, (_, i) => { const r = rng(i + 11); return `<circle class="twinkle" style="animation-delay:${(r() * 4).toFixed(1)}s" cx="${(r() * W).toFixed(0)}" cy="${(r() * 140).toFixed(0)}" r="${(0.8 + r() * 1.6).toFixed(1)}" fill="#FFF6D8"/>`; }).join('')}
    <circle cx="980" cy="70" r="30" fill="#FFF1C9"/>
    ${hill(240, 40, 6, '#3A4670', 4)}
    <path d="M0 80 Q300 150 600 90 T1200 100" stroke="${P.ink900}" stroke-width="2" fill="none"/>
    ${Array.from({ length: 11 }, (_, i) => { const x = 50 + i * 110; const y = 80 + Math.sin(i * 0.9) * 22 + 22; const c = [P.sun500, P.rose300, P.sun300][i % 3]; return `<g class="bob" style="animation-delay:${i * 0.3}s"><circle cx="${x}" cy="${y + 26}" r="34" fill="${c}" opacity=".25"/><rect x="${x - 14}" y="${y + 8}" width="28" height="36" rx="12" fill="${c}"/><rect x="${x - 8}" y="${y + 4}" width="16" height="6" fill="${P.ink900}"/></g>`; }).join('')}
    ${[120, 460, 820].map((x, i) => `<g transform="translate(${x} 300)"><rect x="0" y="-70" width="200" height="70" fill="${i === 1 ? '#7D5A7B' : '#5B4A6E'}"/><path d="M-14 -70 h228 l-20 -34 h-188 Z" fill="${[P.rose300, P.sun500, P.leaf300][i]}"/><rect x="20" y="-50" width="160" height="26" fill="#FFE3A8" opacity=".85"/></g>`).join('')}
    <rect x="0" y="300" width="${W}" height="20" fill="#2A3352"/>
    ${Array.from({ length: 7 }, (_, i) => `<circle class="twinkle" style="animation-delay:${i * 0.7}s" cx="${100 + i * 160}" cy="${200 + (i % 3) * 20}" r="2.5" fill="#E8F59A"/>`).join('')}`,
    'A night festival lit by lanterns'),

  field: () => wrap('field', ['#BFDDF0', '#E6F1F3', '#FBEFE2'], `
    ${cloud(80, 90, 1.2)}${cloud(460, 60, 0.9)}${cloud(900, 100, 1.1)}
    ${hill(220, 30, 13, '#CFE0BE', 5)}
    <rect x="0" y="222" width="${W}" height="100" fill="${P.leaf300}"/>
    ${flowers(21, 160, 226, 260, ['#F7D4DC', '#FFFFFF', '#F9E7A8'])}
    ${flowers(22, 140, 260, 320, [P.rose300, P.sun300, '#E9A3C0', '#FFFFFF'])}
    <g class="bob"><path d="M720 170 q-10 -12 0 -16 q10 4 0 16 q10 -12 18 -6 q-6 10 -18 6" fill="${P.sun500}"/></g>
    <g class="bob" style="animation-delay:1.2s"><path d="M300 190 q-8 -10 0 -13 q8 3 0 13 q8 -10 14 -5 q-5 8 -14 5" fill="${P.rose300}"/></g>`,
    'A field of flowers under a wide sky'),

  seaside: () => wrap('seaside', [P.sky300, '#DCEEF4'], `
    ${cloud(200, 70, 0.9)}${cloud(700, 90, 0.7)}
    <rect x="0" y="190" width="${W}" height="130" fill="${P.sea}"/>
    <path d="M0 200 h${W}" stroke="#FFFFFF" stroke-width="2" opacity=".6"/>
    ${Array.from({ length: 8 }, (_, i) => `<path class="drift" d="M${60 + i * 150} ${226 + (i % 3) * 16} q12 -6 24 0" stroke="#FFFFFF" stroke-width="2.5" fill="none" opacity=".7"/>`).join('')}
    <g class="bob"><path d="M560 188 h60 l-10 12 h-40 Z" fill="${P.woodDark}"/><path d="M590 186 v-46 l28 40 Z" fill="${P.paper}"/></g>
    <path d="M0 270 Q300 240 600 268 T1200 260 V320 H0 Z" fill="#F3DDB4"/>
    <g transform="translate(1020 270)"><path d="M-26 0 L-16 -150 H16 L26 0 Z" fill="${P.paper}"/>
      <path d="M-22 -40 H22 L20 -70 H-20 Z M-18 -100 H18 L17 -125 H-17 Z" fill="${P.rose300}"/>
      <rect x="-20" y="-176" width="40" height="28" rx="4" fill="${P.sun300}" class="glow"/><path d="M-26 -176 L0 -200 L26 -176 Z" fill="${P.ink600}"/></g>
    <g transform="translate(220 290)"><path d="M0 0 q12 -18 24 0 Z" fill="${P.rose300}"/><circle cx="40" cy="6" r="6" fill="#F5F0E6"/></g>`,
    'The seaside with a lighthouse and a boat on the horizon'),

  // Sky and hills sit 50px higher than the other scenes, leaving a wide strip of grass
  // in front. The path runs across the grass and stops at the foot of the postbox.
  hill: () => wrap('hill', ['#E7B7B0', '#F2C69A', '#F8E2C2'], `
    <g transform="translate(0 -50)">
      <circle cx="300" cy="230" r="160" fill="url(#hill-glow)"/><circle cx="300" cy="226" r="46" fill="#FBE3B0"/>
      ${cloud(560, 80, 0.8, 'drift', '#FCE9DF')}${cloud(940, 60, 0.6, 'drift', '#FCE9DF')}
      ${hill(230, 50, 17, '#C9A3B9', 3)}${hill(270, 40, 19, '#A9B98A', 3)}${hill(300, 24, 23, P.leaf500, 2)}
    </g>
    <rect x="-20" y="246" width="${W + 40}" height="${H - 246}" fill="${P.leaf500}"/>
    ${flowers(31, 70, 252, 316, [P.paper, P.rose300])}
    <path d="M618 ${H} C 700 300, 800 264, 872 236 L 884 236 C 830 270, 760 302, 694 ${H} Z" fill="#E9D3A8"/>
    <g transform="translate(880 196)"><rect x="-4" y="0" width="8" height="40" fill="${P.woodDark}"/><rect x="-24" y="-30" width="48" height="34" rx="14" fill="#D06A5A"/><rect x="-14" y="-18" width="28" height="4" rx="2" fill="${P.ink900}"/></g>
    ${bird(520, 90)}`,
    'A hill at sunset with a small postbox'),

  library: () => wrap('library', ['#E8DFCC', '#E3D8C2'], `
    ${[0, 1].map((k) => { const x0 = k === 0 ? 40 : 760; const r = rng(40 + k); return `<rect x="${x0}" y="20" width="400" height="280" fill="${P.woodDark}"/>${[0, 1, 2, 3].map((s) => { let x = x0 + 14; let books = ''; while (x < x0 + 380) { const w = 14 + r() * 16; const h = 44 + r() * 14; const c = [P.sea, P.rose300, P.leaf500, P.sun500, P.plum500, P.paper, P.leaf700][Math.floor(r() * 7)]; books += `<rect x="${x.toFixed(0)}" y="${(30 + s * 68 + 60 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="2" fill="${c}"/>`; x += w + 3; } return `${books}<rect x="${x0}" y="${30 + s * 68 + 60}" width="400" height="8" fill="${P.wood}"/>`; }).join('')}`; }).join('')}
    ${windowFrame(520, 50, 160, 200, P.sky300, `${cloud(530, 120, 0.4)}`)}
    <path d="M600 260 L470 320 H730 Z" fill="${P.sun300}" opacity=".45"/>
    <rect x="0" y="300" width="${W}" height="20" fill="${P.wood}"/>
    <g transform="translate(600 300)"><rect x="-40" y="-14" width="80" height="14" rx="3" fill="${P.paper}"/><path d="M0 -14 v-10" stroke="${P.ink600}" stroke-width="2"/></g>`,
    'A quiet library with tall bookshelves'),

  attic: () => wrap('attic', ['#E9E1D2', '#E2D8C6'], `
    <path d="M0 0 L600 -10 L1200 0 V40 L600 30 L0 40 Z" fill="${P.woodDark}"/>
    ${[200, 600, 1000].map((x) => `<rect x="${x - 10}" y="0" width="20" height="300" fill="${P.wood}"/>`).join('')}
    <circle cx="400" cy="140" r="70" fill="${P.wood}"/><circle cx="400" cy="140" r="58" fill="${P.sky300}"/>${cloud(370, 150, 0.35)}
    <path d="M342 140 h116 M400 82 v116" stroke="${P.wood}" stroke-width="8"/>
    <g transform="translate(780 300)"><rect x="0" y="-70" width="110" height="70" fill="#D9B48A"/><rect x="40" y="-110" width="80" height="40" fill="#E6C69E"/><path d="M0 -40 h110" stroke="${P.woodDark}" stroke-width="2"/></g>
    <g transform="translate(140 300)"><rect x="-20" y="-60" width="40" height="60" rx="10" fill="${P.sea}"/><circle cx="0" cy="-74" r="10" fill="${P.sun300}" class="glow"/></g>
    <rect x="0" y="300" width="${W}" height="20" fill="${P.woodDark}"/>`,
    'An attic workshop with a round window'),
};

const cache = new Map<SceneName, string>();
export function sceneSvg(name: SceneName): string {
  if (!cache.has(name)) cache.set(name, scenes[name]());
  return cache.get(name)!;
}
