// Fraud protection: names, hidden contact and payment details, fresh sign-in for sensitive changes, payouts and scam reports.
import test from "node:test";
import assert from "node:assert/strict";
import { cleanName, scan } from "../src/domain/trust.mjs";
import { render } from "../src/domain/mail.mjs";
import { req, serve, settle, setup, status } from "./helpers.mjs";

const cookieOf = (r) => r.headers.getSetCookie()[0].split(";")[0];

test("a name cannot pose as the platform, a bank or a payment company, nor carry contacts or hidden characters", () => {
  for (const ok of ["Rustam Usta", "Doctor Ali", "O‘tkir Hamroyev", "Иван Петров", "李伟", "Gulnora Bekova"]) assert.equal(cleanName(ok), ok);
  assert.equal(cleanName("  Rustam‮  usta​ "), "Rustam usta");
  for (const bad of ["SilkRoad Admin", "Payme Support", "Pаyme", "Ma'muriyat", "Admin", "Visa center", "Rustam +998901234567", "t.me/rustam", "@rustam_usta", "Rasmiy vakil", "Служба поддержки", "12345"]) assert.throws(() => cleanName(bad), { status: 400 }, bad);
});

test("cards, accounts, links, e-mails and handles are found and hidden; ordinary numbers stay", () => {
  const cases = [["Karta: 8600 1234 5678 9012", "card"], ["4111-1111-1111-1111", "card"], ["20208000900123456789", "account"], ["+998 90 123 45 67", "phone"], ["https://pay-now.click/x", "link"], ["t.me/usta", "link"], ["a.b@gmail.com", "email"], ["@rustam_usta", "handle"]];
  for (const [text, kind] of cases) { const r = scan(`see ${text} please`); assert.ok(r.found.has(kind), text); assert.ok(!r.text.includes(text), text); }
  for (const text of ["Cash only please", "Пожалуйста, предоплату на карту", "Bronni bekor qiling va naqd to'lang", "Send me the money by Western Union"]) assert.ok(scan(text).found.has("offsite"), text);
  for (const text of ["Narxi 150 000 so‘m, 10:00 da", "Sana 2026-11-28, 4 kishi", "Ikki soat, 3 ta usta"]) assert.equal(scan(text).found.size, 0, text);
  assert.equal(scan("+998 90 123 45 67", { keep: ["phone"] }).text, "+998 90 123 45 67");
});

test("messages lose payment details before translation; a phone passes only once the visit is confirmed", async () => {
  const s = await setup(), b = await s.book();
  await s.payTest(b.token);
  const hostSays = await s.core.message("host", s.host.key, { booking_id: await s.core.bookingId(b.token), text: "Bekor qiling, kartaga 8600 1234 5678 9012 yoki +998 90 123 45 67 ga yozing" });
  const m = hostSays.at(-1);
  assert.ok(!m.original.includes("8600") && !m.original.includes("123 45 67") && !m.translated.includes("8600"));
  assert.deepEqual([...m.flags].sort(), ["card", "offsite", "phone"]);
  await s.core.decide(s.host.key, await s.core.bookingId(b.token), true);
  const after = (await s.core.message("guest", b.token, { text: "Mening raqamim +998 91 765 43 21, linkni yuboring: bit.ly/xyz" })).at(-1);
  assert.ok(after.original.includes("+998 91 765 43 21") && !after.original.includes("bit.ly"));
  assert.deepEqual(after.flags, ["link"]);
});

test("a listing cannot carry a phone, a link or a card, and a public review loses them", async () => {
  const s = await setup({ publish: false });
  await s.core.updateListing(s.host.key, s.l.id, { text: { lang: "uz", description: "Batafsil: t.me/rustam_usta yoki 90 123 45 67" } });
  await status(s.core.publish(s.host.key, s.l.id), 409);
  assert.match((await s.core.hostHome(s.host.key)).listings[0].missing.at(-1).text, /telefon, email, havola/);
  await s.core.updateListing(s.host.key, s.l.id, { text: { lang: "uz", description: "Rishtonda ikki soatlik kulolchilik darsi." } });
  await s.core.publish(s.host.key, s.l.id);
  await status(s.core.updateListing(s.host.key, s.l.id, { text: { lang: "en", description: "WhatsApp wa.me/998901234567" } }), 400);
});

test("bank, phone, e-mail, passkeys and the key need a fresh sign-in; the owner is told", async () => {
  const MAIL = { SMTP_URL: "smtp://mail.test", MAIL_FROM: "SilkRoad <x@example.com>" }, out = [];
  const s = await serve({ env: MAIL, mailer: { sendMail: async (m) => { out.push(m); }, close() {} } }), origin = { Origin: s.base };
  const r = await s.post("/api/hosts", { name: "Olim" }, origin), me = await r.json(), jar = { Cookie: cookieOf(r), ...origin };
  const bank = { account: "20208000000000000001", mfo: "00440" };
  assert.equal((await s.post("/api/host/bank", bank, jar)).status, 200, "a new sign-up is fresh");
  await s.db.run("UPDATE sessions SET fresh_until = now() - interval '1 second'");
  for (const [path, body] of [["/api/host/bank", { ...bank, mfo: "00441" }], ["/api/host/email", { email: "olim@example.com" }], ["/api/auth/rotate", {}], ["/api/host/passkeys/options", {}]]) {
    const x = await s.post(path, body, jar);
    assert.deepEqual([x.status, (await x.json()).code], [403, "reauth"], path);
  }
  assert.equal((await s.post("/api/host/reauth/key", { key: "wrong".repeat(6) }, jar)).status, 401);
  assert.equal((await s.post("/api/host/reauth/key", { key: `${s.base}/mezbon#kirish=${me.key}` }, jar)).status, 200);
  assert.equal((await s.post("/api/host/email", { email: "olim@example.com" }, jar)).status, 200);
  await s.mail.work();
  const code = /: (\d{6})/.exec(out.at(-1).text)[1];
  assert.equal((await s.post("/api/host/email/code", { code }, jar)).status, 200);
  // Stale again: a code to the confirmed address confirms it is the owner
  await s.db.run("UPDATE sessions SET fresh_until = now() - interval '1 second'");
  assert.equal((await s.post("/api/host/reauth/email", {}, jar)).status, 200);
  await s.mail.work();
  const again = /: (\d{6})/.exec(out.at(-1).text)[1];
  assert.equal((await s.post("/api/host/reauth/code", { code: again === "000000" ? "111111" : "000000" }, jar)).status, 401);
  assert.equal((await s.post("/api/host/reauth/code", { code: again }, jar)).status, 200);
  assert.equal((await s.post("/api/host/bank", { ...bank, mfo: "00441" }, jar)).status, 200);
  await settle(100);
  await s.mail.work();
  assert.ok(out.some((m) => m.to === "olim@example.com" && /bank hisobi o‘zgartirildi/i.test(m.subject)), "the owner hears about a new bank account");
  assert.ok((await s.get("/api/host/account", jar)).bank_hold_until, "a new account waits before any payout");
  assert.ok(out.every((m) => m.text.includes("SilkRoad hech qachon karta raqami")), "every e-mail says how to tell us from a scammer");
});

test("a guest and a host can report a scam on a booking; the administrator sees its messages", async () => {
  const s = await setup(), b = await s.book();
  await s.payTest(b.token);
  const bid = await s.core.bookingId(b.token);
  await s.core.message("host", s.host.key, { booking_id: bid, text: "Pay me directly by card please" });
  await s.core.reportBooking("guest", b.token, { details: "Asked to pay by card" });
  await s.core.reportBooking("guest", b.token, { details: "again" }); // one open report per side
  await s.core.reportBooking("host", s.host.key, { booking_id: bid });
  await status(s.core.reportBooking("host", (await s.core.createHost("Boshqa")).key, { booking_id: bid }), 404);
  const o = await s.admin.overview(), scams = o.reports.filter((r) => r.reason === "scam");
  assert.deepEqual(scams.map((r) => r.reporter).sort(), ["guest", "host"]);
  assert.ok(scams[0].messages.some((m) => m.flags.includes("offsite")));
  assert.ok(o.flagged.some((m) => m.booking_id === bid));
  const [h] = (await s.admin.hosts("Rustam"));
  assert.deepEqual([Number(h.flagged), Number(h.scam_reports)], [1, 1]);
});

test("a guest name is checked like a provider's, and every e-mail carries the safety line in the guest's language", async () => {
  const s = await setup();
  await status(s.core.book(req(s.l, { guest_name: "SilkRoad Support" })), 400);
  assert.match(render({ title: "T", lines: [] }, "ru").text, /никогда не просит номер карты/);
  assert.match(render({ title: "T", lines: [] }, "xx").html, /never asks for your card number/);
});
