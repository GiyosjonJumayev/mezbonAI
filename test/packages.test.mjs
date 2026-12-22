// Ready trips: only routes that can really be booked, priced by what is free.
import test from "node:test";
import assert from "node:assert/strict";
import { PACKAGES } from "../src/lib/packages.mjs";
import { CATEGORIES, LANGS, REGIONS } from "../src/lib/i18n.mjs";
import { setup } from "./helpers.mjs";

test("ready trips are complete in every language and only shown when they can be booked", async () => {
  for (const p of PACKAGES) {
    assert.ok(LANGS.every((l) => p.name[l] && p.text[l]), p.id);
    assert.ok(p.regions.every((r) => Object.hasOwn(REGIONS, r)) && p.interests.every((c) => Object.hasOwn(CATEGORIES, c)), p.id);
  }
  const s = await setup(), { core, db, l } = s, prices = [];
  await db.run("UPDATE listings SET region='fargona', category='pottery' WHERE id=?", l.id); // one offer: too little for two days of crafts
  for (const [region, category] of [["samarqand", "cooking"], ["buxoro", "bread"], ["samarqand", "pottery"]]) {
    const h = await core.createHost(`Host ${region} ${category}`), x = await s.publishListing(h.key);
    await db.run("UPDATE listings SET region=?, category=? WHERE id=?", region, category, x.id);
    prices.push(x.price_uzs);
  }
  const list = await core.packages();
  assert.deepEqual(list.map((p) => p.id), ["classic"], "only the route with enough free places");
  const [p] = list;
  assert.deepEqual([p.stops, p.days, p.regions.sort()], [3, 3, ["buxoro", "samarqand"]]);
  assert.ok(p.from_uzs > 0 && p.from_uzs <= prices.reduce((a, b) => a + b, 0) * 1.2, "the price of the places chosen, per person");
  assert.equal(p.sample, false);
  assert.deepEqual((await s.get?.("/api/trips/packages")) ?? list, list);
});
