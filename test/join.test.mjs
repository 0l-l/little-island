// Joining an island (入住): the server must reject bad data, and a rejected
// submit must not use up the invite, so the friend can fix it and retry.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, joinBody, islandWithInvite } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); srv.cleanup(); });

test('bad join data is rejected; messy data is cleaned; a message can be edited later', async () => {
  const { id, owner, code } = await islandWithInvite(srv.api);
  const accept = (body) => srv.api('POST', `/api/invites/${code}/accept`, { body });

  const cases = [
    ['empty nickname', { nickname: '   ' }],
    ['missing message', { message: '' }],
    ['whitespace-only message', { message: '  \n ' }],
    ['impossible birthday', { birthday: '02-30' }],
    ['no such month', { birthday: '13-01' }],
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
      message: 'x'.repeat(1500),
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
  assert.equal(gb.data.entries[0].message.length, 1000, 'long messages are kept, capped at 1000');
  assert.equal(gb.data.entries[0].edited_at, null, 'a first message is not marked edited');

  // The resident can come back and edit it: the new text is saved and marked edited,
  // a blank edit is refused, and the card keeps its place in the guestbook.
  const token = r.data.residentToken;
  const other = await islandWithInvite(srv.api);   // unrelated island, unaffected
  const second = await srv.api('POST', `/api/islands/${next.id}/invites`, { token: next.owner });
  await srv.api('POST', `/api/invites/${second.data.invite.code}/accept`, { body: joinBody({ nickname: 'Second' }) });
  const blank = await srv.api('POST', `/api/islands/${next.id}/guestbook`, { token, body: { message: '  ' } });
  assert.equal(blank.status, 400);
  const edited = await srv.api('POST', `/api/islands/${next.id}/guestbook`, { token, body: { message: 'Rewritten, much longer\nwith a second line.' } });
  assert.equal(edited.status, 200);
  const after = await srv.api('GET', `/api/islands/${next.id}/guestbook`, { token: next.owner });
  assert.deepEqual(after.data.entries.map((e) => e.nickname), [r.data.resident.nickname, 'Second'], 'edited card keeps its place');
  assert.equal(after.data.entries[0].message, 'Rewritten, much longer\nwith a second line.');
  assert.ok(after.data.entries[0].edited_at, 'edited message is marked');
  assert.equal(after.data.entries[1].edited_at, null);
  const otherBook = await srv.api('GET', `/api/islands/${other.id}/guestbook`, { token: other.owner });
  assert.equal(otherBook.data.entries.length, 0);
});

test('a failed submit can be retried with the same invite link; invites can be named', async () => {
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

  // The owner can note who a link is for; it shows in the pending list, stays on the
  // resident after they move in, and only the owner sees it.
  const made = await srv.api('POST', `/api/islands/${id}/invites`, { token: owner, body: { label: '  my   roommate ' } });
  assert.equal(made.status, 201);
  assert.equal(made.data.invite.label, 'my roommate');
  const pending = await srv.api('GET', `/api/islands/${id}/invites`, { token: owner });
  assert.deepEqual(pending.data.invites.map((i) => i.label), ['my roommate']);
  assert.ok(!Number.isNaN(Date.parse(pending.data.invites[0].created_at)));
  const joined = await srv.api('POST', `/api/invites/${made.data.invite.code}/accept`, { body: joinBody({ nickname: 'Rin' }) });
  const ownerView = await srv.api('GET', `/api/islands/${id}`, { token: owner });
  assert.equal(ownerView.data.residents.find((r) => r.nickname === 'Rin').inviteLabel, 'my roommate');
  const rinView = await srv.api('GET', `/api/islands/${id}`, { token: joined.data.residentToken });
  assert.ok(!JSON.stringify(rinView.data).includes('my roommate'), 'residents never see invite labels');
  assert.equal((await srv.api('GET', `/api/islands/${id}/invites`, { token: joined.data.residentToken })).status, 403);
});

test('birthday is optional and has no year', async () => {
  const join = async (birthday) => {
    const { id, owner, code } = await islandWithInvite(srv.api);
    const body = joinBody({ nickname: 'B' });
    if (birthday === undefined) delete body.birthday; else body.birthday = birthday;
    const r = await srv.api('POST', `/api/invites/${code}/accept`, { body });
    assert.equal(r.status, 201, `birthday ${JSON.stringify(birthday)} should be accepted`);
    const view = await srv.api('GET', `/api/islands/${id}`, { token: owner });
    return { r, me: view.data.residents[0], id, token: r.data.residentToken };
  };
  assert.equal((await join(undefined)).me.birthday, null, 'no birthday at all');
  assert.equal((await join('')).me.birthday, null, 'left empty');
  const md = await join('03-15');
  assert.equal(md.me.birthday, '03-15');
  assert.equal(typeof md.me.daysToBirthday, 'number');
  assert.equal((await join('2004-02-29')).me.birthday, '02-29', 'a year from an older page is dropped');

  // A birthday can be changed or removed later.
  const set = (b) => srv.api('POST', `/api/islands/${md.id}/birthday`, { token: md.token, body: { birthday: b } });
  assert.equal((await set('12-25')).status, 200);
  assert.equal((await set('02-31')).status, 400);
  assert.equal((await set('')).status, 200);
  const after = await srv.api('GET', `/api/islands/${md.id}`, { token: md.token });
  assert.equal(after.data.residents[0].birthday, null);
});
