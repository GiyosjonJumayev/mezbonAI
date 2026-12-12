// The regional report for the Tourism Committee: counts by region, income only where enough providers earned,
// and read-only links that can be limited to one region, expire and be withdrawn.
import test from "node:test";
import assert from "node:assert/strict";
import { day, serve, setup, status } from "./helpers.mjs";

const ADMIN_KEY = "admin-key-admin-key-admin-key";

test("visits that happened are counted by region; one provider's income is never shown", async () => {
  const s = await setup();
  const { core, committee, db, host, l } = s;
  await core.updateListing(host.key, l.id, { nights: 1 });
  const a = await s.confirm({ guests: 2, lang: "zh" }), b = await s.confirm({ guests: 1, lang: "uz", time: "10:00", date: day(3) });
  await db.run("UPDATE bookings SET date=? WHERE token IN (?,?)", day(-3), a.token, b.token);
  await s.confirm({ guests: 4 }); // still ahead: not a visit yet
  await core.search({ region: "fargona", category: "carpet", lang: "en" }); // nothing to find

  const r = await committee.committeeReport({ days: 30 });
  assert.deepEqual([r.totals.visits, r.totals.guests, r.totals.guest_nights, r.totals.foreign_lang_guests, r.totals.earning_hosts], [2, 3, 3, 2, 1]);
  assert.equal(r.totals.host_uzs, null, "one provider: income hidden");
  const region = r.regions.find((x) => x.region === l.region);
  assert.deepEqual([region.visits, region.guests, region.host_uzs, region.offers], [2, 3, null, 1]);
  assert.equal(r.regions.length, 13, "every region, even without visits");
  assert.ok(r.gaps.some((g) => g.category === "carpet" && g.unmet >= 1), "what travellers looked for and did not find");
  assert.deepEqual(r.languages.map((x) => x.lang).sort(), ["uz", "zh"]);
  assert.equal(r.months.length, 12);
  assert.equal(r.stays.stays, 2);

  const one = await committee.committeeReport({ days: 30, region: "xorazm" });
  assert.deepEqual([one.totals.visits, one.regions.length, one.name], [0, 1, "Xorazm"]);
  await status(committee.committeeReport({ region: "mars" }), 400);
});

test("a read-only link opens the report, a regional link only its region, a withdrawn one nothing", async () => {
  const s = await serve({ env: { ADMIN_KEY } });
  const admin = { Cookie: (await s.post("/api/admin/login", { key: ADMIN_KEY })).headers.getSetCookie()[0].split(";")[0], Origin: s.base };
  assert.equal((await fetch(`${s.base}/api/admin/committee`)).status, 401, "administrators only");
  assert.equal((await s.get("/api/admin/committee?days=90", admin)).days, 90);

  const made = await (await s.post("/api/admin/observer-links", { label: "Turizm qo‘mitasi", days: 90 }, admin)).json();
  const key = made.url.split("#k=")[1];
  assert.match(made.url, /\/qomita#k=ob_/);
  const all = await (await s.post("/api/committee/report", { key, days: 30 })).json();
  assert.deepEqual([all.viewer.label, all.regions.length], ["Turizm qo‘mitasi", 13]);

  const local = await (await s.post("/api/admin/observer-links", { label: "Xorazm turizm boshqarmasi", region: "xorazm" }, admin)).json();
  const lk = local.url.split("#k=")[1];
  const mine = await (await s.post("/api/committee/report", { key: lk, region: "samarqand" })).json();
  assert.deepEqual([mine.region, mine.regions.length], ["xorazm", 1], "a regional link shows its own region only");

  const list = await s.get("/api/admin/observer-links", admin);
  assert.equal(list.find((x) => x.id === made.id).views, 1);
  assert.ok(!JSON.stringify(list).includes(key), "only the hash is kept");
  await s.post(`/api/admin/observer-links/${made.id}/revoke`, {}, admin);
  assert.equal((await s.post("/api/committee/report", { key })).status, 401);
  assert.equal((await s.post("/api/committee/report", { key: "ob_nonsense" })).status, 401);
});
