// ==========================================================
// EDIT ME: game rules
// ==========================================================
export const RULES = {
  // Resident mood
  moodStart: 60,            // mood of a new resident
  moodMax: 100,
  careBonus: 10,            // mood gained per care from the owner
  decayStep: 10,            // mood lost per decay period...
  decayEveryHours: 12,      // ...every this many hours without care

  // Owner energy
  energyMax: 1000,          // high so the owner can play with many friends a day
  energyRegenPerHour: 10,   // 1 point every 6 minutes

  // Owner coins
  coinsStart: 10000,        // a new island starts with this much to build with
  taskReward: 20,           // coins the owner earns when a resident answers the daily question

  // Island size. Level 2 unlocks with enough residents (owner's own avatar not counted).
  levels: [
    { w: 1600, h: 1100 },
    { w: 2200, h: 1500 },
  ],
  expandCost: 500,
  expandResidents: 5,

  // A "day" ends at midnight in the island's time zone (set from the owner's device
  // when the island is created). Older islands fall back to this one.
  defaultTimeZone: 'America/New_York',

  // Mailbox & text limits
  nudgeCooldownMinutes: 60,
  letterMaxLength: 200,
  taskMaxLength: 200,
  noticeMaxLength: 140,
  questionMaxLength: 120,   // the owner's own daily question

  // Guestbook
  messageMaxLength: 1000,     // message to the owner (long ones scroll inside their card)
  replyMaxLength: 140,        // owner's reply to a message
  commentMaxLength: 300,      // anyone's comment under a guestbook message
  signatureMaxChars: 150000,  // drawn signature as a PNG data URL (~110 KB)

  // Birthdays: reminders start this many days before
  birthdayRemindDays: 7,

  // Residents' own wallet: answering the daily question pays for one present.
  taskGiftCoins: 10,        // coins a resident earns per daily question answered
  presentPrice: 10,         // every wearable present costs this much
};

// Wearable presents residents buy for each other. One item per slot is worn.
// Keys are stored in the database; names live in the front-end translations;
// the drawings are in public/js/avatar.js (WEAR).
export const WEARABLES = {
  sunglasses: { slot: 'face' },
  crown:      { slot: 'head' },
  halo:       { slot: 'head' },
  bunny:      { slot: 'head' },
  wreath:     { slot: 'head' },
  wings:      { slot: 'back' },
  cape:       { slot: 'back' },
  balloon:    { slot: 'hand' },
  wand:       { slot: 'hand' },
};
export const WEAR_SLOTS = ['head', 'face', 'back', 'hand'];

// Kinds of care. Each costs owner energy and can be given to each resident once per day.
// Keys are stored in the database; names live in the front-end translations.
export const CARE_KINDS = {
  walk:  { energy: 30 },
  snack: { energy: 20 },
  pat:   { energy: 10 },
};

// Buildings the owner can buy (one of each). Each has its own interaction.
export const BUILDINGS = {
  board:  { cost: 50 },    // owner posts notices
  garden: { cost: 120 },   // residents water once a day; owner harvests coins when it blooms
  cafe:   { cost: 200 },   // owner treats a resident to a drink (coins → mood, no energy)
  gifts:  { cost: 250 },   // owner sends gifts; double mood around birthdays
};

export const CAFE = {
  cost: 15,
  mood: 10,
  drinks: ['latte', 'cocoa', 'tea'],
};

export const GIFTS = {
  card:    { cost: 10, mood: 5 },
  flowers: { cost: 30, mood: 10 },
  cake:    { cost: 50, mood: 15 },
  birthdayMultiplier: 2,   // within birthdayRemindDays of the birthday (before or after)
};

export const GARDEN = {
  goal: 6,                 // waterings needed to bloom
  harvest: 80,             // coins when the owner harvests
};
// ==========================================================

// SQLite datetime('now') → ms since epoch (it is UTC without a "Z").
export const sqlTimeMs = (s) => Date.parse(s.replace(' ', 'T') + 'Z');
export const toSqlTime = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

// Mood is stored as (value, time it was set). Decay is applied when read.
export function effectiveMood(stored, setAt, now = Date.now()) {
  const periods = Math.floor((now - sqlTimeMs(setAt)) / (RULES.decayEveryHours * 3600_000));
  return Math.max(0, Math.min(RULES.moodMax, stored - Math.max(0, periods) * RULES.decayStep));
}

// Energy is stored as (value, time). Regeneration is applied when read.
const MS_PER_POINT = 3600_000 / RULES.energyRegenPerHour;
export function energyState(stored, at, now = Date.now()) {
  const atMs = sqlTimeMs(at);
  const points = Math.max(0, Math.floor((now - atMs) / MS_PER_POINT));
  const value = Math.min(RULES.energyMax, stored + points);
  if (value >= RULES.energyMax) return { value, carryAt: now, nextPointAt: null };
  const carryAt = atMs + points * MS_PER_POINT;
  return { value, carryAt, nextPointAt: carryAt + MS_PER_POINT };
}

// ---------- Island days & time zones ----------
export function validTimeZone(tz) {
  if (typeof tz !== 'string' || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

const fmtCache = new Map();
function dayFormatter(tz) {
  if (!fmtCache.has(tz)) fmtCache.set(tz, new Intl.DateTimeFormat('en-CA', { timeZone: tz }));
  return fmtCache.get(tz);
}
// Calendar day ("2026-12-01") in a time zone.
export const dayIn = (tz, ms = Date.now()) => dayFormatter(tz || RULES.defaultTimeZone).format(new Date(ms));

// When does the current island day end? (next local midnight, as ms)
export function dayEndsAt(tz, now = Date.now()) {
  const today = dayIn(tz, now);
  // Step forward in 15-minute increments until the date changes (handles DST safely).
  let t = now - (now % (15 * 60_000)) + 15 * 60_000;
  while (dayIn(tz, t) === today) t += 15 * 60_000;
  // Refine to the minute.
  let lo = t - 15 * 60_000;
  while (dayIn(tz, lo + 60_000) === today) lo += 60_000;
  return lo + 60_000;
}

// ---------- Birthdays ----------
// Birthdays are optional and have no year: stored as "MM-DD".
// Returns "MM-DD", '' for "no birthday" (empty/missing), or null if invalid.
// "YYYY-MM-DD" from older pages is accepted and the year dropped.
export function parseBirthday(s) {
  if (s == null || s === '') return '';
  if (typeof s !== 'string') return null;
  const m = /^(?:\d{4}-)?(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const month = Number(m[1]), day = Number(m[2]);
  const date = new Date(Date.UTC(2000, month - 1, day));   // 2000 is a leap year: Feb 29 is fine
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${m[1]}-${m[2]}`;
}

// Days from `today` ("YYYY-MM-DD") until the next birthday ("MM-DD") (0 = today).
export function daysUntilBirthday(birthday, today) {
  const [bm, bd] = birthday.split('-').slice(-2).map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const next = (y) => {
    const day = bm === 2 && bd === 29 && !isLeap(y) ? 28 : bd; // Feb 29 → Feb 28 in other years
    return Date.UTC(y, bm - 1, day);
  };
  let n = next(ty);
  if (n < t) n = next(ty + 1);
  return Math.round((n - t) / 86400_000);
}

// Is today within `days` of the birthday, before or after?
export function nearBirthday(birthday, today, days = RULES.birthdayRemindDays) {
  if (!birthday) return false;
  const until = daysUntilBirthday(birthday, today);
  return until <= days || until >= 365 - days;
}
