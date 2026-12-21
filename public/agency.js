// The agency portal: offers at trade prices, booking for travellers, bookings, monthly invoices and the company's details.
// The session is an HttpOnly cookie opened with the agency's key; the key itself is never kept by this page.
import { act, api, ask, el, toast, dateFmt } from "/common.js";
import { art, icon } from "/art.js";
import { secretField } from "/signin.js";
import { themePicker } from "/pwa.js";
import { quotesName, quotesTab } from "/quotes.js";

const W = {
  en: { title: "Agency portal", signIn: "Sign in", key: "Agency key", keyHint: "The key SilkRoad gave your company. It starts with sr_. It is not kept in this browser: a secure session is opened instead.", signOut: "Sign out",
    offers: "Offers", bookings: "Bookings", invoices: "Invoices", company: "Company", region: "Region", all: "All", activity: "Activity", price: "Public price", trade: "Your price", perPerson: "per person", perCar: "per vehicle",
    book: "Book", guests: "Guests", traveller: "Traveller's name", email: "Traveller's e-mail (optional)", phone: "Traveller's phone (optional)", ref: "Your reference (optional)", choose: "Choose a time", free: "left", noTimes: "No free times these days.",
    booked: "Booked. The provider confirms soon; the ticket appears in Bookings.", total: "Total", youPay: "You pay", commission: "Your commission", month: "Month", noBookings: "No bookings this month.", status: "Status", ticket: "Ticket", cancel: "Cancel",
    cancelAsk: "Cancel this booking? Free until 24 hours before the visit.", yes: "Yes, cancel", no: "No", close: "Close", actions: "Actions", heldFor: "Held for you", perTime: "places at each time", backOn: "unused places go back on sale {n} days before", backDay: "unused places go back on sale on the day", yours: "yours", from: "Show from", st_paid: "Waiting for the provider", st_confirmed: "Confirmed", st_used: "Visited", st_declined: "Declined", st_cancelled: "Cancelled",
    statement: "Statement so far", invoice: "Invoice", issue: "Issue the invoice", issueHint: "A finished month can be issued once. The number never changes.", csv: "Download CSV", print: "Print", paid: "Paid", unpaid: "To pay",
    seller: "Seller", buyer: "Buyer", inn: "INN (STIR)", address: "Address", legal: "Legal name", invEmail: "E-mail for invoices", save: "Save", saved: "Saved", needDetails: "Add your company details before issuing an invoice.",
    draftShort: "Draft terms", draft: "Draft: the operator's details and wording are waiting for a lawyer's review.", sold: "Sold this month", guestsN: "guests", nothing: "Nothing sold this month yet.", search: "Search offers", noOffers: "No offers match.", visit: "Visit", booking: "Booking", instant: "Confirmed at once",
    eInvoice: "Official e-invoices (Didox, Faktura.uz) are not connected yet. The CSV has one line per booking for your accountant." },
  ru: { title: "Кабинет агентства", signIn: "Войти", key: "Ключ агентства", keyHint: "Ключ, который SilkRoad выдал вашей компании. Начинается с sr_. Браузер его не хранит: открывается защищённая сессия.", signOut: "Выйти",
    offers: "Предложения", bookings: "Бронирования", invoices: "Счета", company: "Компания", region: "Регион", all: "Все", activity: "Занятие", price: "Цена для гостя", trade: "Ваша цена", perPerson: "за человека", perCar: "за машину",
    book: "Забронировать", guests: "Гости", traveller: "Имя путешественника", email: "E-mail путешественника (необязательно)", phone: "Телефон путешественника (необязательно)", ref: "Ваш номер заказа (необязательно)", choose: "Выберите время", free: "мест", noTimes: "В эти дни нет свободного времени.",
    booked: "Забронировано. Хозяин скоро подтвердит; билет появится в разделе «Бронирования».", total: "Итого", youPay: "К оплате", commission: "Ваша комиссия", month: "Месяц", noBookings: "В этом месяце бронирований нет.", status: "Статус", ticket: "Билет", cancel: "Отменить",
    cancelAsk: "Отменить бронирование? Бесплатно до 24 часов до визита.", yes: "Да, отменить", no: "Нет", close: "Закрыть", actions: "Действия", heldFor: "Закреплено за вами", perTime: "мест на каждое время", backOn: "неиспользованные места возвращаются в продажу за {n} дн.", backDay: "неиспользованные места возвращаются в продажу в день визита", yours: "ваших", from: "Показать с", st_paid: "Ждёт хозяина", st_confirmed: "Подтверждено", st_used: "Состоялось", st_declined: "Отклонено", st_cancelled: "Отменено",
    statement: "Сводка на сегодня", invoice: "Счёт", issue: "Выставить счёт", issueHint: "Завершённый месяц выставляется один раз. Номер не меняется.", csv: "Скачать CSV", print: "Печать", paid: "Оплачен", unpaid: "К оплате",
    seller: "Продавец", buyer: "Покупатель", inn: "ИНН", address: "Адрес", legal: "Юридическое название", invEmail: "E-mail для счетов", save: "Сохранить", saved: "Сохранено", needDetails: "Перед выставлением счёта укажите реквизиты компании.",
    draftShort: "Черновик условий", draft: "Черновик: реквизиты оператора и текст ждут проверки юристом.", sold: "Продано в этом месяце", guestsN: "гостей", nothing: "В этом месяце пока нет продаж.", search: "Поиск предложений", noOffers: "Ничего не найдено.", visit: "Визит", booking: "Бронь", instant: "Подтверждается сразу",
    eInvoice: "Официальные электронные счета-фактуры (Didox, Faktura.uz) пока не подключены. В CSV по строке на бронь для вашего бухгалтера." },
  uz: { title: "Agentlik kabineti", signIn: "Kirish", key: "Agentlik kaliti", keyHint: "SilkRoad kompaniyangizga bergan kalit, sr_ bilan boshlanadi. Brauzer uni saqlamaydi: himoyalangan sessiya ochiladi.", signOut: "Chiqish",
    offers: "Takliflar", bookings: "Bronlar", invoices: "Hisob-fakturalar", company: "Kompaniya", region: "Viloyat", all: "Hammasi", activity: "Faoliyat", price: "Mehmon narxi", trade: "Sizning narxingiz", perPerson: "kishiga", perCar: "mashinaga",
    book: "Bron qilish", guests: "Mehmonlar", traveller: "Sayyoh ismi", email: "Sayyoh emaili (ixtiyoriy)", phone: "Sayyoh telefoni (ixtiyoriy)", ref: "Sizning buyurtma raqamingiz (ixtiyoriy)", choose: "Vaqtni tanlang", free: "joy", noTimes: "Bu kunlarda bo‘sh vaqt yo‘q.",
    booked: "Bron qilindi. Mezbon tez orada tasdiqlaydi; chipta \"Bronlar\"da paydo bo‘ladi.", total: "Jami", youPay: "To‘lovga", commission: "Sizning komissiyangiz", month: "Oy", noBookings: "Bu oyda bron yo‘q.", status: "Holat", ticket: "Chipta", cancel: "Bekor qilish",
    cancelAsk: "Bron bekor qilinsinmi? Tashrifdan 24 soat oldingacha bepul.", yes: "Ha, bekor qilish", no: "Yo‘q", close: "Yopish", actions: "Amallar", heldFor: "Siz uchun ajratilgan", perTime: "joy har bir vaqtda", backOn: "ishlatilmagan joylar {n} kun oldin sotuvga qaytadi", backDay: "ishlatilmagan joylar tashrif kuni sotuvga qaytadi", yours: "sizniki", from: "Qaysi kundan", st_paid: "Mezbon javobini kutmoqda", st_confirmed: "Tasdiqlangan", st_used: "Bo‘lib o‘tdi", st_declined: "Rad etildi", st_cancelled: "Bekor qilingan",
    statement: "Hozirgacha", invoice: "Hisob-faktura", issue: "Hisob-faktura chiqarish", issueHint: "Tugagan oy bir marta chiqariladi. Raqami o‘zgarmaydi.", csv: "CSV yuklab olish", print: "Chop etish", paid: "To‘langan", unpaid: "To‘lanadi",
    seller: "Sotuvchi", buyer: "Xaridor", inn: "STIR", address: "Manzil", legal: "Yuridik nomi", invEmail: "Hisob-faktura uchun email", save: "Saqlash", saved: "Saqlandi", needDetails: "Hisob-faktura chiqarishdan oldin kompaniya rekvizitlarini kiriting.",
    draftShort: "Shartlar loyihasi", draft: "Loyiha: operator rekvizitlari va matn yurist tekshiruvini kutmoqda.", sold: "Bu oy sotildi", guestsN: "mehmon", nothing: "Bu oyda hali sotuv yo‘q.", search: "Takliflarni qidirish", noOffers: "Mos taklif yo‘q.", visit: "Tashrif", booking: "Bron", instant: "Darhol tasdiqlanadi",
    eInvoice: "Rasmiy elektron hisob-fakturalar (Didox, Faktura.uz) hali ulanmagan. CSV faylda buxgalteringiz uchun har bir bron alohida qator." },
};
const LANGS = Object.keys(W);
let lang = new URLSearchParams(location.search).get("lang");
if (!LANGS.includes(lang)) lang = LANGS.find((g) => (localStorage.getItem("agency.lang") ?? navigator.language ?? "").startsWith(g)) ?? "en";
const t = (k) => W[lang][k] ?? W.en[k];
document.documentElement.lang = lang;
const app = document.getElementById("app"), nav = document.getElementById("nav");
const money = (n) => `${new Intl.NumberFormat("ru-RU").format(n).replace(/ /g, " ")} UZS`;
const dmy = (d) => d.split("-").reverse().join(".");
/** A Tashkent calendar day `n` days from today. */
const plusDays = (n) => new Date(Date.now() + 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const longDate = (d) => dateFmt(lang, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${d}T00:00:00Z`));
const monthName = (m) => dateFmt(lang, { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${m}-01T00:00:00Z`));
const thisMonth = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7);
const months = () => { const out = [], [y, m] = thisMonth().split("-").map(Number); for (let i = 0; i < 13; i++) { const d = new Date(Date.UTC(y, m - 1 - i, 1)); out.push(d.toISOString().slice(0, 7)); } return out; };
const page = (...kids) => app.replaceChildren(el("div.wrap.stack", { style: "gap:24px" }, ...kids));
let cfg, me;

const pickLang = el("select", { "aria-label": "Language", onchange: () => { localStorage.setItem("agency.lang", pickLang.value); const u = new URL(location.href); u.searchParams.set("lang", pickLang.value); location.href = u; } },
  LANGS.map((g) => el("option", { value: g, selected: g === lang }, { en: "English", ru: "Русский", uz: "O‘zbekcha" }[g])));
document.getElementById("prefs").append(pickLang, themePicker({ theme: "Theme", auto: "Auto", light: "Light", dark: "Dark" }));
document.getElementById("foot").textContent = "SilkRoad Experience OS";

// ---- signing in ---------------------------------------------------------------------------------------
/** Words for the sign-in page, in the portal's three languages. */
const SIGN = {
  en: { lead: "Book local experiences across Uzbekistan for your travellers", points: ["Live availability and places held for your agency", "Trade prices and your commission on every booking", "Tickets for travellers, one invoice a month"], show: "Show key", hide: "Hide key", capsOn: "Caps Lock is on",
    format: "The key starts with sr_ and has 35 characters. Copy it exactly as SilkRoad sent it.", wrong: "This key is not valid or the agency is switched off. Check it, or ask SilkRoad for a new one.", tooMany: "Too many tries. Please wait a few minutes and try again.",
    noKey: "No key yet?", ask: "Ask SilkRoad for access", provider: "Run your own tours or workshop?", cabinet: "Business cabinet", safe: "The key is not stored in this browser: a secure 30-day session is opened instead." },
  ru: { lead: "Бронируйте местные впечатления по всему Узбекистану для своих туристов", points: ["Свободные места онлайн и места, закреплённые за агентством", "Оптовые цены и ваша комиссия с каждой брони", "Билеты для туристов и один счёт в месяц"], show: "Показать ключ", hide: "Скрыть ключ", capsOn: "Включён Caps Lock",
    format: "Ключ начинается с sr_ и состоит из 35 символов. Скопируйте его точно так, как прислал SilkRoad.", wrong: "Ключ неверный или агентство отключено. Проверьте ключ или запросите новый у SilkRoad.", tooMany: "Слишком много попыток. Подождите несколько минут.",
    noKey: "Ещё нет ключа?", ask: "Запросить доступ у SilkRoad", provider: "Проводите свои туры или мастер-классы?", cabinet: "Кабинет бизнеса", safe: "Ключ не сохраняется в браузере: открывается защищённая сессия на 30 дней." },
  uz: { lead: "Sayyohlaringiz uchun butun O‘zbekiston bo‘ylab mahalliy tajribalarni bron qiling", points: ["Bo‘sh joylar jonli ko‘rinishda va agentlikka ajratilgan joylar", "Ulgurji narxlar va har bir brondan komissiyangiz", "Sayyohlarga chiptalar, oyiga bitta hisob-faktura"], show: "Kalitni ko‘rsatish", hide: "Kalitni yashirish", capsOn: "Caps Lock yoqilgan",
    format: "Kalit sr_ bilan boshlanadi va 35 belgidan iborat. Uni SilkRoad yuborgan holicha nusxalang.", wrong: "Kalit noto‘g‘ri yoki agentlik o‘chirilgan. Tekshiring yoki SilkRoad’dan yangisini so‘rang.", tooMany: "Urinishlar juda ko‘p. Bir necha daqiqadan keyin qayta urining.",
    noKey: "Kalitingiz yo‘qmi?", ask: "SilkRoad’dan ruxsat so‘rash", provider: "O‘z turlaringiz yoki ustaxonangiz bormi?", cabinet: "Biznes kabineti", safe: "Kalit brauzerda saqlanmaydi: 30 kunlik himoyalangan sessiya ochiladi." },
};
const s = (k) => SIGN[lang]?.[k] ?? SIGN.en[k];

function signIn() {
  nav.replaceChildren();
  const key = el("input", { type: "password", required: true, autocomplete: "off", spellcheck: "false", autocapitalize: "off", id: "agency-key", "aria-describedby": "keyhint", maxlength: 80,
    onpaste: () => setTimeout(() => { key.value = key.value.trim(); }) });
  const msg = el("p.formerr", { role: "alert", hidden: true });
  const fail = (text) => { msg.textContent = text; msg.hidden = !text; key.setAttribute("aria-invalid", String(Boolean(text))); };
  const btn = el("button.primary.wide", { type: "submit" }, icon("key", 18), t("signIn"));
  const form = el("form.stack", { style: "gap:12px", noValidate: true, onsubmit: async (e) => {
    e.preventDefault(); fail("");
    const v = key.value.trim();
    if (!/^sr_[A-Za-z0-9_-]{32}$/.test(v)) { fail(s("format")); key.focus(); return; }
    btn.disabled = true; btn.setAttribute("aria-busy", "true");
    try { await api("/api/agency/sign-in", { key: v }); key.value = ""; await start(); }
    catch (err) { fail(err.status === 429 ? s("tooMany") : err.status === 401 || err.status === 403 ? s("wrong") : err.message); key.select(); }
    finally { btn.disabled = false; btn.removeAttribute("aria-busy"); }
  } }, el("label", { for: "agency-key" }, t("key")), secretField(key, { show: s("show"), hide: s("hide"), capsOn: s("capsOn") }), el("p.small.muted", { id: "keyhint" }, t("keyHint")), msg, btn);
  page(el("div.auth.agencyauth", {},
    el("section.authintro", {}, art("agency-wall", "carpet"), el("div.stack", { style: "gap:16px" }, el("h1", {}, s("lead")), el("ul.authpoints", {}, SIGN[lang in SIGN ? lang : "en"].points.map((x) => el("li", {}, icon("check", 22), x))))),
    el("section.card.authcard.stack", { style: "gap:16px" }, el("h2", {}, t("title")), form,
      el("div.signothers", {}, el("p", {}, el("span.muted", {}, `${s("noKey")} `), el("a", { href: "/?sahifa=help" }, s("ask"), " →")),
        el("p", {}, el("span.muted", {}, `${s("provider")} `), el("a", { href: "/mezbon" }, s("cabinet"), " →"))))));
  key.focus();
}

// ---- the frame ---------------------------------------------------------------------------------------
const TABS = ["offers", "quotes", "bookings", "invoices", "company"];
function frame() {
  const at = TABS.includes(location.hash.slice(1).split("/")[0]) ? location.hash.slice(1).split("/")[0] : "offers";
  nav.replaceChildren(...TABS.map((k) => el("a", { href: `#${k}`, "aria-current": k === at ? "page" : null }, k === "quotes" ? quotesName(lang) : t(k))),
    el("a", { href: "#", onclick: act(async (e) => { e.preventDefault(); await api("/api/agency/sign-out", {}); me = null; signIn(); }) }, t("signOut")));
  return at;
}
async function start() {
  me = await api("/api/agency/me");
  route();
}
function route() {
  if (!me) return signIn();
  const at = frame();
  const quotes = () => quotesTab({ page, head, cfg, lang, money, longDate });
  const run = { offers, quotes, bookings, invoices, company }[at];
  run().catch((e) => { if (e.status === 401) { me = null; return signIn(); } page(el("div.note.bad", { role: "alert" }, e.message)); });
}
addEventListener("hashchange", route);
const head = () => el("div.row.between", {}, el("div.stack", { style: "gap:2px" }, el("h1", {}, me.agency.name), el("span.small.muted", {}, `${t("sold")}: ${me.bookings} · ${me.guests} ${t("guestsN")} · ${t("commission")} ${money(me.commission)}`)),
  me.draft && el("span.badge.warn", { title: t("draft") }, t("draftShort")));

// ---- offers ----------------------------------------------------------------------------------------
async function offers() {
  const region = el("select", {}, el("option", { value: "" }, t("all")), Object.entries(cfg.regionNames).map(([k, v]) => el("option", { value: k }, v[lang] ?? v.en)));
  const category = el("select", {}, el("option", { value: "" }, t("all")), Object.entries(cfg.categories).map(([k, v]) => el("option", { value: k }, v[lang] ?? v.en)));
  const q = el("input", { type: "search", placeholder: t("search"), "aria-label": t("search") }), list = el("div.stack", { style: "gap:12px", "aria-live": "polite" });
  let all = [];
  const paint = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = all.filter((o) => words.every((w) => `${o.i18n[lang]?.title ?? o.title} ${o.place} ${o.host}`.toLowerCase().includes(w)));
    list.replaceChildren(...(shown.length ? shown.map(offerRow) : [el("p.muted", {}, t("noOffers"))]));
  };
  const load = async () => { all = await api(`/api/agency/offers?${new URLSearchParams({ region: region.value, category: category.value })}`); paint(); };
  region.onchange = category.onchange = () => load().catch((e) => toast(e.message, true));
  q.oninput = paint;
  page(head(), el("div.row", {}, el("label", {}, t("region"), region), el("label", {}, t("activity"), category), el("label", { style: "flex:1" }, t("search"), q)), list);
  await load();
}
function offerRow(o) {
  const per = o.unit === "vehicle" ? t("perCar") : t("perPerson");
  return el("article.card.agencyoffer", {},
    el("div.stack", { style: "gap:4px" }, el("h2.h3", {}, o.i18n[lang]?.title ?? o.title), el("span.small.muted", {}, [cfg.regionNames[o.region]?.[lang] ?? o.region, o.host, `${o.duration_min} min`, `≤ ${o.capacity}`].join(" · ")),
      o.instant && el("span.small", {}, icon("check", 16), " ", t("instant")),
      ...o.held.map((a) => el("span.small.held", {}, el("b", {}, `${t("heldFor")}: ${a.places} ${t("perTime")}`), ` · ${dmy(a.date_from)} – ${dmy(a.date_to)} · ${a.release_days ? t("backOn").replace("{n}", a.release_days) : t("backDay")}`))),
    el("dl.prices", {}, el("div", {}, el("dt", {}, t("price")), el("dd", {}, money(o.price_uzs), el("small", {}, ` ${per}`))), el("div", {}, el("dt", {}, t("trade")), el("dd.trade", {}, money(o.net_uzs), el("small", {}, ` ${per}`)))),
    el("button.primary", { type: "button", onclick: () => bookDialog(o) }, t("book")));
}
async function bookDialog(o) {
  const guests = el("input", { type: "number", min: 1, max: o.capacity, value: Math.min(2, o.capacity), inputmode: "numeric", required: true });
  const name = el("input", { required: true, maxlength: 80, autocomplete: "off" }), email = el("input", { type: "email", maxlength: 254, autocomplete: "off" }), phone = el("input", { type: "tel", maxlength: 30, autocomplete: "off" }), ref = el("input", { maxlength: 80, autocomplete: "off" });
  // Start where the places kept for this agency are still in force, if any.
  const firstHeld = o.held.map((a) => [a.date_from, plusDays(a.release_days + 1)].sort()[1]).filter((d, i) => d <= o.held[i].date_to).sort()[0];
  const from = el("input", { type: "date", min: plusDays(0), max: plusDays(365), value: firstHeld ?? plusDays(0), onchange: () => load().catch(() => {}) });
  const times = el("div.stack", { style: "gap:10px", role: "group", "aria-label": t("choose") }), sum = el("p.small", { "aria-live": "polite" }), msg = el("p.small.bad", { role: "alert" });
  let pick = null, data = null;
  const draw = () => {
    if (!data) return;
    const days = data.days.filter((d) => d.times.length);
    times.replaceChildren(...(days.length ? days.map((d) => el("div.stack", { style: "gap:6px" }, el("b.small", {}, longDate(d.date)), el("div.chips", {}, d.times.map((x) => {
      const on = pick?.date === d.date && pick?.time === x.time;
      return el("button" + (x.held ? ".held" : ""), { type: "button", "aria-pressed": String(on), disabled: x.free < Number(guests.value) || undefined, onclick: () => { pick = { date: d.date, time: x.time, ...x }; draw(); } }, `${x.time} · ${x.free} ${t("free")}${x.held ? ` (${x.held} ${t("yours")})` : ""}`);
    })))) : [el("p.muted", {}, t("noTimes"))]));
    const n = Number(guests.value) || 1, units = o.unit === "vehicle" ? 1 : n;
    sum.textContent = pick ? `${t("total")}: ${money(pick.unit_uzs * units)} · ${t("youPay")}: ${money(pick.net_uzs * units)}` : "";
  };
  const load = async () => { data = await api(`/api/agency/offers/${o.id}/times?guests=${guests.value}&date=${from.value}`); if (pick && !data.days.some((d) => d.date === pick.date && d.times.some((x) => x.time === pick.time && x.free >= Number(guests.value)))) pick = null; draw(); };
  guests.oninput = () => load().catch(() => {});
  const d = el("dialog.wide", { "aria-labelledby": "bk-h" }, el("form.stack", { method: "dialog", style: "gap:12px", onsubmit: act(async (e) => {
    e.preventDefault();
    msg.textContent = "";
    if (!pick) { msg.textContent = t("choose"); return; }
    try {
      await api("/api/agency/bookings", { listing_id: o.id, date: pick.date, time: pick.time, guests: Number(guests.value), guest_name: name.value, email: email.value || null, phone: phone.value || null, ref: ref.value || null, lang });
      d.close(); toast(t("booked")); me = await api("/api/agency/me"); if (location.hash === "#bookings") route(); else location.hash = "bookings";
    } catch (err) { msg.textContent = err.message; if (err.code === "full") load(); }
  }) }, el("h2", { id: "bk-h" }, o.i18n[lang]?.title ?? o.title), el("div.two", {}, el("label", {}, t("guests"), guests), el("label", {}, t("from"), from)), times, sum,
    el("label", {}, t("traveller"), name), el("div.two", {}, el("label", {}, t("email"), email), el("label", {}, t("phone"), phone)), el("label", {}, t("ref"), ref), msg,
    el("div.row", {}, el("button", { type: "button", onclick: () => d.close() }, t("close")), el("button.primary", { type: "submit" }, t("book")))));
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
  await load();
}

// ---- bookings ------------------------------------------------------------------------------------
async function bookings() {
  const month = el("select", { "aria-label": t("month") }, months().map((m) => el("option", { value: m }, monthName(m))));
  const table = el("div");
  const load = async () => {
    const rows = await api(`/api/agency/bookings?month=${month.value}`);
    table.replaceChildren(rows.length ? el("div.scroll", { tabindex: 0, role: "region", "aria-label": t("bookings") }, el("table", {},
      el("thead", {}, el("tr", {}, [t("visit"), t("booking"), t("guests"), t("traveller"), t("status"), t("total"), t("youPay"), el("span.vh", {}, t("actions"))].map((h, i) => el("th" + (i >= 5 && i < 7 ? ".n" : ""), { scope: "col" }, h)))),
      el("tbody", {}, rows.map((b) => el("tr", {}, el("td", {}, `${longDate(b.date)}, ${b.time}`), el("td", {}, b.title, b.ref && el("div.small.muted", {}, b.ref)), el("td.n", {}, String(b.guests)), el("td", {}, b.guest_name),
        el("td", {}, el("span.badge" + ({ confirmed: ".ok", used: ".ok", declined: ".bad", cancelled: ".bad" }[b.status] ?? ".warn"), {}, t(`st_${b.status}`))), el("td.n", {}, money(b.total_uzs)), el("td.n", {}, money(b.net_uzs)),
        el("td", {}, el("div.row", { style: "gap:6px;flex-wrap:nowrap" }, b.ticket_url && el("a.btn.mini", { href: b.ticket_url, target: "_blank", rel: "noopener" }, t("ticket")),
          ["paid", "confirmed"].includes(b.status) && el("button.mini.ghost", { type: "button", onclick: act(async () => { if (await ask(t("cancelAsk"), t("yes"), t("no"))) { await api(`/api/agency/bookings/${b.id}/cancel`, {}); me = await api("/api/agency/me"); route(); } }) }, t("cancel")))))))))
      : el("p.muted", {}, t("noBookings")));
  };
  month.onchange = () => load().catch((e) => toast(e.message, true));
  page(head(), el("div.row.between", {}, el("h2", {}, t("bookings")), el("label", {}, t("month"), month)), table);
  await load();
}

// ---- invoices ------------------------------------------------------------------------------------
async function invoices() {
  const month = el("select", { "aria-label": t("month") }, months().map((m) => el("option", { value: m }, monthName(m))));
  const want = location.hash.split("/")[1];
  if (want && months().includes(want)) month.value = want;
  const sheet = el("div");
  const load = async () => {
    const v = await api(`/api/agency/statements/${month.value}`);
    const party = (label, p) => el("div.stack", { style: "gap:2px" }, el("b.small.muted", {}, label), el("b", {}, p.legal_name ?? p.name ?? "—"), p.inn && el("span.small", {}, `${t("inn")}: ${p.inn}`), p.address && el("span.small", {}, p.address), p.email && el("span.small", {}, p.email));
    sheet.replaceChildren(el("section.card.sheet.invoice.stack", { style: "gap:16px" },
      el("div.row.between", {}, el("div.stack", { style: "gap:2px" }, el("h2", {}, v.id ? `${t("invoice")} ${v.id}` : `${t("statement")}: ${monthName(v.month)}`), v.id && el("span.small.muted", {}, `${monthName(v.month)} · ${new Date(v.issued_at).toLocaleDateString(lang)}`)),
        v.id && el("span.badge" + (v.paid_at ? ".ok" : ".warn"), {}, v.paid_at ? t("paid") : t("unpaid"))),
      v.draft && el("p.note.warn.small", {}, t("draft")),
      el("div.two", {}, party(t("seller"), v.seller), party(t("buyer"), v.buyer)),
      v.lines.length ? el("div.scroll", { tabindex: 0, role: "region", "aria-label": t("invoice") }, el("table", {},
        el("thead", {}, el("tr", {}, [t("visit"), t("booking"), t("guests"), t("traveller"), t("total"), t("commission"), t("youPay")].map((h, i) => el("th" + (i >= 4 || i === 2 ? ".n" : ""), { scope: "col" }, h)))),
        el("tbody", {}, v.lines.map((x) => el("tr", {}, el("td", {}, `${x.date} ${x.time}`), el("td", {}, x.title, el("div.small.muted", {}, [x.booking, x.ref].filter(Boolean).join(" · "))), el("td.n", {}, String(x.guests)), el("td", {}, x.traveller),
          el("td.n", {}, money(x.gross_uzs)), el("td.n", {}, money(x.commission_uzs)), el("td.n", {}, money(x.payable_uzs))))),
        el("tfoot", {}, el("tr", {}, el("th", { scope: "row", colspan: 4 }, t("total")), el("td.n", {}, money(v.gross_uzs)), el("td.n", {}, money(v.commission_uzs)), el("td.n", {}, el("b", {}, money(v.payable_uzs)))))))
        : el("p.muted", {}, t("nothing")),
      el("div.row.noprint", {}, v.can_issue && el("button.primary", { type: "button", onclick: act(async () => {
        if (!me.agency.legal_name) { toast(t("needDetails"), true); location.hash = "company"; return; }
        await api(`/api/agency/statements/${v.month}/issue`, {}); await load();
      }) }, t("issue")), v.lines.length > 0 && el("a.btn", { href: `/api/agency/statements/${v.month}.csv`, download: "" }, t("csv")), v.lines.length > 0 && el("button", { type: "button", onclick: () => print() }, t("print"))),
      el("p.small.muted.noprint", {}, v.can_issue ? `${t("issueHint")} ` : "", t("eInvoice"))));
  };
  month.onchange = () => { history.replaceState(null, "", `#invoices/${month.value}`); load().catch((e) => toast(e.message, true)); };
  page(head(), el("div.row.between.noprint", {}, el("h2", {}, t("invoices")), el("label", {}, t("month"), month)), sheet);
  await load();
}

// ---- company ------------------------------------------------------------------------------------
async function company() {
  const a = me.agency;
  const legal = el("input", { required: true, maxlength: 160, value: a.legal_name ?? "", autocomplete: "organization" }), inn = el("input", { required: true, inputmode: "numeric", pattern: "\\d{9}", maxlength: 9, value: a.inn ?? "" });
  const address = el("input", { required: true, maxlength: 240, value: a.address ?? "", autocomplete: "street-address" }), email = el("input", { type: "email", required: true, maxlength: 254, value: a.email ?? "", autocomplete: "email" });
  page(head(), el("section.card.stack", { style: "gap:12px;max-width:40rem" }, el("h2", {}, t("company")),
    el("form.stack", { style: "gap:12px", onsubmit: act(async (e) => { e.preventDefault(); me.agency = await api("/api/agency/details", { legal_name: legal.value, inn: inn.value, address: address.value, email: email.value }); toast(t("saved")); }) },
      el("label", {}, t("legal"), legal), el("label", {}, t("inn"), inn), el("label", {}, t("address"), address), el("label", {}, t("invEmail"), email), el("button.primary", { type: "submit" }, t("save")))));
}

// ---- start -------------------------------------------------------------------------------------------
document.title = `${t("title")} | SilkRoad Experience OS`;
try { cfg = await api("/api/config"); } catch (e) { page(el("div.note.bad", { role: "alert" }, e.message)); throw e; }
try { await start(); } catch (e) { if (e.status === 401) signIn(); else page(el("div.note.bad", { role: "alert" }, e.message)); }
