// Daily users for the dashboard: visitors, travellers, providers and agencies, each counted once a day,
// kept only as keyed hashes; and the statistics built on them by day, week and month.
import test from "node:test";
import assert from "node:assert/strict";
import { eventually, serve } from "./helpers.mjs";

const ADMIN_KEY = "admin-key-admin-key-admin-key";
const jarOf = (r, base) => ({ Cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "), Origin: base });
const MAIL = { SMTP_URL: "smtp://localhost", MAIL_FROM: "SilkRoad <no-reply@example.com>" };
const browser = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Firefox/130.0" };

test("a visitor, a traveller and a provider are each counted once a day, and crawlers not at all", async () => {
  const out = [], s = await serve({ env: { ADMIN_KEY, ...MAIL }, mailer: { sendMail: async (m) => { out.push(m); }, close() {} } });
  for (let i = 0; i < 3; i++) await fetch(`${s.base}/`, { headers: browser });
  await fetch(`${s.base}/`, { headers: { "User-Agent": "Googlebot/2.1" } });
  const made = await s.post("/api/hosts", { name: "Rustam" }), hostJar = jarOf(made, s.base);
  for (let i = 0; i < 3; i++) await s.get("/api/host", hostJar);
  await s.post("/api/guest/code", { email: "anna@example.com", lang: "en" });
  await eventually(async () => { await s.mail.work(); return out.some((m) => m.to === "anna@example.com"); });
  const code = /: (\d{6})/.exec(out.find((m) => m.to === "anna@example.com").text)[1];
  const guestJar = jarOf(await s.post("/api/guest/in", { email: "anna@example.com", code }), s.base);
  await s.get("/api/guest", guestJar); await s.get("/api/guest", guestJar);

  await eventually(async () => {
    const rows = await s.db.all("SELECT audience, COUNT(*)::int n FROM activity GROUP BY 1 ORDER BY 1");
    assert.deepEqual(rows, [{ audience: "guest", n: 1 }, { audience: "host", n: 1 }, { audience: "visitor", n: 1 }]);
  });
  const stored = JSON.stringify(await s.db.all("SELECT * FROM activity"));
  for (const secret of ["anna@example.com", "127.0.0.1", "Firefox", made.headers.get("set-cookie")]) assert.ok(!stored.includes(secret), "only keyed hashes are kept");

  const admin = { Cookie: (await s.post("/api/admin/login", { key: ADMIN_KEY })).headers.getSetCookie()[0].split(";")[0] };
  const day = await s.get("/api/admin/activity?period=day", admin);
  assert.equal(day.series.length, 30);
  assert.deepEqual([day.series.at(-1).visitors, day.series.at(-1).guests, day.series.at(-1).hosts, day.series.at(-1).agencies], [1, 1, 1, 0]);
  assert.deepEqual([day.now.visitor.today, day.now.visitor.week, day.now.visitor.month], [1, 1, 1]);
  assert.equal(day.total.new_guests, 1, "the traveller joined today");
  const month = await s.get("/api/admin/activity?period=month", admin);
  assert.deepEqual([month.series.length, month.series.at(-1).hosts], [12, 1]);
  assert.equal((await fetch(`${s.base}/api/admin/activity`)).status, 401, "for administrators only");
});

test("the income report splits paid bookings by sales channel with the average booking", async () => {
  const s = await serve({ env: { ADMIN_KEY } });
  const host = await s.core.createHost("Rustam"), l = await s.publishListing(host.key);
  const b = await s.core.book({ listing_id: l.id, date: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), time: l.times[0], guests: 2, guest_name: "Kim", lang: "ko" });
  await s.payTest(b.token);
  const admin = { Cookie: (await s.post("/api/admin/login", { key: ADMIN_KEY })).headers.getSetCookie()[0].split(";")[0] };
  const r = await s.get("/api/admin/revenue?period=month&sample=1", admin);
  assert.equal(r.channels.length, 1);
  assert.ok(r.channels[0].gross > 0 && r.channels[0].platform > 0);
  assert.equal(r.average, r.channels[0].gross);
  assert.ok(r.takeRate > 0 && r.takeRate < 1);
});
