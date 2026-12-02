// Where providers are, guides and tour companies, and paid advertising with a free trial.
// An advertisement is a provider's card on historic-site pages, in the guide directory and on the provider's page,
// always marked as advertising. Travellers contact an advertiser through the platform; contacts are hidden both ways.
import { translate } from "../ai/claude.mjs";
import { SITE_IDS, SITES } from "../lib/heritage.mjs";
import { LANGS, REGIONS } from "../lib/i18n.mjs";
import { DAY, addDays, ago, fail, id, lang, notFound, str, today } from "../lib/util.mjs";
import { cleanEmail } from "./mail.mjs";
import { scan } from "./trust.mjs";

/** Prices in so‘m. The trial is once per provider. */
export const AD_TRIAL_DAYS = 14;
export const AD_PLANS = {
  week: { days: 7, price: 39_000 },
  month: { days: 30, price: 119_000 },
  quarter: { days: 90, price: 299_000 },
  year: { days: 365, price: 990_000 },
};
export const TYPES = ["artisan", "guesthouse", "operator", "provider", "guide", "agency"];
export const UNITS = ["hour", "day", "person", "group", "tour"];
export const MAX_PROFILE_PHOTOS = 8;
/** "+998 90 123-45-67", "90 1234567" → "+998901234567". */
export function cleanPhone(v) {
  const d = String(v ?? "").replace(/[^\d]/g, "");
  const n = d.length === 9 ? `998${d}` : d;
  return /^998\d{9}$/.test(n) ? `+${n}` : null;
}
/** An office is a public place; a home is shown only as an area (about 1 km) until a guest books. */
const OFFICE = ["guide", "agency", "operator"];
const LIVE = "a.stopped_at IS NULL AND NOT a.paused AND a.until > now() AND h.suspended_at IS NULL";

const inUz = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && lat >= 37 && lat <= 46 && lng >= 55 && lng <= 74;
const list = (v, allowed, name, max) => {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > max || v.some((x) => !allowed.includes(x))) throw fail(400, `${name} noto‘g‘ri`, "invalid");
  return [...new Set(v)];
};
/** The place a visitor may see: exact for an office that chose it, otherwise only the area. */
export function publicPlace(h) {
  if (h.lat == null) return h.region ? { region: h.region, address: null, point: null, approx: true } : null;
  const exact = h.exact_public;
  return { region: h.region, address: exact ? h.address : null, point: exact ? [h.lat, h.lng] : [Math.round(h.lat * 100) / 100, Math.round(h.lng * 100) / 100], approx: !exact };
}

export function createAds({ db, events, accounts, config, audit, chats }) {
  const self = config.publicUrl ? new URL(config.publicUrl).host : null;
  const clean = (text, name, max) => {
    const s = scan(str(text, name, max), { self });
    if (s.found.size) throw fail(400, `${name}da telefon, havola yoki karta bo‘lmasin: mehmonlar siz bilan platforma orqali bog‘lanadi`, "contacts");
    return s.text;
  };
  const bump = (adId, col) => db.run(`INSERT INTO ad_daily (day, ad_id, ${col}) VALUES (?,?,1) ON CONFLICT (day, ad_id) DO UPDATE SET ${col} = ad_daily.${col} + 1`, today(), adId);
  const status = (a) => (!a ? "none" : a.stopped_at ? "stopped" : a.paused ? "paused" : a.until && new Date(a.until) > new Date() ? "live" : a.until ? "expired" : "draft");
  const card = (r, g) => {
    const text = r.i18n?.[g] ?? (g === "uz" ? { headline: r.headline, text: r.text } : null);
    return {
      id: r.id, host_id: r.host_id, name: r.name, type: r.type, avatar: r.avatar, verified: Boolean(r.verified_at), licence: Boolean(r.licence_checked_at), languages: r.languages, day_rate_uzs: r.day_rate_uzs,
      headline: text?.headline ?? r.headline, text: text?.text ?? r.text, original: !text, sites: r.sites, regions: r.regions, place: publicPlace(r), demo: r.demo,
      rating: r.reviews ? Math.round(r.rating * 10) / 10 : null, reviews: Number(r.reviews ?? 0),
    };
  };
  const SELECT = `SELECT a.*, h.name, h.type, h.avatar, h.verified_at, h.licence_checked_at, h.languages, h.day_rate_uzs, h.address, h.region, h.lat, h.lng, h.exact_public, h.demo,
      (SELECT AVG(v.rating) FROM reviews v JOIN listings l ON l.id=v.listing_id WHERE l.host_id=h.id AND v.hidden_at IS NULL) rating,
      (SELECT COUNT(*) FROM reviews v JOIN listings l ON l.id=v.listing_id WHERE l.host_id=h.id AND v.hidden_at IS NULL) reviews
    FROM ads a JOIN hosts h ON h.id=a.host_id`;

  const api = {
    // ---- the provider's place and work ---------------------------------------------------------
    /** The address, region and point on the map; whether visitors see the exact point. */
    async setPlace(credential, p = {}) {
      const h = await accounts.authHost(credential);
      const address = p.address ? str(p.address, "Manzil", 200) : null;
      if (p.region != null && !Object.hasOwn(REGIONS, p.region)) throw fail(400, "Viloyat noto‘g‘ri", "invalid");
      const point = p.point ?? null;
      if (point && !inUz(point.lat, point.lng)) throw fail(400, "Nuqta O‘zbekiston hududida bo‘lsin", "invalid");
      const exact = Boolean(p.exact_public) && OFFICE.includes(h.type);
      await db.run("UPDATE hosts SET address=?, region=?, lat=?, lng=?, exact_public=? WHERE id=?", address, p.region ?? null,
        point ? Math.round(point.lat * 1e5) / 1e5 : null, point ? Math.round(point.lng * 1e5) / 1e5 : null, exact, h.id);
      return { ok: true, exact_public: exact };
    },
    /** What kind of provider, a licence number, the sites and regions served, a price per day. */
    async setWork(credential, p = {}) {
      const h = await accounts.authHost(credential), out = {};
      if (p.type != null) { if (!TYPES.includes(p.type)) throw fail(400, "Turi noto‘g‘ri", "invalid"); out.type = p.type; }
      if ("licence_no" in p) {
        const no = p.licence_no ? str(p.licence_no, "Litsenziya raqami", 40).toUpperCase() : null;
        if (no && !/^[\p{L}\p{N}\-/ .№]{3,40}$/u.test(no)) throw fail(400, "Litsenziya raqami noto‘g‘ri", "invalid");
        out.licence_no = no;
      }
      if ("sites" in p) out.sites = JSON.stringify(list(p.sites, SITE_IDS, "Obidalar", SITE_IDS.length));
      if ("regions" in p) out.regions = JSON.stringify(list(p.regions, Object.keys(REGIONS), "Viloyatlar", 14));
      if ("day_rate_uzs" in p) {
        const n = p.day_rate_uzs == null || p.day_rate_uzs === "" ? null : Number(p.day_rate_uzs);
        if (n != null && !(Number.isInteger(n) && n >= 10_000 && n <= 100_000_000)) throw fail(400, "Narx 10 000 dan 100 000 000 so‘mgacha", "invalid");
        out.day_rate_uzs = n;
      }
      if ("experience_since" in p) {
        const y = p.experience_since == null || p.experience_since === "" ? null : Number(p.experience_since);
        if (y != null && !(Number.isInteger(y) && y >= 1950 && y <= new Date().getFullYear())) throw fail(400, "Yil noto‘g‘ri", "invalid");
        out.experience_since = y;
      }
      if ("services" in p) {
        if (!Array.isArray(p.services) || p.services.length > 10) throw fail(400, "Xizmatlar 10 tagacha", "invalid");
        out.services = JSON.stringify(p.services.map((x) => {
          const price = x?.price_uzs == null || x.price_uzs === "" ? null : Number(x.price_uzs);
          if (price != null && !(Number.isInteger(price) && price >= 1000 && price <= 100_000_000)) throw fail(400, "Narx 1 000 dan 100 000 000 so‘mgacha", "invalid");
          if (!UNITS.includes(x?.unit)) throw fail(400, "Birlik noto‘g‘ri", "invalid");
          return { name: clean(x.name, "Xizmat nomi", 80), price_uzs: price, unit: x.unit };
        }));
      }
      if ("phone" in p) { const ph = p.phone ? cleanPhone(p.phone) : null; if (p.phone && !ph) throw fail(400, "Telefon +998 XX XXX XX XX ko‘rinishida bo‘lsin", "invalid"); out.public_phone = ph; }
      if ("telegram" in p) {
        const tg = p.telegram ? String(p.telegram).trim().replace(/^(https?:\/\/)?(t\.me\/|telegram\.me\/)?@?/i, "") : null;
        if (tg && !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(tg)) throw fail(400, "Telegram nomi noto‘g‘ri", "invalid");
        out.telegram = tg;
      }
      if ("website" in p) {
        let w = p.website ? String(p.website).trim() : null;
        if (w) { try { const u = new URL(/^https?:\/\//i.test(w) ? w : `https://${w}`); if (u.protocol !== "https:" || !u.hostname.includes(".")) throw 0; w = u.href.slice(0, 200); } catch { throw fail(400, "Sayt manzili https:// bilan bo‘lsin", "invalid"); } }
        out.website = w;
      }
      if ("contacts_public" in p) out.contacts_public = Boolean(p.contacts_public);
      const keys = Object.keys(out);
      if (keys.length) await db.run(`UPDATE hosts SET ${keys.map((k) => `${k}=?`).join(", ")}${"licence_no" in out && out.licence_no !== h.licence_no ? ", licence_checked_at=NULL" : ""} WHERE id=?`, ...keys.map((k) => out[k]), h.id);
      if (out.type && !OFFICE.includes(out.type)) await db.run("UPDATE hosts SET exact_public=false WHERE id=?", h.id);
      return { ok: true };
    },
    /** For the cabinet: the place and work as saved. */
    async myPlace(credential) {
      const h = await db.one("SELECT type, address, region, lat, lng, exact_public, licence_no, licence_checked_at, sites, regions, day_rate_uzs, experience_since, services, photos, public_phone AS phone, telegram, website, contacts_public FROM hosts WHERE id=?", (await accounts.authHost(credential)).id);
      return { ...h, point: h.lat == null ? null : { lat: h.lat, lng: h.lng }, office: OFFICE.includes(h.type), licence_checked: Boolean(h.licence_checked_at) };
    },

    /** Up to eight photos of the work; the caller stores the file. Returns the list. */
    async addProfilePhoto(credential, file) {
      const h = await accounts.authHost(credential);
      return db.tx(async () => {
        const row = await db.one("SELECT photos FROM hosts WHERE id=? FOR UPDATE", h.id);
        if (row.photos.length >= MAX_PROFILE_PHOTOS) throw fail(400, `Ko‘pi bilan ${MAX_PROFILE_PHOTOS} ta rasm`, "invalid");
        const photos = [...row.photos, file];
        await db.run("UPDATE hosts SET photos=? WHERE id=?", JSON.stringify(photos), h.id);
        return { photos };
      });
    },
    async removeProfilePhoto(credential, file) {
      const h = await accounts.authHost(credential), row = await db.one("SELECT photos FROM hosts WHERE id=?", h.id);
      if (!row.photos.includes(file)) throw notFound("Rasm topilmadi");
      const photos = row.photos.filter((x) => x !== file);
      await db.run("UPDATE hosts SET photos=? WHERE id=?", JSON.stringify(photos), h.id);
      return { photos, removed: file };
    },

    // ---- profile numbers ------------------------------------------------------------------------------
    /** A visitor opened a profile (the route counts each visitor once per half hour). */
    async profileSeen(hostId) {
      const h = await db.one("SELECT id FROM hosts WHERE id=? AND suspended_at IS NULL", String(hostId ?? ""));
      if (h) await db.run("INSERT INTO profile_daily (day, host_id, views) VALUES (?,?,1) ON CONFLICT (day, host_id) DO UPDATE SET views = profile_daily.views + 1", today(), h.id);
      return { ok: true };
    },
    /** Phone, Telegram and website: only when the provider published them and advertises. Each opening is counted. */
    async revealContacts(hostId) {
      const h = await db.one(`SELECT h.id, h.public_phone AS phone, h.telegram, h.website FROM hosts h JOIN ads a ON a.host_id=h.id WHERE h.id=? AND h.contacts_public AND ${LIVE}`, String(hostId ?? ""));
      if (!h || !(h.phone || h.telegram || h.website)) throw notFound("Aloqa ma’lumotlari ochiq emas");
      await db.run("INSERT INTO profile_daily (day, host_id, reveals) VALUES (?,?,1) ON CONFLICT (day, host_id) DO UPDATE SET reveals = profile_daily.reveals + 1", today(), h.id);
      return { phone: h.phone, telegram: h.telegram, website: h.website };
    },
    /** For the provider: this period and the one before, and each day. */
    async profileStats(credential, days = 30) {
      const h = await accounts.authHost(credential), n = [7, 30, 90, 365].includes(days) ? days : 30;
      const one = async (from, to) => {
        const p = await db.one("SELECT COALESCE(SUM(views),0)::int views, COALESCE(SUM(reveals),0)::int reveals FROM profile_daily WHERE host_id=? AND day > ? AND day <= ?", h.id, from, to);
        const l = await db.one("SELECT COUNT(*)::int leads, COUNT(answered_at)::int answered FROM leads WHERE host_id=? AND (created_at AT TIME ZONE 'Asia/Tashkent')::date > ? AND (created_at AT TIME ZONE 'Asia/Tashkent')::date <= ?", h.id, from, to);
        const b = await db.one("SELECT COUNT(*)::int bookings, COALESCE(SUM(b.guests),0)::int guests, COALESCE(SUM(b.host_uzs),0)::bigint earned FROM bookings b JOIN listings x ON x.id=b.listing_id WHERE x.host_id=? AND b.status IN ('paid','confirmed') AND (b.created_at AT TIME ZONE 'Asia/Tashkent')::date > ? AND (b.created_at AT TIME ZONE 'Asia/Tashkent')::date <= ?", h.id, from, to);
        const a = await db.one("SELECT COALESCE(SUM(d.shown),0)::int shown, COALESCE(SUM(d.clicks),0)::int clicks FROM ad_daily d JOIN ads a ON a.id=d.ad_id WHERE a.host_id=? AND d.day > ? AND d.day <= ?", h.id, from, to);
        return { ...p, ...l, ...b, earned: Number(b.earned), ad_shown: a.shown, ad_clicks: a.clicks, contacts: p.reveals + l.leads };
      };
      const end = today(), start = addDays(end, -n), before = addDays(start, -n);
      const series = await db.all(`SELECT d::date::text AS day, COALESCE(p.views,0)::int views,
          COALESCE(p.reveals,0)::int + (SELECT COUNT(*) FROM leads WHERE host_id=? AND (created_at AT TIME ZONE 'Asia/Tashkent')::date=d::date)::int contacts,
          (SELECT COUNT(*) FROM bookings b JOIN listings x ON x.id=b.listing_id WHERE x.host_id=? AND b.status IN ('paid','confirmed') AND (b.created_at AT TIME ZONE 'Asia/Tashkent')::date=d::date)::int bookings
        FROM generate_series(?::date + 1, ?::date, interval '1 day') d LEFT JOIN profile_daily p ON p.host_id=? AND p.day=d::date ORDER BY 1`, h.id, h.id, start, end, h.id);
      return { days: n, now: await one(start, end), before: await one(before, start), series };
    },
    /** For the administrator: every provider with its numbers, the busiest first. */
    async adminProfiles(days = 30) {
      const n = [7, 30, 90, 365].includes(days) ? days : 30, since = addDays(today(), -n);
      const rows = await db.all(`SELECT h.id, h.name, h.type, h.region, h.demo, h.verified_at IS NOT NULL verified, h.licence_no, h.licence_checked_at IS NOT NULL licence, h.created_at,
          COALESCE((SELECT SUM(views) FROM profile_daily WHERE host_id=h.id AND day > ?),0)::int views,
          COALESCE((SELECT SUM(reveals) FROM profile_daily WHERE host_id=h.id AND day > ?),0)::int reveals,
          (SELECT COUNT(*) FROM leads WHERE host_id=h.id AND created_at::date > ?)::int leads,
          (SELECT COUNT(*) FROM bookings b JOIN listings x ON x.id=b.listing_id WHERE x.host_id=h.id AND b.status IN ('paid','confirmed') AND b.created_at::date > ?)::int bookings,
          (SELECT COALESCE(SUM(b.total_uzs),0) FROM bookings b JOIN listings x ON x.id=b.listing_id WHERE x.host_id=h.id AND b.status IN ('paid','confirmed') AND b.created_at::date > ?)::bigint gmv,
          (SELECT COALESCE(SUM(p.amount_uzs),0) FROM payments p JOIN ads a ON a.id=p.ref WHERE p.kind='ad' AND a.host_id=h.id AND p.paid_at IS NOT NULL AND p.paid_at::date > ?)::bigint ad_paid,
          (SELECT CASE WHEN a.stopped_at IS NOT NULL THEN 'stopped' WHEN a.paused THEN 'paused' WHEN a.until > now() THEN 'live' WHEN a.until IS NOT NULL THEN 'expired' ELSE 'draft' END FROM ads a WHERE a.host_id=h.id) ad
        FROM hosts h ORDER BY views DESC, bookings DESC, h.created_at DESC LIMIT 500`, since, since, since, since, since, since);
      const list = rows.map((r) => ({ ...r, gmv: Number(r.gmv), ad_paid: Number(r.ad_paid) }));
      const sum = (k) => list.reduce((s, r) => s + r[k], 0);
      const total = { providers: list.length, views: sum("views"), reveals: sum("reveals"), leads: sum("leads"), bookings: sum("bookings"), gmv: sum("gmv"), ad_paid: sum("ad_paid"), advertising: list.filter((r) => r.ad === "live").length };
      const byType = Object.values(list.reduce((m, r) => { const x = (m[r.type] ??= { type: r.type, providers: 0, views: 0, contacts: 0, bookings: 0 }); x.providers++; x.views += r.views; x.contacts += r.reveals + r.leads; x.bookings += r.bookings; return m; }, {}));
      return { days: n, since, total, byType, rows: list };
    },

    // ---- the advertiser ---------------------------------------------------------------------------
    async myAd(credential) {
      const h = await accounts.authHost(credential), a = await db.one("SELECT * FROM ads WHERE host_id=?", h.id);
      const stats = a ? await db.one("SELECT COALESCE(SUM(shown),0)::int shown, COALESCE(SUM(clicks),0)::int clicks, COALESCE(SUM(leads),0)::int leads FROM ad_daily WHERE ad_id=? AND day > ?", a.id, ago(30 * DAY).slice(0, 10)) : null;
      const host = await db.one("SELECT ad_trial_at, suspended_at FROM hosts WHERE id=?", h.id);
      return { ad: a, status: status(a), trial: { days: AD_TRIAL_DAYS, available: !host.ad_trial_at }, plans: AD_PLANS, stats };
    },
    /** Creates or changes the advertisement. Contacts are refused; the text is translated for travellers when AI is on. */
    async saveAd(credential, p = {}) {
      const h = await accounts.authHost(credential);
      const headline = clean(p.headline, "Sarlavha", 70), text = clean(p.text, "Matn", 400);
      if (headline.length < 3 || text.length < 10) throw fail(400, "Sarlavha va matnni to‘liqroq yozing", "invalid");
      const sites = list(p.sites, SITE_IDS, "Obidalar", SITE_IDS.length), regions = list(p.regions, Object.keys(REGIONS), "Viloyatlar", 14);
      if (!sites.length && !regions.length) throw fail(400, "Kamida bitta viloyat yoki obidani tanlang: reklama qayerda chiqishini bildiradi", "invalid");
      const i18n = {};
      for (const g of LANGS.filter((x) => x !== "uz")) {
        const [a, b] = await Promise.all([translate({ text: headline, from: "uz", to: g }), translate({ text, from: "uz", to: g })]);
        if (a.engine === "claude" && b.engine === "claude") i18n[g] = { headline: a.translated, text: b.translated };
      }
      const old = await db.one("SELECT id FROM ads WHERE host_id=?", h.id), adId = old?.id ?? id("ad_");
      await db.run(`INSERT INTO ads (id, host_id, headline, text, i18n, sites, regions) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT (host_id) DO UPDATE SET headline=EXCLUDED.headline, text=EXCLUDED.text, i18n=EXCLUDED.i18n, sites=EXCLUDED.sites, regions=EXCLUDED.regions, updated_at=now()`,
        adId, h.id, headline, text, JSON.stringify(i18n), JSON.stringify(sites), JSON.stringify(regions));
      return api.myAd(credential);
    },
    async pauseAd(credential, paused) {
      const h = await accounts.authHost(credential);
      const r = await db.run("UPDATE ads SET paused=?, updated_at=now() WHERE host_id=?", Boolean(paused), h.id);
      if (!r.changes) throw notFound("Reklama topilmadi");
      return api.myAd(credential);
    },
    /** Fourteen free days, once per provider, for an advertisement that exists. */
    async startTrial(credential) {
      const h = await accounts.authHost(credential);
      return db.tx(async () => {
        const host = await db.one("SELECT ad_trial_at FROM hosts WHERE id=? FOR UPDATE", h.id);
        if (host.ad_trial_at) throw fail(409, "Bepul sinov muddati allaqachon ishlatilgan", "state");
        const r = await db.run("UPDATE ads SET until = GREATEST(now(), COALESCE(until, now())) + make_interval(days => ?), updated_at=now() WHERE host_id=? AND stopped_at IS NULL", AD_TRIAL_DAYS, h.id);
        if (!r.changes) throw fail(409, "Avval reklama matnini saqlang", "state");
        await db.run("UPDATE hosts SET ad_trial_at=now() WHERE id=?", h.id);
        await audit(h.id, "ad_trial", h.id);
        return api.myAd(credential);
      });
    },
    /** For payments: what a period costs and which advertisement it extends. */
    async adQuote(credential, period) {
      const h = await accounts.authHost(credential), plan = AD_PLANS[period];
      if (!plan) throw fail(400, "Muddat noto‘g‘ri", "invalid");
      const a = await db.one("SELECT id, stopped_at FROM ads WHERE host_id=?", h.id);
      if (!a) throw fail(409, "Avval reklama matnini saqlang", "state");
      if (a.stopped_at) throw fail(409, "Reklama ma’mur tomonidan to‘xtatilgan", "state");
      return { adId: a.id, amount: plan.price, days: plan.days };
    },
    /** Called once a payment for an advertisement arrived: the paid days are added to what is left. */
    activateAd: (adId, period) => db.run("UPDATE ads SET until = GREATEST(now(), COALESCE(until, now())) + make_interval(days => ?), reminded_until=NULL, updated_at=now() WHERE id=?", AD_PLANS[period]?.days ?? 0, adId),

    // ---- travellers ---------------------------------------------------------------------------------
    /** Live advertisements for a historic site or a region: those naming the site first, then a fair daily rotation. */
    async ads({ site, region, type, language, lang: g, limit = 12 } = {}) {
      const s = site ? SITES.find((x) => x.id === site) : null;
      if (site && !s) throw notFound("Topilmadi");
      const where = [LIVE], args = [];
      const reg = s?.region ?? (region && Object.hasOwn(REGIONS, region) ? region : null);
      if (s) { where.push("(a.sites @> ?::jsonb OR a.regions @> ?::jsonb)"); args.push(JSON.stringify([s.id]), JSON.stringify([s.region])); }
      else if (reg) { where.push("(a.regions @> ?::jsonb OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(a.sites) x WHERE x = ANY(?::text[])))"); args.push(JSON.stringify([reg]), SITES.filter((x) => x.region === reg).map((x) => x.id)); }
      if (type && TYPES.includes(type)) { where.push("h.type=?"); args.push(type); }
      if (language && LANGS.includes(language)) { where.push("h.languages @> ?::jsonb"); args.push(JSON.stringify([language])); }
      const rows = await db.all(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY ${s ? "(a.sites @> ?::jsonb) DESC, " : ""}md5(a.id || ?) LIMIT ?`, ...args, ...(s ? [JSON.stringify([s.id])] : []), today(), Math.min(30, Math.max(1, limit)));
      return rows.map((r) => card(r, lang(g)));
    },
    /** The advertisement of one provider, if live: shown on the provider's page and lets travellers write. */
    async adOf(hostId, g) {
      const r = await db.one(`${SELECT} WHERE a.host_id=? AND ${LIVE}`, String(hostId ?? ""));
      return r ? card(r, lang(g)) : null;
    },
    /** shown, clicks or leads, once per visitor and half hour (the route decides). */
    async adCount(adId, kind) {
      if (!["shown", "clicks"].includes(kind)) throw fail(400, "Noto‘g‘ri", "invalid");
      const a = await db.one(`SELECT a.id FROM ads a JOIN hosts h ON h.id=a.host_id WHERE a.id=? AND ${LIVE}`, String(adId ?? ""));
      if (a) await bump(a.id, kind);
      return { ok: true };
    },
    /** A traveller writes to an advertiser. Only while the advertisement is live; contacts are hidden. */
    async askLead(hostId, p = {}) {
      const r = await db.one(`SELECT a.id, a.host_id FROM ads a JOIN hosts h ON h.id=a.host_id WHERE a.host_id=? AND ${LIVE}`, String(hostId ?? ""));
      if (!r) throw notFound("Bu provayderga hozir yozib bo‘lmaydi");
      const email = cleanEmail(p.email);
      if (!email) throw fail(400, "Email kerak", "email");
      const g = lang(p.lang), said = scan(str(p.text, "Xabar", 800), { self });
      const date = p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && p.date >= today() ? p.date : null;
      const guests = p.guests == null || p.guests === "" ? null : Number(p.guests);
      if (guests != null && !(Number.isInteger(guests) && guests >= 1 && guests <= 300)) throw fail(400, "Kishilar soni noto‘g‘ri", "invalid");
      const site = SITE_IDS.includes(p.site) ? p.site : null;
      const t = await translate({ text: said.text, from: g, to: "uz" }), lid = id("ld_");
      // The request opens (or continues) a conversation, so the provider answers in the chat, in their own language.
      const chat = await chats.startChat(r.host_id, { ...p, email, lang: g, text: p.text, date, guests, site });
      await db.run("INSERT INTO leads (id,host_id,name,email,lang,date,guests,site_id,text,translated,flags,conversation_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", lid, r.host_id, str(p.name, "Ism", 80), email, g, date, guests, site, said.text, t.translated, [...said.found], chat.id);
      await bump(r.id, "leads");
      events.emit("host", { hostId: r.host_id, type: "lead", id: lid });
      return { ok: true, token: chat.token };
    },
    /** For the provider: requests of the last 90 days, unanswered first; never the traveller's address. */
    async leads(credential) {
      const h = await accounts.authHost(credential);
      return db.all("SELECT id, name, lang, date, guests, site_id, text, translated, flags, answer, answered_at, created_at FROM leads WHERE host_id=? AND created_at > ? ORDER BY answered_at IS NOT NULL, created_at DESC LIMIT 100", h.id, ago(90 * DAY));
    },
    async answerLead(credential, leadId, text) {
      const h = await accounts.authHost(credential), l = await db.one("SELECT * FROM leads WHERE id=?", String(leadId ?? ""));
      if (!l || l.host_id !== h.id) throw notFound("So‘rov topilmadi");
      const said = scan(str(text, "Javob", 1000), { self }), t = await translate({ text: said.text, from: "uz", to: l.lang });
      await db.run("UPDATE leads SET answer=?, answer_translated=?, answered_at=now() WHERE id=?", said.text, t.translated, l.id);
      events.emit("leadAnswer", { id: l.id });
      return { ok: true };
    },
    leadById: (lid) => db.one("SELECT l.*, h.name host_name FROM leads l JOIN hosts h ON h.id=l.host_id WHERE l.id=?", lid),
    unansweredLeads: async (hostId) => (await db.one("SELECT COUNT(*)::int n FROM leads WHERE host_id=? AND answered_at IS NULL AND created_at > ?", hostId, ago(90 * DAY))).n,

    // ---- the administrator --------------------------------------------------------------------------
    async adminAds() {
      const rows = await db.all(`SELECT a.id, a.host_id, a.headline, a.text, a.sites, a.regions, a.paused, a.until, a.stopped_at, a.stop_reason, a.created_at, h.name, h.type, h.licence_no, h.licence_checked_at, h.demo,
          (SELECT COALESCE(SUM(shown),0)::int FROM ad_daily d WHERE d.ad_id=a.id AND d.day > ?) shown, (SELECT COALESCE(SUM(leads),0)::int FROM ad_daily d WHERE d.ad_id=a.id AND d.day > ?) leads
        FROM ads a JOIN hosts h ON h.id=a.host_id ORDER BY a.stopped_at IS NOT NULL, a.until DESC NULLS LAST LIMIT 300`, ago(30 * DAY).slice(0, 10), ago(30 * DAY).slice(0, 10));
      return rows.map((r) => ({ ...r, status: status(r) }));
    },
    async adminStopAd(adId, reason) {
      const why = reason ? str(reason, "Sabab", 200) : null;
      const r = await db.run("UPDATE ads SET stopped_at = CASE WHEN ? THEN now() ELSE NULL END, stop_reason=?, updated_at=now() WHERE id=?", Boolean(why), why, String(adId ?? ""));
      if (!r.changes) throw notFound("Reklama topilmadi");
      await audit("admin", why ? "ad_stop" : "ad_resume", adId);
      return { ok: true };
    },
    async adminLicence(hostId, ok) {
      const r = await db.run("UPDATE hosts SET licence_checked_at = CASE WHEN ? THEN now() ELSE NULL END WHERE id=? AND licence_no IS NOT NULL", Boolean(ok), String(hostId ?? ""));
      if (!r.changes) throw notFound("Litsenziya raqami yo‘q");
      await audit("admin", ok ? "licence_ok" : "licence_off", hostId);
      return { ok: true };
    },
    /** Advertisements ending within three days that have not been reminded for this end date. */
    async adsEnding() {
      return db.all(`UPDATE ads a SET reminded_until=a.until FROM hosts h WHERE h.id=a.host_id AND a.stopped_at IS NULL AND a.until BETWEEN now() AND now() + interval '3 days'
        AND (a.reminded_until IS DISTINCT FROM a.until) AND h.email IS NOT NULL RETURNING a.id, a.until, h.email, h.name`);
    },
  };
  return api;
}
