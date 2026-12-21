// City pages for search engines, and the calendar of festivals that promises no dates it does not know.
import test from "node:test";
import assert from "node:assert/strict";
import { EVENTS, upcoming } from "../src/lib/events.mjs";
import { LANGS, REGIONS } from "../src/lib/i18n.mjs";
import { serve } from "./helpers.mjs";

test("events: every language, the next edition, and a day only when it is known", () => {
  for (const e of EVENTS) { assert.ok(LANGS.every((l) => e.name[l]), e.id); assert.ok(!e.region || Object.hasOwn(REGIONS, e.region)); assert.ok(e.day || e.source, `${e.id} has a source`); }
  const at = (now, id) => upcoming(now).find((e) => e.id === id);
  assert.deepEqual([at("2026-12-21", "navruz").from, at("2027-03-21", "navruz").from, at("2027-03-22", "navruz").from], ["2027-03-21", "2027-03-21", "2028-03-21"]);
  assert.deepEqual([at("2026-12-21", "melon").month, at("2026-12-21", "melon").from, at("2026-08-08", "melon").month], ["2027-08", null, "2026-08"]);
  assert.equal(at("2027-08-20", "melon").month, "2027-08");
  assert.deepEqual([at("2027-10-01", "biennial").kind, at("2027-12-01", "biennial")], ["announced", undefined]);
  assert.ok(upcoming("2026-12-21", { region: "xorazm" }).every((e) => !e.region || e.region === "xorazm"));
  const months = upcoming("2026-12-21").map((e) => e.month); assert.deepEqual(months, [...months].sort());
});

test("a city has a page in every language, with real links; an unknown one or an empty craft has none", async () => {
  const s = await serve(), h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  await s.db.run("UPDATE listings SET region='samarqand', place='Samarqand', category='pottery', i18n = jsonb_set(i18n, '{en,title}', '\"<b>Clay</b> & fire\"') WHERE id=?", l.id);
  const open = async (p) => { const r = await fetch(s.base + p); return { status: r.status, html: await r.text() }; };
  const en = await open("/en/samarkand");
  assert.equal(en.status, 200);
  for (const x of ["<h1>Things to do in Samarkand</h1>", `/?l=${l.id}&amp;lang=en`, "/?joy=registon&amp;lang=en", 'hreflang="ja"', 'rel="canonical"', "/en/samarkand/pottery", "&lt;b&gt;Clay&lt;/b&gt; &amp; fire"]) assert.ok(en.html.includes(x), x);
  assert.ok(!en.html.includes("<b>Clay") && !en.html.includes("noindex") && !en.html.includes("undefined") && !en.html.includes("null"));
  const ar = await open("/ar/samarkand/pottery"); assert.ok(ar.html.includes('dir="rtl"') && ar.html.includes('lang="ar"'));
  for (const g of LANGS) { const r = await open(`/${g}/bukhara`); assert.ok(r.status === 200 && !r.html.includes("undefined"), g); }
  for (const p of ["/en/samarkand/wood", "/en/paris", "/xx/samarkand", "/en/samarkand/pottery/x"]) assert.equal((await open(p)).status, 404, p);
  const map = (await open("/sitemap.xml")).html;
  assert.ok(map.includes("/de/samarkand/pottery<") && map.includes("/ko/khiva<") && !map.includes("/samarkand/wood"));
  assert.equal((await s.db.one("SELECT COUNT(*)::int n FROM searches")).n, 0, "building a page is not a traveller's search");
  assert.equal((await s.get("/api/events?region=buxoro")).events.some((e) => e.id === "silk"), true);
});
