// A provider's team: invitations by e-mail, roles that limit what a member can do, guides assigned to visits, sales channels.
import test from "node:test";
import assert from "node:assert/strict";
import { day, eventually, req, serve } from "./helpers.mjs";

const MAIL = { SMTP_URL: "smtp://mail.test", MAIL_FROM: "SilkRoad <x@example.com>" };
async function app() {
  const out = [], s = await serve({ env: MAIL, mailer: { sendMail: async (m) => { out.push(m); }, close() {} } });
  const host = await s.core.createHost("Rustam"), l = await s.publishListing(host.key), head = { "X-Host-Key": host.key };
  const linkFor = async (to) => { await eventually(async () => { await s.mail.work(); return out.some((m) => m.to === to); }); return /#jamoa=(j_[A-Za-z0-9_-]+)/.exec(out.filter((m) => m.to === to).at(-1).text)[1]; };
  const join = async (token) => { const r = await s.post("/api/team/join", { token }); return { status: r.status, body: await r.json(), head: { Cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "), Origin: s.base } }; };
  const visit = async (time = "10:00") => {
    const b = await s.core.book(req(l, { date: day(1), time }));
    await s.post(`/api/bookings/${b.token}/pay`, { method: "test" });
    const mine = (await s.core.hostHome(host.key)).bookings.find((x) => x.status === "paid");
    await s.core.decide(host.key, mine.id, true);
    await s.db.run("UPDATE bookings SET date=? WHERE id=?", (await import("./helpers.mjs")).day(0), mine.id);
    return { id: mine.id, code: (await s.db.one("SELECT ticket_code FROM bookings WHERE id=?", mine.id)).ticket_code };
  };
  return { ...s, out, host, l, head, linkFor, join, visit };
}

test("the owner invites a manager and a guide; each joins by a link and can do only what the role allows", async () => {
  const s = await app();
  assert.equal((await s.post("/api/host/team", { name: "Dilnoza", email: "dilnoza@example.com", role: "boss" }, s.head)).status, 400);
  await s.post("/api/host/team", { name: "Dilnoza", email: "dilnoza@example.com", role: "manager" }, s.head);
  await s.post("/api/host/team", { name: "Aziz", email: "aziz@example.com", role: "guide" }, s.head);
  assert.equal((await s.post("/api/host/team", { name: "Again", email: "DILNOZA@example.com", role: "guide" }, s.head)).status, 409);
  const manager = await s.join(await s.linkFor("dilnoza@example.com"));
  assert.deepEqual([manager.status, manager.body.member.role], [200, "manager"]);
  const used = await s.join((await s.linkFor("dilnoza@example.com")));
  assert.equal(used.status, 401, "a link works once");
  const home = await s.get("/api/host", manager.head);
  assert.deepEqual([home.me.role, home.me.name, home.listings.length], ["manager", "Dilnoza", 1]);
  assert.equal((await s.post("/api/host/bank", { account: "20208000900123456789", mfo: "00444", holder: "X" }, manager.head)).status, 403, "money stays with the owner");
  assert.equal((await fetch(`${s.base}/api/host/team`, { headers: manager.head })).status, 403);
  assert.equal((await s.post("/api/host/team", { name: "X", email: "x@example.com", role: "manager" }, manager.head)).status, 403);
  assert.equal((await fetch(`${s.base}/api/host/analytics`, { headers: manager.head })).status, 200, "a manager runs the business");
  // the guide sees only what is assigned to them
  const guide = await s.join(await s.linkFor("aziz@example.com"));
  const a = await s.visit(), b = await s.visit("15:00");
  assert.equal((await s.get("/api/host", guide.head)).bookings.length, 0);
  const team = (await s.get("/api/host", manager.head)).team;
  const aziz = team.find((m) => m.name === "Aziz");
  await s.post(`/api/host/bookings/${a.id}/assign`, { member: aziz.id }, manager.head);
  await eventually(async () => { await s.mail.work(); return s.out.some((m) => m.to === "aziz@example.com" && /biriktirildi/.test(m.subject)); });
  const g = await s.get("/api/host", guide.head);
  assert.deepEqual([g.me.role, g.bookings.length, g.bookings[0].id, "host_uzs" in g.bookings[0], g.sums.earned], ["guide", 1, a.id, false, 0], "no money for a guide");
  assert.equal((await fetch(`${s.base}/api/host/analytics`, { headers: guide.head })).status, 403);
  assert.equal((await s.post(`/api/host/bookings/${a.id}/assign`, { member: null }, guide.head)).status, 403);
  assert.equal((await s.post(`/api/host/tickets/${b.code}/check-in`, {}, guide.head)).status, 404, "not their visit");
  assert.equal((await s.post(`/api/host/tickets/${a.code}/check-in`, {}, guide.head)).status, 200);
  assert.equal((await s.post(`/api/host/bookings/${b.id}/messages`, { booking_id: b.id, text: "Salom" }, guide.head)).status, 404);
});

test("members sign in again by e-mail, lose access when removed; the same answer for unknown addresses", async () => {
  const s = await app();
  await s.post("/api/host/team", { name: "Aziz", email: "aziz@example.com", role: "guide" }, s.head);
  await s.join(await s.linkFor("aziz@example.com"));
  const before = s.out.length;
  const known = await s.post("/api/team/login", { email: "aziz@example.com" }), unknown = await s.post("/api/team/login", { email: "nobody@example.com" });
  assert.deepEqual([known.status, await known.text()], [unknown.status, await unknown.text()]);
  const again = await s.join(await s.linkFor("aziz@example.com"));
  assert.ok(s.out.length > before && again.status === 200);
  assert.equal((await fetch(`${s.base}/api/host`, { headers: again.head })).status, 200);
  const [m] = await s.get("/api/host/team", s.head);
  await s.post(`/api/host/team/${m.id}`, { remove: true }, s.head);
  assert.equal((await fetch(`${s.base}/api/host`, { headers: again.head })).status, 401, "removed: signed out everywhere");
});

test("sales channels: partners that sell the offers, what they sold, and sharing each offer on or off", async () => {
  const s = await app();
  await s.resellers.createReseller({ name: "Silk Travel Agency", pct: 12 });
  const c = await s.get("/api/host/channels", s.head);
  assert.equal(c.partners[0].name, "Silk Travel Agency");
  assert.equal(c.offers[0].id, s.l.id);
  const on = c.offers[0].resell;
  await s.post(`/api/host/listings/${s.l.id}/resell`, { on: !on }, s.head);
  assert.equal((await s.get("/api/host/channels", s.head)).offers[0].resell, !on);
  assert.equal((await s.post(`/api/host/listings/${s.l.id}/resell`, { on: true }, { "X-Host-Key": (await s.core.createHost("X")).key })).status, 404);
});
