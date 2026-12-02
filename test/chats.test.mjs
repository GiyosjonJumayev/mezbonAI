// Conversations between travellers and providers, each side in its own language.
import test from "node:test";
import assert from "node:assert/strict";
import { PHRASES } from "../src/lib/i18n.mjs";
import { eventually, serve, status } from "./helpers.mjs";

const MAIL = { SMTP_URL: "smtp://mail.test", MAIL_FROM: "SilkRoad <x@example.com>" };
async function app() {
  const out = [], s = await serve({ env: MAIL, mailer: { sendMail: async (m) => { out.push(m); }, close() {} } });
  const host = await s.core.createHost("Rustam"), l = await s.publishListing(host.key), head = { "X-Host-Key": host.key };
  const start = (o = {}) => s.post("/api/chats", { host_id: host.id, name: "Anna", email: "anna@example.com", lang: "de", text: "Hallo! Habt ihr am Samstag Zeit?", ...o });
  return { ...s, out, host, l, head, start, flush: () => s.mail.work() };
}

test("a traveller starts a conversation; the provider reads it, answers, and the traveller sees it in their language", async () => {
  const s = await app();
  const nobody = await s.core.createHost("Hidden");
  assert.equal((await s.post("/api/chats", { host_id: nobody.id, name: "A", email: "a@example.com", lang: "en", text: "Hi" })).status, 404, "only public providers");
  assert.equal((await s.start({ email: "" })).status, 400);
  const r = await (await s.start({ listing_id: s.l.id, guests: 4 })).json();
  assert.ok(r.token.length >= 30 && r.id.startsWith("cv_"));
  const list = await s.get("/api/host/chats", s.head);
  assert.deepEqual([list.lang, list.chats.length, list.chats[0].unread, list.chats[0].guest_name, list.chats[0].guests, list.chats[0].title ? 1 : 0], ["uz", 1, 1, "Anna", 4, 1]);
  assert.equal(Number((await s.core.hostHome(s.host.key)).sums.chats), 1);
  const th = await s.get(`/api/host/chats/${r.id}`, s.head);
  assert.deepEqual([th.messages.length, th.messages[0].mine, th.messages[0].lang, th.messages[0].untranslated], [1, false, "de", true], "without AI the original is shown and marked");
  assert.equal((await s.get("/api/host/chats", s.head)).chats[0].unread, 0, "reading marks it read");
  // a ready phrase is exact in every language, with or without AI
  await s.post(`/api/host/chats/${r.id}`, { code: "r_available" }, s.head);
  const g = await s.get(`/api/chats/${r.token}`);
  assert.deepEqual([g.messages.length, g.messages[1].text, g.messages[1].original, g.messages[1].translated, g.host.name, g.lang], [2, PHRASES.r_available.de, PHRASES.r_available.uz, true, "Rustam", "de"]);
  assert.ok(g.other_read_at, "the provider has read the traveller's message");
  await eventually(async () => { await s.flush(); return s.out.some((m) => m.to === "anna@example.com"); });
  const mail = s.out.find((m) => m.to === "anna@example.com");
  const link = /\?chat=([A-Za-z0-9_-]+)/.exec(mail.text)[1];
  assert.equal((await s.get(`/api/chats/${link}`)).id, r.id, "the e-mail carries its own working link");
  await s.post(`/api/host/chats/${r.id}`, { text: "Ha, kelinglar" }, s.head);
  await s.flush();
  assert.equal(s.out.filter((m) => m.to === "anna@example.com").length, 1, "no second e-mail within 15 minutes");
});

test("contacts are hidden, one conversation per traveller and provider, any message in any language, a closed conversation stays closed", async () => {
  const s = await app();
  const r = await (await s.start({ text: "Write me on WhatsApp +49 151 2345 6789 or t.me/anna" })).json();
  const th = await s.core.hostThread(s.host.key, r.id);
  assert.ok(!/2345|t\.me/.test(th.messages[0].original) && th.messages[0].flags.length > 0);
  const again = await (await s.start({ lang: "en", text: "Hello again" })).json();
  assert.equal(again.id, r.id, "the same conversation continues");
  assert.equal((await s.get(`/api/chats/${r.token}`)).lang, "en", "the traveller's language follows their latest choice");
  await s.post(`/api/chats/${r.token}`, { code: "q_price" });
  const g = await s.get(`/api/chats/${r.token}`), price = g.messages.at(-1);
  assert.deepEqual([price.text, price.lang], [PHRASES.q_price.en, "en"]);
  const ja = await (await s.post(`/api/chats/${r.token}/translate`, { message: price.id, to: "ja" })).json();
  assert.equal(ja.text, PHRASES.q_price.ja, "a phrase in any language");
  const hostJa = await (await s.post(`/api/host/chats/${r.id}/translate`, { message: price.id, to: "ko" }, s.head)).json();
  assert.equal(hostJa.text, PHRASES.q_price.ko);
  assert.equal((await s.post(`/api/chats/${r.token}/translate`, { message: price.id, to: "xx" })).status, 400);
  await s.post(`/api/chats/${r.token}/lang`, { lang: "fr" });
  assert.equal((await s.get(`/api/chats/${r.token}`)).messages.at(-1).text, PHRASES.q_price.fr, "a phrase follows the reader's new language");
  await s.post("/api/host/chat-lang", { lang: "ru" }, s.head);
  assert.equal((await s.core.hostThread(s.host.key, r.id)).messages.at(-1).text, PHRASES.q_price.ru, "the provider reads in their chosen language");
  // privacy and closing
  const other = await s.core.createHost("Other");
  await status(s.core.hostThread(other.key, r.id), 404);
  assert.equal((await fetch(`${s.base}/api/chats/not-a-real-token-at-all-xyz`)).status, 404);
  assert.ok(!JSON.stringify(await s.core.hostChats(s.host.key)).includes("anna@example.com"), "the provider never gets the e-mail");
  await s.post(`/api/host/chats/${r.id}/block`, { blocked: true }, s.head);
  assert.equal((await s.post(`/api/chats/${r.token}`, { text: "hello?" })).status, 403);
  assert.equal((await s.start({ text: "new one" })).status, 403);
  assert.equal((await s.get(`/api/chats/${r.token}`)).blocked, true);
});

test("open pages hear about new messages; a request from an advertisement opens a conversation; a signed-in traveller sees all", async () => {
  const s = await app();
  const r = await (await s.start()).json();
  const res = await fetch(`${s.base}/api/chats/${r.token}/live`), reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  const next = async () => { for (;;) { const i = buf.indexOf("\n\n"); if (i >= 0) { const p = buf.slice(0, i); buf = buf.slice(i + 2); if (p.startsWith("data: ")) return JSON.parse(p.slice(6)); continue; } const { value, done } = await reader.read(); if (done) return null; buf += value; } };
  assert.deepEqual(await next(), { t: "hello" });
  await s.post(`/api/host/chats/${r.id}`, { text: "Salom" }, s.head);
  assert.deepEqual(await next(), { t: "chat" });
  reader.cancel();
  // the summaries of the links this device keeps
  const sum = await (await s.post("/api/chats/list", { tokens: [r.token, "nonsense-token-that-does-not-exist", 5] })).json();
  assert.deepEqual([sum.length, sum[0].unread, sum[0].host.name], [1, 1, "Rustam"]);
  // an advertiser's request
  const guide = await s.core.createHost("Dilnoza", { type: "guide" });
  await s.core.saveAd(guide.key, { headline: "Samarqand gidi", text: "Registon bo‘ylab ekskursiya, 3 tilda.", regions: ["samarqand"] });
  await s.core.startTrial(guide.key);
  const lead = await (await s.post(`/api/providers/${guide.id}/lead`, { name: "Anna", email: "anna@example.com", text: "Wir sind 4", guests: 4, lang: "de" })).json();
  assert.ok(lead.token);
  const [c] = (await s.core.hostChats(guide.key)).chats;
  assert.equal(c.guests, 4);
  await s.core.hostSend(guide.key, c.id, { text: "Albatta" });
  assert.ok((await s.core.leads(guide.key))[0].answered_at, "answering in the chat answers the request");
  assert.equal((await s.core.guestChats("ANNA@example.com")).length, 2);
});

test("old conversations and their e-mail addresses are removed after the retention period; old links expire", async () => {
  const s = await app();
  const r = await (await s.start()).json(), fresh = await (await s.start({ email: "new@example.com" })).json();
  await s.db.run("UPDATE conversations SET last_at = now() - interval '400 days' WHERE id=?", r.id);
  await s.db.run("INSERT INTO chat_tokens (token_hash, conversation_id, created_at) VALUES (decode('00ff', 'hex'), ?, now() - interval '200 days')", fresh.id);
  await s.admin.retention();
  assert.equal((await fetch(`${s.base}/api/chats/${r.token}`)).status, 404);
  assert.equal((await s.db.one("SELECT COUNT(*)::int n FROM chat_tokens WHERE conversation_id=?", fresh.id)).n, 1, "the newest link stays");
  assert.equal((await s.get(`/api/chats/${fresh.token}`)).id, fresh.id);
});
