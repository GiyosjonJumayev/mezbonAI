// Overnight stays: helping a provider register foreign guests at the place of stay (the state's E-mehmon system).
// The traveller sends passport details once, before arrival; they are sealed (AES-256-GCM) and only the provider of
// that booking can open them, each opening written to the audit log. The provider registers the guests in E-mehmon,
// marks it here, and is reminded when the time runs short. Details are wiped KEEP_DAYS after departure.
// The platform does not file anything with the state itself: rules change, so the provider always checks emehmon.uz.
import { randomBytes } from "node:crypto";
import { createSeal, keyFrom } from "../lib/seal.mjs";
import { DAY, addDays, fail, notFound, startsAt, today } from "../lib/util.mjs";

/** How long the details are kept after departure, and how close to arrival the traveller is reminded. */
export const STAY = { keepDays: 30, remindDays: 3, maxNights: 30 };
export const EMEHMON_URL = "https://emehmon.uz", RULE_URL = "https://lex.uz/docs/8644096";

const LIVE = ["pending", "paid", "confirmed"];
const LATIN = /^[\p{Script=Latin}][\p{Script=Latin}' .-]{0,59}$/u;
const regionName = new Intl.DisplayNames(["en"], { type: "region" });
/** An ISO 3166-1 alpha-2 code that names a country (not "EU" or "UN"). */
export const isCountry = (c) => typeof c === "string" && /^[A-Z]{2}$/.test(c) && !["EU", "EZ", "UN", "QO", "XA", "XB", "ZZ"].includes(c) && regionName.of(c) !== c;

const bad = (message) => fail(400, message, "invalid");
const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
const day = (v, label, need) => {
  if (v == null || v === "") { if (need) throw bad(`${label}: sanani kiriting`); return null; }
  if (!isDay(v)) throw bad(`${label}: sana noto‘g‘ri`);
  return v;
};
const name = (v, label) => {
  const s = String(v ?? "").trim().replace(/\s+/g, " ").toUpperCase();
  if (!LATIN.test(s)) throw bad(`${label}: pasportdagidek lotin harflarida yozing`);
  return s;
};

/** One guest's details, checked. Citizens of Uzbekistan need no registration, so only their name is kept. */
export function cleanPerson(p, arrival, departure, n) {
  const who = `${n}-mehmon`;
  if (!p || typeof p !== "object") throw bad(`${who}: ma’lumot yo‘q`);
  const country = String(p.country ?? "").toUpperCase();
  if (!isCountry(country)) throw bad(`${who}: fuqarolikni tanlang`);
  const out = { surname: name(p.surname, `${who}, familiya`), given: name(p.given, `${who}, ism`), country };
  if (country === "UZ") return out;
  if (!["M", "F"].includes(p.sex)) throw bad(`${who}: jinsini tanlang`);
  out.sex = p.sex;
  out.birth = day(p.birth, `${who}, tug‘ilgan sana`, true);
  if (out.birth < "1900-01-01" || out.birth > today()) throw bad(`${who}, tug‘ilgan sana noto‘g‘ri`);
  const passport = String(p.passport ?? "").toUpperCase().replace(/[\s-]/g, "");
  if (!/^[A-Z0-9]{5,20}$/.test(passport)) throw bad(`${who}: pasport raqami noto‘g‘ri`);
  out.passport = passport;
  out.expiry = day(p.expiry, `${who}, pasport muddati`, false);
  if (out.expiry && out.expiry < departure) throw fail(400, `${who}: pasport butun safar davomida amal qilishi kerak`, "passport");
  out.entry = day(p.entry, `${who}, kirgan sana`, false);
  if (out.entry && (out.entry > arrival || out.entry < addDays(arrival, -365))) throw bad(`${who}: O‘zbekistonga kirgan sana noto‘g‘ri`);
  const visa = String(p.visa ?? "").toUpperCase().replace(/\s/g, "");
  if (visa) { if (!/^[A-Z0-9-]{3,20}$/.test(visa)) throw bad(`${who}: viza raqami noto‘g‘ri`); out.visa = visa; }
  return out;
}
/** What the traveller sees of what they sent: enough to recognise it, nothing to copy. */
const masked = (p) => ({ name: `${p.given} ${p.surname}`, country: p.country, passport: p.passport ? `•••${p.passport.slice(-3)}` : null });

export function createStays({ db, accounts, audit, config, events }) {
  // Accommodation registers a foreign guest in E-mehmon at the moment of arrival (decree PF-255 of 01.12.2026, regulation
  // clauses 13 and 19, lex.uz/docs/8644096). `grace` is only how long we wait before calling a registration late.
  const grace = config.stayGrace ?? 3;
  let sealer = config.stayKey ? createSeal(keyFrom(config.stayKey)) : null;
  // Without STAY_KEY a random key is kept in the database: the details are still unreadable in a copied table dump,
  // but not in a copy of the whole database. Production should set STAY_KEY (see SECURITY.md).
  async function seal() {
    if (sealer) return sealer;
    await db.run("INSERT INTO settings (k,v) VALUES ('stay_key',?) ON CONFLICT (k) DO NOTHING", JSON.stringify(randomBytes(32).toString("hex")));
    const row = await db.one("SELECT v FROM settings WHERE k='stay_key'");
    return (sealer = createSeal(keyFrom(String(typeof row.v === "string" ? row.v : JSON.stringify(row.v)).replace(/"/g, ""))));
  }

  const arrivalOf = (b) => startsAt(b.date, b.time);
  /** Where a stay stands. `late` once the deadline passed without registration. */
  function state(b, s) {
    const deadline = arrivalOf(b), lateFrom = +deadline + grace * 3600e3;
    const status = s?.registered_at ? "done" : !s?.given_at ? "waiting" : s.foreigners === 0 ? "none" : "ready";
    return {
      nights: b.nights, checkout: addDays(b.date, b.nights), deadline: deadline.toISOString(), status,
      late: (status === "waiting" || status === "ready") && Date.now() > lateFrom, late_from: new Date(lateFrom).toISOString(),
      people: s?.people ?? 0, foreigners: s?.foreigners ?? 0, countries: s?.countries ?? [], given_at: s?.given_at ?? null,
      registered_at: s?.registered_at ?? null, reg_no: s?.reg_no ?? null, wiped: Boolean(s?.wiped_at),
    };
  }
  const STAY_ROW = "s.people, s.foreigners, s.countries, s.given_at, s.registered_at, s.reg_no, s.wiped_at, s.sealed IS NOT NULL has_details";
  const byToken = async (token) => {
    const b = typeof token === "string" ? await db.one(`SELECT b.id, b.date, b.time, b.nights, b.guests, b.status, b.expires_at, l.host_id, ${STAY_ROW} FROM bookings b JOIN listings l ON l.id=b.listing_id LEFT JOIN stays s ON s.booking_id=b.id WHERE b.token=?`, token) : null;
    if (!b || !b.nights) throw notFound("Bron topilmadi");
    return b;
  };
  const hostOwn = async (credential, bid) => {
    const h = await accounts.authHost(credential);
    const b = await db.one(`SELECT b.id, b.date, b.time, b.nights, b.guests, b.guest_name, b.status, b.assigned_to, l.host_id, ${STAY_ROW}, s.sealed FROM bookings b JOIN listings l ON l.id=b.listing_id LEFT JOIN stays s ON s.booking_id=b.id WHERE b.id=?`, String(bid ?? ""));
    if (!b || b.host_id !== h.id || !b.nights || (h.member?.role === "guide" && b.assigned_to !== h.member.id)) throw notFound("Bron topilmadi");
    return { h, b };
  };
  const actor = (h) => (h.member ? `host:${h.id}:${h.member.id}` : `host:${h.id}`);

  return {
    /** For the traveller's booking page. */
    async guestStay(token) {
      const b = await byToken(token);
      let given = [];
      if (b.has_details) { try { given = (await seal()).open((await db.one("SELECT sealed FROM stays WHERE booking_id=?", b.id)).sealed, b.id).map(masked); } catch { given = []; } }
      return { ...state(b, b), guests: b.guests, given, can_edit: LIVE.includes(b.status) && !b.registered_at && !(b.status === "pending" && b.expires_at <= new Date().toISOString()), emehmon: EMEHMON_URL };
    },

    /** The traveller sends (or corrects) the details of every guest in the booking. */
    async saveStay(token, body) {
      const b = await byToken(token);
      if (!LIVE.includes(b.status) || (b.status === "pending" && b.expires_at <= new Date().toISOString())) throw fail(409, "Bu bron faol emas", "state");
      if (b.registered_at) throw fail(409, "Mezbon sizni allaqachon ro‘yxatdan o‘tkazgan. O‘zgarish bo‘lsa, mezbonga yozing", "registered");
      if (body?.consent !== true) throw fail(400, "Ma’lumotni mezbonga berishga roziligingiz kerak", "consent");
      const list = Array.isArray(body.people) ? body.people : [];
      if (list.length !== b.guests) throw bad(`${b.guests} kishining ma’lumoti kerak`);
      const departure = addDays(b.date, b.nights);
      const people = list.map((p, i) => cleanPerson(p, b.date, departure, i + 1));
      const foreign = people.filter((p) => p.country !== "UZ");
      const sealed = (await seal()).seal(people, b.id);
      await db.run(`INSERT INTO stays (booking_id, sealed, people, foreigners, countries, given_at) VALUES (?,?,?,?,?,now())
        ON CONFLICT (booking_id) DO UPDATE SET sealed=EXCLUDED.sealed, people=EXCLUDED.people, foreigners=EXCLUDED.foreigners, countries=EXCLUDED.countries, given_at=now(), wiped_at=NULL`,
        b.id, sealed, people.length, foreign.length, [...new Set(foreign.map((p) => p.country))].sort());
      events.emit("host", { hostId: b.host_id, type: "stay", id: b.id });
      return this.guestStay(token);
    },

    /** The provider's list: overnight bookings from two months back onwards, without personal details. */
    async hostStays(credential) {
      const h = await accounts.authHost(credential);
      const rows = await db.all(`SELECT b.id, b.date, b.time, b.nights, b.guests, b.guest_name, b.lang, b.status, b.assigned_to, l.i18n->'uz'->>'title' title, ${STAY_ROW}
        FROM bookings b JOIN listings l ON l.id=b.listing_id LEFT JOIN stays s ON s.booking_id=b.id
        WHERE l.host_id=? AND b.nights > 0 AND b.status IN ('paid','confirmed') AND b.date >= ? ORDER BY b.date, b.time LIMIT 200`, h.id, addDays(today(), -60));
      const mine = h.member?.role === "guide" ? rows.filter((b) => b.assigned_to === h.member.id) : rows;
      return {
        grace, rule: RULE_URL, emehmon: EMEHMON_URL, keepDays: STAY.keepDays,
        stays: mine.map((b) => ({ id: b.id, title: b.title, date: b.date, time: b.time, guests: b.guests, guest_name: b.guest_name, lang: b.lang, status_booking: b.status, has_details: b.has_details, ...state(b, b) })),
      };
    },

    /** Opens the sealed details for registration. Every opening is in the audit log. */
    async hostStay(credential, bid) {
      const { h, b } = await hostOwn(credential, bid);
      if (!["paid", "confirmed"].includes(b.status)) throw fail(409, "Bron faol emas", "state");
      if (!b.sealed) throw fail(404, b.wiped_at ? `Ma’lumotlar ketganidan ${STAY.keepDays} kun o‘tib o‘chirilgan` : "Mehmon hali ma’lumot yubormagan", "notfound");
      const people = (await seal()).open(b.sealed, b.id);
      await audit(actor(h), "stay.view", b.id);
      return { id: b.id, guest_name: b.guest_name, ...state(b, b), people };
    },

    /** The provider says the guests are registered in E-mehmon (or takes it back). Works without details sent online too. */
    async markStay(credential, bid, body) {
      const { h, b } = await hostOwn(credential, bid);
      if (!["paid", "confirmed"].includes(b.status)) throw fail(409, "Bron faol emas", "state");
      const done = body?.registered !== false;
      const no = String(body?.reg_no ?? "").trim();
      if (no && !/^[\p{L}\p{N} ./#-]{1,40}$/u.test(no)) throw bad("Ro‘yxat raqami noto‘g‘ri");
      await db.run(`INSERT INTO stays (booking_id, registered_at, reg_no) VALUES (?,?,?)
        ON CONFLICT (booking_id) DO UPDATE SET registered_at=EXCLUDED.registered_at, reg_no=EXCLUDED.reg_no`, b.id, done ? new Date().toISOString() : null, done ? no || null : null);
      await audit(actor(h), done ? "stay.registered" : "stay.unregistered", b.id);
      return (await this.hostStays(credential)).stays.find((x) => x.id === b.id) ?? null;
    },

    /**
     * Reminders, each sent once: the traveller `remindDays` before arrival when no details came; the provider on the
     * day of arrival; the provider again when the deadline has passed.
     */
    async takeStayReminders() {
      const rows = await db.all(`SELECT b.id, b.date, b.time, b.nights, b.guests, b.guest_name, b.guest_email, l.host_id, l.i18n->'uz'->>'title' title, ${STAY_ROW}, COALESCE(s.reminded, '{}') reminded
        FROM bookings b JOIN listings l ON l.id=b.listing_id LEFT JOIN stays s ON s.booking_id=b.id
        WHERE b.nights > 0 AND b.status IN ('paid','confirmed') AND b.date BETWEEN ? AND ? AND s.registered_at IS NULL AND (s.given_at IS NULL OR s.foreigners > 0)`, addDays(today(), -3), addDays(today(), STAY.remindDays));
      const out = { guests: [], hosts: [], late: [] };
      const now = Date.now();
      for (const b of rows) {
        const arrival = +arrivalOf(b), st = state(b, b);
        let kind = null;
        if (st.late) kind = b.reminded.includes("late") ? null : "late";
        else if (now >= arrival - 6 * 3600e3) kind = b.reminded.includes("host") ? null : "host";
        else if (!b.given_at && b.guest_email && arrival - now <= STAY.remindDays * DAY) kind = b.reminded.includes("guest") ? null : "guest";
        if (!kind) continue;
        await db.run(`INSERT INTO stays (booking_id, reminded) VALUES (?, ARRAY[?]) ON CONFLICT (booking_id) DO UPDATE SET reminded=array_append(stays.reminded, ?)`, b.id, kind, kind);
        out[kind === "guest" ? "guests" : kind === "host" ? "hosts" : "late"].push({ id: b.id, host_id: b.host_id, title: b.title, guest_name: b.guest_name, guests: b.guests, date: b.date, time: b.time, given: Boolean(b.given_at), deadline: st.deadline });
      }
      return out;
    },

    /** Passport details do not outlive their use: KEEP_DAYS after departure, or as soon as the booking is off. */
    async wipeStays() {
      const r = await db.run(`UPDATE stays s SET sealed=NULL, wiped_at=now() FROM bookings b
        WHERE b.id=s.booking_id AND s.sealed IS NOT NULL AND (b.status NOT IN ('pending','paid','confirmed') OR (b.date::date + b.nights + ${STAY.keepDays}) < CURRENT_DATE)`);
      return r.changes ?? 0;
    },

    /** For the administrator and the regional report: counts only, never a name or a passport. */
    async stayReport(days = 90) {
      const from = addDays(today(), -Math.max(1, Math.min(366, Number(days) || 90)));
      const rows = await db.all(`SELECT b.date, b.time, b.nights, b.guests, l.region, ${STAY_ROW} FROM bookings b JOIN listings l ON l.id=b.listing_id LEFT JOIN stays s ON s.booking_id=b.id
        WHERE b.nights > 0 AND b.status IN ('paid','confirmed') AND b.date >= ? AND b.date <= ?`, from, addDays(today(), 60));
      const t = today(), past = rows.filter((b) => b.date <= t);
      const st = (b) => state(b, b);
      const onTime = past.filter((b) => b.registered_at && +new Date(b.registered_at) <= +new Date(st(b).late_from)).length;
      const countries = new Map(), regions = new Map();
      for (const b of rows) {
        for (const c of b.countries ?? []) countries.set(c, (countries.get(c) ?? 0) + 1);
        const r = regions.get(b.region) ?? { region: b.region, stays: 0, nights: 0, guests: 0, registered: 0 };
        r.stays++; r.nights += b.nights * b.guests; r.guests += b.guests; if (b.registered_at) r.registered++;
        regions.set(b.region, r);
      }
      return {
        from, grace, keepDays: STAY.keepDays,
        stays: rows.length, upcoming: rows.length - past.length, guests: rows.reduce((a, b) => a + b.guests, 0), guest_nights: rows.reduce((a, b) => a + b.guests * b.nights, 0),
        given: rows.filter((b) => b.given_at).length, foreigners: rows.reduce((a, b) => a + (b.foreigners ?? 0), 0),
        arrived: past.length, registered: past.filter((b) => b.registered_at).length, on_time: onTime,
        late_now: rows.filter((b) => st(b).late).length,
        countries: [...countries].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n).slice(0, 12),
        regions: [...regions.values()].sort((a, b) => b.stays - a.stays),
      };
    },
  };
}
