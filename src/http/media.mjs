// Photos and videos sent in a conversation: the type is read from the bytes, hidden location data is removed,
// files get 128-bit names, and videos are served in ranges so phones can seek and stream them.
import { randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fail } from "../lib/util.mjs";

export const LIMITS = { image: 6e6, video: 40e6 };
const TYPES = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm" };
const NAME = /^[a-f0-9]{32}\.(jpg|png|webp|mp4|webm)$/;

/** What the bytes are, whatever the file name says. */
export function sniff(b) {
  if (b.length < 16) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: "image", ext: ".jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) return { kind: "image", ext: ".png" };
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return { kind: "image", ext: ".webp" };
  if (b.subarray(4, 8).toString("latin1") === "ftyp") return { kind: "video", ext: ".mp4" }; // MP4 and iPhone MOV share the box format
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: "video", ext: ".webm" };
  return null;
}

// ---- hidden data ---------------------------------------------------------------------------------
/** JPEG without EXIF, XMP and IPTC (where a camera writes the GPS position); colour profiles stay. */
export function cleanJpeg(b) {
  const out = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const m = b[i + 1];
    if (m === 0xda) break; // start of the image data: everything after is pixels
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { out.push(b.subarray(i, i + 2)); i += 2; continue; }
    const len = b.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > b.length) break;
    if (m !== 0xe1 && m !== 0xed && m !== 0xfe) out.push(b.subarray(i, i + 2 + len)); // APP1 EXIF/XMP, APP13 IPTC, comments
    i += 2 + len;
  }
  out.push(b.subarray(i));
  return Buffer.concat(out);
}
/** PNG without text and EXIF chunks. */
export function cleanPng(b) {
  const out = [b.subarray(0, 8)];
  for (let i = 8; i + 12 <= b.length;) {
    const len = b.readUInt32BE(i), type = b.subarray(i + 4, i + 8).toString("latin1"), end = i + 12 + len;
    if (end > b.length) { out.push(b.subarray(i)); break; }
    if (!["eXIf", "tEXt", "iTXt", "zTXt"].includes(type)) out.push(b.subarray(i, end));
    i = end;
  }
  return Buffer.concat(out);
}
/** WebP without EXIF and XMP chunks, with the extended header's flags cleared to match. */
export function cleanWebp(b) {
  const parts = [];
  for (let i = 12; i + 8 <= b.length;) {
    const type = b.subarray(i, i + 4).toString("latin1"), len = b.readUInt32LE(i + 4), end = i + 8 + len + (len % 2);
    const chunk = Buffer.from(b.subarray(i, Math.min(end, b.length)));
    if (type === "VP8X") chunk[8] &= ~0x0c; // the EXIF and XMP bits
    if (type !== "EXIF" && type !== "XMP ") parts.push(chunk);
    i = end;
  }
  const body = Buffer.concat(parts), head = Buffer.alloc(12);
  head.write("RIFF", 0, "latin1"); head.writeUInt32LE(body.length + 4, 4); head.write("WEBP", 8, "latin1");
  return Buffer.concat([head, body]);
}
/**
 * MP4/MOV: the place where it was filmed is blanked in the movie header (©xyz, loci, Apple's ISO 6709 key).
 * Only the "moov" box is touched, never the picture data, and every length stays the same.
 */
export function cleanMp4(b) {
  const out = Buffer.from(b);
  for (let i = 0; i + 8 <= out.length;) {
    let size = out.readUInt32BE(i);
    const type = out.subarray(i + 4, i + 8).toString("latin1");
    if (size === 1 && i + 16 <= out.length) size = Number(out.readBigUInt64BE(i + 8));
    else if (size === 0) size = out.length - i;
    if (size < 8 || i + size > out.length) break;
    if (type === "moov") {
      const box = out.subarray(i, i + size), text = box.toString("latin1");
      for (const re of [/©xyz/g, /loci/g]) for (const m of text.matchAll(re)) {
        const at = m.index, len = at >= 4 ? box.readUInt32BE(at - 4) : 0;
        if (len > 8 && len < 512 && at - 4 + len <= box.length) box.fill(0, at + 4, at - 4 + len);
      }
      for (const m of text.matchAll(/[+-]\d{1,2}(?:\.\d+)?[+-]\d{1,3}(?:\.\d+)?(?:[+-]\d+(?:\.\d+)?)?\/?/g)) if (m[0].length >= 10) box.fill(0x30, m.index, m.index + m[0].length);
    }
    i += size;
  }
  return out;
}
export const clean = (b, ext) => (ext === ".jpg" ? cleanJpeg(b) : ext === ".png" ? cleanPng(b) : ext === ".webp" ? cleanWebp(b) : ext === ".mp4" ? cleanMp4(b) : b);

export function createMedia({ dataDir }) {
  const dir = path.join(dataDir, "media");
  return {
    dir,
    /** Checks, cleans and stores an upload of the expected kind. Returns the file name. */
    async save(buf, kind) {
      const t = sniff(buf);
      if (!t || t.kind !== kind) throw fail(400, kind === "video" ? "Faqat MP4, MOV yoki WebM video" : "Faqat JPG, PNG yoki WebP rasm", "media");
      if (buf.length > LIMITS[kind]) throw fail(413, "Fayl juda katta", "media");
      const name = randomBytes(16).toString("hex") + t.ext;
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, name), clean(buf, t.ext));
      return name;
    },
    remove: (names) => Promise.all(names.filter((n) => NAME.test(n)).map((n) => unlink(path.join(dir, n)).catch(() => {}))),
    /** GET /media/<name>: whole files for pictures, byte ranges for videos. */
    async serve(req, res, name) {
      if (!NAME.test(name)) throw fail(404, "Topilmadi", "notfound");
      const file = path.join(dir, name), s = await stat(file).catch(() => { throw fail(404, "Topilmadi", "notfound"); });
      const headers = { "Content-Type": TYPES[path.extname(name)], "Cache-Control": "private, max-age=31536000, immutable", "Accept-Ranges": "bytes" };
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
      if (range && (range[1] || range[2])) {
        let start = range[1] ? Number(range[1]) : Math.max(0, s.size - Number(range[2])), end = range[1] && range[2] ? Number(range[2]) : s.size - 1;
        end = Math.min(end, s.size - 1);
        if (start > end || start >= s.size) { res.writeHead(416, { "Content-Range": `bytes */${s.size}` }); return res.end(); }
        res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${s.size}`, "Content-Length": end - start + 1 });
        if (req.method === "HEAD") return res.end();
        return createReadStream(file, { start, end }).pipe(res);
      }
      res.writeHead(200, { ...headers, "Content-Length": s.size });
      if (req.method === "HEAD") return res.end();
      return createReadStream(file).pipe(res);
    },
  };
}
