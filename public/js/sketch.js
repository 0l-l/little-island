// Hand-drawn / colored-pencil toolkit: SVG filters, wobbly shapes, and icons.
// Importing this module injects the shared filters into the page once.

const DEFS = `
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <!-- Wobbly pencil line: displaces edges slightly -->
    <filter id="li-rough" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="2" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <!-- Colored pencil fill: wobble + paper grain showing through -->
    <filter id="li-pencil" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="warp"/>
      <feDisplacementMap in="SourceGraphic" in2="warp" scale="3" xChannelSelector="R" yChannelSelector="G" result="wob"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="9" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.75" result="mask"/>
      <feComposite in="wob" in2="mask" operator="in"/>
    </filter>
    <!-- Lighter version for small drawings (residents, icons) -->
    <filter id="li-sketch" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="5" result="warp"/>
      <feDisplacementMap in="SourceGraphic" in2="warp" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="wob"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.6" result="mask"/>
      <feComposite in="wob" in2="mask" operator="in"/>
    </filter>
  </defs>
</svg>`;

if (!document.getElementById('li-rough')) {
  document.body.insertAdjacentHTML('afterbegin', DEFS);
}

// Deterministic random so the island looks the same on every load.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Closed smooth path through points (Catmull-Rom → cubic Bézier).
function smoothClosed(pts) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

// An ellipse with a hand-drawn, slightly bumpy edge.
export function wobblyEllipse(cx, cy, rx, ry, seed, bump = 0.05, n = 26) {
  const rnd = seeded(seed);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (rnd() - 0.5) * 2 * bump;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smoothClosed(pts);
}

// Hand-drawn icons (24×24, graphite strokes). Used in the HUD and dock.
const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS = {
  home: `<path ${S} d="M4 11.5 12 4.5l8 7"/><path ${S} d="M6.5 10v9.2h11V10"/><path ${S} d="M10.2 19.2v-5h3.6v5"/>`,
  mail: `<path ${S} d="M3.6 6.8h16.8v10.6H3.6z"/><path ${S} d="M4 7.3l8 6.2 8-6.2"/>`,
  people: `<circle ${S} cx="9" cy="8.5" r="3.2"/><path ${S} d="M3.5 19c.6-3.4 2.8-5.2 5.5-5.2s4.9 1.8 5.5 5.2"/><circle ${S} cx="16.8" cy="9.4" r="2.5"/><path ${S} d="M15.6 14.2c2.4-.3 4.4 1.2 5 4.3"/>`,
  ticket: `<path ${S} d="M4 7.5h16v3a1.8 1.8 0 0 0 0 3.6v3H4v-3a1.8 1.8 0 0 0 0-3.6z"/><path ${S} d="M14.5 8v8.5" stroke-dasharray="1.6 2"/>`,
  plus: `<circle ${S} cx="12" cy="12" r="8.2"/><path ${S} d="M12 8v8M8 12h8"/>`,
  heart: `<path ${S} d="M12 19.5s-7-4.3-7-9.6a3.9 3.9 0 0 1 7-2.4 3.9 3.9 0 0 1 7 2.4c0 5.3-7 9.6-7 9.6z"/>`,
  pencil: `<path ${S} d="M5 19l1-4.2L15.8 5a2 2 0 0 1 2.9 0l.4.4a2 2 0 0 1 0 2.9L9.3 18 5 19z"/><path ${S} d="M14 6.8l3.2 3.2"/>`,
  link: `<path ${S} d="M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1 1"/><path ${S} d="M14 10a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1-1"/>`,
  close: `<path ${S} d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  bolt: `<path ${S} d="M13 3.5 6 13.2h5.2L10.6 20.5 18 10.6h-5.3z"/>`,
  cake: `<path ${S} d="M5 20h14v-7.5a1.5 1.5 0 0 0-1.5-1.5h-11A1.5 1.5 0 0 0 5 12.5z"/><path ${S} d="M5 15.2c1.2 1.2 2.3 1.2 3.5 0s2.3-1.2 3.5 0 2.3 1.2 3.5 0 2.3-1.2 3.5 0"/><path ${S} d="M9 11V8.2M15 11V8.2M12 11V7.6"/><path ${S} d="M12 5.8c.8-.7.8-1.6 0-2.3-.8.7-.8 1.6 0 2.3z"/>`,
  coin: `<ellipse ${S} cx="12" cy="12" rx="8" ry="8.3"/><ellipse ${S} cx="12" cy="12" rx="5" ry="5.3"/><path ${S} d="M12 9.2v5.6"/>`,
  sun: `<circle ${S} cx="12" cy="12" r="4"/><path ${S} d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6"/>`,
  moon: `<path ${S} d="M19 14.6A7.6 7.6 0 0 1 9.4 5a7.8 7.8 0 1 0 9.6 9.6z"/>`,
  hammer: `<path ${S} d="M13.5 6.5 9 4 6.5 6.6l3 2"/><path ${S} d="M9.5 8.6 6.5 6.6 4.5 8.7l3.6 2.4"/><path ${S} d="m9 8 3.2 3.2"/><path ${S} d="m11.4 10.4 7.4 7.8a1.6 1.6 0 0 1-2.3 2.2L9.3 12.6"/>`,
  book: `<path ${S} d="M4.5 5.5c2.6-.8 5-.6 7.5 1v13c-2.5-1.6-4.9-1.8-7.5-1z"/><path ${S} d="M19.5 5.5c-2.6-.8-5-.6-7.5 1v13c2.5-1.6 4.9-1.8 7.5-1z"/>`,
  gift: `<rect ${S} x="4" y="9" width="16" height="11" rx="1.5"/><path ${S} d="M3.5 9h17M12 9v11"/><path ${S} d="M12 9c-1.5-3.2-5.5-4-5.3-1.6.2 1.6 5.3 1.6 5.3 1.6zM12 9c1.5-3.2 5.5-4 5.3-1.6-.2 1.6-5.3 1.6-5.3 1.6z"/>`,
  move: `<path ${S} d="M12 3.5v17M3.5 12h17"/><path ${S} d="M9.5 6 12 3.5 14.5 6M9.5 18l2.5 2.5 2.5-2.5M6 9.5 3.5 12 6 14.5M18 9.5l2.5 2.5-2.5 2.5"/>`,
  dice: `<rect ${S} x="4.5" y="4.5" width="15" height="15" rx="3.5"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>`,
  guestbook: `<path ${S} d="M5 4.5h11.5a2 2 0 0 1 2 2V19.5H7a2 2 0 0 1-2-2z"/><path ${S} d="M5 17.5a2 2 0 0 1 2-2h11.5"/><path ${S} d="M9 8.5h6M9 11.5h4"/>`,
  user: `<circle ${S} cx="12" cy="8.5" r="3.8"/><path ${S} d="M4.8 20c.8-4 3.6-6.2 7.2-6.2s6.4 2.2 7.2 6.2"/>`,
  question: `<path ${S} d="M5 5.5h14v10H11l-4 3.5v-3.5H5z"/><path ${S} d="M10 9a2 2 0 1 1 2.8 1.8c-.6.3-.8.6-.8 1.2"/><path ${S} d="M12 13.6v.1"/>`,
};

export function icon(name, className = 'icon') {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}
