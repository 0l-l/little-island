// Avatar maker: nickname (+ optional birthday, no year) and a tabbed look editor with live preview.
// Style options show a tiny avatar wearing that option, so they are easy to tell apart.
// Used on /join, by the owner moving in, and by anyone editing their look later.
import { avatarSvg } from './avatar.js';
import { AVATAR_OPTIONS, AVATAR_DEFAULT, normalizeAvatar, randomAvatar } from './avatar-options.js';
import { t } from './i18n.js';
import { icon } from './sketch.js';
import { birthdayPicker } from './bday-input.js';

let makerCount = 0;

// Tabs → which option groups they hold, and how to show each option.
const TABS = [
  { id: 'face',   groups: [['skin', 'color'], ['eyes', 'style']] },
  { id: 'hair',   groups: [['hair', 'style'], ['hairColor', 'color']] },
  { id: 'outfit', groups: [['body', 'color'], ['pattern', 'style']] },
  { id: 'extras', groups: [['hat', 'style'], ['acc', 'style']] },
];
const COLOR_VAR = { skin: 'skin', hairColor: 'hair', body: 'body' };

export function mountMaker(container, { name = true, birthday = true, avatar = null } = {}) {
  const n = ++makerCount;
  let choice = normalizeAvatar(avatar || randomStart());

  container.innerHTML = `
    <div class="maker">
      <div class="maker-side">
        <div class="preview big"></div>
        <button type="button" class="chip dice"></button>
      </div>
      <div class="maker-main">
        ${name ? `<label for="nickname-${n}" style="margin-top:0"></label>
        <input id="nickname-${n}" class="nickname" type="text" maxlength="16" required />` : ''}
        ${birthday ? `<label for="birthday-${n}" class="bday-label"></label>
        <div class="birthday-box"></div>` : ''}
        <div class="tabs" role="tablist"></div>
        <div class="tab-panels"></div>
      </div>
    </div>`;

  const $q = (sel) => container.querySelector(sel);
  if (name) {
    $q(`label[for="nickname-${n}"]`).textContent = t('maker.nickname');
    $q('.nickname').placeholder = t('maker.nicknamePlaceholder');
  }
  let bday = null;   // optional month + day, no year
  if (birthday) {
    $q('.bday-label').textContent = t('maker.birthday');
    bday = birthdayPicker($q('.birthday-box'), { id: `birthday-${n}` });
  }
  const dice = $q('.dice');
  dice.innerHTML = icon('dice');
  dice.append(document.createTextNode(t('maker.random')));

  const preview = $q('.preview');
  const tabsEl = $q('.tabs');
  const panelsEl = $q('.tab-panels');
  const groupEls = []; // re-render hooks

  function optionButton(key, value, kind) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.value = value;
    b.setAttribute('aria-label', t(`opt.${key}.${value}`));
    b.title = t(`opt.${key}.${value}`);
    if (kind === 'color') {
      b.className = 'swatch';
      b.style.background = `var(--${COLOR_VAR[key]}-${value})`;
    } else {
      // Face, hair and extras zoom in on the head so small details are easy to see.
      const head = key !== 'pattern';
      b.className = head ? 'opt head' : 'opt';
      b.innerHTML = avatarSvg({ ...choice, [key]: value }, null, { view: head ? 'head' : 'full' });
      const label = document.createElement('span');
      label.textContent = t(`opt.${key}.${value}`);
      b.append(label);
    }
    b.addEventListener('click', () => {
      choice[key] = value;
      render();
    });
    return b;
  }

  function renderGroup(g) {
    g.list.replaceChildren(...AVATAR_OPTIONS[g.key].map((v) => optionButton(g.key, v, g.kind)));
    for (const b of g.list.children) b.setAttribute('aria-pressed', String(b.dataset.value === choice[g.key]));
  }

  function render() {
    preview.innerHTML = avatarSvg(choice);
    // Style thumbnails show the current look, so redraw them when anything changes.
    groupEls.forEach(renderGroup);
  }

  TABS.forEach((tab, i) => {
    const tb = document.createElement('button');
    tb.type = 'button';
    tb.className = 'tab';
    tb.id = `tab-${n}-${tab.id}`;
    tb.setAttribute('role', 'tab');
    tb.setAttribute('aria-controls', `panel-${n}-${tab.id}`);
    tb.textContent = t(`maker.tab.${tab.id}`);
    const panel = document.createElement('div');
    panel.className = 'tab-panel';
    panel.id = `panel-${n}-${tab.id}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tb.id);
    for (const [key, kind] of tab.groups) {
      const label = document.createElement('p');
      label.className = 'group-label';
      label.textContent = t(`maker.group.${key}`);
      const list = document.createElement('div');
      list.className = kind === 'color' ? 'swatches' : 'opts';
      panel.append(label, list);
      groupEls.push({ key, kind, list });
    }
    const select = () => {
      for (const x of tabsEl.children) x.setAttribute('aria-selected', String(x === tb));
      for (const p of panelsEl.children) p.hidden = p !== panel;
    };
    tb.addEventListener('click', select);
    tabsEl.append(tb);
    panelsEl.append(panel);
    if (i === 0) setTimeout(select);
  });

  dice.addEventListener('click', () => {
    choice = randomAvatar();
    render();
  });
  render();

  return {
    value: () => ({
      nickname: $q('.nickname')?.value,
      birthday: bday ? bday.value() : undefined,
      avatar: { ...choice },
    }),
    setAvatar(a) {
      choice = normalizeAvatar(a);
      render();
    },
  };
}

// New residents start from a friendly random look (no hat/accessory clutter).
function randomStart() {
  const a = randomAvatar();
  return { ...AVATAR_DEFAULT, skin: a.skin, hair: a.hair === 'none' ? 'short' : a.hair, hairColor: a.hairColor, body: a.body, eyes: 'dot' };
}
