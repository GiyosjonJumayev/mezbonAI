// The files the studio writes in the browser: boxes that add up, offsets that point at the right bytes, a ZIP that opens.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cleanMp4, sniff } from "../src/http/media.mjs";
import { crc32, writeMp4, writeZip } from "../public/promomp4.js";
import { MUSIC, compose } from "../public/promomusic.js";

const boxes = (b, from = 0, to = b.length) => { const out = []; for (let i = from; i < to;) { const size = b.readUInt32BE(i); assert.ok(size >= 8 && i + size <= to, "a box fits inside its parent"); out.push({ type: b.toString("latin1", i + 4, i + 8), at: i, size }); i += size; } return out; };
const find = (b, trail, from = 0, to = b.length, nth = 0) => { const [type, ...rest] = trail, x = boxes(b, from, to).filter((y) => y.type === type)[nth]; assert.ok(x, `${type} is there`); return rest.length ? find(b, rest, x.at + 8, x.at + x.size) : x; };

test("an MP4 whose index points at exactly the bytes that were encoded, sound and picture", async () => {
  const sample = (k, i) => Uint8Array.from({ length: 20 + ((i * 7) % 40) }, (_, j) => (k + i * 3 + j) & 255);
  const video = { width: 720, height: 1280, fps: 30, config: Uint8Array.from([1, 0x64, 0, 0x28, 0xff]), samples: Array.from({ length: 95 }, (_, i) => ({ data: sample(1, i), key: i % 60 === 0 })) };
  const audio = { rate: 48000, channels: 2, config: Uint8Array.from([0x11, 0x90]), samples: Array.from({ length: 150 }, (_, i) => ({ data: sample(99, i) })) };
  const b = Buffer.from(await writeMp4(video, audio).arrayBuffer());
  assert.deepEqual(boxes(b).map((x) => x.type), ["ftyp", "moov", "mdat"], "the index comes first, so it streams");
  assert.deepEqual([sniff(b).kind, sniff(b).ext, cleanMp4(b).length], ["video", ".mp4", b.length], "the server accepts it");
  const moov = find(b, ["moov"]), traks = boxes(b, moov.at + 8, moov.at + moov.size).filter((x) => x.type === "trak");
  for (const [n, src] of [[0, video], [1, audio]]) {
    const t = traks[n], stbl = (x) => find(b, ["mdia", "minf", "stbl", x], t.at + 8, t.at + t.size).at + 12;
    const z = stbl("stsz"), count = b.readUInt32BE(z + 4), sizes = Array.from({ length: count }, (_, i) => b.readUInt32BE(z + 8 + i * 4));
    const c = stbl("stsc"), runs = Array.from({ length: b.readUInt32BE(c) }, (_, i) => [b.readUInt32BE(c + 4 + i * 12), b.readUInt32BE(c + 8 + i * 12)]);
    const o = stbl("stco"), offs = Array.from({ length: b.readUInt32BE(o) }, (_, i) => b.readUInt32BE(o + 4 + i * 4));
    assert.equal(count, src.samples.length);
    let s = 0; const got = [];
    offs.forEach((at, i) => { const n2 = runs.findLast(([first]) => first <= i + 1)[1]; for (let k = 0; k < n2; k++) { got.push(b.subarray(at, at + sizes[s])); at += sizes[s++]; } });
    assert.ok(got.length === count && got.every((g, i) => g.equals(Buffer.from(src.samples[i].data))), "every sample is found through the index");
  }
  const ss = find(b, ["mdia", "minf", "stbl", "stss"], traks[0].at + 8, traks[0].at + traks[0].size).at + 12;
  assert.deepEqual([b.readUInt32BE(ss), b.readUInt32BE(ss + 4), b.readUInt32BE(ss + 8)], [2, 1, 61], "where a player may jump to");
  assert.equal(boxes(Buffer.from(await writeMp4(video, null).arrayBuffer())).length, 3, "without sound too");
});

test("a ZIP with names in any alphabet", async () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const b = Buffer.from(await writeZip([{ name: "Самарканд.mp4", data: new Uint8Array(10).fill(7) }, { name: "a.txt", data: new TextEncoder().encode("hello") }]).arrayBuffer());
  const end = b.length - 22;
  assert.deepEqual([b.readUInt32LE(end), b.readUInt16LE(end + 10)], [0x06054b50, 2]);
  const dir = b.readUInt32LE(end + 16), len = b.readUInt16LE(dir + 28);
  assert.deepEqual([b.readUInt32LE(dir), b.toString("utf8", dir + 46, dir + 46 + len), b.readUInt32LE(b.readUInt32LE(dir + 42))], [0x02014b50, "Самарканд.mp4", 0x04034b50]);
});

test("music: every tune fills the video, never clips, ends quietly and is the same each time", () => {
  for (const m of MUSIC) {
    const [l, r] = compose(m, 12), peak = l.reduce((p, x) => Math.max(p, Math.abs(x)), 0), tail = l.subarray(-400).reduce((p, x) => Math.max(p, Math.abs(x)), 0);
    assert.ok(l.length === 576_000 && r.length === l.length && peak <= 0.83 && peak > 0.3 && tail < 0.02, m);
    assert.equal(createHash("md5").update(Buffer.from(l.buffer)).digest("hex"), createHash("md5").update(Buffer.from(compose(m, 12)[0].buffer)).digest("hex"));
  }
  assert.equal(compose("yoq", 12), null);
});
