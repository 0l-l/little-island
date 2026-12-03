// The island map: bigger than the screen, dragged with mouse/finger (or wheel).
// Drawn in a colored-pencil style. Residents wander inside the grass, buildings
// stand where the owner puts them, a mailbox stands on the beach, and the light
// follows the viewer's local time of day.
import { avatarSvg } from './avatar.js';
import { seeded, wobblyEllipse } from './sketch.js';
import { $, el, HEART_SVG } from './ui.js';

const stage = $('stage');
const world = $('world-map');
const land = $('land');
const box = $('island-box');          // residents & buildings are positioned in % of this
const residentEls = new Map();        // id -> { el, mood, data }
let tapHandler = () => {};
let W = 1600, H = 1100;               // world size in px (from the server, by island level)

// Island geometry, in % of the world. Must match onIsland() in server/index.js.
export const SAND = { cx: 50, cy: 52, rx: 46, ry: 44 };
const GRASS = { cx: 50, cy: 51, rx: 39, ry: 36 };
const AREA = { cx: 50, cy: 53, rx: 31, ry: 27 };   // where residents walk
export const onSand = (x, y, k = 0.94) => ((x - SAND.cx) / (SAND.rx * k)) ** 2 + ((y - SAND.cy) / (SAND.ry * k)) ** 2 <= 1;

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// ---------- Drawing the land ----------
function drawLand() {
  const px = (p) => (p / 100) * W;
  const py = (p) => (p / 100) * H;
  const inside = (x, y, e, k = 1) =>
    ((x - px(e.cx)) / ((e.rx / 100) * W * k)) ** 2 + ((y - py(e.cy)) / ((e.ry / 100) * H * k)) ** 2 < 1;
  const rnd = seeded(7);
  land.setAttribute('viewBox', `0 0 ${W} ${H}`);
  land.setAttribute('width', W);
  land.setAttribute('height', H);

  // Sea: short diagonal pencil hatching.
  let hatch = '', hatchLight = '';
  const step = 24;
  for (let y = -step; y < H + step; y += step * 0.8) {
    for (let x = -step; x < W + step; x += step) {
      const jx = x + (rnd() - 0.5) * 10, jy = y + (rnd() - 0.5) * 8;
      const len = 10 + rnd() * 12;
      const seg = `M${jx.toFixed(0)},${jy.toFixed(0)}l${(len * 0.8).toFixed(1)},${(-len * 0.45).toFixed(1)}`;
      if (rnd() < 0.55) hatch += seg; else hatchLight += seg;
    }
  }
  let waves = '', stars = '';
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (inside(x, y, SAND, 1.06)) continue;
    const w = 10 + rnd() * 8;
    waves += `M${x.toFixed(0)},${y.toFixed(0)}q${w / 4},-5 ${w / 2},0t${w / 2},0`;
  }
  // Star reflections on the water, shown at night.
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (inside(x, y, SAND, 1.04)) continue;
    const s = 1.5 + rnd() * 2.5;
    stars += `M${x.toFixed(0)},${(y - s).toFixed(1)}v${2 * s}M${(x - s).toFixed(1)},${y.toFixed(0)}h${2 * s}`;
  }

  // Sand stipple between the beach edge and the grass.
  let dots = '';
  const nDots = Math.round((W * H) / 650);
  for (let i = 0; i < nDots; i++) {
    const x = px(SAND.cx) + (rnd() * 2 - 1) * px(SAND.rx);
    const y = py(SAND.cy) + (rnd() * 2 - 1) * py(SAND.ry);
    if (inside(x, y, SAND, 0.97) && !inside(x, y, GRASS, 1.02)) dots += `M${x.toFixed(0)},${y.toFixed(0)}h0.1`;
  }

  // Grass tufts & flowers.
  let tufts = '', flowers = '';
  const nTufts = Math.round((W * H) / 3600);
  for (let i = 0; i < nTufts; i++) {
    const x = px(GRASS.cx) + (rnd() * 2 - 1) * px(GRASS.rx);
    const y = py(GRASS.cy) + (rnd() * 2 - 1) * py(GRASS.ry);
    if (!inside(x, y, GRASS, 0.93)) continue;
    const h = 5 + rnd() * 4;
    tufts += `M${(x - 3).toFixed(0)},${y.toFixed(0)}l1.5,${-h}M${x.toFixed(0)},${y.toFixed(0)}l0,${-h - 2}M${(x + 3).toFixed(0)},${y.toFixed(0)}l-1.5,${-h}`;
  }
  const petals = ['--body-rose', '--body-butter', '--body-lilac', '--paper'];
  for (let i = 0, made = 0; i < 200 && made < Math.round((W * H) / 90000); i++) {
    const x = px(GRASS.cx) + (rnd() * 2 - 1) * px(GRASS.rx);
    const y = py(GRASS.cy) + (rnd() * 2 - 1) * py(GRASS.ry);
    if (!inside(x, y, GRASS, 0.9)) continue;
    made++;
    const c = `var(${petals[made % petals.length]})`;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      flowers += `<circle cx="${(x + Math.cos(a) * 3.6).toFixed(1)}" cy="${(y + Math.sin(a) * 3.6).toFixed(1)}" r="2.6" fill="${c}"/>`;
    }
    flowers += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9" fill="var(--body-butter)" stroke="var(--ink)" stroke-width="0.8"/>`;
  }

  // Palm trees on the beach and a few pebbles.
  const palm = (pxv, pyv, th) => `
    <path d="M${pxv},${pyv} C${pxv + 4},${pyv - th * 0.4} ${pxv + 10},${pyv - th * 0.75} ${pxv + 6},${pyv - th}" fill="none" stroke="var(--trunk)" stroke-width="8" stroke-linecap="round"/>
    <path d="M${pxv},${pyv} C${pxv + 4},${pyv - th * 0.4} ${pxv + 10},${pyv - th * 0.75} ${pxv + 6},${pyv - th}" fill="none" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="2 9" stroke-linecap="round"/>
    ${[[-38, 10], [-28, -16], [4, -24], [32, -12], [38, 12]].map(([dx, dy]) =>
      `<path d="M${pxv + 6},${pyv - th} q${dx * 0.5},${dy - 14} ${dx},${dy}" fill="none" stroke="var(--grass-dark)" stroke-width="7" stroke-linecap="round"/>`).join('')}
    <circle cx="${pxv + 3}" cy="${pyv - th + 6}" r="4" fill="var(--trunk)"/><circle cx="${pxv + 10}" cy="${pyv - th + 7}" r="4" fill="var(--trunk)"/>`;
  const palms = palm(px(10), py(48), 120) + palm(px(87), py(30), 105) + palm(px(22), py(84), 95);
  const pebbles = [[72, 90, 10, 6], [77, 92, 7, 4], [15, 30, 8, 5]].map(([x, y, rx, ry], i) =>
    `<path d="${wobblyEllipse(px(x), py(y), rx, ry, 30 + i, 0.12, 10)}" fill="var(--pebble)" stroke="var(--ink)" stroke-width="1.3"/>`).join('');

  const sandPath = wobblyEllipse(px(SAND.cx), py(SAND.cy), px(SAND.rx), py(SAND.ry), 11, 0.04, 34);
  const grassPath = wobblyEllipse(px(GRASS.cx), py(GRASS.cy), px(GRASS.rx), py(GRASS.ry), 23, 0.055, 34);

  land.innerHTML = `
    <rect width="${W}" height="${H}" fill="var(--sea)"/>
    <path d="${hatch}" stroke="var(--sea-line)" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
    <path d="${hatchLight}" stroke="var(--sea-line)" stroke-width="1.2" stroke-linecap="round" opacity="0.28"/>
    <path d="${waves}" fill="none" stroke="var(--paper)" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
    <path class="stars" d="${stars}" stroke="var(--star)" stroke-width="1.3" stroke-linecap="round"/>
    <g filter="url(#li-pencil)">
      <path d="${sandPath}" fill="var(--sand)"/>
      <path d="${grassPath}" fill="var(--grass)"/>
    </g>
    <path d="${dots}" stroke="var(--sand-dot)" stroke-width="2.4" stroke-linecap="round"/>
    <g filter="url(#li-rough)" fill="none" stroke="var(--ink)" stroke-linecap="round">
      <path d="${sandPath}" stroke-width="2"/>
      <path d="${sandPath}" stroke-width="0.9" opacity="0.5" transform="translate(2 1.5)"/>
      <path d="${grassPath}" stroke-width="1.4" opacity="0.7"/>
    </g>
    <path d="${tufts}" fill="none" stroke="var(--grass-dark)" stroke-width="1.5" stroke-linecap="round"/>
    <g filter="url(#li-sketch)">${flowers}${pebbles}${palms}</g>`;
}

// ---------- Panning ----------
let tx = 0, ty = 0;
function clamp() {
  const vw = stage.clientWidth, vh = stage.clientHeight;
  tx = W <= vw ? (vw - W) / 2 : Math.min(0, Math.max(vw - W, tx));
  ty = H <= vh ? (vh - H) / 2 : Math.min(0, Math.max(vh - H, ty));
  world.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
}
// Start a little above the island's middle so the guestbook board is in view.
function centerView() {
  tx = stage.clientWidth / 2 - W * 0.5;
  ty = stage.clientHeight / 2 - H * 0.39;
  clamp();
}

export function setWorldSize(size) {
  const changed = size.w !== W || size.h !== H || !land.innerHTML;
  if (!changed) return;
  const first = !land.innerHTML;
  W = size.w; H = size.h;
  world.style.width = `${W}px`;
  world.style.height = `${H}px`;
  drawLand();
  if (first) centerView(); else clamp();
}

// Drag to pan. A drag never counts as a tap on a resident or building.
let drag = null;
let suppressClick = false;
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.target.closest('.bldg.editing')) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx, ty, moved: false };
});
stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 6) {
    drag.moved = true;
    try { stage.setPointerCapture(e.pointerId); } catch {}
    stage.classList.add('dragging');
  }
  if (drag.moved) {
    tx = drag.tx + dx;
    ty = drag.ty + dy;
    clamp();
  }
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.moved) {
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 0);
  }
  stage.classList.remove('dragging');
  drag = null;
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
stage.addEventListener('click', (e) => {
  if (suppressClick) { e.stopPropagation(); e.preventDefault(); }
}, true);
stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  tx -= e.deltaX;
  ty -= e.deltaY;
  clamp();
}, { passive: false });
new ResizeObserver(() => clamp()).observe(stage);

// Keyboard: arrow keys pan the map when nothing else has focus.
document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, .panel')) return;
  const step = 80;
  const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  if (!moves[e.key]) return;
  tx += moves[e.key][0];
  ty += moves[e.key][1];
  clamp();
});

// Center of the current view, in % of the world (for placing new buildings).
export function viewCenterPct() {
  const vw = stage.clientWidth, vh = stage.clientHeight;
  return { x: ((vw / 2 - tx) / W) * 100, y: ((vh / 2 - ty) / H) * 100 };
}
export const worldSize = () => ({ w: W, h: H });

// ---------- Time of day ----------
// Uses the viewer's own clock: dawn 5–7, day 7–17, dusk 17–19, night 19–5.
export function phaseOf(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 5 && h < 7) return 'dawn';
  if (h >= 7 && h < 17) return 'day';
  if (h >= 17 && h < 19) return 'dusk';
  return 'night';
}
export function applyPhase() {
  const phase = phaseOf();
  for (const p of ['dawn', 'day', 'dusk', 'night']) document.body.classList.toggle(`phase-${p}`, p === phase);
  return phase;
}

// ---------- Residents ----------
function randomSpot() {
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random());
  return { x: AREA.cx + Math.cos(a) * AREA.rx * r, y: AREA.cy + Math.sin(a) * AREA.ry * r };
}
// ---------- Resident actions ----------
// Each resident does exactly one action at a time, shown as data-action on its
// button (CSS styles each one). Every change goes through setAction(), which
// cancels the previous action's timer, so timers never pile up. Actions end on
// a timer, not on animationend, so they also end when animations are off
// (prefers-reduced-motion).
//
//   idle  --pause-->  walk  --arrive-->  idle            (wandering loop)
//   idle  --night, sometimes-->  sleep  --wake-->  idle
//   any   --tap-->  wave  -->  idle                       (stops where it is)
//   any   --mood went up-->  cheer  -->  idle
//
// To add an action: add it to ACTIONS, give it CSS under
// .resident[data-action="…"], and call setAction(entry, '…') where it starts.

// "2600ms", "2.6s" or "2600" → milliseconds.
function cssMs(name, fallback) {
  const raw = css(name);
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  return /\ds$/.test(raw) && !raw.endsWith('ms') ? n * 1000 : n;
}
const between = (a, b) => a + Math.random() * (b - a);

const ACTIONS = {
  idle: {
    duration: () => between(1500, 5000),
    next: () => (document.body.classList.contains('phase-night') && Math.random() < 0.35 ? 'sleep' : 'walk'),
  },
  walk: {
    start(entry) {
      const node = entry.el;
      const to = randomSpot();
      node.classList.toggle('facing-left', to.x < parseFloat(node.style.left));
      placeAt(node, to);
    },
    duration: () => cssMs('--walk-ms', 2600),
    next: () => 'idle',
  },
  sleep: {
    start(entry) { entry.el.append(el('span', 'zzz', 'z z')); },
    stop(entry) { entry.el.querySelector('.zzz')?.remove(); },
    duration: () => cssMs('--sleep-ms', 9000),
    next: () => 'idle',
  },
  wave: {
    start(entry) { stopWhereItIs(entry.el); },
    duration: () => cssMs('--wave-ms', 900),
    next: () => 'idle',
  },
  cheer: {
    start(entry) { stopWhereItIs(entry.el); },
    duration: () => cssMs('--cheer-ms', 700),
    next: () => 'idle',
  },
};

export function setAction(entry, name) {
  const node = entry.el;
  clearTimeout(entry.timer);
  if (!node.isConnected) return;
  ACTIONS[entry.action]?.stop?.(entry);
  // Re-entering the same action (a second tap while waving) restarts its animation.
  node.removeAttribute('data-action');
  void node.offsetWidth;
  entry.action = name;
  node.dataset.action = name;
  const action = ACTIONS[name];
  action.start?.(entry);
  entry.timer = setTimeout(() => setAction(entry, action.next(entry)), action.duration());
}

// Freeze a walking resident at its current on-screen spot instead of letting it
// slide on to the old target while it waves.
function stopWhereItIs(node) {
  const parent = node.offsetParent;
  if (!parent) return;
  const cs = getComputedStyle(node);
  placeAt(node, {
    x: (parseFloat(cs.left) / parent.clientWidth) * 100,
    y: (parseFloat(cs.top) / parent.clientHeight) * 100,
  });
}

export function placeAt(node, p) {
  node.style.left = `${p.x}%`;
  node.style.top = `${p.y}%`;
  node.style.zIndex = Math.round(p.y * 10);
}

function residentEl(entry) {
  const r = entry.data;
  const node = el('button', 'resident');
  node.type = 'button';
  node.innerHTML = avatarSvg(r.avatar, r.mood, { worn: r.worn });
  node.append(el('span', 'name'));
  node.addEventListener('click', () => {
    setAction(entry, 'wave');
    tapHandler(entry.data);
  });
  placeAt(node, randomSpot());
  entry.el = node;
  node.dataset.action = 'idle';
  entry.action = 'idle';
  // Start after the node is on the page (setAction ignores detached nodes).
  entry.timer = setTimeout(() => setAction(entry, 'walk'), between(400, 1900));
  return node;
}

export function popHeart(residentId) {
  const entry = residentEls.get(residentId);
  if (!entry) return;
  const heart = el('span', 'heart-pop');
  heart.innerHTML = HEART_SVG;
  entry.el.append(heart);
  // Timer, not animationend: still cleaned up when animations are off.
  setTimeout(() => heart.remove(), cssMs('--heart-ms', 1400));
  setAction(entry, 'cheer');
}

export function onResidentTap(fn) {
  tapHandler = fn;
}

// nameOf(r) → label under the resident; tapLabel(r) → accessible label.
export function syncStage(residents, me, { nameOf, tapLabel }) {
  const ids = new Set(residents.map((r) => r.id));
  for (const [id, entry] of residentEls) {
    if (!ids.has(id)) { clearTimeout(entry.timer); entry.el.remove(); residentEls.delete(id); }
  }
  for (const r of residents) {
    let entry = residentEls.get(r.id);
    if (!entry) {
      entry = { data: r, mood: r.mood, worn: JSON.stringify(r.worn ?? {}) };
      entry.el = residentEl(entry);
      box.append(entry.el);
      residentEls.set(r.id, entry);
    } else if (entry.mood !== r.mood || entry.worn !== JSON.stringify(r.worn ?? {})) {
      // Redraw when the mood changes or someone puts on / takes off a present.
      const wentUp = entry.mood != null && r.mood > entry.mood;
      entry.el.querySelector('svg').outerHTML = avatarSvg(r.avatar, r.mood, { worn: r.worn });
      entry.mood = r.mood;
      entry.worn = JSON.stringify(r.worn ?? {});
      if (wentUp) popHeart(r.id);
    }
    entry.data = r;
    entry.el.classList.toggle('me', r.id === me);
    entry.el.classList.toggle('birthday', r.daysToBirthday === 0);
    entry.el.querySelector('.name').textContent = nameOf(r);
    entry.el.setAttribute('aria-label', tapLabel(r));
  }
  $('empty-hint').hidden = residents.length > 0;
}

// ---------- Mailbox on the beach ----------
const MAILBOX_SVG = `
<svg viewBox="0 0 44 58" aria-hidden="true">
  <ellipse cx="20" cy="55" rx="10" ry="2.4" fill="var(--ink)" opacity="0.13"/>
  <g filter="url(#li-sketch)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M18 27 L17.4 54 L22.8 54.2 L22.4 27 Z" fill="var(--trunk)"/>
    <path d="M5.6 29 V17 C5.4 10.6 10 6.2 16 6.2 H25 C31 6.2 34.8 10.6 34.6 17 V29 Z" fill="var(--mailbox)"/>
    <path d="M5.6 29 V17 C5.4 10.6 10 6.2 16 6.2 C21.8 6.2 26.4 10.6 26.2 17 V29 Z" fill="var(--paper)" fill-opacity="0.35"/>
    <path d="M10 20.5 H21.5" stroke-width="2.2"/>
    <g class="flag">
      <path d="M35 27.5 V10.5" stroke-width="2.4"/>
      <path d="M35.4 10.5 H43 V16.2 H35.4 Z" fill="var(--danger)"/>
    </g>
  </g>
</svg>`;

export function setupMailbox({ label, name, onClick }) {
  const mb = el('button', 'mailbox');
  mb.type = 'button';
  mb.innerHTML = MAILBOX_SVG;
  mb.append(el('span', 'name'));
  mb.addEventListener('click', onClick);
  placeAt(mb, { x: 80, y: 82 });
  mb.style.zIndex = 820;
  box.append(mb);
  const api = {
    update(text, aria, hasMail = false) {
      mb.classList.toggle('has-mail', hasMail);
      mb.querySelector('.name').textContent = text;
      mb.setAttribute('aria-label', aria);
    },
  };
  api.update(name, label);
  return api;
}
