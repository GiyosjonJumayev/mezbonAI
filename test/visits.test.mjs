// A visit to a provider's home: signed words only, one provider however often it is sent, and the pilot's numbers.
import test from "node:test";
import assert from "node:assert/strict";
import { consentText } from "../public/consent.js";
import { addDays, today } from "../src/lib/util.mjs";
import { serve, status } from "./helpers.mjs";

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(400, 7)]).toString("base64"), JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 1)]).toString("base64");
const visit = (o = {}, c = {}) => {
  const offer = { category: "wood", region: "xorazm", place: "Xiva", price_uzs: 160000, duration_min: 120, capacity: 4, weekdays: [1, 3, 5], times: ["11:00"], address: "Ichan qal’a", ...o.offer };
  const words = { signed: "Jasur Karimov", offer: `Yog‘och o‘ymakorligi, ${offer.place}`, price: offer.price_uzs, commission: 12, photosOk: c.photos_ok ?? true };
  return { id: `v_${"a1".repeat(16)}`, name: "Jasur usta", type: "artisan", phone: "90 123 45 67", said: "Xivada yog‘och o‘ymakorligi, ikki soat, 160 ming so‘m, 4 kishi", ...o, offer, consent: { signed: words.signed, agreed: true, photos_ok: true, signature: PNG, at: new Date().toISOString(), text: consentText(words), ...c } };
};
const admin = async (s) => { const h = { Cookie: (await s.post("/api/admin/login", { key: "admin-key-admin-key-admin-key" })).headers.getSetCookie()[0].split(";")[0], Origin: s.base }; return { h, post: (p, b) => s.post(p, b, h), get: (p) => s.get(p, h) }; };

test("a visit sent twice, even at once, makes one provider with one offer on sale", async () => {
  const s = await serve({ env: { ADMIN_KEY: "admin-key-admin-key-admin-key" } }), a = await admin(s), v = visit();
  assert.equal((await s.post("/api/admin/visits", v)).status, 401, "team only");
  const both = await Promise.all([a.post("/api/admin/visits", v), a.post("/api/admin/visits", v)]);
  assert.deepEqual(both.map((r) => r.status), [200, 200]);
  const [x, y] = await Promise.all(both.map((r) => r.json()));
  assert.deepEqual(x, y);
  for (const n of [0, 1, 1, 0]) assert.equal((await a.post(`/api/admin/visits/${v.id}/photo`, { n, data: JPG })).status, 200);
  assert.equal((await a.post(`/api/admin/visits/${v.id}/photo`, { n: 2, data: PNG.slice(4) })).status, 400);
  const done = await (await a.post(`/api/admin/visits/${v.id}/finish`)).json(), again = await (await a.post(`/api/admin/visits/${v.id}/finish`)).json();
  assert.match(done.url, /\/mezbon#kirish=/); assert.equal(again.listing_id, done.listing_id);
  assert.equal((await s.db.one("SELECT COUNT(*)::int n FROM hosts")).n, 1);
  const l = await s.get(`/api/listings/${x.listing_id}`);
  assert.deepEqual([l.category, l.region, l.price_uzs, l.capacity, l.times, l.weekdays, l.photos.length], ["wood", "xorazm", 160000, 4, ["11:00"], [1, 3, 5], 2]);
  assert.equal((await s.db.one("SELECT phone FROM hosts")).phone, "+998901234567");
  assert.equal((await a.get(`/api/admin/visits/${v.id}/signature`)).png, PNG);
  assert.ok(!JSON.stringify(await a.get("/api/admin/visits")).includes(PNG));

  assert.equal((await a.post(`/api/admin/visits/${v.id}/withdraw`)).status, 200);
  assert.equal((await fetch(`${s.base}/api/listings/${x.listing_id}`)).status, 404, "the offer leaves the site");
  assert.equal((await fetch(`${s.base}/api/admin/visits/${v.id}/signature`, { headers: a.h })).status, 404, "the signature is erased");
  assert.equal((await a.post("/api/admin/visits", v)).status, 409);
});

test("nothing is made without the exact signed words; photos only when allowed", async () => {
  const s = await serve(), { visits, db } = s;
  for (const [o, c] of [[{}, { agreed: false }], [{}, { signature: "" }], [{}, { signature: JPG }], [{}, { text: "boshqa matn" }], [{}, { photos_ok: false, text: visit().consent.text }], [{}, { at: "x" }], [{ id: "v_1" }], [{ offer: { category: "x" } }], [{ name: "" }], [{ phone: "12" }]]) { const v = visit(o.offer ? {} : o, c); if (o.offer) v.offer.category = "x"; await status((async () => visits.saveVisit(v))(), 400); }
  const dearer = visit(); dearer.offer.price_uzs = 999000; // a price the provider did not sign
  await status(visits.saveVisit(dearer), 400);
  assert.equal((await db.one("SELECT COUNT(*)::int n FROM hosts")).n, 0, "a refused visit leaves nothing behind");
  const v = visit({}, { photos_ok: false }), made = await visits.saveVisit(v);
  await status(visits.visitPhoto(v.id, 0, () => { throw new Error("must not be stored"); }), 403);
  assert.ok((await visits.finishVisit(v.id)).url && made.listing_id);
  const p = (await s.pilot.pilot()).hosts.find((h) => h.name === "Jasur usta"); assert.deepEqual([p.offers, p.visited, p.next], [1, true, "photos"]);
});

test("the pilot counts only what really happened, against goals an administrator sets", async () => {
  const s = await serve({ env: { ADMIN_KEY: "admin-key-admin-key-admin-key" } }), a = await admin(s), h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  assert.ok((await a.get("/api/admin/pilot")).goals.every((g) => g.goal === null), "no goal is made up");
  const set = await (await a.post("/api/admin/pilot", { goals: [{ key: "offers", goal: 5, due: addDays(today(), 30) }, { key: "visits", goal: 10, due: addDays(today(), 30) }] })).json();
  const g = (k, p = set) => p.goals.find((x) => x.key === k);
  assert.deepEqual([g("offers").now, g("offers").goal, g("offers").days, g("visits").now], [1, 5, 30, 0]);
  await s.db.run("INSERT INTO bookings (id,token,listing_id,date,time,guests,guest_name,lang,channel,status,total_uzs,host_uzs,hotel_uzs,platform_uzs) SELECT 'b_x','tok',?,?::date,'10:00',2,'Emma','de','web','confirmed',300000,264000,0,36000", l.id, addDays(today(), -2));
  assert.equal(g("visits", await s.pilot.pilot()).now, 0, "a visit nobody paid for does not count");
  for (const goals of [[{ key: "x", goal: 1, due: today() }], [{ key: "offers", goal: 0, due: today() }], [{ key: "offers", goal: 3 }]]) assert.equal((await a.post("/api/admin/pilot", { goals })).status, 400);
  await a.post("/api/admin/pilot", { goals: [{ key: "offers", goal: null }] });
  assert.equal(g("offers", await s.pilot.pilot()).goal, null);
  const r = (await s.pilot.pilot()).ready; assert.deepEqual([r.site, r.payments], [false, []]);
});
