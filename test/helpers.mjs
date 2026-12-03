// Test helpers: start the real server on a free port with a throwaway database,
// and a small fetch wrapper. No npm dependencies (Node 22.13+).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.unref();
    s.on('error', reject);
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

// Each test file gets its own folder; pass dbDir again to restart on the same data.
export function tempDir() {
  return mkdtempSync(join(tmpdir(), 'little-island-test-'));
}

export async function startServer({ dbDir = tempDir() } = {}) {
  const port = await freePort();
  const child = spawn(process.execPath,
    ['--disable-warning=ExperimentalWarning', join(ROOT, 'server', 'index.js')], {
      env: { ...process.env, PORT: String(port), DB_PATH: join(dbDir, 'test.db') },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`server did not start:\n${log}`)), 10000);
    child.stdout.on('data', () => {
      if (log.includes('running at')) { clearTimeout(timer); resolve(); }
    });
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`server exited (${code}):\n${log}`)); });
  });
  const base = `http://localhost:${port}`;
  return {
    base,
    dbDir,
    api: (method, path, opts) => call(base, method, path, opts),
    async stop() {
      if (child.exitCode !== null) return;
      const exited = new Promise((r) => child.once('exit', r));
      child.kill();
      await exited;
    },
    cleanup() { rmSync(dbDir, { recursive: true, force: true }); },
  };
}

async function call(base, method, path, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => null) };
}

// A valid join body; override any field in a test.
export const joinBody = (over = {}) => ({
  nickname: 'Mochi',
  birthday: '2004-03-15',
  message: 'See you after graduation!',
  avatar: { skin: 'peach' },
  ...over,
});

// Owner creates an island and one invite. Returns { id, owner, code }.
export async function islandWithInvite(api, name = 'Test Island') {
  const created = await api('POST', '/api/islands', { body: { name } });
  const id = created.data.island.id;
  const owner = created.data.ownerToken;
  const inv = await api('POST', `/api/islands/${id}/invites`, { token: owner });
  return { id, owner, code: inv.data.invite.code };
}
