// Overnight stays: the traveller sends passport details once, sealed for the provider of that booking only; the
// provider registers the guests in E-mehmon and marks it; reminders go out once; the details are wiped after the stay.
import test from "node:test";
import assert from "node:assert/strict";
import { createSeal, keyFrom } from "../src/lib/seal.mjs";
import { isCountry } from "../src/domain/stays.mjs";
import { tashkentNow } from "../src/lib/util.mjs";
import { day, setup, status } from "./helpers.mjs";

const LI = { surname: "Li", given: "Wei", country: "CN", sex: "M", birth: "1990-04-12", passport: "E 1234 5678", expiry: "2031-01-01" };
const AZIZ = { surname: "Karimov", given: "Aziz", country: "UZ" };

test("sealing binds a record to its booking and refuses a changed one", () => {
  const s = createSeal(keyFrom("ab".repeat(32))), box = s.seal({ a: 1 }, "b_1");
  assert.deepEqual(s.open(box, "b_1"), { a: 1 });
  assert.throws(() => s.open(box, "b_2"), "moved to another booking");
  assert.throws(() => createSeal(keyFrom("cd".repeat(32))).open(box, "b_1"), "another key");
  assert.equal(isCountry("DE"), true);
  assert.equal(isCountry("EU"), false);
  assert.equal(isCountry("QQ"), false);
});

test("a stay at the provider's home: details are sent, sealed, opened by the provider only, marked and wiped", async () => {
  const s = await setup();
  const { core, host, l, db, events } = s;
  await status(core.updateListing(host.key, l.id, { nights: 31 }), 400);
  assert.equal((await core.updateListing(host.key, l.id, { nights: 2 })).nights, 2);
  assert.equal((await core.listing(l.id)).nights, 2, "travellers see that the offer includes nights");

  const b = await s.confirm({ guests: 2, email: "li@example.com" });
  assert.equal(b.nights, 2, "the booking keeps the nights it was sold with");
  await core.updateListing(host.key, l.id, { nights: 1 });
  assert.equal((await core.guestBooking(b.token)).nights, 2);

  let st = await core.guestStay(b.token);
  assert.deepEqual([st.status, st.checkout, st.guests, st.can_edit], ["waiting", day(4), 2, true]);

  await status(core.saveStay(b.token, { people: [LI, AZIZ] }), 400); // no consent
  await status(core.saveStay(b.token, { people: [LI], consent: true }), 400); // two guests booked
  await status(core.saveStay(b.token, { people: [{ ...LI, passport: "12" }, AZIZ], consent: true }), 400);
  await status(core.saveStay(b.token, { people: [{ ...LI, surname: "李" }, AZIZ], consent: true }), 400); // Latin letters, as in the passport
  await assert.rejects(core.saveStay(b.token, { people: [{ ...LI, expiry: day(3) }, AZIZ], consent: true }), (e) => e.code === "passport");

  st = await core.saveStay(b.token, { people: [LI, AZIZ], consent: true });
  assert.deepEqual([st.status, st.people, st.foreigners, st.countries], ["ready", 2, 1, ["CN"]]);
  assert.deepEqual(st.given.map((p) => [p.name, p.passport]), [["WEI LI", "•••678"], ["AZIZ KARIMOV", null]], "the traveller sees a masked copy");
  assert.ok(events.includes("stay"), "the provider is told");
  const row = await db.one("SELECT * FROM stays WHERE booking_id=?", st && (await core.bookingId(b.token)));
  assert.ok(row.sealed && !row.sealed.includes("E12345678") && !JSON.stringify(row).includes("WEI"), "nothing readable is stored");

  const bid = await core.bookingId(b.token);
  const list = await core.hostStays(host.key);
  assert.deepEqual(list.stays.map((x) => [x.id, x.status, x.has_details]), [[bid, "ready", true]]);
  assert.ok(!JSON.stringify(list).includes("E12345678"), "the list carries no passport");
  const open = await core.hostStay(host.key, bid);
  assert.deepEqual(open.people[0], { surname: "LI", given: "WEI", country: "CN", sex: "M", birth: "1990-04-12", passport: "E12345678", expiry: "2031-01-01", entry: null });
  assert.equal((await db.one("SELECT COUNT(*)::int n FROM audit_log WHERE action='stay.view' AND target=?", bid)).n, 1, "every opening is logged");

  const other = await core.createHost("Dilnoza");
  await status(core.hostStay(other.key, bid), 404);
  await status(core.markStay(other.key, bid, {}), 404);

  const report = await core.stayReport(90);
  assert.deepEqual([report.stays, report.foreigners, report.given, report.countries], [1, 1, 1, [{ code: "CN", n: 1 }]]);
  assert.ok(!JSON.stringify(report).includes("WEI"), "the report has counts only");

  const done = await core.markStay(host.key, bid, { reg_no: "EM-2026/123" });
  assert.deepEqual([done.status, done.reg_no], ["done", "EM-2026/123"]);
  await assert.rejects(core.saveStay(b.token, { people: [LI, AZIZ], consent: true }), (e) => e.code === "registered");
  assert.equal((await core.guestStay(b.token)).status, "done");

  await db.run("UPDATE bookings SET date=? WHERE id=?", day(-40), bid);
  assert.equal(await core.wipeStays(), 1);
  await status(core.hostStay(host.key, bid), 404);
  const kept = await db.one("SELECT sealed, wiped_at, registered_at FROM stays WHERE booking_id=?", bid);
  assert.ok(kept.sealed === null && kept.wiped_at && kept.registered_at, "the record of registration stays, the passport goes");
});

test("an offer without nights has no registration, and a ticket cannot have nights", async () => {
  const s = await setup();
  const { core, host, l } = s;
  const b = await s.book();
  await status(core.guestStay(b.token), 404);
  await assert.rejects(core.updateListing(host.key, l.id, { category: "ticket", nights: 1 }), (e) => e.status === 400 && /Tunash/.test(e.message));
});

test("reminders go out once: the traveller before arrival, the provider on the day and after the deadline", async () => {
  const s = await setup();
  const { core, host, l, db } = s;
  await core.updateListing(host.key, l.id, { nights: 1 });
  const b = await s.confirm({ guests: 1, email: "li@example.com", date: day(1) });
  const bid = await core.bookingId(b.token);
  let r = await core.takeStayReminders();
  assert.deepEqual([r.guests.map((x) => x.id), r.hosts.length, r.late.length], [[bid], 0, 0]);
  r = await core.takeStayReminders();
  assert.equal(r.guests.length, 0, "once");
  const now = tashkentNow(); // the guest is at the door: registration is due now, and not yet late
  await db.run("UPDATE bookings SET date=?, time=? WHERE id=?", now.slice(0, 10), now.slice(11, 16), bid);
  const due = (await core.hostStays(host.key)).stays[0];
  assert.deepEqual([due.late, +new Date(due.late_from) - +new Date(due.deadline)], [false, 3 * 3600e3]);
  r = await core.takeStayReminders();
  assert.deepEqual(r.hosts.map((x) => [x.id, x.given]), [[bid, false]]);
  await db.run("UPDATE bookings SET date=? WHERE id=?", day(-2), bid);
  r = await core.takeStayReminders();
  assert.deepEqual(r.late.map((x) => x.id), [bid]);
  assert.equal((await core.hostStays(host.key)).stays[0].late, true);
  await core.markStay(host.key, bid, {}); // registered from the paper passport at the door
  assert.equal((await core.takeStayReminders()).late.length, 0);
  assert.equal((await core.hostStays(host.key)).stays[0].status, "done");
});
