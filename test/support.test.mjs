// The public documents, the help centre and questions to support.
import test from "node:test";
import assert from "node:assert/strict";
import { serve } from "./helpers.mjs";

test("terms, privacy and the guarantee come with the real numbers and stay drafts until a lawyer says yes", async () => {
  const s = await serve({ env: { LEGAL_NAME: "Mezbon MChJ", SUPPORT_EMAIL: "help@silkroad.test" } });
  for (const doc of ["terms", "privacy", "guarantee"]) {
    for (const lang of ["uz", "en", "ru"]) {
      const d = await s.get(`/api/legal/${doc}?lang=${lang}`);
      assert.equal(d.lang, lang);
      assert.ok(d.title && d.sections.length >= 3, `${doc}/${lang}`);
      const text = JSON.stringify(d.sections);
      assert.ok(!/\{[a-zA-Z]+\}/.test(text), `${doc}/${lang} has no empty placeholders`);
      assert.equal(d.draft, true);
      assert.equal(d.operator.name, "Mezbon MChJ");
    }
  }
  assert.ok(JSON.stringify((await s.get("/api/legal/terms?lang=en")).sections).includes("Mezbon MChJ"));
  assert.equal((await s.get("/api/legal/guarantee?lang=de")).lang, "en", "other languages read English");
  assert.equal((await fetch(`${s.base}/api/legal/secret`)).status, 404);
  const reviewed = await serve({ env: { LEGAL_REVIEWED: "1" } });
  const d = await reviewed.get("/api/legal/terms?lang=uz");
  assert.equal(d.draft, false);
  assert.equal(d.operator.email, null, "nothing is invented when the address is not set");
});

test("the help centre answers travellers and providers in their language", async () => {
  const s = await serve();
  const h = await s.get("/api/help?lang=ru");
  assert.equal(h.lang, "ru");
  assert.ok(h.faq.some((x) => x.who === "guest") && h.faq.some((x) => x.who === "host"));
  assert.ok(h.faq.every((x) => x.q && x.a && !/\{[a-zA-Z]+\}/.test(x.a)));
});

test("a question to support is checked, cleaned of contacts and kept for the administrator", async () => {
  const s = await serve();
  const ask = (b) => s.post("/api/support", { name: "Dilnoza", email: "dilnoza@example.com", topic: "payment", text: "Pul qaytmadi, yordam bering", lang: "uz", ...b });
  assert.equal((await ask({ email: "not-an-email" })).status, 400);
  assert.equal((await ask({ topic: "lottery" })).status, 400);
  assert.equal((await ask({ text: "hi" })).status, 400);
  const r = await ask({ booking: "https://evil.example/?b=1", text: "Pul qaytmadi, karta 8600 1234 5678 9012 ga qaytaring" });
  assert.equal(r.status, 200);
  const { id } = await r.json();
  const row = await s.core.supportById(id);
  assert.equal(row.booking, null, "only a booking token is kept, never a link");
  assert.ok(!row.text.includes("5678 9012"), "a card number never stays in the text");
  assert.equal(row.status, "open");
  assert.equal((await fetch(`${s.base}/api/admin/support`)).status, 401);
  assert.equal((await s.core.adminSupport())[0].id, id);
  await s.core.adminSupportDone(id, true);
  assert.equal((await s.core.supportById(id)).status, "done");
  await s.core.adminSupportDone(id, false);
  assert.equal((await s.core.supportById(id)).status, "open");
  await assert.rejects(s.core.adminSupportDone("sr_none"), (e) => e.status === 404);
});
