// The agency portal: sign in with the key, book at the trade price, see only one's own bookings, and get one numbered invoice a month.
import test from "node:test";
import assert from "node:assert/strict";
import { serve } from "./helpers.mjs";

async function portal() {
  const s = await serve();
  const h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  await s.resellers.setResell(h.key, l.id, true);
  const a = await s.resellers.createReseller({ name: "Silk Way Tours", pct: 10 }), b = await s.resellers.createReseller({ name: "Other Agency", pct: 12 });
  const open = async (key) => {
    const r = await s.post("/api/agency/sign-in", { key });
    if (r.status !== 200) return { status: r.status };
    const jar = { Cookie: r.headers.getSetCookie()[0].split(";")[0], Origin: s.base };
    return { status: 200, cookie: r.headers.getSetCookie()[0], get: async (p) => { const x = await fetch(s.base + p, { headers: jar }); return x.ok ? x.json() : { status: x.status }; }, post: (p, body = {}) => s.post(p, body, jar), jar };
  };
  return { s, h, l, a, b, open };
}
const lastMonth = () => { const d = new Date(Date.now() + 5 * 3600e3); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };

test("an agency signs in with its key into an HttpOnly session; a wrong or revoked key does not", async () => {
  const { s, a, open } = await portal();
  assert.equal((await open("sr_" + "x".repeat(32))).status, 401);
  assert.equal((await open("not a key")).status, 401);
  const p = await open(a.key);
  assert.match(p.cookie, /HttpOnly/i);
  assert.match(p.cookie, /SameSite=(Lax|Strict)/i);
  assert.ok(!p.cookie.includes(a.key), "the key itself is never the cookie");
  assert.equal((await p.get("/api/agency/me")).agency.name, "Silk Way Tours");
  assert.equal((await fetch(`${s.base}/api/agency/me`)).status, 401);
  await s.resellers.setReseller(a.id, { active: false });
  assert.equal((await p.get("/api/agency/me")).status, 401, "switching the agency off ends its sessions");
  await s.resellers.setReseller(a.id, { active: true });
  const q = await open(a.key);
  await q.post("/api/agency/sign-out");
  assert.equal((await q.get("/api/agency/me")).status, 401);
});

test("an agency sees shared offers at its trade price, books for a traveller, and sees only its own bookings", async () => {
  const { s, h, l, a, b, open } = await portal();
  const mine = await open(a.key), other = await open(b.key);
  const offers = await mine.get("/api/agency/offers");
  assert.equal(offers.length, 1);
  assert.equal(offers[0].net_uzs, offers[0].price_uzs - Math.round(offers[0].price_uzs * 0.1));
  const h2 = await s.core.createHost("Not shared"), hidden = await s.publishListing(h2.key);
  assert.equal((await mine.get(`/api/agency/offers/${hidden.id}/times`)).status, 404, "an offer not shared with agencies stays closed");
  const times = await mine.get(`/api/agency/offers/${l.id}/times?guests=3`);
  const day = times.days.filter((d) => d.times.length).at(-1), slot = day.times[0]; // far enough ahead to cancel
  assert.equal(slot.net_uzs, slot.unit_uzs - Math.round(slot.unit_uzs * 0.1));
  assert.equal((await mine.post("/api/agency/bookings", { listing_id: l.id, date: day.date, time: slot.time, guests: 3, guest_name: "" })).status, 400);
  const r = await mine.post("/api/agency/bookings", { listing_id: l.id, date: day.date, time: slot.time, guests: 3, guest_name: "Anna Schmidt", email: "anna@example.com", ref: "SWT-77", lang: "de" });
  assert.equal(r.status, 200);
  const booked = await r.json();
  assert.deepEqual([booked.status, booked.guests, booked.ref], ["paid", 3, "SWT-77"]);
  assert.equal(booked.net_uzs + booked.commission_uzs, booked.total_uzs);
  const seen = await s.core.guestBooking((await s.db.one("SELECT token FROM bookings WHERE id=?", booked.id)).token);
  assert.equal(seen.lang, "de");
  assert.equal(seen.guest_name, "Anna Schmidt");
  assert.equal((await mine.get("/api/agency/bookings")).length, 1);
  assert.equal((await other.get("/api/agency/bookings")).length, 0, "another agency sees nothing of it");
  assert.equal((await other.post(`/api/agency/bookings/${booked.id}/cancel`)).status, 404);
  await s.core.decide(h.key, booked.id, true);
  const [confirmed] = await mine.get("/api/agency/bookings");
  assert.ok(confirmed.ticket && confirmed.ticket_url.includes("ticket=1"), "the ticket is there for the traveller");
  const big = await mine.post("/api/agency/bookings", { listing_id: l.id, date: day.date, time: slot.time, guests: 999, guest_name: "Too many" });
  assert.equal(big.status, 400);
  const c = await mine.post(`/api/agency/bookings/${booked.id}/cancel`); assert.equal(c.status, 200, await c.text());
  assert.equal((await mine.get("/api/agency/bookings"))[0].status, "cancelled");
});

test("a finished month becomes one numbered invoice that never changes, with a safe spreadsheet file", async () => {
  const { s, h, l, a, open } = await portal();
  const p = await open(a.key), times = await p.get(`/api/agency/offers/${l.id}/times?guests=2`), day = times.days.filter((d) => d.times.length).at(-1);
  const one = await (await p.post("/api/agency/bookings", { listing_id: l.id, date: day.date, time: day.times[0].time, guests: 2, guest_name: "Kim", ref: "=HYPERLINK(\"http://evil\")" })).json();
  const two = await (await p.post("/api/agency/bookings", { listing_id: l.id, date: day.date, time: day.times[0].time, guests: 1, guest_name: "Yuki" })).json();
  await s.core.decide(h.key, one.id, true);
  const now = await p.get(`/api/agency/statements/${new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7)}`);
  assert.equal(now.lines.length, 2);
  assert.equal(now.can_issue, false, "the month is not over");
  const m = lastMonth();
  await s.db.run("UPDATE bookings SET created_at = ?::date + interval '3 days' WHERE id IN (?,?)", `${m}-01`, one.id, two.id);
  const st = await p.get(`/api/agency/statements/${m}`);
  assert.equal(st.can_issue, true);
  assert.equal(st.payable_uzs, st.gross_uzs - st.commission_uzs);
  assert.equal((await p.post(`/api/agency/statements/${m}/issue`)).status, 409, "the company's details come first");
  assert.equal((await p.post("/api/agency/details", { legal_name: "Silk Way Tours MChJ", inn: "12345", address: "Buxoro", email: "acc@silkway.example" })).status, 400);
  assert.equal((await p.post("/api/agency/details", { legal_name: "Silk Way Tours MChJ", inn: "301 234 567", address: "Buxoro, Labi Hovuz 1", email: "acc@silkway.example" })).status, 200);
  const inv = await (await p.post(`/api/agency/statements/${m}/issue`)).json();
  assert.match(inv.id, /^SR-\d{4}-\d{6}$/);
  assert.equal(inv.buyer.inn, "301234567");
  assert.equal(inv.lines.length, 2);
  const again = await (await p.post(`/api/agency/statements/${m}/issue`)).json();
  assert.equal(again.id, inv.id, "issuing twice gives the same invoice");
  await s.db.run("UPDATE bookings SET total_uzs = total_uzs WHERE id=?", two.id);
  await p.post(`/api/agency/bookings/${two.id}/cancel`);
  const kept = await p.get(`/api/agency/statements/${m}`);
  assert.equal(kept.id, inv.id);
  assert.equal(kept.payable_uzs, inv.payable_uzs, "a sent invoice is never rewritten");
  const csv = await (await fetch(`${s.base}/api/agency/statements/${m}.csv`, { headers: p.jar })).text();
  assert.ok(csv.includes(inv.id) && csv.includes(one.id));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://evil"")"`), "a value that looks like a formula is made harmless");
  assert.equal((await fetch(`${s.base}/api/agency/statements/${m}.csv`)).status, 401);
  assert.equal((await p.get("/api/agency/invoices")).length, 1);
  const paid = await s.agencies.adminInvoicePaid(inv.id, true);
  assert.ok(paid.paid_at);
  assert.equal((await s.agencies.adminInvoices())[0].agency, "Silk Way Tours");
});
