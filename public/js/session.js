// Per-device identity. Tokens live only in this browser's localStorage.
// Owner token  → this device runs the island.
// Resident token → this device is one resident (observer view).

const KEY = {
  owner: (id) => `little-island:owner:${id}`,
  resident: (id) => `little-island:resident:${id}`,
  list: 'little-island:islands',
};

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch {}
}

export const getOwnerToken = (id) => read(KEY.owner(id));
export const setOwnerToken = (id, token) => write(KEY.owner(id), token);
export const getResidentToken = (id) => read(KEY.resident(id));
export const setResidentToken = (id, token) => write(KEY.resident(id), token);

// Islands this device owns or lives on, for the home page.
export function listIslands() {
  try { return JSON.parse(read(KEY.list)) || []; } catch { return []; }
}
export function rememberIsland(id, name, role) {
  const list = listIslands().filter((i) => i.id !== id);
  list.unshift({ id, name, role });
  write(KEY.list, JSON.stringify(list.slice(0, 30)));
}
export function forgetIsland(id) {
  write(KEY.list, JSON.stringify(listIslands().filter((i) => i.id !== id)));
  setResidentToken(id, null);
}

import { getLang, t } from './i18n.js';

// fetch wrapper: JSON in/out, attaches this device's token for the island
// and the UI language (server messages come back in that language).
export async function api(path, { method = 'GET', body, islandId } = {}) {
  const headers = { 'X-Lang': getLang() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = islandId && (getOwnerToken(islandId) || getResidentToken(islandId));
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    // Offline or the server is down: say so plainly; whatever the user typed stays on the page.
    throw Object.assign(new Error(t('error.network')), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || t('error.generic')), { status: res.status });
  return data;
}
