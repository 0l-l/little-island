// "Today's topic" (the board building on the map): everyone's answers to the day's question,
// with comments under each answer, and a small calendar to look back at other
// days (which topic it was, and what everyone said). You only see a day's
// answers after answering that day's question yourself (the server enforces it).
// Opened from the Today's topic board on the map, and from the Today panel.
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { icon } from './sketch.js';
import { t, fmtTime } from './i18n.js';
import { $, el, openPanel, panelIsOpen, confirmButton } from './ui.js';

let ctx;            // () => ({ state, islandId })
let data = null;    // last GET /answers
let month = null;   // 'YYYY-MM' shown in the calendar

export function setupShares(getCtx) {
  ctx = getCtx;
}

export async function openShares(day) {
  openPanel('shares', t('shares.title'));
  await loadDay(day);
}

async function loadDay(day) {
  const { islandId } = ctx();
  const q = day ? `?day=${day}` : '';
  data = await api(`/api/islands/${islandId}/answers${q}`, { islandId });
  if (!month || !data.day.startsWith(month)) month = data.day.slice(0, 7);
  render();
}

// ---------- Calendar ----------
const pad = (n) => String(n).padStart(2, '0');
function shiftMonth(ym, by) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

function calendar() {
  const counts = new Map(data.days.map((d) => [d.day, d.n]));
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lang = t.lang() === 'zh' ? 'zh-CN' : 'en-US';

  const box = el('div', 'cal');
  const head = el('div', 'cal-head');
  const prev = el('button', 'cal-nav');
  prev.type = 'button';
  prev.setAttribute('aria-label', t('cal.prev'));
  prev.textContent = '‹';
  prev.onclick = () => { month = shiftMonth(month, -1); render(); };
  const next = el('button', 'cal-nav');
  next.type = 'button';
  next.setAttribute('aria-label', t('cal.next'));
  next.textContent = '›';
  next.disabled = month >= data.today.slice(0, 7);
  next.onclick = () => { month = shiftMonth(month, 1); render(); };
  const title = new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(first);
  head.append(prev, el('strong', 'cal-title', title), next);

  const grid = el('div', 'cal-grid');
  grid.setAttribute('role', 'grid');
  // Weekday initials, Sunday first.
  for (let i = 0; i < 7; i++) {
    const wd = new Intl.DateTimeFormat(lang, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + i)));
    grid.append(el('span', 'cal-wd', wd));
  }
  for (let i = 0; i < first.getUTCDay(); i++) grid.append(el('span', 'cal-blank'));
  for (let d = 1; d <= daysIn; d++) {
    const day = `${month}-${pad(d)}`;
    const n = counts.get(day) || 0;
    const b = el('button', 'cal-day');
    b.type = 'button';
    b.append(el('span', 'cal-num', String(d)));
    if (n) b.append(el('span', 'cal-dot'));
    b.classList.toggle('has', n > 0);
    b.classList.toggle('today', day === data.today);
    b.setAttribute('aria-pressed', String(day === data.day));
    b.disabled = day > data.today;
    b.setAttribute('aria-label', `${day}${n ? ` · ${t('shares.count', { n })}` : ''}`);
    b.onclick = () => loadDay(day).catch(() => {});
    grid.append(b);
  }
  box.append(head, grid);
  return box;
}

// ---------- One answer with its comments ----------
function commentThread(a) {
  const { islandId, state } = ctx();
  const sec = el('section', 'yb-comments share-comments');
  if (a.comments.length) {
    const ul = el('ul', 'yb-comment-list');
    for (const c of a.comments) {
      const li = el('li', 'yb-comment');
      const pic = el('div', 'yb-comment-pic');
      pic.innerHTML = c.author.avatar ? avatarSvg(c.author.avatar, null, { view: 'head' }) : icon('user');
      const body = el('div', 'yb-comment-body');
      const who = el('div', 'yb-comment-who');
      who.append(el('strong', '', c.author.nickname || t('role.owner')), el('span', 'muted small', fmtTime(c.at)));
      body.append(who, el('p', 'yb-comment-text', c.body));
      li.append(pic, body);
      if (c.canDelete) {
        const del = confirmButton(t('gb.commentDelete'), t('gb.commentDeleteSure'), async () => {
          await api(`/api/islands/${islandId}/answers/comments/${c.id}`, { method: 'DELETE', islandId });
          await loadDay(data.day);
        });
        del.classList.add('yb-comment-del');
        li.append(del);
      }
      ul.append(li);
    }
    sec.append(ul);
  }
  const form = el('form', 'yb-comment-form');
  const input = el('input');
  input.type = 'text';
  input.maxLength = state.rules.commentMaxLength;
  input.placeholder = t('shares.commentPlaceholder', { name: a.resident.nickname });
  input.setAttribute('aria-label', input.placeholder);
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
      await api(`/api/islands/${islandId}/answers/${a.id}/comments`, { method: 'POST', body: { body: input.value }, islandId });
      await loadDay(data.day);
    } catch (x) {
      err.textContent = x.message;
      send.disabled = false;
    }
  });
  sec.append(form, err);
  return sec;
}

function answerCard(a) {
  const li = el('li', `share-card${a.mine ? ' mine' : ''}`);
  const top = el('div', 'share-top');
  const pic = el('div', 'mini');
  pic.innerHTML = avatarSvg(a.resident.avatar, null, { view: 'head', worn: a.resident.worn });
  const who = el('div', 'grow');
  who.append(el('strong', '', a.resident.nickname), el('span', 'muted small', ` · ${fmtTime(a.at)}`));
  top.append(pic, who);
  li.append(top);
  li.append(el('p', 'share-body', a.body), commentThread(a));
  return li;
}

// ---------- Render ----------
function render() {
  if (!data) return;
  const root = $('shares-body');
  root.replaceChildren(calendar());

  const isToday = data.day === data.today;
  const topic = el('div', 'share-topic paper');
  topic.append(el('span', 'share-topic-label', isToday ? t('shares.todayTopic') : t('shares.dayTopic', { day: data.day })));
  topic.append(el('p', 'share-topic-q', data.prompts[0][t.lang()]));   // one question a day
  root.append(topic);

  // Answer first: until you've answered that day's question, the answers stay hidden.
  if (data.locked) {
    const lock = el('div', 'share-locked');
    lock.append(el('p', 'share-locked-title', isToday ? t('shares.lockedToday') : t('shares.lockedPast')));
    if (data.count) lock.append(el('p', 'muted small', t('shares.lockedCount', { n: data.count })));
    if (isToday) {
      const go = el('button', 'btn', t('shares.answerToo'));
      go.type = 'button';
      go.onclick = () => openPanel('task', t('task.title'));
      lock.append(go);
    }
    root.append(lock);
    return;
  }

  const list = el('ul', 'share-list');
  if (!data.answers.length) list.append(el('li', 'muted', isToday ? t('shares.emptyToday') : t('shares.emptyDay')));
  for (const a of data.answers) list.append(answerCard(a));
  root.append(list);
}

// Reload the open panel (e.g. after the owner changes today's question), unless someone is typing.
export function refreshShares() {
  if (!panelIsOpen('shares') || !data) return;
  const typing = [...document.querySelectorAll('#shares-body input')].some((i) => i.value || i === document.activeElement);
  if (!typing) loadDay(data.day).catch(() => {});
}
