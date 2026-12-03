// Owner view: energy + coins in the HUD, tap residents to play, buildings,
// and dock panels: mailbox, today's shares, build, residents, birthdays.
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { mountMaker } from './maker.js';
import { copyButton } from './copy.js';
import { t, fmtTime, fmtDay } from './i18n.js';
import { icon } from './sketch.js';
import { $, el, meterEl, confirmButton, openPanel, panelIsOpen } from './ui.js';
import { setupMailbox, onResidentTap, viewCenterPct, onSand } from './stage.js';
import { buildingArt, renderBuildings, setEditMode, isEditing, openBuilding, renderBuildingPanel } from './buildings.js';
import { renderBirthdays, renderBirthdayBanner, setupBirthdays, birthdayBadge } from './birthdays.js';
import { openLook } from './look.js';
import { setupPresents, renderPresents, openVisit } from './presents.js';
import { setupTask, renderTask } from './task.js';
import { setupGuestbookBoard, renderGuestbookBoard, openYearbook, setupGuestbook, BOARD_SPOT } from './guestbook.js';

let islandId;
let reload;
let state;
let mailbox;
let careFor = null;
const joinUrl = (code) => `${location.origin}/join/${code}`;
const ctx = () => ({ state, islandId, reload, onGift: () => openBuilding('gifts'), onSeen: () => renderBadges() });

// Default spots for new buildings (% of the island). Moved freely afterwards.
const DEFAULT_SPOT = { board: { x: 36, y: 36 }, garden: { x: 62, y: 66 }, cafe: { x: 67, y: 38 }, gifts: { x: 33, y: 66 } };

// Where should a new building go? Near the middle of the current view if there is
// room, otherwise its default spot, otherwise anywhere free on the island.
function freeSpot(kind) {
  const taken = [...state.buildings, BOARD_SPOT];
  const free = (p) => onSand(p.x, p.y, 0.8) && taken.every((b) => Math.hypot(b.x - p.x, (b.y - p.y) * 1.4) > 13);
  const c = viewCenterPct();
  const rings = [];
  for (let r = 10; r <= 40; r += 10) {
    for (let a = 0; a < 8; a++) rings.push({ x: c.x + r * Math.cos((a * Math.PI) / 4), y: c.y + r * 0.7 * Math.sin((a * Math.PI) / 4) });
  }
  return [c, DEFAULT_SPOT[kind], ...Object.values(DEFAULT_SPOT), ...rings].find(free) ?? DEFAULT_SPOT[kind];
}

// ---------- HUD ----------
function renderHud() {
  const { value, max, nextPointAt } = state.energy;
  $('hud-meter').replaceChildren(meterEl(value, max, { label: t('energy'), kind: 'energy' }));
  $('hud-meter').title = nextPointAt ? t('energy.regen', { time: fmtTime(nextPointAt) }) : t('energy.full');
  const coins = $('hud-coins');
  coins.hidden = false;
  coins.innerHTML = icon('coin');
  coins.append(el('span', '', String(state.coins)));
  coins.title = t('coins');
  coins.setAttribute('aria-label', `${t('coins')}: ${state.coins}`);
}

// ---------- Care panel ----------
function renderCare() {
  const r = state.residents.find((x) => x.id === careFor);
  if (!r) { careFor = null; return; }
  const { careKinds, rules, energy } = state;
  const body = $('care-body');
  body.replaceChildren();

  const head = el('div', 'care-head');
  const pic = el('div', 'preview');
  pic.innerHTML = avatarSvg(r.avatar, r.mood, { worn: r.worn });
  const info = el('div');
  info.append(el('h3', '', r.nickname), meterEl(r.mood, rules.moodMax, { label: t('mood') }));
  head.append(pic, info);

  const list = el('div', 'care-options');
  const full = r.mood >= rules.moodMax;
  for (const [kind, k] of Object.entries(careKinds)) {
    const done = r.doneToday.includes(kind);
    const tired = energy.value < k.energy;
    const b = el('button', 'care-option');
    b.type = 'button';
    b.disabled = done || tired || full;
    b.append(
      el('strong', '', t(`care.${kind}`)),
      el('span', 'cost', t('care.cost', { energy: k.energy, mood: rules.careBonus })),
      el('span', 'status', done ? t('care.done') : full ? t('care.full') : tired ? t('care.tired') : t('care.ok')),
    );
    b.addEventListener('click', async () => {
      b.disabled = true;
      $('care-msg').textContent = '';
      try {
        await api(`/api/islands/${islandId}/residents/${r.id}/care`, { method: 'POST', body: { kind }, islandId });
        $('care-msg').textContent = t('care.happy', { name: r.nickname, n: rules.careBonus });
        await reload();
      } catch (err) {
        $('care-msg').textContent = err.message;
        b.disabled = false;
      }
    });
    list.append(b);
  }
  body.append(head,
    el('p', 'muted small', t('care.energyLine', { value: energy.value, max: energy.max })),
    list,
    el('p', 'note', t('care.rule')));
  // Presents: the owner joins in with their own avatar, like everyone else.
  if (state.me) {
    const give = el('button', 'btn secondary', t('present.giveTo', { name: r.nickname }));
    give.type = 'button';
    give.onclick = () => { careFor = null; openVisit(r); };
    body.append(give);
  }
}

// ---------- Me (the owner's own avatar: presents, look) ----------
function openMe() {
  openPanel('me', t('me.title'));
  renderMe();
}
function renderMe() {
  const me = state.residents.find((r) => r.id === state.me);
  if (!me) return;
  $('me-avatar').innerHTML = avatarSvg(me.avatar, me.mood, { worn: me.worn });
  $('me-name').textContent = me.nickname;
  $('me-resident-only').hidden = true;   // guestbook message & return link are for residents
}
// Today's question: answer it yourself; everyone's answers are one tap away.
function openToday() {
  if (!state.me) { openPanel('shares', t('shares.title')); renderShares(); return; }
  openPanel('task', t('task.title'));
}

function openCare(residentId) {
  careFor = residentId;
  $('care-msg').textContent = '';
  const r = state.residents.find((x) => x.id === residentId);
  openPanel('care', t('care.title', { name: r.nickname }), { onClose: () => (careFor = null) });
  renderCare();
}

// ---------- Mailbox ----------
async function renderLetters() {
  const { letters } = await api(`/api/islands/${islandId}/letters`, { islandId });
  const list = $('letter-list');
  list.replaceChildren();
  if (!letters.length) list.append(el('li', 'muted', t('mail.empty')));
  for (const l of letters) {
    const li = el('li', `letter kind-${l.kind}${l.read ? '' : ' unread'}`);
    const head = el('div', 'letter-head');
    head.append(
      el('strong', '', t(l.kind === 'nudge' ? 'mail.nudgeFrom' : 'mail.letterFrom', { name: l.nickname })),
      el('span', 'muted small', fmtTime(l.at)),
    );
    li.append(head, el('p', 'letter-body', l.kind === 'nudge' ? t('nudge.text') : l.body));
    list.append(li);
  }
}

async function openMail() {
  openPanel('mail', t('mail.title'));
  await renderLetters();
  if (state.unread > 0) {
    await api(`/api/islands/${islandId}/letters/read`, { method: 'POST', islandId });
    state.unread = 0;
    renderBadges();
  }
}

// ---------- Today's shares ----------
async function renderShares() {
  const { answers, today } = await api(`/api/islands/${islandId}/answers`, { islandId });
  const list = $('share-list');
  list.replaceChildren();
  $('share-summary').textContent = t('shares.summary', {
    n: state.answersToday, total: state.friendCount, coins: state.rules.taskReward,
  });
  if (!answers.length) list.append(el('li', 'muted', t('shares.empty')));
  let lastDay = null;
  for (const a of answers) {
    if (a.day !== lastDay) {
      lastDay = a.day;
      list.append(el('li', 'day-head', a.day === today ? t('today') : fmtDay(a.day)));
    }
    const li = el('li', 'share');
    const pic = el('div', 'mini');
    pic.innerHTML = avatarSvg(a.avatar, null);
    const info = el('div', 'grow');
    info.append(
      el('strong', '', a.nickname),
      el('p', 'share-q', a.prompt ? a.prompt[t.lang()] : ''),
      el('p', 'letter-body', a.body),
      el('span', 'muted small', fmtTime(a.at)),
    );
    li.append(pic, info);
    list.append(li);
  }
}

// ---------- Build ----------
function renderBuild() {
  const { buildingKinds, buildings, coins, rules, level, friendCount } = state;
  $('build-coins').textContent = t('build.coins', { coins });
  const list = $('build-list');
  list.replaceChildren();
  for (const [kind, info] of Object.entries(buildingKinds)) {
    const built = buildings.some((b) => b.kind === kind);
    const li = el('li', 'build-row');
    const pic = el('div', 'build-pic');
    pic.innerHTML = buildingArt(kind, { water: kind === 'garden' ? state.garden.goal : 0 }, state.garden);
    const text = el('div', 'grow');
    text.append(el('strong', '', t(`bld.${kind}`)), el('p', 'muted small', t(`bld.${kind}.desc`)));
    const action = el('div', 'build-action');
    if (built) {
      const open = el('button', 'chip', t('build.open'));
      open.type = 'button';
      open.addEventListener('click', () => openBuilding(kind));
      action.append(el('span', 'built', t('build.built')), open);
    } else {
      const b = el('button', 'chip primary');
      b.type = 'button';
      b.innerHTML = icon('coin');
      b.append(el('span', '', String(info.cost)));
      b.disabled = coins < info.cost;
      b.setAttribute('aria-label', t('build.buy', { name: t(`bld.${kind}`), cost: info.cost }));
      b.addEventListener('click', async () => {
        $('build-msg').textContent = '';
        const spot = freeSpot(kind);
        try {
          await api(`/api/islands/${islandId}/buildings`, { method: 'POST', body: { kind, ...spot }, islandId });
          $('build-msg').textContent = t('build.done', { name: t(`bld.${kind}`) });
          await reload();
        } catch (err) {
          $('build-msg').textContent = err.message;
        }
      });
      action.append(b);
    }
    li.append(pic, text, action);
    list.append(li);
  }

  // Move mode
  const move = $('move-toggle');
  move.hidden = !buildings.length;
  move.textContent = isEditing() ? t('build.moveDone') : t('build.move');

  // Expansion
  const ex = $('expand-box');
  ex.replaceChildren();
  if (level >= rules.maxLevel) {
    ex.append(el('p', 'muted', t('expand.max')));
  } else {
    ex.append(
      el('p', '', t('expand.about', { need: rules.expandResidents, cost: rules.expandCost })),
      meterEl(Math.min(friendCount, rules.expandResidents), rules.expandResidents, { label: t('residents'), kind: 'water' }),
    );
    const b = el('button', 'btn', t('expand.btn', { cost: rules.expandCost }));
    b.type = 'button';
    b.disabled = friendCount < rules.expandResidents || coins < rules.expandCost;
    b.addEventListener('click', async () => {
      try {
        await api(`/api/islands/${islandId}/expand`, { method: 'POST', islandId });
        $('build-msg').textContent = t('expand.done');
        await reload();
      } catch (err) {
        $('build-msg').textContent = err.message;
      }
    });
    ex.append(b);
  }
}

// ---------- Residents (+ invite, + move in) ----------
function renderResidents() {
  const { residents, rules, careKinds } = state;
  const list = $('resident-list');
  list.replaceChildren();
  const friends = residents.filter((r) => !r.is_owner);
  if (!friends.length) list.append(el('li', 'muted', t('noFriendsYet')));
  const total = Object.keys(careKinds).length;
  for (const r of friends) {
    const li = el('li', 'resident-row');
    const top = el('div', 'resident-row-top');
    const pic = el('div', 'mini');
    pic.innerHTML = avatarSvg(r.avatar, r.mood, { worn: r.worn });
    const info = el('div', 'grow');
    info.append(el('strong', '', r.nickname));
    if (r.inviteLabel && r.inviteLabel !== r.nickname) info.append(el('span', 'muted small invite-note', t('invite.sentTo', { label: r.inviteLabel })));
    info.append(meterEl(r.mood, rules.moodMax, { label: t('mood') }));
    top.append(pic, info);
    const actions = el('div', 'actions');
    const play = el('button', 'chip primary', t('residents.play', { n: r.doneToday.length, total }));
    play.type = 'button';
    play.addEventListener('click', () => openCare(r.id));
    actions.append(play);
    if (r.link) actions.append(copyButton(joinUrl(r.link), t('residents.copyLink')));
    actions.append(confirmButton(t('residents.remove'), t('residents.removeConfirm'), async () => {
      await api(`/api/islands/${islandId}/residents/${r.id}`, { method: 'DELETE', islandId });
      await reload();
    }));
    li.append(top, actions);
    list.append(li);
  }
  $('movein-box').hidden = !!state.me;
  $('my-look-box').hidden = !state.me;
}

async function renderInvites() {
  const { invites } = await api(`/api/islands/${islandId}/invites`, { islandId });
  const list = $('invite-list');
  list.replaceChildren();
  // Newest first, each with who it was meant for (if the owner wrote it down).
  for (const inv of [...invites].reverse()) {
    const li = el('li', 'invite-row');
    const who = el('div', 'invite-who');
    who.append(
      el('strong', inv.label ? '' : 'muted', inv.label || t('invite.unnamed')),
      el('span', 'muted small', t('invite.made', { time: fmtTime(inv.created_at) })),
    );
    li.append(who);
    const actions = el('span', 'actions');
    actions.append(
      copyButton(joinUrl(inv.code), t('copy')),
      confirmButton(t('invite.revoke'), t('invite.revokeConfirm'), async () => {
        await api(`/api/islands/${islandId}/invites/${inv.code}`, { method: 'DELETE', islandId });
        await renderInvites();
      }),
    );
    li.append(el('code', '', joinUrl(inv.code)), actions);
    list.append(li);
  }
}

function renderBadges() {
  const mail = $('badge-mail');
  mail.hidden = state.unread === 0;
  mail.textContent = state.unread;
  mailbox.update(state.unread ? t('mailbox.new', { n: state.unread }) : t('mailbox'), t('mailbox.ownerAria'), state.unread > 0);
  const bd = birthdayBadge(state);
  $('badge-bday').hidden = bd === 0;
  $('badge-bday').textContent = bd;
  $('badge-gb').hidden = !state.guestbookNew;
  $('badge-gb').textContent = state.guestbookNew;
}

// ---------- Setup & render ----------
export function ownerDock() {
  return [
    { name: 'guestbook', icon: 'guestbook', label: t('dock.guestbook'), badge: 'badge-gb', onClick: () => openYearbook(ctx()) },
    { name: 'mail', icon: 'mail', label: t('dock.mail'), badge: 'badge-mail', onClick: openMail },
    { name: 'task', icon: 'question', label: t('dock.task'), badge: 'badge-task', onClick: openToday },
    { name: 'build', icon: 'hammer', label: t('dock.build'), onClick: () => { openPanel('build', t('build.title')); renderBuild(); } },
    { name: 'residents', icon: 'people', label: t('dock.residents'), onClick: () => { openPanel('residents', t('residents.title')); renderInvites(); } },
    { name: 'birthdays', icon: 'cake', label: t('dock.birthdays'), badge: 'badge-bday', onClick: () => openPanel('birthdays', t('bday.title')) },
    { name: 'me', icon: 'user', label: t('dock.me'), onClick: openMe },
  ];
}

// ---------- Rename (pencil next to the island name) ----------
function setupRename() {
  const btn = $('rename-btn');
  btn.innerHTML = icon('pencil');
  btn.hidden = false;
  btn.addEventListener('click', () => {
    openPanel('rename', t('rename.title'));
    $('rename-input').value = state?.island?.name || '';
    $('rename-msg').textContent = '';
    $('rename-input').focus();
    $('rename-input').select();
  });
  $('rename-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('rename-msg');
    const save = e.target.querySelector('button[type=submit]');
    const name = $('rename-input').value.trim();
    msg.classList.remove('error');
    save.disabled = true;
    try {
      const res = await api(`/api/islands/${islandId}`, { method: 'PATCH', body: { name }, islandId });
      msg.textContent = t('rename.saved', { name: res.island.name });
      await reload(); // updates the HUD, page title and this device's island list
    } catch (err) {
      msg.textContent = err.message;
      msg.classList.add('error');
    } finally {
      save.disabled = false;
    }
  });
}

export function setupOwner(id, reloadIsland) {
  islandId = id;
  reload = reloadIsland;
  mailbox = setupMailbox({ label: t('mailbox.ownerAria'), name: t('mailbox'), onClick: openMail });
  setupGuestbookBoard(() => openYearbook(ctx()));
  setupGuestbook(ctx());
  onResidentTap((r) => { if (r.is_owner) openMe(); else openCare(r.id); });
  setupTask(ctx);
  setupPresents(ctx, openToday);
  $('me-edit-look').addEventListener('click', openLook);
  $('task-shares').hidden = false;
  $('task-shares').addEventListener('click', () => { openPanel('shares', t('shares.title')); renderShares(); });
  setupBirthdays(ctx());

  setupRename();

  $('invite-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('invite-error').textContent = '';
    $('new-invite').disabled = true;
    try {
      await api(`/api/islands/${islandId}/invites`, { method: 'POST', body: { label: $('invite-label').value }, islandId });
      $('invite-label').value = '';
      await renderInvites();
    } catch (err) {
      $('invite-error').textContent = err.message;
    } finally {
      $('new-invite').disabled = false;
    }
  });

  $('move-toggle').addEventListener('click', () => {
    setEditMode(!isEditing());
    renderBuild();
  });

  const maker = mountMaker($('owner-maker'), { birthday: true });
  $('edit-my-look').addEventListener('click', openLook);
  $('owner-maker-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('owner-maker-error').textContent = '';
    try {
      await api(`/api/islands/${islandId}/owner-resident`, { method: 'POST', body: maker.value(), islandId });
      await reload();
    } catch (err) {
      $('owner-maker-error').textContent = err.message;
    }
  });
}

let lastUnread = -1;
export function renderOwner(next) {
  state = next;
  renderHud();
  renderBuildings(ctx(), openBuilding);
  renderGuestbookBoard(state);
  renderBadges();
  renderBirthdayBanner(ctx());
  renderResidents();
  renderBirthdays(ctx());
  if (careFor) renderCare();
  renderTask();
  renderPresents({ hud: false });
  if (panelIsOpen('me')) renderMe();
  const meBtn = document.querySelector('#dock [data-open="me"]');
  if (meBtn) meBtn.hidden = !state.me;
  if (panelIsOpen('build')) renderBuild();
  if (panelIsOpen('building')) renderBuildingPanel();
  if (state.unread !== lastUnread && panelIsOpen('mail')) renderLetters().catch(() => {});
  lastUnread = state.unread;
}

export function pollOwner() {
  if (panelIsOpen('residents')) renderInvites().catch(() => {});
  if (panelIsOpen('shares')) renderShares().catch(() => {});
}

export const ownerLabels = {
  nameOf: (r) => r.nickname,   // the owner's avatar is just their name, like everyone else
  tapLabel: (r) => (r.is_owner ? t('tap.me', { name: r.nickname }) : t('tap.play', { name: r.nickname })),
};
