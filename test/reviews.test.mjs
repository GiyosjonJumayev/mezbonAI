// Detailed reviews with photos and public replies, and the traveller's trip assistant.
import test from "node:test";
import assert from "node:assert/strict";
import { day, req, serve, status } from "./helpers.mjs";

/** A served app with one host, one offer and a visit that happened yesterday. */
async function visited() {
  const s = await serve(), host = await s.core.createHost("Rustam"), l = await s.publishListing(host.key);
  const head = { "X-Host-Key": host.key };
  const visit = async (o = {}) => {
    const b = await s.core.book(req(l, { date: day(2), lang: "de", ...o }));
    await s.post(`/api/bookings/${b.token}/pay`, { method: "test" });
    const mine = (await s.core.hostHome(host.key)).bookings.find((x) => x.status === "paid");
    await s.core.decide(host.key, mine.id, true);
    await s.db.run("UPDATE bookings SET date=? WHERE id=?", day(-1), mine.id);
    return b;
  };
  return { ...s, host, l, head, visit };
}
// A small PNG with a text chunk that names a place: it must not survive.
const chunk = (type, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length, 0); b.write(type, 4, "latin1"); body.copy(b, 8); return b; };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk("IHDR", Buffer.alloc(13)), chunk("tEXt", Buffer.from("GPS\0" + "41.31,69.27")), chunk("IDAT", Buffer.from("x")), chunk("IEND", Buffer.alloc(0))]).toString("base64");

test("a review with detail scores and photos; the provider replies in public; readers get a summary of scores", async () => {
  const s = await visited();
  const a = await s.visit(), b = await s.visit({ time: "15:00", lang: "en" });
  assert.equal((await s.post(`/api/bookings/${a.token}/review`, { rating: 5, aspects: { host: 9 } })).status, 400);
  assert.equal((await s.post(`/api/bookings/${a.token}/review`, { rating: 5, photos: [Buffer.from("not a picture").toString("base64")] })).status, 400);
  assert.equal((await s.post(`/api/bookings/${a.token}/review`, { rating: 5, text: "Wunderbar! Rustam war sehr geduldig.", aspects: { host: 5, value: 4, accuracy: 5 }, photos: [PNG, PNG] })).status, 200);
  assert.equal((await s.post(`/api/bookings/${a.token}/review`, { rating: 4 })).status, 409, "once");
  await s.post(`/api/bookings/${b.token}/review`, { rating: 3, text: "Good, but a bit long.", aspects: { host: 4, value: 2 } });
  const r = await s.get(`/api/listings/${s.l.id}/reviews?lang=en`);
  assert.deepEqual([r.count, r.average, r.spread.find((x) => x.stars === 5).count, r.aspects.host, r.aspects.value, r.aspects.accuracy, r.photos.length], [2, 4, 1, 4.5, 3, 5, 2]);
  const photo = await fetch(`${s.base}/photos/${r.photos[0]}`);
  assert.equal(photo.status, 200);
  assert.ok(!Buffer.from(await photo.arrayBuffer()).includes("41.31"), "hidden place data removed");
  const german = r.list.find((x) => x.lang === "de");
  assert.deepEqual([german.text, german.translated, german.by], ["Wunderbar! Rustam war sehr geduldig.", false, "L."], "without AI the words as written");
  const t = await (await s.post(`/api/reviews/${german.id}/translate`, { to: "en" })).json();
  assert.deepEqual([t.text, t.untranslated], [null, true]);
  // the provider answers
  await status(s.core.replyReview((await s.core.createHost("Other")).key, german.id, "Rahmat"), 404);
  assert.equal((await s.post(`/api/host/reviews/${german.id}/reply`, { text: "Rahmat! Yana keling: +998 90 123 45 67" }, s.head)).status, 400, "no contacts in public");
  await s.post(`/api/host/reviews/${german.id}/reply`, { text: "Rahmat, yana kutib qolamiz!" }, s.head);
  const after = (await s.get(`/api/listings/${s.l.id}/reviews?lang=uz`)).list.find((x) => x.id === german.id);
  assert.deepEqual([after.reply.text, after.reply.lang], ["Rahmat, yana kutib qolamiz!", "uz"]);
  assert.equal((await s.get("/api/host/reviews", s.head))[0].reply, null, "unanswered first");
  assert.equal(await s.core.refreshSummary(s.l.id), false, "no summary without AI");
});

test("the trip assistant plans with real offers and sites, reading days, cities, interests and children in any language", async () => {
  const s = await visited();
  await s.db.run("UPDATE listings SET region='samarqand', category='pottery' WHERE id=?", s.l.id);
  const p = await (await s.post("/api/assistant/plan", { text: "4 days in Samarkand and Bukhara with my kids, we love pottery", lang: "en", guests: 2 })).json();
  assert.equal(p.engine, "rules");
  assert.deepEqual([p.wish.days, p.wish.places, p.wish.interests, p.wish.kids], [4, ["samarqand", "buxoro"], ["pottery"], true]);
  assert.equal(p.days.length, 4);
  assert.deepEqual(p.days.map((d) => d.region), ["samarqand", "samarqand", "buxoro", "buxoro"]);
  assert.match(p.days[2].travel, /train/, "how to get from Samarkand to Bukhara");
  assert.ok(p.days[0].items.some((x) => x.type === "site") && p.days.flat().some((d) => d.items.some((x) => x.type === "listing" && x.id === s.l.id)));
  assert.deepEqual(p.offers, [s.l.id], "only real offers");
  const ru = await (await s.post("/api/assistant/plan", { text: "3 дня в Бухаре", lang: "ru" })).json();
  assert.deepEqual([ru.wish.days, ru.wish.places, ru.days.length], [3, ["buxoro"], 3]);
  const none = await (await s.post("/api/assistant/plan", { text: "something nice", lang: "en" })).json();
  assert.ok(none.days.length >= 1 && none.days[0].region === "samarqand", "a classic route when no place is named");
  assert.equal((await s.post("/api/assistant/plan", { text: "", lang: "en" })).status, 400);
});
