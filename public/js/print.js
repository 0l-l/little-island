// Printable yearbook (/i/:id/yearbook). Lays the guestbook out as A4 pages in the
// same colored-pencil style, then the browser's print dialog saves it as a PDF.
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { wobblyEllipse } from './sketch.js';
import { t, applyI18n, fmtTime, fmtBirthday } from './i18n.js';
import { HEART_SVG } from './ui.js';

const islandId = location.pathname.split('/')[2];
const book = document.getElementById('book');
const NOTE_COLORS = ['--paper', '--body-butter', '--body-sky', '--body-rose', '--body-mint', '--body-lilac'];
const PER_PAGE = 2;
const LONG_MESSAGE = 260;  // characters (message + reply) that no longer fit half a page
const XL_MESSAGE = 700;    // smaller type still on its own page
const isLong = (e) => e.message.length + (e.reply?.length || 0) > LONG_MESSAGE;

applyI18n();
document.getElementById('back-link').href = `/i/${islandId}`;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

// Hand-drawn frame around each page.
function frame() {
  const f = el('div', 'page-frame');
  f.innerHTML = `<svg viewBox="0 0 210 297" preserveAspectRatio="none" aria-hidden="true">
    <g filter="url(#li-rough)" fill="none" stroke="var(--ink)" stroke-linecap="round">
      <rect x="8" y="8" width="194" height="281" rx="6" stroke-width="0.7"/>
      <rect x="9.2" y="9" width="191.8" height="279.2" rx="6" stroke-width="0.25" opacity="0.6"/>
    </g></svg>`;
  return f;
}

function page(cls = '') {
  const p = el('section', `print-page ${cls}`);
  p.append(frame());
  book.append(p);
  return p;
}

function pageNumber(p, n) {
  p.append(el('span', 'page-no', String(n)));
}

// A small hand-drawn island with a palm tree and a little boat (back page).
function doodle() {
  const sand = wobblyEllipse(60, 52, 34, 13, 5, 0.08, 20);
  const grass = wobblyEllipse(60, 49, 24, 8, 9, 0.1, 18);
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="back-doodle" viewBox="0 0 120 70" aria-hidden="true">
    <path d="M6 62 q6 -3 12 0 t12 0 M84 64 q6 -3 12 0 t12 0 M20 30 q4 -2 8 0 t8 0" fill="none" stroke="var(--sea-line)" stroke-width="0.8" stroke-linecap="round"/>
    <g filter="url(#li-pencil)"><path d="${sand}" fill="var(--sand)"/><path d="${grass}" fill="var(--grass)"/></g>
    <g filter="url(#li-sketch)" stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round">
      <path d="${sand}" fill="none" stroke-width="0.7"/>
      <path d="M58 48 C60 38 63 30 61 22" fill="none" stroke="var(--trunk)" stroke-width="2.6"/>
      ${[[-12, 4], [-9, -5], [1, -8], [10, -4], [12, 4]].map(([dx, dy]) => `<path d="M61 22 q${dx * 0.5},${dy - 5} ${dx},${dy}" fill="none" stroke="var(--grass-dark)" stroke-width="2.2"/>`).join('')}
      <path d="M92 50 h16 l-3 5 h-10 z" fill="var(--accent)" stroke-width="0.7"/>
      <path d="M100 50 V38 l7 10 z" fill="var(--paper)" stroke-width="0.7"/>
    </g></svg>`;
  return wrap.firstElementChild;
}

// Cover: island strip with everyone standing on it.
function coverIsland(people) {
  const W = 170, H = 70;
  const sand = wobblyEllipse(W / 2, H * 0.62, W * 0.48, H * 0.36, 11, 0.05, 30);
  const grass = wobblyEllipse(W / 2, H * 0.56, W * 0.40, H * 0.26, 23, 0.06, 30);
  const wrap = el('div', 'cover-island');
  wrap.innerHTML = `<svg class="cover-land" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <g filter="url(#li-pencil)"><path d="${sand}" fill="var(--sand)"/><path d="${grass}" fill="var(--grass)"/></g>
      <g filter="url(#li-rough)" fill="none" stroke="var(--ink)"><path d="${sand}" stroke-width="0.8"/><path d="${grass}" stroke-width="0.5" opacity="0.7"/></g>
    </svg>`;
  const row = el('div', 'cover-people');
  for (const r of people) {
    const fig = el('figure', 'cover-person');
    const pic = el('div', '');
    pic.innerHTML = avatarSvg(r.avatar, null);
    fig.append(pic, el('figcaption', '', r.nickname));
    row.append(fig);
  }
  wrap.append(row);
  return wrap;
}

function card(e, i, ownerName) {
  const c = el('article', 'yb-card print-card');
  c.style.setProperty('--tilt', `${((i * 37) % 5) - 2}deg`);
  c.style.setProperty('--note', `var(${NOTE_COLORS[i % NOTE_COLORS.length]})`);
  c.append(el('span', 'tape'));
  const head = el('header', 'yb-head');
  const pic = el('div', 'yb-avatar');
  pic.innerHTML = avatarSvg(e.avatar, null);
  const who = el('div', '');
  who.append(el('strong', 'yb-name', e.nickname));
  if (e.birthday) who.append(el('span', 'muted small print-bday', t('print.birthday', { date: fmtBirthday(e.birthday) })));
  head.append(pic, who);
  c.append(head, el('p', 'yb-message', e.message));
  const foot = el('footer', 'yb-foot');
  if (e.signature) {
    const img = el('img', 'yb-sig');
    img.src = e.signature;
    img.alt = t('gb.sigAlt', { name: e.nickname });
    foot.append(img);
  } else {
    foot.append(el('span', 'yb-sig-text', `— ${e.nickname}`));
  }
  foot.append(el('span', 'muted small', e.edited_at ? `${fmtTime(e.signed_at)} · ${t('gb.edited')}` : fmtTime(e.signed_at)));
  c.append(foot);
  if (e.heart) {
    const h = el('span', 'yb-heart');
    h.innerHTML = HEART_SVG;
    c.append(h);
  }
  if (e.reply) {
    const note = el('div', 'yb-reply');
    note.append(el('span', 'yb-reply-from', t('gb.replyFrom', { name: ownerName })), el('p', '', e.reply));
    c.append(note);
  }
  return c;
}

async function build() {
  const { entries, island, owner } = await api(`/api/islands/${islandId}/guestbook`, { islandId });
  document.title = `${island.name} · ${t('print.title')}`;
  const signed = entries.filter((e) => e.message);
  const ownerName = owner?.nickname || t('role.owner');
  const today = new Date().toLocaleDateString(t.lang() === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  // --- Cover ---
  const cover = page('cover');
  cover.append(
    el('p', 'cover-kicker', t('print.kicker')),
    el('h1', 'cover-title', island.name),
    el('p', 'cover-sub', t('print.subtitle', { n: signed.length })),
    coverIsland([...(owner ? [{ ...owner, nickname: `${owner.nickname} · ${t('role.owner')}` }] : []), ...entries]),
    el('p', 'cover-kept', owner ? t('print.keptBy', { name: owner.nickname }) : ''),
    el('p', 'cover-date', today),
  );

  // --- Messages, two per page ---
  let n = 2;
  if (!signed.length) {
    const p = page('messages');
    p.append(el('p', 'print-empty', t('print.empty')));
    pageNumber(p, n++);
  }
  // Short messages share a page (two per page); a long one gets a page to itself,
  // with smaller type the longer it is, so nothing is cut off.
  const pages = [];
  for (const e of signed) {
    const last = pages.at(-1);
    if (isLong(e)) pages.push([e]);
    else if (last && last.length < PER_PAGE && !isLong(last[0])) last.push(e);
    else pages.push([e]);
  }
  let idx = 0;
  for (const group of pages) {
    const p = page('messages');
    const stack = el('div', `print-stack${group.length === 1 && isLong(group[0]) ? ' single' : ''}`);
    for (const e of group) {
      const c = card(e, idx++, ownerName);
      const len = e.message.length + (e.reply?.length || 0);
      if (len > XL_MESSAGE) c.classList.add('xl');
      else if (len > LONG_MESSAGE) c.classList.add('long');
      stack.append(c);
    }
    p.append(stack);
    pageNumber(p, n++);
  }

  // --- Back page: everyone ---
  const back = page('back');
  back.append(el('h2', 'back-title', t('print.everyone', { island: island.name })));
  const grid = el('div', 'back-grid');
  for (const r of [...(owner ? [owner] : []), ...entries]) {
    const fig = el('figure', 'back-person');
    const pic = el('div', '');
    pic.innerHTML = avatarSvg(r.avatar, null);
    fig.append(pic, el('figcaption', '', r.nickname));
    grid.append(fig);
  }
  back.append(grid, el('p', 'back-line', t('print.closing')), doodle(), el('p', 'back-foot', t('print.footer', { date: today })));
  pageNumber(back, n);

  document.getElementById('print-status').hidden = true;
}

document.getElementById('print-btn').addEventListener('click', async () => {
  await document.fonts.ready;   // make sure the hand-drawn fonts are in before printing
  window.print();
});

try {
  await build();
} catch (err) {
  const s = document.getElementById('print-status');
  s.textContent = err.status === 403 ? t('print.noAccess') : err.message;
}
