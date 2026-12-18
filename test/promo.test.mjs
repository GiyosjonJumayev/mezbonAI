// The content studio: words in every language without AI, and a finished video shown on the right offer in the right language.
import test from "node:test";
import assert from "node:assert/strict";
import { LANGS } from "../src/lib/i18n.mjs";
import { CITIES, MEMORY, PROMO_KINDS, hashtags, templatePromo } from "../src/lib/promo.mjs";
import { serve, setup, status } from "./helpers.mjs";

const ask = (o) => ({ kind: "stay", name: "Hotel Registon", city: "samarqand", lines: 4, langs: LANGS, ...o });

test("ready-made words: every kind, city and language is complete, names the city and claims nothing", () => {
  for (const c of Object.values(CITIES)) assert.ok(LANGS.every((l) => c[l]));
  for (const kind of [...PROMO_KINDS, MEMORY]) for (const [l, x] of Object.entries(templatePromo({ kind, city: "xiva", name: "N", lines: 4, langs: LANGS }))) {
    assert.ok(x.hook.includes(CITIES.xiva[l]) && !x.hook.includes("{"), `${kind} ${l}: ${x.hook}`);
    assert.ok(x.hook.length <= 34 && x.lines.length === 4 && x.lines.every((s) => s && s.length <= 42) && x.cta && x.hashtags.length >= 3, `${kind} ${l}`);
    assert.ok(!/best|№|#1|\d/i.test([x.hook, ...x.lines].join(" ")), "no superlatives or numbers");
  }
  assert.equal(templatePromo({ kind: MEMORY, city: "buxoro", name: "", lines: 1, langs: ["en"] }).en.cta, "Find it on SilkRoad", "a guest's video leads back here");
  assert.deepEqual(hashtags("qoqon", "uz").slice(0, 2), ["#Qoqon", "#Ozbekiston"], "tags survive apostrophes");
  assert.deepEqual(templatePromo({ kind: "food", city: "Urgut", name: "", lines: 6, langs: ["de"] }).de.lines.slice(4), ["", ""], "more photos than phrases: no repeats");
});

test("the brief is checked; without an AI key the ready words are used", async () => {
  const s = await setup();
  const r = await s.core.promoWrite(s.host.key, ask());
  assert.deepEqual([r.engine, Object.keys(r.texts).length, r.texts.en.hook], ["template", 10, "Your home in Samarkand"]);
  for (const o of [{ kind: "x" }, { langs: [] }, { langs: ["xx"] }, { name: "" }, { lines: 9 }]) await status(s.core.promoDemo(ask(o)), 400);
  await status(s.core.promoWrite(s.host.key, ask({ images: ["PHN2Zz4="] })), 400); // not a JPEG
  await status(s.core.promoWrite("nobody-nobody-nobody-1", ask()), 401);
});

test("a video goes on one's own live offer, one per language; replacing and removing delete the old file", async () => {
  const s = await serve(), host = await s.core.createHost("Rustam"), other = await s.core.createHost("Dilnoza"), l = await s.publishListing(host.key);
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 16]), Buffer.from("ftypisom"), Buffer.alloc(64)]);
  const put = (key, lang, body = mp4, q = "w=720&h=1280&seconds=17") => fetch(`${s.base}/api/host/listings/${l.id}/video?lang=${lang}&${q}`, { method: "POST", headers: { "X-Host-Key": key, "Content-Type": "video/mp4" }, body });
  const a = await (await put(host.key, "en")).json();
  assert.match(a.file, /^[a-f0-9]{32}\.mp4$/);
  assert.deepEqual((await s.get(`/api/listings/${l.id}`)).videos, { en: { file: a.file, w: 720, h: 1280, seconds: 17 } });
  assert.equal((await fetch(`${s.base}/media/${a.file}`, { headers: { Range: "bytes=0-3" } })).status, 206, "phones can stream it");
  assert.equal((await put(other.key, "en")).status, 404, "someone else's offer");
  assert.equal((await put(host.key, "xx")).status, 400);
  assert.equal((await put(host.key, "de", Buffer.from("<script>not a video</script>"))).status, 400);
  assert.equal((await put(host.key, "de", mp4, "w=1&h=1&seconds=9999")).status, 400);
  const b = await (await put(host.key, "en")).json();
  assert.equal((await fetch(`${s.base}/media/${a.file}`)).status, 404, "the replaced file is gone");
  await s.post(`/api/host/listings/${l.id}/video-remove`, { lang: "en" }, { "X-Host-Key": host.key });
  assert.equal((await fetch(`${s.base}/media/${b.file}`)).status, 404);
  assert.equal((await s.get(`/api/listings/${l.id}`)).videos, null);
  const demo = await s.post("/api/promo/texts", ask({ langs: ["ja"] }), { Origin: s.base });
  assert.deepEqual([demo.status, (await demo.json()).texts.ja.hook], [200, "サマルカンドのわが家"]);
  // The words of a video played on a page: every language at once, a town that is not on the list kept as it is.
  const w = await s.get("/api/promo/words?kind=craft&city=xiva&lines=2");
  assert.deepEqual(Object.keys(w.texts).sort(), [...LANGS].sort());
  assert.deepEqual([w.city.ko, w.texts.de.lines.length, w.country.fr], ["히바", 2, "Ouzbékistan"]);
  assert.equal((await s.get("/api/promo/words?kind=food&city=Nurota&lines=1")).city.zh, "Nurota");
  assert.equal((await s.get("/api/promo/words?kind=memory&city=samarqand&lines=3")).texts.ko.hook, "사마르칸트에서의 하루");
  for (const q of ["kind=x&city=xiva&lines=1", "kind=tour&city=&lines=1", "kind=tour&city=xiva&lines=9"]) assert.equal((await fetch(`${s.base}/api/promo/words?${q}`)).status, 400);
});
