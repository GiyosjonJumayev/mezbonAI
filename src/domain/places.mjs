// Places to visit: the list with filters, one place with its nearest neighbours, texts in every language,
// and what the administration adds: edits, new places, uploaded photos. Each place counts its visitors.
// Uzbek, English and Russian are written by hand; other languages are translated by AI in small batches, once, and kept.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { aiEnabled, ask as askAi, errText } from "../ai/claude.mjs";
import { PLACES, PLACE_KINDS } from "../lib/places.mjs";
import { SITES } from "../lib/heritage.mjs";
import { LANGS, LANG_NAMES, REGIONS } from "../lib/i18n.mjs";
import { fail, today } from "../lib/util.mjs";

const HAND = ["uz", "en", "ru"];
const MAX_PHOTOS = 12;
const Text = z.object({ id: z.string(), name: z.string(), city: z.string(), about: z.string(), address: z.string(), years: z.string() });
const Batch = z.object({ places: z.array(Text) });
const km = ([a, b], [c, d]) => { const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

/** What the administration may save for a place. Texts are written in all three hand languages. */
const Lang = z.object({
  name: z.string().trim().min(2).max(120), city: z.string().trim().min(1).max(80), about: z.string().trim().min(10).max(1200),
  address: z.string().trim().min(2).max(200), years: z.string().trim().max(60).optional().default(""),
});
const PlaceInput = z.object({
  region: z.enum(Object.keys(REGIONS)), kind: z.enum(PLACE_KINDS),
  geo: z.tuple([z.number().gt(37).lt(45.6), z.number().gt(55.9).lt(73.2)]),
  i18n: z.object({ uz: Lang, en: Lang, ru: Lang }),
});
const bad = (e) => fail(400, `Ma’lumot to‘liq emas: ${e.issues.map((i) => i.path.join(".")).join(", ")}`, "invalid");

export function createPlaces({ db, audit = async () => {}, ai = { enabled: aiEnabled, ask: askAi } }) {
  const builtIn = new Map(PLACES.map((p) => [p.id, p]));
  const sites = new Set(SITES.map((s) => s.id));
  const pickLang = (lang) => (LANGS.includes(lang) ? lang : "en");
  const running = new Map();

  // ---- the merged guide: built-in places, the administration's edits and new places, uploaded photos ----
  let cache = null;
  const forget = () => { cache = null; };
  async function load() {
    if (cache) return cache;
    const [rows, photos, seen] = await Promise.all([
      db.all("SELECT id, custom, hidden, data FROM place_admin"),
      db.all("SELECT id, place_id, file, credit FROM place_photos ORDER BY position, created_at"),
      db.all("SELECT place_id, SUM(visitors)::int total, SUM(visitors) FILTER (WHERE day >= ?::date - 29)::int last30 FROM place_daily GROUP BY place_id", today()),
    ]);
    const edits = new Map(rows.map((r) => [r.id, r]));
    const uploads = new Map();
    for (const p of photos) (uploads.get(p.place_id) ?? uploads.set(p.place_id, []).get(p.place_id)).push({ id: p.id, file: p.file, credit: p.credit });
    const visits = new Map(seen.map((v) => [v.place_id, { total: v.total ?? 0, month: v.last30 ?? 0 }]));
    const merge = (base, row) => {
      const d = row?.data ?? {};
      const i18n = Object.fromEntries(HAND.map((l) => [l, { ...base?.i18n?.[l], ...d.i18n?.[l] }]));
      return {
        id: base?.id ?? row.id, custom: Boolean(row?.custom), hidden: Boolean(row?.hidden), edited: Boolean(row && !row.custom),
        region: d.region ?? base.region, kind: d.kind ?? base.kind, geo: d.geo ?? base.geo, site: base?.site ?? null,
        commons: base?.photo && !d.commonsHidden ? base.photo : null, commonsFile: base?.photo ?? null,
        uploads: uploads.get(base?.id ?? row.id) ?? [], visits: visits.get(base?.id ?? row.id) ?? { total: 0, month: 0 }, i18n,
      };
    };
    const all = [...PLACES.map((p) => merge(p, edits.get(p.id))), ...rows.filter((r) => r.custom).map((r) => merge(null, r))];
    cache = { all, byId: new Map(all.map((p) => [p.id, p])) };
    return cache;
  }
  const shown = async () => (await load()).all.filter((p) => !p.hidden);
  async function one(id, { hidden = false } = {}) {
    const p = (await load()).byId.get(id);
    if (!p || (p.hidden && !hidden)) throw fail(404, "Topilmadi", "notfound");
    return p;
  }

  /** Translates every place still missing in a language, ten at a time. One run per language at once. */
  function translateAll(lang, missing) {
    if (!running.has(lang)) {
      running.set(lang, (async () => {
        for (let i = 0; i < missing.length; i += 10) {
          const part = missing.slice(i, i + 10).map((p) => ({ id: p.id, ...p.i18n.en, years: p.i18n.en.years ?? "" }));
          try {
            const out = await ai.ask(Batch, `Translate short texts about places to visit in Uzbekistan into ${LANG_NAMES[lang]}. Natural, native phrasing for a travel guide; keep every fact, number, date and proper name; write place and street names as travellers in that language know them. Keep each id unchanged. Return JSON only.`, JSON.stringify({ places: part }));
            for (const t of out.places) if (part.some((p) => p.id === t.id)) {
              const { id, ...data } = t;
              await db.run("INSERT INTO place_i18n (place_id, lang, data) VALUES (?,?,?) ON CONFLICT DO NOTHING", id, lang, JSON.stringify(data));
            }
          } catch (e) { console.error("[ai] places:", errText(e)); return; }
        }
      })().finally(() => running.delete(lang)));
    }
    return running.get(lang);
  }

  /** Texts for many places in one language: hand-written, kept translations, or English while AI translates. */
  async function textsFor(list, lang) {
    if (HAND.includes(lang)) return { texts: new Map(list.map((p) => [p.id, { ...p.i18n[lang], lang }])), translating: false };
    const rows = await db.all("SELECT place_id, data FROM place_i18n WHERE lang=?", lang);
    const kept = new Map(rows.map((r) => [r.place_id, r.data]));
    const missing = list.filter((p) => !kept.has(p.id));
    const translating = missing.length > 0 && ai.enabled();
    if (translating) translateAll(lang, (await shown()).filter((p) => !kept.has(p.id)));
    return { texts: new Map(list.map((p) => [p.id, kept.has(p.id) ? { ...kept.get(p.id), lang } : { ...p.i18n.en, lang: "en" }])), translating };
  }

  /** The photos a page shows, first one is the cover: uploads in their order, then the Wikimedia photo. */
  const photosOf = (p) => [...p.uploads.map((u) => ({ file: u.file, credit: u.credit ?? null })), ...(p.commons ? [{ commons: true }] : [])];
  const shape = (p, x) => ({ id: p.id, region: p.region, kind: p.kind, geo: p.geo, years: x.years || null, photos: photosOf(p), visitors: p.visits.total, tour: p.site && sites.has(p.site) ? p.site : null, name: x.name, city: x.city, about: x.about, address: x.address, lang: x.lang });
  const named = async (id) => (await load()).byId.get(id)?.i18n.uz.name ?? id;

  return {
    /** All places, or those of one region and kind, in a language. */
    async placesList(lang, { region, kind } = {}) {
      lang = pickLang(lang);
      if (kind && !PLACE_KINDS.includes(kind)) throw fail(400, "Noto‘g‘ri tur", "invalid");
      const list = (await shown()).filter((p) => (!region || p.region === region) && (!kind || p.kind === kind));
      const { texts, translating } = await textsFor(list, lang);
      return { kinds: PLACE_KINDS, translating, places: list.map((p) => shape(p, texts.get(p.id))) };
    },
    /** One place, with the four nearest others. */
    async placeDetail(id, lang) {
      const p = await one(id);
      lang = pickLang(lang);
      const near = (await shown()).filter((x) => x !== p).map((x) => ({ x, d: km(p.geo, x.geo) })).sort((a, b) => a.d - b.d).slice(0, 4);
      const { texts, translating } = await textsFor([p, ...near.map((n) => n.x)], lang);
      return { ...shape(p, texts.get(p.id)), visitorsMonth: p.visits.month, translating, nearby: near.map(({ x, d }) => ({ ...shape(x, texts.get(x.id)), km: Math.round(d * 10) / 10 })) };
    },
    /** One more visitor to a place's page; the route counts each visitor once a day. */
    async placeSeen(id) {
      await one(id);
      await db.run("INSERT INTO place_daily (day, place_id, visitors) VALUES (?,?,1) ON CONFLICT (day, place_id) DO UPDATE SET visitors = place_daily.visitors + 1", today(), id);
      const p = (await load()).byId.get(id);
      p.visits.total++; p.visits.month++; // the cached guide stays right without a reload
      return { ok: true };
    },
    placeTranslation: async (lang) => translateAll(pickLang(lang), await shown()), // for tests and warm-up

    // ---- administration -------------------------------------------------------------------------------
    /** Every place with what the administration needs to see: photos, visitors, edits, hidden ones. */
    async adminPlaces() {
      return (await load()).all.map((p) => ({ id: p.id, name: p.i18n.uz.name, city: p.i18n.uz.city, region: p.region, kind: p.kind, custom: p.custom, edited: p.edited, hidden: p.hidden,
        photos: p.uploads.length + (p.commons ? 1 : 0), cover: photosOf(p)[0] ?? null, visitors: p.visits.total, visitorsMonth: p.visits.month }));
    },
    /** One place with all three hand-written languages and its photos, ready to edit. */
    async adminPlace(id) {
      const p = await one(id, { hidden: true });
      return { id: p.id, custom: p.custom, edited: p.edited, hidden: p.hidden, region: p.region, kind: p.kind, geo: p.geo, i18n: p.i18n,
        uploads: p.uploads, commonsFile: p.commonsFile, commonsHidden: Boolean(p.commonsFile && !p.commons), visitors: p.visits.total, visitorsMonth: p.visits.month };
    },
    /** A new place (id null) or new texts, kind, region or position for an existing one. */
    async savePlace(id, body) {
      const r = PlaceInput.safeParse(body);
      if (!r.success) throw bad(r.error);
      const d = r.data;
      if (!id) {
        id = "c" + randomBytes(6).toString("hex");
        await db.run("INSERT INTO place_admin (id, custom, data) VALUES (?, true, ?)", id, JSON.stringify(d));
        await audit("admin", "place_added", id);
      } else {
        const p = await one(id, { hidden: true });
        const row = await db.one("SELECT data FROM place_admin WHERE id=?", id);
        const data = { ...(row?.data ?? {}), ...d };
        await db.run("INSERT INTO place_admin (id, custom, data) VALUES (?,?,?) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()", id, p.custom, JSON.stringify(data));
        await audit("admin", "place_edited", id);
      }
      await db.run("DELETE FROM place_i18n WHERE place_id=?", id); // translated again from the new English
      forget();
      return this.adminPlace(id);
    },
    /** Takes a place off the guide or puts it back; nothing is deleted. */
    async hidePlace(id, on) {
      const p = await one(id, { hidden: true });
      await db.run("INSERT INTO place_admin (id, custom, hidden) VALUES (?,?,?) ON CONFLICT (id) DO UPDATE SET hidden=EXCLUDED.hidden, updated_at=now()", id, p.custom, Boolean(on));
      await audit("admin", on ? "place_hidden" : "place_shown", id);
      forget();
      return this.adminPlace(id);
    },
    async addPlacePhoto(id, file, credit) {
      const p = await one(id, { hidden: true });
      if (p.uploads.length >= MAX_PHOTOS) throw fail(400, `Bitta joyga ${MAX_PHOTOS} tagacha rasm`, "limit");
      const text = typeof credit === "string" && credit.trim() ? credit.trim().slice(0, 120) : null;
      const top = await db.one("SELECT COALESCE(MAX(position), 0)::int + 1 n FROM place_photos WHERE place_id=?", id);
      await db.run("INSERT INTO place_photos (id, place_id, file, credit, position) VALUES (?,?,?,?,?)", "ph" + randomBytes(6).toString("hex"), id, file, text, top.n);
      await audit("admin", "place_photo_added", `${id} ${await named(id)}`);
      forget();
      return this.adminPlace(id);
    },
    /** Removes an uploaded photo; returns the file so the caller deletes it from disk. */
    async removePlacePhoto(id, photoId) {
      const row = await db.one("DELETE FROM place_photos WHERE id=? AND place_id=? RETURNING file", photoId, id);
      if (!row) throw fail(404, "Rasm topilmadi", "notfound");
      await audit("admin", "place_photo_removed", id);
      forget();
      return { place: await this.adminPlace(id), removed: row.file };
    },
    /** Makes an uploaded photo the cover. */
    async coverPlacePhoto(id, photoId) {
      const row = await db.one("UPDATE place_photos SET position = (SELECT COALESCE(MIN(position), 0) - 1 FROM place_photos WHERE place_id=?) WHERE id=? AND place_id=? RETURNING id", id, photoId, id);
      if (!row) throw fail(404, "Rasm topilmadi", "notfound");
      forget();
      return this.adminPlace(id);
    },
    /** Hides the Wikimedia photo of a built-in place (to replace it with uploads) or shows it again. */
    async setCommonsHidden(id, hidden) {
      const p = await one(id, { hidden: true });
      if (!p.commonsFile) throw fail(400, "Bu joyda Wikimedia rasmi yo‘q", "invalid");
      const row = await db.one("SELECT data FROM place_admin WHERE id=?", id);
      const data = { ...(row?.data ?? {}), commonsHidden: Boolean(hidden) };
      await db.run("INSERT INTO place_admin (id, custom, data) VALUES (?, false, ?) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()", id, JSON.stringify(data));
      forget();
      return this.adminPlace(id);
    },
  };
}
