// Today's question panel: shared by residents and the owner (who answers
// with their own avatar like everyone else). Answering earns a present's worth.
import { api } from './session.js';
import { t, fmtDuration } from './i18n.js';
import { $ } from './ui.js';
import { openShares } from './shares.js';

let ctx;

export function setupTask(getCtx) {
  ctx = getCtx;
  $('task-shares').addEventListener('click', () => openShares().catch(() => {}));
  $('task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { islandId, reload } = ctx();
    $('task-error').textContent = '';
    try {
      await api(`/api/islands/${islandId}/task`, { method: 'POST', body: { body: $('task-text').value }, islandId });
      $('task-text').value = '';
      await reload();
    } catch (err) {
      $('task-error').textContent = err.message;
    }
  });
}

export function renderTask() {
  const { task, rules, day, role } = ctx().state;
  if (!task) return;   // the owner has not made an avatar yet
  $('task-prompt').textContent = task.prompt[t.lang()];
  $('task-reset').textContent = t('task.reset', { time: fmtDuration(new Date(day.endsAt) - Date.now()) });
  const answered = !!task.answer;
  $('task-form').hidden = answered;
  $('task-done').hidden = !answered;
  if (answered) {
    $('task-answer').textContent = task.answer.body;
    $('task-thanks').textContent = role === 'owner'
      ? t('task.thanksOwner', { coins: rules.taskGiftCoins })
      : t('task.thanks', { coins: rules.taskReward });
  } else {
    $('task-text').maxLength = rules.taskMaxLength;
    $('task-text').placeholder = t('task.placeholder');
  }
  $('task-wallet-note').textContent = `${t('task.public')} ${t('present.taskNote', { coins: rules.taskGiftCoins })}`;
  $('badge-task').hidden = answered;
  $('badge-task').textContent = '1';
}
