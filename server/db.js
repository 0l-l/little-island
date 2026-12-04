// SQLite access using Node's built-in node:sqlite (no npm dependencies).
// Business rules that touch money or limits run inside transactions here.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  RULES, BUILDINGS, CAFE, GIFTS, GARDEN, WEARABLES,
  effectiveMood, energyState, dayIn, sqlTimeMs, toSqlTime, nearBirthday,
} from './rules.js';
import { normalizeAvatar } from '../public/js/avatar-options.js';

const SCHEMA_VERSION = 16;

// The v2 schema. New databases start here and then run every migration below,
// so there is exactly one path to the current schema.
const BASE_V2 = `
  CREATE TABLE islands (
    id               TEXT PRIMARY KEY,
    name             TEXT NOT NULL,
    owner_token_hash TEXT NOT NULL,
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE residents (
    id         TEXT PRIMARY KEY,
    island_id  TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
    nickname   TEXT NOT NULL,
    avatar     TEXT NOT NULL,
    is_owner   INTEGER NOT NULL DEFAULT 0,
    token_hash TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_residents_island ON residents(island_id);
  CREATE UNIQUE INDEX idx_residents_token ON residents(token_hash) WHERE token_hash IS NOT NULL;
  CREATE TABLE invites (
    code        TEXT PRIMARY KEY,
    island_id   TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    used_by     TEXT,
    used_at     TEXT,
    revoked_at  TEXT
  );
  CREATE INDEX idx_invites_island ON invites(island_id);
`;

const MIGRATIONS = {
  // v3: resident tokens move to resident_sessions (one row per device).
  3: `
    CREATE TABLE resident_sessions (
      token_hash  TEXT PRIMARY KEY,
      resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_sessions_resident ON resident_sessions(resident_id);
    INSERT INTO resident_sessions (token_hash, resident_id)
      SELECT token_hash, id FROM residents WHERE token_hash IS NOT NULL;
    DROP INDEX IF EXISTS idx_residents_token;
    ALTER TABLE residents DROP COLUMN token_hash;
  `,
  // v4: mood, welcome-back tracking, cares, mailbox.
  4: `
    ALTER TABLE residents ADD COLUMN mood INTEGER NOT NULL DEFAULT ${RULES.moodStart};
    ALTER TABLE residents ADD COLUMN mood_updated_at TEXT;   -- NULL = created_at
    ALTER TABLE residents ADD COLUMN last_seen_at TEXT;      -- NULL = created_at
    CREATE TABLE cares (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      kind        TEXT NOT NULL,
      mood_after  INTEGER NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_cares_resident ON cares(resident_id, created_at);
    CREATE TABLE letters (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      island_id   TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      kind        TEXT NOT NULL,              -- note | nudge
      body        TEXT NOT NULL DEFAULT '',
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      read_at     TEXT
    );
    CREATE INDEX idx_letters_island ON letters(island_id, created_at);
  `,
  // v5: owner energy.
  5: `
    ALTER TABLE islands ADD COLUMN owner_energy INTEGER NOT NULL DEFAULT ${RULES.energyMax};
    ALTER TABLE islands ADD COLUMN owner_energy_at TEXT;    -- NULL = created_at
  `,
  // v6: coins, island level, time zone, birthdays, buildings, daily tasks, notices, treats, garden.
  6: `
    ALTER TABLE islands ADD COLUMN coins INTEGER NOT NULL DEFAULT ${RULES.coinsStart};
    ALTER TABLE islands ADD COLUMN level INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE islands ADD COLUMN time_zone TEXT;          -- NULL = RULES.defaultTimeZone
    ALTER TABLE residents ADD COLUMN birthday TEXT;         -- YYYY-MM-DD
    CREATE TABLE buildings (
      island_id  TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      kind       TEXT NOT NULL,               -- key of BUILDINGS
      x          REAL NOT NULL,               -- % of island width
      y          REAL NOT NULL,               -- % of island height (bottom edge)
      state      TEXT NOT NULL DEFAULT '{}',  -- JSON, e.g. garden { "water": 3 }
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (island_id, kind)
    );
    CREATE TABLE task_answers (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      island_id   TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      day         TEXT NOT NULL,              -- island day, YYYY-MM-DD
      prompt_id   TEXT NOT NULL,
      body        TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (resident_id, day)
    );
    CREATE INDEX idx_answers_island ON task_answers(island_id, day);
    CREATE TABLE notices (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      island_id  TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      body       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_notices_island ON notices(island_id, created_at);
    CREATE TABLE treats (                     -- café drinks and gift-shop gifts
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      island_id   TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      kind        TEXT NOT NULL,              -- drink | gift
      item        TEXT NOT NULL,              -- latte, cake, ...
      mood_gain   INTEGER NOT NULL,
      day         TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (resident_id, kind, day)
    );
    CREATE TABLE garden_waterings (
      island_id   TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      day         TEXT NOT NULL,
      PRIMARY KEY (resident_id, day)
    );
  `,
  // v7: guestbook — each resident's message to the owner, optional drawn signature.
  7: `
    ALTER TABLE residents ADD COLUMN message TEXT;          -- guestbook message to the owner
    ALTER TABLE residents ADD COLUMN signature TEXT;        -- PNG data URL, optional
    ALTER TABLE residents ADD COLUMN signed_at TEXT;        -- when the message was written/updated (ms precision)
    ALTER TABLE islands ADD COLUMN guestbook_seen_at TEXT;  -- owner last opened the guestbook
  `,
  // v8: the owner can reply to and heart each guestbook message.
  8: `
    ALTER TABLE residents ADD COLUMN owner_reply TEXT;
    ALTER TABLE residents ADD COLUMN owner_reply_at TEXT;
    ALTER TABLE residents ADD COLUMN owner_heart INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE residents ADD COLUMN owner_heart_at TEXT;
  `,
  // v9: remember when a guestbook message was changed after it was first written.
  9: `
    ALTER TABLE residents ADD COLUMN edited_at TEXT;
  `,
  // v10: bigger owner energy and starting coins. Existing islands are topped up once:
  // energy refilled to the new maximum, coins raised to the new start (never lowered).
  10: `
    UPDATE islands SET owner_energy = ${RULES.energyMax}, owner_energy_at = datetime('now', 'subsec'),
                       coins = MAX(coins, ${RULES.coinsStart});
  `,
  // v11: anyone on the island can comment under a guestbook message.
  // author_id NULL = the owner. Comments go when the card's resident or the author moves out.
  11: `
    CREATE TABLE guestbook_comments (
      id         TEXT PRIMARY KEY,
      island_id  TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      entry_id   TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      author_id  TEXT REFERENCES residents(id) ON DELETE CASCADE,
      body       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'subsec'))
    );
    CREATE INDEX idx_comments_island ON guestbook_comments(island_id, created_at);
  `,
  // v12: the owner can note who an invite link is for.
  12: `
    ALTER TABLE invites ADD COLUMN label TEXT;
  `,
  // v13: residents earn coins from the daily question and buy wearable presents
  // for each other. worn is JSON { slot: item }.
  13: `
    ALTER TABLE residents ADD COLUMN wallet INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE residents ADD COLUMN worn TEXT;
    CREATE TABLE presents (
      id         TEXT PRIMARY KEY,
      island_id  TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      to_id      TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      from_id    TEXT REFERENCES residents(id) ON DELETE SET NULL,
      item       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'subsec')),
      seen_at    TEXT
    );
    CREATE INDEX idx_presents_to ON presents(to_id, created_at);
    -- Anyone who answered in the last day already earned today's present.
    UPDATE residents SET wallet = 10
      WHERE id IN (SELECT resident_id FROM task_answers WHERE created_at >= datetime('now', '-1 day'));
  `,
  // v14: everyone can read the daily answers on the notice board and comment on them.
  // author_id is the commenter's avatar; NULL = the owner before they made one.
  14: `
    CREATE TABLE answer_comments (
      id         TEXT PRIMARY KEY,
      island_id  TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      answer_id  INTEGER NOT NULL REFERENCES task_answers(id) ON DELETE CASCADE,
      author_id  TEXT REFERENCES residents(id) ON DELETE CASCADE,
      body       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'subsec'))
    );
    CREATE INDEX idx_answer_comments ON answer_comments(answer_id, created_at);
  `,
  // v15: the owner can ask everyone their own question for a day.
  15: `
    CREATE TABLE day_questions (
      island_id  TEXT NOT NULL REFERENCES islands(id) ON DELETE CASCADE,
      day        TEXT NOT NULL,
      body       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'subsec')),
      PRIMARY KEY (island_id, day)
    );
  `,
  // v16: birthdays are optional and have no year: "YYYY-MM-DD" becomes "MM-DD".
  16: `
    UPDATE residents SET birthday = substr(birthday, 6) WHERE birthday LIKE '____-__-__';
  `,
};

// worn is stored as JSON { slot: item }; drop anything unknown.
function parseWorn(text) {
  let raw = {};
  try { raw = JSON.parse(text || '{}') ?? {}; } catch { raw = {}; }
  const out = {};
  for (const [slot, item] of Object.entries(raw)) {
    if (WEARABLES[item]?.slot === slot) out[slot] = item;
  }
  return out;
}

function migrate(db) {
  let { user_version: v } = db.prepare('PRAGMA user_version').get();
  if (v < 2) {
    db.exec(`
      DROP TABLE IF EXISTS garden_waterings; DROP TABLE IF EXISTS treats; DROP TABLE IF EXISTS notices;
      DROP TABLE IF EXISTS task_answers; DROP TABLE IF EXISTS buildings;
      DROP TABLE IF EXISTS letters; DROP TABLE IF EXISTS cares;
      DROP TABLE IF EXISTS invites; DROP TABLE IF EXISTS resident_sessions;
      DROP TABLE IF EXISTS residents; DROP TABLE IF EXISTS islands;
      ${BASE_V2}
      PRAGMA user_version = 2;
    `);
    v = 2;
  }
  while (v < SCHEMA_VERSION) {
    v += 1;
    db.exec(`BEGIN; ${MIGRATIONS[v]} PRAGMA user_version = ${v}; COMMIT;`);
  }
}

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  migrate(db);

  const RES_COLS = 'id, island_id, nickname, avatar, is_owner, created_at, mood, mood_updated_at, last_seen_at, birthday, signed_at, wallet, worn';
  const q = {
    // Coins and energy are written explicitly: column defaults were fixed when the table was made.
    insertIsland: db.prepare('INSERT INTO islands (id, name, owner_token_hash, time_zone, coins, owner_energy) VALUES (?, ?, ?, ?, ?, ?)'),
    getIsland: db.prepare('SELECT * FROM islands WHERE id = ?'),
    addCoins: db.prepare('UPDATE islands SET coins = coins + ? WHERE id = ?'),
    addWallet: db.prepare('UPDATE residents SET wallet = wallet + ? WHERE id = ?'),
    spendWallet: db.prepare('UPDATE residents SET wallet = wallet - ? WHERE id = ? AND wallet >= ?'),
    setWorn: db.prepare('UPDATE residents SET worn = ? WHERE id = ?'),
    insertPresent: db.prepare('INSERT INTO presents (id, island_id, to_id, from_id, item) VALUES (?, ?, ?, ?, ?)'),
    ownsItem: db.prepare('SELECT 1 FROM presents WHERE to_id = ? AND item = ? LIMIT 1'),
    inventory: db.prepare(`
      SELECT item, COUNT(*) AS n, MAX(created_at) AS last_at FROM presents
      WHERE to_id = ? GROUP BY item ORDER BY MAX(created_at) DESC`),
    unseenPresents: db.prepare(`
      SELECT p.id, p.item, p.created_at, r.nickname AS from_name FROM presents p
      LEFT JOIN residents r ON r.id = p.from_id
      WHERE p.to_id = ? AND p.seen_at IS NULL ORDER BY p.created_at`),
    markPresentsSeen: db.prepare("UPDATE presents SET seen_at = datetime('now', 'subsec') WHERE to_id = ? AND seen_at IS NULL"),
    setLevel: db.prepare('UPDATE islands SET level = ? WHERE id = ?'),
    rename: db.prepare('UPDATE islands SET name = ? WHERE id = ?'),
    setEnergy: db.prepare('UPDATE islands SET owner_energy = ?, owner_energy_at = ? WHERE id = ?'),

    insertResident: db.prepare(
      'INSERT INTO residents (id, island_id, nickname, avatar, is_owner, birthday) VALUES (?, ?, ?, ?, ?, ?)'
    ),
    listResidents: db.prepare(`SELECT ${RES_COLS} FROM residents WHERE island_id = ? ORDER BY created_at`),
    getResident: db.prepare(`SELECT ${RES_COLS} FROM residents WHERE id = ?`),
    friendCount: db.prepare('SELECT COUNT(*) AS n FROM residents WHERE island_id = ? AND is_owner = 0'),
    residentByToken: db.prepare(`
      SELECT r.id FROM resident_sessions s JOIN residents r ON r.id = s.resident_id
      WHERE r.island_id = ? AND s.token_hash = ?`),
    ownerResident: db.prepare('SELECT id FROM residents WHERE island_id = ? AND is_owner = 1'),
    deleteResident: db.prepare('DELETE FROM residents WHERE island_id = ? AND id = ? AND is_owner = 0'),
    insertSession: db.prepare('INSERT INTO resident_sessions (token_hash, resident_id) VALUES (?, ?)'),
    setMood: db.prepare("UPDATE residents SET mood = ?, mood_updated_at = datetime('now') WHERE id = ?"),
    setBirthday: db.prepare('UPDATE residents SET birthday = ? WHERE id = ?'),
    setAvatar: db.prepare('UPDATE residents SET avatar = ? WHERE id = ?'),
    setGuestbook: db.prepare(`UPDATE residents SET message = ?, signature = ?, signed_at = datetime('now', 'subsec'),
      edited_at = CASE WHEN message IS NULL THEN edited_at ELSE datetime('now', 'subsec') END WHERE id = ?`),
    guestbook: db.prepare(`
      SELECT id, nickname, avatar, is_owner, birthday, message, signature, signed_at, edited_at, created_at,
             owner_reply, owner_reply_at, owner_heart, owner_heart_at
      FROM residents WHERE island_id = ? AND is_owner = 0 ORDER BY created_at`),   // move-in order, so editing keeps a card in place
    setReply: db.prepare(`UPDATE residents SET owner_reply = ?, owner_reply_at = CASE WHEN ? IS NULL THEN NULL ELSE datetime('now', 'subsec') END
      WHERE id = ? AND island_id = ? AND is_owner = 0`),
    setHeart: db.prepare(`UPDATE residents SET owner_heart = ?, owner_heart_at = CASE WHEN ? = 1 THEN datetime('now', 'subsec') ELSE NULL END
      WHERE id = ? AND island_id = ? AND is_owner = 0`),
    ownerResponse: db.prepare('SELECT owner_reply, owner_reply_at, owner_heart, owner_heart_at, last_seen_at, created_at FROM residents WHERE id = ?'),
    // New for the owner: messages written/edited and residents' comments since the owner last looked.
    guestbookNew: db.prepare(`
      SELECT (SELECT COUNT(*) FROM residents r WHERE r.island_id = i.id AND r.signed_at IS NOT NULL
                AND (i.guestbook_seen_at IS NULL OR r.signed_at > i.guestbook_seen_at))
           + (SELECT COUNT(*) FROM guestbook_comments c WHERE c.island_id = i.id AND c.author_id IS NOT NULL
                AND (i.guestbook_seen_at IS NULL OR c.created_at > i.guestbook_seen_at)) AS n
      FROM islands i WHERE i.id = ?`),
    listComments: db.prepare(`
      SELECT c.id, c.entry_id, c.author_id, c.body, c.created_at, a.nickname, a.avatar
      FROM guestbook_comments c LEFT JOIN residents a ON a.id = c.author_id
      WHERE c.island_id = ? ORDER BY c.created_at`),
    addComment: db.prepare('INSERT INTO guestbook_comments (id, island_id, entry_id, author_id, body) VALUES (?, ?, ?, ?, ?)'),
    getComment: db.prepare('SELECT * FROM guestbook_comments WHERE id = ?'),
    deleteComment: db.prepare('DELETE FROM guestbook_comments WHERE id = ?'),
    entryMessage: db.prepare('SELECT message FROM residents WHERE id = ?'),
    markGuestbookSeen: db.prepare("UPDATE islands SET guestbook_seen_at = datetime('now', 'subsec') WHERE id = ?"),
    markSeen: db.prepare("UPDATE residents SET last_seen_at = datetime('now') WHERE id = ?"),

    insertInvite: db.prepare('INSERT INTO invites (code, island_id, label) VALUES (?, ?, ?)'),
    getInvite: db.prepare(`
      SELECT i.code, i.island_id, i.used_by, i.revoked_at, s.name AS island_name
      FROM invites i JOIN islands s ON s.id = i.island_id WHERE i.code = ?`),
    listPendingInvites: db.prepare(`
      SELECT code, label, created_at FROM invites
      WHERE island_id = ? AND used_by IS NULL AND revoked_at IS NULL ORDER BY created_at`),
    usedInvites: db.prepare('SELECT code, used_by, label FROM invites WHERE island_id = ? AND used_by IS NOT NULL'),
    inviteForResident: db.prepare('SELECT code FROM invites WHERE used_by = ?'),
    useInvite: db.prepare(`
      UPDATE invites SET used_by = ?, used_at = datetime('now')
      WHERE code = ? AND used_by IS NULL AND revoked_at IS NULL`),
    revokeInvite: db.prepare(`
      UPDATE invites SET revoked_at = datetime('now')
      WHERE island_id = ? AND code = ? AND used_by IS NULL AND revoked_at IS NULL`),

    insertCare: db.prepare('INSERT INTO cares (resident_id, kind, mood_after) VALUES (?, ?, ?)'),
    caresSince: db.prepare(`
      SELECT id, kind, mood_after, created_at FROM cares
      WHERE resident_id = ? AND created_at >= ? ORDER BY id`),
    caresAfter: db.prepare('SELECT kind, created_at FROM cares WHERE resident_id = ? AND created_at > ?'),
    recentCares: db.prepare(`
      SELECT id, kind, mood_after, created_at FROM cares
      WHERE resident_id = ? ORDER BY id DESC LIMIT ?`),

    insertLetter: db.prepare('INSERT INTO letters (island_id, resident_id, kind, body) VALUES (?, ?, ?, ?)'),
    lastNudge: db.prepare(`
      SELECT created_at FROM letters WHERE resident_id = ? AND kind = 'nudge' ORDER BY id DESC LIMIT 1`),
    ownerLetters: db.prepare(`
      SELECT l.id, l.kind, l.body, l.created_at, l.read_at, r.id AS resident_id, r.nickname
      FROM letters l JOIN residents r ON r.id = l.resident_id
      WHERE l.island_id = ? ORDER BY l.id DESC LIMIT 50`),
    unreadCount: db.prepare('SELECT COUNT(*) AS n FROM letters WHERE island_id = ? AND read_at IS NULL'),
    markLettersRead: db.prepare("UPDATE letters SET read_at = datetime('now') WHERE island_id = ? AND read_at IS NULL"),
    residentLetters: db.prepare(`
      SELECT id, kind, body, created_at, read_at FROM letters WHERE resident_id = ? ORDER BY id DESC LIMIT 5`),

    listBuildings: db.prepare('SELECT kind, x, y, state FROM buildings WHERE island_id = ? ORDER BY created_at'),
    getBuilding: db.prepare('SELECT kind, x, y, state FROM buildings WHERE island_id = ? AND kind = ?'),
    insertBuilding: db.prepare('INSERT INTO buildings (island_id, kind, x, y) VALUES (?, ?, ?, ?)'),
    moveBuilding: db.prepare('UPDATE buildings SET x = ?, y = ? WHERE island_id = ? AND kind = ?'),
    setBuildingState: db.prepare('UPDATE buildings SET state = ? WHERE island_id = ? AND kind = ?'),

    getAnswer: db.prepare('SELECT id, prompt_id, body, created_at FROM task_answers WHERE resident_id = ? AND day = ?'),
    replaceAnswer: db.prepare("UPDATE task_answers SET prompt_id = ?, body = ?, created_at = datetime('now') WHERE id = ?"),
    deleteCommentsOf: db.prepare('DELETE FROM answer_comments WHERE answer_id = ?'),
    topicCount: db.prepare('SELECT COUNT(*) AS n FROM task_answers WHERE island_id = ? AND day = ? AND prompt_id = ?'),
    dayPromptCounts: db.prepare(`
      SELECT day, prompt_id, COUNT(*) AS n FROM task_answers WHERE island_id = ?
      GROUP BY day, prompt_id ORDER BY day DESC LIMIT 1000`),
    insertAnswer: db.prepare(
      'INSERT INTO task_answers (island_id, resident_id, day, prompt_id, body) VALUES (?, ?, ?, ?, ?)'
    ),
    islandAnswers: db.prepare(`
      SELECT a.id, a.day, a.prompt_id, a.body, a.created_at, r.id AS resident_id, r.nickname, r.avatar
      FROM task_answers a JOIN residents r ON r.id = a.resident_id
      WHERE a.island_id = ? ORDER BY a.id DESC LIMIT 60`),
    answersOnDay: db.prepare('SELECT COUNT(*) AS n FROM task_answers WHERE island_id = ? AND day = ?'),
    dayAnswers: db.prepare(`
      SELECT a.id, a.prompt_id, a.body, a.created_at, r.id AS resident_id, r.nickname, r.avatar, r.worn
      FROM task_answers a JOIN residents r ON r.id = a.resident_id
      WHERE a.island_id = ? AND a.day = ? ORDER BY a.created_at, a.id`),
    answerDays: db.prepare(`
      SELECT day, COUNT(*) AS n FROM task_answers WHERE island_id = ?
      GROUP BY day ORDER BY day DESC LIMIT 400`),
    dayAnswerComments: db.prepare(`
      SELECT c.id, c.answer_id, c.author_id, c.body, c.created_at, r.nickname, r.avatar
      FROM answer_comments c JOIN task_answers a ON a.id = c.answer_id
      LEFT JOIN residents r ON r.id = c.author_id
      WHERE a.island_id = ? AND a.day = ? ORDER BY c.created_at`),
    answerById: db.prepare('SELECT * FROM task_answers WHERE id = ?'),
    dayQuestion: db.prepare('SELECT body FROM day_questions WHERE island_id = ? AND day = ?'),
    setDayQuestion: db.prepare(`
      INSERT INTO day_questions (island_id, day, body) VALUES (?, ?, ?)
      ON CONFLICT (island_id, day) DO UPDATE SET body = excluded.body, created_at = datetime('now', 'subsec')`),
    // Undo what today's answers paid, so answering the new question pays again (never below 0).
    refundDayWallets: db.prepare(`
      UPDATE residents SET wallet = MAX(wallet - ?, 0)
      WHERE id IN (SELECT resident_id FROM task_answers WHERE island_id = ? AND day = ?)`),
    refundDayCoins: db.prepare('UPDATE islands SET coins = MAX(coins - ?, 0) WHERE id = ?'),
    deleteDayAnswers: db.prepare('DELETE FROM task_answers WHERE island_id = ? AND day = ?'),
    addAnswerComment: db.prepare('INSERT INTO answer_comments (id, island_id, answer_id, author_id, body) VALUES (?, ?, ?, ?, ?)'),
    getAnswerComment: db.prepare('SELECT * FROM answer_comments WHERE id = ?'),
    deleteAnswerComment: db.prepare('DELETE FROM answer_comments WHERE id = ?'),

    insertNotice: db.prepare('INSERT INTO notices (island_id, body) VALUES (?, ?)'),
    listNotices: db.prepare('SELECT id, body, created_at FROM notices WHERE island_id = ? ORDER BY id DESC LIMIT 10'),

    insertTreat: db.prepare(
      'INSERT INTO treats (island_id, resident_id, kind, item, mood_gain, day) VALUES (?, ?, ?, ?, ?, ?)'
    ),
    treatOnDay: db.prepare('SELECT 1 FROM treats WHERE resident_id = ? AND kind = ? AND day = ?'),
    treatsToday: db.prepare('SELECT resident_id, kind FROM treats WHERE island_id = ? AND day = ?'),
    treatsSince: db.prepare(`
      SELECT id, kind, item, mood_gain, created_at FROM treats
      WHERE resident_id = ? AND created_at >= ? ORDER BY id`),
    recentTreats: db.prepare(`
      SELECT id, kind, item, mood_gain, created_at FROM treats WHERE resident_id = ? ORDER BY id DESC LIMIT 5`),

    insertWatering: db.prepare('INSERT INTO garden_waterings (island_id, resident_id, day) VALUES (?, ?, ?)'),
    wateredOn: db.prepare('SELECT 1 FROM garden_waterings WHERE resident_id = ? AND day = ?'),
  };

  const toResident = (r) => r && {
    id: r.id,
    nickname: r.nickname,
    avatar: normalizeAvatar(JSON.parse(r.avatar)),
    is_owner: !!r.is_owner,
    created_at: r.created_at,
    birthday: r.birthday ?? null,
    signed: !!r.signed_at,
    worn: parseWorn(r.worn),
    // The owner's own avatar has no mood meter.
    mood: r.is_owner ? null : effectiveMood(r.mood, r.mood_updated_at ?? r.created_at),
  };
  const toBuilding = (b) => ({ kind: b.kind, x: b.x, y: b.y, state: JSON.parse(b.state) });

  function tx(fn) {
    db.exec('BEGIN');
    try {
      const out = fn();
      db.exec(out?.error ? 'ROLLBACK' : 'COMMIT');
      return out;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const islandTz = (island) => island.time_zone || RULES.defaultTimeZone;
  const today = (island) => dayIn(islandTz(island));

  // Spend coins inside a transaction. Returns an error object if short.
  function spend(island, cost) {
    const coins = q.getIsland.get(island.id).coins;
    if (coins < cost) return { error: 'notEnoughCoins', vars: { need: cost, have: coins } };
    q.addCoins.run(-cost, island.id);
    return null;
  }

  function addMood(residentId, gain) {
    const r = toResident(q.getResident.get(residentId));
    const mood = Math.min(RULES.moodMax, r.mood + gain);
    q.setMood.run(mood, residentId);
    return mood;
  }

  return {
    // ----- Islands -----
    createIsland(id, name, ownerTokenHash, timeZone) {
      q.insertIsland.run(id, name, ownerTokenHash, timeZone, RULES.coinsStart, RULES.energyMax);
      return q.getIsland.get(id);
    },
    getIsland: (id) => q.getIsland.get(id),
    renameIsland: (id, name) => { q.rename.run(name, id); return q.getIsland.get(id); },
    islandTz,
    today,
    friendCount: (islandId) => q.friendCount.get(islandId).n,

    expand(island) {
      return tx(() => {
        if (island.level >= RULES.levels.length) return { error: 'expandMax' };
        const have = q.friendCount.get(island.id).n;
        if (have < RULES.expandResidents) return { error: 'expandNeedResidents', vars: { need: RULES.expandResidents, have } };
        const err = spend(island, RULES.expandCost);
        if (err) return err;
        q.setLevel.run(island.level + 1, island.id);
        return { level: island.level + 1 };
      });
    },

    // ----- Residents -----
    listResidents: (islandId) => q.listResidents.all(islandId).map(toResident),
    getResidentRow: (id) => q.getResident.get(id),
    residentByToken: (islandId, hash) => q.residentByToken.get(islandId, hash),
    ownerResident: (islandId) => q.ownerResident.get(islandId),
    addOwnerResident(id, islandId, nickname, avatar, birthday) {
      q.insertResident.run(id, islandId, nickname, JSON.stringify(avatar), 1, birthday);
      return toResident(q.getResident.get(id));
    },
    removeResident: (islandId, id) => q.deleteResident.run(islandId, id).changes > 0,
    setBirthday: (residentId, birthday) => q.setBirthday.run(birthday, residentId),
    setAvatar: (residentId, avatar) => q.setAvatar.run(JSON.stringify(avatar), residentId),

    // ----- Guestbook -----
    setGuestbook: (residentId, message, signature) => q.setGuestbook.run(message, signature, residentId),
    guestbook: (islandId) => q.guestbook.all(islandId).map((r) => ({
      id: r.id, nickname: r.nickname, avatar: normalizeAvatar(JSON.parse(r.avatar)),
      birthday: r.birthday, message: r.message, signature: r.signature, signed_at: r.signed_at, edited_at: r.edited_at,
      reply: r.owner_reply, reply_at: r.owner_reply_at, heart: !!r.owner_heart,
    })),
    setReply: (islandId, rid, reply) => q.setReply.run(reply, reply, rid, islandId).changes > 0,
    setHeart: (islandId, rid, on) => q.setHeart.run(on ? 1 : 0, on ? 1 : 0, rid, islandId).changes > 0,
    // What the owner did with this resident's message (for the resident's own view).
    ownerResponse(rid) {
      const r = q.ownerResponse.get(rid);
      const since = r.last_seen_at ?? r.created_at;
      return {
        reply: r.owner_reply, reply_at: r.owner_reply_at, heart: !!r.owner_heart,
        newReply: !!(r.owner_reply_at && r.owner_reply_at >= since),
        newHeart: !!(r.owner_heart && r.owner_heart_at && r.owner_heart_at >= since),
      };
    },
    guestbookNew: (islandId) => q.guestbookNew.get(islandId)?.n ?? 0,
    comments: (islandId) => q.listComments.all(islandId).map((c) => ({
      id: c.id, entry_id: c.entry_id, author_id: c.author_id, body: c.body, created_at: c.created_at,
      nickname: c.nickname, avatar: c.avatar ? normalizeAvatar(JSON.parse(c.avatar)) : null,
    })),
    addComment: (id, islandId, entryId, authorId, body) => q.addComment.run(id, islandId, entryId, authorId, body),
    getComment: (id) => q.getComment.get(id),
    deleteComment: (id) => q.deleteComment.run(id),
    entryMessage: (residentId) => q.entryMessage.get(residentId)?.message ?? null,
    markGuestbookSeen: (islandId) => q.markGuestbookSeen.run(islandId),

    // ----- Invites -----
    createInvite(code, islandId, label = null) {
      q.insertInvite.run(code, islandId, label);
      return { code, label };
    },
    listPendingInvites: (islandId) => q.listPendingInvites.all(islandId),
    revokeInvite: (islandId, code) => q.revokeInvite.run(islandId, code).changes > 0,
    residentLinks: (islandId) => Object.fromEntries(q.usedInvites.all(islandId).map((r) => [r.used_by, r.code])),
    inviteLabels: (islandId) => Object.fromEntries(q.usedInvites.all(islandId).filter((r) => r.label).map((r) => [r.used_by, r.label])),
    linkForResident: (residentId) => q.inviteForResident.get(residentId)?.code ?? null,
    lookupInvite(code) {
      const invite = q.getInvite.get(code);
      if (!invite || invite.revoked_at) return { state: 'dead' };
      if (!invite.used_by) return { state: 'open', invite };
      const resident = q.getResident.get(invite.used_by);
      return resident ? { state: 'used', invite, resident: toResident(resident) } : { state: 'dead' };
    },
    acceptInvite(code, residentId, nickname, avatar, birthday, message, signature, tokenHash) {
      const invite = q.getInvite.get(code);
      if (!invite) return { error: 'inviteGone' };
      return tx(() => {
        q.insertResident.run(residentId, invite.island_id, nickname, JSON.stringify(avatar), 0, birthday);
        if (q.useInvite.run(residentId, code).changes !== 1) return { error: 'inviteUsed' };
        q.setGuestbook.run(message, signature, residentId);
        q.insertSession.run(tokenHash, residentId);
        return { islandId: invite.island_id, resident: toResident(q.getResident.get(residentId)) };
      });
    },
    resumeInvite(code, tokenHash) {
      const found = this.lookupInvite(code);
      if (found.state !== 'used') return null;
      q.insertSession.run(tokenHash, found.resident.id);
      return { islandId: found.invite.island_id, resident: found.resident };
    },

    // ----- Energy & care -----
    energy(island) {
      const st = energyState(island.owner_energy, island.owner_energy_at ?? island.created_at);
      return { value: st.value, max: RULES.energyMax, nextPointAt: st.nextPointAt && new Date(st.nextPointAt).toISOString() };
    },
    // Kinds of care this resident already got today (island day).
    doneToday(island, residentId) {
      const day = today(island);
      const since = toSqlTime(Date.now() - 2 * 86400_000);
      return [...new Set(q.caresAfter.all(residentId, since)
        .filter((c) => dayIn(islandTz(island), sqlTimeMs(c.created_at)) === day)
        .map((c) => c.kind))];
    },
    care(island, residentId, kind, cost) {
      return tx(() => {
        const fresh = q.getIsland.get(island.id);
        const st = energyState(fresh.owner_energy, fresh.owner_energy_at ?? fresh.created_at);
        const r = toResident(q.getResident.get(residentId));
        if (this.doneToday(island, residentId).includes(kind)) return { error: 'careDone', vars: { kind } };
        if (r.mood >= RULES.moodMax) return { error: 'moodFull', vars: { name: r.nickname } };
        if (st.value < cost) return { error: 'noEnergy', vars: { need: cost, have: st.value } };
        q.setEnergy.run(st.value - cost, toSqlTime(st.carryAt), island.id);
        const mood = addMood(residentId, RULES.careBonus);
        q.insertCare.run(residentId, kind, mood);
        return { mood };
      });
    },
    unseenCares(residentId) {
      const r = q.getResident.get(residentId);
      return q.caresSince.all(residentId, r.last_seen_at ?? r.created_at);
    },
    unseenTreats(residentId) {
      const r = q.getResident.get(residentId);
      return q.treatsSince.all(residentId, r.last_seen_at ?? r.created_at);
    },
    recentCares: (residentId, limit = 5) => q.recentCares.all(residentId, limit),
    recentTreats: (residentId) => q.recentTreats.all(residentId),
    markSeen: (residentId) => q.markSeen.run(residentId),

    // ----- Mailbox -----
    lastNudgeAt: (residentId) => q.lastNudge.get(residentId)?.created_at ?? null,
    addLetter: (islandId, residentId, kind, body) => q.insertLetter.run(islandId, residentId, kind, body),
    ownerLetters: (islandId) => q.ownerLetters.all(islandId),
    unreadCount: (islandId) => q.unreadCount.get(islandId).n,
    markLettersRead: (islandId) => q.markLettersRead.run(islandId).changes,
    residentLetters: (residentId) => q.residentLetters.all(residentId),

    // ----- Buildings -----
    listBuildings: (islandId) => q.listBuildings.all(islandId).map(toBuilding),
    getBuilding(islandId, kind) {
      const b = q.getBuilding.get(islandId, kind);
      return b ? toBuilding(b) : null;
    },
    build(island, kind, x, y) {
      return tx(() => {
        if (q.getBuilding.get(island.id, kind)) return { error: 'alreadyBuilt' };
        const err = spend(island, BUILDINGS[kind].cost);
        if (err) return err;
        q.insertBuilding.run(island.id, kind, x, y);
        if (kind === 'garden') q.setBuildingState.run(JSON.stringify({ water: 0 }), island.id, kind);
        return { building: toBuilding(q.getBuilding.get(island.id, kind)) };
      });
    },
    moveBuilding: (islandId, kind, x, y) => q.moveBuilding.run(x, y, islandId, kind).changes > 0,

    // Board
    addNotice: (islandId, body) => q.insertNotice.run(islandId, body),
    listNotices: (islandId) => q.listNotices.all(islandId),

    // Café: owner treats a resident to a drink (coins → mood), once per resident per day.
    treatDrink(island, residentId, item) {
      return tx(() => {
        if (!q.getBuilding.get(island.id, 'cafe')) return { error: 'notBuilt' };
        const r = toResident(q.getResident.get(residentId));
        const day = today(island);
        if (q.treatOnDay.get(residentId, 'drink', day)) return { error: 'treatDone', vars: { name: r.nickname } };
        const err = spend(island, CAFE.cost);
        if (err) return err;
        const mood = addMood(residentId, CAFE.mood);
        q.insertTreat.run(island.id, residentId, 'drink', item, CAFE.mood, day);
        return { mood };
      });
    },
    // Gift shop: owner sends a gift; mood gain doubles around the resident's birthday.
    sendGift(island, residentId, item) {
      return tx(() => {
        if (!q.getBuilding.get(island.id, 'gifts')) return { error: 'notBuilt' };
        const r = toResident(q.getResident.get(residentId));
        const day = today(island);
        if (q.treatOnDay.get(residentId, 'gift', day)) return { error: 'giftDone', vars: { name: r.nickname } };
        const g = GIFTS[item];
        const err = spend(island, g.cost);
        if (err) return err;
        const gain = nearBirthday(r.birthday, day) ? g.mood * GIFTS.birthdayMultiplier : g.mood;
        const mood = addMood(residentId, gain);
        q.insertTreat.run(island.id, residentId, 'gift', item, gain, day);
        return { mood, gain };
      });
    },
    treatsToday: (island) => q.treatsToday.all(island.id, today(island)),

    // Garden: residents water once per day; owner harvests coins when it blooms.
    water(island, residentId) {
      return tx(() => {
        const g = q.getBuilding.get(island.id, 'garden');
        if (!g) return { error: 'notBuilt' };
        const day = today(island);
        if (q.wateredOn.get(residentId, day)) return { error: 'wateredToday' };
        q.insertWatering.run(island.id, residentId, day);
        const state = JSON.parse(g.state);
        state.water = Math.min(GARDEN.goal, (state.water || 0) + 1);
        q.setBuildingState.run(JSON.stringify(state), island.id, 'garden');
        return { water: state.water };
      });
    },
    wateredToday: (island, residentId) => !!q.wateredOn.get(residentId, today(island)),
    harvest(island) {
      return tx(() => {
        const g = q.getBuilding.get(island.id, 'garden');
        if (!g) return { error: 'notBuilt' };
        const state = JSON.parse(g.state);
        if ((state.water || 0) < GARDEN.goal) return { error: 'gardenNotReady' };
        state.water = 0;
        state.harvests = (state.harvests || 0) + 1;
        q.setBuildingState.run(JSON.stringify(state), island.id, 'garden');
        q.addCoins.run(GARDEN.harvest, island.id);
        return { coins: GARDEN.harvest };
      });
    },

    // ----- Daily tasks -----
    answerFor: (residentId, day) => q.getAnswer.get(residentId, day) ?? null,
    answerTask(island, residentId, promptId, body) {
      return tx(() => {
        const day = today(island);
        const old = q.getAnswer.get(residentId, day);
        if (old?.prompt_id === promptId) return { error: 'taskDone' };
        if (old) {
          // An answer to an earlier question today (before one-topic-a-day): replace it.
          // It was already paid for, so no coins this time.
          q.deleteCommentsOf.run(old.id);
          q.replaceAnswer.run(promptId, body, old.id);
          return { reward: 0 };
        }
        q.insertAnswer.run(island.id, residentId, day, promptId, body);
        q.addCoins.run(RULES.taskReward, island.id);
        q.addWallet.run(RULES.taskGiftCoins, residentId);   // the resident earns a present
        return { reward: RULES.taskReward };
      });
    },
    islandAnswers: (islandId) => q.islandAnswers.all(islandId),

    // ----- Presents & wearables -----
    wallet: (residentId) => q.getResident.get(residentId)?.wallet ?? 0,
    // One member (owner included) buys a wearable for another. Errors are message keys.
    givePresent(id, island, fromId, toId, item) {
      return tx(() => {
        if (!WEARABLES[item]) return { error: 'presentUnknown' };
        if (fromId === toId) return { error: 'presentSelf' };
        const to = q.getResident.get(toId);
        if (!to || to.island_id !== island.id) return { error: 'noResident', status: 404 };
        const price = RULES.presentPrice;
        if (!q.spendWallet.run(price, fromId, price).changes) return { error: 'presentNoCoins', vars: { n: price } };
        q.insertPresent.run(id, island.id, toId, fromId, item);
        return { wallet: q.getResident.get(fromId).wallet };
      });
    },
    // Put on (item) or take off (item = null) whatever is in a slot.
    wear(residentId, slot, item) {
      const r = q.getResident.get(residentId);
      const worn = parseWorn(r.worn);
      if (item) {
        if (WEARABLES[item]?.slot !== slot) return { error: 'presentUnknown' };
        if (!q.ownsItem.get(residentId, item)) return { error: 'wearNotOwned' };
        worn[slot] = item;
      } else {
        delete worn[slot];
      }
      q.setWorn.run(JSON.stringify(worn), residentId);
      return { worn };
    },
    inventory: (residentId) => q.inventory.all(residentId),
    unseenPresents: (residentId) => q.unseenPresents.all(residentId),
    markPresentsSeen: (residentId) => q.markPresentsSeen.run(residentId),
    answersToday: (island) => q.answersOnDay.get(island.id, today(island)).n,
    // The notice board's daily shares: one day's answers with their comments.
    dayAnswers: (islandId, day) => q.dayAnswers.all(islandId, day).map((a) => ({
      ...a, avatar: normalizeAvatar(JSON.parse(a.avatar)), worn: parseWorn(a.worn),
    })),
    answerDays: (islandId) => q.answerDays.all(islandId),
    topicCount: (islandId, day, promptId) => q.topicCount.get(islandId, day, promptId).n,
    dayPromptCounts: (islandId) => q.dayPromptCounts.all(islandId),
    dayAnswerComments: (islandId, day) => q.dayAnswerComments.all(islandId, day).map((c) => ({
      ...c, avatar: c.avatar ? normalizeAvatar(JSON.parse(c.avatar)) : null,
    })),
    answerById: (id) => q.answerById.get(id),
    dayQuestion: (islandId, day) => q.dayQuestion.get(islandId, day)?.body ?? null,
    // The owner asks a new question for today: today's answers (and their
    // comments) are cleared and their coins taken back, so everyone starts over.
    askToday(island, body) {
      return tx(() => {
        const day = today(island);
        const n = q.answersOnDay.get(island.id, day).n;
        q.refundDayWallets.run(RULES.taskGiftCoins, island.id, day);
        q.refundDayCoins.run(RULES.taskReward * n, island.id);
        q.deleteDayAnswers.run(island.id, day);    // comments go with them (ON DELETE CASCADE)
        q.setDayQuestion.run(island.id, day, body);
        return { cleared: n };
      });
    },
    addAnswerComment: (id, islandId, answerId, authorId, body) => q.addAnswerComment.run(id, islandId, answerId, authorId, body),
    getAnswerComment: (id) => q.getAnswerComment.get(id),
    deleteAnswerComment: (id) => q.deleteAnswerComment.run(id),

    close: () => db.close(),
  };
}
