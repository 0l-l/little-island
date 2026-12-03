// Residents earn coins from the daily question and spend them on wearable
// presents for each other. Money must never go negative, presents only go to
// friends on the same island, and only presents you own can be worn.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, joinBody, islandWithInvite } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); srv.cleanup(); });

async function moveIn(island, nickname) {
  const invite = await srv.api('POST', `/api/islands/${island.id}/invites`, { token: island.owner, body: {} });
  const join = await srv.api('POST', `/api/invites/${invite.data.invite.code}/accept`, { body: joinBody({ nickname }) });
  return { id: join.data.resident.id, token: join.data.residentToken };
}

test('a daily answer pays for one present; it can be worn and everyone sees it', async () => {
  const A = await islandWithInvite(srv.api, 'Island A');
  const B = await islandWithInvite(srv.api, 'Island B');
  const ann = await moveIn(A, 'Ann');
  const amy = await moveIn(A, 'Amy');
  const ben = await moveIn(B, 'Ben');
  const view = (who) => srv.api('GET', `/api/islands/${A.id}`, { token: who.token });
  const give = (who, to, item) => srv.api('POST', `/api/islands/${A.id}/presents`, { token: who.token, body: { to, item } });

  // New residents start with an empty wallet: no free presents.
  assert.equal((await view(ann)).data.wallet, 0);
  assert.equal((await give(ann, amy.id, 'wings')).status, 409, 'no coins yet');

  // Answering today's question pays exactly one present.
  const task = await srv.api('POST', `/api/islands/${A.id}/task`, { token: ann.token, body: { body: 'Ice cream' } });
  assert.equal(task.status, 201);
  assert.equal((await view(ann)).data.wallet, 10);

  // Bad presents cost nothing.
  assert.equal((await give(ann, ann.id, 'wings')).status, 409, 'not to yourself');
  assert.equal((await give(ann, amy.id, 'rocket')).status, 409, 'not an item in the shop');
  assert.equal((await give(ann, ben.id, 'wings')).status, 404, 'not to another island');
  assert.equal((await view(ann)).data.wallet, 10, 'failed presents are free');

  // One real present, then the wallet is empty again.
  const sent = await give(ann, amy.id, 'wings');
  assert.equal(sent.status, 201);
  assert.equal(sent.data.wallet, 0);
  assert.equal((await give(ann, amy.id, 'crown')).status, 409, 'second present needs another answer');

  // Amy sees a note once, owns the wings, and can't wear what she was not given.
  const amyView = (await view(amy)).data;
  assert.deepEqual(amyView.newPresents.map((p) => [p.item, p.from]), [['wings', 'Ann']]);
  assert.deepEqual(amyView.inventory.map((i) => i.item), ['wings']);
  await srv.api('POST', `/api/islands/${A.id}/presents/seen`, { token: amy.token });
  assert.equal((await view(amy)).data.newPresents.length, 0, 'the note shows only once');

  const wear = (slot, item) => srv.api('POST', `/api/islands/${A.id}/wear`, { token: amy.token, body: { slot, item } });
  assert.equal((await wear('head', 'crown')).status, 409, 'not owned');
  assert.equal((await wear('head', 'wings')).status, 409, 'wings go on the back');
  assert.deepEqual((await wear('back', 'wings')).data.worn, { back: 'wings' });

  // Everyone on the island sees what Amy wears, the owner too.
  const ownerView = await srv.api('GET', `/api/islands/${A.id}`, { token: A.owner });
  assert.deepEqual(ownerView.data.residents.find((r) => r.id === amy.id).worn, { back: 'wings' });
  assert.deepEqual((await view(ann)).data.residents.find((r) => r.id === amy.id).worn, { back: 'wings' });

  // Taking it off.
  assert.deepEqual((await wear('back', null)).data.worn, {});

});

test('the owner joins in like everyone else: answers, sends, receives and wears', async () => {
  const A = await islandWithInvite(srv.api, 'Owner Island');
  const amy = await moveIn(A, 'Amy');
  const own = (method, path, body) => srv.api(method, `/api/islands/${A.id}${path}`, { token: A.owner, body });

  // No avatar yet: the owner is asked to make one first.
  assert.equal((await own('POST', '/task', { body: 'hi' })).status, 409);
  const moved = await own('POST', '/owner-resident', { nickname: 'Olivia', birthday: '2004-01-02', avatar: {} });
  assert.equal(moved.status, 201);
  const ownerId = moved.data.resident.id;

  // The owner answers today's question with their own avatar and earns a present.
  assert.equal((await own('GET', '')).data.wallet, 0);
  assert.equal((await own('POST', '/task', { body: 'Pizza' })).status, 201);
  const view = (await own('GET', '')).data;
  assert.equal(view.wallet, 10);
  assert.ok(view.task.answer, 'owner sees their own answer');
  assert.equal(view.coins, 10000 + 20, 'the island still earns its reward');

  // Owner -> Amy.
  const sent = await own('POST', '/presents', { to: amy.id, item: 'halo' });
  assert.equal(sent.status, 201);
  assert.equal(sent.data.wallet, 0);

  // Amy -> owner, after Amy answers.
  await srv.api('POST', `/api/islands/${A.id}/task`, { token: amy.token, body: { body: 'Sushi' } });
  const back = await srv.api('POST', `/api/islands/${A.id}/presents`, { token: amy.token, body: { to: ownerId, item: 'cape' } });
  assert.equal(back.status, 201);

  const ownerView = (await own('GET', '')).data;
  assert.deepEqual(ownerView.newPresents.map((p) => [p.item, p.from]), [['cape', 'Amy']]);
  assert.deepEqual((await own('POST', '/wear', { slot: 'back', item: 'cape' })).data.worn, { back: 'cape' });
  const amyView = await srv.api('GET', `/api/islands/${A.id}`, { token: amy.token });
  assert.deepEqual(amyView.data.residents.find((r) => r.id === ownerId).worn, { back: 'cape' }, 'everyone sees the owner wear it');
});
