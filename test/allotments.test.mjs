// Held places: a provider keeps some places for one agency; nobody else can take them until they go back on sale.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, day } from "./helpers.mjs";

async function held() {
  const s = await setup();
  const h = await s.core.createHost("Rustam"), l0 = await s.publishListing(h.key);
  const l = await s.core.updateListing(h.key, l0.id, { capacity: 6 });
  await s.resellers.setResell(h.key, l.id, true);
  const a = await s.resellers.createReseller({ name: "Silk Way Tours", pct: 10 }), b = await s.resellers.createReseller({ name: "Other Agency", pct: 10 });
  const ra = await s.db.one("SELECT * FROM resellers WHERE id=?", a.id), rb = await s.db.one("SELECT * FROM resellers WHERE id=?", b.id);
  const time = l.times[0];
  const pub = async (date) => (await s.core.availability(l.id, date, 1))[0].times.find((t) => t.time === time);
  const agency = async (r, date) => (await s.agencies.agencyTimes(r, l.id, { date })).days.find((d) => d.date === date).times.find((t) => t.time === time);
  return { s, h, l, a, b, ra, rb, time, pub, agency };
}

test("places kept for an agency are closed to others and open to it, and the provider sees them", async () => {
  const { s, h, l, a, ra, rb, time, pub, agency } = await held();
  const date = day(20);
  await s.resellers.giveAllotment(h.key, { listing_id: l.id, reseller_id: a.id, date_from: day(10), date_to: day(30), places: 4, release_days: 7 });
  assert.equal((await pub(date)).free, 2, "travellers see only what is not kept");
  assert.deepEqual([(await agency(ra, date)).free, (await agency(ra, date)).held], [6, 4], "the agency sees its own places too");
  assert.equal((await agency(rb, date)).free, 2, "another agency does not get them");
  await assert.rejects(s.core.book({ listing_id: l.id, date, time, guests: 3, guest_name: "Anna" }), (e) => e.code === "full");
  await s.agencies.agencyBook(ra, { listing_id: l.id, date, time, guests: 3, guest_name: "Kim" });
  assert.equal((await pub(date)).free, 2, "the agency used its own places, so travellers keep theirs");
  assert.deepEqual([(await agency(ra, date)).free, (await agency(ra, date)).held], [3, 1]);
  const [kept] = await s.resellers.hostAllotments(h.key);
  assert.deepEqual([kept.agency, kept.places, kept.used], ["Silk Way Tours", 4, 3]);
  const cal = await s.core.slotCalendar(h.key, l.id, date, 1);
  assert.equal(cal.days[0].slots.find((x) => x.time === time).kept, 1, "the provider's calendar shows what is still kept");
  assert.equal((await s.resellers.availability(ra, { productId: l.id, optionId: "DEFAULT", localDateStart: date, localDateEnd: date, units: [{ id: "adult", quantity: 1 }] }, false)).find((x) => x.id.includes(`T${time}`)).vacancies, 3, "the OCTO API counts them for the agency");
});

test("unused places go back on sale before the visit, and the provider can end them early", async () => {
  const { s, h, l, a, ra, pub, agency } = await held();
  await s.resellers.giveAllotment(h.key, { listing_id: l.id, reseller_id: a.id, date_from: day(1), date_to: day(30), places: 4, release_days: 7 });
  assert.equal((await pub(day(5))).free, 6, "within the release time the places are everyone's again");
  assert.equal((await agency(ra, day(5))).held, 0);
  assert.equal((await pub(day(12))).free, 2);
  const [kept] = await s.resellers.hostAllotments(h.key);
  const other = await s.core.createHost("Someone else");
  await assert.rejects(s.resellers.endAllotment(other.key, kept.id), (e) => e.status === 404, "only the provider who gave them");
  await s.resellers.endAllotment(h.key, kept.id);
  assert.equal((await pub(day(12))).free, 6);
  assert.equal((await s.resellers.hostAllotments(h.key)).length, 0);
});

test("held places are checked: shared offers only, a real agency, sensible dates, and never more than the offer holds", async () => {
  const { s, h, l, a, b } = await held();
  const give = (p) => s.resellers.giveAllotment(h.key, { listing_id: l.id, reseller_id: a.id, date_from: day(3), date_to: day(9), places: 2, release_days: 2, ...p });
  await assert.rejects(give({ reseller_id: "rs_nobody" }), (e) => e.status === 404);
  await assert.rejects(give({ date_from: day(-1) }), (e) => e.status === 400);
  await assert.rejects(give({ date_to: day(1) }), (e) => e.status === 400);
  await assert.rejects(give({ places: 7 }), (e) => e.status === 400);
  await assert.rejects(give({ release_days: 90 }), (e) => e.status === 400);
  await give({ places: 4 });
  await assert.rejects(give({ reseller_id: b.id, places: 3 }), (e) => e.code === "too_many", "4 + 3 is more than the 6 places");
  await give({ reseller_id: b.id, places: 2, date_from: day(10), date_to: day(12) });
  await s.resellers.setResell(h.key, l.id, false);
  await assert.rejects(give({}), (e) => e.code === "resell");
  await s.resellers.setReseller(b.id, { active: false });
  await s.resellers.setResell(h.key, l.id, true);
  await assert.rejects(give({ reseller_id: b.id, date_from: day(40), date_to: day(41) }), (e) => e.status === 404, "a switched-off agency gets nothing new");
});
