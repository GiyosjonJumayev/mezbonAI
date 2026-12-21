// The agency portal: a travel agency or hotel that sells our providers' offers signs in with its key, sees each offer at the
// public price and at its trade price, books for its travellers, and gets one numbered invoice per month.
// Booking goes through the same hold-and-confirm path as the OCTO API, so both follow one set of rules.
import { randomUUID } from "node:crypto";
import { CATEGORIES, LANGS, REGIONS } from "../lib/i18n.mjs";
import { addDays, bad, fail, isDate, known, secret, sha256, str, today } from "../lib/util.mjs";
import { cleanEmail } from "./mail.mjs";
import { ON_SALE } from "./catalog.mjs";
import { unitPrice } from "./pricing.mjs";

const DAYS = 30, KEY = /^sr_[\w-]{32}$/, MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const net = (n, pct) => n - Math.round((n * pct) / 100);
const monthStart = (m) => `${m}-01`;
const nextMonth = (m) => { const [y, mo] = m.split("-").map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`; };
const thisMonth = () => today().slice(0, 7);
/** "SR-2026-000042": the year it was issued and the number, which runs without gaps. */
const invoiceName = (n, at) => `SR-${String(at).slice(0, 4)}-${String(n).padStart(6, "0")}`;

export function createAgencies({ db, audit, availability, resellers, config }) {
  const operator = () => ({ name: config.operator?.name ?? null, address: config.operator?.address ?? null, inn: config.operator?.inn ?? null, email: config.operator?.email ?? null, phone: config.operator?.phone ?? null });
  const card = (r) => ({ id: r.id, name: r.name, pct: r.pct, legal_name: r.legal_name, inn: r.inn, address: r.address, email: r.email });
  const offerRow = async (lid) => {
    const l = typeof lid === "string" ? await db.one(`SELECT l.*, h.name host_name FROM listings l JOIN hosts h ON h.id=l.host_id WHERE ${ON_SALE} AND l.resell AND l.id=?`, lid) : null;
    if (!l) throw fail(404, "This offer is not open to agencies", "notfound");
    return l;
  };
  // An agency booking as the portal shows it: no other agency's and no provider's private data.
  const BOOKING = `SELECT b.id, b.token, b.listing_id, b.date, b.time, b.guests, b.guest_name, b.guest_email, b.status, b.total_uzs, b.partner_uzs, b.reseller_ref, b.ticket_code, b.checked_in_at, b.created_at, b.expires_at, l.i18n->'en'->>'title' title, l.place
    FROM bookings b JOIN listings l ON l.id=b.listing_id`;
  const view = (b) => ({
    id: b.id, listing_id: b.listing_id, title: b.title, place: b.place, date: b.date, time: b.time, guests: b.guests, guest_name: b.guest_name, ref: b.reseller_ref,
    status: b.status === "confirmed" && b.checked_in_at ? "used" : b.status, total_uzs: b.total_uzs, net_uzs: b.total_uzs - b.partner_uzs, commission_uzs: b.partner_uzs,
    ticket: b.status === "confirmed" ? b.ticket_code : null, ticket_url: b.status === "confirmed" ? `${config.publicUrl}/?b=${b.token}&ticket=1&lang=en` : null, created_at: b.created_at,
  });

  const api = {
    // ---- signing in -----------------------------------------------------------------------------------
    /** The key an administrator gave the agency opens a browser session; only the key's and the session's hashes are stored. */
    async agencySignIn(key) {
      const r = KEY.test(String(key ?? "")) ? await db.one("SELECT * FROM resellers WHERE key_hash=? AND active", sha256(key)) : null;
      if (!r) throw fail(401, "The key is not valid or was revoked", "auth");
      const token = secret();
      await db.run("INSERT INTO agency_sessions (token_hash, reseller_id, expires_at) VALUES (?,?, now() + make_interval(days => ?))", sha256(token), r.id, DAYS);
      await db.run("DELETE FROM agency_sessions WHERE expires_at < now()");
      await audit(`reseller:${r.id}`, "agency_sign_in", r.id);
      return { token, maxAge: DAYS * 86400, agency: card(r) };
    },
    async agencyOf(token) {
      const r = token ? await db.one("SELECT r.* FROM agency_sessions s JOIN resellers r ON r.id=s.reseller_id WHERE s.token_hash=? AND s.expires_at > now() AND r.active", sha256(token)) : null;
      if (!r) throw fail(401, "Please sign in again", "auth");
      return r;
    },
    agencySignOut: (token) => (token ? db.run("DELETE FROM agency_sessions WHERE token_hash=?", sha256(token)) : null),

    // ---- the agency's own details -----------------------------------------------------------------------
    async agencyHome(r) {
      const m = thisMonth(), sums = await db.one(`SELECT COUNT(*) FILTER (WHERE status IN ('paid','confirmed'))::int bookings, COALESCE(SUM(guests) FILTER (WHERE status IN ('paid','confirmed')),0)::int guests,
          COALESCE(SUM(total_uzs) FILTER (WHERE status IN ('paid','confirmed')),0)::bigint gross, COALESCE(SUM(partner_uzs) FILTER (WHERE status IN ('paid','confirmed')),0)::bigint commission
        FROM bookings WHERE reseller_id=? AND created_at >= ?::date AND created_at < ?::date`, r.id, monthStart(m), monthStart(nextMonth(m)));
      return { agency: card(r), month: m, ...sums, gross: Number(sums.gross), commission: Number(sums.commission), operator: operator(), draft: !config.legalReviewed };
    },
    async agencyDetails(r, p = {}) {
      const legal = str(p.legal_name, "Legal name", 160), inn = String(p.inn ?? "").replace(/\s/g, ""), address = str(p.address, "Address", 240), email = cleanEmail(p.email);
      if (!/^\d{9}$/.test(inn)) throw bad("The INN (STIR) has 9 digits");
      if (!email) throw bad("An e-mail for invoices is needed");
      await db.run("UPDATE resellers SET legal_name=?, inn=?, address=?, email=? WHERE id=?", legal, inn, address, email, r.id);
      return card({ ...r, legal_name: legal, inn, address, email });
    },

    // ---- offers and times -------------------------------------------------------------------------------
    async agencyOffers(r, { region, category } = {}) {
      const rg = known(REGIONS, region), c = known(CATEGORIES, category);
      const rows = await db.all(`SELECT l.*, h.name host_name FROM listings l JOIN hosts h ON h.id=l.host_id WHERE ${ON_SALE} AND l.resell AND (?::text IS NULL OR l.region=?) AND (?::text IS NULL OR l.category=?) ORDER BY l.region, l.published_at DESC LIMIT 300`, rg, rg, c, c);
      const kept = await db.all("SELECT listing_id, places, date_from, date_to, release_days FROM allotments WHERE reseller_id=? AND ended_at IS NULL AND date_to >= ? ORDER BY date_from", r.id, today());
      return rows.map((l) => ({ held: kept.filter((a) => a.listing_id === l.id).map(({ listing_id, ...a }) => a), id: l.id, title: l.i18n.en.title, i18n: l.i18n, region: l.region, category: l.category, place: l.place, host: l.host_name, duration_min: l.duration_min, capacity: l.capacity, unit: l.unit ?? "person", instant: l.instant, suits: l.suits ?? [],
        photo: l.photos[0] ?? null, price_uzs: l.price_uzs, net_uzs: net(l.price_uzs, r.pct) }));
    },
    /** Free places for a few days, with the price per person (or car) for this many guests and the agency's trade price. */
    async agencyTimes(r, lid, { date, guests } = {}) {
      const l = await offerRow(lid), from = isDate(date) && date >= today() && date <= addDays(today(), 366) ? date : today(), n = Math.min(Math.max(1, Number(guests) || 1), l.capacity);
      const days = await availability.slots(l, from, 7, null, r.id); // places kept for this agency count as free for it
      return { id: l.id, title: l.i18n.en.title, capacity: l.capacity, guests: n, days: days.map((d) => ({ date: d.date, times: d.times.map((t) => { const p = unitPrice(l, d.date, t.time, n); return { time: t.time, free: t.free, held: t.held ?? 0, unit_uzs: p.unit, net_uzs: net(p.unit, r.pct) }; }) })) };
    },

    /** The whole price of one visit for this many guests: public and trade. The time must have room today. */
    async agencyPrice(r, { listing_id, date, time, guests }) {
      const l = await offerRow(listing_id), title = l.i18n.en.title;
      if (!isDate(date) || date < today()) throw bad(`${title}: choose a date`);
      if (guests > l.capacity) throw bad(`${title}: up to ${l.capacity} guests`);
      const slot = (await availability.slots(l, date, 1, null, r.id))[0]?.times.find((x) => x.time === time);
      if (!slot || slot.free < guests) throw fail(409, `${title}: no room at this time`, "full");
      const unit = unitPrice(l, date, time, guests).unit, n = l.unit === "vehicle" ? 1 : guests;
      return { title, public_uzs: unit * n, net_uzs: net(unit, r.pct) * n };
    },

    // ---- booking ---------------------------------------------------------------------------------------
    /** Holds the places and confirms them at once, with the traveller's name; the agency pays on its monthly invoice. */
    async agencyBook(r, p = {}) {
      const l = await offerRow(p.listing_id), guests = Number(p.guests);
      if (!isDate(p.date) || !/^\d{2}:\d{2}$/.test(String(p.time ?? ""))) throw bad("Choose a date and a time");
      if (!Number.isInteger(guests) || guests < 1 || guests > l.capacity) throw bad(`From 1 to ${l.capacity} guests`);
      const name = str(p.guest_name, "Traveller's name", 80), lang = LANGS.includes(p.lang) ? p.lang : "en";
      const ref = p.ref == null || p.ref === "" ? null : str(p.ref, "Your reference", 80);
      const uuid = randomUUID(), [first, ...rest] = name.split(/\s+/);
      const octo = { productId: l.id, optionId: "DEFAULT", availabilityId: `${p.date}T${p.time}+05:00`, unitItems: Array.from({ length: guests }, () => ({ unitId: "adult" })), uuid };
      try {
        await resellers.reserve(r, octo, true);
        await resellers.confirm(r, uuid, { resellerReference: ref, contact: { fullName: name, firstName: first, lastName: rest.join(" ") || null, emailAddress: p.email || null, phoneNumber: p.phone || null, locales: [lang] } }, true);
      } catch (e) { throw e.octo ? fail(e.octo.error === "INVALID_AVAILABILITY_ID" ? 409 : 400, e.octo.errorMessage, e.octo.error === "INVALID_AVAILABILITY_ID" ? "full" : "bad") : e; }
      return view(await db.one(`${BOOKING} WHERE b.reseller_id=? AND b.reseller_uuid=?`, r.id, uuid));
    },
    async agencyBookings(r, { month } = {}) {
      const m = MONTH.test(month ?? "") ? month : null;
      const rows = await db.all(`${BOOKING} WHERE b.reseller_id=? AND b.status <> 'pending' AND (?::date IS NULL OR (b.created_at >= ?::date AND b.created_at < ?::date)) ORDER BY b.date DESC, b.time DESC LIMIT 500`,
        r.id, m && monthStart(m), m && monthStart(m), m && monthStart(nextMonth(m)));
      return rows.map(view);
    },
    async agencyCancel(r, bid) {
      const b = await db.one("SELECT reseller_uuid FROM bookings WHERE id=? AND reseller_id=?", String(bid ?? ""), r.id);
      if (!b) throw fail(404, "Booking not found", "notfound");
      try { await resellers.cancel(r, b.reseller_uuid, true); } catch (e) { throw e.octo ? fail(409, "This booking can no longer be cancelled (24 hours before, or after the visit)", "state") : e; }
      return view(await db.one(`${BOOKING} WHERE b.id=?`, bid));
    },

    // ---- invoices ---------------------------------------------------------------------------------------
    /** What a month owes so far: sold and not given back. A finished month can be issued as an invoice. */
    async agencyStatement(r, month) {
      if (!MONTH.test(month ?? "")) throw bad("Month as 2026-11");
      const issued = await db.one("SELECT * FROM agency_invoices WHERE reseller_id=? AND month=?::date", r.id, monthStart(month));
      if (issued) return api.invoiceView(issued);
      const rows = await db.all(`${BOOKING} WHERE b.reseller_id=? AND b.status IN ('paid','confirmed') AND b.created_at >= ?::date AND b.created_at < ?::date ORDER BY b.created_at`, r.id, monthStart(month), monthStart(nextMonth(month)));
      const lines = rows.map((b) => ({ booking: b.id, date: b.date, time: b.time, title: b.title, guests: b.guests, traveller: b.guest_name, ref: b.reseller_ref, gross_uzs: b.total_uzs, commission_uzs: b.partner_uzs, payable_uzs: b.total_uzs - b.partner_uzs }));
      const sum = (k) => lines.reduce((s, x) => s + x[k], 0);
      return { id: null, number: null, month, lines, gross_uzs: sum("gross_uzs"), commission_uzs: sum("commission_uzs"), payable_uzs: sum("payable_uzs"), buyer: card(r), seller: operator(), can_issue: month < thisMonth() && lines.length > 0, draft: !config.legalReviewed };
    },
    /** Issues the invoice for a finished month: numbered once, kept as it was. Asking again gives the same invoice. */
    async issueInvoice(r, month) {
      const s = await api.agencyStatement(r, month);
      if (s.id) return s;
      if (!(month < thisMonth())) throw fail(409, "A month is invoiced after it ends", "state");
      if (!s.lines.length) throw fail(409, "Nothing was sold this month", "state");
      if (!r.legal_name || !r.inn) throw fail(409, "Add your legal name and INN (STIR) first", "details");
      const row = await db.tx(async () => {
        const again = await db.one("SELECT * FROM agency_invoices WHERE reseller_id=? AND month=?::date FOR UPDATE", r.id, monthStart(month));
        if (again) return again;
        const { n } = await db.one("SELECT nextval('agency_invoice_no') n");
        return db.one(`INSERT INTO agency_invoices (id, number, reseller_id, month, lines, gross_uzs, commission_uzs, payable_uzs, buyer, seller) VALUES (?,?,?,?::date,?,?,?,?,?,?) ON CONFLICT (reseller_id, month) DO NOTHING RETURNING *`,
          invoiceName(n, today()), n, r.id, monthStart(month), JSON.stringify(s.lines), s.gross_uzs, s.commission_uzs, s.payable_uzs, JSON.stringify(s.buyer), JSON.stringify(s.seller));
      });
      const done = row ?? (await db.one("SELECT * FROM agency_invoices WHERE reseller_id=? AND month=?::date", r.id, monthStart(month)));
      await audit(`reseller:${r.id}`, "invoice_issued", done.id);
      return api.invoiceView(done);
    },
    invoiceView: (v) => ({ id: v.id, number: Number(v.number), month: String(v.month).slice(0, 7), lines: v.lines, gross_uzs: Number(v.gross_uzs), commission_uzs: Number(v.commission_uzs), payable_uzs: Number(v.payable_uzs), buyer: v.buyer, seller: v.seller, issued_at: v.issued_at, paid_at: v.paid_at, can_issue: false, draft: !config.legalReviewed }),
    agencyInvoices: async (r) => (await db.all("SELECT * FROM agency_invoices WHERE reseller_id=? ORDER BY month DESC", r.id)).map(api.invoiceView),
    /** One line per booking, for an accountant or for upload to an e-invoicing service. Values that could start a formula are quoted safely. */
    invoiceCsv(v) {
      const cell = (x) => { let s = x == null ? "" : String(x); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      const head = ["invoice", "month", "booking", "visit_date", "time", "offer", "guests", "traveller", "your_reference", "gross_uzs", "agency_commission_uzs", "payable_uzs"];
      const rows = v.lines.map((x) => [v.id ?? "statement", v.month, x.booking, x.date, x.time, x.title, x.guests, x.traveller, x.ref, x.gross_uzs, x.commission_uzs, x.payable_uzs]);
      return "﻿" + [head, ...rows, [v.id ?? "statement", v.month, "TOTAL", "", "", "", "", "", "", v.gross_uzs, v.commission_uzs, v.payable_uzs]].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
    },

    // ---- administrators -------------------------------------------------------------------------------
    adminInvoices: async () => (await db.all("SELECT i.*, r.name agency FROM agency_invoices i JOIN resellers r ON r.id=i.reseller_id ORDER BY i.number DESC LIMIT 300")).map((v) => ({ ...api.invoiceView(v), agency: v.agency })),
    async adminInvoicePaid(iid, paid) {
      const v = await db.one("UPDATE agency_invoices SET paid_at = CASE WHEN ? THEN COALESCE(paid_at, now()) ELSE NULL END WHERE id=? RETURNING *", Boolean(paid), String(iid ?? ""));
      if (!v) throw fail(404, "Topilmadi", "notfound");
      await audit("admin", paid ? "invoice_paid" : "invoice_unpaid", v.id);
      return api.invoiceView(v);
    },
  };
  return api;
}

