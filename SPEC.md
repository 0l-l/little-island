# Little Island — SPEC

CMU 15-114 Project 3. Status: **v0.8** (a living yearbook: guestbook + signatures, owner replies & hearts, printable PDF yearbook, richer avatars; plus map, coins, buildings, birthdays, day/night, EN/中文)

**Positioning: a living yearbook for graduation.** Like the autograph books friends passed around before going separate ways — but alive. You create an island; friends move in, **leave you a message and a signature in the guestbook**, and keep living on the island after everyone has left.

Little Island is a phone-friendly web game. You create an island on your device, and **that device is the owner**. The owner sends single-use invite links; a friend opens one, makes a little resident (nickname, an optional birthday without a year, and a detailed look), **writes a message to the owner with an optional hand-drawn signature**, and moves in. The messages live on the island’s **guestbook board**, which opens as a yearbook of note cards. Residents wander around and wave when tapped.

Every day each resident gets a small friendship **question** (e.g. “What was your first impression of the island owner?”). Answering earns the owner **coins**. The owner spends coins on **buildings** — each with its own interaction — and can **expand** the island once 5 friends live there. The owner also **plays with residents** (costs energy, raises their mood). Everyone can see the island’s **birthdays** with reminders. The light changes with the viewer’s time of day. The UI is in **English by default** with a **中文** switch.

## Roles

| Role | Who | Can |
| --- | --- | --- |
| **Owner** | The device that created the island (owner token in `localStorage`) | Play with residents, buy/move buildings, use the café and gift shop, post notices, harvest the garden, read mail and today’s shares, invite/remove residents, expand the island, move in with their own avatar |
| **Resident** | A friend who used an invite (one resident token per device) | Write/edit their guestbook message and signature, change their look, answer today’s question, water the garden, see their mood, remind the owner, write letters, see birthdays and edit their own, copy their return link. Cannot run the island |
| **Stranger** | No token | Sees “This island needs an invite” |

- Identity is per device: tokens live in `localStorage`; the server keeps only SHA-256 hashes.
- `/i/:id` is not an invite. `/join/:code` is: first use moves a friend in, then it becomes **that friend’s personal return link** (works on any device; dies if the owner moves them out).

## Game rules (editable)

All numbers live in the `EDIT ME` block at the top of `server/rules.js`.

| Rule | Default |
| --- | --- |
| New resident mood / max | 60 / 100 |
| Mood decay | −10 every 12 hours |
| Owner energy | max 1000, +1 every 6 minutes |
| Care (walk / snack / pat) | energy −30 / −20 / −10, mood +10 each; each kind **once per resident per day** |
| Starting coins | 10000 (islands made before this change were topped up once: energy full, coins raised to 10000) |
| Daily question reward | +20 coins to the owner per answer (one question per resident per day) |
| Buildings | Notice board 50 · Garden 120 · Café 200 · Gift shop 250 (one of each) |
| Café | 15 coins → mood +10, one drink per resident per day |
| Gift shop | The wearable presents (10 wallet coins each), the same shop for everyone. The old owner-only Card / Flowers / Cake mood gifts are no longer in the UI (the `/residents/:id/gift` route is unused) |
| Garden | 6 waterings (each resident once a day) → owner harvests 80 coins, then it starts over |
| Island size | Level 1: 1600×1100 px · Level 2: 2200×1500 px (needs 5 friends + 500 coins) |
| A “day” | Ends at midnight in the **owner’s time zone** (sent when the island is created). Older islands use `America/New_York` |
| Birthday reminders | Within 7 days |
| Personal wallet | Everyone with an avatar, **the owner too**, starts at 0 and gets +10 coins for answering their own daily question. This is separate from the island's coins |
| Presents | Every wearable costs 10 coins (one answer = one present for a friend) |
| Nudge cooldown / letter / answer / notice length | 60 min / 200 / 200 / 140 characters |

Mood decay and energy regeneration need no timers: the database stores *(value, time set)* and the current value is computed when read.

Daily questions are in `server/tasks.js`: 40 small, random, friendship-flavored prompts (first impressions, nicknames, inside jokes, “guess the owner’s café order”…), each in English and Chinese. Retired prompts stay in an archive so old answers still show their question. **Everyone on an island gets the same question each day**, picked from `hash(islandId + day)`, so it is a shared topic. **Questions never say “the owner” / 岛主.** A question written about the owner names a random person on the island instead (the owner too, by their avatar’s name): one person per island per day, picked from `hash(islandId + day)` among those who moved in before that day, so everyone sees the same wording all day (`personOfDay()` in `server/index.js`).

**Answer first.** You see a day’s answers, and can comment on them, only after answering that day’s question yourself. Until then the panel shows “Answer today’s question first…” with how many people answered and an **Answer it too** button; past days you didn’t answer stay closed. The server enforces this (`locked: true`, no answer text sent; commenting returns `403 answerFirst`). An owner without an avatar can’t answer, so they always see everything and can tidy up comments.

**Only one question a day is shown.** Answers to any other question (from before this rule, when each person had their own) are hidden on the board, not counted, and leave no calendar dot. Someone whose answer today was to another question sees today’s topic as unanswered and can answer it; that replaces the old answer without paying again.

**The owner can ask their own question for today** (Today panel → “Ask a different question today”, tap twice to confirm). Everyone gets it instead, and today’s answers and their comments are cleared. The coins those answers paid are taken back (resident wallet −10, island −20 each, never below 0), so answering the new question pays again. Stored in `day_questions`; answers point to it as prompt id `custom:<day>`.

### Today’s topic (the board building)

Answers are no longer just for the owner: everyone on the island reads them on the **Today’s topic** board (the building formerly called the notice board; its key in code is still `board`). Its label on the map is a personal reminder, not a count: “Today’s topic” once you have answered today’s question, or a red “Today’s topic · not answered yet” if you haven’t (the panel then also says so, with an **Answer it too** button). An owner without an avatar just sees “Today’s topic”. Tapping it shows today’s question (`todayTopic` in the island view, the same for everyone, including the owner’s own question), the owner’s notices below it, and a **Read everyone’s answers** button (the Today panel has the same button, so it works before the board is built). The **Today’s topic** panel has a small month **calendar** (days with answers have a dot; future days are off), the day’s **topic**, and every **answer** with a comment thread under it. Anyone on the island can comment; you can delete your own comment, and the owner can delete any. Code: `public/js/shares.js`.

## Guestbook (the heart of the game)

- A big **guestbook board** stands near the top of every island — free, always there. Its notes multiply as friends sign. The owner sees “Guestbook · N new” and a dock badge when someone signs or edits.
- Tapping it (or the **Guestbook / Book** dock button) opens the **yearbook**: a lined notebook page with one taped, slightly tilted note card per friend — avatar, name, message in the hand-drawn font, signature image (or “— name”), date. Friends who have not signed yet show as faded cards. Everyone on the island can read it.
- **Moving in requires a message** to the owner (≤ 1000 characters, `RULES.messageMaxLength`). On a card, a message taller than `--note-max` scrolls inside the card, with a fade and a “Scroll for more” hint until the end. The **signature** is optional: a drawing pad (finger, mouse or pen) that saves a transparent PNG.
- Residents can **edit** their message and signature any time (their card in the yearbook, or **Me → Edit my message**). An edited message shows “· edited” next to its time (`edited_at`, set only when an existing message changes) and keeps its place: cards are in move-in order. Residents who moved in before the guestbook existed get a “Sign the guestbook” prompt each visit (with “Later”) and a “!” on the dock button until they sign.
- The owner does not sign their own guestbook, but can **heart** and **reply to** each message (one line, ≤ 140 characters) right on the card: a heart sticker appears in the corner and the reply shows as a dashed note labelled “Reply from {owner}”. Tap again to un-heart; saving an empty reply removes it. The resident sees both on their card, and their next **welcome-back** screen says “The owner hearted your guestbook message” / “The owner replied: …”.
- **Comments:** everyone on the island (owner and residents) can comment under any written message, as often as they like (≤ 300 characters, `RULES.commentMaxLength`). Each comment shows the author’s head, name (an “Owner” tag for the owner), time and text; a long thread scrolls inside the card (`--comments-max`). Authors can delete their own comments; the owner can delete any. Residents’ new comments count toward the owner’s “new” guestbook badge. Comments go away when their author or the card’s resident moves out. Not printed in the PDF yearbook.

## Presents between residents

Tap another resident on the map: they wave and a **visit** panel opens with what they are wearing and a small shop. Each item shows that friend trying it on. One daily answer earns 10 coins, which buys one present. The friend gets a note next time (“Ann gave you wings!”) with a **Wear it** button, and keeps everything in **Me → My presents**, where a tap puts an item on or takes it off. Worn items show on the map for everyone, the owner too.

| Item | Slot |
| --- | --- |
| heart shades | face |
| crown · halo · bunny ears · flower crown | head (replaces the hat) |
| wings · hero cape | back (behind the body) |
| heart balloon · star wand | hand |

One item per slot. Items and slots are in `server/rules.js` (`WEARABLES`); the drawings are in `public/js/avatar.js` (`WEAR`). Presents only go to people on the same island, never to yourself, and a failed present costs nothing.

**The owner joins in like everyone else** (a group admin, but the same kind of member): once the owner has made their own avatar, they answer the daily question in **Today** (which also links to everyone's answers), get the same 10 coins, send presents from a friend's care panel (**Send {name} a present**), receive presents, and wear them from **Me** or by tapping their own avatar. Without an avatar these return `409 ownerNoAvatar`. The HUD coin chip still shows the island's coins; the owner's wallet is shown in the shop and in **Me**.

## Printable yearbook (PDF)

- **Export PDF** in the yearbook opens `/i/:id/yearbook` in a new tab: the guestbook laid out as **A4 pages** in the same colored-pencil style (paper grain, hand-drawn page frame, notebook lines, pencil avatars, taped note cards, hand-drawn fonts).
  - **Cover:** island name, “A yearbook of N messages”, everyone standing on a hand-drawn island (owner first), “Kept by {owner}”, date.
  - **Message pages:** two friends per page — big avatar, name, birthday, message, signature, date, the owner’s heart and reply. Page numbers at the bottom. A long message (message + reply over 260 characters) gets a page to itself with slightly smaller type (15 pt; 13 pt over 700), so nothing is cut off.
  - **Back page:** “Everyone on {island}” with every resident, a closing line, a little island doodle, print date.
- **Save as PDF** waits for the fonts, then opens the browser’s print dialog; choose “Save as PDF” (turn on “Background graphics” if colors are missing). Using the browser keeps everything vector and selectable and needs no extra software.
- Owner and residents can both export; strangers get “Only people who live on this island can open its yearbook.” Follows the chosen language.
- Styles: `public/css/print.css` (`@page { size: A4; margin: 0 }`, `print-color-adjust: exact`); layout code: `public/js/print.js`.

## Avatars

Options live in `public/js/avatar-options.js`, shared by the browser and the server (the server validates against the same lists; unknown values fall back to defaults). Colors are CSS variables in `style.css`.

| Group | Options |
| --- | --- |
| Skin | peach, fair, tan, brown, deep, pink, mint, sky |
| Eyes | dots, happy, sleepy, sparkly, wink |
| Hairstyle | none, short, bob, long, bun, curly, spiky, twin tails |
| Hair color | black, brown, blonde, ginger, pink, blue, lilac, white |
| Outfit color | peach, mint, sky, lilac, butter, rose, navy, white, green, coral |
| Pattern | plain, stripes, dots |
| Hat | none, grad cap, beanie, cap, leaf, bow, crown, flower crown |
| Accessory | none, glasses, sunglasses, scarf, bow tie, flower, headphones |

The maker has four tabs (Face · Hair · Outfit · Extras) and a **Surprise me** button. Style options show a zoomed-in thumbnail of *your* resident wearing that option; colors are swatches. Anyone who lives on the island can **Edit my look** later (resident: Me panel; owner: Residents panel). Avatars saved before v7 (`{ body, hat }`) are converted on read so they look the same as before.

## Screens

**Full-screen map.** The island is bigger than the screen. Drag with mouse or finger, use the mouse wheel, or arrow keys to look around. A drag never counts as a tap.

- **HUD (top):** home, island name + role, language switch (中 / EN), then the owner’s energy bar + coins, or the resident’s mood bar, and a sun/moon chip for the time of day (hover: time until the island’s new day).
- **Birthday banner:** shown when someone’s birthday is today; anyone with an avatar gets a “Send a gift” button (opens the gift shop) if the gift shop exists.
- **Dock (bottom)**, opens one panel at a time (right side on desktop, bottom sheet on phones; tap again, ×, the backdrop or Esc to close):
  - Owner: **Guestbook · Mail · Shares · Build · Residents · Birthdays**
  - Resident: **Guestbook · Today · Mood · Write · Birthdays · Me** (look, guestbook message, return link)
  - On narrow phones the six buttons share the width and long labels switch to short ones (Book, B-days, People).
- **On the map:** tap a resident (owner → “Play with X” panel; resident → own mood or a wave), tap a building (its own panel), tap the mailbox (owner → mail; resident → write).

**Day and night** follow the viewer’s own clock: dawn 5–7, day 7–17, dusk 17–19, night 19–5. A multiply tint darkens the map, stars appear on the sea, and building windows light up with a warm glow.

**Colored-pencil style** (`public/js/sketch.js`, `style.css`): SVG filters for wobbly lines and pencil grain, hatched sea, stippled sand, hand-drawn tufts, flowers and palms, paper texture and wobbly borders. Display font Patrick Hand / ZCOOL KuaiLe (Chinese), body Nunito / Noto Sans SC. All colors, fonts, sizes and timings are in the `EDIT ME` block of `style.css`.

## Buildings

Bought in **Build**. A new building goes to a free spot near the middle of the view. **Move buildings** turns on edit mode: buildings jiggle and can be dragged (only onto the sand/grass; outline turns red off the island). Positions are saved as % of the island, so they keep their place when the island expands.

| Building | Owner | Resident |
| --- | --- | --- |
| Notice board | Post a notice (≤140 chars) | Read notices |
| Garden | See progress, **Harvest** at 6/6 (+80 coins) | **Water** once a day; plants grow sprout → leaves → buds → flowers |
| Café | Pick a resident + Latte / Cocoa / Flower tea (15 coins, mood +10) | See drinks received |
| Gift shop | Same as residents: everyone else on the island (birthdays soonest first, with what they wear) → **Pick a present** opens the try-on shop for that person | Same shop: pick someone, try presents on them, give one with your own coins |

Drinks and gifts also appear on the resident’s **welcome-back screen**, next to the owner’s cares.

## Core flows

1. **Create island** on `/` → `POST /api/islands { name, timeZone }` → owner token saved → `/i/:id`. The owner can rename it later with the pencil next to the name (`PATCH /api/islands/:id`); residents see the new name on their next refresh.
2. **Invite**: Residents panel → optional “Who is it for?” note (≤ 30 characters, only the owner sees it) → “New invite link” → `/join/<code>`, copy or take back. Pending links are listed newest first with their note and creation time; after a friend moves in, their resident row keeps “invite: {note}” so the owner can tell who came from which link.
3. **Move in**: friend opens the link → nickname, **birthday (optional: month + day, no year)**, look (4 tabs) → **guestbook message (required) + optional signature** → `POST /api/invites/:code/accept` → resident token saved → `/i/:id`. Reopening the link later (any device) → “Welcome back” → `POST /api/invites/:code/resume`.
4. **Daily question** (everyone with an avatar, Today): answer → `POST /api/islands/:id/task` → island +20 coins, and the person who answered +10 wallet coins. The Today button has a dot until answered. Everyone reads the answers on the notice board (Daily shares), by day.
5. **Build** (owner): buy → appears on the map → optional move → each building’s panel as above.
6. **Play** (owner): tap a resident → three cares with energy cost and status (available / done today / not enough energy / mood full).
7. **Welcome back** (resident): first load shows everything since their last visit (cares, drinks, gifts) with the mood gained; “Enter the island” marks it seen.
8. **Birthdays** (everyone): list sorted by the next birthday (“Today!”, “Tomorrow”, “in N days”). Only people who shared a birthday are listed; there is no year, so no age. The dock badge counts birthdays within 7 days. Anyone who lives on the island can set, change or clear their own birthday (month + day pickers) at the bottom of the panel.
9. **Mail**: residents write letters or send a play-with-me reminder (once an hour). Opening the mailbox marks letters read; residents see “Read by owner”.
10. **Expand** (owner, Build): when 5 friends live there and the owner has 500 coins → the island grows to level 2.
11. **Move out** (owner): removes the resident, all their device tokens and their return link.

## Languages

- `public/js/i18n.js` holds every UI string in English (`EN`, default) and Chinese (`ZH`). `t('key', { vars })` fills `{placeholders}`; HTML uses `data-i18n`, `data-i18n-placeholder`, `data-i18n-aria`.
- The choice is saved in `localStorage` (`little-island:lang`); the 中 / EN button switches and reloads.
- Every request sends `X-Lang: en|zh`; the server answers errors in that language (`server/messages.js`). Daily questions come with both languages.
- Dates and times use the browser’s formatting for the chosen language.

## API

JSON in and out. Calls that need an identity send `Authorization: Bearer <token>`.

| Method | Path | Who | Body | Result |
| --- | --- | --- | --- | --- |
| POST | `/api/islands` | – | `{ name, timeZone }` | `201 { island, ownerToken }` |
| GET | `/api/islands/:id` | owner/resident | – | island view (below); stranger `403`, missing `404` |
| PATCH | `/api/islands/:id` | owner | `{ name }` | `{ island }`; blank name `400`, anyone else `403`. Name is trimmed, spaces collapsed, max 30 characters |
| GET | `/api/islands/:id/guestbook` | owner/resident | – | `{ island, owner {nickname, avatar}, entries: [{ id, nickname, avatar, birthday, message, signature, signed_at, reply, reply_at, heart }] }` |
| POST | `/api/islands/:id/guestbook` | resident | `{ message, signature? }` | `{ ok }`; empty message / bad signature `400` |
| POST | `/api/islands/:id/guestbook/seen` | owner | – | clears the owner’s “new messages” count |
| POST | `/api/islands/:id/guestbook/:rid/heart` | owner | `{ on }` | `{ ok }` |
| POST | `/api/islands/:id/guestbook/:rid/comments` | owner/resident | `{ body }` | `201 { id }`; blank `400`, card without a message `400`, not a friend on this island `404` |
| DELETE | `/api/islands/:id/guestbook/comments/:cid` | author, or owner | – | `{ ok }`; someone else’s `403`, missing `404` |
| POST | `/api/islands/:id/guestbook/:rid/reply` | owner | `{ reply }` (empty removes) | `{ ok }` |
| POST | `/api/islands/:id/avatar` | resident / owner (own avatar) | `{ avatar }` | `{ ok }` |
| POST | `/api/islands/:id/owner-resident` | owner | `{ nickname, birthday?, avatar }` (birthday `MM-DD` or empty) | `201 { resident }` |
| POST | `/api/islands/:id/birthday` | owner (own avatar) / resident | `{ birthday }` (`MM-DD`, or `''` to remove) | `{ ok }`; not a real date `400` |
| DELETE | `/api/islands/:id/residents/:rid` | owner | – | `{ ok }` |
| POST | `/api/islands/:id/residents/:rid/care` | owner | `{ kind: walk\|snack\|pat }` | `201 { mood, energy }`; done today / mood full / no energy `409` |
| POST | `/api/islands/:id/residents/:rid/drink` | owner | `{ item: latte\|cocoa\|tea }` | `201 { mood, coins }`; café not built / already today / not enough coins `409` |
| POST | `/api/islands/:id/residents/:rid/gift` | owner | `{ item: card\|flowers\|cake }` | `201 { mood, gain, coins }` |
| POST | `/api/islands/:id/task` | member with avatar | `{ body }` | `201`; already answered `409` |
| GET | `/api/islands/:id/answers?day=YYYY-MM-DD` | member | – | `{ today, day, prompts: [the day's one topic], locked, count, answers (to that topic only; empty while locked): [{ id, prompt, body, at, resident{id,nickname,avatar,worn}, mine, comments[{ id, body, at, author, canDelete }] }], days: [{ day, n }], answeredToday }`; day defaults to today |
| POST | `/api/islands/:id/question` | owner | `{ body }` (≤120) | `{ cleared }`; empty `400` |
| POST | `/api/islands/:id/answers/:answerId/comments` | member | `{ body }` | `201 { id }`; empty `400`; other island `403`/`404` |
| DELETE | `/api/islands/:id/answers/comments/:cid` | author or owner | – | `{ ok }`; someone else’s `403` |
| POST | `/api/islands/:id/buildings` | owner | `{ kind, x, y }` | `201 { building, coins }` |
| POST | `/api/islands/:id/buildings/:kind/move` | owner | `{ x, y }` | `{ ok }`; off the island `400` |
| POST | `/api/islands/:id/notices` | owner | `{ body }` | `201` |
| POST | `/api/islands/:id/garden/water` | resident | – | `{ water }`; already today `409` |
| POST | `/api/islands/:id/garden/harvest` | owner | – | `{ earned, coins }`; not ready `409` |
| POST | `/api/islands/:id/expand` | owner | – | `{ level, coins }`; not enough residents/coins or max `409` |
| POST | `/api/islands/:id/visit` | resident | – | marks the welcome-back screen as seen |
| POST | `/api/islands/:id/letters` | resident | `{ kind: note, body }` or `{ kind: nudge }` | `201 { myLetters, nudgeAvailableAt }`; nudge too soon `429` |
| POST | `/api/islands/:id/presents` | member with avatar | `{ to, item }` | `201 { wallet }`; no coins / self / owner / unknown item `409`; other island `404` |
| POST | `/api/islands/:id/presents/seen` | member with avatar | – | the present note was shown |
| POST | `/api/islands/:id/wear` | member with avatar | `{ slot, item \| null }` | `{ worn }`; not owned / wrong slot `409` |
| GET | `/api/islands/:id/letters` | owner | – | `{ letters, unread }` |
| POST | `/api/islands/:id/letters/read` | owner | – | `{ ok }` |
| GET/POST/DELETE | `/api/islands/:id/invites[/:code]` | owner | POST: `{ label? }` | list (`code, label, created_at`) / create / take back |
| GET | `/api/invites/:code` | – | – | `{ state: open\|used, island, resident }`; dead `410` |
| POST | `/api/invites/:code/accept` | – | `{ nickname, birthday?, avatar, message, signature? }` | `201 { islandId, resident, residentToken }` |
| POST | `/api/invites/:code/resume` | – | – | `{ islandId, resident, residentToken }` |

Errors: `{ error: "<message in the request language>", code: "<key>" }`.

**Island view** (`GET /api/islands/:id`):

- Everyone: `island`, `role`, `me`, `level`, `world {w,h}`, `day { today, timeZone, endsAt }`, `residents` (each with `avatar`, `mood`, `birthday`, `daysToBirthday`, `signed`), `buildings [{ kind, x, y, state }]`, `notices`, `answersToday`, `todayTopic {id,en,zh}`, and the catalog: `careKinds`, `buildingKinds`, `cafe`, `gifts`, `garden`, `rules`.
- Owner adds (plus `task`, `wallet`, `inventory`, `newPresents` once they have an avatar): `coins`, `energy {value,max,nextPointAt}`, `unread`, `guestbookNew`, `answersToday`, `friendCount`, and per friend `link`, `doneToday`, `drinkToday`, `giftToday`, `nearBirthday`.
- Resident adds: `myLink`, `welcome { cares, treats }`, `ownerResponse { reply, heart, newReply, newHeart, reply_at }`, `recentCares`, `recentTreats`, `myLetters`, `nudgeAvailableAt`, `task { prompt{id,en,zh}, answer }`, `wateredToday`, `wallet`, `inventory [{ item, n, at }]`, `newPresents [{ id, item, from, at }]`. Every resident in `residents` also has `worn { slot: item }`.

## Data model

SQLite schema version is in `PRAGMA user_version` (now **16**). New databases start from the v2 schema and run every migration, so there is one path to the current schema; existing data is kept (`server/db.js`).

```sql
islands (id PK, name, owner_token_hash, created_at,
         owner_energy, owner_energy_at,              -- v5
         coins DEFAULT 100, level DEFAULT 1, time_zone,  -- v6
         guestbook_seen_at)                              -- v7
residents (id PK, island_id → islands, nickname, avatar JSON, is_owner, created_at,
           mood, mood_updated_at, last_seen_at,       -- v4
           birthday 'MM-DD' or NULL,                  -- v6; v16 dropped the year and made it optional
           message, signature (PNG data URL), signed_at,  -- v7 guestbook
           owner_reply, owner_reply_at, owner_heart, owner_heart_at)  -- v8
resident_sessions (token_hash PK, resident_id → residents, created_at)          -- v3
invites (code PK, island_id, created_at, used_by, used_at, revoked_at)
cares (id, resident_id, kind, mood_after, created_at)                          -- v4
letters (id, island_id, resident_id, kind note|nudge, body, created_at, read_at) -- v4
buildings (island_id, kind, x %, y %, state JSON, created_at; PK island_id+kind) -- v6
task_answers (id, island_id, resident_id, day, prompt_id, body, created_at; UNIQUE resident_id+day)
notices (id, island_id, body, created_at)
treats (id, island_id, resident_id, kind drink|gift, item, mood_gain, day, created_at; UNIQUE resident_id+kind+day)
garden_waterings (island_id, resident_id, day; PK resident_id+day)
presents (id PK, island_id, to_id → residents, from_id → residents, item, created_at, seen_at)  -- v13
answer_comments (id PK, island_id, answer_id → task_answers, author_id → residents (NULL = owner without avatar), body, created_at)  -- v14
day_questions (island_id, day, body, created_at; PK island_id+day)  -- v15, the owner's own question for a day
-- v13 also adds residents.wallet (coins) and residents.worn (JSON { slot: item })
```

Money and once-a-day rules run inside transactions in `db.js`, so double taps cannot spend twice. Birthdays are optional and have no year (v16 turned stored `YYYY-MM-DD` into `MM-DD`; `YYYY-MM-DD` sent by an old page is accepted and the year dropped); residents from before v7 are prompted to sign the guestbook. Guestbook timestamps use millisecond precision so “new since last opened” is exact.

`localStorage` keys: `little-island:owner:<id>`, `little-island:resident:<id>`, `little-island:islands`, `little-island:lang`.

## Files

```
little-island/
├── server/
│   ├── index.js      # HTTP server, routes, permissions, island view, static files
│   ├── db.js         # schema, migrations, queries, transactions
│   ├── rules.js      # EDIT ME: game rules, time zones, birthdays
│   ├── tasks.js      # daily friendship questions (EN + ZH)
│   └── messages.js   # error messages (EN + ZH)
├── public/
│   ├── index.html · island.html · join.html · yearbook.html (printable)
│   ├── css/style.css # EDIT ME theme block at the top
│   ├── css/print.css # A4 yearbook pages
│   └── js/
│       ├── i18n.js       # all UI text, language switch, date formatting
│       ├── session.js    # tokens + fetch helper (sends X-Lang)
│       ├── island.js     # island page entry: load, poll, HUD, dock, clock
│       ├── stage.js      # the map: drawing, panning, day/night, residents, mailbox
│       ├── buildings.js  # building art, edit-mode dragging, building panels
│       ├── owner.js      # owner panels: care, mail, shares, build, residents
│       ├── resident.js   # resident panels: welcome back, today, mood, letters, link
│       ├── task.js       # today's question panel (residents and the owner)
│       ├── shares.js     # daily shares on the notice board: calendar, topic, answers, comments
│       ├── presents.js   # visit a friend, present shop, my wardrobe, "you got a present" note
│       ├── birthdays.js  # birthday list, banner, reminders, edit
│       ├── guestbook.js  # guestbook board on the map, yearbook view, write/edit message
│       ├── signature.js  # drawing pad for signatures
│       ├── print.js      # printable yearbook layout (cover, message pages, back page)
│       ├── avatar-options.js # avatar option lists (shared with the server)
│       ├── look.js       # "Edit my look" panel
│       ├── avatar.js · maker.js · sketch.js · ui.js · copy.js · home.js · join.js
├── data/             # SQLite file (ignored by Git)
├── .env.example
└── SPEC.md
```

## Run locally

```powershell
cd C:\Users\olivi\Documents\GitHub\little-island
npm start            # or: npm run dev (restarts on changes). No npm install needed.
```

Open http://localhost:3000. Requires **Node.js 22.13+** (built-in `node:sqlite`). Optional `.env`: `PORT` (3000), `DB_PATH` (`./data/little-island.db`).

- Test two roles on one computer: a normal window as the owner, a private window as a friend.
- Phones on the same Wi-Fi: open `http://<computer's LAN IP>:3000` (the owner must also use that address so invite links work).
- Friends elsewhere: `cloudflared tunnel --url http://localhost:3000`, and open the island through the printed https address.

## Not in Git

`data/`, `*.db`, `*.sqlite*`, `.env`, `.env.*` (except `.env.example`), `*.pem`, `*.key`, `secrets/`, `node_modules/`.

## Known trade-offs / next

- Owner identity cannot move to another device yet (an owner recovery code would fix this).
- A return link is a key: anyone holding it can watch the island as that resident.
- Photo answers (OOTD) are not built yet — questions are text only.
- The PDF depends on the browser’s print engine: Chrome/Edge give the closest match; Safari may drop some pencil-grain filters.
- Signatures are stored as data URLs in SQLite (≤ ~110 KB each); fine for a class, not for thousands of users.
- Polling every 10 s, not real-time; no push notifications for birthdays or mail.
- Owner cannot reply to letters yet.
- Buildings can overlap if dragged on top of each other; residents walk in front of or behind buildings by height.
- Automated tests are ad-hoc scripts run during development; a committed `npm test` suite is still to do.
- Deploying needs a host with a persistent disk (SQLite file) and HTTPS.
