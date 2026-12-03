// Small DOM helpers shared by the island page modules.

export const $ = (id) => document.getElementById(id);

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text; // user text is always set as text, never HTML
  return node;
}

export { fmtTime } from './i18n.js';

export function moodLevel(mood) {
  return mood >= 60 ? 'high' : mood >= 30 ? 'mid' : 'low';
}

// Hand-drawn meter: label, pencil-shaded bar, "70 / 100".
// kind 'mood' colors by level; 'energy' uses the energy color.
export function meterEl(value, max = 100, { label = '', kind = 'mood' } = {}) {
  const wrap = el('div', `meter-row ${kind}`);
  const level = kind === 'mood' ? moodLevel(value) : kind;
  const bar = el('div', `meter ${level}`);
  bar.setAttribute('role', 'meter');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(max));
  bar.setAttribute('aria-valuenow', String(value));
  bar.setAttribute('aria-label', label);
  const fill = el('div', 'meter-fill');
  fill.style.width = `${(value / max) * 100}%`;
  bar.append(fill);
  if (label) wrap.append(el('span', 'meter-label', label));
  wrap.append(bar, el('span', 'meter-value', `${value} / ${max}`));
  return wrap;
}

// ---------- Slide-out panel ----------
// One panel at a time. Each feature is a <section data-panel="..."> inside #panel.
let openName = null;
let onCloseFn = null;

export function openPanel(name, title, { onClose } = {}) {
  const panel = $('panel');
  for (const sec of panel.querySelectorAll('[data-panel]')) sec.hidden = sec.dataset.panel !== name;
  $('panel-title').textContent = title;
  panel.hidden = false;
  $('panel-backdrop').hidden = false;
  requestAnimationFrame(() => panel.classList.add('open'));
  for (const b of document.querySelectorAll('.dock button')) {
    b.setAttribute('aria-expanded', String(b.dataset.open === name));
  }
  openName = name;
  onCloseFn = onClose || null;
  panel.querySelector('.panel-body').scrollTop = 0;
}

export function closePanel() {
  const panel = $('panel');
  panel.classList.remove('open');
  $('panel-backdrop').hidden = true;
  setTimeout(() => { if (!panel.classList.contains('open')) panel.hidden = true; }, 250);
  for (const b of document.querySelectorAll('.dock button')) b.setAttribute('aria-expanded', 'false');
  openName = null;
  onCloseFn?.();
  onCloseFn = null;
}

export const panelIsOpen = (name) => openName === name;

export function setupPanel() {
  $('panel-close').addEventListener('click', closePanel);
  $('panel-backdrop').addEventListener('click', closePanel);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && openName && closePanel());
}

// Two-tap confirm instead of a blocking dialog.
export function confirmButton(label, confirmLabel, onConfirm) {
  const b = el('button', 'chip danger', label);
  b.type = 'button';
  let armed = false;
  b.addEventListener('click', async () => {
    if (!armed) {
      armed = true;
      b.textContent = confirmLabel;
      setTimeout(() => { armed = false; b.textContent = label; }, 3000);
      return;
    }
    b.disabled = true;
    try { await onConfirm(); } catch (err) { b.textContent = err.message; }
  });
  return b;
}

export const HEART_SVG = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"
        fill="var(--accent)" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round"/>
</svg>`;
