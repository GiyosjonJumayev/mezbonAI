// The administrator's dashboard: numbers by period and dimension, money, the verification queue, automatic verification, activities.
import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "../src/lib/i18n.mjs";
import { day, req, serve, status } from "./helpers.mjs";

const ADMIN = { ADMIN_KEY: "k".repeat(30) };
async function admin(s) {
  const r = await s.post("/api/admin/login", { key: ADMIN.ADMIN_KEY }, { Origin: s.base });
  return { Cookie: r.headers.getSetCookie()[0].split(";")[0], Origin: s.base };
}

test("the dashboard counts tourists who came, who booked, and who asked but did not book, by period and by activity, region and provider", async () => {
  const s = await serve({ env: ADMIN }), h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  const sold = await s.core.book(req(l, { guests: 3 }));
  await s.payTest(sold.token);
  await s.core.decide(h.key, await s.core.bookingId(sold.token), true);
  await s.core.book(req(l, { guests: 2, date: day(3) })); // a hold that is never paid
  await s.db.run("INSERT INTO group_requests (id,token,listing_id,date,guests,name,email,lang) VALUES ('g1','tg1',?,?,12,'Maktab','m@example.com','en')", l.id, day(5));
  const head = await admin(s);
  for (const period of ["day", "week", "month", "year"]) {
    const d = await s.get(`/api/admin/stats?period=${period}&sample=1`, head);
    assert.equal(d.period, period);
    assert.equal(d.series.length, { day: 30, week: 12, month: 12, year: 5 }[period]);
    assert.deepEqual([d.total.bookings, d.total.tourists, d.total.lost, d.total.asked], [1, 3, 2, 3], period);
    assert.ok(d.total.gross > 0 && d.total.platform > 0);
    assert.deepEqual([d.categories[0].key, d.regions[0].key, d.hosts[0].name], [l.category, l.region, "Rustam"]);
    assert.deepEqual(d.lost.map((x) => x.why).sort(), ["group", "unpaid"]);
  }
  const none = await s.get("/api/admin/stats?period=month&sample=1&region=xorazm", head);
  assert.equal(none.total.asked, 0, "a region filter narrows every number");
  assert.equal((await s.get("/api/admin/stats?period=month", head)).total.bookings, 0, "test money is left out unless sample data is shown");
  assert.equal((await fetch(`${s.base}/api/admin/stats?period=decade`, { headers: head })).status, 400);
  assert.equal((await fetch(`${s.base}/api/admin/stats?period=day&category=x';--`, { headers: head })).status, 400);
  assert.equal((await fetch(`${s.base}/api/admin/stats`)).status, 401, "administrators only");
  const money = await s.get("/api/admin/revenue?period=month&sample=1", head);
  assert.ok(money.total.received > 0 && money.total.commission > 0 && money.series.length === 12);
});

test("automatic verification is off by default, follows only the rules switched on, and never overrides an administrator's no", async () => {
  const s = await serve({ env: ADMIN }), head = await admin(s), h = await s.core.createHost("Lola"), other = await s.core.createHost("Anvar");
  await s.publishListing(h.key);
  assert.equal((await s.get("/api/admin/auto-verify", head)).on, false);
  assert.equal(await s.console.autoVerify(), 0);
  await s.db.run("UPDATE hosts SET created_at = now() - interval '2 days', phone='+998901112233'");
  const r = await (await s.post("/api/admin/auto-verify", { on: true, email: false, passkey: false, clean: true, phone: true, listing: true, min_hours: 24 }, head)).json();
  assert.deepEqual([r.on, r.verified], [true, 1], "Lola has a phone and an offer on sale; Anvar has no offer");
  assert.equal((await s.db.one("SELECT verified_by FROM hosts WHERE id=?", h.id)).verified_by, "auto");
  assert.equal((await s.db.one("SELECT verified_at FROM hosts WHERE id=?", other.id)).verified_at, null);
  // The administrator takes it back: the rules leave Lola alone from now on
  await s.post("/api/admin/verify", { ids: [h.id], on: false }, head);
  assert.equal(await s.console.autoVerify(), 0);
  assert.equal((await s.db.one("SELECT verified_by FROM hosts WHERE id=?", h.id)).verified_by, "denied");
  assert.equal((await s.post("/api/admin/auto-verify", { on: true, email: false, phone: false, passkey: false, listing: false, clean: false }, head)).status, 400, "no rule at all is refused");
  const queue = await s.get("/api/admin/verify?state=waiting", head);
  assert.ok(queue.some((x) => x.id === other.id && x.phone === true && x.listings === 0));
  await s.post("/api/admin/verify", { ids: [other.id] }, head);
  assert.equal((await s.db.one("SELECT verified_by FROM hosts WHERE id=?", other.id)).verified_by, "admin");
});

test("new activities are added from the console, appear everywhere at once, and cannot be removed while in use", async () => {
  const s = await serve({ env: ADMIN }), head = await admin(s);
  const add = await s.post("/api/admin/categories", { key: "horse_riding", names: { uz: "Otda sayr", en: "Horse riding", ru: "Конная прогулка" } }, head);
  assert.equal(add.status, 200);
  assert.equal((await s.get("/api/config")).categories.horse_riding.de, "Horse riding", "a missing language falls back to English");
  assert.equal(CATEGORIES.horse_riding.ru, "Конная прогулка");
  for (const [body, code] of [[{ key: "pottery", names: { uz: "a", en: "b" } }, 409], [{ key: "Bad Key", names: { uz: "a", en: "b" } }, 400], [{ key: "camel", names: { uz: "Tuya" } }, 400], [{ key: "horse_riding", names: { uz: "a", en: "b" } }, 409]]) assert.equal((await s.post("/api/admin/categories", body, head)).status, code, body.key);
  const h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  await s.core.updateListing(h.key, l.id, { category: "horse_riding" });
  assert.equal((await s.core.search({ category: "horse_riding", log: false })).length, 1);
  assert.equal((await s.post("/api/admin/categories/horse_riding/remove", {}, head)).status, 409);
  assert.equal((await s.post("/api/admin/categories/pottery/remove", {}, head)).status, 409);
  await s.core.updateListing(h.key, l.id, { category: "pottery" });
  assert.equal((await s.post("/api/admin/categories/horse_riding/remove", {}, head)).status, 200);
  await status(s.core.updateListing(h.key, l.id, { category: "horse_riding" }), 400);
});
