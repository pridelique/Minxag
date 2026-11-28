// ver.3 little critters: eight small animals that wander along the bottom of the screen,
// stop for a rest now and then, and never block clicks. Drawn in the ver.3 palette.
// (Same drawings as the demo page design/v3/critters.html.)

const I = '#3E2620', R = '#E8A3B8', P = '#D94A86', G = '#CDD36A', O = '#6E7B3C', CH = '#C2333B', B = '#F3E3A6', W = '#FFFDF8', K = '#DCC6A2', CR = '#FBF3E4';
const st = `stroke="${I}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x, y, r = 1.5) => `<ellipse class="blink" cx="${x}" cy="${y}" rx="${r}" ry="${r}" fill="${I}"/>`;
const cheek = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="1.3" fill="${P}" opacity=".45"/>`;
const leg = (cls, x, y, h = 7, w = 3, fill = CR) => `<rect class="leg ${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="${fill}" ${st}/>`;

// Every critter faces right and stands on y = 40 (the ground line) in a 64 x 44 box.
import { getPrefs, subscribePrefs } from './cursors';
import { playCritterSound } from './sounds';

const CRITTERS = [
  { name: 'Kitten', size: .78, desc: 'A chubby cream tabby kitten with rose ears; trots, then sits and swishes its tail.', w: 70, h: 46, speed: 34, love: 'paw', mode: 'walk',
    svg: `<g class="tail"><path d="M18 25C7 24 1 16 4 4" fill="none" stroke="${I}" stroke-width="5.4" stroke-linecap="round"/><path d="M18 25C7 24 1 16 4 4" fill="none" stroke="${CR}" stroke-width="3.4" stroke-linecap="round"/><path d="M4.6 6.4c-.4 1.6-.4 3 0 4.4M6 15c.4 1.4 1.2 2.6 2.4 3.4" fill="none" stroke="${K}" stroke-width="1.4" stroke-linecap="round"/></g>
      ${leg('leg-b', 20, 32, 8, 3.6)}${leg('leg-a', 43, 32, 8, 3.6)}
      <g class="bob"><path d="M15 25c3-9 23-11 33-6 6 3 7 11 4 14-1.6 1.6-4 2-6 2H22c-7-.6-10-5-7-10z" fill="${CR}" ${st}/>
      <path d="M26 18.6c1.2 2.4 1.2 5 0 7.4M32.6 17.6c1.2 2.4 1.2 5.4 0 7.8M39 18.2c1.2 2.4 1.2 5 0 7.4" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>
      <g class="ear"><path d="M48.8 13.6C48.4 8.4 49 4 51 2.6c2.4.6 5.4 3.4 6.6 6.4z" fill="${CR}" ${st}/><path d="M50.8 11c-.2-3 .2-5.4 1.2-6.2 1.4.6 3 2.2 3.8 4.2z" fill="${R}"/></g>
      <g class="ear"><path d="M56.8 9.4c2-3.4 4.6-6.4 7-7.4 1.6 2.4 2 6.4 1.6 10.4z" fill="${CR}" ${st}/><path d="M59.4 9c1.2-1.8 2.6-3.4 3.8-4 .8 1.4 1 3.6.8 5.8z" fill="${R}"/></g>
      <path d="M46.6 21c-2-8 3-12.6 9.4-12.6 6 0 9.4 4 10 8.4.6 4-2 7-6.4 7.6-5 .8-10.4 0-13-3.4z" fill="${CR}" ${st}/>
      <ellipse class="blink" cx="58.5" cy="15" rx="1.6" ry="1.1" fill="${I}"/><path d="M64.6 17l-1.3.8 1.3.7z" fill="${P}"/>
      <path d="M63 19.5c-1 .8-2.4.8-3.2 0" fill="none" stroke="${I}" stroke-width=".8"/>
      <path d="M62 18l7-1.4M62 19l7 .8" stroke="${I}" stroke-width=".5" opacity=".55"/></g>
      ${leg('leg-a', 25, 33, 7.4, 3.6)}${leg('leg-b', 47, 33, 7.4, 3.6)}` },
  { name: 'Bunny', size: .78, desc: 'A soft grey rabbit with big rose-lined ears, one of them flopped over and a white cotton tail; it hops.', w: 64, h: 46, speed: 46, love: 'carrot', mode: 'hop',
    svg: `<circle cx="13" cy="29" r="3.6" fill="${W}" ${st}/>
      <path d="M14 36c-4-6-2-15 8-17 8-2 16 1 20 7 3 5 2 10-2 12H18c-3 0-4-1-4-2z" fill="#C9C1BC" ${st}/>
      <path d="M18 35c0-6 6-9 12-6" fill="none" stroke="${I}" stroke-width=".9" opacity=".55"/>
      <ellipse cx="23" cy="39" rx="7.5" ry="2" fill="#C9C1BC" ${st}/>
      <g class="ear"><path d="M45 15.6c-5-9-8-17-4.6-18 4.6-.4 9 9.4 8.4 17.6z" fill="#C9C1BC" ${st}/><path d="M44.6 12.4c-2.6-5.6-4.2-10.6-2.8-11.6 2.4 0 4.8 5.8 5 11z" fill="#E4BCC4"/></g>
      <g class="ear"><path d="M48 14.8c-.6-6 .4-11 3.6-12.2 4.6-1.2 9 3 10.6 8.4-2 1.2-5-.6-7.6-2.2-1.6 1.8-2.6 4.6-3 7z" fill="#C9C1BC" ${st}/><path d="M50 12.6c-.2-3.6.6-6.8 2.6-7.6 2.8-.6 5.6 1.8 7 4.4-1.8.2-4-1.4-5.8-2.4-1.4 1.6-2.2 3.6-2.6 5.6z" fill="#E4BCC4"/></g>
      <path d="M40 24c-1-6 3-10 8-10s9 4 9 8-4 6-9 6c-4 0-7-1-8-4z" fill="#C9C1BC" ${st}/>
      <ellipse class="blink" cx="50" cy="19.5" rx="1.4" ry="1.5" fill="${I}"/><circle cx="56.6" cy="22" r="1" fill="${P}"/>
      <path d="M56 23.6c-.6.8-1.6.8-2.2.2" fill="none" stroke="${I}" stroke-width=".7"/>
      <rect x="40" y="33" width="3" height="6" rx="1.5" fill="#C9C1BC" ${st}/>` },
  { name: 'Ladybug', desc: 'A cherry-red ladybug with a soft round shell and chocolate spots; crawls slowly and stops to look around.', w: 44, h: 30, speed: 16, love: 'clover', mode: 'walk',
    svg: `${leg('leg-a', 14, 31, 6, 1.8, I)}${leg('leg-b', 21, 31, 6, 1.8, I)}${leg('leg-a', 28, 31, 6, 1.8, I)}
      <g class="bob"><path d="M7 32.6C7 24 13 18.6 22 18.6S37 24 37 32.6c0 1.4-.8 2-2.2 2H9.2C7.8 34.6 7 34 7 32.6z" fill="${CH}" ${st}/><path d="M22 19.2c-.6 5-.6 10 0 15.4" fill="none" stroke="${I}" stroke-width="1"/>
      <circle cx="15" cy="28" r="2.4" fill="${I}"/><circle cx="29" cy="28" r="2.4" fill="${I}"/><circle cx="18" cy="23.5" r="1.6" fill="${I}"/><circle cx="26.5" cy="23.5" r="1.6" fill="${I}"/>
      <path d="M36 34a6 6 0 0 1 4-8.5" fill="none" stroke="${I}" stroke-width="1"/><circle cx="39" cy="30" r="5" fill="${I}"/><circle cx="40.6" cy="28.6" r="1.2" fill="${W}"/>
      <path d="M41 25.5c1-3 3-4 4-3.6M38.5 25.5c-.5-3 .5-4.6 2-5" fill="none" stroke="${I}" stroke-width="1"/><path d="M12.4 24c2-2.6 5-3.8 7.6-3.8" fill="none" stroke="${W}" stroke-width="1.3" stroke-linecap="round" opacity=".5"/></g>` },
  { name: 'Duckling', desc: 'A white farm duck with a butter-yellow bill and orange feet; waddles side to side.', w: 62, h: 44, speed: 24, love: 'note', mode: 'walk',
    svg: `<g class="leg leg-a"><path d="M27 35v5" stroke="#E7A23D" stroke-width="1.6" stroke-linecap="round"/><path d="M25 40.6h5" stroke="#E7A23D" stroke-width="1.8" stroke-linecap="round"/></g>
      <g class="leg leg-b"><path d="M33 35v5" stroke="#E7A23D" stroke-width="1.6" stroke-linecap="round"/><path d="M31 40.6h5" stroke="#E7A23D" stroke-width="1.8" stroke-linecap="round"/></g>
      <g class="waddle"><path d="M8 21c4 4 8 5 12 5 2-6 10-8 18-5 6 2 8 7 6 11-3 5-14 6-22 5C14 36 9 30 8 21z" fill="${W}" ${st}/>
      <path d="M20 28c6-4 14-3 18 1-5 4-12 4-18-1z" fill="#EEE4D2" ${st}/>
      <path d="M38 23c0-6 1-11 4-14 3-3 8-2 9 2 1 3-1 5-3 6-2 2-2 5-4 8z" fill="${W}" ${st}/>
      <path d="M50 10c4 0 8 1 9 2.5-2 1.5-6 1.5-9 .5z" fill="#E7A23D" ${st}/>
      <ellipse class="blink" cx="47" cy="9.6" rx="1.1" ry="1.2" fill="${I}"/></g>` },
  { name: 'Puppy', desc: 'A long little chocolate dachshund in a rose collar; trots quickly.', w: 70, h: 40, speed: 44, love: 'bone', mode: 'walk',
    svg: `<g class="tail"><path d="M10 26c-3-2-5-5-4-9" fill="none" stroke="${I}" stroke-width="3.6" stroke-linecap="round"/><path d="M10 26c-3-2-5-5-4-9" fill="none" stroke="#8A5A43" stroke-width="1.6" stroke-linecap="round"/></g>
      ${leg('leg-b', 15, 32, 6, 3.4, '#7A4E3A')}${leg('leg-a', 42, 32, 6, 3.4, '#7A4E3A')}
      <g class="bob"><rect x="9" y="22" width="42" height="13" rx="6.5" fill="#8A5A43" ${st}/><path d="M14 30c8 3 22 3 32 0" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round" opacity=".6"/>
      <path d="M48 21l2 6" stroke="${R}" stroke-width="3.4" stroke-linecap="round"/><circle cx="50.5" cy="28.2" r="1.6" fill="${B}" stroke="${I}" stroke-width=".8"/>
      <path d="M50 13c3-3 9-3 12 1 2 3 4 4 5.5 5 1 2-.5 3.6-3 3.6-3 0-5 1-8 0-4-1-7-5-6.5-9.6z" fill="#8A5A43" ${st}/><circle cx="67" cy="19.6" r="1.6" fill="${I}"/>${eye(59, 16)}
      <g class="ear"><path d="M53 13c-3 1-4 6-2 10 3 1 4-3 4-6z" fill="#5E3B2C" ${st}/></g></g>
      ${leg('leg-a', 19, 33, 6, 3.4, '#8A5A43')}${leg('leg-b', 46, 33, 6, 3.4, '#8A5A43')}` },
  { name: 'Butterfly', desc: 'A rose butterfly with veined, scalloped wings and chocolate edges; flutters up and down across the screen.', w: 44, h: 34, speed: 30, love: 'flower', mode: 'fly',
    svg: `<g class="wing-l"><path d="M21 15C16 7 8 2 3 4c-2 5 1 11 8 13 4 1 8 0 10-2z" fill="${R}" ${st}/>
        <path d="M3 4c-2 5 1 11 8 13" fill="none" stroke="${I}" stroke-width="1.4" opacity=".7"/><circle cx="5.6" cy="6.6" r="1" fill="${W}"/><circle cx="4.6" cy="10" r=".8" fill="${W}"/>
        <path d="M21 15L9 8M21 15L7 12M21 15L12 5" stroke="${I}" stroke-width=".5" opacity=".5"/>
        <path d="M21 18c-5-1-11 1-12 5-1 3 1 6 4 6 1 2 3 3 4 1 2-3 4-7 4-12z" fill="#F2BFD0" ${st}/>
        <path d="M21 18L12 24M21 18L15 27" stroke="${I}" stroke-width=".5" opacity=".5"/><circle cx="13.6" cy="25.6" r="1.4" fill="${P}" stroke="${I}" stroke-width=".5"/></g>
      <g class="wing-r"><path d="M23 15c5-8 13-13 18-11 2 5-1 11-8 13-4 1-8 0-10-2z" fill="${R}" ${st}/>
        <path d="M41 4c2 5-1 11-8 13" fill="none" stroke="${I}" stroke-width="1.4" opacity=".7"/><circle cx="38.4" cy="6.6" r="1" fill="${W}"/><circle cx="39.4" cy="10" r=".8" fill="${W}"/>
        <path d="M23 15l12-7M23 15l14-3M23 15l9-10" stroke="${I}" stroke-width=".5" opacity=".5"/>
        <path d="M23 18c5-1 11 1 12 5 1 3-1 6-4 6-1 2-3 3-4 1-2-3-4-7-4-12z" fill="#F2BFD0" ${st}/>
        <path d="M23 18l9 6M23 18l6 9" stroke="${I}" stroke-width=".5" opacity=".5"/><circle cx="30.4" cy="25.6" r="1.4" fill="${P}" stroke="${I}" stroke-width=".5"/></g>
      <path d="M22 13c1.2 0 1.6 2 1.6 6s-.6 9-1.6 9-1.6-5-1.6-9 .4-6 1.6-6z" fill="#5E3B2C" ${st}/>
      <circle cx="22" cy="12" r="1.8" fill="#5E3B2C" ${st}/>
      <path d="M21.4 10.6C20 7 18 4.6 16.4 4M22.6 10.6C24 7 26 4.6 27.6 4" fill="none" stroke="${I}" stroke-width=".7" stroke-linecap="round"/>
      <circle cx="16.4" cy="4" r=".9" fill="${I}"/><circle cx="27.6" cy="4" r=".9" fill="${I}"/>` },
  { name: 'Hamster', desc: 'A golden hamster with a cream belly, little round ears and a twitchy snout; scurries in short dashes.', w: 56, h: 40, speed: 36, love: 'seed', mode: 'walk',
    svg: `${leg('leg-b', 15, 33, 4.6, 2.6, '#F2BFD0')}${leg('leg-a', 40, 33, 4.6, 2.6, '#F2BFD0')}
      <g class="bob"><path d="M10 34c-2-10 6-17 18-17 10 0 16 4 19 9 2 3 3 5 2 7-2 2-5 3-9 3H14c-3 0-4-1-4-2z" fill="#E0A96D" ${st}/>
      <path d="M16 36c4-5 16-6 26-3 2 1 2 2 1 3z" fill="${CR}"/>
      <path d="M18 21c4-2 10-2 14 0" fill="none" stroke="#C48A52" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>
      <path d="M40 28c3 1 5 2 6 4-2 2-6 2-8 0z" fill="${CR}" opacity=".9"/>
      <g class="ear"><ellipse cx="37" cy="18.4" rx="2.8" ry="3.4" transform="rotate(-12 37 18.4)" fill="#E0A96D" ${st}/><ellipse cx="37" cy="18.8" rx="1.4" ry="2" transform="rotate(-12 37 18.8)" fill="${R}"/></g>
      <ellipse class="blink" cx="42" cy="23.6" rx="1.4" ry="1.5" fill="${I}"/><circle cx="42.5" cy="23" r=".45" fill="${W}"/>
      <circle cx="49.4" cy="30" r="1" fill="${P}"/><path d="M48 30.6l6-1.6M48 31.4l6 .4M48 32l5 2" stroke="${I}" stroke-width=".5" opacity=".55"/></g>
      ${leg('leg-a', 19, 34, 4, 2.6, '#F2BFD0')}${leg('leg-b', 43, 34, 4, 2.6, '#F2BFD0')}` },
  { name: 'Bumblebee', desc: 'A fuzzy butter-and-chocolate bee that buzzes in loops across the screen.', w: 36, h: 30, speed: 34, love: 'honey', mode: 'fly',
    svg: `<g class="wing"><ellipse cx="14" cy="9" rx="5" ry="7" transform="rotate(-20 14 9)" fill="${W}" opacity=".85" ${st}/></g>
      <g class="wing" style="animation-delay:.06s"><ellipse cx="21" cy="9" rx="5" ry="7" transform="rotate(16 21 9)" fill="${W}" opacity=".85" ${st}/></g>
      <ellipse cx="18" cy="19" rx="11" ry="8" fill="${B}" ${st}/>
      <path d="M13 11.8v14.4M18.5 11v16M24 12v14" stroke="#5E3B2C" stroke-width="2.4" opacity=".8"/>
      <path d="M7 19l-3 0" stroke="${I}" stroke-width="1" stroke-linecap="round"/>${eye(26, 17, 1.2)}${cheek(26, 21)}
      <path d="M26 11c1-3 3-4 4-4" fill="none" stroke="${I}" stroke-width=".9" stroke-linecap="round"/>` },
];

const HEART = 'M16 27S4 19.6 4 11.6C4 7.6 7 5 10.4 5c2.4 0 4.3 1.3 5.6 3.2C17.3 6.3 19.2 5 21.6 5 25 5 28 7.6 28 11.6 28 19.6 16 27 16 27z';

// What bursts out when you click each animal: small flat pictures with no outline (14 x 14 grid)
const pic = (body) => `<svg viewBox="0 0 14 14" width="100%" height="100%" style="display:block;overflow:visible">${body}</svg>`;
const TREATS = {
  // a paw print in rose
  paw: (c = pick(['#E8A3B8', '#D94A86', '#C98AA0'])) => pic(`<ellipse cx="7" cy="9.2" rx="3.4" ry="2.8" fill="${c}"/>${[[2.6, 5.4], [5.2, 3.2], [8.8, 3.2], [11.4, 5.4]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="1.7" fill="${c}"/>`).join('')}`),
  // a tiny carrot with a leafy top
  carrot: () => pic(`<path d="M4 5.6l6.4 1.4-6 6.2c-.8.6-1.8-.2-1.4-1.2z" fill="${pick(['#E39A4C', '#EBAF6A'])}"/><path d="M8 6.4c-.4-2 .2-3.6 1.4-4.4M9.4 6.6c.6-1.8 2-2.8 3.4-2.8M8.8 6.2c.6-1.4.6-2.6 2.2-3.4" fill="none" stroke="${O}" stroke-width="1.2" stroke-linecap="round"/>`),
  // a four-leaf clover
  clover: (c = pick(['#B9C25A', '#8A9A46', '#CDD36A'])) => pic(`<g fill="${c}">${[0, 90, 180, 270].map((a) => `<path d="M7 7C5 5 4.4 2.6 5.8 2c1-.4 1.2.8 1.2 1.4 0-.6.2-1.8 1.2-1.4C9.6 2.6 9 5 7 7z" transform="rotate(${a} 7 7)"/>`).join('')}</g><path d="M7 7c1 2 1.2 4 .6 6" fill="none" stroke="${O}" stroke-width="1" stroke-linecap="round"/>`),
  // a music note
  note: (c = pick(['#D94A86', '#8A5A43', '#D9A441'])) => pic(`<path d="M5.4 10.6V3.4l6-1.6v7" fill="none" stroke="${c}" stroke-width="1.2" stroke-linejoin="round"/><path d="M5.4 4.6l6-1.6" stroke="${c}" stroke-width="1.6"/><ellipse cx="4" cy="10.8" rx="2.1" ry="1.6" transform="rotate(-18 4 10.8)" fill="${c}"/><ellipse cx="10" cy="9.2" rx="2.1" ry="1.6" transform="rotate(-18 10 9.2)" fill="${c}"/>`),
  // a dog bone
  bone: () => pic(`<path d="M4 5.4c-1.6-1.4-3.6.6-2.2 2-1.4 1.4.6 3.4 2 2.2l1.2-.6h3.6l1.2.6c1.4 1.2 3.4-.8 2-2.2 1.4-1.4-.6-3.4-2.2-2l-1 .6H5z" transform="rotate(-20 7 7)" fill="${pick(['#C9A97E', '#DCC6A2', '#B98F66'])}"/>`),
  // a little five-petal flower
  flower: (c = pick(['#E8A3B8', '#D94A86', '#B9C25A'])) => pic(`<g fill="${c}">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="7" cy="3.8" rx="2" ry="2.6" transform="rotate(${a} 7 7)"/>`).join('')}</g><circle cx="7" cy="7" r="1.7" fill="${c === '#B9C25A' ? '#D94A86' : '#E9B949'}"/>`),
  // a striped sunflower seed
  seed: () => pic(`<path d="M7 1.6c2.6 1.4 3.6 5 2.6 8.4-.6 1.8-1.6 2.6-2.6 2.6S5 11.8 4.4 10C3.4 6.6 4.4 3 7 1.6z" transform="rotate(25 7 7)" fill="${pick(['#5E3B2C', '#7A4E3A'])}"/><path d="M7 3.4v7.4M5.6 4.6c-.4 2-.4 4 .2 6M8.4 4.6c.4 2 .4 4-.2 6" transform="rotate(25 7 7)" fill="none" stroke="${CR}" stroke-width=".6" stroke-linecap="round"/>`),
  // a golden honey drop
  honey: () => pic(`<path d="M7 1.6C8.6 4 11 6.4 11 9a4 4 0 0 1-8 0c0-2.6 2.4-5 4-7.4z" fill="${pick(['#E0A93A', '#EBBE55', '#D99A2B'])}"/><path d="M5.4 8.4c0-1.2.6-2.2 1.2-3" fill="none" stroke="${W}" stroke-width=".9" stroke-linecap="round" opacity=".8"/>`),
};
const heartPic = (c = pick(['#D94A86', '#E8A3B8', '#C2333B'])) => `<svg viewBox="0 0 32 32" width="100%" height="100%" style="display:block"><path d="${HEART}" fill="${c}"/></svg>`;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

class Critter {
  constructor(spec, stage, scale = 1) {
    this.spec = spec; this.stage = stage; this.s = scale * (spec.size ?? 1);
    this.el = document.createElement('div');
    this.el.className = 'critter walking';
    this.el.innerHTML = `<div class="flip"><svg width="${spec.w * this.s}" height="${spec.h * this.s}" viewBox="0 0 ${spec.w} ${spec.h}">${spec.svg}</svg></div>`;
    this.flip = this.el.firstChild;
    stage.appendChild(this.el);
    this.x = Math.random() * Math.max(1, stage.clientWidth - spec.w * this.s);
    this.y = 0; this.dir = Math.random() < .5 ? 1 : -1; this.t = 0;
    this.rest = 0; this.nextRest = 2 + Math.random() * 4; this.hop = 0;
    this.baseY = 30 + Math.random() * 30;
    this.flip.style.transform = `scaleX(${this.dir})`;
    this.loving = 0;
    // Click or tap an animal: it stops, does a happy little bounce and wiggle, and sends up hearts.
    this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.love(e.clientX, e.clientY); });
    this.place();
  }
  place() { this.el.style.transform = `translate(${this.x}px, ${this.y}px)`; }
  step(dt) {
    const { spec, s } = this, max = this.stage.clientWidth - spec.w * s;
    this.t += dt;
    if (this.loving > 0) { // being loved: stay put (flyers hover in place)
      this.loving -= dt;
      if (spec.mode !== 'fly') { this.y = 0; this.place(); }
      if (this.loving <= 0) { this.el.classList.remove('loved'); this.el.classList.add('walking'); this.rest = 0; }
      return;
    }
    if (this.rest > 0) { // resting
      this.rest -= dt;
      if (this.rest <= 0) { this.el.classList.add('walking'); this.el.classList.remove('idle'); if (Math.random() < .4) this.turn(); }
      if (spec.mode !== 'fly') return;
    }
    this.nextRest -= dt;
    if (this.nextRest <= 0 && spec.mode !== 'fly') {
      this.rest = 1 + Math.random() * 2.2; this.nextRest = 3 + Math.random() * 6;
      this.el.classList.remove('walking'); this.el.classList.add('idle');
      if (Math.random() < .35) this.heart();
      this.y = 0; this.place(); return;
    }
    if (spec.mode === 'hop') {
      this.hop += dt * 1.6;
      const ph = this.hop % 1, air = ph < .55;
      this.y = air ? -Math.sin(Math.PI * ph / .55) * (spec.name === 'Frog' ? 26 : 16) * s : 0;
      if (air) this.x += this.dir * spec.speed * s * dt * 1.8;
    } else if (spec.mode === 'fly') {
      this.x += this.dir * spec.speed * s * dt;
      this.y = -this.baseY * s - Math.sin(this.t * 1.7) * 14 * s - Math.sin(this.t * 4.1) * 4 * s;
    } else {
      this.x += this.dir * spec.speed * s * dt;
    }
    if (this.x <= 0) { this.x = 0; this.turn(1); } else if (this.x >= max) { this.x = max; this.turn(-1); }
    this.place();
  }
  turn(to) { this.dir = to ?? -this.dir; this.flip.style.transform = `scaleX(${this.dir})`; }
  // Small pieces float up out of the animal, then fan out over the top, spin and fade (like the Dotted stars click effect)
  burst(make, n, delay = 0) {
    const { spec, s } = this;
    const cx = this.x + spec.w * s / 2, cy = this.stage.clientHeight - 10 + this.y - spec.h * s / 2;
    for (let i = 0; i < n; i++) {
      const size = 13 + Math.random() * 6, a = Math.PI * (1.08 + (i + .5) / n * .84) + (Math.random() - .5) * .25, d = 18 + Math.random() * 14;
      const el = document.createElement('div');
      el.className = 'critter-bit';
      el.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px`;
      el.innerHTML = make();
      this.stage.appendChild(el);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d, r = (Math.random() - .5) * 360;
      const at = (x, y, rest) => `translate(${x}px,${y}px) ${rest}`;
      // float up together first, then spread out
      const up = 10 + Math.random() * 4;
      el.animate([
        { transform: at(cx, cy, 'scale(.3) rotate(0deg)'), opacity: 0 },
        { transform: at(cx + dx * .08, cy - up, `scale(.9) rotate(${r * .2}deg)`), opacity: 1, offset: .32 },
        { transform: at(cx + dx * .8, cy - up + dy * .8, `scale(1) rotate(${r * .7}deg)`), opacity: 1, offset: .72 },
        { transform: at(cx + dx, cy - up + dy, `scale(.6) rotate(${r}deg)`), opacity: 0 },
      ], { duration: 900 + Math.random() * 260, delay: delay * 1000, easing: 'cubic-bezier(.25,.7,.3,1)', fill: 'both' }).onfinish = () => el.remove();
    }
  }
  heart() { this.burst(() => heartPic(P), 1); }
  // One treat pops out of the animal and bounces over to where you clicked, then floats away
  popTo(make, clientX, clientY) {
    const { spec, s } = this, box = this.stage.getBoundingClientRect();
    const cx = this.x + spec.w * s / 2, cy = this.stage.clientHeight - 10 + this.y - spec.h * s / 2;
    const tx = clientX - box.left, ty = clientY - box.top - 14;
    const size = 18;
    const el = document.createElement('div');
    el.className = 'critter-bit';
    el.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px`;
    el.innerHTML = make();
    this.stage.appendChild(el);
    const r = (Math.random() - .5) * 40;
    const at = (x, y, rest) => `translate(${x}px,${y}px) ${rest}`;
    el.animate([
      { transform: at(cx, cy, 'scale(.2) rotate(0deg)'), opacity: 0 },
      { transform: at((cx + tx) / 2, Math.min(cy, ty) - 16, `scale(.9) rotate(${r / 2}deg)`), opacity: 1, offset: .22 },
      { transform: at(tx, ty, `scale(1.25) rotate(${r}deg)`), opacity: 1, offset: .42 },
      { transform: at(tx, ty, `scale(.92) rotate(${r}deg)`), opacity: 1, offset: .54 },
      { transform: at(tx, ty, `scale(1) rotate(${r}deg)`), opacity: 1, offset: .66 },
      { transform: at(tx, ty - 14, `scale(.8) rotate(${r}deg)`), opacity: 0 },
    ], { duration: 1100, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'both' }).onfinish = () => el.remove();
  }
  love(clientX, clientY) {
    const treat = TREATS[this.spec.love] ?? heartPic;
    this.popTo(treat, clientX, clientY);
    playCritterSound(this.spec.love);
    if (this.loving > 0) return;
    this.loving = 1.5;
    this.el.classList.remove('walking', 'idle', 'loved');
    void this.el.offsetWidth; // restart the animation
    this.el.classList.add('loved');
  }
  remove() { this.el.remove(); }
}


// For the Settings picker: each animal's name and a still picture
export const CRITTER_CHOICES = CRITTERS.map(({ name, w, h, svg }) => ({
  name,
  picture: `<svg viewBox="0 0 ${w} ${h}" width="${Math.round(w * .62)}" height="${Math.round(h * .62)}" style="overflow:visible" aria-hidden="true">${svg}</svg>`,
}));
export const CRITTER_NAMES = CRITTERS.map((c) => c.name);

export function installCritters() {
  const layer = document.createElement('div');
  layer.className = 'critter-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 760px)');
  let live = [];
  let shown = '';
  const spawn = () => {
    live.forEach((c) => c.remove());
    const pick = getPrefs().critterPick;
    live = CRITTERS.filter((spec) => pick.includes(spec.name)).map((spec) => new Critter(spec, layer, small.matches ? 0.9 : 1.2));
    shown = pick.join();
  };
  spawn();
  small.addEventListener('change', spawn);

  // Settings > Little animals: Show/Hide all, and which ones come out
  const sync = () => {
    const prefs = getPrefs();
    layer.hidden = !prefs.critters;
    if (prefs.critterPick.join() !== shown) spawn();
  };
  sync();
  subscribePrefs(sync);

  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduce.matches && !document.hidden && !layer.hidden) live.forEach((c) => c.step(dt));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
