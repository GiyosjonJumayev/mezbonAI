// Photos of places to visit, from Wikimedia Commons, fetched by the server and kept on disk.
// As with map pictures, the visitor's browser talks only to this site. Each photo is shown with its author
// and licence, as the licence asks.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { PLACES } from "../lib/places.mjs";
import { STOCK } from "../lib/stock.mjs";
import { fail } from "../lib/util.mjs";

export const SIGHT_SIZES = { s: 500, l: 1280 };
const strip = (html = "") => String(html).replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
const kindOf = (buf) => (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff ? "image/jpeg" : buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])) ? "image/png" : null);

export function createSights({ config, fetchFn = fetch }) {
  const dir = path.join(config.dataDir, "sights"), api = config.photoApi ?? "https://en.wikipedia.org/w/api.php";
  const agent = `SilkRoadExperienceOS/1.0 (+${config.publicUrl ?? "https://localhost"})`;
  const files = new Map([...PLACES.filter((p) => p.photo).map((p) => [p.id, p.photo]), ...Object.entries(STOCK)]);
  const pending = new Map();
  let minute = 0, fetched = 0;
  /** All visitors together may make the server fetch only so many new photos a minute: Wikimedia is shared. */
  const budget = () => {
    const now = Date.now();
    if (now - minute > 60e3) { minute = now; fetched = 0; }
    if (++fetched > (config.sightBudget ?? 150)) throw fail(503, "Rasm hozir band, birozdan keyin urinib ko‘ring", "busy");
  };
  const once = (key, job) => { if (!pending.has(key)) pending.set(key, job().finally(() => pending.delete(key))); return pending.get(key); };
  const save = async (file, data) => { await mkdir(dir, { recursive: true }); const tmp = `${file}.${process.pid}.tmp`; await writeFile(tmp, data); await rename(tmp, file).catch(() => {}); };

  const shape = (info) => {
    if (!info?.thumburl || !/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(info.thumburl)) return null;
    const x = info.extmetadata ?? {};
    return { thumb: info.thumburl, width: info.thumbwidth ?? null, page: /^https:\/\/[\w.]*wiki[mp]edia\.org\//.test(info.descriptionurl ?? "") ? info.descriptionurl : null, author: strip(x.Artist?.value) || null, licence: strip(x.LicenseShortName?.value) || null, licenceUrl: /^https?:\/\//.test(x.LicenseUrl?.value ?? "") ? x.LicenseUrl.value : null };
  };
  const key = (name) => name.replace(/ /g, "_");

  /** Asks Wikimedia about every photo not yet known, up to 50 in one request, and keeps the answers. */
  function learnAll() {
    return once("meta", async () => {
      const missing = [];
      for (const [id, name] of files) { try { await readFile(path.join(dir, `${id}.json`)); } catch { missing.push([id, name]); } }
      for (let i = 0; i < missing.length; i += 50) {
        const part = missing.slice(i, i + 50);
        if (i) await new Promise((ok) => setTimeout(ok, 1000)); // Wikimedia asks callers not to hurry
        budget();
        const url = `${api}?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=${SIGHT_SIZES.l}&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl&titles=${encodeURIComponent(part.map(([, n]) => `File:${n}`).join("|"))}`;
        const r = await fetchFn(url, { headers: { "User-Agent": agent }, signal: AbortSignal.timeout(10000) }).catch(() => null);
        if (!r?.ok) throw fail(502, "Rasm vaqtincha yo‘q", "photo");
        const pages = Object.values((await r.json())?.query?.pages ?? {});
        for (const [id, name] of part) {
          const out = shape(pages.find((pg) => key(pg.title ?? "").slice(5) === key(name) || key(pg.title ?? "").slice(5).toLowerCase() === key(name).toLowerCase())?.imageinfo?.[0]);
          if (out) await save(path.join(dir, `${id}.json`), JSON.stringify(out));
        }
      }
    });
  }
  /** Where the photo is, who made it and under which licence; asked once and kept. */
  async function meta(id) {
    if (!files.has(id)) throw fail(404, "Topilmadi", "notfound");
    const file = path.join(dir, `${id}.json`), read = async () => JSON.parse(await readFile(file, "utf8"));
    try { return await read(); } catch {}
    await learnAll();
    try { return await read(); } catch { throw fail(502, "Rasm vaqtincha yo‘q", "photo"); }
  }

  async function bytes(id, size) {
    const file = path.join(dir, `${id}-${size}.img`);
    try { return await readFile(file); } catch {}
    const m = await meta(id);
    return once(`i:${id}-${size}`, async () => {
      budget();
      // Wikimedia serves standard widths; a photo smaller than the large size comes as it is.
      const url = size === "l" || (m.width ?? 0) < SIGHT_SIZES.l ? m.thumb : m.thumb.replace(`/${SIGHT_SIZES.l}px-`, `/${SIGHT_SIZES.s}px-`);
      const r = await fetchFn(url, { headers: { "User-Agent": agent }, signal: AbortSignal.timeout(12000) }).catch(() => null);
      if (!r?.ok) throw fail(502, "Rasm vaqtincha yo‘q", "photo");
      const buf = Buffer.from(await r.arrayBuffer());
      if (!kindOf(buf) || buf.length > 6e6) throw fail(502, "Rasm vaqtincha yo‘q", "photo");
      await save(file, buf);
      return buf;
    });
  }

  return {
    has: (id) => files.has(id),
    async image(res, id, size) {
      if (!files.has(id) || !SIGHT_SIZES[size]) throw fail(404, "Topilmadi", "notfound");
      const buf = await bytes(id, size);
      res.writeHead(200, { "Content-Type": kindOf(buf), "Cache-Control": "public, max-age=2592000", "Content-Length": buf.length });
      res.end(buf);
    },
    /** The photo's credit for a page, or null when it cannot be had right now. */
    async credit(id) {
      if (!files.has(id)) return null;
      try { const { page, author, licence, licenceUrl } = await meta(id); return { page, author, licence, licenceUrl }; } catch { return null; }
    },
  };
}
