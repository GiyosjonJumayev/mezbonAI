// Conversations between a traveller and a provider. Each side writes in their own language and reads every message
// in their own language; any message can also be shown in any other language, or as written.
// Contacts, links and card numbers are hidden before translation, as everywhere on the platform.
import { aiEnabled, translate } from "../ai/claude.mjs";
import { SITE_IDS } from "../lib/heritage.mjs";
import { LANGS, PHRASES } from "../lib/i18n.mjs";
import { fail, id, lang, notFound, secret, sha256, str, today } from "../lib/util.mjs";
import { cleanEmail } from "./mail.mjs";
import { scan } from "./trust.mjs";

const PUBLIC = `h.suspended_at IS NULL AND (EXISTS (SELECT 1 FROM listings l WHERE l.host_id=h.id AND l.status='published')
  OR EXISTS (SELECT 1 FROM ads a WHERE a.host_id=h.id AND a.stopped_at IS NULL AND NOT a.paused AND a.until > now()))`;
const LAZY = 20; // at most this many missing translations are made while a conversation is opened

export function createChats({ db, events, accounts, config }) {
  const self = config.publicUrl ? new URL(config.publicUrl).host : null;
  const newToken = async (cid) => { const t = secret(); await db.run("INSERT INTO chat_tokens (token_hash, conversation_id) VALUES (?,?)", sha256(t), cid); return t; };
  const byToken = async (token) => {
    const c = typeof token === "string" && token.length >= 20 ? await db.one("SELECT c.* FROM chat_tokens t JOIN conversations c ON c.id=t.conversation_id WHERE t.token_hash=?", sha256(token)) : null;
    if (!c) throw notFound("Suhbat topilmadi");
    return c;
  };
  const own = async (credential, cid) => {
    const h = await accounts.authHost(credential), c = await db.one("SELECT * FROM conversations WHERE id=?", String(cid ?? ""));
    if (!c || c.host_id !== h.id) throw notFound("Suhbat topilmadi");
    return { h, c };
  };
  const hostLang = async (hostId) => (await db.one("SELECT chat_lang FROM hosts WHERE id=?", hostId)).chat_lang;

  /** A message as one reader sees it: in their language when possible, with the words as written alongside. */
  async function render(m, viewer, to, budget) {
    let shown = !m.text || m.lang === to ? m.text : m.code && PHRASES[m.code] ? PHRASES[m.code][to] : m.translations[to];
    if (shown == null && budget.left > 0 && aiEnabled()) {
      budget.left--;
      const t = await translate({ text: m.text, from: m.lang, to });
      if (t.engine === "claude") { shown = t.translated; await db.run("UPDATE chat_messages SET translations = translations || jsonb_build_object(?::text, ?::text) WHERE id=?", to, shown, m.id); }
    }
    return { id: Number(m.id), mine: m.sender === viewer, sender: m.sender, text: shown ?? m.text, original: m.text, lang: m.lang, translated: Boolean(m.text) && shown != null && m.lang !== to, untranslated: shown == null, flags: m.flags, created_at: m.created_at,
      kind: m.kind, media: m.media.map((x) => ({ ...x, url: `/media/${x.file}`, poster: x.poster ? `/media/${x.poster}` : null })), place: m.lat == null ? null : { lat: m.lat, lng: m.lng } };
  }
  async function thread(c, viewer) {
    const to = viewer === "guest" ? c.guest_lang : await hostLang(c.host_id), budget = { left: LAZY };
    const rows = await db.all("SELECT * FROM chat_messages WHERE conversation_id=? ORDER BY id DESC LIMIT 200", c.id);
    const messages = [];
    for (const m of rows.reverse()) messages.push(await render(m, viewer, to, budget));
    return { messages, lang: to };
  }
  /** Writes a message, already translated for the other side. */
  async function write(c, sender, p) {
    if (c.blocked_at) throw fail(403, "Bu suhbat yopilgan", "blocked");
    const from = sender === "guest" ? c.guest_lang : await hostLang(c.host_id), to = sender === "guest" ? await hostLang(c.host_id) : c.guest_lang;
    const code = p.code && Object.hasOwn(PHRASES, p.code) ? p.code : null;
    // Photos and videos must have been uploaded into this conversation and not used yet; a place is a point on Earth.
    const media = p.media == null ? [] : Array.isArray(p.media) && p.media.length <= 6 ? p.media : (() => { throw fail(400, "Ko‘pi bilan 6 ta fayl", "invalid"); })();
    const place = p.place ?? null;
    if (place && !(Number.isFinite(place.lat) && Number.isFinite(place.lng) && Math.abs(place.lat) <= 90 && Math.abs(place.lng) <= 180)) throw fail(400, "Joylashuv noto‘g‘ri", "invalid");
    if (media.length && place) throw fail(400, "Noto‘g‘ri", "invalid");
    const caption = p.text == null || p.text === "" ? "" : p.text;
    const said = code ? null : caption || !(media.length || place) ? scan(str(caption, "Xabar", 2000), { self }) : { text: "", found: new Set() };
    const text = code ? PHRASES[code][from] : said.text;
    if (!text.trim() && !media.length && !place) throw fail(400, "Xabar kerak", "invalid");
    const files = [];
    for (const x of media) {
      const want = x?.type === "video" ? "video" : x?.type === "image" ? "image" : null;
      const up = want && typeof x.file === "string" ? await db.one("SELECT * FROM chat_uploads WHERE file=? AND conversation_id=? AND NOT used AND kind=?", x.file, c.id, want) : null;
      if (!up) throw fail(400, "Fayl topilmadi: qayta yuklang", "media");
      const poster = want === "video" && typeof x.poster === "string" ? await db.one("SELECT * FROM chat_uploads WHERE file=? AND conversation_id=? AND NOT used AND kind='image'", x.poster, c.id) : null;
      const n = (v, max) => (Number.isFinite(v) && v > 0 && v <= max ? Math.round(v) : null);
      files.push({ type: want, file: up.file, poster: poster?.file ?? null, w: n(x.w, 10000), h: n(x.h, 10000), duration: want === "video" ? n(x.duration, 600) : null });
    }
    const translations = {};
    if (!code && text && from !== to) { const t = await translate({ text, from, to }); if (t.engine === "claude") translations[to] = t.translated; }
    const kind = files.length ? "media" : place ? "location" : "text";
    const m = await db.one("INSERT INTO chat_messages (conversation_id, sender, text, lang, code, translations, flags, kind, media, lat, lng) VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING *", c.id, sender, text, from, code, JSON.stringify(translations), [...(said?.found ?? [])],
      kind, JSON.stringify(files), place ? Math.round(place.lat * 1e6) / 1e6 : null, place ? Math.round(place.lng * 1e6) / 1e6 : null);
    const used = files.flatMap((f) => [f.file, f.poster].filter(Boolean));
    if (used.length) await db.run("UPDATE chat_uploads SET used=true WHERE file = ANY(?::text[])", used);
    await db.run(`UPDATE conversations SET last_at=now(), ${sender === "guest" ? "guest_read_at" : "host_read_at"}=now() WHERE id=?`, c.id);
    if (sender === "host") await db.run("UPDATE leads SET answer=?, answered_at=now() WHERE conversation_id=? AND answered_at IS NULL", text, c.id);
    events.emit("chat", { id: c.id, hostId: c.host_id, to: sender === "guest" ? "host" : "guest", message: Number(m.id) });
    return m;
  }
  const summary = (c, extra = {}) => ({ id: c.id, guest_name: c.guest_name, guest_lang: c.guest_lang, listing_id: c.listing_id, site_id: c.site_id, date: c.date, guests: c.guests, blocked: Boolean(c.blocked_at), last_at: c.last_at, ...extra });

  const api = {
    // ---- travellers ------------------------------------------------------------------------------
    /** Opens a conversation with a provider whose page is public. The same traveller and provider keep one conversation. */
    async startChat(hostId, p = {}) {
      const h = await db.one(`SELECT h.id, h.name FROM hosts h WHERE h.id=? AND ${PUBLIC}`, String(hostId ?? ""));
      if (!h) throw notFound("Bu provayderga hozir yozib bo‘lmaydi");
      const email = cleanEmail(p.email);
      if (!email) throw fail(400, "Email kerak", "email");
      const g = lang(p.lang), name = str(p.name, "Ism", 80);
      const listing = p.listing_id ? await db.one("SELECT id FROM listings WHERE id=? AND host_id=? AND status='published'", String(p.listing_id), h.id) : null;
      const date = typeof p.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && p.date >= today() ? p.date : null;
      const guests = p.guests == null || p.guests === "" ? null : Number(p.guests);
      if (guests != null && !(Number.isInteger(guests) && guests >= 1 && guests <= 300)) throw fail(400, "Kishilar soni noto‘g‘ri", "invalid");
      const site = SITE_IDS.includes(p.site) ? p.site : null;
      let c = await db.one("SELECT * FROM conversations WHERE host_id=? AND lower(guest_email)=lower(?) AND blocked_at IS NULL ORDER BY last_at DESC LIMIT 1", h.id, email);
      if (c) {
        await db.run("UPDATE conversations SET guest_lang=?, guest_name=?, listing_id=COALESCE(?, listing_id), site_id=COALESCE(?, site_id), date=COALESCE(?, date), guests=COALESCE(?, guests) WHERE id=?", g, name, listing?.id ?? null, site, date, guests, c.id);
        c = { ...c, guest_lang: g };
      } else {
        if (await db.one("SELECT 1 x FROM conversations WHERE host_id=? AND lower(guest_email)=lower(?) AND blocked_at IS NOT NULL", h.id, email)) throw fail(403, "Bu provayder suhbatni yopgan", "blocked");
        c = await db.one("INSERT INTO conversations (id, host_id, guest_name, guest_email, guest_lang, listing_id, site_id, date, guests) VALUES (?,?,?,?,?,?,?,?,?) RETURNING *", id("cv_"), h.id, name, email, g, listing?.id ?? null, site, date, guests);
      }
      const m = await write(c, "guest", p);
      return { token: await newToken(c.id), id: c.id, flags: m.flags };
    },
    /** The traveller's view, marked as read. */
    async guestThread(token) {
      const c = await byToken(token);
      const host = await db.one("SELECT id, name, type, avatar, languages, chat_lang FROM hosts WHERE id=?", c.host_id);
      const t = await thread(c, "guest");
      await db.run("UPDATE conversations SET guest_read_at=now() WHERE id=?", c.id);
      return { ...summary(c), host: { id: host.id, name: host.name, type: host.type, avatar: host.avatar, languages: host.languages, writes: host.chat_lang }, other_read_at: c.host_read_at, ...t };
    },
    async guestSend(token, p = {}) {
      const c = await byToken(token);
      await write(c, "guest", p);
      return api.guestThread(token);
    },
    /** The traveller reads and writes in another language from now on. */
    async guestLang(token, g) {
      const c = await byToken(token);
      if (!LANGS.includes(g)) throw fail(400, "Til noto‘g‘ri", "invalid");
      await db.run("UPDATE conversations SET guest_lang=? WHERE id=?", g, c.id);
      return api.guestThread(token);
    },
    /** For a signed-in traveller: every conversation of their e-mail, each with a fresh link. */
    async guestChats(email) {
      const rows = await db.all(`SELECT c.*, h.name host_name, h.avatar host_avatar, h.type host_type,
          (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id=c.id AND m.sender='host' AND m.created_at > COALESCE(c.guest_read_at, 'epoch'))::int unread
        FROM conversations c JOIN hosts h ON h.id=c.host_id WHERE lower(c.guest_email)=lower(?) ORDER BY c.last_at DESC LIMIT 50`, email);
      return Promise.all(rows.map(async (c) => ({ ...summary(c), host: { id: c.host_id, name: c.host_name, avatar: c.host_avatar, type: c.host_type }, unread: c.unread, token: await newToken(c.id) })));
    },
    /** Several open pages of one traveller: a short summary per link, for the list on "My bookings". */
    async chatSummaries(tokens) {
      const list = (Array.isArray(tokens) ? tokens : []).filter((t) => typeof t === "string").slice(0, 30);
      const out = [];
      for (const t of list) {
        const c = await db.one(`SELECT c.*, h.name host_name, h.avatar host_avatar, h.type host_type,
            (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id=c.id AND m.sender='host' AND m.created_at > COALESCE(c.guest_read_at, 'epoch'))::int unread
          FROM chat_tokens k JOIN conversations c ON c.id=k.conversation_id JOIN hosts h ON h.id=c.host_id WHERE k.token_hash=?`, sha256(t));
        if (c && !out.some((x) => x.id === c.id)) out.push({ ...summary(c), host: { id: c.host_id, name: c.host_name, avatar: c.host_avatar, type: c.host_type }, unread: c.unread, token: t });
      }
      return out.sort((a, b) => (a.last_at < b.last_at ? 1 : -1));
    },
    /** A link for an e-mail to the traveller. */
    chatLink: (cid) => newToken(cid),
    chatId: async (token) => (await byToken(token)).id,
    /** Throws unless this link or provider may write in the conversation. */
    async chatCheck({ token, credential, conversation }) {
      const c = token ? await byToken(token) : (await own(credential, conversation)).c;
      if (c.blocked_at) throw fail(403, "Bu suhbat yopilgan", "blocked");
      return { ok: true };
    },
    /** A file stored for a conversation, by the traveller's link or the provider. At most 40 files an hour per conversation. */
    async chatUpload({ token, credential, conversation }, file, kind, bytes) {
      const c = token ? await byToken(token) : (await own(credential, conversation)).c;
      if (c.blocked_at) throw fail(403, "Bu suhbat yopilgan", "blocked");
      const recent = (await db.one("SELECT COUNT(*)::int n FROM chat_uploads WHERE conversation_id=? AND created_at > now() - interval '1 hour'", c.id)).n;
      if (recent >= 40) throw fail(429, "Juda ko‘p fayl. Birozdan keyin urinib ko‘ring", "rate");
      await db.run("INSERT INTO chat_uploads (file, conversation_id, kind, bytes) VALUES (?,?,?,?)", file, c.id, kind, bytes);
      return { file, url: `/media/${file}` };
    },
    /** Files uploaded but never sent within a day; their rows go, the caller removes the files. */
    staleUploads: async () => (await db.all("DELETE FROM chat_uploads WHERE NOT used AND created_at < now() - interval '1 day' RETURNING file")).map((r) => r.file),

    // ---- either side: one message in any language ------------------------------------------------
    async translateFor({ token, credential, conversation }, messageId, to) {
      const c = token ? await byToken(token) : (await own(credential, conversation)).c;
      if (!LANGS.includes(to)) throw fail(400, "Til noto‘g‘ri", "invalid");
      const m = await db.one("SELECT * FROM chat_messages WHERE id=? AND conversation_id=?", Number(messageId) || 0, c.id);
      if (!m) throw notFound("Xabar topilmadi");
      const r = await render(m, token ? "guest" : "host", to, { left: 1 });
      return { id: r.id, lang: to, text: r.text, untranslated: r.untranslated, ai: aiEnabled() };
    },

    // ---- providers ------------------------------------------------------------------------------
    async hostChats(credential) {
      const h = await accounts.authHost(credential), to = await hostLang(h.id);
      const rows = await db.all(`SELECT c.*, (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id=c.id AND m.sender='guest' AND m.created_at > COALESCE(c.host_read_at, 'epoch'))::int unread,
          (SELECT row_to_json(m) FROM chat_messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) last, l.i18n->'uz'->>'title' title
        FROM conversations c LEFT JOIN listings l ON l.id=c.listing_id WHERE c.host_id=? ORDER BY c.last_at DESC LIMIT 100`, h.id);
      return { lang: to, chats: rows.map((c) => ({ ...summary(c), title: c.title, unread: c.unread,
        last: c.last && { sender: c.last.sender, kind: c.last.kind, count: c.last.media?.length ?? 0, video: c.last.media?.some((x) => x.type === "video") ?? false,
          text: (!c.last.text || c.last.lang === to ? c.last.text : c.last.code ? PHRASES[c.last.code]?.[to] : c.last.translations?.[to]) ?? c.last.text } })) };
    },
    async hostThread(credential, cid) {
      const { c } = await own(credential, cid);
      const t = await thread(c, "host");
      await db.run("UPDATE conversations SET host_read_at=now() WHERE id=?", c.id);
      const title = c.listing_id ? (await db.one("SELECT i18n->'uz'->>'title' t FROM listings WHERE id=?", c.listing_id))?.t : null;
      return { ...summary(c), title, other_read_at: c.guest_read_at, ...t };
    },
    async hostSend(credential, cid, p = {}) {
      const { c } = await own(credential, cid);
      await write(c, "host", p);
      return api.hostThread(credential, cid);
    },
    async setChatLang(credential, g) {
      const h = await accounts.authHost(credential);
      if (!LANGS.includes(g)) throw fail(400, "Til noto‘g‘ri", "invalid");
      await db.run("UPDATE hosts SET chat_lang=? WHERE id=?", g, h.id);
      return { lang: g };
    },
    /** The provider closes a conversation (spam, abuse); the traveller can no longer write in it. */
    async blockChat(credential, cid, blocked) {
      const { c } = await own(credential, cid);
      await db.run("UPDATE conversations SET blocked_at = CASE WHEN ? THEN now() ELSE NULL END WHERE id=?", Boolean(blocked), c.id);
      return api.hostThread(credential, cid);
    },
    unreadChats: async (hostId) => (await db.one(`SELECT COUNT(*)::int n FROM conversations c WHERE c.host_id=? AND EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id=c.id AND m.sender='guest' AND m.created_at > COALESCE(c.host_read_at, 'epoch'))`, hostId)).n,
    conversationById: (cid) => db.one("SELECT c.*, h.name host_name, h.email host_email, h.chat_lang host_lang FROM conversations c JOIN hosts h ON h.id=c.host_id WHERE c.id=?", cid),
    messageById: (mid) => db.one("SELECT * FROM chat_messages WHERE id=?", mid),
    /** Whether a side should get an e-mail: not read since, and none sent in the last 15 minutes. Marks it sent. */
    async mailDue(cid, to) {
      const col = to === "guest" ? "guest" : "host";
      const r = await db.run(`UPDATE conversations SET ${col}_mailed_at=now() WHERE id=? AND COALESCE(${col}_mailed_at, 'epoch') < now() - interval '15 minutes'
        AND COALESCE(${col}_read_at, 'epoch') < (SELECT MAX(created_at) FROM chat_messages WHERE conversation_id=? AND sender<>?)`, cid, cid, col);
      return r.changes > 0;
    },
  };
  return api;
}
