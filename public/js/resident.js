// Resident view: welcome-back screen, mood in the HUD, buildings to visit,
// and dock panels: today's question, mood, letter, birthdays, return link.
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { copyButton } from './copy.js';
import { t, fmtTime, fmtDuration } from './i18n.js';
import { $, el, meterEl, moodLevel, openPanel, panelIsOpen } from './ui.js';
import { setupMailbox, onResidentTap } from './stage.js';
import { renderBuildings, openBuilding, renderBuildingPanel } from './buildings.js';
import { renderBirthdays, renderBirthdayBanner, setupBirthdays, birthdayBadge } from './birthdays.js';
import { openLook } from './look.js';
import { setupPresents, renderPresents, openVisit } from './presents.js';
import { setupGuestbookBoard, renderGuestbookBoard, openYearbook, openSign, setupGuestbook } from './guestbook.js';

let islandId;
let reload;
let state;
let nudgeTimer;
const joinUrl = (code) => `${location.origin}/join/${code}`;
const myself = () => state.residents.find((r) => r.id === state.me);
const ctx = () => ({ state, islandId, reload, onGift: () => {} });

// ---------- Welcome-back screen ----------
// Everything the owner did for this resident while they were away.
export function showWelcome(s) {
  const { cares, treats } = s.welcome;
  const items = [
    ...cares.map((c) => ({ at: c.at, text: t('welcome.care', { what: t(`care.line.${c.kind}`) }), gain: s.rules.careBonus })),
    ...treats.map((x) => ({
      at: x.at,
      text: t(x.kind === 'drink' ? 'treat.drinkLine' : 'treat.giftLine', { item: t(`${x.kind === 'drink' ? 'drink' : 'gift'}.${x.item}`) }),
      gain: x.mood_gain,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  // What the owner did with my guestbook message.
  const resp = s.ownerResponse;
  if (resp?.newHeart) items.push({ at: '', text: t('welcome.heart'), gain: 0 });
  if (resp?.newReply && resp.reply) items.push({ at: resp.reply_at, text: t('welcome.reply', { reply: resp.reply }), gain: 0 });
  if (!items.length) return promptToSign();

  const me = s.residents.find((r) => r.id === s.me);
  const gain = items.reduce((sum, i) => sum + i.gain, 0);
  $('welcome-avatar').innerHTML = avatarSvg(me.avatar, me.mood, { worn: me.worn });
  $('welcome-title').textContent = t('welcome.title', { name: me.nickname });
  const careCount = items.filter((i) => i.gain > 0).length;
  $('welcome-text').textContent = careCount === 0 ? t('welcome.textResponse')
    : t(careCount === 1 ? 'welcome.textOne' : 'welcome.text', { n: careCount, gain });
  $('welcome-meter').replaceChildren(meterEl(me.mood, s.rules.moodMax, { label: t('mood') }));
  const list = $('welcome-list');
  list.replaceChildren();
  for (const i of items) {
    const li = el('li');
    const meta = [i.at ? fmtTime(i.at) : '', i.gain ? t('moodPlus', { n: i.gain }) : ''].filter(Boolean).join(' · ');
    li.append(el('span', '', i.text), el('span', 'muted small', meta));
    list.append(li);
  }
  $('welcome-enter').textContent = t('welcome.enter');
  $('welcome').hidden = false;
  $('welcome-enter').focus();
  $('welcome-enter').onclick = async () => {
    $('welcome').hidden = true;
    await api(`/api/islands/${islandId}/visit`, { method: 'POST', islandId }).catch(() => {});
    promptToSign();
    renderPresents();   // a present note waits until the welcome screen is closed
  };
}

// Residents who moved in before the guestbook existed are asked to sign once per visit.
export function promptToSign() {
  if (!myself().signed && $('welcome').hidden) openSign(ctx(), { firstTime: true });
}

// ---------- Today's question ----------
function renderTask() {
  const { task, rules, day } = state;
  $('task-prompt').textContent = task.prompt[t.lang()];
  $('task-reset').textContent = t('task.reset', { time: fmtDuration(new Date(day.endsAt) - Date.now()) });
  const answered = !!task.answer;
  $('task-form').hidden = answered;
  $('task-done').hidden = !answered;
  if (answered) {
    $('task-answer').textContent = task.answer.body;
    $('task-thanks').textContent = t('task.thanks', { coins: rules.taskReward });
  } else {
    $('task-text').maxLength = rules.taskMaxLength;
    $('task-text').placeholder = t('task.placeholder');
  }
  $('badge-task').hidden = answered;
  $('badge-task').textContent = '1';
}

// ---------- My mood ----------
function renderMood() {
  const me = myself();
  $('hud-meter').replaceChildren(meterEl(me.mood, state.rules.moodMax, { label: t('myMood') }));
  $('my-mood-meter').replaceChildren(meterEl(me.mood, state.rules.moodMax, { label: t('mood') }));
  $('my-mood-text').textContent = t(`moodText.${moodLevel(me.mood)}`);
  $('my-mood-avatar').innerHTML = avatarSvg(me.avatar, me.mood, { worn: me.worn });
  const list = $('care-list');
  list.replaceChildren();
  if (!state.recentCares.length) list.append(el('li', 'muted', t('mood.noCares')));
  for (const c of state.recentCares) {
    const li = el('li');
    li.append(el('span', '', t('welcome.care', { what: t(`care.line.${c.kind}`) })), el('span', 'muted small', fmtTime(c.at)));
    list.append(li);
  }
  renderNudge(state.nudgeAvailableAt);
}

function renderNudge(availableAt) {
  const btn = $('nudge-btn');
  clearTimeout(nudgeTimer);
  const wait = availableAt ? new Date(availableAt) - Date.now() : 0;
  if (wait > 0) {
    btn.disabled = true;
    btn.textContent = t('nudge.sent');
    $('nudge-note').textContent = t('nudge.again', { time: fmtTime(availableAt) });
    nudgeTimer = setTimeout(() => renderNudge(null), wait);
  } else {
    btn.disabled = false;
    btn.textContent = t('nudge.btn');
    $('nudge-note').textContent = t('nudge.note');
  }
}

// ---------- Letters ----------
function renderMyLetters(letters) {
  const list = $('my-letters');
  list.replaceChildren();
  $('my-letters-title').hidden = !letters.length;
  for (const l of letters) {
    const li = el('li', 'letter');
    const head = el('div', 'letter-head');
    head.append(
      el('strong', '', t(l.kind === 'nudge' ? 'letters.nudge' : 'letters.note')),
      el('span', `read-state ${l.read ? 'read' : ''}`, t(l.read ? 'letters.read' : 'letters.unread')),
    );
    li.append(head);
    if (l.kind === 'note') li.append(el('p', 'letter-body', l.body));
    li.append(el('span', 'muted small', fmtTime(l.at)));
    list.append(li);
  }
}

// ---------- Return link ----------
let shownLink;
function renderMyLink(code) {
  if (code === shownLink) return;
  shownLink = code;
  copyButton(code ? joinUrl(code) : '', t('link.copy'), { className: 'btn', button: $('copy-my-link') });
  $('my-link-missing').hidden = !!code;
}

// ---------- Me panel ----------
function renderMe() {
  const me = myself();
  $('me-avatar').innerHTML = avatarSvg(me.avatar, me.mood, { worn: me.worn });
  $('me-name').textContent = me.nickname;
  $('me-sign-state').textContent = me.signed ? t('me.signed') : t('me.notSigned');
  $('me-edit-message').textContent = me.signed ? t('me.editMessage') : t('gb.signNow');
  $('badge-gb').hidden = me.signed;
  $('badge-gb').textContent = '!';
}

// ---------- Setup & render ----------
const openMood = () => openPanel('mood', t('mood.title'));
const openLetter = () => {
  openPanel('letter', t('letter.title'));
  setTimeout(() => $('letter-text').focus({ preventScroll: true }), 260);
};

export function residentDock() {
  return [
    { name: 'guestbook', icon: 'guestbook', label: t('dock.guestbook'), badge: 'badge-gb', onClick: () => openYearbook(ctx()) },
    { name: 'task', icon: 'question', label: t('dock.task'), badge: 'badge-task', onClick: () => openPanel('task', t('task.title')) },
    { name: 'mood', icon: 'heart', label: t('dock.mood'), onClick: openMood },
    { name: 'letter', icon: 'pencil', label: t('dock.letter'), onClick: openLetter },
    { name: 'birthdays', icon: 'cake', label: t('dock.birthdays'), badge: 'badge-bday', onClick: () => openPanel('birthdays', t('bday.title')) },
    { name: 'me', icon: 'user', label: t('dock.me'), onClick: () => openPanel('me', t('me.title')) },
  ];
}

export function setupResident(id, s, reloadIsland) {
  islandId = id;
  state = s;
  reload = reloadIsland;
  const max = s.rules.letterMaxLength;
  const text = $('letter-text');
  text.maxLength = max;
  const updateCount = () => ($('letter-count').textContent = `${text.value.length} / ${max}`);
  text.addEventListener('input', updateCount);
  updateCount();

  setupMailbox({ label: t('mailbox.residentAria'), name: t('mailbox'), onClick: openLetter });
  setupGuestbookBoard(() => openYearbook(ctx()));
  setupGuestbook(ctx());
  $('me-edit-look').addEventListener('click', openLook);
  $('me-edit-message').addEventListener('click', () => openSign(ctx()));
  onResidentTap((r) => { if (r.id === state.me) openMood(); else openVisit(r); });
  setupPresents(ctx, () => openPanel('task', t('task.title')));
  setupBirthdays(ctx());

  $('task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('task-error').textContent = '';
    try {
      await api(`/api/islands/${islandId}/task`, { method: 'POST', body: { body: $('task-text').value }, islandId });
      $('task-text').value = '';
      await reload();
    } catch (err) {
      $('task-error').textContent = err.message;
    }
  });

  $('nudge-btn').addEventListener('click', async () => {
    $('nudge-error').textContent = '';
    try {
      const res = await api(`/api/islands/${islandId}/letters`, { method: 'POST', body: { kind: 'nudge' }, islandId });
      renderNudge(res.nudgeAvailableAt);
      renderMyLetters(res.myLetters);
    } catch (err) {
      $('nudge-error').textContent = err.message;
    }
  });

  $('letter-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('button[type="submit"]');
    $('letter-error').textContent = '';
    button.disabled = true;
    try {
      const res = await api(`/api/islands/${islandId}/letters`, {
        method: 'POST', body: { kind: 'note', body: text.value }, islandId,
      });
      text.value = '';
      updateCount();
      renderMyLetters(res.myLetters);
      button.textContent = t('letter.sent');
      setTimeout(() => (button.textContent = t('letter.send')), 2000);
    } catch (err) {
      $('letter-error').textContent = err.message;
    } finally {
      button.disabled = false;
    }
  });
}

export function renderResident(next) {
  state = next;
  renderBuildings(ctx(), openBuilding);
  renderGuestbookBoard(state);
  renderMe();
  renderTask();
  renderPresents();
  renderMood();
  renderMyLetters(state.myLetters);
  renderMyLink(state.myLink);
  renderBirthdayBanner(ctx());
  renderBirthdays(ctx());
  const bd = birthdayBadge(state);
  $('badge-bday').hidden = bd === 0;
  $('badge-bday').textContent = bd;
  if (panelIsOpen('building')) renderBuildingPanel();
}

export const residentLabels = (me) => ({
  nameOf: (r) => (r.is_owner ? t('ownerTag', { name: r.nickname }) : r.nickname),
  tapLabel: (r) => (r.id === me ? t('tap.me', { name: r.nickname }) : (r.is_owner ? t('tap.wave', { name: r.nickname }) : t('tap.visit', { name: r.nickname }))),
});
