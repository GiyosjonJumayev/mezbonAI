// The demand forecast: honest about small numbers, damped, and seasonal only after a full year.
import test from "node:test";
import assert from "node:assert/strict";
import { daysIn, forecast, nextMonths, seasonOf, trendOf } from "../src/lib/forecast.mjs";
import { today } from "../src/lib/util.mjs";
import { setup } from "./helpers.mjs";

test("the arithmetic of the forecast", () => {
  assert.deepEqual(nextMonths("2026-11"), ["2026-12", "2027-01", "2027-02"]);
  assert.deepEqual([daysIn("2027-02"), daysIn("2028-02")], [28, 29]);
  assert.deepEqual([trendOf(20, 20), trendOf(500, 0), trendOf(0, 500)], [1, 2, 0.5]);
  const few = forecast({ recent: 9, previous: 1, now: "2026-12" });
  assert.deepEqual([few.status, few.trend, few.months[0].searches], ["unknown", null, null]);
  const flat = forecast({ recent: 280, previous: 280, now: "2026-12" });
  assert.deepEqual([flat.status, flat.seasonal, flat.months[0].searches], ["steady", false, 310]); // ten a day, 31 days
  assert.ok(flat.months[0].low < 310 && flat.months[0].high > 310);
  const up = forecast({ recent: 280, previous: 100, now: "2026-12" });
  assert.equal(up.status, "up");
  assert.ok(up.months[2].searches < 2 * 310, "one good month does not run away");

  const year = Object.fromEntries(["2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map((m) => [m, m === "2026-04" ? 60 : 20]));
  assert.ok(seasonOf(year, "2026-12", "2027-04") > 1.5);
  assert.equal(seasonOf({ ...year, "2026-02": undefined }, "2026-12", "2027-04"), null, "a missing month");
  assert.equal(seasonOf(Object.fromEntries(Object.keys(year).map((m) => [m, 1])), "2026-12", "2027-04"), null, "too few searches in the year");
});

test("the regional report looks three months ahead and names where providers are missing", async () => {
  const s = await setup(), { db, committee } = s;
  const add = (region, category, n, days, results, forDate = null) => db.run("INSERT INTO searches (region,category,results,source,for_date,created_at) SELECT ?,?,?,'web',?::date, now() - make_interval(days => ?) FROM generate_series(1, ?::int)", region, category, results, forDate, days, n);
  const month = nextMonths(today().slice(0, 7))[0];
  await add("xorazm", "wood", 40, 3, 0, `${month}-10`); await add("xorazm", "wood", 12, 40, 0); await add("navoiy", "ikat", 4, 2, 0);
  const o = (await committee.committeeReport({ days: 90 })).outlook, x = o.regions.find((r) => r.region === "xorazm");
  assert.deepEqual([x.recent, x.previous, x.status, x.seasonal, x.offers, x.months[0].asked], [40, 12, "up", false, 0, 40]);
  assert.ok(x.months[0].searches > 40);
  assert.equal(o.regions.find((r) => r.region === "navoiy").months[0].searches, null, "four searches are not a trend");
  assert.deepEqual([o.chances[0].region, o.chances[0].category, o.chances[0].unmet, o.chances[0].offers], ["xorazm", "wood", 52, 0]);
  const own = (await committee.committeeReport({ days: 90, region: "navoiy" })).outlook;
  assert.deepEqual([own.regions.length, own.chances.map((c) => c.region)], [1, ["navoiy"]], "a regional link sees its own region");
});
