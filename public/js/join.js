// /join/:code
//   unused invite → make an avatar and move in (first visit)
//   used invite   → it is that resident's personal return link; works on any device
import { api, getOwnerToken, getResidentToken, setResidentToken, rememberIsland } from './session.js';
import { mountMaker } from './maker.js';
import { avatarSvg } from './avatar.js';
import { t, applyI18n, mountLangToggle } from './i18n.js';
import { mountSignaturePad } from './signature.js';

applyI18n();
mountLangToggle(document.getElementById('lang-btn'));

const code = location.pathname.split('/')[2];
const $ = (id) => document.getElementById(id);

function show(id) {
  for (const s of ['status', 'return-card', 'join-card']) $(s).hidden = s !== id;
}

function status(title, text, link) {
  show('status');
  $('status-title').textContent = title;
  $('status-text').textContent = text || '';
  if (link) {
    $('status-link').hidden = false;
    $('status-link').href = link.href;
    $('status-link').textContent = link.label;
  }
}

function enter(res, islandName) {
  setResidentToken(res.islandId, res.residentToken);
  rememberIsland(res.islandId, islandName, 'resident');
  location.replace(`/i/${res.islandId}`);
}

try {
  const { state, island, resident, messageMaxLength } = await api(`/api/invites/${code}`);

  if (getOwnerToken(island.id)) {
    status(t('join.ownIsland'), t('join.ownIslandText'), { href: `/i/${island.id}`, label: t('join.backToMine') });
  } else if (getResidentToken(island.id)) {
    location.replace(`/i/${island.id}`); // this device already lives there
  } else if (state === 'used') {
    show('return-card');
    $('return-title').textContent = t('join.welcomeBack', { name: resident.nickname });
    $('return-text').textContent = t('join.returnText', { island: island.name });
    $('return-avatar').innerHTML = avatarSvg(resident.avatar, resident.mood);
    document.title = `${island.name} · Little Island`;
    $('return-btn').addEventListener('click', async (e) => {
      e.target.disabled = true;
      try {
        enter(await api(`/api/invites/${code}/resume`, { method: 'POST' }), island.name);
      } catch (err) {
        $('return-error').textContent = err.message;
        e.target.disabled = false;
      }
    });
  } else {
    show('join-card');
    $('join-title').textContent = t('join.invited', { island: island.name });
    document.title = `${island.name} · Little Island`;
    const maker = mountMaker($('maker'), { birthday: true });
    $('join-sign-intro').textContent = t('join.signIntro', { island: island.name });
    const msg = $('join-message');
    if (messageMaxLength) msg.maxLength = messageMaxLength;
    const count = () => ($('join-count').textContent = `${msg.value.length} / ${msg.maxLength}`);
    msg.addEventListener('input', count);
    count();
    const pad = mountSignaturePad($('join-pad'));
    $('join-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = e.target.querySelector('button[type="submit"]');
      $('join-error').textContent = '';
      button.disabled = true;
      try {
        const body = { ...maker.value(), message: msg.value, signature: pad.value() };
        enter(await api(`/api/invites/${code}/accept`, { method: 'POST', body }), island.name);
      } catch (err) {
        $('join-error').textContent = err.message;
        button.disabled = false;
      }
    });
  }
} catch (err) {
  status(t('join.dead'), err.message, { href: '/', label: t('backHome') });
}
