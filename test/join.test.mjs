// Joining an island (入住): the server must reject bad data, and a rejected
// submit must not use up the invite, so the friend can fix it and retry.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, joinBody, islandWithInvite } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); srv.cleanup(); });

test('bad join data is rejected (nothing created); messy data is cleaned', async () => {
  const { id, owner, code } = await islandWithInvite(srv.api);
  const accept = (body) => srv.api('POST', `/api/invites/${code}/accept`, { body });

  const cases = [
    ['empty nickname', { nickname: '   ' }],
    ['missing message', { message: '' }],
    ['whitespace-only message', { message: '  \n ' }],
    ['impossible birthday', { birthday: '2004-02-30' }],
    ['birthday in the future', { birthday: `${new Date().getUTCFullYear() + 1}-01-01` }],
    ['wrong birthday format', { birthday: '15/03/2004' }],
    ['signature that is not a PNG data URL', { signature: 'data:image/svg+xml;base64,PHN2Zz4=' }],
    ['signature with script in it', { signature: 'data:image/png;base64,<script>' }],
  ];
  for (const [label, over] of cases) {
    const r = await accept(joinBody(over));
    assert.equal(r.status, 400, `${label}: expected 400, got ${r.status}`);
    assert.ok(r.data?.error, `${label}: error message missing`);
  }

  const view = await srv.api('GET', `/api/islands/${id}`, { token: owner });
  assert.equal(view.data.residents.length, 0, 'no resident should exist after rejected joins');

  // Data that is merely messy is accepted but cleaned.
  const next = await islandWithInvite(srv.api);
  const r = await srv.api('POST', `/api/invites/${next.code}/accept`, {
    body: joinBody({
      nickname: '  Very   long   nickname that goes on  ',
      message: 'x'.repeat(500),
      avatar: { skin: 'peach', hair: '<img src=x>', hat: 'definitely-not-a-hat' },
    }),
  });
  assert.equal(r.status, 201);
  const me = r.data.resident;
  assert.ok(me.nickname.length <= 16, 'nickname capped at 16');
  assert.ok(!me.nickname.includes('  '), 'inner whitespace collapsed');
  assert.notEqual(me.avatar.hair, '<img src=x>');
  assert.notEqual(me.avatar.hat, 'definitely-not-a-hat');

  const gb = await srv.api('GET', `/api/islands/${next.id}/guestbook`, { token: next.owner });
  assert.equal(gb.status, 200);
  assert.ok(gb.data.entries[0].message.length <= 200, 'message capped at 200');
});

test('a failed submit can be retried with the same invite link', async () => {
  const { id, owner, code } = await islandWithInvite(srv.api);

  const bad = await srv.api('POST', `/api/invites/${code}/accept`, { body: joinBody({ message: '' }) });
  assert.equal(bad.status, 400);
  const peek = await srv.api('GET', `/api/invites/${code}`);
  assert.equal(peek.data.state, 'open', 'invite must still be open after a rejected submit');

  const good = await srv.api('POST', `/api/invites/${code}/accept`, { body: joinBody() });
  assert.equal(good.status, 201);
  assert.ok(good.data.residentToken);

  // Then it is single use.
  const again = await srv.api('POST', `/api/invites/${code}/accept`, { body: joinBody({ nickname: 'Second' }) });
  assert.equal(again.status, 410);

  const view = await srv.api('GET', `/api/islands/${id}`, { token: owner });
  assert.deepEqual(view.data.residents.map((r) => r.nickname), ['Mochi']);
});
