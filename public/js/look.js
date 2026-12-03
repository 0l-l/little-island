// "Edit my look" panel, shared by residents and the owner (once moved in).
import { api } from './session.js';
import { mountMaker } from './maker.js';
import { t } from './i18n.js';
import { $, openPanel } from './ui.js';

let maker = null;
let ctx = null; // { getState, islandId, reload }

export function setupLook(c) {
  ctx = c;
  $('look-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('look-msg').textContent = '';
    try {
      await api(`/api/islands/${ctx.islandId}/avatar`, { method: 'POST', body: { avatar: maker.value().avatar }, islandId: ctx.islandId });
      $('look-msg').textContent = t('look.saved');
      await ctx.reload();
    } catch (err) {
      $('look-msg').textContent = err.message;
    }
  });
}

export function openLook() {
  const state = ctx.getState();
  const me = state.residents.find((r) => r.id === state.me);
  if (!me) return;
  if (!maker) maker = mountMaker($('look-maker'), { name: false, birthday: false, avatar: me.avatar });
  else maker.setAvatar(me.avatar);
  $('look-msg').textContent = '';
  openPanel('look', t('look.title'));
}
