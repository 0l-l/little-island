// Draws a resident as inline SVG in a colored-pencil style. All art is drawn in code.
// Options live in avatar-options.js (shared with the server).
import './sketch.js'; // provides the #li-sketch filter
import { AVATAR_OPTIONS, normalizeAvatar } from './avatar-options.js';

export { AVATAR_OPTIONS };

const INK = 'var(--ink)';
const L = `stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
const THIN = `stroke="${INK}" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round" fill="none"`;

// ---------- Hair ----------
// back: drawn behind the body/head. front: drawn over the head.
const SHORT_FRONT = 'M9,17.5 C8.8,8 13.8,5.4 20,5.4 C26.2,5.4 31.2,8 31,17.5 C28.4,13.4 24.4,11.6 20,12 C15.6,11.6 11.6,13.4 9,17.5 Z';
const HAIR = {
  none:      { back: '', front: '' },
  short:     { back: '', front: `<path d="${SHORT_FRONT}" fill="HC" ${L}/>` },
  bob: {
    back: '<path d="M8.4,25 C7,12 11.6,5.2 20,5.2 C28.4,5.2 33,12 31.6,25 C27,26.4 13,26.4 8.4,25 Z" fill="HC" ' + L + '/>',
    front: `<path d="M9.4,19 C9.6,9 14,5.6 20,5.6 C26,5.6 30.4,9 30.6,19 C28.6,14.6 25,12.6 21.5,12.4 C20,14 18,14.6 16,14.4 C13,14.6 10.6,16.4 9.4,19 Z" fill="HC" ${L}/>`,
  },
  long: {
    back: '<path d="M7.6,37 C5,16 10.6,4.8 20,4.8 C29.4,4.8 35,16 32.4,37 C27,38.6 13,38.6 7.6,37 Z" fill="HC" ' + L + '/>',
    front: `<path d="M9.2,18 C9.2,8.6 14,5.4 20,5.4 C26,5.4 30.8,8.6 30.8,18 C29,13.2 25.6,11.4 22,11.6 L20,13.4 L18,11.6 C14.4,11.4 11,13.2 9.2,18 Z" fill="HC" ${L}/>`,
  },
  bun: {
    back: '',
    front: `<circle cx="20" cy="4.6" r="4.2" fill="HC" ${L}/><path d="${SHORT_FRONT}" fill="HC" ${L}/>`,
  },
  curly: {
    back: '',
    front: [[9.6, 16], [10.6, 11.2], [13.8, 7.6], [18, 5.8], [22.4, 5.8], [26.4, 7.6], [29.4, 11.2], [30.4, 16]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.9" fill="HC" ${L}/>`).join('')
      + `<path d="M11,15 C13,11 27,11 29,15" fill="HC"/>`,
  },
  spiky: {
    back: '',
    front: `<path d="M9,17.5 L9.6,9.6 L12.8,11.4 L14.6,5 L17.8,9.2 L20,3.2 L22.2,9.2 L25.4,5 L27.2,11.4 L30.4,9.6 L31,17.5 C27,13 13,13 9,17.5 Z" fill="HC" ${L}/>`,
  },
  twintails: {
    back: '<ellipse cx="6.6" cy="23" rx="3.4" ry="7" fill="HC" ' + L + ' transform="rotate(12 6.6 23)"/>'
        + '<ellipse cx="33.4" cy="23" rx="3.4" ry="7" fill="HC" ' + L + ' transform="rotate(-12 33.4 23)"/>',
    front: `<path d="${SHORT_FRONT}" fill="HC" ${L}/><circle cx="9.4" cy="15.6" r="1.6" fill="var(--accent)" ${L}/><circle cx="30.6" cy="15.6" r="1.6" fill="var(--accent)" ${L}/>`,
  },
};

// ---------- Eyes ----------
const EYES = {
  dot: `<circle cx="15.8" cy="18.4" r="1.5" fill="${INK}"/><circle cx="24.2" cy="18.4" r="1.5" fill="${INK}"/>`,
  happy: `<path d="M14.2,19 Q15.8,16.8 17.4,19 M22.6,19 Q24.2,16.8 25.8,19" ${L} fill="none"/>`,
  sleepy: `<path d="M14.2,18.4 Q15.8,19.6 17.4,18.4 M22.6,18.4 Q24.2,19.6 25.8,18.4" ${L} fill="none"/>`,
  sparkle: `<circle cx="15.8" cy="18.3" r="2.1" fill="${INK}"/><circle cx="24.2" cy="18.3" r="2.1" fill="${INK}"/>
            <circle cx="16.5" cy="17.5" r="0.75" fill="#fff"/><circle cx="24.9" cy="17.5" r="0.75" fill="#fff"/>`,
  wink: `<circle cx="15.8" cy="18.4" r="1.5" fill="${INK}"/><path d="M22.6,19 Q24.2,16.8 25.8,19" ${L} fill="none"/>`,
};

// Mouth follows mood: happy smile, neutral line, or sad frown. null mood = happy.
function mouth(mood) {
  if (mood == null || mood >= 60) return 'M17.3 22.4 Q20 24.8 22.7 22.4';
  if (mood >= 30) return 'M17.6 23.2 Q20 22.9 22.4 23.3';
  return 'M17.4 24 Q20 21.6 22.6 24';
}

// ---------- Outfit pattern (drawn inside the body shape) ----------
const PATTERN = {
  plain: '',
  stripes: `<path d="M12.6,35.4 H27.4 M12.4,39.4 H27.6 M12.6,43.2 H27.4" stroke="var(--paper)" stroke-width="1.6" opacity="0.85"/>`,
  dots: [[15, 34.5], [21, 33.5], [25.5, 37], [17.5, 39.5], [23, 42], [14.5, 43]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="var(--paper)" opacity="0.9"/>`).join(''),
};

// ---------- Accessories ----------
// neck: between body and head. face: over the face.
const ACC = {
  none: { neck: '', face: '' },
  glasses: { neck: '', face: `<circle cx="15.8" cy="18.4" r="3.2" ${THIN} stroke-width="1.2"/><circle cx="24.2" cy="18.4" r="3.2" ${THIN} stroke-width="1.2"/><path d="M19,18.2 H21 M12.6,17.6 L9.6,16.8 M27.4,17.6 L30.4,16.8" ${THIN} stroke-width="1.2"/>` },
  sunglasses: { neck: '', face: `<rect x="12.2" y="15.8" width="7" height="5" rx="2.2" fill="${INK}"/><rect x="20.8" y="15.8" width="7" height="5" rx="2.2" fill="${INK}"/><path d="M19,17.4 H21 M12.4,17 L9.6,16.4 M27.6,17 L30.4,16.4" ${THIN} stroke-width="1.2"/><path d="M13.6,17.2 l2,-0.6" stroke="#fff" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/>` },
  scarf: { neck: `<path d="M11.6,27.4 Q20,31.4 28.4,27.4 L28.6,31 Q20,35.2 11.4,31 Z" fill="var(--accent)" ${L}/><path d="M24.4,32 L25.6,39.6 L29.2,38.8 L27.6,31.2" fill="var(--accent)" ${L}/><path d="M13.6,29.6 H26.4" stroke="var(--paper)" stroke-width="1" opacity="0.7"/>`, face: '' },
  bowtie: { neck: `<path d="M20,30.6 L14.8,27.8 L14.8,33.4 Z M20,30.6 L25.2,27.8 L25.2,33.4 Z" fill="var(--danger)" ${L}/><circle cx="20" cy="30.6" r="1.5" fill="var(--danger)" ${L}/>`, face: '' },
  flower: { neck: '', face: [0, 1, 2, 3, 4].map((k) => {
    const a = (k / 5) * Math.PI * 2;
    return `<circle cx="${(29.4 + Math.cos(a) * 2.4).toFixed(2)}" cy="${(10.8 + Math.sin(a) * 2.4).toFixed(2)}" r="1.9" fill="var(--body-rose)" ${L} stroke-width="0.8"/>`;
  }).join('') + `<circle cx="29.4" cy="10.8" r="1.3" fill="var(--body-butter)" ${L} stroke-width="0.8"/>` },
  headphones: { neck: '', face: `<path d="M8.6,19 C8,5.6 32,5.6 31.4,19" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><rect x="6.2" y="16" width="4.6" height="7" rx="2" fill="var(--accent)" ${L}/><rect x="29.2" y="16" width="4.6" height="7" rx="2" fill="var(--accent)" ${L}/>` },
};

// ---------- Hats ----------
const HATS = {
  none: '',
  gradcap: `<path d="M12.8,9.6 V13.4 Q20,16.6 27.2,13.4 V9.6" fill="var(--gradcap)" ${L}/>
            <path d="M6.6,8.4 L20,3 L33.4,8.4 L20,13.6 Z" fill="var(--gradcap)" ${L}/>
            <path d="M20,8.3 L28.6,10.2 L28.6,16" ${L} fill="none" stroke="var(--body-butter)" stroke-width="1.3"/>
            <circle cx="28.6" cy="16.6" r="1.3" fill="var(--body-butter)" ${L} stroke-width="0.8"/>`,
  beanie: `<path d="M8.2,15.5 C8,5.5 32,5.2 31.8,15.5 Z" fill="var(--accent)" ${L}/>
           <path d="M7.4,13.6 C15,12.2 25,12.2 32.6,13.6 L32.4,17 C25,15.8 15,15.8 7.6,17 Z" fill="var(--paper)" ${L}/>
           <circle cx="20" cy="4.6" r="2.8" fill="var(--paper)" ${L}/>
           <path d="M14,9.5 L14.6,12.4 M20,8.2 V12 M26,9.5 L25.4,12.4" ${THIN}/>`,
  cap: `<path d="M8.8,14.6 C8.6,5.4 31.4,5.4 31.2,14.6 Z" fill="var(--body-sky)" ${L}/>
        <path d="M20,14.4 H34.4 Q36.6,14.8 34.6,17 H20 Z" fill="var(--body-sky)" ${L}/>
        <path d="M20,6 V14.2" ${THIN}/><circle cx="20" cy="5.6" r="1.1" fill="var(--body-sky)" ${L} stroke-width="0.8"/>`,
  leaf: `<path d="M20,6.5 C24,0.5 31,1.5 30.5,5 C28.5,8.5 23,8.5 20,6.5 Z" fill="var(--grass-dark)" ${L}/>
         <path d="M20.5,6.5 L21.2,9.5" ${L} fill="none"/>`,
  bow: `<path d="M27,8 C24,3.6 19.6,4.4 20.2,8.2 C19.8,11.8 24,12.4 27,8 Z M27,8 C30,3.6 34.4,4.4 33.8,8.2 C34.2,11.8 30,12.4 27,8 Z" fill="var(--body-rose)" ${L}/>
        <circle cx="27" cy="8" r="1.8" fill="var(--accent)" ${L}/>`,
  crown: `<path d="M10.4,11.4 L11.6,3.8 L15.8,8 L20,2.4 L24.2,8 L28.4,3.8 L29.6,11.4 Q20,13.4 10.4,11.4 Z" fill="var(--crown)" ${L}/>
          <circle cx="20" cy="8.8" r="1.3" fill="var(--danger)"/><circle cx="14.6" cy="10" r="1" fill="var(--body-sky)"/><circle cx="25.4" cy="10" r="1" fill="var(--body-sky)"/>`,
  flowers: [[10.4, 12.2], [13.2, 8.4], [17.2, 6.4], [22.8, 6.4], [26.8, 8.4], [29.6, 12.2]].map(([x, y], i) =>
    `<circle cx="${x}" cy="${y}" r="2.3" fill="var(${['--body-rose', '--body-butter', '--body-lilac'][i % 3]})" ${L} stroke-width="0.9"/><circle cx="${x}" cy="${y}" r="0.8" fill="var(--paper)"/>`).join('')
    + `<path d="M8.8,13 Q20,4 31.2,13" fill="none" stroke="var(--grass-dark)" stroke-width="1" opacity="0.8"/>`,
};


// ---------- Wearable presents (gifts between residents) ----------
// Each item may draw a "back" layer (behind the body) and a "front" layer
// (on top). Slots: head replaces the hat, face goes over glasses, back, hand.
const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, k) => {
  const a = -Math.PI / 2 + (k * Math.PI) / 5;
  const d = k % 2 ? r : R;
  return `${k ? 'L' : 'M'}${(cx + Math.cos(a) * d).toFixed(2)},${(cy + Math.sin(a) * d).toFixed(2)}`;
}).join(' ') + ' Z';
const heart = (cx, cy, w) => {
  const k = w / 8;   // drawn 8 units wide at k = 1
  const p = (x, y) => `${(cx + x * k).toFixed(2)},${(cy + y * k).toFixed(2)}`;
  return `M${p(0, 4.4)} C${p(-5.2, 0.8)} ${p(-4.4, -4.8)} ${p(-1.8, -4.4)} C${p(-0.8, -4.3)} ${p(-0.2, -3.4)} ${p(0, -2.6)} C${p(0.2, -3.4)} ${p(0.8, -4.3)} ${p(1.8, -4.4)} C${p(4.4, -4.8)} ${p(5.2, 0.8)} ${p(0, 4.4)} Z`;
};
const wing = (flip) => {
  const x = (v) => (flip ? 40 - v : v).toFixed(2);
  return `<path d="M${x(12.2)},31.6 C${x(7)},25.4 ${x(1.6)},25.6 ${x(1.4)},29.6 C${x(1.2)},31.8 ${x(3)},32.6 ${x(4.6)},32.6 C${x(2)},34.2 ${x(2.2)},37.4 ${x(5.2)},37.2 C${x(4)},39.6 ${x(6.4)},41.2 ${x(9)},39.6 L${x(12.4)},37.2 Z" fill="var(--paper)" ${L}/>
    <path d="M${x(11.4)},32.4 C${x(8)},30.6 ${x(5.6)},30.8 ${x(4.4)},31.6 M${x(11.6)},34.6 C${x(9)},34 ${x(7)},34.4 ${x(5.6)},35.6 M${x(11.8)},36.4 C${x(10)},36.6 ${x(8.6)},37.6 ${x(8)},38.6" ${THIN} stroke-width="0.8" opacity="0.7"/>`;
};

export const WEAR = {
  sunglasses: { front: `<path d="${heart(15.8, 18.6, 7.6)}" fill="${INK}" stroke="var(--body-rose)" stroke-width="0.9"/>
    <path d="${heart(24.2, 18.6, 7.6)}" fill="${INK}" stroke="var(--body-rose)" stroke-width="0.9"/>
    <path d="M19.4,17.4 Q20,16.8 20.6,17.4 M12.2,16.8 L9.4,16.2 M27.8,16.8 L30.6,16.2" ${THIN} stroke-width="1.2"/>
    <path d="M13.4,16.6 l1.6,-0.4" stroke="#fff" stroke-width="0.8" stroke-linecap="round" opacity="0.75"/>` },
  crown: { front: HATS.crown },
  halo: { front: `<ellipse cx="20" cy="3.4" rx="8.6" ry="2.4" fill="none" stroke="${INK}" stroke-width="3.4" opacity="0.85"/>
    <ellipse cx="20" cy="3.4" rx="8.6" ry="2.4" fill="none" stroke="var(--crown)" stroke-width="1.9"/>` },
  bunny: { front: `<path d="M12.4,11 C10.6,5.6 11.2,0.8 13.6,0.8 C16,0.8 16.8,5.6 15.8,10.4 Z" fill="var(--paper)" ${L}/>
    <path d="M13.3,9.2 C12.5,6 12.9,2.8 13.7,2.8 C14.6,2.8 15,5.8 14.6,9" fill="var(--body-rose)"/>
    <path d="M27.6,11 C29.4,5.6 28.8,0.8 26.4,0.8 C24,0.8 23.2,5.6 24.2,10.4 Z" fill="var(--paper)" ${L}/>
    <path d="M26.7,9.2 C27.5,6 27.1,2.8 26.3,2.8 C25.4,2.8 25,5.8 25.4,9" fill="var(--body-rose)"/>
    <path d="M9.2,13.4 Q20,4.6 30.8,13.4" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>` },
  wreath: { front: `<path d="M8.4,13.6 Q20,3 31.6,13.6" fill="none" stroke="var(--grass-dark)" stroke-width="1.6"/>`
    + [[8.8, 11.4, -50], [16, 6.6, -12], [24, 6.6, 12], [31.2, 11.4, 50]].map(([x, y, r]) =>
      `<ellipse cx="${x}" cy="${y}" rx="3" ry="1.4" transform="rotate(${r} ${x} ${y})" fill="var(--body-green)" ${L} stroke-width="0.8"/>`).join('')
    + [[12.2, 9.2, '--body-butter'], [20, 4.8, '--body-rose'], [27.8, 9.2, '--body-sky']].map(([x, y, c]) =>
      [0, 1, 2, 3, 4].map((k) => {
        const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
        return `<circle cx="${(x + Math.cos(a) * 2.5).toFixed(2)}" cy="${(y + Math.sin(a) * 2.5).toFixed(2)}" r="2.1" fill="var(${c})" ${L} stroke-width="0.8"/>`;
      }).join('') + `<circle cx="${x}" cy="${y}" r="1.4" fill="var(--paper)" ${L} stroke-width="0.7"/>`).join('') },
  wings: { back: wing(false) + wing(true) },
  cape: {
    back: `<path d="M11,29 C7,34 4,40 2.8,46.4 Q20,49.6 37.2,46.4 C36,40 33,34 29,29 Q20,32 11,29 Z" fill="var(--danger)" ${L}/>
      <path d="M6.4,38 Q4.8,42 4.4,45.6 M33.6,38 Q35.2,42 35.6,45.6" fill="none" stroke="var(--paper)" stroke-width="0.8" opacity="0.6"/>`,
    front: `<circle cx="15" cy="30.4" r="1.4" fill="var(--crown)" ${L} stroke-width="0.8"/><circle cx="25" cy="30.4" r="1.4" fill="var(--crown)" ${L} stroke-width="0.8"/>`,
  },
  balloon: { front: `<path d="M30.4,38.4 C33.6,33 32.2,25 34.6,17.4" fill="none" ${THIN} stroke-width="0.9"/>
    <path d="${heart(34.6, 13, 9)}" fill="var(--danger)" ${L}/>
    <path d="M32.2,10.6 q0.8,-1 1.8,-0.9" stroke="#fff" stroke-width="0.9" stroke-linecap="round" fill="none" opacity="0.8"/>
    <path d="M34,17.6 l0.6,0.9 l0.6,-0.9 Z" fill="var(--danger)" ${L} stroke-width="0.7"/>` },
  wand: { front: `<path d="M9.8,38.8 L4.8,30" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="${star(4.4, 27.2, 3.8, 1.7)}" fill="var(--crown)" ${L}/>
    <circle cx="9.2" cy="24" r="0.7" fill="var(--crown)"/><circle cx="1.6" cy="22.8" r="0.5" fill="var(--crown)"/>` },
};
export const WEAR_ORDER = ['back', 'face', 'head', 'hand'];

// view: 'full' (whole resident) or 'head' (zoomed on the face, for maker thumbnails)
// worn: { slot: item } presents from friends, drawn over the chosen look.
export function avatarSvg(rawAvatar, mood = null, { view = 'full', worn = {} } = {}) {
  const a = normalizeAvatar(rawAvatar);
  const skin = `var(--skin-${a.skin})`;
  const outfit = `var(--body-${a.body})`;
  const hc = `var(--hair-${a.hairColor})`;
  const hair = HAIR[a.hair];
  const acc = ACC[a.acc];
  const items = WEAR_ORDER.map((slot) => WEAR[worn?.[slot]]).filter(Boolean);
  const back = items.map((w) => w.back ?? '').join('');
  const front = items.map((w) => w.front ?? '').join('');
  return `
<svg viewBox="${view === 'head' ? '2 0 36 36' : '0 0 40 50'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="20" cy="47.5" rx="11" ry="2.4" fill="var(--ink)" opacity="0.13"/>
  <g filter="url(#li-sketch)">
    ${back}
    ${hair.back.replaceAll('HC', hc)}
    <path d="M12 33 C11.5 27.5 28.5 27.2 28.2 33 L28.6 41.5 C28.8 46.6 11.4 46.8 11.6 41.5 Z" fill="${outfit}" ${L}/>
    ${PATTERN[a.pattern]}
    <path d="M11.8 30.6 C7.6 31.4 7.4 38.6 10.4 39.2 C12.4 39.6 12.6 34 12.2 31" fill="${outfit}" ${L}/>
    <path class="arm" d="M28.2 30.6 C32.4 31.4 32.6 38.6 29.6 39.2 C27.6 39.6 27.4 34 27.8 31" fill="${outfit}" ${L}/>
    ${acc.neck}
    <path d="M20 6.8 C27.2 6.6 31.4 11.6 31.1 18.2 C30.8 25 26 29.4 20 29.3 C13.8 29.4 9.1 25 8.9 18.3 C8.7 11.4 13 6.9 20 6.8 Z" fill="${skin}" ${L}/>
    ${EYES[a.eyes]}
    <path d="${mouth(mood)}" ${L} fill="none"/>
    <ellipse cx="13.2" cy="22" rx="2.1" ry="1.4" fill="var(--body-rose)" opacity="0.75"/>
    <ellipse cx="26.8" cy="22" rx="2.1" ry="1.4" fill="var(--body-rose)" opacity="0.75"/>
    ${hair.front.replaceAll('HC', hc)}
    ${worn?.face ? '' : acc.face}
    ${worn?.head ? '' : HATS[a.hat]}
    ${front}
  </g>
</svg>`;
}
