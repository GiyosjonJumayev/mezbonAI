// Photos, videos and places in conversations: types read from the bytes, hidden GPS removed, files bound to one conversation.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { cleanJpeg, cleanMp4, cleanPng, cleanWebp, sniff } from "../src/http/media.mjs";
import { serve } from "./helpers.mjs";

const box = (type, body) => { const b = Buffer.alloc(8 + body.length); b.writeUInt32BE(8 + body.length, 0); b.write(type, 4, "latin1"); body.copy(b, 8); return b; };
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.from([0xff, 0xe0, 0, 6]), Buffer.from("JFIF"), Buffer.from([0xff, 0xe1, 0, 18]), Buffer.from("Exif\0\0GPS 41.311"), Buffer.from([0xff, 0xda, 0, 4, 1, 2]), Buffer.from("pixels"), Buffer.from([0xff, 0xd9])]);
const PNG = (() => {
  const chunk = (type, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length, 0); b.write(type, 4, "latin1"); body.copy(b, 8); return b; };
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk("IHDR", Buffer.alloc(13)), chunk("tEXt", Buffer.from("GPS\0" + "41.3,69.2")), chunk("IDAT", Buffer.from("data")), chunk("IEND", Buffer.alloc(0))]);
})();
const WEBP = (() => {
  const chunk = (type, body) => { const b = Buffer.alloc(8 + body.length + (body.length % 2)); b.write(type, 0, "latin1"); b.writeUInt32LE(body.length, 4); body.copy(b, 8); return b; };
  const vp8x = Buffer.alloc(10); vp8x[0] = 0x0c;
  const body = Buffer.concat([chunk("VP8X", vp8x), chunk("EXIF", Buffer.from("GPS 41.31 69.27")), chunk("VP8 ", Buffer.from("frame!"))]);
  const head = Buffer.alloc(12); head.write("RIFF", 0, "latin1"); head.writeUInt32LE(body.length + 4, 4); head.write("WEBP", 8, "latin1");
  return Buffer.concat([head, body]);
})();
const MP4 = Buffer.concat([box("ftyp", Buffer.from("isom\0\0\0\0")), box("moov", box("udta", Buffer.concat([box("©xyz", Buffer.from("\0\0\0\0+41.3110+069.2797/")), box("meta", Buffer.from("com.apple.quicktime.location.ISO6709 +41.3110+069.2797+456.000/"))]))), box("mdat", Buffer.from("+41.3110+069.2797 video bytes stay"))]);

test("hidden places are removed from photos and videos, the pictures stay", () => {
  assert.deepEqual([sniff(JPEG).ext, sniff(PNG).ext, sniff(WEBP).ext, sniff(MP4).ext, sniff(Buffer.from("not a file at all!"))], [".jpg", ".png", ".webp", ".mp4", null]);
  const j = cleanJpeg(JPEG);
  assert.ok(!j.includes("GPS") && j.includes("JFIF") && j.includes("pixels"));
  const p = cleanPng(PNG);
  assert.ok(!p.includes("41.3,69.2") && p.includes("IDAT") && p.includes("IEND"));
  const w = cleanWebp(WEBP);
  assert.ok(!w.includes("GPS") && w.includes("frame!") && w.readUInt32LE(4) === w.length - 8);
  assert.equal(w[20] & 0x0c, 0, "the EXIF and XMP flags are cleared");
  const m = cleanMp4(MP4);
  assert.equal(m.length, MP4.length, "no length changes");
  const moov = m.subarray(m.indexOf("moov") - 4, m.indexOf("mdat") - 4).toString("latin1");
  assert.ok(!moov.includes("41.3110") && !moov.includes("069.2797"));
  assert.ok(m.toString("latin1").includes("+41.3110+069.2797 video bytes stay"), "the video data itself is never touched");
});

async function app() {
  const s = await serve(), host = await s.core.createHost("Rustam"), head = { "X-Host-Key": host.key };
  await s.publishListing(host.key);
  const r = await (await s.post("/api/chats", { host_id: host.id, name: "Anna", email: "anna@example.com", lang: "en", text: "Hello" })).json();
  const up = (who, kind, body, extra = {}) => fetch(`${s.base}${who}/upload?kind=${kind}`, { method: "POST", headers: { "Content-Type": "application/octet-stream", Origin: s.base, ...extra }, body });
  return { ...s, host, head, r, up };
}

test("a traveller and a provider send photos and videos; files belong to one conversation and one message", async () => {
  const s = await app();
  assert.equal((await s.up(`/api/chats/${s.r.token}`, "image", Buffer.from("plain text pretending"))).status, 400);
  assert.equal((await s.up(`/api/chats/${s.r.token}`, "image", MP4)).status, 400, "a video is not a picture");
  assert.equal((await s.up("/api/chats/not-a-real-token-at-all-xyz", "image", JPEG)).status, 404);
  const img = await (await s.up(`/api/chats/${s.r.token}`, "image", JPEG)).json(), vid = await (await s.up(`/api/chats/${s.r.token}`, "video", MP4)).json();
  assert.match(img.file, /^[a-f0-9]{32}\.jpg$/);
  const stored = await fetch(`${s.base}${img.url}`);
  assert.equal(stored.status, 200);
  assert.ok(!Buffer.from(await stored.arrayBuffer()).includes("GPS"), "the stored photo has no GPS");
  const part = await fetch(`${s.base}${vid.url}`, { headers: { Range: "bytes=0-9" } });
  assert.deepEqual([part.status, part.headers.get("content-range"), part.headers.get("content-type")], [206, `bytes 0-9/${MP4.length}`, "video/mp4"]);
  // another conversation cannot use these files
  const other = await (await s.post("/api/chats", { host_id: s.host.id, name: "Bo", email: "bo@example.com", lang: "en", text: "Hi" })).json();
  assert.equal((await s.post(`/api/chats/${other.token}`, { media: [{ type: "image", file: img.file }] })).status, 400);
  const t = await (await s.post(`/api/chats/${s.r.token}`, { text: "Our room", media: [{ type: "image", file: img.file, w: 1600, h: 1200 }, { type: "video", file: vid.file, duration: 12 }] })).json();
  const m = t.messages.at(-1);
  assert.deepEqual([m.kind, m.text, m.media.length, m.media[0].url, m.media[0].w, m.media[1].type, m.media[1].duration], ["media", "Our room", 2, img.url, 1600, "video", 12]);
  assert.equal((await s.post(`/api/chats/${s.r.token}`, { media: [{ type: "image", file: img.file }] })).status, 400, "a file is sent once");
  // the provider sends a photo of the place
  const hostImg = await (await s.up(`/api/host/chats/${s.r.id}`, "image", PNG, s.head)).json();
  await s.post(`/api/host/chats/${s.r.id}`, { media: [{ type: "image", file: hostImg.file }] }, s.head);
  const g = await s.get(`/api/chats/${s.r.token}`);
  assert.deepEqual([g.messages.at(-1).mine, g.messages.at(-1).kind, g.messages.at(-1).text], [false, "media", ""]);
  assert.equal((await s.up(`/api/host/chats/${s.r.id}`, "image", PNG, { "X-Host-Key": (await s.core.createHost("X")).key })).status, 404, "only the provider of this conversation");
  assert.equal((await s.get("/api/host/chats", s.head)).chats[0].last.kind, "media");
  // closed: no uploads either
  await s.post(`/api/host/chats/${s.r.id}/block`, { blocked: true }, s.head);
  assert.equal((await s.up(`/api/chats/${s.r.token}`, "image", JPEG)).status, 403);
});

test("an exact place in a message; unsent files and removed conversations leave no files behind", async () => {
  const s = await app();
  assert.equal((await s.post(`/api/chats/${s.r.token}`, { place: { lat: 95, lng: 10 } })).status, 400);
  await s.post(`/api/host/chats/${s.r.id}`, { place: { lat: 39.6547123, lng: 66.9758456 }, text: "Registon oldida" }, s.head);
  const m = (await s.get(`/api/chats/${s.r.token}`)).messages.at(-1);
  assert.deepEqual([m.kind, m.place, m.text], ["location", { lat: 39.654712, lng: 66.975846 }, "Registon oldida"]);
  const left = await (await s.up(`/api/chats/${s.r.token}`, "image", JPEG)).json(), file = path.join(s.config.dataDir, "media", left.file);
  assert.ok(existsSync(file));
  await s.db.run("UPDATE chat_uploads SET created_at = now() - interval '2 days'");
  assert.deepEqual(await s.core.staleUploads(), [left.file]);
  const kept = await (await s.up(`/api/chats/${s.r.token}`, "image", JPEG)).json();
  await s.post(`/api/chats/${s.r.token}`, { media: [{ type: "image", file: kept.file }] });
  await s.db.run("UPDATE conversations SET last_at = now() - interval '400 days'");
  await s.admin.retention();
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(!existsSync(path.join(s.config.dataDir, "media", kept.file)), "the photos of a removed conversation are deleted");
});
