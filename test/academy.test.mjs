// The host academy: tests are graded on the server, the right answers stay there, and the marks mean what they say.
import test from "node:test";
import assert from "node:assert/strict";
import { LESSONS } from "../src/lib/academy.mjs";
import { day, setup, status } from "./helpers.mjs";

test("every lesson is complete, and the right answer is not always in the same place", () => {
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
  for (const l of LESSONS) {
    assert.ok(l.points.length >= 4 && l.quiz.length === 3, l.id);
    for (const q of l.quiz) assert.ok(q.options.length === 3 && q.options[q.answer], `${l.id}: ${q.q}`);
    assert.ok(new Set(l.quiz.map((q) => q.answer)).size > 1, `${l.id}: guessing one letter must not pass`);
  }
});

test("a host passes the lessons and is shown as trained; the quality mark needs verification and good ratings too", async () => {
  const s = await setup(), { core, host, l, admin, db } = s;
  const first = LESSONS[0], right = (x) => x.quiz.map((q) => q.answer);
  assert.ok(!JSON.stringify(await core.academy(host.key)).includes('"answer"'), "answers stay on the server");
  await status(core.takeLesson(host.key, "yoq", { answers: [0, 0, 0] }), 404);
  await status(core.takeLesson(host.key, first.id, { answers: [0] }), 400);
  const bad = right(first); bad[1] = (bad[1] + 1) % 3;
  let r = await core.takeLesson(host.key, first.id, { answers: bad });
  assert.deepEqual([r.passed, r.wrong, r.lessons[0].passed_at], [false, [1], null]);
  assert.equal((await core.listing(l.id)).trained, false);
  for (const x of LESSONS) r = await core.takeLesson(host.key, x.id, { answers: right(x) });
  assert.ok(r.finished && r.trained_at);
  assert.equal((await core.takeLesson(host.key, first.id, { answers: bad })).lessons[0].passed_at != null, true, "a later mistake does not take a lesson back");
  assert.deepEqual([(await core.listing(l.id)).trained, (await core.listing(l.id)).quality, (await core.provider(host.id)).trained], [true, false, true]);

  await admin.verifyHost(host.id, true);
  const visits = [];
  for (let i = 0; i < 3; i++) visits.push(await s.confirm({ guests: 1, date: day(2 + i) }));
  for (const [i, b] of visits.entries()) { await db.run("UPDATE bookings SET date=?, checked_in_at=now() WHERE token=?", day(-1 - i), b.token); if (i < 2) await core.review(b.token, { rating: 5 }); }
  assert.equal((await core.academy(host.key)).quality, false, "two ratings are not enough");
  await core.review(visits[2].token, { rating: 4 });
  assert.equal((await core.listing(l.id)).quality, true, "verified, trained, three ratings averaging 4.7");
  await admin.verifyHost(host.id, false);
  assert.equal((await core.listing(l.id)).quality, false, "the mark goes when verification goes");
});
