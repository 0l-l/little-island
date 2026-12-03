// Presents between residents.
// - Tap another resident: the "visit" panel shows them (with what they wear)
//   and a little shop. A present costs one daily question's worth of coins.
// - Me panel: my wardrobe. Tap a present to wear it, tap again to take it off.
// - New presents pop up once in a note with a "Wear it" button.
// The art for every present is in avatar.js (WEAR); prices/slots come from the server.
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { t } from './i18n.js';
import { $, el, openPanel, panelIsOpen } from './ui.js';
import { popHeart } from './stage.js';
import { icon } from './sketch.js';

let ctx;              // () => ({ state, islandId, reload })
let visiting = null;  // resident id shown in the visit panel
let picked = null;    // item chosen in the shop
const shown = new Set();  // present ids already popped up this visit

const itemName = (item) => t(`wear.${item}`);
const slotOf = (item) => ctx().state.wearables[item]?.slot;
const wornList = (worn) => Object.values(worn ?? {}).map(itemName).join(', ');

// A small try-on picture: this resident wearing `item` in its slot.
function tryOn(r, item) {
  const worn = item ? { ...r.worn, [slotOf(item)]: item } : r.worn;
  return avatarSvg(r.avatar, r.mood, { worn });
}

function itemButton(r, item, { selected, label, badge }) {
  const b = el('button', 'wear-item');
  b.type = 'button';
  b.innerHTML = tryOn(r, item);
  b.append(el('span', 'wear-label', label ?? itemName(item)));
  if (badge) b.append(el('span', 'wear-badge', badge));
  b.setAttribute('aria-pressed', String(!!selected));
  b.dataset.item = item;
  return b;
}

// ---------- Visit a friend ----------
export function openVisit(r) {
  visiting = r.id;
  picked = null;
  $('visit-error').textContent = '';
  openPanel('visit', r.nickname);
  renderVisit();
}

function renderVisit() {
  const { state } = ctx();
  const r = state.residents.find((x) => x.id === visiting);
  if (!r) { visiting = null; return; }
  $('visit-avatar').innerHTML = tryOn(r, picked);
  $('visit-name').textContent = r.nickname;
  $('visit-wearing').textContent = Object.keys(r.worn ?? {}).length
    ? t('present.wearing', { items: wornList(r.worn) }) : t('present.wearingNone');

  const price = state.rules.presentPrice;
  $('visit-wallet').textContent = t('present.wallet', { coins: state.wallet, price });
  const grid = $('visit-items');
  grid.replaceChildren();
  for (const item of Object.keys(state.wearables)) {
    const b = itemButton(r, item, { selected: item === picked });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(item === picked));
    b.onclick = () => { picked = item; renderVisit(); };
    grid.append(b);
  }
  const broke = state.wallet < price;
  const send = $('visit-send');
  send.textContent = picked ? t('present.send', { item: itemName(picked), price }) : t('present.pick');
  send.disabled = !picked || broke;
  $('visit-earn').hidden = !broke || !!state.task?.answer;
  $('visit-earn').textContent = t('present.earn');
}

async function sendPresent() {
  const { islandId, reload, state } = ctx();
  const r = state.residents.find((x) => x.id === visiting);
  if (!r || !picked) return;
  const button = $('visit-send');
  button.disabled = true;
  $('visit-error').textContent = '';
  try {
    await api(`/api/islands/${islandId}/presents`, { method: 'POST', body: { to: r.id, item: picked }, islandId });
    popHeart(r.id);
    await reload();
    $('visit-error').textContent = '';
    $('visit-send').textContent = t('present.sent', { name: r.nickname });
    picked = null;
    $('visit-send').disabled = true;
  } catch (err) {
    $('visit-error').textContent = err.message;
    button.disabled = false;
  }
}

// ---------- My wardrobe (Me panel) ----------
async function wear(slot, item) {
  const { islandId, reload } = ctx();
  await api(`/api/islands/${islandId}/wear`, { method: 'POST', body: { slot, item }, islandId });
  await reload();
}

function renderWardrobe() {
  const { state } = ctx();
  const me = state.residents.find((r) => r.id === state.me);
  $('me-wallet').textContent = t('present.myWallet', { coins: state.wallet });
  const grid = $('me-wardrobe');
  grid.replaceChildren();
  for (const { item, n } of state.inventory) {
    const slot = slotOf(item);
    if (!slot) continue;
    const on = me.worn?.[slot] === item;
    const b = itemButton(me, item, { selected: on, badge: on ? t('present.on') : n > 1 ? t('present.times', { n }) : '' });
    b.onclick = () => wear(slot, on ? null : item).catch(() => {});
    grid.append(b);
  }
  $('me-wardrobe-empty').hidden = state.inventory.length > 0;
}

// ---------- "You got a present" note ----------
function showPresentNote() {
  const { state, islandId } = ctx();
  const fresh = state.newPresents.filter((p) => !shown.has(p.id));
  if (!fresh.length || !$('welcome').hidden || !$('present-note').hidden) return;
  fresh.forEach((p) => shown.add(p.id));
  const me = state.residents.find((r) => r.id === state.me);
  const latest = fresh[fresh.length - 1];
  const from = (p) => p.from ?? t('present.someone');
  $('present-avatar').innerHTML = tryOn(me, latest.item);
  $('present-title').textContent = fresh.length === 1
    ? t('present.title', { from: from(latest), item: itemName(latest.item) })
    : t('present.titleMany', { n: fresh.length });
  const list = $('present-list');
  list.replaceChildren();
  if (fresh.length > 1) {
    for (const p of fresh) list.append(el('li', '', `${itemName(p.item)} · ${t('present.from', { from: from(p) })}`));
  }
  $('present-note').hidden = false;
  $('present-wear').focus();
  // Seen as soon as it is shown, so the next poll does not show it again.
  api(`/api/islands/${islandId}/presents/seen`, { method: 'POST', islandId }).catch(() => {});
  const close = () => { $('present-note').hidden = true; };
  $('present-later').onclick = close;
  $('present-wear').onclick = async () => {
    close();
    await wear(slotOf(latest.item), latest.item).catch(() => {});
    popHeart(me.id);
  };
}

// ---------- Setup & render ----------
export function setupPresents(getCtx, openTask) {
  ctx = getCtx;
  $('visit-send').addEventListener('click', sendPresent);
  $('visit-earn').addEventListener('click', openTask);
}

// hud: residents show their wallet in the HUD chip; the owner's chip keeps
// the island's coins, so the owner sees the wallet in the panels instead.
export function renderPresents({ hud = true } = {}) {
  const { state } = ctx();
  if (!state.me || !state.inventory) return;   // owner without an avatar yet
  if (hud) renderWalletChip(state);
  renderWardrobe();
  if (visiting && panelIsOpen('visit')) renderVisit();
  showPresentNote();
}

function renderWalletChip(state) {
  const coins = $('hud-coins');
  coins.hidden = false;
  coins.innerHTML = icon('coin');
  coins.append(el('span', '', String(state.wallet)));
  coins.title = t('present.myWallet', { coins: state.wallet });
  coins.setAttribute('aria-label', coins.title);
}
