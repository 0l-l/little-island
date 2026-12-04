// Birthday picker: month + day, no year, and it can be left empty.
// Value is "MM-DD" or '' (no birthday).
import { t, locale } from './i18n.js';

const pad = (n) => String(n).padStart(2, '0');
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];   // Feb 29 allowed

// Fills a container with two <select>s; returns { value(), set(v) }.
export function birthdayPicker(container, { id }) {
  container.classList.add('bday-pick');
  const month = document.createElement('select');
  month.id = id;
  month.setAttribute('aria-label', t('bday.month'));
  const day = document.createElement('select');
  day.setAttribute('aria-label', t('bday.day'));

  const monthName = (m) => new Date(Date.UTC(2000, m - 1, 1)).toLocaleDateString(locale(), { month: 'long', timeZone: 'UTC' });
  month.append(new Option(t('bday.noMonth'), ''));
  for (let m = 1; m <= 12; m++) month.append(new Option(monthName(m), pad(m)));

  function fillDays() {
    const keep = day.value;
    const max = month.value ? DAYS[Number(month.value) - 1] : 31;
    day.replaceChildren(new Option(t('bday.noDay'), ''));
    for (let d = 1; d <= max; d++) day.append(new Option(t('bday.dayN', { n: d }), pad(d)));
    if (keep && Number(keep) <= max) day.value = keep;
    day.disabled = !month.value;
  }
  month.addEventListener('change', () => { fillDays(); if (!month.value) day.value = ''; });
  fillDays();
  container.replaceChildren(month, day);

  return {
    // Both picked → "MM-DD"; nothing picked → ''; only a month → '' too (the server is fine with empty).
    value: () => (month.value && day.value ? `${month.value}-${day.value}` : ''),
    set(v) {
      const [m, d] = (v || '').split('-').slice(-2);
      month.value = v ? m : '';
      fillDays();
      day.value = v ? d : '';
    },
    elements: [month, day],
  };
}
