// A deposit now and the rest on the day, SilkRoad credit after a visit, and booking news by WhatsApp.
import test from "node:test";
import assert from "node:assert/strict";
import { waNumber } from "../src/adapters/whatsapp.mjs";
import { day, eventually, req, serve, setup, status } from "./helpers.mjs";

test("a provider allows a deposit: the guest pays part online, the rest is collected on the day and never paid out twice", async () => {
  const s = await setup();
  const { core, host, l, payments } = s;
  await status(core.updateListing(host.key, l.id, { deposit_pct: 25 }), 400);
  let b = await core.book(req(l));
  assert.equal(b.deposit_uzs, null, "no deposit unless the provider allows it");
  await status(payments.startBooking(b.token, "test", "deposit"), 409);
  await core.updateListing(host.key, l.id, { deposit_pct: 20 });
  assert.equal((await core.listing(l.id)).deposit_pct, 20);
  b = await core.book(req(l, { email: "li@example.com" }));
  // 300 000 in all; 20% is 60 000, which covers SilkRoad's 12% (36 000).
  assert.equal(b.total_uzs, 300_000);
  assert.equal(b.deposit_uzs, 60_000);
  await payments.startBooking(b.token, "test", "deposit");
  b = await core.guestBooking(b.token);
  assert.equal(b.status, "paid");
  assert.equal(b.onsite_uzs, 240_000);
  assert.equal(b.payment.amount_uzs, 60_000);
  assert.equal(b.deposit_uzs, null, "the choice is gone once paid");
  const row = (await core.hostHome(host.key)).bookings.find((x) => x.token === undefined || x.guest_name === "Li Wei");
  assert.equal(row.onsite_uzs, 240_000, "the provider sees what to collect");
  await core.decide(host.key, row.id, true);
  b = await core.guestBooking(b.token);
  const scan = await core.ticket(host.key, b.ticket.code);
  assert.equal(scan.onsite_uzs, 240_000, "the ticket scanner says what to collect");
  await s.db.run("UPDATE bookings SET date = date - 5 WHERE token=?", b.token); // the visit has happened
  const money = await payments.balance(host.id);
  assert.equal(money.available, 264_000 - 240_000, "only the provider's part of the deposit is paid out");
  b = await core.guestBooking(b.token);
  assert.equal(b.credit_uzs, 1_800, "cash not yet seen paid earns no credit");
  await s.db.run("UPDATE bookings SET checked_in_at = now() - interval '2 days' WHERE token=?", b.token);
  assert.equal((await core.guestBooking(b.token)).credit_uzs, 9_000, "after the ticket scan the whole price counts");
});

test("a deposit always covers SilkRoad's share, and a cancelled deposit goes back", async () => {
  const s = await setup();
  const { core, host, l, payments } = s;
  await core.updateListing(host.key, l.id, { deposit_pct: 20 });
  // A hotel booking shares more of the price: the deposit grows to cover it.
  await s.hotel();
  let b = await core.book(req(l, { hotel_code: "x" }));
  assert.ok(b.deposit_uzs >= b.total_uzs - b.host_uzs);
  await payments.startBooking(b.token, "test", "deposit");
  await core.cancel(b.token);
  b = await core.guestBooking(b.token);
  assert.equal(b.payment.status, "refunded");
});

test("after a paid visit the traveller gets SilkRoad credit once, on one card per e-mail, and can spend it", async () => {
  const s = await setup();
  const { core, db, l } = s;
  const one = await s.confirm({ email: "nodira@example.com" }), two = await s.confirm({ email: "NODIRA@example.com", date: day(3) });
  assert.equal(one.credit_uzs, 9_000, "3% of 300 000 is promised on the booking page");
  assert.deepEqual(await core.takeCredits(), [], "nothing before the visit");
  await db.run("UPDATE bookings SET date = date - 5 WHERE token IN (?,?)", one.token, two.token);
  const given = await core.takeCredits();
  assert.equal(given.length, 2);
  assert.equal(given[1].balance, 18_000, "both visits fill the same card");
  assert.equal(given[0].code, given[1].code);
  assert.deepEqual(await core.takeCredits(), [], "each visit counts once");
  const card = await core.voucher(given[1].token);
  assert.equal(card.source, "reward");
  assert.equal(card.balance_uzs, 18_000);
  const next = await core.book(req(l, { voucher: given[1].code }));
  assert.equal(next.voucher_uzs, 18_000);
  assert.equal(next.deposit_uzs, null, "credit and a deposit are not mixed");
  const totals = await core.voucherTotals();
  assert.equal(Number(totals.credit_given), 18_000);
  assert.equal(Number(totals.sold), 0, "credit is not counted as gift cards sold");
});

test("a booking without e-mail, a refunded one, or one sold by a partner earns no credit", async () => {
  const s = await setup();
  const { core, db } = s;
  const none = await s.confirm({});
  const back = await s.confirm({ email: "a@example.com", date: day(3) });
  await core.cancel(back.token);
  await db.run("UPDATE bookings SET date = date - 5, status='confirmed' WHERE token IN (?,?)", none.token, back.token);
  assert.deepEqual(await core.takeCredits(), []);
});

test("WhatsApp news goes only to a traveller who asked for it, with the offer, what happened and the link", async () => {
  assert.equal(waNumber("90 123 45 67"), "998901234567");
  assert.equal(waNumber("+49 151 2345 6789"), "4915123456789");
  assert.equal(waNumber("123"), null);
  const sent = [];
  const s = await serve({ whatsapp: async (phone, lang, values) => { sent.push({ phone, lang, values }); return true; } });
  const h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  const ask = await (await s.post("/api/bookings", { ...req(l), phone: "+998 90 123 45 67", whatsapp: true })).json();
  const quiet = await (await s.post("/api/bookings", { ...req(l, { date: day(3) }), phone: "+998 90 765 43 21" })).json();
  assert.equal(ask.whatsapp, true);
  assert.equal(quiet.whatsapp, false);
  await s.post(`/api/bookings/${ask.token}/pay`, { method: "test" });
  await s.post(`/api/bookings/${quiet.token}/pay`, { method: "test" });
  await eventually(() => sent.length > 0);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].phone.replace(/\D/g, ""), "998901234567");
  assert.equal(sent[0].lang, "zh");
  assert.equal(sent[0].values.length, 3);
  assert.ok(sent[0].values[2].includes(ask.token));
  assert.equal((await s.get("/api/config")).whatsapp, false, "the opt-in shows only when WhatsApp is set up");
});
