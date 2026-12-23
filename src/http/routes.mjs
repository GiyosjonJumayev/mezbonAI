// Every JSON endpoint. A handler gets { id, q, body, key, ip, label, session } and returns what to send.
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { aiEnabled } from "../ai/claude.mjs";
import { CANCEL_HOURS, LOYALTY } from "../domain/bookings.mjs";
import { MAX_PHOTOS, SUITS } from "../domain/catalog.mjs";
import { asHost } from "../domain/accounts.mjs";
import { cleanEmail } from "../domain/mail.mjs";
import { COMMISSIONS, KINDS } from "../domain/partners.mjs";
import { BOOST, HOTEL_FEE, PLANS } from "../domain/plans.mjs";
import { THEMES } from "../lib/themes.mjs";
import { VOUCHER } from "../domain/vouchers.mjs";
import { AD_PLANS, AD_TRIAL_DAYS } from "../domain/ads.mjs";
import { SITES } from "../lib/heritage.mjs";
import { upcoming } from "../lib/events.mjs";
import { arrivalGuide } from "../lib/arrival.mjs";
import { COUNTRIES } from "../../public/countries.js";
import { clean } from "./media.mjs";
import { CATEGORIES, LANGS, LANG_NAMES, PHRASES, PROVIDER_TYPES, REGIONS, REGION_NAMES, UI } from "../lib/i18n.mjs";
import { fail, today } from "../lib/util.mjs";
import { CITIES, COUNTRY, MAX_LINES, MEMORY, PROMO_KINDS, cityName, templatePromo } from "../lib/promo.mjs";
import { counter, limiter } from "./guard.mjs";

function sniffImage(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ".jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) return ".png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return ".webp";
  return null;
}

export function createRoutes({ media, committee, investors, wallet, tours, maps, sights, core, payments, admin, stats, console: desk, metrics, partners, stage, resellers, agencies, quotes, visits, pilot, promos, config, db, push, mail, rates, photos }) {
  mkdirSync(photos, { recursive: true });
  const limitAi = limiter(20, 60e3), limitSignup = limiter(10, 10 * 60e3), limitLogin = limiter(20, 10 * 60e3), limitTicket = limiter(60, 60e3), limitAdmin = limiter(5, 15 * 60e3), limitReport = limiter(5, 3600e3), limitLetter = limiter(6, 3600e3), limitStage = limiter(10, 3600e3), limitPay = limiter(20, 60e3), limitMail = limiter(5, 10 * 60e3), limitAddress = limiter(3, 3600e3), limitBook = limiter(20, 10 * 60e3), limitTrip = limiter(5, 10 * 60e3);
  const limitCode = limiter(10, 3600e3), limitPromo = limiter(15, 10 * 60e3), newSearch = counter(1, 10 * 60e3), limitGuide = limiter(40, 3600e3), limitTour = limiter(10, 3600e3), limitGeo = limiter(20, 60e3), limitReveal = limiter(30, 3600e3), limitChat = limiter(30, 60e3), limitPlan = limiter(30, 3600e3), limitTranslate = limiter(60, 10 * 60e3), limitLead = limiter(240, 60e3), seenOnce = counter(1, 30 * 60e3); // one visitor repeating a search is one signal of demand
  const limitStay = limiter(40, 10 * 60e3); // passport details and lesson tests: a few corrections, not a guessing game
  // Promo texts: the public demo writes with AI a few times an hour per visitor and within a daily budget, then with ready phrases.
  const promoVisitor = counter(3, 3600e3), promoBudget = counter(150, 24 * 3600e3), promoHost = counter(30, 24 * 3600e3), limitVideo = limiter(30, 10 * 60e3);
  const limitTyping = limiter(30, 60e3); // "writing…" is sent at most every few seconds by a page
  const newView = counter(1, 30 * 60e3);
  const placeVisit = counter(1, 24 * 3600e3); // one visitor per place per day
  const dropPhoto = (f) => (f ? unlink(path.join(photos, path.basename(f))).catch(() => {}) : null);
  const tripView = async (token) => { const { id, ...t } = await core.trip(token); return { ...t, payMethods: payments.tripMethods() }; };
  /** A code to type, and a link, to confirm a provider's address. */
  const sendVerify = async (key, address) => {
    const { email, token } = await core.askEmail(key, address);
    if (!token) return false;
    const code = await core.emailCode((await core.authHost(key)).id, email, "verify");
    return mail.queue(email, `SilkRoad: tasdiqlash kodi ${code}`, { title: "Emailni tasdiqlang", lines: [`Tasdiqlash kodi: ${code}`, "Kodni kabinetga yozing yoki pastdagi tugmani bosing. Shundan keyin yangi bronlar haqida xabar va kirish kodi shu manzilga keladi."], button: { text: "Tasdiqlash", url: `${config.publicUrl}/mezbon#email=${token}` } });
  };
  /** An invitation to a team, or a sign-in link for a member. */
  const mailTeam = (r, kind) => mail.queue(r.email, kind === "invite" ? `SilkRoad: ${r.host} sizni jamoaga taklif qildi` : "SilkRoad: kabinetga kirish havolasi", {
    title: kind === "invite" ? `${r.host} jamoasiga taklif` : "Kirish havolasi",
    lines: kind === "invite" ? [`${r.host} sizni SilkRoad kabinetiga jamoa a’zosi sifatida taklif qildi.`, "Havola 7 kun amal qiladi va bir marta ishlaydi. Parol kerak emas: keyingi safar kirish uchun shu emailga havola so‘raysiz."] : [`${r.host} kabinetiga kirish uchun pastdagi tugmani bosing.`, "Havola 30 daqiqa amal qiladi va bir marta ishlaydi. Agar siz so‘ramagan bo‘lsangiz, bu xatni e’tiborsiz qoldiring."],
    button: { text: kind === "invite" ? "Jamoaga qo‘shilish" : "Kirish", url: `${config.publicUrl}/mezbon#jamoa=${r.token}` } });
  const signedIn = async (session, opening) => { const s = await opening; session.set(s.token, s.maxAge); return s.host; };

  const open = {
    "GET /healthz": async () => ({ ok: await db.ping() }),
    "GET /api/config": () => ({ telegramBot: config.telegramToken && config.telegramBot, whatsapp: Boolean(config.whatsapp), loyaltyPct: LOYALTY.pct, suits: SUITS, wallet: { google: Boolean(wallet?.google), apple: Boolean(wallet?.apple) }, voucher: VOUCHER, boost: BOOST, adPlans: AD_PLANS, adTrialDays: AD_TRIAL_DAYS, sites: SITES.map((x) => ({ id: x.id, region: x.region, name: Object.fromEntries(Object.entries(x.i18n).map(([g, v]) => [g, v.name])) })), themes: THEMES, langs: LANGS, langNames: LANG_NAMES, regions: REGIONS, regionNames: REGION_NAMES, categories: CATEGORIES, ui: UI, phrases: PHRASES, providerTypes: PROVIDER_TYPES, plans: PLANS, hotelFee: HOTEL_FEE, cancelHours: CANCEL_HOURS, maxPhotos: MAX_PHOTOS, ai: aiEnabled(), payMethods: payments.methods(), testPayments: config.testPayments, fx: rates.get(), mail: mail.on, demoSite: config.demoSite, stage: config.stage, commissions: COMMISSIONS, partnerKinds: KINDS }),
    "GET /api/listings": async ({ q, ip }) => {
      const f = { region: q.get("region"), category: q.get("category"), date: q.get("date"), guests: Number(q.get("guests")), suits: q.get("suits"), lang: q.get("lang"), source: q.get("source") === "ai" ? "ai" : "web" };
      return core.search({ ...f, log: newSearch([ip, f.source, f.region, f.category].join("|")) });
    },
    "GET /api/next": ({ q }) => core.nextTimes((q.get("ids") ?? "").split(","), { date: q.get("date"), guests: Number(q.get("guests")) }),
    "POST /api/listings/:id/waitlist": ({ id, body, ip }) => {
      if (!mail.on) throw fail(404, "Topilmadi", "notfound");
      limitMail(ip);
      if (typeof body.email === "string") limitAddress(`wait|${body.email.trim().toLowerCase()}`);
      return core.joinWaitlist(id, body);
    },
    "POST /api/promo/check": ({ body, ip }) => { limitPromo(ip); return promos.checkPromo(body.code, body.listing_id); },
    "POST /api/listings/:id/group": ({ id, body, ip }) => { limitMail(ip); if (typeof body.email === "string") limitAddress(`group|${body.email.trim().toLowerCase()}`); return core.askGroup(id, body); },
    "GET /api/requests/:id": ({ id }) => core.groupRequest(id),
    "POST /api/requests/:id/book": ({ id, body, ip }) => { limitBook(ip); return core.bookQuote(id, body); },
    "POST /api/bookings/:id/referral": async ({ id }) => promos.referralCode(await core.byId(await core.bookingId(id))),
    "POST /api/vouchers": ({ body, ip }) => { limitBook(ip); return core.createVoucher(body); },
    "GET /api/vouchers/:id": ({ id }) => core.voucher(id),
    "POST /api/vouchers/:id/pay": ({ id, body, ip }) => { limitPay(ip); return payments.startVoucher(id, body.method); },
    "POST /api/vouchers/:id/refresh": async ({ id, ip }) => { limitPay(ip); const v = await db.one("SELECT id FROM vouchers WHERE token=?", id); if (v) await payments.refresh("voucher", v.id); return core.voucher(id); },
    "POST /api/voucher/check": ({ body, ip }) => { limitPromo(ip); return core.checkVoucher(body.code); },
    "POST /api/bookings/:id/telegram": async ({ id }) => { if (!config.telegramToken || !config.telegramBot) throw fail(404, "Topilmadi", "notfound"); return { url: `https://t.me/${config.telegramBot}?start=g_${await core.telegramCode(id)}` }; },
    "GET /api/panel/report": ({ q }) => metrics.regionReport(q.get("region"), Number(q.get("days")) || 90),
    "POST /api/listings/:id/question": ({ id, body, ip }) => { limitMail(ip); if (typeof body.email === "string") limitAddress(`q|${body.email.trim().toLowerCase()}`); return core.askQuestion(id, body); },
    // Guests: a code by e-mail, then their bookings and saved offers follow them to any device.
    "POST /api/guest/code": async ({ body, ip }) => {
      limitMail(ip);
      if (typeof body.email === "string") limitAddress(`g|${body.email.trim().toLowerCase()}`);
      const c = await core.guestCode(body.email);
      if (c) { const g = LANGS.includes(body.lang) ? body.lang : "en"; await mail.queue(c.email, `SilkRoad: ${c.code}`, { title: UI.myBookings[g], lines: [`${UI.codeLabel[g]}: ${c.code}`, UI.guestCodeText[g]] }, g); }
      return { ok: true };
    },
    "POST /api/guest/in": async ({ body, ip, guest }) => { limitLogin(ip); if (typeof body.email === "string") limitCode(`gc|${body.email.trim().toLowerCase()}`); const s = await core.guestSignIn(body.email, body.code); guest.set(s.token, s.maxAge); return { email: s.email }; },
    "GET /api/guest": async ({ guest }) => core.guestHome(await core.guestBy(guest.token)),
    "POST /api/guest/saved": async ({ body, guest }) => ({ saved: await core.guestSave(await core.guestBy(guest.token), body) }),
    "POST /api/guest/out": async ({ guest }) => { await core.guestSignOut(guest.token); guest.set("", 0); return { ok: true }; },
    "POST /api/waitlist/:id/leave": ({ id }) => core.leaveWaitlist(id),
    "GET /api/listings/:id": async ({ id, q, ip }) => {
      const l = await core.listing(id);
      if (q.get("lang") && newView([ip, id].join("|"))) await core.view(id, q.get("lang")); // only the traveller site sends lang
      return l;
    },
    "GET /api/listings/:id/availability": ({ id, q }) => core.availability(id, q.get("from"), Number(q.get("days")) || 21),
    "GET /api/providers/:id": async ({ id, q }) => ({ ...(await core.provider(id)), ad: await core.adOf(id, q.get("lang")) }),
    // Guides, tour companies and hosts who advertise: for a historic site, a region or the directory.
    "GET /api/ads": ({ q }) => core.ads({ site: q.get("site"), region: q.get("region"), type: q.get("type"), language: q.get("language"), lang: q.get("lang"), limit: Number(q.get("limit")) || 12 }),
    "POST /api/ads/:id/seen": ({ id, body, ip }) => (seenOnce([ip, "ad", id, body.kind].join("|")) ? core.adCount(id, body.kind) : { ok: true }),
    "POST /api/providers/:id/seen": ({ id, ip }) => (seenOnce([ip, "profile", id].join("|")) ? core.profileSeen(id) : { ok: true }),
    "POST /api/providers/:id/contacts": ({ id, ip }) => { limitReveal(ip); return core.revealContacts(id); },
    "POST /api/providers/:id/lead": ({ id, body, ip }) => { limitMail(ip); if (typeof body.email === "string") limitAddress(`lead|${body.email.trim().toLowerCase()}`); return core.askLead(id, body); },
    // Conversations: the traveller holds a secret link; every message is read in each side's own language.
    "GET /api/legal/:id": ({ id, q }) => core.legalDoc(id, q.get("lang")),
    "GET /api/arrival": ({ q }) => arrivalGuide(LANGS.includes(q.get("lang")) ? q.get("lang") : "en", COUNTRIES),
    "GET /api/help": ({ q }) => core.help(q.get("lang")),
    "POST /api/support": ({ body, ip }) => { limitMail(ip); if (typeof body.email === "string") limitAddress(`support|${body.email.trim().toLowerCase()}`); return core.supportAsk(body); },
    "POST /api/team/login": async ({ body, ip }) => {
      limitMail(ip);
      if (typeof body.email === "string") limitAddress(`team|${body.email.trim().toLowerCase()}`);
      for (const r of await core.teamLoginLinks(body.email)) await mailTeam(r, "login");
      return { ok: true }; // the same answer whether or not the address is in a team
    },
    "POST /api/team/join": async ({ body, ip, label, session }) => { limitLogin(ip); const s = await core.joinTeam(body.token, label); session.set(s.token, s.maxAge); return { member: s.member, host: s.host }; },
    "POST /api/chats": ({ body, ip }) => { limitMail(ip); if (typeof body.email === "string") limitAddress(`chat|${body.email.trim().toLowerCase()}`); return core.startChat(body.host_id, body); },
    "POST /api/chats/list": ({ body }) => core.chatSummaries(body.tokens),
    "GET /api/chats/:id": ({ id }) => core.guestThread(id),
    "POST /api/chats/:id": ({ id, body }) => { limitChat(id); return core.guestSend(id, body); },
    "POST /api/chats/:id/lang": ({ id, body }) => core.guestLang(id, body.lang),
    "POST /api/chats/:id/typing": ({ id }) => { limitTyping(id); return core.chatTyping({ token: id }); },
    "POST /api/bookings/:id/chat": ({ id }) => core.bookingChat({ bookingToken: id }),
    "POST /api/chats/:id/translate": ({ id, body, ip }) => { limitTranslate(ip); return core.translateFor({ token: id }, body.message, body.to); },
    "GET /api/guest/chats": async ({ guest }) => core.guestChats((await core.guestBy(guest.token)).email),
    "GET /api/geo": ({ q, ip }) => { limitGeo(ip); return maps.search(q.get("q"), q.get("lang") ?? "uz"); },
    "GET /api/events": ({ q }) => ({ events: upcoming(today(), { region: Object.hasOwn(REGIONS, q.get("region") ?? "") ? q.get("region") : null }).map(({ id, region, kind, from, to, month, last, name, photo, categories, source }) => ({ id, region, kind, from, to, month, last: last ?? null, name, photo, categories: categories ?? null, source: source ?? null })) }),
    "GET /api/places": ({ q }) => core.placesList(q.get("lang"), { region: q.get("region") || null, kind: q.get("kind") || null }),
    "GET /api/sights/:id/credit": async ({ id }) => (sights.has(id) ? Promise.race([sights.credit(id), new Promise((ok) => setTimeout(ok, 4000, null))]) : null),
    "GET /api/places/:id": async ({ id, q }) => { const p = await core.placeDetail(id, q.get("lang")); return { ...p, credit: !p.photos.some((x) => x.commons) ? null : await Promise.race([sights.credit(id), new Promise((ok) => setTimeout(ok, 4000, null))]) }; },
    // One visitor per place per day is counted; the address is kept in memory only for that day.
    "POST /api/places/:id/seen": ({ id, ip }) => (placeVisit(`${ip}|${id}`) ? core.placeSeen(id) : { ok: true }),
    "GET /api/heritage": ({ q }) => core.heritageList(q.get("lang")),
    "GET /api/heritage/:id": ({ id, q }) => core.heritageSite(id, q.get("lang")),
    "POST /api/heritage/:id/ask": ({ id, body, ip }) => { limitAi(ip); limitGuide(ip); return core.heritageAsk(id, body); },
    // One count per visitor, site and kind each half hour: reloading a page does not inflate the numbers.
    "POST /api/heritage/:id/seen": ({ id, body, ip }) => (seenOnce([ip, id, body.kind].join("|")) ? core.heritageCount(id, body.kind) : { ok: true }),
    "POST /api/tours": async ({ body, ip }) => { limitTour(ip); const t = tours.create(body.site); await core.heritageCount(t.site, "group"); return t; },
    "GET /api/tours/:id": ({ id }) => tours.get(id),
    "POST /api/tours/:id": ({ id, body, ip }) => { limitLead(ip); return tours.update(id, body); },
    "POST /api/tours/:id/end": ({ id, body }) => tours.end(id, body.key),
    "GET /api/trips/packages": () => core.packages(),
    "POST /api/trips/plan": ({ body, ip }) => { limitAi(ip); return core.planTrip(body); },
    "POST /api/trips": async ({ body, ip }) => { limitTrip(ip); return tripView((await core.bookTrip(body)).token); },
    "GET /api/trips/:id": ({ id }) => tripView(id),
    "POST /api/trips/:id/pay": async ({ id, body, ip }) => { limitPay(ip); return payments.startTrip(await core.trip(id), body.method); },
    "POST /api/trips/:id/refresh": async ({ id, ip }) => { limitPay(ip); await payments.refresh("trip", (await core.trip(id)).id); return tripView(id); },
    "POST /api/listings/:id/report": ({ id, body, ip }) => { limitReport(ip); return core.report(id, body); },
    "GET /api/hotels": () => core.hotels(),
    "GET /api/hotels/:id": async ({ id }) => { const h = await core.hotel(id); if (!h) throw fail(404, "Mehmonxona topilmadi", "notfound"); return h; },
    "GET /api/panel": async ({ q }) => {
      const { platform, ...p } = await core.panel({ days: Number(q.get("days")) || 0, demo: q.get("demo") !== "0" });
      return config.testPayments ? { ...p, platform } : p; // platform income is for the demo, never public in production
    },
    "GET /api/impact": () => metrics.impact(),
    "GET /api/investors": () => investors.investorSummary(),
    // The secret travels in the body, never in an address a server or browser history would keep.
    "POST /api/investors/live": ({ body, ip }) => { limitLogin(ip); return investors.investorLive(body.key, body.days); },
    // The Tourism Committee's read-only link; the secret travels in the body.
    "POST /api/committee/report": ({ body, ip }) => { limitLogin(ip); return committee.observerReport(body.key, { days: body.days, region: body.region }); },
    "POST /api/partners/preview": ({ body }) => partners.previewLetter(body),
    "POST /api/partners": ({ body, ip }) => { limitLetter(ip); return partners.signLetter(body); },
    "GET /api/partners/:id": ({ id }) => partners.letter(id),
    "POST /api/partners/:id/withdraw": ({ id }) => partners.withdrawLetter(id),
    "POST /api/stage/start": async ({ ip, label, session }) => {
      if (!config.stage) throw fail(404, "Topilmadi", "notfound");
      limitStage(ip);
      const s = await stage.startStage(label);
      session.set(s.token, s.maxAge);
      return { listing: s.listing, day: s.day, host: s.host.name };
    },
    "GET /feeds/products.json": () => core.feed(),
    "POST /api/find": ({ body, ip }) => { limitMail(ip); if (typeof body.email === "string") limitAddress(`find|${body.email.trim().toLowerCase()}`); return mail.findBookings(body.email, body.lang); },
    "GET /api/push/key": () => ({ key: push.publicKey }),
  };

  const guest = {
    "POST /api/bookings": ({ body, ip }) => { limitBook(ip); const { trip_id, ...b } = body; return core.book(b); }, // `via` is never taken from a visitor
    "GET /api/bookings/:id": ({ id }) => core.guestBooking(id),
    "GET /api/bookings/:id/stay": ({ id }) => core.guestStay(id),
    "POST /api/bookings/:id/stay": ({ id, body, ip }) => { limitStay(ip); return core.saveStay(id, body); },
    // ---- the agency portal: its own session cookie, opened with the key an administrator gave the agency ----
    "POST /api/agency/sign-in": async ({ body, ip, agencyCookie }) => { limitLogin(ip); const s = await agencies.agencySignIn(body.key); agencyCookie.set(s.token, s.maxAge); return { agency: s.agency }; },
    "POST /api/agency/sign-out": async ({ agencyCookie }) => { await agencies.agencySignOut(agencyCookie.token); agencyCookie.set("", 0); return { ok: true }; },
    "GET /api/agency/me": async ({ agencyCookie }) => agencies.agencyHome(await agencies.agencyOf(agencyCookie.token)),
    "POST /api/agency/details": async ({ agencyCookie, body }) => agencies.agencyDetails(await agencies.agencyOf(agencyCookie.token), body),
    "GET /api/agency/offers": async ({ agencyCookie, q }) => agencies.agencyOffers(await agencies.agencyOf(agencyCookie.token), { region: q.get("region"), category: q.get("category") }),
    "GET /api/agency/offers/:id/times": async ({ agencyCookie, id, q }) => agencies.agencyTimes(await agencies.agencyOf(agencyCookie.token), id, { date: q.get("date"), guests: q.get("guests") }),
    "POST /api/agency/bookings": async ({ agencyCookie, body, ip }) => { const r = await agencies.agencyOf(agencyCookie.token); limitBook(ip); return agencies.agencyBook(r, body); },
    "GET /api/agency/bookings": async ({ agencyCookie, q }) => agencies.agencyBookings(await agencies.agencyOf(agencyCookie.token), { month: q.get("month") }),
    "POST /api/agency/bookings/:id/cancel": async ({ agencyCookie, id }) => agencies.agencyCancel(await agencies.agencyOf(agencyCookie.token), id),
    "GET /api/agency/statements/:id": async ({ agencyCookie, id }) => agencies.agencyStatement(await agencies.agencyOf(agencyCookie.token), id),
    "POST /api/agency/statements/:id/issue": async ({ agencyCookie, id }) => agencies.issueInvoice(await agencies.agencyOf(agencyCookie.token), id),
    "GET /api/agency/quotes": async ({ agencyCookie }) => quotes.agencyQuotes(await agencies.agencyOf(agencyCookie.token)),
    "POST /api/agency/quotes": async ({ agencyCookie, body }) => quotes.saveQuote(await agencies.agencyOf(agencyCookie.token), null, body),
    "POST /api/agency/quotes/:id": async ({ agencyCookie, id, body }) => quotes.saveQuote(await agencies.agencyOf(agencyCookie.token), id, body),
    "POST /api/agency/quotes/:id/withdraw": async ({ agencyCookie, id }) => quotes.withdrawQuote(await agencies.agencyOf(agencyCookie.token), id),
    "POST /api/agency/quotes/:id/book": async ({ agencyCookie, id, body, ip }) => { const r = await agencies.agencyOf(agencyCookie.token); limitBook(ip); return quotes.bookQuoted(r, id, body); },
    /** The client's page. The agency looking at its own quote does not count as the client opening it. */
    "GET /api/quotes/:id": async ({ id, agencyCookie }) => { const q = await quotes.clientQuote(id); if (!agencyCookie.token) await quotes.quoteOpened(id); return q; },
    "POST /api/quotes/:id/accept": ({ id, body, ip }) => { limitBook(ip); return quotes.acceptQuote(id, body); },
    "GET /api/agency/invoices": async ({ agencyCookie }) => agencies.agencyInvoices(await agencies.agencyOf(agencyCookie.token)),
    "POST /api/bookings/:id/wallet/google": ({ id, ip }) => { if (!wallet?.google) throw fail(404, "Topilmadi", "notfound"); limitPay(ip); return wallet.google(id); },
    "POST /api/bookings/:id/pay": ({ id, body, ip }) => { limitPay(ip); return payments.startBooking(id, body.method, body.part); },
    /** After coming back from the payment page: asks the payment company instead of trusting the address bar. */
    "POST /api/bookings/:id/refresh": async ({ id, ip }) => { limitPay(ip); await payments.refresh("booking", await core.bookingId(id)); return core.guestBooking(id); },
    "POST /api/bookings/:id/cancel": ({ id }) => core.cancel(id),
    "POST /api/bookings/:id/reschedule": ({ id, body }) => core.reschedule(id, body),
    // A review may bring up to four photos, made smaller on the phone; hidden GPS data is removed before they are kept.
    "POST /api/bookings/:id/review": async ({ id, body }) => {
      const raw = Array.isArray(body.photos) ? body.photos.slice(0, 4) : [], names = [];
      try {
        for (const data of raw) {
          const buf = Buffer.from(String(data ?? ""), "base64"), ext = sniffImage(buf);
          if (!ext) throw fail(400, "Faqat JPG, PNG yoki WebP rasm", "media");
          if (buf.length > 1.5e6) throw fail(400, "Rasm juda katta", "media");
          const name = randomBytes(8).toString("hex") + ext;
          await writeFile(path.join(photos, name), clean(buf, ext));
          names.push(name);
        }
        return await core.review(id, { ...body, photos: names });
      } catch (e) { await Promise.all(names.map(dropPhoto)); throw e; }
    },
    "POST /api/assistant/plan": ({ body, ip }) => { limitAi(ip); limitPlan(ip); return core.assistPlan(body); },
    "GET /api/listings/:id/reviews": ({ id, q }) => core.reviewDetails(id, q.get("lang")),
    "POST /api/reviews/:id/translate": ({ id, body, ip }) => { limitTranslate(ip); return core.translateReview(id, body.to); },
    "POST /api/bookings/:id/messages": ({ id, body, ip }) => { limitAi(ip); return core.message("guest", id, body); },
    /** "The host asked me to pay outside the platform": goes to the administrator with the booking's messages. */
    "POST /api/bookings/:id/report": ({ id, body, ip }) => { limitReport(ip); return core.reportBooking("guest", id, body); },
    "POST /api/push/guest/:id": async ({ id, body }) => push[body.off ? "unsubscribe" : "subscribe"]("guest", await core.bookingId(id), body.off ?? body.subscription),
  };

  const auth = {
    "POST /api/hosts": async ({ body, ip, label, session }) => {
      limitSignup(ip);
      const email = body.email ? cleanEmail(body.email) : null; // checked before the account exists, so a typo stops nothing half-made
      const h = await core.createHost(body.name, { type: body.type ?? "artisan" });
      const s = await core.openSession(h.id, label);
      session.set(s.token, s.maxAge);
      const sent = email && mail.on ? await sendVerify(s.token, email) : false;
      return { ...h, email_sent: Boolean(sent) };
    },
    "POST /api/auth/key": ({ body, ip, label, session }) => { limitLogin(ip); return signedIn(session, core.signIn(body.key, label)); },
    "POST /api/auth/link": ({ body, ip, label, session }) => { limitLogin(ip); return signedIn(session, core.useLink(body.token, label)); },
    /** The same answer whether or not the address belongs to a provider. */
    "POST /api/auth/email": async ({ body, ip }) => {
      limitMail(ip);
      const to = cleanEmail(body.email);
      if (!to) throw fail(400, "Email kerak", "email");
      limitAddress(`host|${to.toLowerCase()}`);
      const h = await core.hostByEmail(to);
      if (h) { // a code to type on any device, and a link for this one
        const code = await core.emailCode(h.id, h.email, "login");
        await mail.queue(h.email, `SilkRoad: kirish kodi ${code}`, { title: "Kabinetga kirish", lines: [`Kirish kodi: ${code}`, "Kod 10 daqiqa amal qiladi. Yoki pastdagi tugmani bosing: havola 15 daqiqa ichida bir marta ishlaydi.", "Siz so‘ramagan bo‘lsangiz, e’tibor bermang: kabinetingiz xavfsiz."], button: { text: "Kirish", url: `${config.publicUrl}/mezbon#kirish=${await core.loginLink(asHost(h.id))}` } });
      }
      return { ok: true };
    },
    "POST /api/auth/code": ({ body, ip, label, session }) => {
      limitLogin(ip);
      if (typeof body.email === "string") limitCode(`code|${body.email.trim().toLowerCase()}`);
      return signedIn(session, core.signInWithCode(body.email, body.code, label));
    },
    "POST /api/host/email/code": ({ key, body, ip }) => { limitLogin(ip); return core.verifyEmailCode(key, body.code); },
    "POST /api/auth/email-confirm": ({ body, ip }) => { limitLogin(ip); return core.confirmEmail(body.token); },
    "POST /api/host/contact": ({ key, body }) => core.setContact(key, body),
    "POST /api/host/email": async ({ key, body, ip }) => {
      limitMail(ip);
      await sendVerify(key, body.email);
      return { ok: true };
    },
    "POST /api/auth/sign-out": async ({ session }) => { await core.signOut(session.token); session.set("", 0); return { ok: true }; },
    "POST /api/auth/rotate": async ({ key, ip, label, session }) => {
      limitLogin(ip);
      const { key: fresh } = await core.rotateKey(key);
      const s = await core.signIn(fresh, label);
      session.set(s.token, s.maxAge);
      return { key: fresh };
    },
    "POST /api/auth/passkey/options": ({ ip }) => { limitLogin(ip); return core.passkeyLoginOptions(); },
    "POST /api/auth/passkey": ({ body, ip, label, session }) => { limitLogin(ip); return signedIn(session, core.passkeyLogin(body, label)); },
    // Confirming again before a sensitive change: a passkey of this account, a code to its confirmed e-mail, or the backup key.
    "GET /api/host/reauth": ({ key }) => core.reauthWays(key),
    "POST /api/host/reauth/options": ({ key, ip }) => { limitLogin(ip); return core.reauthOptions(key); },
    "POST /api/host/reauth/passkey": ({ key, body, ip }) => { limitLogin(ip); return core.reauthPasskey(key, body); },
    "POST /api/host/reauth/email": async ({ key, ip }) => {
      limitMail(ip);
      const h = await core.authHost(key);
      limitAddress(`reauth|${h.id}`);
      const { email, code } = await core.reauthCode(key);
      await mail.queue(email, `SilkRoad: tasdiqlash kodi ${code}`, { title: "O‘zingizni tasdiqlang", lines: [`Tasdiqlash kodi: ${code}`, "Kod 10 daqiqa amal qiladi. U bank hisobi, email, telefon yoki passkey’ni o‘zgartirish uchun so‘raldi.", "Siz so‘ramagan bo‘lsangiz, kodni hech kimga bermang va passkey bilan kirib «Hammasidan chiqish» tugmasini bosing."] });
      return { ok: true, sent: mail.on };
    },
    "POST /api/host/reauth/code": async ({ key, body, ip }) => { limitLogin(ip); limitCode(`reauth|${(await core.authHost(key)).id}`); return core.reauthWithCode(key, body.code); },
    "POST /api/host/reauth/key": ({ key, body, ip }) => { limitLogin(ip); return core.reauthWithKey(key, String(body.key ?? "").trim().replace(/^.*#kirish=/, "")); },
    "POST /api/host/passkeys/options": ({ key }) => core.passkeyRegisterOptions(key),
    "POST /api/host/passkeys": ({ key, body }) => core.passkeyRegister(key, body),
    "POST /api/host/passkeys/remove": ({ key, body }) => core.passkeyRemove(key, body.id),
  };

  const host = {
    "GET /api/host": ({ key }) => core.hostHome(key),
    "GET /api/host/account": ({ key }) => core.account(key),
    "GET /api/host/balance": ({ key }) => payments.hostBalance(key),
    "POST /api/host/calendar-link": async ({ key }) => ({ url: `${config.publicUrl}/calendar/${await core.calendarLink(key)}.ics` }),
    "POST /api/host/drafts": ({ key, body, ip }) => { limitAi(ip); return core.createDraft(key, body.transcript); },
    "POST /api/host/listings/:id": ({ key, id, body }) => core.updateListing(key, id, body),
    "POST /api/host/listings/:id/publish": ({ key, id }) => core.publish(key, id),
    "POST /api/host/listings/:id/pause": ({ key, id }) => core.pause(key, id),
    "POST /api/host/listings/:id/delete": async ({ key, id }) => { await Promise.all((await core.deleteDraft(key, id)).photos.map(dropPhoto)); return { ok: true }; },
    "POST /api/host/listings/:id/photo": async ({ key, id, body }) => {
      await core.ownListing(key, id); // before anything touches the disk
      const buf = Buffer.from(String(body.data ?? ""), "base64"), ext = sniffImage(buf);
      if (!ext) throw fail(400, "Faqat JPG, PNG yoki WebP rasm");
      const name = randomBytes(8).toString("hex") + ext;
      await writeFile(path.join(photos, name), buf);
      try { return await core.addPhoto(key, id, name); } catch (e) { await dropPhoto(name); throw e; }
    },
    "POST /api/host/listings/:id/photo-remove": async ({ key, id, body }) => { const l = await core.removePhoto(key, id, body.file); await dropPhoto(body.file); return l; },
    "POST /api/host/listings/:id/photo-cover": ({ key, id, body }) => core.coverPhoto(key, id, body.file),
    "POST /api/push/host": async ({ key, body }) => push[body.off ? "unsubscribe" : "subscribe"]("host", (await core.authHost(key)).id, body.off ?? body.subscription),
    "POST /api/host/bookings/:id/accept": ({ key, id }) => core.decide(key, id, true),
    "POST /api/host/bookings/:id/decline": ({ key, id }) => core.decide(key, id, false),
    "POST /api/host/bookings/:id/report": ({ key, id, body, ip }) => { limitReport(ip); return core.reportBooking("host", key, { ...body, booking_id: id }); },
    "POST /api/host/bookings/:id/messages": ({ key, id, body, ip }) => { limitAi(ip); return core.message("host", key, { ...body, booking_id: id }); },
    "GET /api/host/listings/:id/calendar": ({ key, id, q }) => core.slotCalendar(key, id, q.get("from"), Number(q.get("days")) || 14),
    "POST /api/host/listings/:id/slot": ({ key, id, body }) => core.setSlot(key, id, body),
    "GET /api/host/tickets/:id": ({ key, id, ip }) => { limitTicket(ip); return core.ticket(key, id); },
    "POST /api/host/tickets/:id/check-in": ({ key, id }) => core.checkIn(key, id),
    "GET /api/promo": () => ({ cities: CITIES, country: COUNTRY }),
    /** Ready-made words for a video played on the page, in every language: no AI, nothing claimed. */
    "GET /api/promo/words": ({ q }) => {
      const kind = q.get("kind"), city = String(q.get("city") ?? "").slice(0, 40), lines = Number(q.get("lines"));
      if (![...PROMO_KINDS, MEMORY].includes(kind) || !city || !Number.isInteger(lines) || lines < 0 || lines > MAX_LINES) throw fail(400, "Noto‘g‘ri so‘rov", "bad");
      return { texts: templatePromo({ kind, city, name: "", lines, langs: LANGS }), city: Object.fromEntries(LANGS.map((l) => [l, cityName(city, l)])), country: COUNTRY };
    },
    "POST /api/promo/texts": ({ body, ip }) => { limitVideo(ip); return core.promoDemo(body, promoVisitor(ip) && promoBudget("all")); },
    "POST /api/host/promo/texts": async ({ key, body, ip }) => { limitAi(ip); const h = await core.authHost(key); return core.promoWrite(key, body, promoHost(h.id)); },
    "POST /api/host/listings/:id/video-remove": async ({ key, id, body }) => { const f = await core.promoRemove(key, id, body.lang); if (f) await media.remove([f]); return { ok: true }; },
    "GET /api/host/academy": ({ key }) => core.academy(key),
    "POST /api/host/academy/:id": ({ key, id, body, ip }) => { limitStay(ip); return core.takeLesson(key, id, body); },
    "GET /api/host/stays": ({ key }) => core.hostStays(key),
    "GET /api/host/stays/:id": ({ key, id }) => core.hostStay(key, id),
    "POST /api/host/stays/:id": ({ key, id, body }) => core.markStay(key, id, body),
    "GET /api/host/analytics": ({ key, q }) => core.analytics(key, Number(q.get("days")) || 30),
    "GET /api/host/intelligence": ({ key }) => core.intelligence(key),
    "GET /api/host/assistant": ({ key }) => core.assistantBrief(key),
    "POST /api/host/assistant": ({ key, body, ip }) => { limitAi(ip); return core.assistantChat(key, body); },
    "POST /api/host/assistant/apply": ({ key, body, ip }) => { limitAi(ip); return core.assistantApply(key, body); },
    "GET /api/host/plans": async ({ key }) => { const p = await core.plans(key); return { ...p, payMethods: payments.methods() }; },
    "GET /api/host/requests": ({ key }) => core.groupRequests(key),
    "POST /api/host/requests/:id": ({ key, id, body }) => core.answerGroup(key, id, body),
    "POST /api/host/listings/:id/boost": ({ key, id, body, ip }) => { limitPay(ip); return payments.startBoost(key, id, body.method); },
    "POST /api/host/bank": ({ key, body }) => core.setBank(key, body),
    "GET /api/host/questions": ({ key }) => core.questions(key),
    "GET /api/host/place": ({ key }) => core.myPlace(key),
    "POST /api/host/place": ({ key, body }) => core.setPlace(key, body),
    "POST /api/host/work": ({ key, body }) => core.setWork(key, body),
    "GET /api/host/ad": ({ key }) => core.myAd(key),
    "POST /api/host/ad": ({ key, body }) => core.saveAd(key, body),
    "POST /api/host/ad/pause": ({ key, body }) => core.pauseAd(key, body.paused),
    "POST /api/host/ad/trial": ({ key }) => core.startTrial(key),
    "POST /api/host/ad/pay": ({ key, body, ip }) => { limitPay(ip); return payments.startAd(key, body.period, body.method); },
    "GET /api/host/leads": ({ key }) => core.leads(key),
    "GET /api/host/chats": ({ key }) => core.hostChats(key),
    // The team: invitations and sign-in links go to the member's own e-mail.
    "GET /api/host/team": ({ key }) => core.teamMembers(key),
    "GET /api/host/channels": ({ key, q }) => resellers.hostChannels(key, Number(q.get("days")) || 90),
    "POST /api/host/listings/:id/resell": ({ key, id, body }) => resellers.setResell(key, id, body.on),
    "GET /api/host/allotments": ({ key }) => resellers.hostAllotments(key),
    "POST /api/host/allotments": ({ key, body }) => resellers.giveAllotment(key, body),
    "POST /api/host/allotments/:id/end": ({ key, id }) => resellers.endAllotment(key, id),
    "POST /api/host/team": async ({ key, body }) => { const r = await core.invite(key, body); await mailTeam(r, "invite"); return core.teamMembers(key); },
    "POST /api/host/team/:id": ({ key, id, body }) => core.updateMember(key, id, body),
    "POST /api/host/team/:id/resend": async ({ key, id }) => { await mailTeam(await core.resendInvite(key, id), "invite"); return { ok: true }; },
    "POST /api/host/bookings/:id/assign": ({ key, id, body }) => core.assignBooking(key, id, body.member ?? null),
    "GET /api/host/reviews": ({ key }) => core.hostReviews(key),
    "POST /api/host/reviews/:id/reply": ({ key, id, body }) => core.replyReview(key, id, body.text),
    "GET /api/host/chats/:id": ({ key, id }) => core.hostThread(key, id),
    "POST /api/host/chats/:id": ({ key, id, body }) => core.hostSend(key, id, body),
    "POST /api/host/chats/:id/translate": ({ key, id, body, ip }) => { limitTranslate(ip); return core.translateFor({ credential: key, conversation: id }, body.message, body.to); },
    "POST /api/host/chats/:id/block": ({ key, id, body }) => core.blockChat(key, id, body.blocked),
    "POST /api/host/chats/:id/typing": ({ key, id }) => { limitTyping(`h|${id}`); return core.chatTyping({ credential: key, conversation: id }); },
    "POST /api/host/bookings/:id/chat": ({ key, id }) => core.bookingChat({ credential: key, bookingId: id }),
    "GET /api/host/replies": ({ key }) => core.hostReplies(key),
    "POST /api/host/replies": ({ key, body }) => core.addReply(key, body),
    "POST /api/host/replies/:id/delete": ({ key, id }) => core.deleteReply(key, id),
    "POST /api/host/chat-lang": ({ key, body }) => core.setChatLang(key, body.lang),
    "GET /api/host/stats": ({ key, q }) => core.profileStats(key, Number(q.get("days")) || 30),
    "POST /api/host/photos": async ({ key, body }) => {
      await core.authHost(key);
      const buf = Buffer.from(String(body.data ?? ""), "base64"), ext = sniffImage(buf);
      if (!ext) throw fail(400, "Faqat JPG, PNG yoki WebP rasm");
      if (buf.length > 3e6) throw fail(400, "Rasm juda katta");
      const name = randomBytes(8).toString("hex") + ext;
      await writeFile(path.join(photos, name), buf);
      try { return await core.addProfilePhoto(key, name); } catch (e) { await dropPhoto(name); throw e; }
    },
    "POST /api/host/photos/remove": async ({ key, body }) => { const r = await core.removeProfilePhoto(key, String(body.file ?? "")); await dropPhoto(r.removed); return { photos: r.photos }; },
    "POST /api/host/leads/:id": ({ key, id, body }) => core.answerLead(key, id, body.text),
    /** The historic-site pages of the regions where this provider sells: they show the provider's offers. */
    "GET /api/host/heritage": async ({ key }) => {
      const h = await core.authHost(key), regions = (await db.all("SELECT DISTINCT region FROM listings WHERE host_id=? AND status='published'", h.id)).map((r) => r.region);
      const st = await core.heritageStats(30);
      return { days: st.days, regions, sites: st.sites.filter((x) => regions.includes(x.region)) };
    },
    "POST /api/host/questions/:id": ({ key, id, body }) => core.answerQuestion(key, id, body.text),
    "POST /api/host/profile": ({ key, body }) => core.setProfile(key, body),
    "POST /api/host/avatar": async ({ key, body }) => {
      await core.authHost(key);
      const buf = Buffer.from(String(body.data ?? ""), "base64"), ext = sniffImage(buf);
      if (!ext) throw fail(400, "Faqat JPG, PNG yoki WebP rasm");
      if (buf.length > 3e6) throw fail(400, "Rasm juda katta");
      const name = randomBytes(8).toString("hex") + ext;
      await writeFile(path.join(photos, name), buf);
      const { old } = await core.setAvatar(key, name);
      await dropPhoto(old);
      return { avatar: name };
    },
    "POST /api/host/plans/:id/pay": ({ key, id, body, ip }) => { limitPay(ip); return payments.startPlan(key, id, body.method); },
    "POST /api/host/plans/refresh": async ({ key, ip }) => { limitPay(ip); await payments.refresh("plan", (await core.authHost(key)).id); return core.plans(key); },
  };

  // Everything below needs an administrator session; `admin: true` is checked before the handler runs.
  const adminOnly = {
    "GET /api/admin": () => admin.overview(),
    "GET /api/admin/payouts": () => payments.payoutList({ held: true }),
    "POST /api/admin/payouts": async ({ body }) => { // recorded after the bank carried out the list
      if (!Array.isArray(body.items) || !body.items.length || typeof body.reference !== "string") throw fail(400, "Ro‘yxat va bank hujjati raqami kerak");
      await db.tx(async () => { for (const x of body.items.slice(0, 1000)) await payments.recordPayout(x.id, x.amount_uzs, body.reference); }); // all or nothing, like the bank list
      return { ok: true, count: body.items.length };
    },
    "GET /api/admin/promos": async () => ({ list: await promos.promos(), referral: await promos.referralTotals() }),
    "POST /api/admin/promos": ({ body }) => promos.createPromo(body),
    "POST /api/admin/promos/:id": ({ id, body }) => promos.setPromo(id, body),
    "GET /api/admin/resellers": () => resellers.resellers(),
    "GET /api/admin/invoices": () => agencies.adminInvoices(),
    "POST /api/admin/invoices/:id": ({ id, body }) => agencies.adminInvoicePaid(id, body.paid),
    "POST /api/admin/resellers": ({ body }) => resellers.createReseller(body),
    "POST /api/admin/resellers/:id": ({ id, body }) => resellers.setReseller(id, body),
    "GET /api/admin/partners": async () => ({ totals: await partners.letterTotals(), list: await partners.partners() }),
    "POST /api/admin/partners/:id": ({ id, body }) => partners.setPartner(id, body),
    "GET /api/admin/ads": () => core.adminAds(),
    "GET /api/admin/support": () => core.adminSupport(),
    "POST /api/admin/support/:id": ({ id, body }) => core.adminSupportDone(id, body.done !== false),
    "GET /api/admin/profiles": ({ q }) => core.adminProfiles(Number(q.get("days")) || 30),
    "POST /api/admin/ads/:id/stop": ({ id, body }) => core.adminStopAd(id, body.reason),
    "POST /api/admin/hosts/:id/licence": ({ id, body }) => core.adminLicence(id, body.ok),
    "GET /api/admin/heritage": ({ q }) => core.heritageStats(Number(q.get("days")) || 30),
    // Places to visit: edit the guide, add places, upload and order photos.
    "GET /api/admin/places": () => core.adminPlaces(),
    "GET /api/admin/places/:id": ({ id }) => core.adminPlace(id),
    "POST /api/admin/places": ({ body }) => core.savePlace(null, body),
    "POST /api/admin/places/:id": ({ id, body }) => core.savePlace(id, body),
    "POST /api/admin/places/:id/hide": ({ id, body }) => core.hidePlace(id, body.on !== false),
    "POST /api/admin/places/:id/commons": ({ id, body }) => core.setCommonsHidden(id, body.hidden !== false),
    "POST /api/admin/places/:id/photo": async ({ id, body }) => {
      await core.adminPlace(id); // before anything touches the disk
      const buf = Buffer.from(String(body.data ?? ""), "base64"), ext = sniffImage(buf);
      if (!ext) throw fail(400, "Faqat JPG, PNG yoki WebP rasm", "media");
      if (buf.length > 2.5e6) throw fail(400, "Rasm juda katta (2,5 MB gacha)", "media");
      const name = randomBytes(8).toString("hex") + ext;
      await writeFile(path.join(photos, name), clean(buf, ext)); // hidden GPS data is removed
      try { return await core.addPlacePhoto(id, name, body.credit); } catch (e) { await dropPhoto(name); throw e; }
    },
    "POST /api/admin/places/:id/photo-remove": async ({ id, body }) => { const r = await core.removePlacePhoto(id, String(body.photo ?? "")); await dropPhoto(r.removed); return r.place; },
    "POST /api/admin/places/:id/photo-cover": ({ id, body }) => core.coverPlacePhoto(id, String(body.photo ?? "")),
    // ---- visits to providers' homes, and the pilot ----
    "GET /api/admin/visits": () => visits.visits(),
    "POST /api/admin/visits": ({ body }) => visits.saveVisit(body),
    "POST /api/admin/visits/:id/photo": ({ id, body }) => visits.visitPhoto(id, body.n, async (add) => {
      const buf = Buffer.from(String(body.data ?? ""), "base64"), ext = sniffImage(buf);
      if (!ext) throw fail(400, "Faqat JPG, PNG yoki WebP rasm");
      const name = randomBytes(8).toString("hex") + ext;
      await writeFile(path.join(photos, name), buf);
      try { await add(name); } catch (e) { await dropPhoto(name); throw e; }
    }),
    "POST /api/admin/visits/:id/finish": ({ id }) => visits.finishVisit(id),
    "GET /api/admin/visits/:id/signature": ({ id }) => visits.visitSignature(id),
    "POST /api/admin/visits/:id/withdraw": ({ id }) => visits.withdrawVisit(id),
    "GET /api/admin/pilot": () => pilot.pilot(),
    "POST /api/admin/pilot": ({ body }) => pilot.setPilotGoals(body.goals),
    "GET /api/admin/committee": ({ q }) => committee.committeeReport({ days: Number(q.get("days")) || 90, region: q.get("region") || null }),
    "GET /api/admin/observer-links": () => committee.observerLinks(),
    "POST /api/admin/observer-links": ({ body }) => committee.createObserverLink(body),
    "POST /api/admin/observer-links/:id/revoke": ({ id }) => committee.revokeObserverLink(id),
    "GET /api/admin/investor-links": () => investors.investorLinks(),
    "POST /api/admin/investor-links": ({ body }) => investors.createInvestorLink(body),
    "POST /api/admin/investor-links/:id/revoke": ({ id }) => investors.revokeInvestorLink(id),
    "GET /api/admin/metrics": ({ q }) => metrics.investor({ days: Number(q.get("days")) || 90, sample: q.get("sample") === "1" }),
    "GET /api/admin/hosts": ({ q }) => admin.hosts(q.get("q") ?? ""),
    // The dashboard: numbers by period, activity, region and provider; money; the verification queue; activities.
    "GET /api/admin/stats": ({ q }) => stats.dashboard({ period: q.get("period") ?? "day", category: q.get("category") || null, region: q.get("region") || null, host: q.get("host") || null, sample: q.get("sample") === "1" }),
    "GET /api/admin/stays": ({ q }) => core.stayReport(Number(q.get("days")) || 90),
    "GET /api/admin/activity": ({ q }) => stats.activity({ period: q.get("period") ?? "day", sample: q.get("sample") === "1" }),
    "GET /api/admin/revenue": ({ q }) => stats.revenue({ period: q.get("period") ?? "month", sample: q.get("sample") === "1" }),
    "GET /api/admin/verify": ({ q }) => desk.verifyQueue(q.get("state") ?? "waiting"),
    "POST /api/admin/verify": ({ body }) => desk.verifyMany(body.ids, body.on !== false),
    "GET /api/admin/auto-verify": () => desk.autoVerifySettings(),
    "POST /api/admin/auto-verify": ({ body }) => desk.setAutoVerify(body),
    "GET /api/admin/categories": () => desk.categories(),
    "POST /api/admin/categories": ({ body }) => desk.saveCategory(body.key, body, true),
    "POST /api/admin/categories/:id": ({ id, body }) => desk.saveCategory(id, body),
    "POST /api/admin/categories/:id/remove": ({ id }) => desk.removeCategory(id),
    "POST /api/admin/hosts/:id/verify": ({ id, body }) => admin.verifyHost(id, body.on),
    "POST /api/admin/hosts/:id/suspend": ({ id, body }) => admin.suspendHost(id, body.on),
    "POST /api/admin/hosts/:id/recovery": ({ id }) => admin.recoveryLink(id),
    "POST /api/admin/hosts/:id/payout": ({ id, body }) => payments.recordPayout(id, body.amount, body.reference),
    "POST /api/admin/listings/:id/block": ({ id, body }) => admin.blockListing(id, body.on),
    "POST /api/admin/reports/:id/resolve": ({ id }) => admin.resolveReport(id),
    "POST /api/admin/refunds/:id/done": ({ id }) => payments.confirmRefund(id),
    "POST /api/admin/refunds/:id/retry": ({ id }) => payments.retryRefund(id),
  };
  const adminDoor = {
    "GET /api/admin/door": ({ adminSession }) => ({ twoStep: adminSession.twoStep }),
    "POST /api/admin/login": ({ body, ip, adminSession }) => { limitAdmin(ip); adminSession.open(body.key, body.code); return { ok: true }; },
    "POST /api/admin/logout": ({ adminSession }) => { adminSession.close(); return { ok: true }; },
  };

  const list = (group, isAdmin = false) => Object.entries(group).map(([k, fn]) => {
    const [method, p] = k.split(" ");
    return { key: k, method, admin: isAdmin, re: new RegExp("^" + p.replaceAll(".", "\\.").replace(":id", "([A-Za-z0-9_-]{1,64})") + "$"), fn };
  });
  return [...list(open), ...list(guest), ...list(auth), ...list(host), ...list(adminDoor), ...list(adminOnly, true)];
}
