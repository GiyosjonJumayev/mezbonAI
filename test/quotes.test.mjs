// Quotes of an agency: priced by the server, kept as sent, private margins, accepted once, booked once.
import test from "node:test";
import assert from "node:assert/strict";
import { addDays, today } from "../src/lib/util.mjs";
import { serve, status } from "./helpers.mjs";

async function world() {
  const s = await serve(), h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  await s.resellers.setResell(h.key, l.id, true);
  const mk = async (name) => { const { key } = await s.resellers.createReseller({ name, pct: 10 }), { token } = await s.agencies.agencySignIn(key); return { row: await s.agencies.agencyOf(token), cookie: (await s.post("/api/agency/sign-in", { key })).headers.getSetCookie()[0].split(";")[0] }; };
  const a = await mk("Silk Way Tours"), b = await mk("Other Agency");
  let date = addDays(today(), 3), times;
  for (; !times?.length; date = addDays(date, 1)) times = (await s.agencies.agencyTimes(a.row, l.id, { date, guests: 2 })).days.find((d) => d.date === date)?.times;
  date = addDays(date, -1);
  const brief = (o = {}) => ({ client: "Emma Klein", title: "Two days", lang: "de", guests: 2, margin_pct: 20, valid_until: addDays(today(), 7), items: [{ title: "Hotel", price_uzs: 500000 }, { listing_id: l.id, date, time: times[0].time, net_uzs: 1, price_uzs: 1 }], ...o });
  return { s, l, a, b, brief, date, t0: times[0] };
}

test("a quote is priced by the server; the client never sees the trade price", async () => {
  const { s, a, b, brief, l, date } = await world(), { quotes } = s;
  const q = await quotes.saveQuote(a.row, null, brief()), x = q.items[0];
  assert.deepEqual([x.kind, x.net_uzs, q.items[1].title], ["offer", Math.round(l.price_uzs * 0.9) * 2, "Hotel"]);
  assert.ok(x.price_uzs >= x.net_uzs * 1.2 && x.price_uzs < x.net_uzs * 1.2 + 1000, "the prices sent by the browser are ignored");
  assert.equal(q.total_uzs, x.price_uzs + 500000);
  const token = new URL(q.url).searchParams.get("q");
  await fetch(`${s.base}/api/quotes/${token}`, { headers: { Cookie: a.cookie } });
  assert.equal((await quotes.agencyQuotes(a.row))[0].status, "sent", "the agency looking is not the client");
  const seen = await s.get(`/api/quotes/${token}`), text = JSON.stringify(seen);
  assert.deepEqual([seen.agency, seen.total_uzs, seen.items[0].date], ["Silk Way Tours", q.total_uzs, date]);
  for (const secret of ["net_uzs", "margin", "public_uzs", "listing_id", String(x.net_uzs)]) assert.ok(!text.includes(secret), secret);
  assert.equal((await quotes.agencyQuotes(a.row))[0].status, "opened");
  assert.deepEqual(await quotes.agencyQuotes(b.row), []);
  await status(quotes.withdrawQuote(b.row, q.id), 404);
  await status(quotes.saveQuote(b.row, q.id, brief()), 404);
  for (const o of [{ items: [] }, { margin_pct: 101 }, { valid_until: "2020-01-01" }, { guests: 0 }, { client: "" }, { guests: 90 }]) await status(quotes.saveQuote(a.row, null, brief(o)), 400);
  assert.equal((await fetch(`${s.base}/api/agency/quotes`)).status, 401);
});

test("a quote is accepted once, each service is booked once, and a withdrawn link is closed", async () => {
  const { s, a, brief } = await world(), { quotes, db } = s;
  const q = await quotes.saveQuote(a.row, null, brief()), token = new URL(q.url).searchParams.get("q");
  assert.equal((await quotes.saveQuote(a.row, q.id, brief({ margin_pct: 0 }))).url, q.url, "the link stays the same");
  assert.equal((await quotes.acceptQuote(token, { name: "E. Klein" })).status, "accepted");
  assert.equal((await quotes.acceptQuote(token, { name: "Somebody else" })).accepted_name, "E. Klein");
  await status(quotes.saveQuote(a.row, q.id, brief()), 409);
  const two = await Promise.allSettled([quotes.bookQuoted(a.row, q.id, { index: 0 }), quotes.bookQuoted(a.row, q.id, { index: 0 })]);
  assert.deepEqual(two.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
  assert.equal((await s.agencies.agencyBookings(a.row)).filter((b) => b.ref === q.id).length, 1);
  assert.equal(two.find((r) => r.status === "fulfilled").value.booking.guest_name, "E. Klein");
  await status(quotes.bookQuoted(a.row, q.id, { index: 1 }), 400);
  await quotes.withdrawQuote(a.row, q.id);
  await status(quotes.clientQuote(token), 404);

  const old = await quotes.saveQuote(a.row, null, brief()), t2 = new URL(old.url).searchParams.get("q");
  await db.run("UPDATE quotes SET valid_until=?::date WHERE id=?", addDays(today(), -1), old.id);
  assert.equal((await quotes.clientQuote(t2)).status, "expired");
  await status(quotes.acceptQuote(t2, { name: "Late" }), 409);
});
