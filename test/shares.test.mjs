// Daily shares on the notice board: one question per island per day, everyone
// on the island reads the answers and comments under them, other islands can't,
// and older days stay readable from the calendar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { startServer, joinBody, islandWithInvite } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); srv.cleanup(); });

async function moveIn(island, nickname) {
  const invite = await srv.api('POST', `/api/islands/${island.id}/invites`, { token: island.owner, body: {} });
  const join = await srv.api('POST', `/api/invites/${invite.data.invite.code}/accept`, { body: joinBody({ nickname }) });
  return { id: join.data.resident.id, token: join.data.residentToken };
}

test('everyone on the island shares one daily topic, reads the answers and comments', async () => {
  const A = await islandWithInvite(srv.api, 'Island A');
  const B = await islandWithInvite(srv.api, 'Island B');
  const ann = await moveIn(A, 'Ann');
  const amy = await moveIn(A, 'Amy');
  const ben = await moveIn(B, 'Ben');
  const get = (who, q = '') => srv.api('GET', `/api/islands/${A.id}/answers${q}`, { token: who.token ?? who.owner });

  // Same question for everyone on the island today.
  const annView = await srv.api('GET', `/api/islands/${A.id}`, { token: ann.token });
  const amyView = await srv.api('GET', `/api/islands/${A.id}`, { token: amy.token });
  assert.equal(annView.data.task.prompt.id, amyView.data.task.prompt.id, 'one topic per island per day');

  await srv.api('POST', `/api/islands/${A.id}/task`, { token: ann.token, body: { body: 'Mango ice' } });
  await srv.api('POST', `/api/islands/${A.id}/task`, { token: amy.token, body: { body: 'Hotpot' } });

  // A resident (not only the owner) reads today's board.
  const board = (await get(amy)).data;
  assert.equal(board.day, board.today);
  assert.deepEqual(board.prompts.map((p) => p.id), [annView.data.task.prompt.id]);
  assert.deepEqual(board.answers.map((a) => [a.resident.nickname, a.body]), [['Ann', 'Mango ice'], ['Amy', 'Hotpot']]);
  assert.deepEqual(board.days, [{ day: board.today, n: 2 }], 'the calendar knows which days have answers');
  assert.equal((await srv.api('GET', `/api/islands/${A.id}`, { token: ann.token })).data.answersToday, 2);

  // Another island can't read or comment.
  assert.equal((await srv.api('GET', `/api/islands/${A.id}/answers`, { token: ben.token })).status, 403);
  const annAnswer = board.answers[0].id;
  const comment = (who, body) => srv.api('POST', `/api/islands/${A.id}/answers/${annAnswer}/comments`, { token: who.token ?? who.owner, body: { body } });
  assert.equal((await comment(ben, 'hi')).status, 403);
  assert.equal((await comment(amy, '   ')).status, 400);

  // Amy and the owner comment under Ann's answer.
  assert.equal((await comment(amy, 'Same!')).status, 201);
  assert.equal((await comment(A, 'Yum')).status, 201);
  const withComments = (await get(ann)).data.answers[0].comments;
  assert.deepEqual(withComments.map((c) => c.body), ['Same!', 'Yum']);
  assert.equal(withComments[0].author.nickname, 'Amy');
  assert.equal(withComments[0].canDelete, false, "Ann can't delete Amy's comment");

  // Amy deletes her own; Ann can't delete the owner's.
  const amysId = (await get(amy)).data.answers[0].comments[0].id;
  const ownersId = withComments[1].id;
  assert.equal((await srv.api('DELETE', `/api/islands/${A.id}/answers/comments/${ownersId}`, { token: ann.token })).status, 403);
  assert.equal((await srv.api('DELETE', `/api/islands/${A.id}/answers/comments/${amysId}`, { token: amy.token })).status, 200);
  assert.deepEqual((await get(ann)).data.answers[0].comments.map((c) => c.body), ['Yum']);

  // An empty day from the calendar: that day's one topic, no answers.
  const past = (await get(ann, '?day=2020-01-01')).data;
  assert.equal(past.day, '2020-01-01');
  assert.deepEqual(past.answers, []);
  assert.equal(past.prompts.length, 1);
});

test("the owner can ask a new question today: today's answers are cleared and their coins taken back", async () => {
  const A = await islandWithInvite(srv.api, 'Ask Island');
  const ann = await moveIn(A, 'Ann');
  const amy = await moveIn(A, 'Amy');
  const view = (who) => srv.api('GET', `/api/islands/${A.id}`, { token: who.token ?? who.owner });
  const answer = (who, body) => srv.api('POST', `/api/islands/${A.id}/task`, { token: who.token, body: { body } });
  const ask = (token, body) => srv.api('POST', `/api/islands/${A.id}/question`, { token, body: { body } });

  await answer(ann, 'Old answer');
  const coinsBefore = (await view(A)).data.coins;
  const answerId = (await srv.api('GET', `/api/islands/${A.id}/answers`, { token: A.owner })).data.answers[0].id;
  await srv.api('POST', `/api/islands/${A.id}/answers/${answerId}/comments`, { token: amy.token, body: { body: 'nice' } });
  assert.equal((await view(ann)).data.wallet, 10);

  // Only the owner, and not with an empty question.
  assert.equal((await ask(ann.token, 'Mine?')).status, 403);
  assert.equal((await ask(A.owner, '   ')).status, 400);

  const asked = await ask(A.owner, '岛上你最喜欢谁？');
  assert.equal(asked.status, 200);
  assert.equal(asked.data.cleared, 1);

  // Everyone sees the new question; Ann's answer, its comment and its coins are gone.
  for (const who of [ann, amy]) assert.equal((await view(who)).data.task.prompt.zh, '岛上你最喜欢谁？');
  const annView = (await view(ann)).data;
  assert.equal(annView.task.answer, null, 'Ann can answer again');
  assert.equal(annView.wallet, 0, "the old answer's present money is taken back");
  assert.equal((await view(A)).data.coins, coinsBefore - 20, "and the island's reward");
  const board = (await srv.api('GET', `/api/islands/${A.id}/answers`, { token: amy.token })).data;
  assert.deepEqual(board.answers, []);
  assert.deepEqual(board.prompts.map((p) => p.zh), ['岛上你最喜欢谁？']);

  // Answering the new question pays again and shows under it.
  assert.equal((await answer(ann, 'Amy!')).status, 201);
  assert.equal((await view(ann)).data.wallet, 10);
  const after = (await srv.api('GET', `/api/islands/${A.id}/answers`, { token: ann.token })).data;
  assert.equal(after.answers[0].prompt.zh, '岛上你最喜欢谁？');
});

test('only one question a day: answers to any other question are hidden, and can be redone', async () => {
  const A = await islandWithInvite(srv.api, 'Old Answers');
  const ann = await moveIn(A, 'Ann');
  const amy = await moveIn(A, 'Amy');
  const view = (who) => srv.api('GET', `/api/islands/${A.id}`, { token: who.token ?? who.owner });
  const board = (q = '') => srv.api('GET', `/api/islands/${A.id}/answers${q}`, { token: amy.token });
  const start = (await view(ann)).data;
  const today = start.day.today;
  const todayTopic = start.todayTopic;

  // Ann answered a different question earlier today (as under the old rules),
  // and someone answered a past day's other question too.
  // A question that is neither today's topic nor 2026-01-05's (topics depend on the random island id).
  const pastTopic = (await board('?day=2026-01-05')).data.prompts[0].id;
  const other = ['how_met', 'first_impression', 'nickname'].find((id) => id !== todayTopic.id && id !== pastTopic);
  const db = new DatabaseSync(join(srv.dbDir, 'test.db'));
  const add = db.prepare('INSERT INTO task_answers (island_id, resident_id, day, prompt_id, body) VALUES (?, ?, ?, ?, ?)');
  add.run(A.id, ann.id, today, other, 'old question answer');
  add.run(A.id, amy.id, '2026-01-05', other, 'old day answer');
  db.close();
  await srv.api('POST', `/api/islands/${A.id}/task`, { token: amy.token, body: { body: 'on topic' } });

  // The board shows one topic and only the answer to it; the count and calendar agree.
  const b = (await board()).data;
  assert.deepEqual(b.prompts.map((p) => p.id), [todayTopic.id]);
  assert.deepEqual(b.answers.map((a) => a.body), ['on topic']);
  assert.deepEqual(b.days, [{ day: today, n: 1 }]);
  assert.equal((await view(ann)).data.answersToday, 1);
  assert.deepEqual((await board('?day=2026-01-05')).data.answers, [], 'past answers to other questions are hidden');

  // Ann's old answer doesn't count: she sees today's topic unanswered and can answer it.
  const annView = (await view(ann)).data;
  assert.equal(annView.task.prompt.id, todayTopic.id);
  assert.equal(annView.task.answer, null);
  assert.equal((await srv.api('POST', `/api/islands/${A.id}/task`, { token: ann.token, body: { body: 'redone' } })).status, 201);
  assert.equal((await view(ann)).data.wallet, 0, 'the earlier answer was already paid, so no second payment');
  assert.deepEqual((await board()).data.answers.map((a) => a.body).sort(), ['on topic', 'redone']);
  assert.equal((await srv.api('POST', `/api/islands/${A.id}/task`, { token: ann.token, body: { body: 'again' } })).status, 409);
});

test('questions about "the owner" name a random person on the island instead', async () => {
  const A = await islandWithInvite(srv.api, 'Names');
  await srv.api('POST', `/api/islands/${A.id}/owner-resident`, { token: A.owner, body: { nickname: 'Tianma', birthday: '2004-01-02', avatar: {} } });
  const ann = await moveIn(A, 'Ann');
  await moveIn(A, 'Amy');
  const names = ['Tianma', 'Ann', 'Amy'];

  // Look at 60 days of topics: none says 岛主 / "the owner"; owner questions name someone.
  const named = new Set();
  for (let d = 1; d <= 60; d++) {
    const day = new Date(Date.UTC(2026, 0, d)).toISOString().slice(0, 10);
    const [p] = (await srv.api('GET', `/api/islands/${A.id}/answers?day=${day}`, { token: ann.token })).data.prompts;
    assert.ok(!p.zh.includes('岛主') && !/\bthe (island )?owner\b/.test(p.en), `${day}: ${p.zh} / ${p.en}`);
    for (const n of names) if (p.zh.includes(n) && p.en.includes(n)) named.add(n);
  }
  assert.ok(named.size >= 2, `different people get picked on different days (got ${[...named]})`);

  // Everyone sees the same wording today.
  const a = (await srv.api('GET', `/api/islands/${A.id}`, { token: ann.token })).data.todayTopic;
  const o = (await srv.api('GET', `/api/islands/${A.id}`, { token: A.owner })).data.todayTopic;
  assert.deepEqual(a, o);
});

test("you see and join a day's answers only after answering that day's question", async () => {
  const A = await islandWithInvite(srv.api, 'Answer First');
  const ann = await moveIn(A, 'Ann');
  const amy = await moveIn(A, 'Amy');
  const board = (who, q = '') => srv.api('GET', `/api/islands/${A.id}/answers${q}`, { token: who.token ?? who.owner });
  await srv.api('POST', `/api/islands/${A.id}/task`, { token: ann.token, body: { body: 'Ann secret' } });

  // Amy hasn't answered: locked, no answer text, just how many answered.
  const locked = (await board(amy)).data;
  assert.equal(locked.locked, true);
  assert.deepEqual(locked.answers, []);
  assert.equal(locked.count, 1);
  assert.ok(!JSON.stringify(locked).includes('Ann secret'), 'the answer text is not sent at all');

  // ...and she can't comment either.
  const annAnswer = (await board(ann)).data.answers[0].id;
  const c = await srv.api('POST', `/api/islands/${A.id}/answers/${annAnswer}/comments`, { token: amy.token, body: { body: 'peek' } });
  assert.equal(c.status, 403);

  // After answering, everything opens up.
  await srv.api('POST', `/api/islands/${A.id}/task`, { token: amy.token, body: { body: 'Amy too' } });
  const open = (await board(amy)).data;
  assert.equal(open.locked, false);
  assert.deepEqual(open.answers.map((a) => a.body), ['Ann secret', 'Amy too']);
  assert.equal((await srv.api('POST', `/api/islands/${A.id}/answers/${annAnswer}/comments`, { token: amy.token, body: { body: 'hi' } })).status, 201);

  // A past day you didn't answer stays closed; an owner without an avatar sees everything.
  assert.equal((await board(amy, '?day=2026-01-05')).data.locked, true);
  const owner = (await board(A)).data;
  assert.equal(owner.locked, false);
  assert.equal(owner.answers.length, 2);
});
