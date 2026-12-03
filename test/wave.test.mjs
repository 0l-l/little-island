// Browser test for resident actions (setAction in public/js/stage.js): tapping a
// resident switches it to "wave" where it stands, then it goes back to idle and
// keeps wandering — also when animations are turned off (reduced motion).
// Drives headless Chrome over the DevTools protocol with Node's built-in
// WebSocket, so there are still no npm dependencies. Skips if Chrome is missing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { startServer, joinBody, islandWithInvite, tempDir } from './helpers.mjs';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find((p) => p && existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome() {
  const profile = tempDir();
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1366,860', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let err = '';
    const timer = setTimeout(() => reject(new Error(`Chrome did not start:\n${err}`)), 15000);
    proc.stderr.on('data', (d) => {
      err += d;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = {
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(url) {
      await send('Page.navigate', { url }, sessionId);
      for (let i = 0; i < 100; i++) {
        await sleep(100);
        if (await page.eval('document.readyState').catch(() => '') === 'complete') return;
      }
      throw new Error(`page did not load: ${url}`);
    },
    async waitFor(expression, ms = 5000) {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await page.eval(expression).catch(() => false)) return true;
        await sleep(50);
      }
      return false;
    },
  };
  page.reducedMotion = (on) => send('Emulation.setEmulatedMedia',
    { features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : '' }] }, sessionId);
  return {
    page,
    async close() {
      ws.close();
      if (proc.exitCode === null) {
        const exited = new Promise((r) => proc.once('exit', r));
        proc.kill();
        await Promise.race([exited, sleep(5000)]);
      }
      // Chrome's helper processes can still be writing the profile for a moment.
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* temp dir; ignore */ }
    },
  };
}

let srv, chrome;
before(async () => {
  srv = await startServer();
  if (CHROME) chrome = await launchChrome();
});
after(async () => {
  try { await chrome?.close(); } finally {
    await srv.stop();
    srv.cleanup();
  }
});

test('tapped resident switches to wave in place, then returns to idle and keeps wandering',
  { skip: CHROME ? false : 'Chrome not found (set CHROME_PATH)' }, async () => {
    const { id, owner, code } = await islandWithInvite(srv.api, 'Wave');
    const join = await srv.api('POST', `/api/invites/${code}/accept`, { body: joinBody({ nickname: 'Wavy' }) });
    assert.equal(join.status, 201);

    const { page } = chrome;
    await page.goto(srv.base + '/');
    await page.eval(`localStorage.setItem('little-island:owner:${id}', '${owner}')`);
    await page.goto(`${srv.base}/i/${id}`);
    assert.ok(await page.waitFor(`!!document.querySelector('.resident')`), 'resident should appear on the map');

    const find = `[...document.querySelectorAll('.resident')].find((n) => n.textContent.includes('Wavy'))`;
    const action = `${find}.dataset.action`;
    const spot = `(() => { const r = ${find}.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top); })()`;

    // Wait until it is walking, then tap: it switches to wave and stops where it is.
    assert.ok(await page.waitFor(`${action} === 'walk'`, 5000), 'resident should start walking');
    await sleep(300);
    const tapped = await page.eval(`(() => { const n = ${find}; n.click();
      return { action: n.dataset.action, anim: getComputedStyle(n.querySelector('.arm')).animationName }; })()`);
    assert.equal(tapped.action, 'wave', 'tap should switch the resident to wave');
    assert.equal(tapped.anim, 'wave', 'the arm should play the wave animation');
    const at = await page.eval(spot);
    await sleep(400);
    assert.equal(await page.eval(spot), at, 'a waving resident should not keep sliding');

    // Recover: back to idle on its own (--wave-ms is 900ms), then wanders again.
    assert.ok(await page.waitFor(`${action} === 'idle'`, 2500), 'wave should end and go back to idle');
    // (At night an idle resident may nap instead of walking; both mean it carries on by itself.)
    assert.ok(await page.waitFor(`['walk', 'sleep'].includes(${action})`, 7000), 'resident should carry on after the wave');

    // Tapping again restarts the wave.
    assert.equal(await page.eval(`(() => { const n = ${find}; n.click(); return n.dataset.action; })()`), 'wave');
    assert.ok(await page.waitFor(`${action} !== 'wave'`, 2500));

    // With animations off, the wave still ends (actions end on a timer, not animationend).
    await page.reducedMotion(true);
    assert.equal(await page.eval(`(() => { const n = ${find}; n.click(); return n.dataset.action; })()`), 'wave');
    assert.ok(await page.waitFor(`${action} !== 'wave'`, 2500), 'wave should end with reduced motion too');
    await page.reducedMotion(false);
  });
