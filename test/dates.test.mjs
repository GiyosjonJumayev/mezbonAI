// Uzbek dates are built by the page, because browsers have no Uzbek month names.
import test from "node:test";
import assert from "node:assert/strict";

test("Uzbek dates have real month and day names in the right time zone", async () => {
  globalThis.document ??= { documentElement: {}, addEventListener() {}, createElement: () => ({}) };
  const src = (await import("node:fs")).readFileSync(new URL("../public/common.js", import.meta.url), "utf8");
  const from = src.indexOf("const UZ_MONTHS"), { dateFmt } = await import("data:text/javascript," + encodeURIComponent(src.slice(from, src.indexOf("export const som"))));
  const d = new Date("2026-12-11T19:30:00Z"), tz = "Asia/Tashkent"; // already the 12th in Tashkent
  assert.equal(dateFmt("uz", { timeZone: tz, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(d), "12-dekabr, 00:30");
  assert.equal(dateFmt("uz", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(d), "juma, 11-dekabr");
  assert.equal(dateFmt("uz", { timeZone: tz, dateStyle: "long", timeStyle: "short" }).format(d), "2026-yil 12-dekabr, 00:30");
  assert.equal(dateFmt("uz", { timeZone: "UTC", month: "long", year: "numeric" }).format(d), "2026-yil dekabr");
  assert.equal(dateFmt("uz", { timeZone: "UTC", weekday: "short" }).format(d), "Ju");
  assert.equal(dateFmt("de", { timeZone: "UTC", day: "numeric", month: "long" }).format(d), "11. Dezember");
});
