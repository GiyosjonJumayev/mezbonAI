import assert from "node:assert/strict";
import test from "node:test";
import { CATEGORIES } from "../src/lib/i18n.mjs";
import { PLACES } from "../src/lib/places.mjs";
import { STOCK, stockFor } from "../src/lib/stock.mjs";

test("sample photos: every kind of offer has real photos the server knows, and offers of one kind take turns", () => {
  const known = new Set([...Object.keys(STOCK), ...PLACES.filter((p) => p.photo).map((p) => p.id)]);
  for (const c of Object.keys(CATEGORIES)) {
    const photos = stockFor(c, "samarqand");
    assert.ok(photos.length >= 3, `${c}: three photos make a video`);
    for (const p of photos) { assert.match(p, /^@/); assert.ok(known.has(p.slice(1)), p); }
  }
  assert.notDeepEqual(stockFor("pottery", "fargona", 0), stockFor("pottery", "fargona", 1));
  assert.deepEqual(stockFor("unknown", "x"), []);
  for (const f of Object.values(STOCK)) assert.match(f, /\.(jpe?g|JPE?G)$/); // photographs, nothing drawn
  assert.equal(new Set(Object.values(STOCK)).size, Object.keys(STOCK).length);
});
