// Home: create an island (this device becomes its owner) and list islands on this device.
import { api, setOwnerToken, rememberIsland, listIslands } from './session.js';
import { t, applyI18n, mountLangToggle } from './i18n.js';

applyI18n();
mountLangToggle(document.getElementById('lang-btn'));

const form = document.getElementById('create-form');
const nameInput = document.getElementById('island-name');
const errorEl = document.getElementById('error');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.textContent = '';
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    // The island's day ends at midnight in the owner's time zone.
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { island, ownerToken } = await api('/api/islands', { method: 'POST', body: { name: nameInput.value, timeZone } });
    setOwnerToken(island.id, ownerToken);
    rememberIsland(island.id, island.name, 'owner');
    location.href = `/i/${island.id}`;
  } catch (err) {
    errorEl.textContent = err.message;
    button.disabled = false;
  }
});

const islands = listIslands();
if (islands.length) {
  document.getElementById('my-islands').hidden = false;
  const list = document.getElementById('island-list');
  for (const i of islands) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `/i/${i.id}`;
    a.textContent = i.name;
    const tag = document.createElement('span');
    tag.className = 'role-badge';
    tag.textContent = t(i.role === 'owner' ? 'role.owner' : 'role.resident');
    li.append(a, tag);
    list.append(li);
  }
}
