// Island page entry. The server decides the view:
//   owner    → energy + coins, tap residents to play, buildings, dock: mail / shares / build / residents / birthdays
//   resident → welcome-back screen, mood, buildings, dock: today / mood / letter / birthdays / link
//   no token → locked
import { api, rememberIsland, forgetIsland, getResidentToken } from './session.js';
import { t, applyI18n, mountLangToggle, fmtDuration } from './i18n.js';
import { $, el, setupPanel, panelIsOpen, closePanel } from './ui.js';
import { icon } from './sketch.js';
import { syncStage, setWorldSize, applyPhase } from './stage.js';
import { setupOwner, renderOwner, pollOwner, ownerDock, ownerLabels } from './owner.js';
import { setupResident, renderResident, showWelcome, residentDock, residentLabels } from './resident.js';
import { setupLook } from './look.js';

const islandId = location.pathname.split('/')[2];
let state = null;
let setUp = false;

applyI18n();
mountLangToggle($('lang-btn'));

function showLocked(titleKey, textKey) {
  $('world').hidden = true;
  $('locked').hidden = false;
  document.body.classList.remove('game');
  $('locked-title').textContent = t(titleKey);
  $('locked-text').textContent = t(textKey);
}

function buildDock(items) {
  const dock = $('dock');
  dock.replaceChildren();
  for (const item of items) {
    const b = el('button');
    b.type = 'button';
    b.dataset.open = item.name;
    b.setAttribute('aria-expanded', 'false');
    b.innerHTML = icon(item.icon);
    b.setAttribute('aria-label', item.label);
    b.title = item.label;
    // Phones show a short label when the full one would not fit.
    const short = t(`dock.${item.name}.short`);
    b.append(el('span', 'dock-label', item.label),
      el('span', 'dock-short', short === `dock.${item.name}.short` ? item.label : short));
    if (item.badge) {
      const badge = el('span', 'badge dot');
      badge.id = item.badge;
      badge.hidden = true;
      b.append(badge);
    }
    // Tapping the open panel's button again closes it.
    b.addEventListener('click', () => (panelIsOpen(item.name) ? closePanel() : item.onClick()));
    dock.append(b);
  }
}

// Clock chip: time of day (viewer's clock) + time until the island's new day.
function renderClock() {
  const phase = applyPhase();
  const chip = $('hud-clock');
  chip.innerHTML = icon(phase === 'night' || phase === 'dusk' ? 'moon' : 'sun');
  const left = state ? fmtDuration(new Date(state.day.endsAt) - Date.now()) : '';
  chip.append(el('span', '', t(`phase.${phase}`)));
  chip.title = state ? t('clock.title', { left }) : '';
  chip.setAttribute('aria-label', `${t(`phase.${phase}`)}. ${chip.title}`);
}

async function load() {
  try {
    state = await api(`/api/islands/${islandId}`, { islandId });
  } catch (err) {
    if (err.status === 404) showLocked('locked.notFound', 'locked.notFoundText');
    else if (err.status === 403 && getResidentToken(islandId)) {
      forgetIsland(islandId); // owner asked this resident to move out
      showLocked('locked.removed', 'locked.removedText');
    } else showLocked('locked.title', 'locked.text');
    return false;
  }

  const { island, role, me, residents } = state;
  $('locked').hidden = true;
  $('world').hidden = false;
  $('island-name').textContent = island.name;
  document.title = `${island.name} · Little Island`;
  $('role-badge').textContent = t(role === 'owner' ? 'role.owner' : 'role.resident');
  rememberIsland(island.id, island.name, role);
  setWorldSize(state.world);

  if (!setUp) {
    setUp = true;
    setupPanel();
    setupLook({ getState: () => state, islandId, reload: load });
    $('home-btn').innerHTML = icon('home');
    if (role === 'owner') {
      buildDock(ownerDock());
      setupOwner(islandId, load);
      $('hint').replaceChildren(el('span', '', t('hint.owner')));
    } else {
      buildDock(residentDock());
      setupResident(islandId, state, load);
      $('hint').replaceChildren(el('span', '', t('hint.resident')));
    }
  }

  syncStage(residents, me, role === 'owner' ? ownerLabels : residentLabels(me));
  if (role === 'owner') renderOwner(state);
  else renderResident(state);
  renderClock();

  if (role === 'resident' && !load.welcomed) {
    load.welcomed = true;
    showWelcome(state); // only on first load of this visit
  }
  return true;
}

renderClock();
if (await load()) {
  setInterval(() => {
    load();
    if (state?.role === 'owner') pollOwner();
  }, 10000);
  setInterval(renderClock, 60_000);
}
