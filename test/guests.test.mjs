// Questions before booking, provider profiles, and guests who sign in to see their bookings on any device.
import test from "node:test";
import assert from "node:assert/strict";
import { UI } from "../src/lib/i18n.mjs";
import { eventually, req, serve, setup, status } from "./helpers.mjs";

const MAIL = { SMTP_URL: "smtp://mail.test", MAIL_FROM: "SilkRoad <x@example.com>" };
async function app() {
  const out = [], s = await serve({ env: MAIL, mailer: { sendMail: async (m) => { out.push(m); }, close() {} } });
  const h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  return { ...s, h, l, out, flush: () => s.mail.work() };
}
const jarOf = (r, base) => ({ Cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "), Origin: base });

test("a question before booking reaches the provider without contacts, and the answer reaches the guest by e-mail", async () => {
  const s = await app();
  for (const bad of [{ email: "" }, { text: "" }, { name: "" }]) await status(s.core.askQuestion(s.l.id, { name: "Anna", email: "anna@example.com", text: "Can children come?", lang: "de", ...bad }), 400);
  await s.core.askQuestion(s.l.id, { name: "Anna", email: "anna@example.com", text: "Can children come? Write me on t.me/anna or +49 151 2345 6789", lang: "de" });
  const [q] = await s.core.questions(s.h.key);
  assert.ok(!q.text.includes("t.me") && !q.text.includes("2345"), "contacts are hidden before the provider sees them");
  assert.ok(q.flags.length > 0);
  assert.ok(!JSON.stringify(q).includes("anna@example.com"), "the provider does not get the guest's address");
  assert.equal((await s.core.hostHome(s.h.key)).sums.questions, 1);
  const other = await s.core.createHost("Other");
  await status(s.core.answerQuestion(other.key, q.id, "Ha"), 404);
  await s.core.answerQuestion(s.h.key, q.id, "Ha, bolalar ham kelishi mumkin. Telefonim 901234567");
  await eventually(async () => { await s.flush(); return s.out.some((m) => m.to === "anna@example.com"); });
  const m = s.out.find((x) => x.to === "anna@example.com");
  assert.ok(m.subject.includes(UI.answerTitle.de) && m.text.includes(`/?l=${s.l.id}`) && !m.text.includes("901234567"));
  assert.equal((await s.core.hostHome(s.h.key)).sums.questions, 0);
});

test("asking is limited per address", async () => {
  const s = await app(), codes = [];
  for (let i = 0; i < 5; i++) codes.push((await s.post(`/api/listings/${s.l.id}/question`, { name: "X", email: "spam@example.com", text: "hi", lang: "en" })).status);
  assert.equal(codes.at(-1), 429);
});

test("a provider profile: a story without contacts, spoken languages, a photo; shown on the public page and the offer", async () => {
  const s = await setup();
  await status(s.core.setProfile(s.host.key, { bio: "Menga t.me/rustam orqali yozing" }), 400);
  await status(s.core.setProfile(s.host.key, { languages: ["uz", "klingon"] }), 400);
  await s.core.setProfile(s.host.key, { bio: "Bobomdan o‘rgangan kulolchilikni davom ettiraman.", languages: ["uz", "ru", "uz"] });
  await s.core.setAvatar(s.host.key, "0123456789abcdef.jpg");
  const p = await s.core.provider(s.host.id);
  assert.deepEqual([p.bio, p.languages, p.avatar, p.bio_i18n], ["Bobomdan o‘rgangan kulolchilikni davom ettiraman.", ["uz", "ru"], "0123456789abcdef.jpg", {}], "without AI the story stays in Uzbek");
  const l = await s.core.listing(s.l.id);
  assert.deepEqual([l.host_avatar, l.host_languages], ["0123456789abcdef.jpg", ["uz", "ru"]]);
  assert.equal((await s.core.account(s.host.key)).profile.bio, p.bio);
});

test("the avatar upload accepts real images only and replaces the old file", async () => {
  const s = await serve(), r = await s.post("/api/hosts", { name: "Rustam" }), jar = jarOf(r, s.base);
  assert.equal((await s.post("/api/host/avatar", { data: Buffer.from("not an image").toString("base64") }, jar)).status, 400);
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da6300010000050001a5f645400000000049454e44ae426082", "hex").toString("base64");
  const a = await (await s.post("/api/host/avatar", { data: png }, jar)).json();
  assert.match(a.avatar, /^[a-f0-9]{16}\.png$/);
  assert.equal((await fetch(`${s.base}/photos/${a.avatar}`)).status, 200);
  const b = await (await s.post("/api/host/avatar", { data: png }, jar)).json();
  assert.equal((await fetch(`${s.base}/photos/${a.avatar}`)).status, 404, "the old photo is removed");
  assert.notEqual(a.avatar, b.avatar);
});

test("a guest signs in with a code and sees every booking and saved offer on any device", async () => {
  const s = await app();
  const b1 = await s.core.book(req(s.l, { email: "Lena@example.com", lang: "de" })), b2 = await s.core.book(req(s.l, { time: "15:00", email: "lena@example.com", lang: "de" }));
  await s.core.book(req(s.l, { email: "someone@example.com" }));
  const ask = async (email) => { const r = await s.post("/api/guest/code", { email, lang: "de" }); await s.flush(); return r; };
  const a = await ask("lena@example.com"), n = await ask("nobody@example.com");
  assert.deepEqual([a.status, await a.text()], [n.status, await n.text()], "no hint whether an address has bookings");
  // A traveller without bookings signs up the same way: the code opens an empty account.
  const newCode = /: (\d{6})/.exec(s.out.find((m) => m.to === "nobody@example.com").text)[1];
  const fresh = await s.post("/api/guest/in", { email: "nobody@example.com", code: newCode });
  assert.deepEqual((await s.get("/api/guest", jarOf(fresh, s.base))).bookings, [], "a new traveller starts with an empty account");
  const code = /: (\d{6})/.exec(s.out.find((m) => m.to === "lena@example.com").text)[1];
  assert.equal((await s.post("/api/guest/in", { email: "lena@example.com", code: code === "000000" ? "111111" : "000000" })).status, 401);
  const r = await s.post("/api/guest/in", { email: "LENA@example.com ", code });
  assert.equal(r.status, 200);
  const jar = jarOf(r, s.base), me = await s.get("/api/guest", jar);
  assert.deepEqual(me.bookings.sort(), [b1.token, b2.token].sort(), "only this guest's bookings");
  assert.deepEqual((await (await s.post("/api/guest/saved", { add: [s.l.id, "nope", "../x"] }, jar)).json()).saved, [s.l.id]);
  assert.deepEqual((await (await s.post("/api/guest/saved", { remove: [s.l.id] }, jar)).json()).saved, []);
  assert.equal((await s.post("/api/guest/in", { email: "lena@example.com", code })).status, 401, "a code works once");
  await s.post("/api/guest/out", {}, jar);
  assert.equal((await fetch(`${s.base}/api/guest`, { headers: jar })).status, 401);
  assert.equal((await fetch(`${s.base}/api/host`, { headers: jar })).status, 401, "a guest session is not a provider session");
});

test("guest codes allow five tries and expire", async () => {
  const s = await app();
  await s.core.book(req(s.l, { email: "lena@example.com" }));
  const c = await s.core.guestCode("lena@example.com"), wrong = c.code === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) await status(s.core.guestSignIn("lena@example.com", wrong), 401);
  await status(s.core.guestSignIn("lena@example.com", c.code), 401);
  const d = await s.core.guestCode("lena@example.com");
  await s.db.run("UPDATE guest_codes SET expires_at = now() - interval '1 second'");
  await status(s.core.guestSignIn("lena@example.com", d.code), 401);
  assert.equal((await s.core.guestCode("never@example.com")).email, "never@example.com", "anyone can ask for a code to open an account");
  await status(s.core.guestCode("not an address"), 400);
});
