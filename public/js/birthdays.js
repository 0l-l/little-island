// Birthdays: everyone on the island can see the list, get reminders for the
// coming days, see a banner on the day, and edit their own birthday.
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { t, fmtBirthday } from './i18n.js';
import { $, el } from './ui.js';
import { icon } from './sketch.js';

let ctx = null; // { state, islandId, reload, onGift }

const ageTurning = (birthday, daysTo) => {
  const [y, m, d] = birthday.split('-').map(Number);
  const now = new Date();
  const next = new Date(now.getFullYear(), m - 1, d);
  let age = now.getFullYear() - y;
  if (daysTo > 0 && next < now) age += 1;   // next birthday is next calendar year
  return age;
};

// Residents with a birthday within the reminder window, soonest first.
export function upcoming(state) {
  const days = state.rules.birthdayRemindDays;
  return state.residents
    .filter((r) => r.birthday && r.daysToBirthday <= days)
    .sort((a, b) => a.daysToBirthday - b.daysToBirthday);
}

export function renderBirthdayBanner(c) {
  ctx = c;
  const today = c.state.residents.filter((r) => r.daysToBirthday === 0);
  const banner = $('bday-banner');
  banner.hidden = !today.length;
  if (!today.length) return;
  const names = today.map((r) => (r.id === c.state.me ? t('you') : r.nickname)).join(t('listSep'));
  banner.replaceChildren();
  const cake = el('span', 'cake');
  cake.innerHTML = icon('cake');
  banner.append(cake, el('span', '', t('bday.banner', { names })));
  const canGift = c.state.role === 'owner' && c.state.buildings.some((b) => b.kind === 'gifts')
    && today.some((r) => !r.is_owner);
  if (canGift) {
    const b = el('button', 'chip primary', t('bday.sendGift'));
    b.type = 'button';
    b.addEventListener('click', () => c.onGift());
    banner.append(b);
  }
}

export function renderBirthdays(c) {
  ctx = c;
  const { state } = c;
  const list = $('bday-list');
  list.replaceChildren();
  const people = state.residents.filter((r) => r.birthday)
    .sort((a, b) => a.daysToBirthday - b.daysToBirthday);
  if (!people.length) list.append(el('li', 'muted', t('bday.none')));
  for (const r of people) {
    const li = el('li', `bday-row ${r.daysToBirthday <= state.rules.birthdayRemindDays ? 'soon' : ''}`);
    const pic = el('div', 'mini');
    pic.innerHTML = avatarSvg(r.avatar, r.mood, { worn: r.worn });
    const info = el('div', 'grow');
    const name = r.id === state.me ? `${r.nickname} (${t('you')})` : r.nickname;
    info.append(el('strong', '', name),
      el('span', 'muted small', `${fmtBirthday(r.birthday)} · ${t('bday.turns', { n: ageTurning(r.birthday, r.daysToBirthday) })}`));
    const when = el('span', `bday-tag ${r.daysToBirthday <= state.rules.birthdayRemindDays ? 'near' : ''}`,
      r.daysToBirthday === 0 ? t('bday.today') : r.daysToBirthday === 1 ? t('bday.tomorrow') : t('bday.inDays', { n: r.daysToBirthday }));
    li.append(pic, info, when);
    list.append(li);
  }

  // Edit my own birthday (resident, or owner who has moved in).
  const me = state.residents.find((r) => r.id === state.me);
  $('bday-form').hidden = !me;
  if (me && document.activeElement !== $('my-birthday')) $('my-birthday').value = me.birthday || '';
}

export function setupBirthdays(c) {
  ctx = c;
  $('my-birthday').max = new Date().toISOString().slice(0, 10);
  $('bday-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('bday-msg').textContent = '';
    try {
      await api(`/api/islands/${ctx.islandId}/birthday`, {
        method: 'POST', body: { birthday: $('my-birthday').value }, islandId: ctx.islandId,
      });
      $('bday-msg').textContent = t('bday.saved');
      await ctx.reload();
    } catch (err) {
      $('bday-msg').textContent = err.message;
    }
  });
}

export function birthdayBadge(state) {
  return upcoming(state).length;
}
