// Buildings: hand-drawn art, placement on the map (drag to move in edit mode),
// and each building's own panel.
import { api } from './session.js';
import { avatarSvg } from './avatar.js';
import { t, fmtTime } from './i18n.js';
import { $, el, meterEl, openPanel } from './ui.js';
import { placeAt, onSand, worldSize } from './stage.js';
import { openShares } from './shares.js';
import { openVisit } from './presents.js';

const box = $('island-box');
const lights = $('lights');
const els = new Map(); // kind -> { node, glow }
let ctx = null;        // { state, islandId, reload }
let editing = false;

const line = 'stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';

// ---------- Art (viewBox 0 0 120 110; ground line at y≈104) ----------
function gardenPlants(water, goal) {
  const stage = water >= goal ? 3 : water >= goal * 0.66 ? 2 : water >= goal * 0.33 ? 1 : 0;
  const xs = [26, 42, 58, 74, 90];
  return xs.map((x, i) => {
    const y = 92 + (i % 2) * 4;
    if (stage === 0) return `<path d="M${x},${y} q-3,-6 0,-8 M${x},${y} q3,-5 0,-7" fill="none" stroke="var(--grass-dark)" stroke-width="2"/>`;
    const stem = `<path d="M${x},${y} V${y - 10 - stage * 6}" stroke="var(--grass-dark)" stroke-width="2.4"/>
      <path d="M${x},${y - 6} q-7,-2 -8,-8 q6,0 8,6 M${x},${y - 9} q7,-2 8,-8 q-6,0 -8,6" fill="var(--grass)" ${line} stroke-width="1.2"/>`;
    if (stage === 1) return stem;
    const top = y - 10 - stage * 6;
    if (stage === 2) return stem + `<ellipse cx="${x}" cy="${top}" rx="3.5" ry="5" fill="var(--grass)" ${line} stroke-width="1.2"/>`;
    const c = ['--body-rose', '--body-butter', '--body-lilac', '--accent', '--paper'][i];
    let f = '';
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      f += `<circle cx="${(x + Math.cos(a) * 5).toFixed(1)}" cy="${(top + Math.sin(a) * 5).toFixed(1)}" r="4" fill="var(${c})" stroke="var(--ink)" stroke-width="0.9"/>`;
    }
    return stem + f + `<circle cx="${x}" cy="${top}" r="3" fill="var(--body-butter)" stroke="var(--ink)" stroke-width="0.9"/>`;
  }).join('');
}

export function buildingArt(kind, state = {}, garden = { goal: 6 }) {
  const shadow = '<ellipse cx="60" cy="105" rx="50" ry="5" fill="var(--ink)" opacity="0.13"/>';
  const art = {
    board: `
      <path d="M30 104 V48 M90 104 V48" ${line} stroke-width="5" stroke="var(--trunk)"/>
      <path d="M30 104 V48 M90 104 V48" fill="none" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2 8"/>
      <path d="M18 34 L60 18 L102 34 Z" fill="var(--accent)" ${line}/>
      <rect x="22" y="34" width="76" height="46" rx="3" fill="var(--board)" ${line}/>
      <rect x="30" y="41" width="22" height="17" fill="var(--paper)" ${line} stroke-width="1.3" transform="rotate(-4 41 49)"/>
      <rect x="58" y="40" width="30" height="14" fill="var(--body-butter)" ${line} stroke-width="1.3" transform="rotate(3 73 47)"/>
      <rect x="44" y="60" width="28" height="15" fill="var(--body-sky)" ${line} stroke-width="1.3" transform="rotate(-2 58 67)"/>
      <circle cx="41" cy="42" r="1.8" fill="var(--danger)"/><circle cx="73" cy="41" r="1.8" fill="var(--danger)"/><circle cx="58" cy="61" r="1.8" fill="var(--danger)"/>`,
    cafe: `
      <rect x="20" y="46" width="80" height="58" fill="var(--cafe-wall)" ${line}/>
      <path d="M12 48 L60 14 L108 48 Z" fill="var(--trunk)" ${line}/>
      <path d="M16 48 h88 v10 q-5.5,6 -11,0 q-5.5,6 -11,0 q-5.5,6 -11,0 q-5.5,6 -11,0 q-5.5,6 -11,0 q-5.5,6 -11,0 q-5.5,6 -11,0 q-5.5,6 -11,0 Z" fill="var(--paper)" ${line}/>
      <path d="M27 48 v10 M49 48 v10 M71 48 v10 M93 48 v10" stroke="var(--accent)" stroke-width="9"/>
      <rect class="window" x="28" y="66" width="22" height="18" rx="2" fill="var(--window)" ${line}/>
      <path d="M39 66 v18 M28 75 h22" ${line} stroke-width="1.2"/>
      <rect x="62" y="68" width="22" height="36" rx="2" fill="var(--trunk)" ${line}/>
      <circle cx="79" cy="87" r="1.6" fill="var(--ink)"/>
      <circle cx="60" cy="31" r="9" fill="var(--paper)" ${line} stroke-width="1.5"/>
      <path d="M55 29 h9 v4 a4.5,4.5 0 0 1 -9,0 Z M64 30 a2,2 0 0 1 0,3" fill="var(--trunk)" ${line} stroke-width="1.2"/>`,
    gifts: `
      <rect x="22" y="48" width="76" height="56" fill="var(--gift-wall)" ${line}/>
      <path d="M14 50 Q60 6 106 50 Z" fill="var(--body-lilac)" ${line}/>
      <rect class="window" x="30" y="62" width="24" height="20" rx="10" fill="var(--window)" ${line}/>
      <path d="M42 62 v20" ${line} stroke-width="1.2"/>
      <rect x="64" y="66" width="22" height="38" rx="11" fill="var(--accent)" ${line}/>
      <circle cx="69" cy="86" r="1.6" fill="var(--ink)"/>
      <rect x="47" y="24" width="26" height="20" rx="2" fill="var(--body-butter)" ${line}/>
      <path d="M60 24 v20 M47 33 h26" stroke="var(--danger)" stroke-width="3.5"/>
      <path d="M60 24 c-8,-10 -15,-3 -9,1 c4,2 9,-1 9,-1 c0,0 5,3 9,1 c6,-4 -1,-11 -9,-1 Z" fill="var(--danger)" ${line} stroke-width="1.3"/>`,
    garden: `
      <ellipse cx="58" cy="94" rx="46" ry="12" fill="var(--soil)" ${line}/>
      ${gardenPlants(state.water || 0, garden.goal)}
      <path d="M8 100 V82 M20 104 V86 M100 104 V86 M112 100 V82" ${line} stroke="var(--trunk)" stroke-width="4"/>
      <path d="M8 88 Q60 72 112 88" fill="none" ${line} stroke="var(--trunk)" stroke-width="3"/>`,
  };
  return `<svg viewBox="0 0 120 110" aria-hidden="true">${shadow}<g filter="url(#li-sketch)">${art[kind]}</g></svg>`;
}

// ---------- On the map ----------
// Today's question still waiting for me? (An owner without an avatar has none.)
const todo = () => !!ctx.state.task && !ctx.state.task.answer;

function nameFor(kind, state) {
  if (kind === 'garden') {
    const goal = ctx.state.garden.goal;
    const w = state.water || 0;
    return w >= goal ? t('bld.garden.ready') : `${t('bld.garden')} · ${w}/${goal}`;
  }
  if (kind === 'board') return todo() ? t('bld.board.todo') : t('bld.board');
  return t(`bld.${kind}`);
}

export function renderBuildings(c, onTap) {
  ctx = c;
  const kinds = new Set(c.state.buildings.map((b) => b.kind));
  for (const [kind, entry] of els) {
    if (!kinds.has(kind)) { entry.node.remove(); entry.glow.remove(); els.delete(kind); }
  }
  for (const b of c.state.buildings) {
    let entry = els.get(b.kind);
    if (!entry) {
      const node = el('button', `bldg bldg-${b.kind}`);
      node.type = 'button';
      node.dataset.kind = b.kind;
      node.append(el('span', 'art'), el('span', 'name'));
      node.addEventListener('click', () => { if (!editing) onTap(b.kind); });
      enableDrag(node);
      const glow = el('span', 'light');
      box.append(node);
      lights.append(glow);
      entry = { node, glow, stateKey: '' };
      els.set(b.kind, entry);
    }
    const key = JSON.stringify(b.state);
    if (entry.stateKey !== key) {
      entry.node.querySelector('.art').innerHTML = buildingArt(b.kind, b.state, c.state.garden);
      entry.stateKey = key;
    }
    entry.node.querySelector('.name').textContent = nameFor(b.kind, b.state);
    entry.node.classList.toggle('has-todo', b.kind === 'board' && todo());
    entry.node.setAttribute('aria-label', t(`bld.${b.kind}.aria`));
    if (!entry.node.classList.contains('moving')) {
      placeAt(entry.node, b);
      placeAt(entry.glow, b);
    }
    entry.glow.hidden = b.kind === 'garden' || b.kind === 'board';
  }
}

// ---------- Edit mode: drag buildings ----------
export function setEditMode(on) {
  editing = on;
  document.body.classList.toggle('editing-buildings', on);
  for (const { node } of els.values()) node.classList.toggle('editing', on);
}
export const isEditing = () => editing;

function enableDrag(node) {
  let d = null;
  node.addEventListener('pointerdown', (e) => {
    if (!editing) return;
    e.stopPropagation();
    try { node.setPointerCapture(e.pointerId); } catch {}
    d = { id: e.pointerId, x: e.clientX, y: e.clientY, left: parseFloat(node.style.left), top: parseFloat(node.style.top) };
    node.classList.add('moving');
  });
  node.addEventListener('pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    const { w, h } = worldSize();
    const x = d.left + ((e.clientX - d.x) / w) * 100;
    const y = d.top + ((e.clientY - d.y) / h) * 100;
    node.classList.toggle('blocked', !onSand(x, y));
    if (onSand(x, y)) {
      placeAt(node, { x, y });
      placeAt(els.get(node.dataset.kind).glow, { x, y });
    }
  });
  const end = async (e) => {
    if (!d || e.pointerId !== d.id) return;
    d = null;
    node.classList.remove('moving', 'blocked');
    const x = parseFloat(node.style.left), y = parseFloat(node.style.top);
    try {
      await api(`/api/islands/${ctx.islandId}/buildings/${node.dataset.kind}/move`, {
        method: 'POST', body: { x, y }, islandId: ctx.islandId,
      });
      await ctx.reload();
    } catch (err) {
      $('build-msg').textContent = err.message;
    }
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
}

// ---------- Building panels ----------
let openKind = null;
export const buildingPanelOpen = () => openKind;

export function openBuilding(kind) {
  openKind = kind;
  openPanel('building', t(`bld.${kind}`), { onClose: () => (openKind = null) });
  renderBuildingPanel();
}

export function renderBuildingPanel() {
  if (!openKind || !ctx) return;
  const body = $('building-body');
  body.replaceChildren();
  const b = ctx.state.buildings.find((x) => x.kind === openKind);
  if (!b) return;
  const pic = el('div', 'bldg-hero');
  pic.innerHTML = buildingArt(b.kind, b.state, ctx.state.garden);
  body.append(pic, el('p', 'muted', t(`bld.${b.kind}.about.${ctx.state.role}`)));
  PANELS[b.kind](body, b);
}

const friends = () => ctx.state.residents.filter((r) => !r.is_owner);
const isOwner = () => ctx.state.role === 'owner';

async function act(path, body, msgEl, okText) {
  msgEl.textContent = '';
  try {
    await api(`/api/islands/${ctx.islandId}${path}`, { method: 'POST', body, islandId: ctx.islandId });
    await ctx.reload();
    $('building-msg').textContent = okText;
  } catch (err) {
    $('building-msg').textContent = err.message;
  }
}

function personRow(r, extra) {
  const li = el('li', 'resident-row');
  const top = el('div', 'resident-row-top');
  const pic = el('div', 'mini');
  pic.innerHTML = avatarSvg(r.avatar, r.mood, { worn: r.worn });
  const info = el('div', 'grow');
  info.append(el('strong', '', r.nickname), meterEl(r.mood, ctx.state.rules.moodMax, { label: t('mood') }));
  top.append(pic, info);
  li.append(top);
  if (extra) li.append(extra);
  return li;
}

function emptyFriends(list) {
  if (!friends().length) list.append(el('li', 'muted', t('noFriendsYet')));
}

const PANELS = {
  board(body) {
    // "Today's topic" (the board building): today's question and everyone's answers.
    const shares = el('div', 'share-topic paper');
    shares.append(el('span', 'share-topic-label', t('shares.todayTopic')));
    shares.append(el('p', 'share-topic-q', ctx.state.todayTopic[t.lang()]));
    if (todo()) {
      // Not answered yet: say so, and go straight to the question.
      shares.append(el('p', 'share-todo', t('board.todo')));
      const go = el('button', 'btn', t('shares.answerToo'));
      go.type = 'button';
      go.onclick = () => openPanel('task', t('task.title'));
      shares.append(go);
    }
    // Answers open up after you answer; past days are in there too (calendar).
    const open = el('button', todo() ? 'btn secondary' : 'btn', todo() ? t('board.pastDays') : t('board.openShares'));
    open.type = 'button';
    open.onclick = () => openShares().catch(() => {});
    shares.append(open);
    body.append(shares);
    if (isOwner()) {
      const form = el('form', 'stack');
      const area = el('textarea');
      area.rows = 3;
      area.maxLength = ctx.state.rules.noticeMaxLength;
      area.placeholder = t('board.placeholder');
      area.setAttribute('aria-label', t('board.placeholder'));
      const btn = el('button', 'btn', t('board.post'));
      btn.type = 'submit';
      form.append(area, btn);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await act('/notices', { body: area.value }, $('building-msg'), t('board.posted'));
      });
      body.append(form);
    }
    body.append(el('h3', '', t('board.recent')));
    const list = el('ul', 'list');
    if (!ctx.state.notices.length) list.append(el('li', 'muted', t('board.empty')));
    for (const n of ctx.state.notices) {
      const li = el('li', 'letter');
      li.append(el('p', 'letter-body', n.body), el('span', 'muted small', fmtTime(n.at)));
      list.append(li);
    }
    body.append(list);
  },

  cafe(body) {
    const { cafe } = ctx.state;
    if (!isOwner()) return receivedList(body, 'drink');
    body.append(el('p', 'note', t('cafe.price', { cost: cafe.cost, mood: cafe.mood, coins: ctx.state.coins })));
    const list = el('ul', 'list');
    emptyFriends(list);
    for (const r of friends()) {
      const row = el('div', 'actions');
      if (r.drinkToday) row.append(el('span', 'muted small', t('cafe.hadOne')));
      else {
        for (const item of cafe.drinks) {
          const b = el('button', 'chip', t(`drink.${item}`));
          b.type = 'button';
          b.disabled = r.mood >= ctx.state.rules.moodMax || ctx.state.coins < cafe.cost;
          b.addEventListener('click', () =>
            act(`/residents/${r.id}/drink`, { item }, $('building-msg'), t('cafe.done', { name: r.nickname, drink: t(`drink.${item}`) })));
          row.append(b);
        }
      }
      list.append(personRow(r, row));
    }
    body.append(list);
  },

  // Gift shop: the same for everyone (owner too): wearable presents to buy
  // with your own coins and give to someone. Pick a person, then try things on them.
  gifts(body) {
    const { state } = ctx;
    if (!state.me) {   // the owner hasn't made their own avatar yet
      body.append(el('p', 'note', t('shop.needAvatar')));
      return;
    }
    body.append(el('p', 'note', t('shop.wallet', { coins: state.wallet, price: state.rules.presentPrice, earn: state.rules.taskGiftCoins })));
    body.append(el('h3', '', t('shop.pick')));
    const list = el('ul', 'list');
    const people = state.residents.filter((r) => r.id !== state.me)
      .sort((x, y) => (x.daysToBirthday ?? 999) - (y.daysToBirthday ?? 999));
    if (!people.length) list.append(el('li', 'muted', t('noFriendsYet')));
    for (const r of people) {
      const li = el('li', 'resident-row');
      const top = el('div', 'resident-row-top');
      const pic = el('div', 'mini');
      pic.innerHTML = avatarSvg(r.avatar, r.mood, { worn: r.worn });
      const info = el('div', 'grow shop-who');
      const nameLine = el('div', 'shop-name');
      nameLine.append(el('strong', '', r.nickname));
      info.append(nameLine);
      if (r.daysToBirthday != null && r.daysToBirthday <= state.rules.birthdayRemindDays) {
        nameLine.append(el('span', 'bday-tag near',
          r.daysToBirthday === 0 ? t('bday.today') : r.daysToBirthday === 1 ? t('bday.tomorrow') : t('bday.inDays', { n: r.daysToBirthday })));
      }
      const wearing = Object.values(r.worn ?? {}).map((i) => t(`wear.${i}`)).join(', ');
      info.append(el('span', 'muted small', wearing ? t('present.wearing', { items: wearing }) : t('present.wearingNone')));
      const pickBtn = el('button', 'chip primary', t('shop.choose'));
      pickBtn.type = 'button';
      pickBtn.onclick = () => openVisit(r);
      top.append(pic, info, pickBtn);
      li.append(top);
      list.append(li);
    }
    body.append(list);
  },

  garden(body, b) {
    const goal = ctx.state.garden.goal;
    const w = b.state.water || 0;
    body.append(meterEl(w, goal, { label: t('garden.water'), kind: 'water' }));
    if (isOwner()) {
      const btn = el('button', 'btn', t('garden.harvest', { coins: ctx.state.garden.harvest }));
      btn.type = 'button';
      btn.disabled = w < goal;
      btn.addEventListener('click', () => act('/garden/harvest', undefined, $('building-msg'),
        t('garden.harvested', { coins: ctx.state.garden.harvest })));
      body.append(btn, el('p', 'note', w < goal ? t('garden.notYet', { n: goal - w }) : t('garden.readyNote')));
    } else {
      const btn = el('button', 'btn', ctx.state.wateredToday ? t('garden.wateredToday') : t('garden.waterBtn'));
      btn.type = 'button';
      btn.disabled = ctx.state.wateredToday || w >= goal;
      btn.addEventListener('click', () => act('/garden/water', undefined, $('building-msg'), t('garden.thanks')));
      body.append(btn, el('p', 'note', w >= goal ? t('garden.bloomedResident') : t('garden.onceADay')));
    }
  },
};

function receivedList(body, kind) {
  body.append(el('h3', '', t(kind === 'drink' ? 'cafe.received' : 'gifts.received')));
  const list = el('ul', 'list');
  const items = (ctx.state.recentTreats || []).filter((x) => x.kind === kind);
  if (!items.length) list.append(el('li', 'muted', t('nothingYet')));
  for (const x of items) {
    const li = el('li');
    li.append(
      el('span', '', t(kind === 'drink' ? 'treat.drinkLine' : 'treat.giftLine', { item: t(`${kind === 'drink' ? 'drink' : 'gift'}.${x.item}`) })),
      el('span', 'muted small', `${fmtTime(x.at)} · ${t('moodPlus', { n: x.mood_gain })}`),
    );
    list.append(li);
  }
  body.append(list);
}
