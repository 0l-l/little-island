# Testing record

Last run: 2026-12-02, Node 22.23, Chrome (headless) on Linux. Commit: the one that added this file.

## Automated tests (`npm test`, also in CI)

| File | What it checks |
| --- | --- |
| `test/join.test.mjs` | Bad join data (empty nickname, empty or blank message, impossible / future / wrong-format birthday, non-PNG or tampered signature) gets a 400 with an error and creates no resident. Messy data is cleaned: nickname capped at 16 and whitespace collapsed, message capped at 200, unknown avatar parts replaced. |
| `test/join.test.mjs` | A rejected submit leaves the invite open, the same link then succeeds, and after that the invite is single use. |
| `test/isolation.test.mjs` | Two islands: each lists only its own residents; island A's resident token gets 403 on B's view, guestbook read/write and visit; A's owner cannot care for or remove B's resident through either island; B's resident is unchanged. |
| `test/isolation.test.mjs` | Residents and resident tokens still work after the server restarts on the same database. |
| `test/wave.test.mjs` | In a real browser: tapping a walking resident switches it to `data-action="wave"` where it stands (it stops sliding) and plays the arm animation; it goes back to `idle` on its own and carries on (walk, or a nap at night); a second tap waves again; with reduced motion the wave still ends. |

Each test was checked against a deliberately broken copy of the code (no `animationend` handler; message not required; care route without the same-island check) and failed as expected.

## Walkthrough (run by hand with Playwright, 15/15 checks pass)

Owner on desktop 1366×860, friend on a phone viewport 390×844 with touch.

1. Create island → lands on the island page.
2. New invite → copy button puts the `/join/…` link on the clipboard, says "Copied", resets after 2 s.
3. Phone maker: no horizontal scroll at 390 px; every tab opens and picking an option updates the preview; all maker buttons at least 44 px (fixed in this round: tabs were 33 px, swatches 36 px; size is `--tap-min`).
4. Submit with the network cut once → a readable error (fixed in this round: it used to show the browser's raw "Failed to fetch"), the button is enabled again, the typed message is still there, the invite is still open; pressing Move in again succeeds.
5. Move-in: the friend lands on the island, their own resident (`.me`) is on the map and starts walking within 2 s; the owner sees them after reload.
6. Refresh: friend reload keeps them signed in; opening the invite link again on the same phone goes straight back to the island; on a new device it shows the "welcome back" card.
7. No JavaScript errors on either page.

## Known issues found, not fixed

- **New resident may be off-screen after moving in.** In 8 joins on a 390 px phone, the friend's own resident was visible only 4 times: the view centers on the guestbook board and the resident spawns at a random spot. There is no dedicated move-in animation yet.

## Resident actions (checked by hand in the browser)

`setAction()` in `public/js/stage.js` drives idle / walk / sleep / wave / cheer. Checked: with `--walk-ms: 3s` the resident is in `walk` for the whole move (was 3 ms before, when `3s` was read as 3); care switches to `cheer` and the heart is gone after 1.6 s; tapping a sleeping resident wakes it into `wave` and removes the "z z"; with reduced motion hearts are removed and the action returns to `idle`; no JS errors. Logged 30 s of one resident at night: walk → idle → walk → idle → walk → idle → sleep (9 s) → idle.

## Not verified

- Real phones (iOS Safari, Android Chrome): only emulated viewports with touch were used. Clipboard on iOS over plain http on a LAN IP may need the fallback path.
- Sleep pose on a real phone; the sleeping face still has open eyes (only the body tilts and "z z" floats).
- The move-in experience as an animation (there is none to check beyond "appears and walks").
- CI on GitHub: the workflow ran locally as `npm test`; the run on GitHub needs a push.
- Printing the yearbook to PDF on a real printer; Chinese UI in the walkthrough (spot-checked earlier, not in this run).
