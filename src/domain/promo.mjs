// The content studio. Texts for promo videos in the languages asked for, and the finished videos a provider puts on an
// offer. The videos themselves are made in the browser from the provider's own photos; see public/promo*.js.
import { promoTexts } from "../ai/promo.mjs";
import { LANGS } from "../lib/i18n.mjs";
import { CITIES, MAX_LINES, PROMO_KINDS } from "../lib/promo.mjs";
import { bad, fail, int, str } from "../lib/util.mjs";

export const PROMO_VIDEO_MAX = 30e6;

function brief(p = {}) {
  if (!PROMO_KINDS.includes(p.kind)) throw bad("Video turi noto‘g‘ri");
  const langs = [...new Set(Array.isArray(p.langs) ? p.langs : [])];
  if (!langs.length || langs.some((l) => !LANGS.includes(l))) throw bad("Kamida bitta tilni tanlang");
  const facts = Array.isArray(p.facts) ? p.facts.map((f) => String(f ?? "").replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 6).map((f) => f.slice(0, 160)) : [];
  return { kind: p.kind, langs, facts, name: str(p.name, "Nomi", 60), city: Object.hasOwn(CITIES, p.city) ? p.city : str(p.city, "Shahar", 40), lines: int(p.lines, "Suratlar soni", 0, MAX_LINES) };
}
/** Small previews only: enough for the AI to see what a photo shows. */
function thumbs(v) {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > MAX_LINES + 1) throw bad("Suratlar soni noto‘g‘ri");
  return v.map((s) => { if (typeof s !== "string" || s.length > 200_000 || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(s)) throw bad("Surat noto‘g‘ri"); return s; }); // "/9j/" is how every JPEG starts in base64
}

export function createPromo({ db, accounts, catalog, audit, events }) {
  return {
    /** Anyone, for the public demo: words only, no photos. `ai` is decided by the route's limits. */
    promoDemo: async (p, ai) => promoTexts(brief(p), { ai }),
    async promoWrite(credential, p, ai = true) {
      await accounts.authHost(credential);
      return promoTexts({ ...brief(p), images: thumbs(p.images) }, { ai });
    },
    /** Checked before a byte of the upload is read. */
    async promoCheck(credential, lid, lang) {
      const l = await catalog.ownListing(credential, lid);
      if (!LANGS.includes(lang)) throw bad("Til noto‘g‘ri");
      if (l.status === "draft") throw fail(409, "Avval taklifni e’lon qiling", "state");
      return l;
    },
    /** Puts a stored video on an offer, in place of the one in that language. Returns the file to delete, if any. */
    async promoPut(credential, lid, { lang, file, w, h, seconds }) {
      const l = await this.promoCheck(credential, lid, lang);
      const old = await db.one("SELECT file FROM promo_videos WHERE listing_id=? AND lang=?", l.id, lang);
      await db.run(`INSERT INTO promo_videos (listing_id,lang,file,w,h,seconds) VALUES (?,?,?,?,?,?)
        ON CONFLICT (listing_id,lang) DO UPDATE SET file=EXCLUDED.file, w=EXCLUDED.w, h=EXCLUDED.h, seconds=EXCLUDED.seconds, created_at=now()`,
        l.id, lang, file, int(w, "Eni", 100, 4000), int(h, "Bo‘yi", 100, 4000), int(seconds, "Davomiyligi", 1, 120));
      await audit(`host:${l.host_id}`, "promo.published", l.id);
      events.emit("listing", { listing: l.id });
      return old?.file ?? null;
    },
    async promoRemove(credential, lid, lang) {
      const l = await catalog.ownListing(credential, lid), old = await db.one("DELETE FROM promo_videos WHERE listing_id=? AND lang=? RETURNING file", l.id, String(lang ?? ""));
      if (old) events.emit("listing", { listing: l.id });
      return old?.file ?? null;
    },
  };
}
