// The administrator's console: automatic verification of providers, and activities ("yo‘nalishlar") added without a release.
import { CATEGORIES, LANGS } from "../lib/i18n.mjs";
import { fail, notFound } from "../lib/util.mjs";

/** The activities that ship with the code; the rest live in the database. */
const BUILT_IN = new Set(Object.keys(CATEGORIES));

/**
 * Automatic verification is off by default: the verified mark lets money flow to a provider, so every rule is a reason to trust them.
 * When on, a provider who meets every rule that is switched on is verified within minutes; an administrator can still take it back,
 * and a provider an administrator said no to is never verified automatically again.
 */
export const AUTO_RULES = {
  email: "Email tasdiqlangan",
  phone: "Telefon kiritilgan",
  passkey: "Passkey bor",
  listing: "Kamida bitta taklif sotuvda",
  clean: "Ochiq firibgarlik shikoyati va 30 kunda shubhali xabar yo‘q",
};
const AUTO_DEFAULT = { on: false, email: true, phone: true, passkey: true, listing: true, clean: true, min_hours: 24 };

/** Who the rules would verify now. Takes min_hours as its one parameter. */
const autoWhere = (v) => [
  "h.verified_at IS NULL", "h.suspended_at IS NULL", "NOT h.demo", "NOT h.stage", "h.verified_by IS DISTINCT FROM 'denied'",
  "h.created_at < now() - make_interval(hours => ?::int)",
  v.email && "h.email IS NOT NULL",
  v.phone && "h.phone IS NOT NULL",
  v.passkey && "EXISTS (SELECT 1 FROM passkeys WHERE host_id=h.id)",
  v.listing && "EXISTS (SELECT 1 FROM listings WHERE host_id=h.id AND status='published')",
  v.clean && "NOT EXISTS (SELECT 1 FROM reports r JOIN listings l ON l.id=r.listing_id WHERE l.host_id=h.id AND r.resolved_at IS NULL AND r.reason IN ('scam','unsafe') AND r.reporter<>'host')",
  v.clean && "NOT EXISTS (SELECT 1 FROM messages m JOIN bookings b ON b.id=m.booking_id JOIN listings l ON l.id=b.listing_id WHERE l.host_id=h.id AND m.sender='host' AND m.flags <> '{}' AND m.created_at > now() - interval '30 days')",
].filter(Boolean).join(" AND ");

const clean = (s) => (typeof s === "string" ? s.normalize("NFKC").replace(/[\u0000-\u001f​-‏‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ").trim() : "");

export function createConsole({ db, audit, events, admin }) {
  const hostChanged = async (hid) => { for (const l of await db.all("SELECT id FROM listings WHERE host_id=? AND status<>'draft'", hid)) events.emit("listing", { listing: l.id }); };
  const api = {
    // ---- verification -----------------------------------------------------------------------------
    /** The queue: providers not yet verified, with what speaks for and against them. */
    async verifyQueue(state = "waiting") {
      const where = { waiting: "h.verified_at IS NULL AND h.suspended_at IS NULL", verified: "h.verified_at IS NOT NULL", suspended: "h.suspended_at IS NOT NULL", all: "true" }[state];
      if (!where) throw fail(400, "Holat noto‘g‘ri");
      return (await db.all(`SELECT h.id, h.name, h.type, h.created_at, h.verified_at, h.verified_by, h.suspended_at,
          h.email IS NOT NULL email, h.phone IS NOT NULL phone, h.bank_account IS NOT NULL bank,
          (SELECT COUNT(*) FROM passkeys WHERE host_id=h.id) passkeys,
          (SELECT COUNT(*) FROM listings WHERE host_id=h.id AND status='published') listings,
          (SELECT string_agg(DISTINCT region, ',') FROM listings WHERE host_id=h.id) regions,
          (SELECT string_agg(DISTINCT cert_no, ', ') FROM listings WHERE host_id=h.id) certificates,
          (SELECT COUNT(*) FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE l.host_id=h.id AND b.status='confirmed') confirmed,
          (SELECT COUNT(*) FROM reports r JOIN listings l ON l.id=r.listing_id WHERE l.host_id=h.id AND r.resolved_at IS NULL AND r.reporter<>'host') reports,
          (SELECT COUNT(*) FROM messages m JOIN bookings b ON b.id=m.booking_id JOIN listings l ON l.id=b.listing_id WHERE l.host_id=h.id AND m.sender='host' AND m.flags <> '{}' AND m.created_at > now() - interval '30 days') flagged
        FROM hosts h WHERE ${where} AND NOT h.demo AND NOT h.stage ORDER BY h.created_at DESC LIMIT 200`))
        .map((h) => ({ ...h, passkeys: Number(h.passkeys), listings: Number(h.listings), confirmed: Number(h.confirmed), reports: Number(h.reports), flagged: Number(h.flagged) }));
    },
    /** Verifies (or un-verifies) several providers in one step, all or nothing. */
    async verifyMany(ids, on = true) {
      if (!Array.isArray(ids) || !ids.length || ids.length > 200) throw fail(400, "1–200 ta mezbon tanlang");
      await db.tx(async () => { for (const hid of ids) await admin.verifyHost(String(hid), on); });
      return { ok: true, count: ids.length };
    },
    async autoVerifySettings() {
      const row = await db.one("SELECT v FROM settings WHERE k='auto_verify'");
      const v = { ...AUTO_DEFAULT, ...(row ? JSON.parse(row.v) : {}) };
      return { ...v, rules: AUTO_RULES, waiting: Number((await db.one(`SELECT COUNT(*) n FROM hosts h WHERE ${autoWhere(v)}`, v.min_hours)).n) };
    },
    async setAutoVerify(body = {}) {
      const before = await api.autoVerifySettings(), v = { on: Boolean(body.on ?? before.on) };
      for (const k of Object.keys(AUTO_RULES)) v[k] = Boolean(body[k] ?? before[k]);
      v.min_hours = body.min_hours ?? before.min_hours;
      if (!Number.isInteger(v.min_hours) || v.min_hours < 0 || v.min_hours > 720) throw fail(400, "Kutish vaqti 0–720 soat bo‘lsin");
      if (v.on && !Object.keys(AUTO_RULES).some((k) => v[k])) throw fail(400, "Kamida bitta qoida yoqilgan bo‘lsin: aks holda har kim tekshirilgan bo‘lib qoladi");
      await db.run("INSERT INTO settings (k,v) VALUES ('auto_verify',?) ON CONFLICT (k) DO UPDATE SET v=excluded.v", JSON.stringify(v));
      await audit("admin", v.on ? "auto_verify_on" : "auto_verify_off", `${Object.keys(AUTO_RULES).filter((k) => v[k]).join(",")};${v.min_hours}h`);
      const verified = await api.autoVerify();
      return { ...(await api.autoVerifySettings()), verified };
    },
    /** Runs the rules once; the background job calls it every few minutes. Returns how many were verified. */
    async autoVerify() {
      const v = await api.autoVerifySettings();
      if (!v.on) return 0;
      const rows = await db.all(`UPDATE hosts h SET verified_at=now(), verified_by='auto' WHERE ${autoWhere(v)} RETURNING id`, v.min_hours);
      for (const r of rows) { await audit("system", "host_auto_verified", r.id); await hostChanged(r.id); }
      if (rows.length) events.emit("numbers", {});
      return rows.length;
    },

    // ---- activities ("yo‘nalishlar") ----------------------------------------------------------------
    /** Puts the activities kept in the database next to the built-in ones, everywhere CATEGORIES is read. */
    async loadCategories() {
      for (const k of Object.keys(CATEGORIES)) if (!BUILT_IN.has(k)) delete CATEGORIES[k];
      for (const r of await db.all("SELECT key, i18n FROM categories ORDER BY created_at")) CATEGORIES[r.key] = Object.fromEntries(LANGS.map((g) => [g, r.i18n[g] || r.i18n.en || r.i18n.uz]));
      return Object.keys(CATEGORIES).length;
    },
    async categories() {
      const used = Object.fromEntries((await db.all("SELECT category, COUNT(*) n, COUNT(*) FILTER (WHERE status='published') live FROM listings GROUP BY 1")).map((r) => [r.category, r]));
      return Object.entries(CATEGORIES).map(([key, names]) => ({ key, names, built_in: BUILT_IN.has(key), listings: Number(used[key]?.n ?? 0), live: Number(used[key]?.live ?? 0) }));
    },
    async saveCategory(key, { names } = {}, create = false) {
      const k = String(key ?? "").trim().toLowerCase();
      if (!/^[a-z][a-z0-9_]{1,30}$/.test(k)) throw fail(400, "Kalit lotin kichik harf, raqam va _ dan iborat bo‘lsin (masalan: horse_riding)");
      if (BUILT_IN.has(k)) throw fail(409, "Bu tayyor yo‘nalish: uni o‘zgartirib bo‘lmaydi");
      if (create && CATEGORIES[k]) throw fail(409, "Bunday yo‘nalish allaqachon bor");
      if (!create && !CATEGORIES[k]) throw notFound("Yo‘nalish topilmadi");
      const i18n = {};
      for (const g of LANGS) {
        const t = clean(names?.[g]);
        if (t.length > 60) throw fail(400, `${g}: nom 60 belgigacha bo‘lsin`);
        if (t) i18n[g] = t;
      }
      if (!i18n.uz || !i18n.en) throw fail(400, "Kamida o‘zbekcha va inglizcha nom kerak");
      await db.run("INSERT INTO categories (key,i18n) VALUES (?,?) ON CONFLICT (key) DO UPDATE SET i18n=excluded.i18n", k, JSON.stringify(i18n));
      await audit("admin", create ? "category_added" : "category_changed", k);
      await api.loadCategories();
      events.emit("numbers", {});
      return api.categories();
    },
    async removeCategory(key) {
      const k = String(key ?? "");
      if (BUILT_IN.has(k)) throw fail(409, "Tayyor yo‘nalishni o‘chirib bo‘lmaydi");
      const n = Number((await db.one("SELECT COUNT(*) n FROM listings WHERE category=?", k)).n);
      if (n) throw fail(409, `${n} ta taklif shu yo‘nalishda: avval ularni boshqa yo‘nalishga o‘tkazing`);
      const r = await db.run("DELETE FROM categories WHERE key=?", k);
      if (!r.changes) throw notFound("Yo‘nalish topilmadi");
      await audit("admin", "category_removed", k);
      await api.loadCategories();
      return api.categories();
    },
  };
  return api;
}
