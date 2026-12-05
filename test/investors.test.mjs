// The investor page: public numbers without money, and private links that show one investor the full numbers.
import test from "node:test";
import assert from "node:assert/strict";
import { serve } from "./helpers.mjs";

test("the public investor summary is counted, not typed, and shows no money", async () => {
  const s = await serve({ env: { INVESTOR_EMAIL: "ir@example.com" } });
  const h = await s.core.createHost("Rustam");
  await s.publishListing(h.key);
  const r = await fetch(`${s.base}/api/investors`), sum = await r.json();
  assert.equal(r.status, 200);
  assert.equal(sum.supply.listings, 1);
  assert.equal(sum.built.languages, 10);
  assert.deepEqual(sum.plans.pro, { price: 149_000, commission: 8 });
  assert.equal(sum.contact, "ir@example.com");
  const text = JSON.stringify(sum);
  for (const word of ["gmv", "revenue", "fees", "take_rate"]) assert.ok(!text.includes(word), `${word} stays private`);
  assert.equal((await (await fetch(`${s.base}/investorlar`)).text()).includes("investors.js"), true);
});

test("a private link shows the full numbers until it expires or is withdrawn, and counts each opening", async () => {
  const s = await serve();
  assert.ok([401, 403].includes((await fetch(`${s.base}/api/admin/investor-links`)).status), "creating links is for administrators");
  const link = await s.investors.createInvestorLink({ label: "Seed fund A", days: 30 });
  assert.match(link.url, /\/investorlar#k=iv_[\w-]{32}$/, "the secret sits after #, so it never reaches a server log");
  const key = link.url.split("#k=")[1];
  const open = (k = key, days = 90) => s.post("/api/investors/live", { key: k, days });
  const r = await open();
  assert.equal(r.status, 200);
  const live = await r.json();
  assert.equal(live.label, "Seed fund A");
  assert.ok("gmv" in live.money && "take_rate" in live.money && Array.isArray(live.months));
  await open(key, 365);
  assert.deepEqual((await s.investors.investorLinks())[0].views, 2);
  assert.equal((await open("iv_" + "x".repeat(32))).status, 401);
  assert.equal((await open("not a key")).status, 401);
  assert.ok(!JSON.stringify(await s.investors.investorLinks()).includes(key), "the secret is not kept");
  await s.db.run("UPDATE investor_links SET expires_at = now() - interval '1 minute' WHERE id=?", link.id);
  assert.equal((await open()).status, 401, "an expired link shows nothing");
  const other = await s.investors.createInvestorLink({ label: "Angel B" }), k2 = other.url.split("#k=")[1];
  assert.equal((await open(k2)).status, 200);
  await s.investors.revokeInvestorLink(other.id);
  assert.equal((await open(k2)).status, 401, "a withdrawn link shows nothing");
  await assert.rejects(s.investors.revokeInvestorLink(other.id), (e) => e.status === 404);
  await assert.rejects(s.investors.createInvestorLink({ label: "" }), (e) => e.status === 400);
});
