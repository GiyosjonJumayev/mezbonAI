// Live group tours: a guide moves through a historic site on their phone, and every follower's phone follows,
// each reading the stop aloud in its own language. Rooms live in memory for a few hours; nothing is stored.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { SITES } from "../lib/heritage.mjs";
import { fail } from "../lib/util.mjs";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", LIGHTS = ["day", "sunset", "night"];
const MAX_ROOMS = 300, MAX_FOLLOWERS = 200, IDLE = 4 * 3600e3;

export function createTours({ now = () => Date.now() } = {}) {
  const rooms = new Map(), sites = new Map(SITES.map((s) => [s.id, s]));
  const code = () => { for (;;) { const c = Array.from(randomBytes(6), (b) => LETTERS[b % LETTERS.length]).join(""); if (!rooms.has(c)) return c; } };
  const room = (c) => rooms.get(String(c ?? "").toUpperCase()) ?? (() => { throw fail(404, "Sayohat topilmadi yoki tugagan", "notfound"); })();
  const leader = (r, key) => {
    const a = Buffer.from(String(key ?? "")), b = Buffer.from(r.key);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw fail(403, "Faqat gid boshqaradi", "forbidden");
  };
  const send = (r, ev) => { const text = `data: ${JSON.stringify(ev)}\n\n`; for (const res of r.followers) { if (res.writableLength > 64e3) res.destroy(); else res.write(text); } };
  const view = (r) => ({ code: r.code, site: r.site, followers: r.followers.size, ...r.state });
  const close = (r) => { send(r, { t: "end" }); for (const res of r.followers) res.end(); rooms.delete(r.code); };
  const sweep = setInterval(() => { for (const r of rooms.values()) if (now() - r.last > IDLE) close(r); }, 60e3);
  sweep.unref?.();

  return {
    create(siteId) {
      if (!sites.has(siteId)) throw fail(404, "Topilmadi", "notfound");
      if (rooms.size >= MAX_ROOMS) throw fail(429, "Hozir juda ko‘p sayohat ochiq. Birozdan keyin urinib ko‘ring", "rate");
      const r = { code: code(), key: randomBytes(18).toString("base64url"), site: siteId, followers: new Set(), last: now(), state: { stop: 0, variant: "now", light: "day", playing: false, cam: null, seq: 0 } };
      rooms.set(r.code, r);
      return { code: r.code, key: r.key, ...view(r) };
    },
    get: (c) => view(room(c)),
    /** The guide moved: a stop, the time of the model, the light, the camera, play or pause. */
    update(c, { key, stop, variant, light, playing, cam } = {}) {
      const r = room(c), s = sites.get(r.site), st = r.state;
      leader(r, key);
      if (stop != null) { if (!Number.isInteger(stop) || stop < 0 || stop >= s.stops.length) throw fail(400, "Bekat noto‘g‘ri", "invalid"); st.stop = stop; }
      if (variant != null) { if (!["now", ...(s.variants ?? [])].includes(variant)) throw fail(400, "Noto‘g‘ri", "invalid"); st.variant = variant; }
      if (light != null) { if (!LIGHTS.includes(light)) throw fail(400, "Noto‘g‘ri", "invalid"); st.light = light; }
      if (playing != null) st.playing = Boolean(playing);
      if (cam != null) { if (!Array.isArray(cam) || cam.length !== 6 || !cam.every((x) => Number.isFinite(x) && Math.abs(x) < 5000)) throw fail(400, "Noto‘g‘ri", "invalid"); st.cam = cam.map((x) => Math.round(x * 100) / 100); }
      st.seq++;
      r.last = now();
      send(r, { t: "state", ...view(r) });
      return { followers: r.followers.size, seq: st.seq };
    },
    end(c, key) { const r = room(c); leader(r, key); close(r); return { ok: true }; },
    open(res, c) {
      const r = room(c);
      if (r.followers.size >= MAX_FOLLOWERS) throw fail(429, "Guruh to‘lgan", "rate");
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
      r.followers.add(res);
      res.write(`data: ${JSON.stringify({ t: "state", ...view(r) })}\n\n`);
      const ping = setInterval(() => res.write(": ping\n\n"), 25e3);
      ping.unref?.();
      res.on("close", () => { clearInterval(ping); r.followers.delete(res); });
    },
    count: () => rooms.size,
    stop: () => clearInterval(sweep),
  };
}
