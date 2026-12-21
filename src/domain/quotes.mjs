// Quotes an agency sends to its own client. The agency sees its trade price and margin; the client's page shows only the
// price the agency set. Prices are taken from the server at the moment of saving and kept as they were.
import { LANGS } from "../lib/i18n.mjs";
import { addDays, bad, fail, id, int, isDate, secret, str, today } from "../lib/util.mjs";

const MAX_ITEMS = 30, TOKEN = /^[\w-]{32}$/, BUSY = "…";
const round = (n) => Math.ceil(n / 1000) * 1000; // whole thousands, in the agency's favour

export function createQuotes({ db, agencies, audit, config }) {
  const url = (q) => `${config.publicUrl}/quote?q=${q.token}`;
  const status = (q) => (q.withdrawn_at ? "withdrawn" : q.accepted_at ? "accepted" : q.valid_until < today() ? "expired" : q.opened_at ? "opened" : "sent");
  const own = (q) => ({ id: q.id, url: url(q), client: q.client, title: q.title, lang: q.lang, guests: q.guests, margin_pct: q.margin_pct, note: q.note, valid_until: q.valid_until, items: q.items, net_uzs: Number(q.net_uzs), total_uzs: Number(q.total_uzs),
    status: status(q), created_at: q.created_at, opened_at: q.opened_at, accepted_at: q.accepted_at, accepted_name: q.accepted_name });
  const find = async (r, qid) => { const q = await db.one("SELECT * FROM quotes WHERE id=? AND reseller_id=?", String(qid ?? ""), r.id); if (!q) throw fail(404, "Quote not found", "notfound"); return q; };

  async function priced(r, p, guests, margin) {
    if (!Array.isArray(p.items) || !p.items.length || p.items.length > MAX_ITEMS) throw bad(`Add 1 to ${MAX_ITEMS} services`);
    const items = [];
    for (const x of p.items) {
      if (x?.listing_id) {
        const o = await agencies.agencyPrice(r, { listing_id: x.listing_id, date: x.date, time: x.time, guests });
        items.push({ kind: "offer", listing_id: x.listing_id, title: o.title, date: x.date, time: x.time, net_uzs: o.net_uzs, public_uzs: o.public_uzs, price_uzs: round(o.net_uzs * (1 + margin / 100)), booking: null });
      } else {
        const date = x?.date ? (isDate(x.date) ? x.date : null) : null;
        items.push({ kind: "own", title: str(x?.title, "Service name", 120), date, time: null, net_uzs: 0, price_uzs: int(x?.price_uzs, "Price", 0, 1e10) });
      }
    }
    return items.map((x, i) => [x, i]).sort(([a, i], [b, j]) => `${a.date ?? "9"}${a.time ?? ""}`.localeCompare(`${b.date ?? "9"}${b.time ?? ""}`) || i - j).map(([x]) => x);
  }

  const api = {
    /** Makes a quote, or changes one that is not accepted yet. The link stays the same. */
    async saveQuote(r, qid, p = {}) {
      const old = qid ? await find(r, qid) : null;
      if (old && (old.accepted_at || old.withdrawn_at || old.items.some((x) => x.booking))) throw fail(409, "This quote is accepted, booked or withdrawn: make a new one", "state");
      const client = str(p.client, "Client", 80), title = str(p.title, "Title", 120), guests = int(p.guests, "Guests", 1, 100), margin = int(p.margin_pct ?? 0, "Margin", 0, 100);
      const lang = LANGS.includes(p.lang) ? p.lang : "en", note = p.note ? str(p.note, "Note", 1000) : null, until = p.valid_until;
      if (!isDate(until) || until < today() || until > addDays(today(), 180)) throw bad("Choose until when the quote is valid (up to 180 days)");
      const items = await priced(r, p, guests, margin), sum = (k) => items.reduce((a, x) => a + x[k], 0);
      const v = [client, title, lang, guests, margin, note, until, JSON.stringify(items), sum("net_uzs"), sum("price_uzs")];
      const q = old
        ? await db.one("UPDATE quotes SET client=?, title=?, lang=?, guests=?, margin_pct=?, note=?, valid_until=?, items=?, net_uzs=?, total_uzs=? WHERE id=? AND accepted_at IS NULL AND withdrawn_at IS NULL RETURNING *", ...v, old.id)
        : await db.one("INSERT INTO quotes (id, token, reseller_id, client, title, lang, guests, margin_pct, note, valid_until, items, net_uzs, total_uzs) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *", id("q_"), secret(), r.id, ...v);
      if (!q) throw fail(409, "The client has just accepted this quote", "state");
      await audit(`reseller:${r.id}`, old ? "quote_changed" : "quote_created", q.id);
      return own(q);
    },
    agencyQuotes: async (r) => (await db.all("SELECT * FROM quotes WHERE reseller_id=? ORDER BY created_at DESC LIMIT 200", r.id)).map(own),
    async withdrawQuote(r, qid) {
      await find(r, qid);
      return own(await db.one("UPDATE quotes SET withdrawn_at=COALESCE(withdrawn_at, now()) WHERE id=? RETURNING *", qid));
    },
    /** Books one service of the quote for the client, once, at the trade price of today. */
    async bookQuoted(r, qid, { index } = {}) {
      const q = await find(r, qid), i = int(index, "Service", 0, q.items.length - 1), x = q.items[i];
      if (x.kind !== "offer") throw bad("This service is your own");
      if (q.withdrawn_at) throw fail(409, "This quote was withdrawn", "state");
      const mark = (to, from) => db.one("UPDATE quotes SET items = jsonb_set(items, ARRAY[?::text, 'booking'], ?::jsonb) WHERE id=? AND items->?::int->>'booking' IS NOT DISTINCT FROM ?::text RETURNING *", String(i), JSON.stringify(to), q.id, i, from);
      if (!(await mark(BUSY, null))) throw fail(409, "This service is booked already", "state");
      try {
        const b = await agencies.agencyBook(r, { listing_id: x.listing_id, date: x.date, time: x.time, guests: q.guests, guest_name: q.accepted_name ?? q.client, lang: q.lang, ref: q.id });
        return { quote: own(await mark(b.id, BUSY)), booking: b };
      } catch (e) { await mark(null, BUSY); throw e; }
    },

    // ---- the client's side ------------------------------------------------------------------------------
    /** What the client sees. Neither the trade price nor the margin is in it. */
    async clientQuote(token) {
      const q = TOKEN.test(String(token ?? "")) ? await db.one("SELECT q.*, r.name agency, r.email agency_email FROM quotes q JOIN resellers r ON r.id=q.reseller_id WHERE q.token=? AND q.withdrawn_at IS NULL AND r.active", token) : null;
      if (!q) throw fail(404, "Quote not found", "notfound");
      const rows = await db.all("SELECT id, i18n, photos, place, region, duration_min FROM listings WHERE id = ANY(?::text[])", q.items.filter((x) => x.listing_id).map((x) => x.listing_id));
      return {
        agency: q.agency, agency_email: q.agency_email, client: q.client, title: q.title, lang: q.lang, guests: q.guests, note: q.note, valid_until: q.valid_until, total_uzs: Number(q.total_uzs), status: status(q), accepted_name: q.accepted_name,
        items: q.items.map((x) => { const l = rows.find((o) => o.id === x.listing_id), w = l && (l.i18n[q.lang] ?? l.i18n.en); return { title: w?.title ?? x.title, description: w?.description ?? null, photo: l?.photos[0] ?? null, place: l?.place ?? null, region: l?.region ?? null, duration_min: l?.duration_min ?? null, date: x.date, time: x.time, price_uzs: x.price_uzs }; }),
      };
    },
    quoteOpened: (token) => (TOKEN.test(String(token ?? "")) ? db.run("UPDATE quotes SET opened_at=now() WHERE token=? AND opened_at IS NULL", token) : null),
    async acceptQuote(token, { name } = {}) {
      const who = str(name, "Name", 80), q = await api.clientQuote(token);
      if (q.status === "accepted") return q;
      if (q.status === "expired") throw fail(409, "This quote has expired", "state");
      await db.run("UPDATE quotes SET accepted_at=now(), accepted_name=? WHERE token=? AND accepted_at IS NULL AND withdrawn_at IS NULL AND valid_until >= ?", who, token, today());
      return api.clientQuote(token);
    },
  };
  return api;
}
