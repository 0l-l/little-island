// Little Island server: static files + a small JSON API. No framework, no dependencies.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import {
  RULES, CARE_KINDS, BUILDINGS, CAFE, GIFTS, GARDEN, WEARABLES, WEAR_SLOTS,
  sqlTimeMs, validTimeZone, parseBirthday, dayEndsAt, daysUntilBirthday, nearBirthday,
} from './rules.js';
import { promptFor as basePrompt, promptById as basePromptById, hash as dayHash } from './tasks.js';

// Questions that mention "the owner" / 岛主 are about a random person on the
// island instead (the owner too, by name). The same person all day for everyone:
// picked from (island id + day) among those who had moved in before that day, so
// someone moving in today doesn't change today's question. (A brand-new island
// picks from everyone there.)
function personOfDay(island, day) {
  const all = db.listResidents(island.id);
  const before = all.filter((r) => r.created_at.slice(0, 10) < day);
  const people = before.length ? before : all;
  if (!people.length) return null;
  return people[dayHash(`${island.id}:${day}:who`) % people.length].nickname;
}
function withPerson(island, p, day) {
  if (!p) return p;
  const name = personOfDay(island, day);
  if (!name) return p;
  return {
    ...p,
    en: p.en.replace(/\bthe island owner\b|\bthe owner\b/g, name),
    zh: p.zh.replaceAll('岛主', name),
  };
}

// The day's question: the owner's own question if they asked one, else the island's pick.
function promptFor(island, day) {
  const custom = db.dayQuestion(island.id, day);
  return custom ? { id: `custom:${day}`, en: custom, zh: custom } : withPerson(island, basePrompt(island.id, day), day);
}
// Did this person answer that day's one question?
function answeredTopic(island, residentId, day) {
  const a = db.answerFor(residentId, day);
  return !!a && a.prompt_id === promptFor(island, day).id;
}

function promptById(island, id, day) {
  if (id?.startsWith('custom:')) {
    const body = db.dayQuestion(island.id, id.slice(7));
    return body ? { id, en: body, zh: body } : null;
  }
  return withPerson(island, basePromptById(id), day);
}
import { message, langOf } from './messages.js';
import { normalizeAvatar } from '../public/js/avatar-options.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC_DIR = join(ROOT, 'public');
const PORT = Number(process.env.PORT) || 3000;
// Where the SQLite file lives. On a host, point this at persistent storage:
// DB_PATH wins; otherwise a mounted Railway volume is used automatically;
// otherwise ./data (fine locally, but wiped on hosts with throwaway disks).
const DB_PATH = process.env.DB_PATH
  || (process.env.RAILWAY_VOLUME_MOUNT_PATH && join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'little-island.db'))
  || join(ROOT, 'data', 'little-island.db');


const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

const db = openDb(DB_PATH);
const newId = (bytes = 6) => randomBytes(bytes).toString('base64url');
const newSecret = () => randomBytes(32).toString('base64url');
const hash = (token) => createHash('sha256').update(token).digest('hex');

// Errors carry a message key; the text is chosen per request language.
class HttpError extends Error {
  constructor(status, key, vars) {
    super(key);
    this.status = status;
    this.key = key;
    this.vars = vars;
  }
}
// Turn a db result { error, vars } into an HttpError.
function check(result, status = 409) {
  if (result?.error) throw new HttpError(result.status ?? status, result.error, result.vars);
  return result;
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function readJson(req, limit = 4096) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'bodyTooLarge');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new HttpError(400, 'invalidJson');
  }
}

const cleanText = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const cleanLong = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
// Avatar options are shared with the browser (public/js/avatar-options.js).
const cleanAvatar = (a) => normalizeAvatar({ skin: 'peach', ...(a && typeof a === 'object' ? a : {}) });

// Guestbook: message is required; a drawn signature (PNG data URL) is optional.
const SIG_PREFIX = 'data:image/png;base64,';
function cleanSignature(sig) {
  if (sig == null || sig === '') return null;
  if (typeof sig !== 'string' || !sig.startsWith(SIG_PREFIX) || sig.length > RULES.signatureMaxChars
      || !/^[A-Za-z0-9+/=]+$/.test(sig.slice(SIG_PREFIX.length))) {
    throw new HttpError(400, 'badSignature');
  }
  return sig;
}
function cleanMessage(text) {
  const m = cleanLong(text, RULES.messageMaxLength);
  if (!m) throw new HttpError(400, 'messageRequired');
  return m;
}
const BIG_BODY = RULES.signatureMaxChars + 4096;
const iso = (s) => (s ? new Date(sqlTimeMs(s)).toISOString() : null);
const publicIsland = (i) => ({ id: i.id, name: i.name, created_at: i.created_at });

function bearer(req) {
  const m = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
  return m ? m[1] : null;
}

// Who is asking about this island? → 'owner' | 'resident' | null
function roleFor(req, island) {
  const token = bearer(req);
  if (!token) return { role: null };
  const h = hash(token);
  const a = Buffer.from(h);
  const b = Buffer.from(island.owner_token_hash);
  if (a.length === b.length && timingSafeEqual(a, b)) return { role: 'owner' };
  const r = db.residentByToken(island.id, h);
  return r ? { role: 'resident', residentId: r.id } : { role: null };
}

function loadIsland(id) {
  const island = db.getIsland(id);
  if (!island) throw new HttpError(404, 'islandNotFound');
  return island;
}
function requireOwner(req, island) {
  if (roleFor(req, island).role !== 'owner') throw new HttpError(403, 'ownerOnly');
}
function requireResident(req, island) {
  const who = roleFor(req, island);
  if (who.role !== 'resident') throw new HttpError(403, 'residentOnly');
  return who.residentId;
}
function requireMember(req, island) {
  const who = roleFor(req, island);
  if (!who.role) throw new HttpError(403, 'needInvite');
  return who;
}
// "Me" on this island: a resident is themself; the owner acts as their own
// avatar (same daily question, wallet and presents as everyone else).
function myResidentId(req, island) {
  const who = requireMember(req, island);
  if (who.role === 'resident') return who.residentId;
  const own = db.ownerResident(island.id);
  if (!own) throw new HttpError(409, 'ownerNoAvatar');
  return own.id;
}

function islandFriend(island, rid) {
  const row = db.getResidentRow(rid);
  if (!row || row.island_id !== island.id || row.is_owner) throw new HttpError(404, 'noResident');
  return row;
}

// Building positions are % of the island; keep them on the sand.
function onIsland(x, y) {
  return Number.isFinite(x) && Number.isFinite(y) && ((x - 50) / 46) ** 2 + ((y - 52) / 44) ** 2 <= 1;
}

const careOut = (c) => ({ id: c.id, kind: c.kind, mood_after: c.mood_after, at: iso(c.created_at) });
const treatOut = (t) => ({ id: t.id, kind: t.kind, item: t.item, mood_gain: t.mood_gain, at: iso(t.created_at) });
const letterOut = (l) => ({
  id: l.id, kind: l.kind, body: l.kind === 'nudge' ? '' : l.body, at: iso(l.created_at), read: !!l.read_at,
  ...(l.nickname ? { resident_id: l.resident_id, nickname: l.nickname } : {}),
});

function nudgeAvailableAt(residentId) {
  const last = db.lastNudgeAt(residentId);
  if (!last) return null;
  const at = sqlTimeMs(last) + RULES.nudgeCooldownMinutes * 60_000;
  return at > Date.now() ? new Date(at).toISOString() : null;
}

// Shared catalog sent to the browser so prices/effects show without hard-coding.
const CATALOG = {
  careKinds: CARE_KINDS,
  buildingKinds: BUILDINGS,
  cafe: CAFE,
  gifts: GIFTS,
  garden: GARDEN,
  wearables: WEARABLES,
  wearSlots: WEAR_SLOTS,
  rules: {
    moodMax: RULES.moodMax, careBonus: RULES.careBonus, taskReward: RULES.taskReward,
    expandCost: RULES.expandCost, expandResidents: RULES.expandResidents, maxLevel: RULES.levels.length,
    letterMaxLength: RULES.letterMaxLength, taskMaxLength: RULES.taskMaxLength,
    noticeMaxLength: RULES.noticeMaxLength, birthdayRemindDays: RULES.birthdayRemindDays,
    messageMaxLength: RULES.messageMaxLength, replyMaxLength: RULES.replyMaxLength,
    commentMaxLength: RULES.commentMaxLength, questionMaxLength: RULES.questionMaxLength,
    taskGiftCoins: RULES.taskGiftCoins, presentPrice: RULES.presentPrice,
  },
};

// Everything the island page needs, shaped for the caller's role.
function islandView(island, who) {
  const tz = db.islandTz(island);
  const today = db.today(island);
  const topic = promptFor(island, today);   // one question for the whole island today
  const buildings = db.listBuildings(island.id);
  const residents = db.listResidents(island.id).map((r) => ({
    ...r,
    daysToBirthday: r.birthday ? daysUntilBirthday(r.birthday, today) : null,
  }));
  const base = {
    island: publicIsland(island),
    role: who.role,
    level: island.level,
    world: RULES.levels[island.level - 1],
    day: { today, timeZone: tz, endsAt: new Date(dayEndsAt(tz)).toISOString() },
    residents,
    answersToday: db.topicCount(island.id, today, topic.id),
    todayTopic: topic,   // the island's one question today (same for everyone)
    buildings,
    notices: buildings.some((b) => b.kind === 'board')
      ? db.listNotices(island.id).map((n) => ({ id: n.id, body: n.body, at: iso(n.created_at) }))
      : [],
    ...CATALOG,
  };

  // Daily question, wallet and presents: the same for every member with an avatar.
  const personal = (rid) => {
    // Only an answer to today's topic counts; an older answer from earlier today is ignored.
    const answer = db.answerFor(rid, today);
    const done = answer && answer.prompt_id === topic.id;
    return {
      task: {
        prompt: topic,
        answer: done ? { body: answer.body, at: iso(answer.created_at) } : null,
      },
      wallet: db.wallet(rid),
      inventory: db.inventory(rid).map((i) => ({ item: i.item, n: i.n, at: iso(i.last_at) })),
      newPresents: db.unseenPresents(rid).map((p) => ({ id: p.id, item: p.item, from: p.from_name, at: iso(p.created_at) })),
    };
  };

  if (who.role === 'owner') {
    const links = db.residentLinks(island.id);
    const labels = db.inviteLabels(island.id);
    const treats = db.treatsToday(island);
    base.residents = residents.map((r) => r.is_owner ? r : {
      ...r,
      link: links[r.id] ?? null,
      inviteLabel: labels[r.id] ?? null,
      doneToday: db.doneToday(island, r.id),
      drinkToday: treats.some((t) => t.resident_id === r.id && t.kind === 'drink'),
      giftToday: treats.some((t) => t.resident_id === r.id && t.kind === 'gift'),
      nearBirthday: nearBirthday(r.birthday, today),
    });
    const ownId = db.ownerResident(island.id)?.id ?? null;
    return {
      ...base,
      ...(ownId ? personal(ownId) : {}),
      me: ownId,
      coins: island.coins,
      energy: db.energy(island),
      unread: db.unreadCount(island.id),
      guestbookNew: db.guestbookNew(island.id),
      friendCount: db.friendCount(island.id),
    };
  }

  const rid = who.residentId;
  return {
    ...base,
    ...personal(rid),
    me: rid,
    myLink: db.linkForResident(rid),
    welcome: { cares: db.unseenCares(rid).map(careOut), treats: db.unseenTreats(rid).map(treatOut) },
    ownerResponse: (({ reply, heart, newReply, newHeart, reply_at }) => ({ reply, heart, newReply, newHeart, reply_at: iso(reply_at) }))(db.ownerResponse(rid)),
    recentCares: db.recentCares(rid).map(careOut),
    recentTreats: db.recentTreats(rid).map(treatOut),
    myLetters: db.residentLetters(rid).map(letterOut),
    nudgeAvailableAt: nudgeAvailableAt(rid),
    wateredToday: db.wateredToday(island, rid),
  };
}

// ---------- Routes ----------
// Each route: [method, regex, handler(req, res, ...params)]
const routes = [
  ['GET', /^\/api\/health$/, (req, res) => sendJson(res, 200, { ok: true })],

  // Create island. The creating device receives the owner token once and keeps it.
  ['POST', /^\/api\/islands$/, async (req, res) => {
    const body = await readJson(req);
    const name = cleanText(body.name, 30);
    if (!name) throw new HttpError(400, 'islandNameRequired');
    const ownerToken = newSecret();
    const island = db.createIsland(newId(), name, hash(ownerToken), validTimeZone(body.timeZone));
    sendJson(res, 201, { island: publicIsland(island), ownerToken });
  }],

  // Rename island: owner only. Same rules as creating one (1–30 characters).
  ['PATCH', /^\/api\/islands\/([\w-]+)$/, async (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    const body = await readJson(req);
    const name = cleanText(body.name, 30);
    if (!name) throw new HttpError(400, 'islandNameRequired');
    sendJson(res, 200, { island: publicIsland(db.renameIsland(island.id, name)) });
  }],

  // View island: owner or residents only.
  ['GET', /^\/api\/islands\/([\w-]+)$/, (req, res, id) => {
    const island = loadIsland(id);
    sendJson(res, 200, islandView(island, requireMember(req, island)));
  }],

  // Owner moves in their own avatar.
  ['POST', /^\/api\/islands\/([\w-]+)\/owner-resident$/, async (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    if (db.ownerResident(island.id)) throw new HttpError(409, 'alreadyMovedIn');
    const body = await readJson(req);
    const nickname = cleanText(body.nickname, 16);
    if (!nickname) throw new HttpError(400, 'nicknameRequired');
    const birthday = parseBirthday(body.birthday);   // optional, no year
    if (birthday === null) throw new HttpError(400, 'birthdayInvalid');
    const resident = db.addOwnerResident(newId(8), island.id, nickname, cleanAvatar(body.avatar), birthday || null);
    sendJson(res, 201, { resident });
  }],

  // Change my own birthday (resident: self; owner: own avatar).
  ['POST', /^\/api\/islands\/([\w-]+)\/birthday$/, async (req, res, id) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    const rid = who.role === 'owner' ? db.ownerResident(island.id)?.id : who.residentId;
    if (!rid) throw new HttpError(404, 'noResident');
    const birthday = parseBirthday((await readJson(req)).birthday);   // '' removes it
    if (birthday === null) throw new HttpError(400, 'birthdayInvalid');
    db.setBirthday(rid, birthday || null);
    sendJson(res, 200, { ok: true });
  }],

  // Guestbook: everyone on the island can read it.
  ['GET', /^\/api\/islands\/([\w-]+)\/guestbook$/, (req, res, id) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    const owner = db.listResidents(island.id).find((r) => r.is_owner);
    // Comments, grouped under the card they belong to. The owner's comments use the
    // owner's own resident (if they made one) for name and picture.
    const byEntry = new Map();
    for (const c of db.comments(island.id)) {
      const isOwner = c.author_id === null || c.author_id === owner?.id;
      const out = {
        id: c.id, body: c.body, at: iso(c.created_at),
        author: isOwner
          ? { nickname: owner?.nickname || null, avatar: owner?.avatar || null, owner: true }
          : { nickname: c.nickname, avatar: c.avatar, owner: false },
        canDelete: who.role === 'owner' || (who.role === 'resident' && c.author_id === who.residentId),
      };
      if (!byEntry.has(c.entry_id)) byEntry.set(c.entry_id, []);
      byEntry.get(c.entry_id).push(out);
    }
    const entries = db.guestbook(island.id).map((e) => ({
      ...e, signed_at: iso(e.signed_at), edited_at: iso(e.edited_at), reply_at: iso(e.reply_at),
      comments: byEntry.get(e.id) || [],
    }));
    sendJson(res, 200, { entries, island: publicIsland(island), owner: owner ? { nickname: owner.nickname, avatar: owner.avatar } : null });
  }],
  // A resident writes (or rewrites) their message to the owner.
  ['POST', /^\/api\/islands\/([\w-]+)\/guestbook$/, async (req, res, id) => {
    const island = loadIsland(id);
    const rid = requireResident(req, island);
    const body = await readJson(req, BIG_BODY);
    db.setGuestbook(rid, cleanMessage(body.message), cleanSignature(body.signature));
    sendJson(res, 200, { ok: true });
  }],
  // Anyone on the island comments under a friend's message.
  ['POST', /^\/api\/islands\/([\w-]+)\/guestbook\/([\w-]+)\/comments$/, async (req, res, id, rid) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    islandFriend(island, rid);                                   // 404 unless a friend on this island
    if (!db.entryMessage(rid)) throw new HttpError(400, 'commentNoMessage');
    const body = cleanLong((await readJson(req)).body, RULES.commentMaxLength);
    if (!body) throw new HttpError(400, 'commentRequired');
    const cid = newId(8);
    db.addComment(cid, island.id, rid, who.role === 'owner' ? null : who.residentId, body);
    sendJson(res, 201, { id: cid });
  }],
  // The author deletes their comment; the owner can delete any comment on the island.
  ['DELETE', /^\/api\/islands\/([\w-]+)\/guestbook\/comments\/([\w-]+)$/, (req, res, id, cid) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    const c = db.getComment(cid);
    if (!c || c.island_id !== island.id) throw new HttpError(404, 'noComment');
    const mine = who.role === 'owner' ? c.author_id === null : c.author_id === who.residentId;
    if (who.role !== 'owner' && !mine) throw new HttpError(403, 'notYourComment');
    db.deleteComment(cid);
    sendJson(res, 200, { ok: true });
  }],
  // Owner replies to a message (empty reply removes it) or hearts it.
  ['POST', /^\/api\/islands\/([\w-]+)\/guestbook\/([\w-]+)\/reply$/, async (req, res, id, rid) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    islandFriend(island, rid);
    const reply = cleanLong((await readJson(req)).reply, RULES.replyMaxLength) || null;
    db.setReply(island.id, rid, reply);
    sendJson(res, 200, { ok: true });
  }],
  ['POST', /^\/api\/islands\/([\w-]+)\/guestbook\/([\w-]+)\/heart$/, async (req, res, id, rid) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    islandFriend(island, rid);
    db.setHeart(island.id, rid, !!(await readJson(req)).on);
    sendJson(res, 200, { ok: true });
  }],

  // Owner opened the guestbook (clears the "new messages" badge).
  ['POST', /^\/api\/islands\/([\w-]+)\/guestbook\/seen$/, (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    db.markGuestbookSeen(island.id);
    sendJson(res, 200, { ok: true });
  }],

  // Change my look (resident: self; owner: own avatar).
  ['POST', /^\/api\/islands\/([\w-]+)\/avatar$/, async (req, res, id) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    const rid = who.role === 'owner' ? db.ownerResident(island.id)?.id : who.residentId;
    if (!rid) throw new HttpError(404, 'noResident');
    db.setAvatar(rid, cleanAvatar((await readJson(req)).avatar));
    sendJson(res, 200, { ok: true });
  }],

  // Owner removes a resident.
  ['DELETE', /^\/api\/islands\/([\w-]+)\/residents\/([\w-]+)$/, (req, res, id, rid) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    if (!db.removeResident(island.id, rid)) throw new HttpError(404, 'noResident');
    sendJson(res, 200, { ok: true });
  }],

  // Owner cares for a resident: −energy, +mood. Once per kind per resident per day.
  ['POST', /^\/api\/islands\/([\w-]+)\/residents\/([\w-]+)\/care$/, async (req, res, id, rid) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    islandFriend(island, rid);
    const { kind } = await readJson(req);
    if (!Object.hasOwn(CARE_KINDS, kind)) throw new HttpError(400, 'unknownCare');
    const result = check(db.care(island, rid, kind, CARE_KINDS[kind].energy));
    sendJson(res, 201, { mood: result.mood, energy: db.energy(db.getIsland(island.id)) });
  }],

  // Café: treat a resident to a drink.
  ['POST', /^\/api\/islands\/([\w-]+)\/residents\/([\w-]+)\/drink$/, async (req, res, id, rid) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    islandFriend(island, rid);
    const { item } = await readJson(req);
    if (!CAFE.drinks.includes(item)) throw new HttpError(400, 'unknownItem');
    const result = check(db.treatDrink(island, rid, item));
    sendJson(res, 201, { mood: result.mood, coins: db.getIsland(island.id).coins });
  }],

  // Gift shop: send a gift.
  ['POST', /^\/api\/islands\/([\w-]+)\/residents\/([\w-]+)\/gift$/, async (req, res, id, rid) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    islandFriend(island, rid);
    const { item } = await readJson(req);
    if (!Object.hasOwn(GIFTS, item) || item === 'birthdayMultiplier') throw new HttpError(400, 'unknownItem');
    const result = check(db.sendGift(island, rid, item));
    sendJson(res, 201, { mood: result.mood, gain: result.gain, coins: db.getIsland(island.id).coins });
  }],

  // Resident entered the island and saw the welcome-back screen.
  ['POST', /^\/api\/islands\/([\w-]+)\/visit$/, (req, res, id) => {
    const island = loadIsland(id);
    db.markSeen(requireResident(req, island));
    sendJson(res, 200, { ok: true });
  }],

  // Daily task: anyone with an avatar (the owner too) answers today's question.
  // The island earns coins; the person who answered earns a present's worth.
  ['POST', /^\/api\/islands\/([\w-]+)\/task$/, async (req, res, id) => {
    const island = loadIsland(id);
    const rid = myResidentId(req, island);
    const text = cleanLong((await readJson(req)).body, RULES.taskMaxLength);
    if (!text) throw new HttpError(400, 'taskEmpty');
    const prompt = promptFor(island, db.today(island));   // one question for the whole island
    check(db.answerTask(island, rid, prompt.id, text));
    sendJson(res, 201, { ok: true });
  }],

  // Someone on the island (owner included) buys a wearable present for someone else.
  ['POST', /^\/api\/islands\/([\w-]+)\/presents$/, async (req, res, id) => {
    const island = loadIsland(id);
    const rid = myResidentId(req, island);
    const body = await readJson(req);
    const result = check(db.givePresent(newId(8), island, rid, String(body.to ?? ''), String(body.item ?? '')));
    sendJson(res, 201, result);
  }],

  // The resident has seen the "you got a present" notes.
  ['POST', /^\/api\/islands\/([\w-]+)\/presents\/seen$/, (req, res, id) => {
    const island = loadIsland(id);
    db.markPresentsSeen(myResidentId(req, island));
    sendJson(res, 200, { ok: true });
  }],

  // Put on or take off a present ({ slot, item } or { slot, item: null }).
  ['POST', /^\/api\/islands\/([\w-]+)\/wear$/, async (req, res, id) => {
    const island = loadIsland(id);
    const rid = myResidentId(req, island);
    const body = await readJson(req);
    const slot = String(body.slot ?? '');
    if (!WEAR_SLOTS.includes(slot)) throw new HttpError(400, 'presentUnknown');
    sendJson(res, 200, check(db.wear(rid, slot, body.item ? String(body.item) : null)));
  }],

  // Owner reads the answers ("Today's shares").
  // Daily shares on the notice board: everyone reads one day's answers and
  // comments (?day=YYYY-MM-DD, default today), plus which days have answers.
  ['GET', /^\/api\/islands\/([\w-]+)\/answers$/, (req, res, id) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    const today = db.today(island);
    const asked = new URL(req.url, 'http://x').searchParams.get('day');
    const day = /^\d{4}-\d{2}-\d{2}$/.test(asked ?? '') ? asked : today;
    const mine = who.role === 'owner' ? db.ownerResident(island.id)?.id ?? null : who.residentId;
    const owner = db.ownerResident(island.id);
    const ownerRow = owner ? db.getResidentRow(owner.id) : null;
    const comments = db.dayAnswerComments(island.id, day);
    // One topic per day: answers to any other question are not shown.
    const topic = promptFor(island, day);
    // Answer first: you see (and comment on) a day's answers only if you answered
    // that day's question yourself. An owner without an avatar can't answer, so
    // they always see everything (and can tidy up comments).
    const locked = !!mine && !answeredTopic(island, mine, day);
    const onTopic = db.dayAnswers(island.id, day).filter((a) => a.prompt_id === topic.id);
    const answers = (locked ? [] : onTopic).map((a) => ({
      id: a.id,
      prompt: promptById(island, a.prompt_id, day),
      body: a.body,
      at: iso(a.created_at),
      resident: { id: a.resident_id, nickname: a.nickname, avatar: a.avatar, worn: a.worn },
      mine: a.resident_id === mine,
      comments: comments.filter((c) => c.answer_id === a.id).map((c) => ({
        id: c.id,
        body: c.body,
        at: iso(c.created_at),
        author: c.author_id
          ? { nickname: c.nickname, avatar: c.avatar }
          : { nickname: ownerRow?.nickname ?? null, avatar: ownerRow ? normalizeAvatar(JSON.parse(ownerRow.avatar)) : null, owner: true },
        canDelete: who.role === 'owner' || (c.author_id !== null && c.author_id === mine),
      })),
    }));
    // Calendar dots: days with answers to that day's topic.
    const days = db.dayPromptCounts(island.id)
      .filter((r) => r.prompt_id === promptFor(island, r.day).id)
      .map((r) => ({ day: r.day, n: r.n }));
    const mineToday = mine ? db.answerFor(mine, today) : null;
    sendJson(res, 200, {
      today, day, prompts: [topic], answers, days, locked, count: onTopic.length,
      answeredToday: !!mineToday && mineToday.prompt_id === promptFor(island, today).id,
    });
  }],
  // The owner asks everyone a new question for today; today's answers are cleared.
  ['POST', /^\/api\/islands\/([\w-]+)\/question$/, async (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    const body = cleanText((await readJson(req)).body, RULES.questionMaxLength);
    if (!body) throw new HttpError(400, 'questionRequired');
    sendJson(res, 200, db.askToday(island, body));
  }],

  // Comment under someone's answer (anyone on the island).
  ['POST', /^\/api\/islands\/([\w-]+)\/answers\/(\d+)\/comments$/, async (req, res, id, aid) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    const answer = db.answerById(Number(aid));
    if (!answer || answer.island_id !== island.id) throw new HttpError(404, 'noAnswer');
    const author = who.role === 'owner' ? db.ownerResident(island.id)?.id ?? null : who.residentId;
    if (author && !answeredTopic(island, author, answer.day)) throw new HttpError(403, 'answerFirst');
    const body = cleanLong((await readJson(req)).body, RULES.commentMaxLength);
    if (!body) throw new HttpError(400, 'commentRequired');
    const cid = newId(8);
    db.addAnswerComment(cid, island.id, answer.id, author, body);
    sendJson(res, 201, { id: cid });
  }],
  // The author deletes their comment; the owner can delete any.
  ['DELETE', /^\/api\/islands\/([\w-]+)\/answers\/comments\/([\w-]+)$/, (req, res, id, cid) => {
    const island = loadIsland(id);
    const who = requireMember(req, island);
    const c = db.getAnswerComment(cid);
    if (!c || c.island_id !== island.id) throw new HttpError(404, 'noComment');
    const mine = who.role === 'owner' ? db.ownerResident(island.id)?.id ?? null : who.residentId;
    if (who.role !== 'owner' && c.author_id !== mine) throw new HttpError(403, 'notYourComment');
    db.deleteAnswerComment(cid);
    sendJson(res, 200, { ok: true });
  }],

  // Buildings: buy, move.
  ['POST', /^\/api\/islands\/([\w-]+)\/buildings$/, async (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    const body = await readJson(req);
    if (!Object.hasOwn(BUILDINGS, body.kind)) throw new HttpError(400, 'unknownBuilding');
    const x = Number(body.x), y = Number(body.y);
    if (!onIsland(x, y)) throw new HttpError(400, 'badPosition');
    const result = check(db.build(island, body.kind, x, y));
    sendJson(res, 201, { building: result.building, coins: db.getIsland(island.id).coins });
  }],
  ['POST', /^\/api\/islands\/([\w-]+)\/buildings\/(\w+)\/move$/, async (req, res, id, kind) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    const body = await readJson(req);
    const x = Number(body.x), y = Number(body.y);
    if (!onIsland(x, y)) throw new HttpError(400, 'badPosition');
    if (!db.moveBuilding(island.id, kind, x, y)) throw new HttpError(404, 'notBuilt');
    sendJson(res, 200, { ok: true });
  }],

  // Board: owner posts a notice.
  ['POST', /^\/api\/islands\/([\w-]+)\/notices$/, async (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    if (!db.getBuilding(island.id, 'board')) throw new HttpError(409, 'notBuilt');
    const text = cleanLong((await readJson(req)).body, RULES.noticeMaxLength);
    if (!text) throw new HttpError(400, 'noticeEmpty');
    db.addNotice(island.id, text);
    sendJson(res, 201, { ok: true });
  }],

  // Garden: residents water; owner harvests.
  ['POST', /^\/api\/islands\/([\w-]+)\/garden\/water$/, (req, res, id) => {
    const island = loadIsland(id);
    const rid = requireResident(req, island);
    sendJson(res, 200, check(db.water(island, rid)));
  }],
  ['POST', /^\/api\/islands\/([\w-]+)\/garden\/harvest$/, (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    const result = check(db.harvest(island));
    sendJson(res, 200, { earned: result.coins, coins: db.getIsland(island.id).coins });
  }],

  // Expand the island (needs enough residents and coins).
  ['POST', /^\/api\/islands\/([\w-]+)\/expand$/, (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    const result = check(db.expand(island));
    sendJson(res, 200, { level: result.level, coins: db.getIsland(island.id).coins });
  }],

  // Mailbox: resident writes to the owner (a letter, or a play-with-me nudge).
  ['POST', /^\/api\/islands\/([\w-]+)\/letters$/, async (req, res, id) => {
    const island = loadIsland(id);
    const rid = requireResident(req, island);
    const body = await readJson(req);
    if (body.kind === 'nudge') {
      if (nudgeAvailableAt(rid)) throw new HttpError(429, 'nudgeCooldown');
      db.addLetter(island.id, rid, 'nudge', '');
    } else {
      const text = cleanLong(body.body, RULES.letterMaxLength);
      if (!text) throw new HttpError(400, 'letterEmpty');
      db.addLetter(island.id, rid, 'note', text);
    }
    sendJson(res, 201, { myLetters: db.residentLetters(rid).map(letterOut), nudgeAvailableAt: nudgeAvailableAt(rid) });
  }],
  ['GET', /^\/api\/islands\/([\w-]+)\/letters$/, (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    sendJson(res, 200, { letters: db.ownerLetters(island.id).map(letterOut), unread: db.unreadCount(island.id) });
  }],
  ['POST', /^\/api\/islands\/([\w-]+)\/letters\/read$/, (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    db.markLettersRead(island.id);
    sendJson(res, 200, { ok: true });
  }],

  // Owner manages invites.
  ['GET', /^\/api\/islands\/([\w-]+)\/invites$/, (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    sendJson(res, 200, { invites: db.listPendingInvites(island.id).map((i) => ({ ...i, created_at: iso(i.created_at) })) });
  }],
  // Optional label: who the owner is sending this link to (only the owner sees it).
  ['POST', /^\/api\/islands\/([\w-]+)\/invites$/, async (req, res, id) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    if (db.listPendingInvites(island.id).length >= 20) throw new HttpError(400, 'tooManyInvites');
    const label = cleanText((await readJson(req)).label, 30) || null;
    sendJson(res, 201, { invite: db.createInvite(newId(9), island.id, label) });
  }],
  ['DELETE', /^\/api\/islands\/([\w-]+)\/invites\/([\w-]+)$/, (req, res, id, code) => {
    const island = loadIsland(id);
    requireOwner(req, island);
    if (!db.revokeInvite(island.id, code)) throw new HttpError(404, 'inviteGone');
    sendJson(res, 200, { ok: true });
  }],

  // Public: what is this /join link right now?
  ['GET', /^\/api\/invites\/([\w-]+)$/, (req, res, code) => {
    const found = db.lookupInvite(code);
    if (found.state === 'dead') throw new HttpError(410, 'linkDead');
    const island = { id: found.invite.island_id, name: found.invite.island_name };
    sendJson(res, 200, { state: found.state, island, resident: found.resident ?? null, messageMaxLength: RULES.messageMaxLength });
  }],
  // First use: create the resident; this device gets a resident token.
  ['POST', /^\/api\/invites\/([\w-]+)\/accept$/, async (req, res, code) => {
    const body = await readJson(req, BIG_BODY);
    const nickname = cleanText(body.nickname, 16);
    if (!nickname) throw new HttpError(400, 'nicknameRequired');
    const birthday = parseBirthday(body.birthday);   // optional, no year
    if (birthday === null) throw new HttpError(400, 'birthdayInvalid');
    const msg = cleanMessage(body.message);
    const signature = cleanSignature(body.signature);
    const residentToken = newSecret();
    const result = check(
      db.acceptInvite(code, newId(8), nickname, cleanAvatar(body.avatar), birthday || null, msg, signature, hash(residentToken)), 410);
    sendJson(res, 201, { ...result, residentToken });
  }],
  // Return visit with the same link (any device): sign this device in as that resident.
  ['POST', /^\/api\/invites\/([\w-]+)\/resume$/, (req, res, code) => {
    const residentToken = newSecret();
    const result = db.resumeInvite(code, hash(residentToken));
    if (!result) throw new HttpError(410, 'linkDead');
    sendJson(res, 200, { ...result, residentToken });
  }],
];

async function handleApi(req, res, path) {
  for (const [method, pattern, handler] of routes) {
    const m = pattern.exec(path);
    if (m && req.method === method) return handler(req, res, ...m.slice(1));
  }
  throw new HttpError(404, 'notFound');
}

async function serveStatic(res, path) {
  // Page routes: "/" create, "/i/:id" island, "/join/:code" accept invite
  let file;
  if (path === '/') file = 'index.html';
  else if (/^\/i\/[\w-]+\/?$/.test(path)) file = 'island.html';
  else if (/^\/i\/[\w-]+\/yearbook\/?$/.test(path)) file = 'yearbook.html';
  else if (/^\/join\/[\w-]+\/?$/.test(path)) file = 'join.html';
  else file = decodeURIComponent(path).replace(/^\/+/, '');

  const full = resolve(PUBLIC_DIR, file);
  if (full !== PUBLIC_DIR && !full.startsWith(PUBLIC_DIR + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const data = await readFile(full);
    res.writeHead(200, {
      'Content-Type': MIME[extname(full)] || 'application/octet-stream',
      'Cache-Control': 'no-cache', // always fetch the latest JS/CSS after code changes
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    if (pathname.startsWith('/api/')) await handleApi(req, res, pathname);
    else if (req.method === 'GET' || req.method === 'HEAD') await serveStatic(res, pathname);
    else res.writeHead(405).end();
  } catch (err) {
    if (!err.status) console.error(err);
    if (!res.headersSent) {
      const lang = langOf(req);
      sendJson(res, err.status || 500, {
        error: message(lang, err.key || 'serverError', err.vars),
        code: err.key || 'serverError',
      });
    }
  }
});

server.listen(PORT, () => {
  console.log(`Little Island running at http://localhost:${PORT}`);
  console.log(`Database: ${DB_PATH}`);
  if (process.env.RAILWAY_ENVIRONMENT && !process.env.DB_PATH && !process.env.RAILWAY_VOLUME_MOUNT_PATH) {
    console.warn('WARNING: no volume attached; islands will be lost on the next deploy or restart.');
  }
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close();
    db.close();
    process.exit(0);
  });
}
