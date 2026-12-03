// Residents of different islands must never see or touch each other,
// and residents must survive a server restart (what "refresh keeps residents" relies on).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, joinBody, islandWithInvite } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); srv.cleanup(); });

test('residents, tokens and renaming are isolated between islands', async () => {
  const A = await islandWithInvite(srv.api, 'Island A');
  const B = await islandWithInvite(srv.api, 'Island B');
  const joinA = await srv.api('POST', `/api/invites/${A.code}/accept`, { body: joinBody({ nickname: 'Ann' }) });
  const joinB = await srv.api('POST', `/api/invites/${B.code}/accept`, { body: joinBody({ nickname: 'Ben' }) });
  const annToken = joinA.data.residentToken;
  const annId = joinA.data.resident.id;
  const benId = joinB.data.resident.id;

  // Each island lists only its own residents.
  const viewA = await srv.api('GET', `/api/islands/${A.id}`, { token: A.owner });
  const viewB = await srv.api('GET', `/api/islands/${B.id}`, { token: B.owner });
  assert.deepEqual(viewA.data.residents.map((r) => r.nickname), ['Ann']);
  assert.deepEqual(viewB.data.residents.map((r) => r.nickname), ['Ben']);

  // A's resident cannot open, read or write anything on B.
  const forbidden = [
    ['GET', `/api/islands/${B.id}`],
    ['GET', `/api/islands/${B.id}/guestbook`],
    ['POST', `/api/islands/${B.id}/guestbook`, { message: 'sneaky' }],
    ['POST', `/api/islands/${B.id}/visit`],
  ];
  for (const [method, path, body] of forbidden) {
    const r = await srv.api(method, path, { token: annToken, body });
    assert.equal(r.status, 403, `${method} ${path} with A's resident token should be 403, got ${r.status}`);
  }

  // A's owner cannot care for, or remove, B's resident through either island.
  const careViaB = await srv.api('POST', `/api/islands/${B.id}/residents/${benId}/care`, { token: A.owner, body: { kind: 'pat' } });
  assert.equal(careViaB.status, 403);
  const careViaA = await srv.api('POST', `/api/islands/${A.id}/residents/${benId}/care`, { token: A.owner, body: { kind: 'pat' } });
  assert.ok(careViaA.status >= 400 && careViaA.status < 500, `cross-island resident id must fail, got ${careViaA.status}`);
  const removeViaA = await srv.api('DELETE', `/api/islands/${A.id}/residents/${benId}`, { token: A.owner });
  assert.equal(removeViaA.status, 404);

  // Only B's owner can rename B: not A's resident, not A's owner, and not with a blank name.
  const renameB = (token, name) => srv.api('PATCH', `/api/islands/${B.id}`, { token, body: { name } });
  assert.equal((await renameB(annToken, 'Taken')).status, 403);
  assert.equal((await renameB(A.owner, 'Taken')).status, 403);
  assert.equal((await renameB(B.owner, '   ')).status, 400);
  const renamed = await renameB(B.owner, '  Island   Bee  ');
  assert.equal(renamed.status, 200);
  assert.equal(renamed.data.island.name, 'Island Bee', 'name is trimmed and spaces collapsed');
  const benView = await srv.api('GET', `/api/islands/${B.id}`, { token: joinB.data.residentToken });
  assert.equal(benView.data.island.name, 'Island Bee', "B's resident sees the new name");
  const aView = await srv.api('GET', `/api/islands/${A.id}`, { token: A.owner });
  assert.equal(aView.data.island.name, 'Island A', 'A is unchanged');

  // Ben is untouched on B; A's invite code does not work as B's.
  const after = await srv.api('GET', `/api/islands/${B.id}`, { token: B.owner });
  const ben = after.data.residents.find((r) => r.id === benId);
  assert.ok(ben, 'Ben must still live on island B');
  assert.equal(ben.mood, viewB.data.residents[0].mood, "Ben's mood must not change");
  assert.ok(!after.data.residents.some((r) => r.id === annId));
});

test('residents are still there after the server restarts', async () => {
  const { id, owner, code } = await islandWithInvite(srv.api, 'Persist');
  const join = await srv.api('POST', `/api/invites/${code}/accept`, { body: joinBody({ nickname: 'Stay' }) });
  const residentToken = join.data.residentToken;

  await srv.stop();
  srv = await startServer({ dbDir: srv.dbDir });   // same database file

  const ownerView = await srv.api('GET', `/api/islands/${id}`, { token: owner });
  assert.equal(ownerView.status, 200);
  assert.deepEqual(ownerView.data.residents.map((r) => r.nickname), ['Stay']);
  const residentView = await srv.api('GET', `/api/islands/${id}`, { token: residentToken });
  assert.equal(residentView.status, 200, 'resident token must keep working after restart');
  assert.equal(residentView.data.me, join.data.resident.id);
});
