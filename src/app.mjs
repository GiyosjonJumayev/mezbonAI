// Composition: domain + notifications + HTTP. main.mjs starts it; tests start it with their own database.
import { bookingNotice, telegramSender } from "./adapters/telegram.mjs";
import { whatsappSender } from "./adapters/whatsapp.mjs";
import { applePass, googleWalletUrl, ticketPass } from "./adapters/wallet.mjs";
import { fail, tashkentNow } from "./lib/util.mjs";
import { asHost } from "./domain/accounts.mjs";
import { createDomain } from "./domain/index.mjs";
import { LANGS, UI } from "./lib/i18n.mjs";
import { createMail } from "./domain/mail.mjs";
import { createPush } from "./domain/push.mjs";
import { createRates } from "./domain/rates.mjs";
import { createLive } from "./http/live.mjs";
import { createHttp } from "./http/server.mjs";
import { PHRASES } from "./lib/i18n.mjs";
import { unlink } from "node:fs/promises";
import path from "node:path";

const uzDate = (d) => d.split("-").reverse().join(".");
const uzTime = (iso) => { const t = tashkentNow(new Date(iso)); return `${uzDate(t.slice(0, 10))}, ${t.slice(11, 16)}`; };
/** What a provider reads on the lock screen. */
function hostNotice(b, type) {
  const who = `${b.guest_name}, ${b.guests} kishi, ${uzDate(b.date)}, ${b.time}`;
  if (type === "booking") return ["Yangi bron", who];
  if (type === "moved") return ["Mehmon vaqtni o‘zgartirdi", who];
  if (type === "cancelled") return ["Bron bekor qilindi", who];
  if (type === "unanswered") return ["Javob berilmagan bron rad etildi", who];
  return [`Xabar: ${b.guest_name}`, b.messages.findLast((m) => m.sender === "guest")?.translated ?? ""];
}

const PUSHED = new Set(["confirmed", "declined", "message"]);
const WA = new Set(["paid", "confirmed", "declined", "cancelled", "refunded"]);
const SECURITY = {
  bank_changed: "Pul o‘tkaziladigan bank hisobi o‘zgartirildi",
  bank_removed: "Bank hisobi olib tashlandi",
  phone_changed: "Mehmonlarga ko‘rinadigan telefon raqami o‘zgartirildi",
  email_changed: "Kabinet emaili boshqa manzilga o‘zgartirildi",
  email_removed: "Kabinet emaili olib tashlandi",
  passkey_added: "Yangi passkey qo‘shildi",
  passkey_removed: "Passkey o‘chirildi",
  key_rotated: "Barcha qurilmalar chiqarildi va yangi zaxira havola yaratildi",
};

export async function createApp({ db, config, pushSend, mailer, telegram = config.telegramToken ? telegramSender(config.telegramToken) : null, fetchFn = fetch, whatsapp }) {
  whatsapp ??= config.whatsapp ? whatsappSender({ ...config.whatsapp, fetchFn }) : null;
  const domain = createDomain({ db, config, fetchFn }), { core, payments, admin, events } = domain;
  // The ticket in Google Wallet or Apple Wallet, for a confirmed booking only.
  const passOf = async (token) => { const p = ticketPass(await core.guestBooking(token), config.publicUrl); if (!p) throw fail(409, "Chipta bron tasdiqlangandan keyin beriladi", "state"); return p; };
  const wallet = {
    google: config.googleWallet ? async (token) => ({ url: googleWalletUrl(await passOf(token), config.googleWallet) }) : null,
    apple: config.appleWallet ? async (token) => applePass(await passOf(token), config.appleWallet) : null,
  };
  await domain.console.loadCategories(); // activities added from the console, next to the built-in ones
  const push = await createPush({ db, contact: config.pushContact, ...(pushSend && { send: pushSend }) });
  const mail = createMail({ db, config, ...(mailer && { transport: mailer }) }), rates = await createRates({ db, config, fetchFn });
  const live = createLive(), http = createHttp({ ...domain, wallet, push, mail, rates, live, fetchFn });

  // Open pages hear that something changed, never what: they ask again for what they may see.
  const listed = async (lid) => (await db.one("SELECT unlisted FROM listings WHERE id=?", lid))?.unlisted === false;
  const bookingChanged = async (bid, lid) => { live.booking(bid); live.slots(lid, await listed(lid)); live.numbers(); };
  events.on("booking", ({ id, listing }) => bookingChanged(id, listing));
  events.on("slots", async ({ listing }) => live.slots(listing, await listed(listing)));
  events.on("listing", async ({ listing }) => { live.listing(listing, await listed(listing)); live.numbers(); });
  events.on("numbers", () => live.numbers());
  events.on("voucher", async ({ token }) => { const v = await db.one("SELECT * FROM vouchers WHERE token=?", token); if (v) await mail.voucher(v); });
  events.on("answer", async ({ id }) => { const q = await core.questionById(id); if (q) await mail.answer(q); });
  // A chat message: open pages first, then a push, and an e-mail only if it was not read and none went out in the last 15 minutes.
  events.on("chat", async ({ id, hostId, to, message }) => {
    live.chat(id);
    http.push(hostId, { type: "chat", id });
    const c = await core.conversationById(id), m = await core.messageById(message);
    if (!c || !m) return;
    const g = to === "guest" ? c.guest_lang : c.host_lang, text = (m.lang === g ? m.text : PHRASES[m.code]?.[g] ?? m.translations[g]) ?? m.text;
    if (to === "host") {
      await push.toHost(hostId, `Xabar: ${c.guest_name}`, text.slice(0, 140), "/mezbon#xabarlar");
      if (c.host_email && (await core.mailDue(id, "host"))) await mail.queue(c.host_email, `SilkRoad: ${c.guest_name} yozdi`, { title: `${c.guest_name} sizga yozdi`, lines: [text], button: { text: "Javob berish", url: `${config.publicUrl}/mezbon#xabarlar` } });
    } else if (c.guest_email && (await core.mailDue(id, "guest"))) await mail.chatNotice(c, text, await core.chatLink(id));
  });
  // "Writing…": to the traveller's open page, or to the provider's open cabinet. Nothing is stored or mailed.
  events.on("typing", ({ id, hostId, to }) => (to === "guest" ? live.typing(id) : http.push(hostId, { type: "typing", id })));
  // A guide is told about a visit assigned to them.
  events.on("assigned", async ({ booking, member }) => {
    const a = await core.assignmentById(booking, member);
    if (a) await mail.queue(a.email, `SilkRoad: sizga tashrif biriktirildi — ${uzDate(a.date)}, ${a.time}`, { title: "Yangi tashrif", lines: [`${a.host}: «${a.title}»`, `${uzDate(a.date)}, ${a.time} · ${a.guests} kishi · ${a.guest_name}`, "Kabinetda chipta va mehmon bilan yozishma bor."], button: { text: "Kabinetni ochish", url: `${config.publicUrl}/mezbon#bronlar` } });
  });
  // A question for the platform's own team goes to the support address, when one is set.
  events.on("support", async ({ id }) => {
    const r = await core.supportById(id);
    if (r && config.operator?.email) await mail.queue(config.operator.email, `SilkRoad yordam: ${r.topic} — ${r.name}`, { title: "Yangi murojaat", lines: [`${r.name} <${r.email}> · ${r.lang} · ${r.topic}`, r.booking ? `Bron: ${config.publicUrl}/?b=${r.booking}` : "", r.text].filter(Boolean), button: { text: "Ma’muriyat", url: `${config.publicUrl}/admin#support` } });
  });
  events.on("review", ({ listing }) => core.refreshSummary(listing));
  events.on("leadAnswer", async ({ id }) => { const l = await core.leadById(id); if (l) await mail.leadAnswer(l); });
  events.on("reward", async ({ to, lang }) => mail.reward(to, await domain.promos.rewardCode(), lang));
  events.on("quote", async ({ token }) => mail.quote(await core.groupRequest(token), (await db.one("SELECT email FROM group_requests WHERE token=?", token)).email));

  // A change that decides where money or sign-in codes go is told to the owner at once, so a stranger's change is seen in time.
  events.on("security", async ({ hostId, what, to }) => {
    const says = SECURITY[what];
    if (!says) return;
    const h = await db.one("SELECT email FROM hosts WHERE id=?", hostId), lines = [says, "Bu siz bo‘lsangiz, hech narsa qilish shart emas.", "Siz bo‘lmasangiz: passkey yoki emailga kelgan kod bilan kiring, «Hammasidan chiqish va yangi havola» tugmasini bosing va ma’muriyatga yozing. Bank hisobi o‘zgargan bo‘lsa, unga pul 72 soat o‘tkazilmaydi."];
    await Promise.all([
      push.toHost(hostId, "Xavfsizlik: hisobingiz o‘zgardi", says, "/mezbon#hisob"),
      ...[...new Set([h?.email, to].filter(Boolean))].map((addr) => mail.queue(addr, `SilkRoad xavfsizlik: ${says}`, { title: "Hisobingizda o‘zgarish", lines, button: { text: "Kabinetni ochish", url: `${config.publicUrl}/mezbon#hisob` } })),
    ]);
  });

  events.on("host", async ({ hostId, listing, ...ev }) => {
    http.push(hostId, ev);
    if (listing) bookingChanged(ev.id, listing).catch(() => {}); // open pages are told alongside, never before, the people involved
    if (ev.type === "question") { // a traveller asks before booking
      const q = await db.one("SELECT q.name, q.translated, l.i18n->'uz'->>'title' title FROM questions q JOIN listings l ON l.id=q.listing_id WHERE q.id=?", ev.id), h = await db.one("SELECT email FROM hosts WHERE id=?", hostId);
      return Promise.all([push.toHost(hostId, `Savol: ${q.name}`, q.translated.slice(0, 120), "/mezbon#xabarlar"), mail.queue(h.email, `Savol: ${q.title}`, { title: `${q.name} so‘ramoqda`, lines: [q.title, q.translated], button: { text: "Javob berish", url: `${config.publicUrl}/mezbon#xabarlar` } })]);
    }
    if (ev.type === "lead") { // a traveller writes to an advertiser
      const l = await db.one("SELECT name, translated, guests, date FROM leads WHERE id=?", ev.id), h = await db.one("SELECT email FROM hosts WHERE id=?", hostId);
      const text = [l.name, l.guests && `${l.guests} kishi`, l.date && uzDate(l.date)].filter(Boolean).join(", ");
      return Promise.all([push.toHost(hostId, `Reklamadan so‘rov: ${text}`, l.translated.slice(0, 120), "/mezbon#xabarlar"), mail.queue(h.email, `Reklamadan so‘rov: ${l.name}`, { title: "Yangi so‘rov", lines: [text, l.translated], button: { text: "Javob berish", url: `${config.publicUrl}/mezbon#xabarlar` } })]);
    }
    if (ev.type === "request") { // a group asks for a price
      const g = await db.one("SELECT g.name, g.guests, g.date, l.i18n->'uz'->>'title' title FROM group_requests g JOIN listings l ON l.id=g.listing_id WHERE g.id=?", ev.id), h = await db.one("SELECT email FROM hosts WHERE id=?", hostId), text = `${g.name}, ${g.guests} kishi, ${uzDate(g.date)}: ${g.title}`;
      return Promise.all([push.toHost(hostId, "Guruh so‘rovi", text, "/mezbon#sorovlar"), mail.queue(h.email, `Guruh so‘rovi: ${g.title}`, { title: "Guruh so‘rovi", lines: [text, "Narx va vaqtni yozing."], button: { text: "Javob berish", url: `${config.publicUrl}/mezbon#sorovlar` } })]);
    }
    if (ev.type === "stay") { // a traveller sent passport details for registration
      const s = (await core.hostStays(asHost(hostId))).stays.find((x) => x.id === ev.id), h = await db.one("SELECT email FROM hosts WHERE id=?", hostId);
      if (!s) return;
      const who = `${s.guest_name}, ${s.guests} kishi, ${uzDate(s.date)}, ${s.time}`;
      return Promise.all([push.toHost(hostId, "Ro‘yxat uchun ma’lumot keldi", who, "/mezbon#royxat"), mail.queue(h.email, `Ro‘yxat uchun ma’lumot: ${s.title}`, { title: "Mehmon pasport ma’lumotlarini yubordi", lines: [s.title, who, `E-mehmon tizimida kelgan paytida ro‘yxatga oling: ${uzTime(s.deadline)}`], button: { text: "Ro‘yxat bo‘limini ochish", url: `${config.publicUrl}/mezbon#royxat` } })]);
    }
    const b = (await core.hostHome(asHost(hostId))).bookings.find((x) => x.id === ev.id);
    if (!b) return;
    const h = await db.one("SELECT telegram_chat, email FROM hosts WHERE id=?", hostId);
    await Promise.all([
      push.toHost(hostId, ...hostNotice(b, ev.type), "/mezbon#bronlar"),
      mail.queue(h.email, `${hostNotice(b, ev.type)[0]}: ${b.title}`, { title: hostNotice(b, ev.type)[0], lines: [b.title, hostNotice(b, ev.type)[1]], button: { text: "Kabinetni ochish", url: `${config.publicUrl}/mezbon#bronlar` } }),
      telegram && h.telegram_chat && Promise.resolve(telegram(h.telegram_chat, ...bookingNotice(b, ev.type))).catch(() => console.error("Telegram xabari yuborilmadi")),
    ]);
  });
  // The row may be older than the change it reports, so the newest one is read for the e-mail.
  events.on("guest", async ({ booking, type, text }) => {
    if (type !== "reminder") bookingChanged(booking.id, booking.listing_id).catch(() => {});
    if (telegram && booking.guest_chat) { // the guest connected this booking to Telegram
      const b = (await core.byId(booking.id)) ?? booking, g = LANGS.includes(b.lang) ? b.lang : "en";
      const says = { paid: UI.paid[g], confirmed: UI.confirmed[g], declined: UI.declined[g], cancelled: UI.cancelled[g], refunded: UI.refunded[g], reminder: UI.remind[g], message: text }[type];
      if (says) Promise.resolve(telegram(b.guest_chat, `${b.i18n[g].title}\n${says}\n${config.publicUrl}/?b=${b.token}&lang=${g}`)).catch(() => console.error("Telegram xabari yuborilmadi"));
    }
    if (whatsapp && WA.has(type)) await toWhatsapp(booking.id, type);
    if (PUSHED.has(type)) await push.toGuest(booking, type, text);
    await mail.guest((await core.byId(booking.id)) ?? booking, type, text);
  });

  /** Only for a traveller who asked for it; a failure is logged and never stops the e-mail. */
  async function toWhatsapp(bid, type) {
    const b = await core.byId(bid);
    if (!b?.whatsapp || !b.guest_phone) return;
    const g = LANGS.includes(b.lang) ? b.lang : "en";
    const says = { paid: UI.paid[g], confirmed: UI.confirmed[g], declined: UI.declined[g], cancelled: UI.cancelled[g], refunded: UI.refunded[g], reminder: UI.remind[g] }[type];
    await Promise.resolve(whatsapp(b.guest_phone, g, [b.i18n[g]?.title ?? b.i18n.en.title, says, `${config.publicUrl}/?b=${b.token}&lang=${g}`])).catch((e) => console.error("WhatsApp xabari yuborilmadi", e.message));
  }
  /** SilkRoad credit after a visit, and a letter that says how much there is to spend. */
  const credits = async () => { const list = await core.takeCredits(); for (const c of list) await mail.credit(c); return list.length; };
  const remind = async () => Promise.all((await core.takeReminders()).flatMap((b) => [push.toGuest(b, "reminder"), mail.guest(b, "reminder"), whatsapp && toWhatsapp(b.id, "reminder"), push.toHost(b.host_id, "Yaqin tashrif", `${b.guest_name}, ${b.guests} kishi, ${uzDate(b.date)}, ${b.time}`, "/mezbon#yordamchi")]));
  const recall = async () => { if (!mail.on) return 0; const list = await core.takeRecalls(); for (const b of list) await mail.recall(b); return list.length; };
  const follow = async () => {
    if (!mail.on) return 0;
    const list = await core.takeFollowups(), all = list.length ? await core.search({ log: false }) : [];
    for (const b of list) await mail.after(b, all.filter((x) => x.id !== b.listing_id && x.region === b.region && x.next).slice(0, 3));
    return list.length;
  };
  /** Registration of foreign guests: the traveller is asked for passport details, the provider is reminded on the day and after the deadline. */
  const stayReminders = async () => {
    const r = await core.takeStayReminders();
    for (const s of r.guests) { const b = await core.byId(s.id); if (b) await mail.stay(b); }
    for (const [kind, list] of [["host", r.hosts], ["late", r.late]]) for (const s of list) {
      const h = await db.one("SELECT email FROM hosts WHERE id=?", s.host_id), who = `${s.guest_name}, ${s.guests} kishi, ${uzDate(s.date)}, ${s.time}`;
      const title = kind === "late" ? "Mehmon hali ro‘yxatga olinmagan" : "Bugun mehmon keladi: E-mehmon’da ro‘yxatga oling";
      const lines = [s.title, who, s.given ? "Pasport ma’lumotlari kabinetda tayyor." : "Mehmon ma’lumot yubormagan: kelganda pasportini so‘rang.", `Ro‘yxatga olish: kelgan paytda, ${uzTime(s.deadline)}`, kind === "late" ? "Ro‘yxatga olgan bo‘lsangiz, kabinetda belgilang." : "E-mehmon: https://emehmon.uz"];
      await Promise.all([push.toHost(s.host_id, title, who, "/mezbon#royxat"), mail.queue(h?.email, title, { title, lines, button: { text: "Ro‘yxat bo‘limini ochish", url: `${config.publicUrl}/mezbon#royxat` } })]);
    }
    return r.guests.length + r.hosts.length + r.late.length;
  };
  const openings = async () => {
    if (!mail.on) return 0;
    const list = await core.takeOpenings();
    for (const w of list) await mail.placeOpen(w);
    return list.length;
  };
  const jobs = [
    [2, "payments", payments.work],
    [2, "unanswered", core.declineUnanswered],
    [5, "reminders", remind],
    [1, "waitlist", openings],
    [10, "recall", recall],
    [30, "after visit", follow],
    [60, "credits", credits],
    [1, "mail", mail.work],
    [24 * 60, "waitlist cleanup", core.cleanWaitlist],
    [6 * 60, "rates", rates.work],
    [60, "cleanup", admin.cleanup],
    [5, "auto verify", domain.console.autoVerify],
    [60, "stage", domain.stage.cleanStage],
    [24 * 60, "partners", domain.partners.cleanPartners],
    [24 * 60, "retention", admin.retention],
    [60, "ads ending", adsEnding],
    [15, "stay reminders", stayReminders],
    [60, "stay wipe", core.wipeStays],
    [60, "chat uploads", async () => { const files = await core.staleUploads(); if (files.length) await Promise.all(files.map((f) => unlink(path.join(config.dataDir, "media", path.basename(f))).catch(() => {}))); }],
  ];
  /** Three days before an advertisement ends, the advertiser is told how to keep it running. */
  async function adsEnding() {
    for (const a of await core.adsEnding()) await mail.queue(a.email, "SilkRoad: reklamangiz tez orada tugaydi", { title: "Reklama muddati tugayapti", lines: [`${a.name}, reklamangiz ${uzDate(a.until.slice(0, 10))} kuni tugaydi.`, "Mijozlar sizni topishda davom etishi uchun muddatni uzaytiring: hafta, oy, 3 oy yoki yil."], button: { text: "Uzaytirish", url: `${config.publicUrl}/mezbon#reklama` } });
  }
  const timers = [];
  function startJobs() {
    for (const [min, name, fn] of jobs) {
      let busy = false;
      const tick = async () => {
        if (busy) return;
        busy = true;
        try { await fn(); } catch (e) { console.error(`[${name}]`, e.code ?? e.message); } finally { busy = false; }
      };
      timers.push(setInterval(tick, min * 60e3).unref());
      tick();
    }
  }
  return { ...domain, wallet, push, mail, rates, live, remind, openings, recall, follow, credits, server: http.server, startJobs, stopJobs: () => timers.forEach(clearInterval) };
}
