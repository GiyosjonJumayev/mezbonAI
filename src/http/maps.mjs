// Map pictures and address search, fetched by the server and kept on disk.
// The visitor's browser talks only to this site: no third party learns who looks at which place,
// and the Content-Security-Policy stays 'self'. Only Uzbekistan and its edges are served.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fail } from "../lib/util.mjs";

const BOX = { south: 36.5, north: 46.2, west: 55, east: 74.2 }, MIN_Z = 4, MAX_Z = 18;
const tileX = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z);
const tileY = (lat, z) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z); };
/** Whether a tile shows part of Uzbekistan or the ground just around it. */
export const tileAllowed = (z, x, y) => Number.isInteger(z) && z >= MIN_Z && z <= MAX_Z && x >= tileX(BOX.west, z) && x <= tileX(BOX.east, z) && y >= tileY(BOX.north, z) && y <= tileY(BOX.south, z);

export function createMaps({ config, fetchFn = fetch }) {
  const dir = path.join(config.dataDir, "tiles"), upstream = config.mapTiles ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const agent = `SilkRoadExperienceOS/1.0 (+${config.publicUrl ?? "https://localhost"})`;
  const pending = new Map();
  let lastSearch = 0, minute = 0, fetched = 0;
  /** All visitors together may make the server fetch only so many new pictures a minute: the map service is shared. */
  const budget = () => {
    const now = Date.now();
    if (now - minute > 60e3) { minute = now; fetched = 0; }
    if (++fetched > (config.tileBudget ?? 240)) throw fail(503, "Xarita band, birozdan keyin urinib ko‘ring", "busy");
  };
  const cache = new Map();

  async function fetchTile(z, x, y) {
    const file = path.join(dir, String(z), String(x), `${y}.png`);
    try { return await readFile(file); } catch {}
    const key = `${z}/${x}/${y}`;
    if (!pending.has(key)) {
      budget();
      pending.set(key, (async () => {
        const r = await fetchFn(upstream.replace("{z}", z).replace("{x}", x).replace("{y}", y), { headers: { "User-Agent": agent }, signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw fail(502, "Xarita vaqtincha ishlamayapti", "map");
        const buf = Buffer.from(await r.arrayBuffer());
        if (!buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) throw fail(502, "Xarita vaqtincha ishlamayapti", "map");
        await mkdir(path.dirname(file), { recursive: true });
        const tmp = `${file}.${process.pid}.tmp`;
        await writeFile(tmp, buf);
        await rename(tmp, file).catch(() => {});
        return buf;
      })().finally(() => pending.delete(key)));
    }
    return pending.get(key);
  }

  return {
    async tile(res, z, x, y) {
      if (!tileAllowed(z, x, y)) throw fail(404, "Topilmadi", "notfound");
      const buf = await fetchTile(z, x, y).catch((e) => { throw e.status ? e : fail(502, "Xarita vaqtincha ishlamayapti", "map"); });
      res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=604800", "Content-Length": buf.length });
      res.end(buf);
    },
    /** Address search inside Uzbekistan. One request a second to the geocoder, answers kept for a day. */
    async search(q, lang = "uz") {
      const text = String(q ?? "").trim().slice(0, 120);
      if (text.length < 3) return [];
      const key = `${lang}|${text.toLowerCase()}`, hit = cache.get(key);
      if (hit && Date.now() - hit.at < 864e5) return hit.list;
      if (Date.now() - lastSearch < 1000) throw fail(429, "Bir soniyadan keyin qayta urinib ko‘ring", "rate");
      lastSearch = Date.now();
      const url = `${config.geocoder ?? "https://nominatim.openstreetmap.org/search"}?format=jsonv2&limit=6&countrycodes=uz&accept-language=${encodeURIComponent(lang)}&q=${encodeURIComponent(text)}`;
      const r = await fetchFn(url, { headers: { "User-Agent": agent }, signal: AbortSignal.timeout(8000) }).catch(() => null);
      if (!r?.ok) throw fail(502, "Manzil qidiruvi vaqtincha ishlamayapti", "map");
      const list = (await r.json()).filter((x) => Number.isFinite(+x.lat) && Number.isFinite(+x.lon)).map((x) => ({ name: String(x.display_name).slice(0, 200), lat: Math.round(x.lat * 1e5) / 1e5, lng: Math.round(x.lon * 1e5) / 1e5 }));
      if (cache.size > 2000) cache.clear();
      cache.set(key, { at: Date.now(), list });
      return list;
    },
  };
}
