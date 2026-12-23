// The arrival guide: the visa list as the ministry prints it, doubts said aloud, every language complete.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { EVISA, SOURCES, THIRTY, arrivalGuide, visaFor } from "../src/lib/arrival.mjs";
import { LANGS } from "../src/lib/i18n.mjs";
import { COUNTRIES } from "../public/countries.js";
import { serve } from "./helpers.mjs";

test("visa answers follow the ministry's list", () => {
  assert.deepEqual([THIRTY.length, new Set(THIRTY).size, EVISA.length, new Set(EVISA).size], [77, 77, 49, 49], "77 states for 30 days; 55 for an e-visa, 6 of them also visa-free");
  for (const c of [...THIRTY, ...EVISA]) assert.ok(COUNTRIES.includes(c), c);
  assert.deepEqual(THIRTY.filter((c) => EVISA.includes(c)), []);
  const say = (c) => { const v = visaFor(c); return `${v.kind} ${v.days}`; };
  assert.deepEqual(["DE", "KR", "RU", "KG", "TJ", "HK", "QA", "IN", "US", "CN", "EG", "VN", "PK", "TM"].map(say),
    ["free 30", "free 30", "free null", "free 60", "free 30", "free 10", "ticket 30", "india 30", "check 30", "check 30", "evisa null", "evisa null", "visa null", "visa null"]);
  assert.equal(visaFor(undefined).kind, "visa", "never a visa-free answer by accident");
});

test("the guide is complete in every language and can be read offline", async () => {
  for (const l of LANGS) for (const [k, v] of Object.entries(arrivalGuide(l, []).words)) {
    assert.ok(v, `${l} ${k}`);
    if (["free", "ticket", "india", "check"].includes(k)) assert.ok(v.includes("{n}"), `${l} ${k}`);
    if (k === "evisa") for (const n of ["20", "35", "50"]) assert.ok(v.includes(n), `${l} fee ${n}`);
  }
  for (const u of Object.values(SOURCES)) assert.match(u, /^https:\/\/(gov\.uz|e-visa\.gov\.uz|lex\.uz|www\.gov\.uk)\//);
  const s = await serve(), g = await s.get("/api/arrival?lang=ko");
  assert.deepEqual([g.lang, g.visa.JP.days, Object.keys(g.visa).length], ["ko", 30, COUNTRIES.length]);
  assert.ok((await (await fetch(`${s.base}/?safar=1&lang=de`)).text()).includes("<title>Vor der Anreise | SilkRoad</title>"));
  // Every script the traveller app imports is in the offline shell, and every file of the shell exists.
  const sw = await readFile("public/sw.js", "utf8"), shell = JSON.parse(/const SHELL = (\[.*?\]);/s.exec(sw)[1]), seen = new Set(), walk = async (f) => { if (seen.has(f)) return; seen.add(f); for (const m of (await readFile(`public${f}`, "utf8")).matchAll(/^import .*? from "(\/[a-z0-9]+\.js)";/gm)) await walk(m[1]); };
  await walk("/tourist.js"); await walk("/visit.js");
  assert.deepEqual([...seen].filter((f) => !shell.includes(f)), []);
  assert.deepEqual(shell.filter((f) => !["/", "/tashrif"].includes(f) && !existsSync(`public${f}`)), []);
});
