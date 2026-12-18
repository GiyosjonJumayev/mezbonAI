// Places to visit: the hand-written guide, its translations, and photos fetched once from Wikimedia and kept.
import test from "node:test";
import assert from "node:assert/strict";
import { createPlaces } from "../src/domain/places.mjs";
import { createSights } from "../src/http/sights.mjs";
import { PLACES, PLACE_KINDS } from "../src/lib/places.mjs";
import { SITES } from "../src/lib/heritage.mjs";
import { REGIONS } from "../src/lib/i18n.mjs";
import { freshDb, serve, testConfig } from "./helpers.mjs";
import { STOCK } from "../src/lib/stock.mjs";

test("every place is complete, in Uzbekistan, and written in Uzbek, English and Russian", () => {
  assert.ok(PLACES.length >= 280);
  // At least twenty places to see in every region; the Syrdarya steppe honestly has fewer sights.
  for (const r of Object.keys(REGIONS)) assert.ok(PLACES.filter((p) => p.region === r).length >= (r === "sirdaryo" ? 10 : 20), `${r} has enough places`);
  for (const k of PLACE_KINDS) assert.ok(PLACES.some((p) => p.kind === k), `some place is ${k}`);
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length);
  for (const p of PLACES) {
    assert.ok(Object.hasOwn(REGIONS, p.region), p.id);
    assert.ok(PLACE_KINDS.includes(p.kind), p.id);
    const [lat, lng] = p.geo;
    assert.ok(lat > 37 && lat < 45.6 && lng > 55.9 && lng < 73.2, `${p.id} lies in Uzbekistan`);
    if (p.site) assert.ok(SITES.some((s) => s.id === p.site), `${p.id} has a 3D model`);
    for (const l of ["uz", "en", "ru"]) for (const k of ["name", "city", "about", "address"]) assert.ok(p.i18n[l][k]?.length > 1, `${p.id} ${l} ${k}`);
  }
  assert.ok(PLACES.filter((p) => p.photo).length >= PLACES.length * 0.6, "most places have a photo");
});

test("the list filters by region and kind; a place comes with its nearest neighbours", async () => {
  const s = await serve();
  const all = await s.get("/api/places?lang=en");
  assert.equal(all.places.length, PLACES.length);
  assert.deepEqual(all.kinds, PLACE_KINDS);
  assert.ok(all.places.every((p) => !/asr|yillar/.test(p.years ?? "")), "dates are in the reader's language");
  const khiva = await s.get("/api/places?lang=ru&region=xorazm");
  assert.ok(khiva.places.length >= 5 && khiva.places.every((p) => p.region === "xorazm" && p.lang === "ru"));
  assert.ok((await s.get("/api/places?lang=uz&kind=bazaar")).places.every((p) => p.kind === "bazaar"));
  assert.equal((await fetch(`${s.base}/api/places?kind=spaceport`)).status, 400);
  const r = await s.get("/api/places/registon?lang=en");
  assert.equal(r.tour, "registon", "a place with a 3D model links to it");
  assert.equal(r.credit, null, "no photo credit without the network");
  assert.equal(r.nearby.length, 4);
  assert.ok(r.nearby.every((n, i) => n.region === "samarqand" && (i === 0 || n.km >= r.nearby[i - 1].km)), "nearest first");
  assert.equal((await fetch(`${s.base}/api/places/atlantis`)).status, 404);
});

test("other languages are translated by AI once, in batches, and kept", async () => {
  const db = await freshDb();
  let calls = 0;
  const ai = { enabled: () => true, ask: async (_schema, _system, input) => { calls++; return { places: JSON.parse(input).places.map((p) => ({ ...p, name: `DE ${p.name}` })) }; } };
  const places = createPlaces({ db, ai });
  const first = await places.placesList("de");
  assert.equal(first.translating, true);
  assert.equal(first.places[0].lang, "en", "English while the translation is made");
  await places.placeTranslation("de");
  const again = await places.placesList("de");
  assert.equal(again.translating, false);
  assert.ok(again.places.every((p) => p.lang === "de" && p.name.startsWith("DE ")));
  assert.equal(calls, Math.ceil(PLACES.length / 10), "ten places per call, each translated once");
  await places.placesList("de");
  assert.equal(calls, Math.ceil(PLACES.length / 10));
});

test("a photo is fetched once from Wikimedia, kept, and credited to its author", async () => {
  const seen = [];
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
  const fetchFn = async (url) => {
    seen.push(String(url));
    if (String(url).includes("api.php")) {
      const titles = new URL(url).searchParams.get("titles").split("|");
      const info = { thumburl: "https://thumb.wikimedia.org/x/1280px-R.jpg", thumbwidth: 1280, descriptionurl: "https://commons.wikimedia.org/wiki/File:R.jpg", extmetadata: { Artist: { value: "<a href=\"x\">Ann &amp; Bo</a>" }, LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" } } };
      return new Response(JSON.stringify({ query: { pages: Object.fromEntries(titles.map((t, i) => [-i - 1, { title: t.replace(/_/g, " "), imageinfo: [info] }])) } }));
    }
    return new Response(jpeg);
  };
  const sights = createSights({ config: testConfig(), fetchFn });
  const res = () => { const r = { head: null, body: null, writeHead: (code, h) => { r.head = [code, h]; }, end: (b) => { r.body = b; } }; return r; };
  const a = res();
  await sights.image(a, "registon", "s");
  assert.equal(a.head[1]["Content-Type"], "image/jpeg");
  assert.ok(seen.at(-1).includes("/500px-"), "the small size for cards");
  const b = res();
  await sights.image(b, "registon", "s");
  const asks = seen.filter((u) => u.includes("api.php"));
  assert.equal(seen.length - asks.length, 1, "the photo is kept on disk after the first time");
  assert.equal(asks.length, Math.ceil((PLACES.filter((p) => p.photo).length + Object.keys(STOCK).length) / 50), "photo credits are asked fifty at a time, sample photos included");
  assert.deepEqual(await sights.credit("registon"), { page: "https://commons.wikimedia.org/wiki/File:R.jpg", author: "Ann & Bo", licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0" });
  await assert.rejects(sights.image(res(), "aydaroramgoh", "s"), (e) => e.status === 404, "a place without a photo");
  const bad = createSights({ config: testConfig(), fetchFn: async (url) => (String(url).includes("api.php") ? fetchFn(url) : new Response("<html>")) });
  await assert.rejects(bad.image(res(), "chorsu", "l"), (e) => e.status === 502, "only real images are passed on");
});
