// Copy-to-clipboard button with an icon. Shared by owner and resident views.
import { t } from './i18n.js';

const COPY_ICON = `
<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
     stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="9" y="9" width="11" height="11" rx="2.5"/>
  <path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/>
</svg>`;

const CHECK_ICON = `
<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
     stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M5 12.5l4.5 4.5L19 7.5"/>
</svg>`;

// navigator.clipboard only works on https or localhost; fall back for http://<LAN IP>.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

// Render (or re-render) a copy button. Pass an existing <button> to reuse it.
export function copyButton(text, label = t('copy'), { className = 'chip', button } = {}) {
  const b = button || document.createElement('button');
  b.type = 'button';
  b.classList.add('copy', ...className.split(' '));
  b.disabled = !text;
  b.innerHTML = `${COPY_ICON}<span></span>`;
  b.querySelector('span').textContent = label;
  b.setAttribute('aria-label', label);

  let timer;
  b.onclick = async () => {
    const ok = await copyText(text);
    b.innerHTML = `${ok ? CHECK_ICON : COPY_ICON}<span></span>`;
    b.querySelector('span').textContent = ok ? t('copied') : t('copyFailed');
    b.classList.toggle('copied', ok);
    clearTimeout(timer);
    timer = setTimeout(() => copyButton(text, label, { className, button: b }), 2000);
  };
  return b;
}
