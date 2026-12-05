// Chat for booked guests, booking offers in the chat, saved replies, "writing…" and how fast a provider answers.
import test from "node:test";
import assert from "node:assert/strict";
import { day, serve } from "./helpers.mjs";

async function app() {
  const s = await serve();
  const host = await s.core.createHost("Rustam"), l = await s.publishListing(host.key), head = { "X-Host-Key": host.key };
  const start = (o = {}) => s.post("/api/chats", { host_id: host.id, name: "Anna", email: "anna@example.com", lang: "de", text: "Hallo!", ...o });
  const booked = async (o = {}) => {
    const b = await s.core.book({ listing_id: l.id, date: day(9), time: l.times[0], guests: 2, guest_name: "Kim", lang: "ko", ...o });
    await s.payTest(b.token);
    return { token: b.token, id: await s.core.bookingId(b.token) };
  };
  return { ...s, host, l, head, start, booked };
}

test("a booked guest and the provider talk in the same chat, with or without an e-mail, once the booking is paid", async () => {
  const s = await app();
  const pending = await s.core.book({ listing_id: s.l.id, date: day(9), time: s.l.times[0], guests: 2, guest_name: "Kim", lang: "ko" });
  assert.equal((await s.post(`/api/bookings/${pending.token}/chat`, {})).status, 409, "not before payment");
  const b = await s.booked();
  const g = await (await s.post(`/api/bookings/${b.token}/chat`, {})).json();
  const th = await s.get(`/api/chats/${g.token}`);
  assert.deepEqual([th.booking.id, th.booking.guests, th.guest_name, th.lang], [b.id, 2, "Kim", "ko"], "the chat knows its booking and the guest's language");
  const h = await (await s.post(`/api/host/bookings/${b.id}/chat`, {}, s.head)).json();
  assert.equal(h.id, g.id, "the provider opens the same conversation");
  await s.post(`/api/host/chats/${h.id}`, { place: { lat: 40.38, lng: 71.78 }, text: "Shu yerda kutaman" }, s.head);
  assert.equal((await s.get(`/api/chats/${g.token}`)).messages.at(-1).kind, "location", "the provider can send the meeting point to a booked guest");
  const other = await s.core.createHost("Other"), otherHead = { "X-Host-Key": other.key };
  assert.equal((await s.post(`/api/host/bookings/${b.id}/chat`, {}, otherHead)).status, 404, "only the booking's provider");
  // A guest who already wrote before booking keeps that one conversation.
  const before = await (await s.start({ email: "anna@example.com" })).json();
  const later = await s.booked({ email: "anna@example.com", guest_name: "Anna", date: day(10) });
  assert.equal((await (await s.post(`/api/bookings/${later.token}/chat`, {})).json()).id, before.id);
});

test("phone numbers pass in a booked chat only once the visit is confirmed", async () => {
  const s = await app();
  const b = await s.booked();
  const { token } = await (await s.post(`/api/bookings/${b.token}/chat`, {})).json();
  await s.post(`/api/chats/${token}`, { text: "My number is +82 10 1234 5678" });
  assert.ok(!(await s.get(`/api/chats/${token}`)).messages.at(-1).original.includes("1234"), "hidden while only paid");
  await s.core.decide(s.host.key, b.id, true);
  await s.post(`/api/chats/${token}`, { text: "My number is +82 10 1234 5678" });
  assert.ok((await s.get(`/api/chats/${token}`)).messages.at(-1).original.includes("1234"), "kept once confirmed, as the platform shares it anyway");
});

test("a provider sends a booking offer: priced when read, bookable while there is room, and only of their own offers", async () => {
  const s = await app();
  const c = await (await s.start()).json();
  const offer = { listing_id: s.l.id, date: day(12), time: s.l.times[0], guests: 3 };
  const send = (o, h = s.head) => s.post(`/api/host/chats/${c.id}`, { offer: o, text: "Mana taklif" }, h);
  assert.equal((await send({ ...offer, guests: 999 })).status, 400);
  assert.equal((await send({ ...offer, date: day(-1) })).status, 400);
  assert.equal((await send({ ...offer, time: "03:17" })).status, 400);
  const other = await s.core.createHost("Other"), theirs = await s.publishListing(other.key);
  assert.equal((await send({ ...offer, listing_id: theirs.id })).status, 400, "not someone else's offer");
  assert.equal((await s.post(`/api/chats/${c.token}`, { offer })).status, 400, "travellers do not send offers");
  assert.equal((await send(offer)).status, 200);
  const m = (await s.get(`/api/chats/${c.token}`)).messages.at(-1);
  assert.equal(m.kind, "offer");
  assert.deepEqual([m.offer.guests, m.offer.date, m.offer.open, m.offer.total_uzs > 0, Boolean(m.offer.title)], [3, day(12), true, true, true]);
  await s.core.updateListing(s.host.key, s.l.id, { price_uzs: s.l.price_uzs * 2 });
  assert.equal((await s.get(`/api/chats/${c.token}`)).messages.at(-1).offer.total_uzs, m.offer.total_uzs * 2, "the price is the one booking costs now");
});

test("saved replies belong to one provider; writing… reaches the other side; the reply speed shows after three answers", async () => {
  const s = await app();
  assert.deepEqual(await s.get("/api/host/replies", s.head), []);
  const list = await (await s.post("/api/host/replies", { title: "Manzil", text: "Rishton, Kulollar ko‘chasi 12" }, s.head)).json();
  assert.equal(list.length, 1);
  assert.equal((await s.post("/api/host/replies", { title: "", text: "x" }, s.head)).status, 400);
  const other = await s.core.createHost("Other");
  assert.equal((await s.post(`/api/host/replies/${list[0].id}/delete`, {}, { "X-Host-Key": other.key })).status, 404);
  assert.deepEqual(await (await s.post(`/api/host/replies/${list[0].id}/delete`, {}, s.head)).json(), []);

  const seen = [];
  s.events.on("typing", (e) => seen.push(e.to));
  const c = await (await s.start()).json();
  await s.post(`/api/chats/${c.token}/typing`, {});
  await s.post(`/api/host/chats/${c.id}/typing`, {}, s.head);
  assert.deepEqual(seen, ["host", "guest"]);

  assert.equal((await s.get(`/api/chats/${c.token}`)).host.replies, null, "too few answers to say");
  for (const [i, who] of ["Bo", "Cy", "Di"].entries()) {
    const x = i ? await (await s.start({ name: who, email: `${who.toLowerCase()}@example.com` })).json() : c;
    await s.post(`/api/host/chats/${x.id}`, { text: "Ha" }, s.head);
  }
  assert.equal((await s.get(`/api/chats/${c.token}`)).host.replies, "hour");
});
