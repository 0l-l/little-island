// Today's question panel: shared by residents and the owner (who answers
// with their own avatar like everyone else). Answering earns a present's worth.
import { api } from './session.js';
import { t, fmtDuration } from './i18n.js';
import { $, confirmButton } from './ui.js';
import { openShares } from './shares.js';

let ctx;

export function setupTask(getCtx) {
  ctx = getCtx;
  $('task-shares').addEventListener('click', () => openShares().catch(() => {}));
  setupAsk();   // shown only to the owner, in renderTask()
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

// Owner: replace today's question. Today's answers are cleared (with a confirm).
function setupAsk() {
  const input = $('ask-text');
  const msg = $('ask-msg');
  const go = confirmButton(t('ask.send'), t('ask.sure'), async () => {
    const { islandId, reload } = ctx();
    msg.textContent = '';
    try {
      const res = await api(`/api/islands/${islandId}/question`, { method: 'POST', body: { body: input.value }, islandId });
      input.value = '';
      msg.textContent = t('ask.done', { n: res.cleared });
      await reload();
    } catch (err) {
      msg.textContent = err.message;
    }
    go.disabled = false;
    go.textContent = t('ask.send');
  });
  go.classList.remove('danger');
  go.classList.add('primary');
  $('ask-confirm').replaceChildren(go);
  $('ask-form').addEventListener('submit', (e) => e.preventDefault());
}

export function renderTask() {
  const { task, rules, day, role } = ctx().state;
  if (role === 'owner') {
    $('ask-form').hidden = false;
    $('ask-text').maxLength = rules.questionMaxLength;
    $('ask-text').placeholder = t('ask.placeholder');
  }
  if (!task) {          // the owner has not made an avatar yet: only the tools show
    $('task-prompt').textContent = '';
    $('task-form').hidden = true;
    $('task-done').hidden = true;
    $('badge-task').hidden = true;
    return;
  }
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
