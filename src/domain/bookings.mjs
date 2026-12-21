// Bookings: holding a place, answering, moving, cancelling, tickets, reviews, messages.
import { randomBytes } from "node:crypto";
import { translate } from "../ai/claude.mjs";
import { REGIONS } from "../lib/i18n.mjs";
import { bad, fail, id, int, lang, notFound, secret, startsAt, str, tashkentNow, today } from "../lib/util.mjs";
import { cleanEmail, cleanPhone } from "./mail.mjs";
import { hostListing } from "./catalog.mjs";
import { effectivePlan, split } from "./plans.mjs";
import { extrasCost, unitPrice } from "./pricing.mjs";
import { cleanName, scan } from "./trust.mjs";

export const HOLD_MIN = 30;
export const CANCEL_HOURS = 24;
export const DECIDE_HOURS = 24;
/** SilkRoad credit: a share of what a traveller paid, given a day after the visit, to spend on the next one within a year. */
export const LOYALTY = { pct: 3, months: 12 };
/**
 * The part paid online when the provider allows a deposit; null when there is no such choice.
 * It always covers the platform's, the hotel's and the partner's shares, so only the provider's own money waits for the day.
 */
export function depositOf(b) {
  if (!b.deposit_pct || b.reseller_id || b.voucher_uzs > 0 || b.trip_id) return null;
  const up = (n) => Math.ceil(n / 1000) * 1000;
  const d = Math.max(up((b.total_uzs * b.deposit_pct) / 100), up(b.total_uzs - b.host_uzs));
  return d < b.total_uzs ? d : null;
}
/** Credit counts money the traveller really paid: cash due on the day counts only once the provider has scanned the ticket. */
export const creditFor = (b) => Math.floor(((b.total_uzs - (b.voucher_uzs ?? 0) - (b.checked_in_at ? 0 : (b.onsite_uzs ?? 0))) * LOYALTY.pct) / 100 / 100) * 100;
export const newTicketCode = () => randomBytes(6).toString("hex").toUpperCase();
export const cleanTicketCode = (s) => String(s ?? "").toUpperCase().replace(/[^0-9A-F]/g, "").slice(0, 12);

/** The provider has a day to answer, and never longer than until the visit itself. */
const decideBy = (date, time) => new Date(Math.min(Date.now() + DECIDE_HOURS * 3600e3, +startsAt(date, time))).toISOString();

function ics(list) {
  const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const esc = (s) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const event = (b) => {
    const start = startsAt(b.date, b.time), end = new Date(+start + (b.duration_min ?? 60) * 60e3);
    return ["BEGIN:VEVENT", `UID:${b.id}@mezbon`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${esc(b.summary)}`, `LOCATION:${esc([b.status === "confirmed" && b.address, b.place ?? REGIONS[b.region], "Uzbekistan"].filter(Boolean).join(", "))}`, "END:VEVENT"];
  };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SilkRoad Experience OS//EN", ...list.flatMap(event), "END:VCALENDAR", ""].join("\r\n");
}

export function createBookings({ db, events, accounts, catalog, availability, plans, refunds, promos, vouchers }) {
  const BOOKING = `SELECT b.*, l.host_id, l.i18n, l.place, l.region, l.category, l.photos->>0 photo, l.duration_min, l.instant, l.deposit_pct, pc.ref_booking promo_ref, pc.owner_email promo_owner, l.address, l.lat, l.lng, h.name host_name, h.phone host_phone, h.email host_email, ho.name hotel_name, rs.name reseller_name, r.rating review_rating, tr.token trip_token
    FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id LEFT JOIN hotels ho ON ho.code=b.hotel_code LEFT JOIN resellers rs ON rs.id=b.reseller_id LEFT JOIN promo_codes pc ON pc.code=b.promo_code LEFT JOIN reviews r ON r.booking_id=b.id LEFT JOIN trips tr ON tr.id=b.trip_id`;
  const byId = (bid) => db.one(`${BOOKING} WHERE b.id=?`, String(bid ?? ""));
  async function guestOwn(token) {
    const b = typeof token === "string" ? await db.one(`${BOOKING} WHERE b.token=?`, token) : null;
    if (!b) throw notFound("Bron topilmadi");
    return b;
  }
  const MSG = "sender, original, lang, translated, translated_lang, engine, flags, created_at";
  const msgs = (bid) => db.all(`SELECT ${MSG} FROM messages WHERE booking_id=? ORDER BY id`, bid);
  const isExpired = (b) => b.status === "pending" && b.expires_at <= new Date().toISOString();
  const canCancel = (b) => (b.status === "pending" ? !isExpired(b) : ["paid", "confirmed"].includes(b.status) && !b.checked_in_at && startsAt(b.date, b.time) - Date.now() >= CANCEL_HOURS * 3600e3);
  const canReview = (b) => b.status === "confirmed" && (b.checked_in_at || startsAt(b.date, b.time) <= new Date()) && b.review_rating == null;
  const toHost = (b, type) => events.emit("host", { hostId: b.host_id, type, id: b.id, listing: b.listing_id });
  const toGuest = (b, type, text) => events.emit("guest", { booking: b, type, text });
  /** For open pages: places, totals or this booking may look different now. */
  const changed = (b) => events.emit("booking", { id: b.id, listing: b.listing_id });
  const listingOf = (lid) => db.one("SELECT l.*, h.plan host_plan, h.plan_until host_plan_until FROM listings l JOIN hosts h ON h.id=l.host_id WHERE l.id=?", lid);

  const api = {
    byId,
    async hostHome(credential) {
      const h = await accounts.authHost(credential);
      const rows = await db.all(`SELECT b.details, b.assigned_to, b.id, b.date, b.time, b.guests, b.guest_name, b.lang, b.channel, b.status, b.host_uzs, b.total_uzs, b.onsite_uzs, b.extras, b.created_at, b.checked_in_at, b.moved_at, b.decide_by, CASE WHEN b.status IN ('paid','confirmed') THEN b.guest_phone END guest_phone, l.i18n->'uz'->>'title' title, l.id listing_id
        FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE l.host_id=? AND b.status<>'pending' AND NOT (b.status='cancelled' AND b.expires_at IS NOT NULL)
        ORDER BY b.status='paid' DESC, (b.date >= ?) DESC, b.date, b.time LIMIT 100`, h.id, today());
      const sums = await db.one(`SELECT COALESCE(SUM(b.host_uzs) FILTER (WHERE b.status='confirmed'),0) earned, COALESCE(SUM(b.guests) FILTER (WHERE b.status='confirmed'),0) guests, COUNT(*) FILTER (WHERE b.status='paid') waiting,
          (SELECT COUNT(*) FROM questions q JOIN listings ql ON ql.id=q.listing_id WHERE ql.host_id=? AND q.answered_at IS NULL AND q.created_at > now() - interval '60 days') questions,
          (SELECT COUNT(*) FROM leads ld WHERE ld.host_id=? AND ld.answered_at IS NULL AND ld.created_at > now() - interval '90 days') leads,
          (SELECT COUNT(*) FROM conversations c WHERE c.host_id=? AND EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id=c.id AND m.sender='guest' AND m.created_at > COALESCE(c.host_read_at, 'epoch'))) chats
        FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE l.host_id=?`, h.id, h.id, h.id, h.id);
      const talk = new Map();
      for (const { booking_id, ...m } of await db.all(`SELECT booking_id, ${MSG} FROM messages WHERE booking_id = ANY(?::text[]) ORDER BY id`, rows.map((b) => b.id))) talk.set(booking_id, [...(talk.get(booking_id) ?? []), m]);
      const d = today(), guide = h.member?.role === "guide";
      // A guide sees only the visits assigned to them, and no money.
      const mine = guide ? rows.filter((b) => b.assigned_to === h.member.id).map(({ host_uzs, total_uzs, ...b }) => b) : rows;
      const team = guide ? [] : await db.all("SELECT id, name, role FROM team_members WHERE host_id=? AND joined_at IS NOT NULL ORDER BY name", h.id);
      return {
        me: h.member ? { id: h.member.id, name: h.member.name, role: h.member.role } : { role: "owner" }, team,
        id: h.id, name: h.name, type: h.type, avatar: h.avatar ?? null, verified: Boolean(h.verified_at), suspended: Boolean(h.suspended_at), plan: await plans.planOf(h), sums: guide ? { earned: 0, guests: 0, waiting: 0, questions: 0, leads: 0, chats: 0 } : sums,
        listings: (await catalog.ownListings(h.id)).map(hostListing),
        bookings: mine.map((b) => ({ ...b, past: b.date < d, messages: talk.get(b.id) ?? [] })),
      };
    },

    /** `via` is set by the server itself, never by a visitor: a reseller and its hold, or nothing. */
    async book(p, via = {}) {
      const l = await catalog.published(p.listing_id), { date } = p, time = String(p.time ?? "");
      availability.check(l, date, time);
      const guests = int(p.guests, "Mehmonlar soni", 1, via.quote ? 300 : 100);
      const name = cleanName(p.guest_name, "Ism", 80), email = cleanEmail(p.email), phone = cleanPhone(p.phone);
      const hotel = await catalog.hotel(p.hotel_code);
      // A transfer counts vehicles; the passengers must fit. Pickup and flight help the driver; contacts never pass in the note.
      const details = {};
      const dp = p.details ?? {};
      if (dp.passengers != null && dp.passengers !== "") details.passengers = int(dp.passengers, "Yo‘lovchilar", 1, 300);
      if (l.unit === "vehicle") {
        details.passengers ??= guests;
        if (l.seats && details.passengers > l.seats * guests) throw fail(400, `Bitta mashinada ${l.seats} kishigacha: mashinalar sonini oshiring`, "seats");
      }
      if (dp.pickup) details.pickup = str(dp.pickup, "Olib ketish manzili", 160);
      if (dp.flight) { const f = String(dp.flight).trim().toUpperCase().replace(/\s+/g, ""); if (!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(f)) throw fail(400, "Reys raqami noto‘g‘ri, masalan HY 271", "invalid"); details.flight = f; }
      if (dp.note) details.note = scan(str(dp.note, "Izoh", 300)).text;
      const channel = via.reseller ? "partner" : p.source === "ai" ? "ai" : hotel ? "hotel" : p.source === "widget" ? "widget" : "web";
      const b = { id: id("b_"), token: secret() };
      await db.tx(async () => {
        await availability.lock(l.id);
        const fresh = await catalog.published(l.id); // price and schedule as they are now that we hold the lock
        availability.check(fresh, date, time);
        const rule = (await db.one("SELECT capacity FROM slot_rules WHERE listing_id=? AND date=? AND time=?", l.id, date, time))?.capacity ?? 0;
        // A quote is the provider's own yes to this group at this time, so the usual size limit does not apply.
        if (!via.quote) {
          int(guests, "Mehmonlar soni", 1, Math.max(fresh.capacity, rule));
          if ((await availability.free(fresh, date, time, null, via.reseller?.id)) < guests) throw fail(409, "Bu vaqtda joy yetarli emas", "full");
        }
        // The price can change while the guest fills in the form. A lower one is simply charged; a higher one needs a new yes.
        const extras = extrasCost(fresh, Array.isArray(p.extras) ? p.extras.filter((x) => typeof x === "string") : [], guests);
        if (Array.isArray(p.extras) && extras.items.length !== new Set(p.extras).size) throw fail(409, "Bu qo‘shimcha xizmat endi yo‘q", "price");
        const gross = via.quote ? via.quote.total : unitPrice(fresh, date, time, guests).unit * guests + extras.total;
        // A promo code lowers the price and the platform's share by the same amount; the provider's share stays.
        const promo = p.promo && !via.reseller ? await promos.applyPromo(p.promo, fresh, gross) : null, total = gross - (promo?.discount ?? 0);
        if (Number.isInteger(p.expect_uzs) && total > p.expect_uzs) throw fail(409, "Narx o‘zgardi. Yangi narxni ko‘ring", "price");
        const s = split(gross, channel, effectivePlan({ plan: fresh.host_plan, plan_until: fresh.host_plan_until }), via.reseller?.pct ?? 0);
        if (promo) { s.total = total; s.platform -= promo.discount; }
        // A gift voucher pays part or all of the price. Nothing is taken from it until the booking is paid.
        const gift = p.voucher && !via.reseller && !via.quote ? await vouchers.voucherFor(p.voucher, total) : null;
        await db.run(`INSERT INTO bookings (id,token,listing_id,date,time,guests,guest_name,lang,channel,hotel_code,status,total_uzs,platform_uzs,hotel_uzs,host_uzs,expires_at,trip_id,guest_email,guest_phone,partner_uzs,reseller_id,reseller_uuid,extras,extras_uzs,promo_code,discount_uzs,quoted,voucher_id,voucher_uzs)
          VALUES (?,?,?,?,?,?,?,?,?,?,'pending',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          b.id, b.token, l.id, date, time, guests, name, lang(p.lang), channel, channel === "hotel" ? hotel.code : null,
          s.total, s.platform, s.hotel, s.host, new Date(Date.now() + (via.hold ?? HOLD_MIN) * 60e3).toISOString(), p.trip_id ?? null, email, phone, s.partner, via.reseller?.id ?? null, via.uuid ?? null, JSON.stringify(extras.items), extras.total, promo?.code ?? null, promo?.discount ?? 0, Boolean(via.quote), gift?.id ?? null, gift?.amount ?? 0);
        if (Object.keys(details).length) await db.run("UPDATE bookings SET details=? WHERE id=?", JSON.stringify(details), b.id);
        if (fresh.nights) await db.run("UPDATE bookings SET nights=? WHERE id=?", fresh.nights, b.id); // the stay as it was sold
        if (p.whatsapp === true && phone) await db.run("UPDATE bookings SET whatsapp=true WHERE id=?", b.id);
        changed({ id: b.id, listing_id: l.id });
      });
      return api.guestBooking(b.token);
    },

    bookingId: async (token) => (await guestOwn(token)).id,
    async guestBooking(token) {
      const b = await guestOwn(token);
      return {
        token: b.token, trip: b.trip_token, listing_id: b.listing_id, i18n: b.i18n, place: b.place, region: b.region, category: b.category, photo: b.photo, duration_min: b.duration_min,
        date: b.date, time: b.time, nights: b.nights ?? 0, guests: b.guests, guest_name: b.guest_name, lang: b.lang, channel: b.channel, hotel: b.hotel_name,
        status: isExpired(b) ? "expired" : b.status, expires_at: b.status === "pending" ? b.expires_at : null, decide_by: b.status === "paid" ? b.decide_by : null,
        total_uzs: b.total_uzs, platform_uzs: b.platform_uzs, hotel_uzs: b.hotel_uzs, host_uzs: b.host_uzs, partner_uzs: b.partner_uzs, reseller: b.reseller_name, discount_uzs: b.discount_uzs, promo: b.promo_code, instant: b.instant, quoted: b.quoted, voucher_uzs: b.voucher_uzs, due_uzs: b.total_uzs - b.voucher_uzs, telegram: Boolean(b.guest_chat), extras: b.extras, extras_uzs: b.extras_uzs,
        deposit_uzs: b.status === "pending" ? depositOf(b) : null, onsite_uzs: b.onsite_uzs, whatsapp: b.whatsapp, credit_uzs: b.guest_email && b.channel !== "partner" && !b.credit_at && ["pending", "paid", "confirmed"].includes(b.status) ? creditFor(b) : 0,
        has_email: Boolean(b.guest_email),
        // The door and the phone number are for guests who are really coming.
        meet: b.status === "confirmed" ? { host: b.host_name, address: b.address, phone: b.host_phone, lat: b.lat, lng: b.lng } : null,
        ticket: b.status === "confirmed" ? { code: b.ticket_code, used_at: b.checked_in_at } : null,
        can_revive: isExpired(b) && (await canRevive(b)), can_cancel: canCancel(b), can_move: b.status !== "pending" && canCancel(b), can_review: Boolean(canReview(b)), my_rating: b.review_rating,
        payment: await refunds.summary(b.id), messages: await msgs(b.id),
      };
    },

    /** Free cancellation up to CANCEL_HOURS before the start. Money already paid goes back. */
    async cancel(token) {
      await db.tx(async () => {
        const b = await guestOwn(token);
        if (!canCancel(b)) throw fail(409, "Bekor qilish muddati o‘tgan", "cancel");
        const r = await db.run("UPDATE bookings SET status='cancelled' WHERE id=? AND status=? AND checked_in_at IS NULL", b.id, b.status);
        if (!r.changes) throw fail(409, "Bron holati o‘zgargan", "state");
        changed(b);
        if (b.status === "pending") return;
        toGuest(b, "cancelled");
        await refunds.refundBooking(b.id, "Mehmon bekor qildi");
        toHost(b, "cancelled");
      });
      return api.guestBooking(token);
    },

    /** Moves a paid or confirmed booking to another open slot at the same price. The provider approves it again and a new ticket is issued. */
    async reschedule(token, p) {
      const { date } = p, time = String(p.time ?? "");
      await db.tx(async () => {
        const { listing_id } = await guestOwn(token);
        await availability.lock(listing_id);
        const b = await guestOwn(token);
        if (b.status === "pending" || !canCancel(b)) throw fail(409, "Ko‘chirish muddati o‘tgan", "cancel");
        if (date === b.date && time === b.time) throw bad("Boshqa vaqtni tanlang");
        const l = await catalog.published(listing_id);
        availability.check(l, date, time);
        if ((await availability.free(l, date, time, b.id, b.reseller_id)) < b.guests) throw fail(409, "Bu vaqtda joy yetarli emas", "full");
        const r = await db.run("UPDATE bookings SET date=?, time=?, status='paid', ticket_code=NULL, reminded_at=NULL, moved_at=now(), decide_by=?, asked_at=now(), decided_at=NULL WHERE id=? AND status=? AND checked_in_at IS NULL", date, time, decideBy(date, time), b.id, b.status);
        if (!r.changes) throw fail(409, "Bron holati o‘zgargan", "state");
        toHost(b, "moved");
      });
      return api.guestBooking(token);
    },

    async review(token, p) {
      const b = await guestOwn(token);
      const twice = () => fail(409, "Baho tashrifdan keyin bir marta qo‘yiladi", "review");
      if (!canReview(b)) throw twice();
      const rating = int(p.rating, "Baho", 1, 5), text = p.text ? scan(str(p.text, "Izoh", 600)).text : null; // a public review cannot carry a way to pay or reach anyone
      // Three optional detail scores, and up to four photos the route has already checked and stored.
      const aspects = {};
      for (const k of ["host", "value", "accuracy"]) if (p.aspects?.[k] != null) aspects[k] = int(p.aspects[k], "Baho", 1, 5);
      const photos = (Array.isArray(p.photos) ? p.photos : []).filter((f) => typeof f === "string" && /^[a-f0-9]{16}\.(jpg|png|webp)$/.test(f)).slice(0, 4);
      const r = await db.run("INSERT INTO reviews (booking_id,listing_id,rating,text,lang,aspects,photos) VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING", b.id, b.listing_id, rating, text, b.lang, JSON.stringify(aspects), JSON.stringify(photos));
      if (!r.changes) throw twice();
      events.emit("listing", { listing: b.listing_id });
      events.emit("review", { listing: b.listing_id });
      return api.guestBooking(token);
    },

    async decide(credential, bid, accept) {
      const h = await accounts.authHost(credential);
      await db.tx(async () => {
        const b = await byId(bid);
        if (!b || b.host_id !== h.id) throw notFound("Bron topilmadi");
        const r = await db.run("UPDATE bookings SET status=?, ticket_code=?, decide_by=NULL, decided_at=now() WHERE id=? AND status='paid'", accept ? "confirmed" : "declined", accept ? newTicketCode() : null, b.id);
        if (!r.changes) throw fail(409, "Bron holati allaqachon o‘zgargan", "state");
        if (!accept) await refunds.refundBooking(b.id, "Mezbon rad etdi");
        toGuest(b, accept ? "confirmed" : "declined");
      });
      return api.hostHome(credential);
    },
    /** Paid bookings nobody answered in time are declined and refunded, so a guest never waits for money. */
    async declineUnanswered() {
      let n = 0;
      for (const { id: bid } of await db.all("SELECT id FROM bookings WHERE status='paid' AND decide_by <= now() ORDER BY decide_by LIMIT 100")) await db.tx(async () => {
        const b = await byId(bid);
        const r = await db.run("UPDATE bookings SET status='declined', decide_by=NULL WHERE id=? AND status='paid' AND decide_by <= now()", bid);
        if (!r.changes) return;
        await refunds.refundBooking(bid, "Mezbon javob bermadi");
        toGuest(b, "declined");
        toHost(b, "unanswered");
        n++;
      });
      return n;
    },

    async message(sender, auth, p) {
      const hostId = sender === "host" ? (await accounts.authHost(auth)).id : null;
      const b = sender === "guest" ? await guestOwn(auth) : await byId(p.booking_id);
      if (!b || (hostId && b.host_id !== hostId)) throw notFound("Bron topilmadi");
      if (sender === "host") { const who = await accounts.authHost(auth); if (who.member?.role === "guide" && b.assigned_to !== who.member.id) throw notFound("Bron topilmadi"); }
      if (!["paid", "confirmed"].includes(b.status)) throw fail(409, "Yozishma to‘lovdan keyin ochiladi", "state");
      const [from, to] = sender === "guest" ? [b.lang, "uz"] : ["uz", b.lang];
      // Card and account numbers, links, e-mails and handles never pass; a phone only once the visit is confirmed, when the platform shares it anyway.
      // What is hidden is hidden before translation, so neither language nor a notification can carry it.
      const said = p.code ? null : scan(str(p.text, "Xabar", 1000), { keep: b.status === "confirmed" ? ["phone"] : [] });
      const t = await translate({ text: said?.text ?? null, code: p.code, from, to });
      if (!t.original) throw bad("Xabar kerak");
      const flags = [...(said?.found ?? [])].filter((k) => !(k === "phone" && b.status === "confirmed"));
      await db.run("INSERT INTO messages (booking_id,sender,original,lang,translated,translated_lang,engine,flags) VALUES (?,?,?,?,?,?,?,?)", b.id, sender, t.original, from, t.translated, to, t.engine, flags);
      if (flags.length) events.emit("flagged", { booking: b.id, sender, flags });
      if (sender === "guest") toHost(b, "message");
      else toGuest(b, "message", t.translated);
      return msgs(b.id);
    },

    /**
     * A guest or a provider tells the platform the other side tried to deceive them, e.g. asked to pay outside it.
     * The administrator sees the booking and its messages. One open report per side and booking.
     */
    async reportBooking(sender, auth, p = {}) {
      const hostId = sender === "host" ? (await accounts.authHost(auth)).id : null;
      const b = sender === "guest" ? await guestOwn(auth) : await byId(p.booking_id);
      if (!b || (hostId && b.host_id !== hostId)) throw notFound("Bron topilmadi");
      const details = p.details ? str(p.details, "Izoh", 600) : null;
      await db.run("INSERT INTO reports (listing_id,reason,details,booking_id,reporter) VALUES (?,'scam',?,?,?) ON CONFLICT (booking_id, reporter) WHERE booking_id IS NOT NULL AND resolved_at IS NULL DO NOTHING", b.listing_id, details, b.id, sender);
      events.emit("flagged", { booking: b.id, sender, flags: ["report"] });
      return { ok: true };
    },

    /** Confirmed visits starting within 24 hours that nobody was reminded of yet. Each is returned once. */
    async takeReminders() {
      const clock = tashkentNow().slice(0, 16), limit = tashkentNow(new Date(Date.now() + 24 * 3600e3)).slice(0, 16);
      const ids = await db.all(`UPDATE bookings SET reminded_at=now() WHERE id IN (SELECT id FROM bookings WHERE status='confirmed' AND reminded_at IS NULL AND checked_in_at IS NULL
        AND date + time::time > ?::timestamp AND date + time::time <= ?::timestamp LIMIT 200 FOR UPDATE SKIP LOCKED) RETURNING id`, clock, limit);
      return Promise.all(ids.map((r) => byId(r.id)));
    },

    /** Holds that ran out unpaid in the last two days, with an e-mail, for a visit still ahead. Each is returned once, and only while its place is free. */
    async takeRecalls() {
      const rows = await db.all(`UPDATE bookings SET recalled_at=now() WHERE id IN (SELECT b.id FROM bookings b WHERE b.status='pending' AND b.channel<>'partner' AND b.trip_id IS NULL AND b.recalled_at IS NULL AND b.guest_email IS NOT NULL
        AND b.expires_at < now() - interval '15 minutes' AND b.expires_at > now() - interval '2 days' AND b.date >= ?
        AND NOT EXISTS (SELECT 1 FROM bookings o WHERE o.listing_id=b.listing_id AND lower(o.guest_email)=lower(b.guest_email) AND o.id<>b.id AND o.status IN ('paid','confirmed') AND o.created_at >= b.created_at)
        LIMIT 100 FOR UPDATE SKIP LOCKED) RETURNING id`, today());
      const out = [];
      for (const { id: bid } of rows) { const b = await byId(bid); if (b && (await canRevive(b))) out.push(b); }
      return out;
    },
    /** Visits that ended three hours ago or more, in the last week, not yet reviewed. Each is returned once. */
    async takeFollowups() {
      const clock = tashkentNow().slice(0, 16);
      const rows = await db.all(`UPDATE bookings SET followed_at=now() WHERE id IN (SELECT b.id FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE b.status='confirmed' AND b.followed_at IS NULL AND b.guest_email IS NOT NULL
        AND b.date + b.time::time + make_interval(mins => l.duration_min + 180) <= ?::timestamp AND b.date >= ?::date - 7
        AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.booking_id=b.id) LIMIT 100 FOR UPDATE SKIP LOCKED) RETURNING id`, clock, today());
      return Promise.all(rows.map((r) => byId(r.id)));
    },
    /** A link that connects this booking to the guest's Telegram, so updates arrive there. */
    async telegramCode(token) {
      const b = await guestOwn(token);
      if (b.tg_code) return b.tg_code;
      const code = secret().slice(0, 24).replace(/[^A-Za-z0-9]/g, "x");
      await db.run("UPDATE bookings SET tg_code=COALESCE(tg_code, ?) WHERE id=?", code, b.id);
      return (await db.one("SELECT tg_code FROM bookings WHERE id=?", b.id)).tg_code;
    },
    /** Called by the bot when the guest opens that link. */
    async linkGuestChat(code, chat) {
      const b = typeof code === "string" ? await db.one(`${BOOKING} WHERE b.tg_code=?`, code) : null;
      if (!b) return null;
      await db.run("UPDATE bookings SET guest_chat=? WHERE id=?", String(chat), b.id);
      return b;
    },
    /** iCalendar file for a paid or confirmed booking. */
    async calendar(token) {
      const b = await guestOwn(token);
      if (!["paid", "confirmed"].includes(b.status)) throw fail(409, "Bron faol emas", "state");
      return ics([{ ...b, summary: b.i18n[b.lang].title }]);
    },
    /** Every coming visit of a provider, for the calendar on their phone. First name only: the feed lives on other companies' servers. */
    async hostCalendar(token) {
      const h = await accounts.hostByCalendar(token);
      const rows = await db.all(`${BOOKING} WHERE l.host_id=? AND b.status IN ('paid','confirmed') AND b.date >= ? ORDER BY b.date, b.time LIMIT 500`, h.id, today());
      return ics(rows.map((b) => ({ ...b, summary: `${b.status === "paid" ? "Javob kutmoqda: " : ""}${b.i18n.uz.title} (${b.guest_name.split(/\s+/)[0]}, ${b.guests} kishi)` })));
    },

    // ---- QR tickets ----------------------------------------------------------------------------
    /** Looks a ticket up for its own provider. Other providers get the same answer as for a made-up code. */
    async ticket(credential, raw) {
      const h = await accounts.authHost(credential), code = cleanTicketCode(raw);
      const b = code.length === 12 ? await db.one(`${BOOKING} WHERE b.ticket_code=?`, code) : null;
      if (!b || b.host_id !== h.id || (h.member?.role === "guide" && b.assigned_to !== h.member.id)) throw fail(404, "Chipta topilmadi. Kodni tekshiring", "ticket");
      const d = today();
      const state = b.status !== "confirmed" ? "void" : b.checked_in_at ? "used" : b.date > d ? "early" : b.date < d ? "late" : "valid";
      return { code, state, title: b.i18n.uz.title, guest_name: b.guest_name, guests: b.guests, date: b.date, time: b.time, lang: b.lang, checked_in_at: b.checked_in_at, onsite_uzs: b.onsite_uzs };
    },
    async checkIn(credential, raw) {
      const t = await api.ticket(credential, raw);
      const why = { used: "Bu chipta allaqachon ishlatilgan", early: `Bu chipta ${t.date} kuni uchun`, late: `Bu chipta muddati o‘tgan: ${t.date}`, void: "Bron bekor qilingan, chipta yaroqsiz" };
      if (t.state !== "valid") throw fail(409, why[t.state], "ticket");
      const r = await db.run("UPDATE bookings SET checked_in_at=now() WHERE ticket_code=? AND status='confirmed' AND checked_in_at IS NULL", t.code);
      if (!r.changes) throw fail(409, why.used, "ticket"); // another phone scanned it a moment earlier
      changed(await db.one("SELECT id, listing_id FROM bookings WHERE ticket_code=?", t.code));
      return api.ticket(credential, raw);
    },

    // ---- used by payments, inside the payment's own transaction ----------------------------------
    async forPayment(token) {
      const b = await guestOwn(token);
      if (b.status !== "pending") throw fail(409, "Bu bron to‘lov kutmayapti", "state");
      // An expired hold may still be paid while its place is free: the guest gets a fresh half hour.
      if (isExpired(b)) { if (!(await canRevive(b))) throw fail(410, "Bron muddati tugagan", "expired"); await api.extendHold(b.id); }
      return { id: b.id, total_uzs: b.total_uzs, voucher_uzs: b.voucher_uzs, due_uzs: b.total_uzs - b.voucher_uzs, deposit_uzs: depositOf(b), lang: b.lang, title: b.i18n[b.lang]?.title ?? b.i18n.en.title };
    },
    /** Whether money for this booking can still be accepted. An expired hold is fine while the place is free. */
    async canPay(bid) {
      const b = await byId(bid);
      if (!b || b.status !== "pending") return false;
      if (!isExpired(b)) return true;
      return canRevive(b);
    },
    extendHold: (bid) => db.run("UPDATE bookings SET expires_at=GREATEST(expires_at, now() + interval '30 minutes') WHERE id=? AND status='pending'", bid),
    /** 'paid', or 'late' when the place is gone and the money must go back. */
    async markPaid(bid) {
      const first = await byId(bid);
      if (!first) return "late";
      await availability.lock(first.listing_id);
      const b = await byId(bid);
      if (b.status === "paid" || b.status === "confirmed") return "paid";
      if (b.status !== "pending" || (isExpired(b) && !(await canRevive(b)))) return "late";
      if (!(await vouchers.takeVoucher(b))) return "late"; // the voucher was spent elsewhere meanwhile: the money goes back
      await rewardReferrer(b);
      if (b.instant || b.quoted) { // the provider chose to accept every paid booking at once, or already agreed to this quote
        await db.run("UPDATE bookings SET status='confirmed', expires_at=NULL, decide_by=NULL, asked_at=now(), decided_at=now(), ticket_code=? WHERE id=?", newTicketCode(), bid);
        toHost(b, "booking");
        toGuest(b, "confirmed");
        return "paid";
      }
      await db.run("UPDATE bookings SET status='paid', expires_at=NULL, decide_by=?, asked_at=now() WHERE id=?", decideBy(b.date, b.time), bid);
      toHost(b, "booking");
      toGuest(b, "paid");
      return "paid";
    },
    /**
     * A day after a visit that happened and was paid for, the traveller gets SilkRoad credit for the next one.
     * Each booking is looked at once; a refunded, resold or e-mail-less booking earns nothing.
     */
    async takeCredits() {
      const cut = tashkentNow(new Date(Date.now() - 24 * 3600e3)).slice(0, 16), out = [];
      const due = await db.all(`SELECT b.id FROM bookings b WHERE b.status='confirmed' AND b.credit_at IS NULL AND (b.checked_in_at < now() - interval '1 day' OR b.date + b.time::time <= ?::timestamp) ORDER BY b.date LIMIT 200`, cut);
      for (const { id: bid } of due) {
        const r = await db.tx(async () => {
          const b = await db.one("UPDATE bookings SET credit_at=now() WHERE id=? AND credit_at IS NULL RETURNING *", bid);
          if (!b || !b.guest_email || b.channel === "partner") return null;
          const paid = await db.one(`SELECT 1 x FROM payment_items i JOIN payments p ON p.id=i.payment_id WHERE i.booking_id=? AND p.paid_at IS NOT NULL AND p.provider NOT IN ('reseller')
            AND NOT EXISTS (SELECT 1 FROM refunds f WHERE f.payment_id=p.id AND f.booking_id=i.booking_id)`, bid);
          const amount = creditFor(b);
          if (!paid || amount <= 0) return null;
          const v = await vouchers.addCredit({ email: b.guest_email, name: b.guest_name, lang: b.lang, amount, months: LOYALTY.months });
          return { email: b.guest_email, name: b.guest_name, lang: b.lang, amount, token: v.token, code: v.code, balance: v.balance_uzs };
        });
        if (r) out.push(r);
      }
      return out;
    },
    tellGuest: async (bid, type) => { const b = await byId(bid); if (b) toGuest(b, type); },
    /** A refund started in the payment company's cabinet is allowed until the visit. */
    async canRefund(bid) {
      const b = await byId(bid);
      return Boolean(b) && !b.checked_in_at && (["cancelled", "declined"].includes(b.status) || startsAt(b.date, b.time) > new Date());
    },
    async moneyReturned(bid) {
      const b = await byId(bid);
      const r = await db.run("UPDATE bookings SET status='cancelled', expires_at=NULL WHERE id=? AND status IN ('paid','confirmed') AND checked_in_at IS NULL", bid);
      if (r.changes) { toHost(b, "cancelled"); toGuest(b, "declined"); }
    },
  };
  /** A friend paid with a guest's shared code: the guest gets a code of their own for next time. Once per booking, never for oneself. */
  async function rewardReferrer(b) {
    if (!b.promo_ref || !b.promo_owner || (b.guest_email && b.guest_email.toLowerCase() === b.promo_owner.toLowerCase())) return;
    const r = await db.run("UPDATE bookings SET rewarded_at=now() WHERE id=? AND rewarded_at IS NULL", b.id);
    if (r.changes) events.emit("reward", { to: b.promo_owner, from: b.promo_ref, lang: (await db.one("SELECT lang FROM bookings WHERE id=?", b.promo_ref))?.lang ?? "en" });
  }
  async function canRevive(b) {
    if (startsAt(b.date, b.time) <= new Date()) return false;
    const l = await listingOf(b.listing_id);
    return (await availability.free(l, b.date, b.time, b.id, b.reseller_id)) >= b.guests;
  }
  return api;
}
