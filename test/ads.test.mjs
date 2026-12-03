// Places on the map, guides and tour companies, paid advertising with a free trial, requests, profiles and their numbers.
import test from "node:test";
import assert from "node:assert/strict";
import { createMaps, tileAllowed } from "../src/http/maps.mjs";
import { AD_PLANS, AD_TRIAL_DAYS } from "../src/domain/ads.mjs";
import { eventually, serve, status, testConfig } from "./helpers.mjs";

const MAIL = { SMTP_URL: "smtp://mail.test", MAIL_FROM: "SilkRoad <x@example.com>" };
async function app() {
  const out = [], s = await serve({ env: MAIL, mailer: { sendMail: async (m) => { out.push(m); }, close() {} } });
  const guide = await s.core.createHost("Dilnoza", { type: "guide" }), home = await s.core.createHost("Rustam");
  return { ...s, out, guide, home, head: { "X-Host-Key": guide.key }, flush: () => s.mail.work() };
}
const AD = { headline: "Samarqand bo‘ylab litsenziyali gid", text: "Registon, Go‘ri Amir va Shohi Zinda bo‘ylab 5 tilda ekskursiya.", sites: ["registon"], regions: ["samarqand"] };
const days = (iso) => Math.round((new Date(iso) - Date.now()) / 864e5);

test("a place: a home shows only its area, an office its address; work details are checked", async () => {
  const s = await app();
  await status(s.core.setPlace(s.home.key, { point: { lat: 51, lng: 10 } }), 400);
  await status(s.core.setPlace(s.home.key, { region: "atlantis" }), 400);
  assert.equal((await s.core.setPlace(s.home.key, { address: "Rishton, Kulollar 5", region: "fargona", point: { lat: 40.356789, lng: 71.284321 }, exact_public: true })).exact_public, false, "a home is never exact");
  assert.equal((await s.core.setPlace(s.guide.key, { address: "Samarqand, Registon ko‘chasi 1", region: "samarqand", point: { lat: 39.654712, lng: 66.975821 }, exact_public: true })).exact_public, true);
  await status(s.core.setWork(s.guide.key, { telegram: "a b" }), 400);
  await status(s.core.setWork(s.guide.key, { website: "http://insecure.example" }), 400);
  await status(s.core.setWork(s.guide.key, { phone: "12345" }), 400);
  await status(s.core.setWork(s.guide.key, { services: [{ name: "Ekskursiya t.me/dilnoza", unit: "day" }] }), 400, "no contacts in a service name");
  await status(s.core.setWork(s.guide.key, { experience_since: 1800 }), 400);
  await s.core.setWork(s.guide.key, { licence_no: "gid-0042", sites: ["registon", "guramir", "registon"], regions: ["samarqand"], day_rate_uzs: 600000, experience_since: 2012, phone: "+998 90 123-45-67", telegram: "https://t.me/dilnoza_gid", website: "dilnoza.example.uz", contacts_public: true,
    services: [{ name: "Shahar bo‘ylab ekskursiya", price_uzs: 600000, unit: "day" }, { name: "Registon kechki sayr", price_uzs: 150000, unit: "person" }] });
  const p = await s.core.myPlace(s.guide.key);
  assert.deepEqual([p.licence_no, p.sites, p.phone, p.telegram, p.website, p.experience_since, p.services.length], ["GID-0042", ["registon", "guramir"], "+998901234567", "dilnoza_gid", "https://dilnoza.example.uz/", 2012, 2]);
  await s.core.adminLicence(s.guide.id, true);
  assert.equal((await s.core.myPlace(s.guide.key)).licence_checked, true);
  await s.core.setWork(s.guide.key, { licence_no: "GID-0099" });
  assert.equal((await s.core.myPlace(s.guide.key)).licence_checked, false, "a new number must be checked again");
  // a home host becomes a public profile only through a published offer or a live advertisement
  await s.publishListing(s.home.key);
  const pub = await s.get(`/api/providers/${s.home.id}`);
  assert.deepEqual(pub.place, { region: "fargona", address: null, point: [40.36, 71.28], approx: true });
});

test("advertising: contacts refused, a free trial once, the paid days added, shown where chosen, stopped by the administrator", async () => {
  const s = await app();
  await status(s.core.startTrial(s.guide.key), 409);
  await status(s.core.saveAd(s.guide.key, { ...AD, text: "Qo‘ng‘iroq qiling: +998 90 123 45 67, juda arzon" }), 400);
  await status(s.core.saveAd(s.guide.key, { ...AD, sites: [], regions: [] }), 400);
  await s.core.saveAd(s.guide.key, AD);
  assert.equal((await s.core.myAd(s.guide.key)).status, "draft");
  assert.equal((await s.get("/api/ads?site=registon")).length, 0, "a draft is not shown");
  const t = await s.core.startTrial(s.guide.key);
  assert.equal(t.status, "live");
  assert.equal(days(t.ad.until), AD_TRIAL_DAYS);
  await status(s.core.startTrial(s.guide.key), 409);
  assert.equal((await s.post("/api/host/ad/pay", { period: "month", method: "test" }, s.head)).status, 200);
  assert.equal(days((await s.core.myAd(s.guide.key)).ad.until), AD_TRIAL_DAYS + AD_PLANS.month.days, "paid days are added to what is left");
  assert.equal((await s.post("/api/host/ad/pay", { period: "decade", method: "test" }, s.head)).status, 400);
  const [card] = await s.get("/api/ads?site=registon&lang=en");
  assert.deepEqual([card.name, card.type, card.original, card.headline], ["Dilnoza", "guide", true, AD.headline], "without AI the Uzbek text, marked");
  assert.equal((await s.get("/api/ads?site=kalon")).length, 0, "not in Bukhara");
  assert.equal((await s.get("/api/ads?region=samarqand")).length, 1);
  assert.equal((await s.get("/api/ads?region=samarqand&language=ja")).length, 0);
  assert.ok(!JSON.stringify(card).includes("998"), "contacts are never in a card");
  for (let i = 0; i < 3; i++) await s.post(`/api/ads/${card.id}/seen`, { kind: "shown" });
  await s.post(`/api/ads/${card.id}/seen`, { kind: "clicks" });
  assert.deepEqual([(await s.core.myAd(s.guide.key)).stats.shown, (await s.core.myAd(s.guide.key)).stats.clicks], [1, 1], "once per visitor");
  await s.core.pauseAd(s.guide.key, true);
  assert.equal((await s.get("/api/ads?site=registon")).length, 0);
  await s.core.pauseAd(s.guide.key, false);
  await s.core.adminStopAd(card.id, "Litsenziya soxta");
  assert.equal((await s.get("/api/ads?site=registon")).length, 0);
  assert.equal((await s.post("/api/host/ad/pay", { period: "week", method: "test" }, s.head)).status, 409, "a stopped advertisement cannot be paid for");
  await s.core.adminStopAd(card.id, "");
  assert.equal((await s.get("/api/ads?site=registon")).length, 1);
  assert.equal((await fetch(`${s.base}/api/admin/ads`)).status, 401);
});

test("a traveller writes to an advertiser: contacts hidden, no address for the provider, the answer by e-mail", async () => {
  const s = await app();
  await status(s.core.askLead(s.guide.id, { name: "Anna", email: "anna@example.com", text: "Hi", lang: "de" }), 404);
  await s.core.saveAd(s.guide.key, AD);
  await s.core.startTrial(s.guide.key);
  await s.post(`/api/providers/${s.guide.id}/lead`, { name: "Anna", email: "anna@example.com", text: "Wir sind 6 Personen, schreiben Sie an anna@mail.de", guests: 6, site: "registon", lang: "de" });
  const [l] = await s.core.leads(s.guide.key);
  assert.ok(!JSON.stringify(l).includes("anna@example.com") && !l.text.includes("anna@mail.de") && l.guests === 6 && l.site_id === "registon");
  assert.equal(Number((await s.core.hostHome(s.guide.key)).sums.leads), 1);
  await s.core.answerLead(s.guide.key, l.id, "Ha, 10-may kuni bo‘shman");
  await eventually(async () => { await s.flush(); return s.out.some((m) => m.to === "anna@example.com"); });
  assert.equal((await s.core.myAd(s.guide.key)).stats.leads, 1);
  await status(s.core.answerLead(s.home.key, l.id, "x"), 404);
});

test("a profile: photos, services, years, contacts only while advertising; numbers for the provider and the administrator", async () => {
  const s = await app();
  await s.core.setWork(s.guide.key, { phone: "901234567", contacts_public: true, experience_since: 2015, services: [{ name: "Ekskursiya", price_uzs: 500000, unit: "day" }] });
  await s.core.setPlace(s.guide.key, { region: "samarqand", point: { lat: 39.65, lng: 66.97 }, exact_public: true });
  assert.equal((await fetch(`${s.base}/api/providers/${s.guide.id}`)).status, 404, "no offer and no advertisement: no public page");
  await s.core.saveAd(s.guide.key, AD);
  await s.core.startTrial(s.guide.key);
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da6300010000050001a5f645400000000049454e44ae426082", "hex").toString("base64");
  const up = await (await s.post("/api/host/photos", { data: png }, s.head)).json();
  assert.equal(up.photos.length, 1);
  const p = await s.get(`/api/providers/${s.guide.id}?lang=en`);
  assert.deepEqual([p.experience_since, p.services[0].unit, p.gallery, p.has_contacts, p.place.approx, p.ad.name], [2015, "day", up.photos, true, false, "Dilnoza"]);
  assert.ok(!JSON.stringify(p).includes("901234567"), "the phone is not in the page");
  for (let i = 0; i < 2; i++) await s.post(`/api/providers/${s.guide.id}/seen`, {});
  assert.equal((await (await s.post(`/api/providers/${s.guide.id}/contacts`, {})).json()).phone, "+998901234567");
  assert.equal((await s.post(`/api/providers/${s.home.id}/contacts`, {})).status, 404);
  await s.post(`/api/providers/${s.guide.id}/lead`, { name: "Li", email: "li@example.com", text: "Can you guide us on Monday?", lang: "zh" });
  const st = await s.get("/api/host/stats?days=30", s.head);
  assert.deepEqual([st.now.views, st.now.reveals, st.now.leads, st.now.contacts, st.series.length], [1, 1, 1, 2, 30]);
  const all = await s.core.adminProfiles(30), row = all.rows.find((r) => r.id === s.guide.id);
  assert.deepEqual([row.views, row.reveals, row.leads, row.ad], [1, 1, 1, "live"]);
  assert.ok(all.total.views >= 1 && all.byType.some((x) => x.type === "guide"));
  await s.post("/api/host/photos/remove", { file: up.photos[0] }, s.head);
  assert.equal((await fetch(`${s.base}/photos/${up.photos[0]}`)).status, 404);
  await s.core.pauseAd(s.guide.key, true);
  assert.equal((await s.post(`/api/providers/${s.guide.id}/contacts`, {})).status, 404, "contacts close with the advertisement");
});

test("map pictures: only around Uzbekistan, fetched once and kept", async () => {
  assert.ok(tileAllowed(12, 2809, 1559), "Samarkand");
  assert.ok(!tileAllowed(12, 2100, 1360), "Europe");
  assert.ok(!tileAllowed(3, 5, 3) && !tileAllowed(19, 1, 1));
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  let calls = 0;
  const maps = createMaps({ config: testConfig(), fetchFn: async (url, o) => { calls++; assert.match(o.headers["User-Agent"], /SilkRoad/); return new Response(png); } });
  const res = () => { const r = { head: null, body: null, writeHead(c, h) { r.head = [c, h]; }, end(b) { r.body = b; } }; return r; };
  const a = res(); await maps.tile(a, 12, 2809, 1559);
  const b = res(); await maps.tile(b, 12, 2809, 1559);
  assert.deepEqual([a.head[0], b.head[0], calls], [200, 200, 1]);
  await assert.rejects(maps.tile(res(), 12, 2100, 1360), (e) => e.status === 404);
  const busy = createMaps({ config: { ...testConfig(), tileBudget: 2 }, fetchFn: async () => new Response(png) });
  await busy.tile(res(), 12, 2809, 1560); await busy.tile(res(), 12, 2809, 1561);
  await assert.rejects(busy.tile(res(), 12, 2809, 1562), (e) => e.status === 503, "all visitors together have a budget");
  const s = await serve();
  assert.equal((await fetch(`${s.base}/tiles/12/2809/1559.png`)).status, 502, "no network in tests: the page shows a note instead");
});
