// Questions before booking, provider profiles, and guest sign-in by e-mail code.
import { randomInt, timingSafeEqual } from "node:crypto";
import { translate } from "../ai/claude.mjs";
import { LANGS } from "../lib/i18n.mjs";
import { DAY, ago, fail, id, lang, notFound, secret, sha256, str } from "../lib/util.mjs";
import { cleanEmail } from "./mail.mjs";
import { scan } from "./trust.mjs";

const CODE_MIN = 10, CODE_TRIES = 5, SESSION_DAYS = 90;
const codeHash = (email, code) => sha256(`guest|${email.toLowerCase()}|${code}`);
const denied = () => fail(401, "Kod noto‘g‘ri yoki eskirgan", "code");

export function createGuests({ db, events, accounts, catalog, config }) {
  const self = config.publicUrl ? new URL(config.publicUrl).host : null;
  return {
    // ---- questions before booking ---------------------------------------------------------------
    /** A traveller asks before paying. Contacts are hidden, so the conversation stays on the platform. */
    async askQuestion(lid, p = {}) {
      const l = await catalog.published(lid), email = cleanEmail(p.email);
      if (!email) throw fail(400, "Email kerak", "email");
      const g = lang(p.lang), said = scan(str(p.text, "Savol", 600), { self });
      const t = await translate({ text: said.text, from: g, to: "uz" });
      const qid = id("q_");
      await db.run("INSERT INTO questions (id,listing_id,name,email,lang,text,translated,flags) VALUES (?,?,?,?,?,?,?,?)", qid, l.id, str(p.name, "Ism", 80), email, g, said.text, t.translated, [...said.found]);
      events.emit("host", { hostId: l.host_id, type: "question", id: qid });
      return { ok: true };
    },
    /** For the provider: questions of the last 60 days, unanswered first. No guest address. */
    async questions(credential) {
      const h = await accounts.authHost(credential);
      return db.all(`SELECT q.id, q.name, q.lang, q.text, q.translated, q.answer, q.answered_at, q.flags, q.created_at, l.id listing_id, l.i18n->'uz'->>'title' title
        FROM questions q JOIN listings l ON l.id=q.listing_id WHERE l.host_id=? AND q.created_at > ? ORDER BY q.answered_at IS NOT NULL, q.created_at DESC LIMIT 100`, h.id, ago(60 * DAY));
    },
    async answerQuestion(credential, qid, text) {
      const h = await accounts.authHost(credential);
      const q = await db.one("SELECT q.*, l.host_id, l.i18n FROM questions q JOIN listings l ON l.id=q.listing_id WHERE q.id=?", String(qid ?? ""));
      if (!q || q.host_id !== h.id) throw notFound("Savol topilmadi");
      const said = scan(str(text, "Javob", 1000), { self }), t = await translate({ text: said.text, from: "uz", to: q.lang });
      await db.run("UPDATE questions SET answer=?, answer_translated=?, answered_at=now() WHERE id=?", said.text, t.translated, q.id);
      events.emit("answer", { id: q.id });
      return { ok: true };
    },
    questionById: (qid) => db.one("SELECT q.*, l.i18n, h.name host_name FROM questions q JOIN listings l ON l.id=q.listing_id JOIN hosts h ON h.id=l.host_id WHERE q.id=?", qid),

    // ---- the provider's profile -----------------------------------------------------------------
    /** A short story in Uzbek, translated for travellers when AI is on; spoken languages; no contacts. */
    async setProfile(credential, p = {}) {
      const h = await accounts.authHost(credential), out = {};
      if ("bio" in p) {
        const bio = p.bio ? scan(str(p.bio, "Hikoya", 800), { self }) : null;
        if (bio?.found.size) throw fail(400, "Hikoyada telefon, havola yoki karta bo‘lmasin: mehmon siz bilan platforma orqali gaplashadi");
        out.bio = bio?.text ?? null;
        out.bio_i18n = {};
        if (bio) for (const g of LANGS.filter((x) => x !== "uz")) { const t = await translate({ text: bio.text, from: "uz", to: g }); if (t.engine === "claude") out.bio_i18n[g] = t.translated; }
      }
      if ("languages" in p) {
        if (!Array.isArray(p.languages) || p.languages.length > LANGS.length || p.languages.some((g) => !LANGS.includes(g))) throw fail(400, "Tillar noto‘g‘ri");
        out.languages = [...new Set(p.languages)];
      }
      if ("bio" in out) await db.run("UPDATE hosts SET bio=?, bio_i18n=? WHERE id=?", out.bio, JSON.stringify(out.bio_i18n), h.id);
      if (out.languages) await db.run("UPDATE hosts SET languages=? WHERE id=?", JSON.stringify(out.languages), h.id);
      return { ok: true };
    },
    setAvatar: async (credential, file) => { const h = await accounts.authHost(credential), old = h.avatar; await db.run("UPDATE hosts SET avatar=? WHERE id=?", file, h.id); return { old }; },

    // ---- guests who sign in ------------------------------------------------------------------
    /** A code only for an address that has booked; the answer is the same either way. */
    async guestCode(address) {
      const email = cleanEmail(address);
      if (!email) throw fail(400, "Email kerak", "email");
      if (!(await db.one("SELECT 1 x FROM bookings WHERE lower(guest_email)=lower(?) LIMIT 1", email))) return null;
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      await db.run("DELETE FROM guest_codes WHERE lower(email)=lower(?)", email);
      await db.run("INSERT INTO guest_codes (email,code_hash,expires_at) VALUES (?,?,?)", email.toLowerCase(), codeHash(email, code), new Date(Date.now() + CODE_MIN * 60e3).toISOString());
      return { email, code };
    },
    async guestSignIn(address, code) {
      const email = typeof address === "string" ? address.trim().toLowerCase() : "";
      const c = /^\d{6}$/.test(String(code ?? "").trim()) && email ? await db.one("SELECT * FROM guest_codes WHERE email=? AND expires_at > now() ORDER BY id DESC LIMIT 1", email) : null;
      if (!c) throw denied();
      const r = await db.one("UPDATE guest_codes SET attempts=attempts+1 WHERE id=? AND attempts < ? RETURNING attempts", c.id, CODE_TRIES);
      if (!r || !timingSafeEqual(codeHash(email, String(code).trim()), c.code_hash)) throw denied();
      await db.run("DELETE FROM guest_codes WHERE email=?", email);
      const token = secret();
      await db.run("INSERT INTO guest_sessions (token_hash,email,expires_at) VALUES (?,?,?)", sha256(token), email, new Date(Date.now() + SESSION_DAYS * DAY).toISOString());
      return { token, maxAge: SESSION_DAYS * 86400, email };
    },
    async guestBy(token) {
      const s = typeof token === "string" && token ? await db.one("SELECT email FROM guest_sessions WHERE token_hash=? AND expires_at > now()", sha256(token)) : null;
      if (!s) throw fail(401, "Kirilmagan", "auth");
      return s.email;
    },
    guestSignOut: (token) => (typeof token === "string" ? db.run("DELETE FROM guest_sessions WHERE token_hash=?", sha256(token)) : null),
    /** Everything this guest booked in the last year, and what they saved. */
    async guestHome(email) {
      const bookings = await db.all("SELECT b.token FROM bookings b WHERE lower(b.guest_email)=? AND b.created_at > ? AND NOT (b.status='pending' AND b.expires_at < now() - interval '2 days') ORDER BY b.date DESC LIMIT 60", email, ago(365 * DAY));
      const trips = await db.all("SELECT DISTINCT t.token FROM trips t JOIN bookings b ON b.trip_id=t.id WHERE lower(b.guest_email)=? AND b.created_at > ? LIMIT 20", email, ago(365 * DAY));
      const saved = (await db.all("SELECT listing_id FROM guest_saved WHERE email=? ORDER BY created_at DESC LIMIT 200", email)).map((r) => r.listing_id);
      return { email, bookings: bookings.map((b) => b.token), trips: trips.map((t) => t.token), saved };
    },
    /** The device's saved list and the account's become one. */
    async guestSave(email, { add = [], remove = [] } = {}) {
      const ok = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string" && /^[\w-]{1,64}$/.test(x)).slice(0, 200) : [];
      for (const lid of ok(add)) await db.run("INSERT INTO guest_saved (email,listing_id) SELECT ?, id FROM listings WHERE id=? ON CONFLICT DO NOTHING", email, lid);
      const gone = ok(remove);
      if (gone.length) await db.run("DELETE FROM guest_saved WHERE email=? AND listing_id = ANY(?::text[])", email, gone);
      return (await db.all("SELECT listing_id FROM guest_saved WHERE email=? ORDER BY created_at DESC LIMIT 200", email)).map((r) => r.listing_id);
    },
  };
}
