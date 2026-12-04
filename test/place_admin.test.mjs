// The administration edits the places guide: new places, new texts, hidden places, uploaded photos;
// and each place counts its visitors, once per visitor a day.
import test from "node:test";
import assert from "node:assert/strict";
import { serve } from "./helpers.mjs";

const ADMIN_KEY = "admin-key-admin-key-admin-key";
// A tiny real JPEG: the server reads the bytes, not the file name.
const JPEG = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==", "base64").toString("base64");
const texts = (name) => Object.fromEntries(["uz", "en", "ru"].map((l) => [l, { name: `${name} ${l}`, city: "Nurota", about: `A long enough text about ${name} in ${l}.`, address: "Nurota district", years: "" }]));

async function admin() {
  const s = await serve({ env: { ADMIN_KEY } });
  const r = await s.post("/api/admin/login", { key: ADMIN_KEY }), Cookie = r.headers.getSetCookie()[0].split(";")[0];
  const as = { Cookie, Origin: s.base };
  return { ...s, as, aget: (p) => s.get(p, as), apost: (p, b = {}) => s.post(p, b, as) };
}

test("only an administrator changes places", async () => {
  const s = await serve({ env: { ADMIN_KEY } });
  assert.equal((await fetch(`${s.base}/api/admin/places`)).status, 401);
  assert.equal((await s.post("/api/admin/places", { region: "navoiy" })).status, 401);
});

test("an administrator adds a place, edits it, hides it and shows it again", async () => {
  const s = await admin();
  const bad = await s.apost("/api/admin/places", { region: "navoiy", kind: "nature", geo: [10, 10], i18n: texts("X") });
  assert.equal(bad.status, 400, "a place outside Uzbekistan is refused");
  const made = await (await s.apost("/api/admin/places", { region: "navoiy", kind: "resort", geo: [40.6, 66.6], i18n: texts("Hayat") })).json();
  assert.match(made.id, /^c[a-f0-9]{12}$/);
  const pub = await s.get(`/api/places/${made.id}?lang=en`);
  assert.deepEqual([pub.name, pub.kind, pub.photos], ["Hayat en", "resort", []], "a new place has no photo until one is uploaded");
  assert.ok((await s.get("/api/places?lang=en&region=navoiy")).places.some((p) => p.id === made.id));

  const edited = await (await s.apost("/api/admin/places/registon", { region: "samarqand", kind: "architecture", geo: [39.65472, 66.97556], i18n: texts("Registan") })).json();
  assert.equal(edited.edited, true);
  assert.equal((await s.get("/api/places/registon?lang=ru")).name, "Registan ru", "the guide shows the new text");

  await s.apost(`/api/admin/places/${made.id}/hide`, { on: true });
  assert.equal((await fetch(`${s.base}/api/places/${made.id}`)).status, 404, "a hidden place is off the guide");
  assert.ok((await s.aget("/api/admin/places")).find((p) => p.id === made.id).hidden, "but the administration still sees it");
  await s.apost(`/api/admin/places/${made.id}/hide`, { on: false });
  assert.equal((await fetch(`${s.base}/api/places/${made.id}`)).status, 200);
});

test("uploaded photos come first, one becomes the cover, and the Wikimedia photo can be replaced", async () => {
  const s = await admin();
  assert.equal((await s.apost("/api/admin/places/registon/photo", { data: Buffer.from("not an image").toString("base64") })).status, 400);
  await s.apost("/api/admin/places/registon/photo", { data: JPEG, credit: "Photo: SilkRoad" });
  const two = await (await s.apost("/api/admin/places/registon/photo", { data: JPEG })).json();
  assert.equal(two.uploads.length, 2);
  let pub = await s.get("/api/places/registon?lang=en");
  assert.deepEqual(pub.photos.map((p) => Boolean(p.commons)), [false, false, true], "uploads first, then the Wikimedia photo");
  assert.equal(pub.photos[0].credit, "Photo: SilkRoad");
  assert.equal((await fetch(`${s.base}/photos/${pub.photos[0].file}`)).status, 200, "the upload is served");

  const second = two.uploads[1].id;
  await s.apost("/api/admin/places/registon/photo-cover", { photo: second });
  pub = await s.get("/api/places/registon?lang=en");
  assert.equal(pub.photos[0].file, two.uploads[1].file, "the chosen photo is the cover");

  await s.apost("/api/admin/places/registon/commons", { hidden: true });
  assert.ok(!(await s.get("/api/places/registon?lang=en")).photos.some((p) => p.commons), "the Wikimedia photo is replaced");
  const after = await (await s.apost("/api/admin/places/registon/photo-remove", { photo: second })).json();
  assert.equal(after.uploads.length, 1);
  assert.equal((await fetch(`${s.base}/photos/${two.uploads[1].file}`)).status, 404, "a removed photo is deleted from disk");
});

test("each visitor is counted once a day, and the guide shows how many came", async () => {
  const s = await admin();
  for (let i = 0; i < 3; i++) await s.post("/api/places/chorsu/seen", {});
  assert.equal((await s.get("/api/places/chorsu?lang=en")).visitors, 1, "reloading does not count again");
  assert.equal((await s.get("/api/places?lang=en")).places.find((p) => p.id === "chorsu").visitors, 1);
  const row = (await s.aget("/api/admin/places")).find((p) => p.id === "chorsu");
  assert.deepEqual([row.visitors, row.visitorsMonth], [1, 1]);
  assert.equal((await s.post("/api/places/atlantis/seen", {})).status, 404);
});
