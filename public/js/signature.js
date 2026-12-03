// A small drawing pad for a handwritten signature (mouse, finger or pen).
// Exports a transparent PNG data URL, or null if nothing was drawn.
import { t } from './i18n.js';

export function mountSignaturePad(container, { existing = null } = {}) {
  container.innerHTML = `
    <div class="sig-pad">
      <canvas width="720" height="240"></canvas>
      <span class="sig-hint"></span>
    </div>
    <button type="button" class="chip sig-clear"></button>`;
  const canvas = container.querySelector('canvas');
  const hint = container.querySelector('.sig-hint');
  const clear = container.querySelector('.sig-clear');
  hint.textContent = t('sig.hint');
  clear.textContent = t('sig.clear');
  canvas.setAttribute('aria-label', t('sig.aria'));
  canvas.setAttribute('role', 'img');

  const ctx = canvas.getContext('2d');
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#4b4640';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  let drawn = false;
  let last = null;

  if (existing) {
    const img = new Image();
    img.onload = () => { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); drawn = true; hint.hidden = true; };
    img.src = existing;
  }

  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height, p: e.pressure || 0.5 };
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    last = point(e);
    hint.hidden = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    const p = point(e);
    // Pencil feel: width follows speed a little, with a faint second stroke.
    const speed = Math.hypot(p.x - last.x, p.y - last.y);
    ctx.lineWidth = Math.max(2.5, 6 - speed * 0.08);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(last.x + 1.5, last.y + 1);
    ctx.lineTo(p.x + 1.5, p.y + 1);
    ctx.stroke();
    last = p;
    drawn = true;
  });
  const end = () => { last = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', end);

  clear.addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawn = false;
    hint.hidden = false;
  });

  return {
    value: () => (drawn ? canvas.toDataURL('image/png') : null),
  };
}
