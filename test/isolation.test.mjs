// Residents of different islands must never see or touch each other,
// and residents must survive a server restart (what "refresh keeps residents" relies on).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, joinBody, islandWithInvite } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); srv.cleanup(); });

test('residents, tokens, renaming and comments are isolated between islands', async () => {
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

  // Comments: anyone on B can comment under Ben's message; nobody from A can.
  const comment = (token, rid, body) => srv.api('POST', `/api/islands/${B.id}/guestbook/${rid}/comments`, { token, body: { body } });
  assert.equal((await comment(annToken, benId, 'hi from A')).status, 403);
  assert.equal((await comment(A.owner, benId, 'hi from A')).status, 403);
  const inv2 = await srv.api('POST', `/api/islands/${B.id}/invites`, { token: B.owner });
  const cy = await srv.api('POST', `/api/invites/${inv2.data.invite.code}/accept`, { body: joinBody({ nickname: 'Cy' }) });
  const cyToken = cy.data.residentToken;
  const benToken = joinB.data.residentToken;
  assert.equal((await comment(cyToken, benId, '   ')).status, 400, 'blank comment refused');
  assert.equal((await comment(cyToken, 'nobody', 'hello')).status, 404);
  const cyC = await comment(cyToken, benId, 'Miss you already!');
  assert.equal(cyC.status, 201);
  const benC = await comment(benToken, benId, 'Thanks Cy');
  const ownC = await comment(B.owner, benId, 'Love this');
  assert.equal(benC.status, 201); assert.equal(ownC.status, 201);
  const del = (token, cid) => srv.api('DELETE', `/api/islands/${B.id}/guestbook/comments/${cid}`, { token });
  assert.equal((await del(benToken, cyC.data.id)).status, 403, "Ben cannot delete Cy's comment");
  assert.equal((await del(A.owner, cyC.data.id)).status, 403, "A's owner cannot delete on B");
  const asBen = await srv.api('GET', `/api/islands/${B.id}/guestbook`, { token: benToken });
  const thread = asBen.data.entries.find((e) => e.id === benId).comments;
  assert.deepEqual(thread.map((c) => [c.body, c.canDelete, c.author.owner]),
    [['Miss you already!', false, false], ['Thanks Cy', true, false], ['Love this', false, true]]);
  assert.ok((await srv.api('GET', `/api/islands/${B.id}`, { token: B.owner })).data.guestbookNew >= 2, "residents' comments count as new for the owner");
  assert.equal((await del(cyToken, cyC.data.id)).status, 200, 'author deletes own comment');
  assert.equal((await del(B.owner, benC.data.id)).status, 200, 'owner can delete any comment');
  const left = (await srv.api('GET', `/api/islands/${B.id}/guestbook`, { token: B.owner })).data.entries.find((e) => e.id === benId).comments;
  assert.deepEqual(left.map((c) => c.body), ['Love this']);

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
