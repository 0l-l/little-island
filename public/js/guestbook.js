// The guestbook: every resident's message to the owner, like signing a
// yearbook before everyone goes their separate ways.
//   - a big board stands on the island (always there, free)
//   - opening it shows the "yearbook": a note card per friend
//   - residents write/edit their message and an optional drawn signature
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { t, fmtTime } from './i18n.js';
import { $, el, HEART_SVG, confirmButton } from './ui.js';
import { icon } from './sketch.js';
import { placeAt } from './stage.js';
import { mountSignaturePad } from './signature.js';

export const BOARD_SPOT = { x: 50, y: 33 };   // % of the island

let ctx = null; // { state, islandId, reload }
let board = null;

const line = 'stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
const NOTE_COLORS = ['--paper', '--body-butter', '--body-sky', '--body-rose', '--body-mint', '--body-lilac'];

function boardArt(count) {
  // Little paper notes pinned to the board — more friends, more notes (up to 9 shown).
  const spots = [[44, 40], [72, 38], [100, 42], [128, 39], [156, 41], [56, 66], [86, 68], [116, 65], [146, 67]];
  const notes = spots.slice(0, Math.max(1, Math.min(count, spots.length))).map(([x, y], i) =>
    `<rect x="${x - 11}" y="${y - 9}" width="22" height="18" fill="var(${NOTE_COLORS[i % NOTE_COLORS.length]})" ${line} stroke-width="1.2" transform="rotate(${(i % 3) * 4 - 4} ${x} ${y})"/>
     <path d="M${x - 6},${y - 2} h12 M${x - 6},${y + 2.5} h8" stroke="var(--ink)" stroke-width="1" opacity="0.6"/>
     <circle cx="${x}" cy="${y - 8}" r="1.6" fill="var(--danger)"/>`).join('');
  return `<svg viewBox="0 0 200 150" aria-hidden="true">
    <ellipse cx="100" cy="144" rx="80" ry="6" fill="var(--ink)" opacity="0.13"/>
    <g filter="url(#li-sketch)">
      <path d="M34 144 V20 M166 144 V20" ${line} stroke="var(--trunk)" stroke-width="8"/>
      <path d="M34 144 V20 M166 144 V20" fill="none" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2 9"/>
      <path d="M14 26 Q100 0 186 26 L182 34 Q100 10 18 34 Z" fill="var(--accent)" ${line}/>
      <rect x="24" y="26" width="152" height="68" rx="4" fill="var(--board)" ${line}/>
      ${notes}
      <path d="M58 108 h84 l-6 18 h-72 z" fill="var(--paper)" ${line}/>
    </g>
  </svg>`;
}

export function setupGuestbookBoard(onClick) {
  board = el('button', 'bldg guestbook-board');
  board.type = 'button';
  board.append(el('span', 'art'), el('span', 'name'));
  board.addEventListener('click', onClick);
  placeAt(board, BOARD_SPOT);
  $('island-box').append(board);
}

export function renderGuestbookBoard(state) {
  if (!board) return;
  const signed = state.residents.filter((r) => !r.is_owner && r.signed).length;
  const key = String(signed);
  if (board.dataset.count !== key) {
    board.querySelector('.art').innerHTML = boardArt(signed);
    board.dataset.count = key;
  }
  const isNew = state.role === 'owner' && state.guestbookNew > 0;
  board.classList.toggle('has-new', isNew);
  board.querySelector('.name').textContent = isNew ? t('gb.boardNew', { n: state.guestbookNew }) : t('gb.board');
  board.setAttribute('aria-label', t('gb.boardAria', { n: signed }));
}

// ---------- Yearbook view ----------
export async function openYearbook(c) {
  ctx = c;
  const { state } = c;
  const owner = state.residents.find((r) => r.is_owner);
  $('yb-title').textContent = t('gb.title', { island: state.island.name });
  $('yb-sub').textContent = owner ? t('gb.subOwner', { name: owner.nickname }) : t('gb.sub');
  $('yb-export').href = `/i/${c.islandId}/yearbook`;
  $('yearbook').hidden = false;
  $('yb-close').focus();
  await renderYearbook();
  if (state.role === 'owner' && state.guestbookNew > 0) {
    await api(`/api/islands/${c.islandId}/guestbook/seen`, { method: 'POST', islandId: c.islandId }).catch(() => {});
    state.guestbookNew = 0;
    renderGuestbookBoard(state);
    c.onSeen?.();
  }
}

export function closeYearbook() {
  $('yearbook').hidden = true;
}

let entriesCache = [];
let ownerInfo = null;
let replyingTo = null; // resident id whose reply box is open (owner)
// Re-render without losing the reader's place in the yearbook.
async function refreshYearbook() {
  const box = $('yearbook');
  const top = box.scrollTop;
  await renderYearbook();
  box.scrollTop = top;
}

async function renderYearbook() {
  const { entries, owner } = await api(`/api/islands/${ctx.islandId}/guestbook`, { islandId: ctx.islandId });
  entriesCache = entries;
  ownerInfo = owner;
  const grid = $('yb-grid');
  grid.replaceChildren();
  const signed = entries.filter((e) => e.message);
  $('yb-count').textContent = t('gb.count', { n: signed.length, total: entries.length });
  if (!entries.length) grid.append(el('p', 'muted yb-empty', t('gb.empty')));

  entries.forEach((e, i) => {
    const mine = ctx.state.role === 'resident' && e.id === ctx.state.me;
    const card = el('article', `yb-card${e.message ? '' : ' unsigned'}${mine ? ' mine' : ''}`);
    card.style.setProperty('--tilt', `${((i * 37) % 7) - 3}deg`);
    card.style.setProperty('--note', `var(${NOTE_COLORS[i % NOTE_COLORS.length]})`);
    card.append(el('span', 'tape'));

    const head = el('header', 'yb-head');
    const pic = el('div', 'yb-avatar');
    pic.innerHTML = avatarSvg(e.avatar, null);
    head.append(pic, el('strong', 'yb-name', mine ? `${e.nickname} (${t('you')})` : e.nickname));
    card.append(head);

    if (e.message) {
      card.append(messageBox(e.message));
      const foot = el('footer', 'yb-foot');
      if (e.signature) {
        const img = el('img', 'yb-sig');
        img.src = e.signature;
        img.alt = t('gb.sigAlt', { name: e.nickname });
        foot.append(img);
      } else {
        foot.append(el('span', 'yb-sig-text', `— ${e.nickname}`));
      }
      foot.append(el('span', 'muted small', signedLine(e)));
      card.append(foot);
    } else {
      card.append(el('p', 'yb-message muted', t('gb.notYet')));
    }

    // The owner's heart and reply.
    if (e.heart) {
      const h = el('span', 'yb-heart');
      h.innerHTML = HEART_SVG;
      h.title = t('gb.hearted');
      card.append(h);
    }
    if (e.reply) card.append(replyNote(e));
    if (ctx.state.role === 'owner' && e.message) card.append(ownerControls(e));
    if (e.message) card.append(commentsBlock(e));

    if (mine) {
      const edit = el('button', 'chip', e.message ? t('gb.edit') : t('gb.signNow'));
      edit.type = 'button';
      edit.addEventListener('click', () => openSign(ctx, { existing: e }));
      card.append(edit);
    }
    grid.append(card);
  });
}

// A message longer than the card scrolls inside it, with a hint and a soft fade
// at the bottom until the reader reaches the end. Short messages look as before.
function messageBox(text) {
  const box = el('div', 'yb-scroll');
  box.append(el('p', 'yb-message', text));
  const hint = el('span', 'yb-more', t('gb.scrollMore'));
  const wrap = el('div', 'yb-message-wrap');
  wrap.append(box, hint);
  const update = () => {
    const overflow = box.scrollHeight > box.clientHeight + 2;
    const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
    wrap.classList.toggle('scrolls', overflow);
    wrap.classList.toggle('at-end', !overflow || atEnd);
    if (overflow) { box.tabIndex = 0; box.setAttribute('role', 'region'); box.setAttribute('aria-label', t('gb.messageLabel')); }
  };
  box.addEventListener('scroll', update, { passive: true });
  requestAnimationFrame(update);
  return wrap;
}

export function signedLine(e) {
  return e.edited_at ? `${fmtTime(e.signed_at)} · ${t('gb.edited')}` : fmtTime(e.signed_at);
}

// ---------- Comments: anyone on the island, under any friend's message ----------
function commentsBlock(e) {
  const sec = el('section', 'yb-comments');
  const list = e.comments || [];
  sec.append(el('h4', 'yb-comments-title', list.length ? t('gb.commentsN', { n: list.length }) : t('gb.comments')));
  if (list.length) {
    const ul = el('ul', 'yb-comment-list');
    for (const c of list) {
      const li = el('li', `yb-comment${c.author.owner ? ' by-owner' : ''}`);
      const pic = el('div', 'yb-comment-pic');
      pic.innerHTML = c.author.avatar ? avatarSvg(c.author.avatar, null, { view: 'head' }) : icon('user');
      const body = el('div', 'yb-comment-body');
      const who = el('div', 'yb-comment-who');
      who.append(el('strong', '', c.author.nickname || t('role.owner')));
      if (c.author.owner && c.author.nickname) who.append(el('span', 'yb-owner-tag', t('role.owner')));
      who.append(el('span', 'muted small', fmtTime(c.at)));
      body.append(who, el('p', 'yb-comment-text', c.body));
      li.append(pic, body);
      if (c.canDelete) {
        const del = confirmButton(t('gb.commentDelete'), t('gb.commentDeleteSure'), async () => {
          await api(`/api/islands/${ctx.islandId}/guestbook/comments/${c.id}`, { method: 'DELETE', islandId: ctx.islandId });
          await refreshYearbook();
        });
        del.classList.add('yb-comment-del');
        li.append(del);
      }
      ul.append(li);
    }
    sec.append(ul);
    // Keep the newest comment in view; fade the top while older ones are hidden above.
    const fade = () => ul.classList.toggle('more-above', ul.scrollTop > 2);
    ul.addEventListener('scroll', fade, { passive: true });
    requestAnimationFrame(() => { ul.scrollTop = ul.scrollHeight; fade(); });
  }

  const form = el('form', 'yb-comment-form');
  const input = el('input');
  input.type = 'text';
  input.maxLength = ctx.state.rules.commentMaxLength;
  input.placeholder = t('gb.commentPlaceholder');
  input.setAttribute('aria-label', t('gb.commentPlaceholder', { name: e.nickname }));
  const send = el('button', 'chip primary', t('gb.commentSend'));
  send.type = 'submit';
  const err = el('p', 'error small yb-comment-err');
  err.setAttribute('role', 'status');
  form.append(input, send);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    send.disabled = true;
    err.textContent = '';
    try {
      await api(`/api/islands/${ctx.islandId}/guestbook/${e.id}/comments`, { method: 'POST', body: { body: input.value }, islandId: ctx.islandId });
      await refreshYearbook();
    } catch (x) {
      err.textContent = x.message;
      send.disabled = false;
    }
  });
  sec.append(form, err);
  return sec;
}

function replyNote(e) {
  const note = el('div', 'yb-reply');
  note.append(
    el('span', 'yb-reply-from', t('gb.replyFrom', { name: ownerInfo?.nickname || t('role.owner') })),
    el('p', '', e.reply),
  );
  return note;
}

// Owner: heart toggle + reply (inline on the card).
function ownerControls(e) {
  const wrap = el('div', 'yb-owner');
  if (replyingTo === e.id) {
    const form = el('form', 'yb-reply-form');
    const area = el('textarea');
    area.rows = 2;
    area.maxLength = ctx.state.rules.replyMaxLength;
    area.value = e.reply || '';
    area.placeholder = t('gb.replyPlaceholder');
    area.setAttribute('aria-label', t('gb.replyPlaceholder'));
    const save = el('button', 'chip primary', t('save'));
    save.type = 'submit';
    const cancel = el('button', 'chip', t('cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', () => { replyingTo = null; renderYearbook(); });
    form.append(area, el('div', 'actions', ''));
    form.lastChild.append(save, cancel);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      await ownerAction(`/guestbook/${e.id}/reply`, { reply: area.value });
      replyingTo = null;
      await renderYearbook();
    });
    wrap.append(form);
    setTimeout(() => area.focus());
    return wrap;
  }
  const heart = el('button', `chip heart-btn${e.heart ? ' on' : ''}`);
  heart.type = 'button';
  heart.setAttribute('aria-pressed', String(e.heart));
  heart.innerHTML = icon('heart');
  heart.append(el('span', '', e.heart ? t('gb.hearted') : t('gb.heart')));
  heart.addEventListener('click', async () => {
    await ownerAction(`/guestbook/${e.id}/heart`, { on: !e.heart });
    await renderYearbook();
  });
  const reply = el('button', 'chip', e.reply ? t('gb.editReply') : t('gb.reply'));
  reply.type = 'button';
  reply.addEventListener('click', () => { replyingTo = e.id; renderYearbook(); });
  wrap.append(heart, reply);
  return wrap;
}

async function ownerAction(path, body) {
  try {
    await api(`/api/islands/${ctx.islandId}${path}`, { method: 'POST', body, islandId: ctx.islandId });
  } catch (err) {
    alertLine(err.message);
  }
}
function alertLine(text) {
  $('yb-count').textContent = text;
}

// ---------- Write / edit my message ----------
let sigPad = null;
export function openSign(c, { existing = null, firstTime = false } = {}) {
  ctx = c;
  const me = c.state.residents.find((r) => r.id === c.state.me);
  const entry = existing || entriesCache.find((e) => e.id === c.state.me) || {};
  const owner = c.state.residents.find((r) => r.is_owner);
  $('sign-title').textContent = firstTime ? t('gb.signTitleFirst') : t('gb.signTitle');
  $('sign-intro').textContent = owner ? t('gb.signIntroOwner', { name: owner.nickname }) : t('gb.signIntro');
  $('sign-avatar').innerHTML = avatarSvg(me.avatar, me.mood);
  const text = $('sign-text');
  text.maxLength = c.state.rules.messageMaxLength;
  text.value = entry.message || '';
  const count = () => ($('sign-count').textContent = `${text.value.length} / ${text.maxLength}`);
  text.oninput = count;
  count();
  sigPad = mountSignaturePad($('sign-pad'), { existing: entry.signature || null });
  $('sign-error').textContent = '';
  $('sign-later').hidden = !firstTime;
  $('sign-sheet').hidden = false;
  text.focus();
}

export function setupGuestbook(c) {
  ctx = c;
  $('yb-close').addEventListener('click', closeYearbook);
  $('yearbook').addEventListener('click', (e) => { if (e.target.id === 'yearbook') closeYearbook(); });
  $('sign-later').addEventListener('click', () => ($('sign-sheet').hidden = true));
  $('sign-cancel').addEventListener('click', () => ($('sign-sheet').hidden = true));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('sign-sheet').hidden) $('sign-sheet').hidden = true;
    else if (!$('yearbook').hidden) closeYearbook();
  });
  $('sign-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('sign-error').textContent = '';
    const button = e.target.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api(`/api/islands/${ctx.islandId}/guestbook`, {
        method: 'POST', body: { message: $('sign-text').value, signature: sigPad?.value() }, islandId: ctx.islandId,
      });
      $('sign-sheet').hidden = true;
      await ctx.reload();
      if (!$('yearbook').hidden) await renderYearbook();
    } catch (err) {
      $('sign-error').textContent = err.message;
    } finally {
      button.disabled = false;
    }
  });
}
