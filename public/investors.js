// For investors: what is built, how it earns and what is live, in English, Russian and Uzbek.
// With a private link (#k=…) it also shows the full numbers: money, funnel and growth, live from the database.
import { api, counter, el, store, uzs } from "/common.js";
import { icon } from "/art.js";
import { demoBanner, themePicker } from "/pwa.js";

const T = {
  en: {
    title: "Every local experience in Uzbekistan, bookable online",
    sub: "SilkRoad Experience OS brings craftspeople, families, guides and small tour firms online, sells their experiences to travellers, hotels and travel agencies, and shows each of them how to earn more.",
    site: "See the live site", contact: "Contact us", skip: "Skip to content", impact: "Impact", panel: "Demand", here: "Investors",
    liveTitle: "Live numbers", liveNote: "Counted from the database as this page opened. Sample providers and test payments are left out.",
    sample: "This is a demonstration: the numbers below include sample providers and test payments.",
    noVisits: "No completed visits yet. The system is ready for its first season with real providers.",
    offers: "offers on sale", providers: "providers", regions: "of 14 regions covered", visits: "completed visits", guests: "guests", langs: "guest languages", letters: "signed letters of intent, checked",
    share: "of what travellers paid reached the providers",
    builtTitle: "What is built", builtNote: "Working software, tested end to end. Each part is described in the project's README.",
    b: [
      ["globe", "For travellers", "A site and app in 10 languages: search with filters such as halal or wheelchair access, maps, a trip planner, payment, and tickets with a QR code that can go into Apple or Google Wallet."],
      ["spark", "For providers", "A cabinet that builds an offer from spoken Uzbek, with a calendar, places per time, a team with roles, messages in any language and earnings analytics."],
      ["route", "For agencies and booking sites", "The OCTO standard API, a web portal with trade prices, places held for an agency, and one numbered invoice a month."],
      ["wallet", "Payments", "Octo, Click and Payme, deposits with the rest paid on the day, refunds, gift vouchers, credit for returning guests, and payout lists for the bank."],
      ["shield", "Trust", "Reviews only from real visits, a guarantee, protection from scams in the chat, and verified guides."],
      ["chart", "Intelligence", "What travellers search for and do not find, by region, and a live dashboard for every provider."],
    ],
    modelTitle: "How it earns", plan: "Plan", price: "Price per 30 days", commission: "Commission on bookings", free: "Free", pro: "Pro", business: "Business",
    more: ["Promoted places and advertising for providers and nearby businesses.", "Sales through agencies, hotels and booking sites, on a monthly statement.", "Prices are being tested with the first providers and will change with what they show."],
    statusTitle: "What needs partners", statusNote: "Honest status: the software is done; these steps need contracts or outside reviews before launch.",
    s: ["Merchant contracts and acceptance tests with Octo, Click and Payme.", "A lawyer's review of the terms, taxes, fiscal receipts and where personal data is stored.", "Apple and Google Wallet issuer accounts.", "Certification with GetYourGuide and Viator.", "A native-speaker review of the translations.", "An outside security test."],
    askTitle: "Full numbers for investors", askText: "Revenue, take rate, the booking funnel and month-by-month growth are shared through a private link that expires and can be withdrawn.", askBtn: "Ask for a private link", askNone: "Ask the founder for a private link.",
    mailSubject: "SilkRoad Experience OS: private link",
    // private view
    pTitle: "Live numbers for", pNote: "This link was made for you. Please do not forward it. It expires on {d}, and each opening is counted.", pBad: "This link has expired or was withdrawn. Ask for a new one.",
    days: "Period", d30: "30 days", d90: "90 days", d365: "1 year",
    gmv: "Paid bookings (GMV)", revenue: "SilkRoad revenue", take: "Take rate on bookings", bookings: "Paid bookings", avg: "Average booking", repeat: "Guests who came back", hostsPub: "Providers on sale", hostsSell: "Providers with sales", reply: "Median reply, hours", rating: "Average rating", refunds: "Refunded bookings",
    months: "Paid bookings by month", monthsNote: "Last 12 months, by the month the booking was paid. Focus the chart and use the arrow keys, or point at a bar.", table: "Show as a table", month: "Month", fees: "Commission", plansCol: "Plans", active: "Active providers", joined: "Providers joined",
    funnel: "Booking funnel", step: "Step", count: "Count", conv: "From the step before", f: ["Offer views", "Places held", "Paid", "Confirmed by the provider", "Visited"],
    channels: "Where bookings came from", languages: "Guests' languages", channel: "Channel", lang: "Language",
    ch: { web: "This site", hotel: "Hotel QR codes", partner: "Agencies and booking sites", ai: "AI assistants", widget: "Providers' own sites" },
    none: "Nothing in this period yet.", foot: "SilkRoad Experience OS", theme: ["Theme", "Auto", "Light", "Dark"],
  },
  ru: {
    title: "Все локальные впечатления Узбекистана — с онлайн-бронированием",
    sub: "SilkRoad Experience OS выводит в онлайн мастеров, семьи, гидов и небольшие турфирмы, продаёт их впечатления туристам, отелям и турагентствам и показывает каждому, как зарабатывать больше.",
    site: "Открыть сайт", contact: "Связаться", skip: "К содержанию", impact: "Влияние", panel: "Спрос", here: "Инвесторам",
    liveTitle: "Живые цифры", liveNote: "Посчитано по базе данных в момент открытия страницы. Примерные поставщики и тестовые платежи не учитываются.",
    sample: "Это демонстрация: цифры ниже включают примерных поставщиков и тестовые платежи.",
    noVisits: "Завершённых визитов пока нет. Система готова к первому сезону с реальными поставщиками.",
    offers: "предложений в продаже", providers: "поставщиков", regions: "из 14 регионов", visits: "завершённых визитов", guests: "гостей", langs: "языков гостей", letters: "подписанных и проверенных писем о намерениях",
    share: "оплаченного туристами получили поставщики",
    builtTitle: "Что уже сделано", builtNote: "Работающая система, проверенная от начала до конца. Каждая часть описана в README проекта.",
    b: [
      ["globe", "Туристам", "Сайт и приложение на 10 языках: поиск с фильтрами, например халяль или доступ для коляски, карты, планировщик поездки, оплата и билеты с QR-кодом, которые можно добавить в Apple или Google Wallet."],
      ["spark", "Поставщикам", "Кабинет, который создаёт предложение из речи на узбекском, с календарём, местами на каждое время, командой с ролями, сообщениями на любом языке и аналитикой доходов."],
      ["route", "Агентствам и сайтам бронирования", "API по стандарту OCTO, веб-портал с оптовыми ценами, закреплённые за агентством места и один пронумерованный счёт в месяц."],
      ["wallet", "Платежи", "Octo, Click и Payme, предоплата с доплатой в день визита, возвраты, подарочные сертификаты, бонусы постоянным гостям и списки выплат для банка."],
      ["shield", "Доверие", "Отзывы только после реальных визитов, гарантия, защита от мошенников в чате и проверенные гиды."],
      ["chart", "Аналитика", "Что туристы ищут и не находят, по регионам, и живая панель для каждого поставщика."],
    ],
    modelTitle: "Как система зарабатывает", plan: "Тариф", price: "Цена за 30 дней", commission: "Комиссия с бронирований", free: "Бесплатный", pro: "Pro", business: "Business",
    more: ["Продвижение и реклама для поставщиков и соседних бизнесов.", "Продажи через агентства, отели и сайты бронирования с ежемесячным расчётом.", "Цены проверяются с первыми поставщиками и изменятся по результатам."],
    statusTitle: "Что требует партнёров", statusNote: "Честный статус: программа готова; эти шаги требуют договоров или внешних проверок до запуска.",
    s: ["Договоры и приёмочные тесты с Octo, Click и Payme.", "Проверка юристом условий, налогов, фискальных чеков и места хранения персональных данных.", "Аккаунты эмитента Apple и Google Wallet.", "Сертификация в GetYourGuide и Viator.", "Проверка переводов носителями языка.", "Внешний тест безопасности."],
    askTitle: "Полные цифры для инвесторов", askText: "Выручка, доля комиссии, воронка бронирований и рост по месяцам доступны по личной ссылке, у которой есть срок и которую можно отозвать.", askBtn: "Запросить личную ссылку", askNone: "Запросите личную ссылку у основателя.",
    mailSubject: "SilkRoad Experience OS: личная ссылка",
    pTitle: "Живые цифры для", pNote: "Ссылка создана для вас. Пожалуйста, не пересылайте её. Она действует до {d}, каждое открытие учитывается.", pBad: "Срок ссылки истёк или она отозвана. Запросите новую.",
    days: "Период", d30: "30 дней", d90: "90 дней", d365: "1 год",
    gmv: "Оплаченные брони (GMV)", revenue: "Выручка SilkRoad", take: "Доля комиссии", bookings: "Оплаченные брони", avg: "Средняя бронь", repeat: "Вернувшиеся гости", hostsPub: "Поставщики в продаже", hostsSell: "Поставщики с продажами", reply: "Медиана ответа, часов", rating: "Средняя оценка", refunds: "Возвраты",
    months: "Оплаченные брони по месяцам", monthsNote: "Последние 12 месяцев, по месяцу оплаты. Выберите график и используйте стрелки или наведите на столбец.", table: "Показать таблицей", month: "Месяц", fees: "Комиссия", plansCol: "Тарифы", active: "Активные поставщики", joined: "Новые поставщики",
    funnel: "Воронка бронирования", step: "Шаг", count: "Количество", conv: "От предыдущего шага", f: ["Просмотры предложений", "Удержанные места", "Оплачено", "Подтверждено поставщиком", "Визит состоялся"],
    channels: "Откуда пришли брони", languages: "Языки гостей", channel: "Канал", lang: "Язык",
    ch: { web: "Этот сайт", hotel: "QR-коды в отелях", partner: "Агентства и сайты бронирования", ai: "ИИ-ассистенты", widget: "Сайты поставщиков" },
    none: "За этот период пока ничего нет.", foot: "SilkRoad Experience OS", theme: ["Тема", "Авто", "Светлая", "Тёмная"],
  },
  uz: {
    title: "O‘zbekistondagi har bir mahalliy taassurot — onlayn bron bilan",
    sub: "SilkRoad Experience OS hunarmandlar, oilalar, gidlar va kichik turfirmalarni onlaynga olib chiqadi, ularning taassurotlarini sayyohlar, mehmonxonalar va turagentliklarga sotadi hamda har biriga ko‘proq daromad qilish yo‘lini ko‘rsatadi.",
    site: "Saytni ko‘rish", contact: "Bog‘lanish", skip: "Asosiy qismga o‘tish", impact: "Ta’sir", panel: "Talab", here: "Investorlarga",
    liveTitle: "Jonli raqamlar", liveNote: "Sahifa ochilgan paytda ma’lumotlar bazasidan sanaldi. Namuna provayderlar va sinov to‘lovlari kirmaydi.",
    sample: "Bu namoyish: quyidagi raqamlarga namuna provayderlar va sinov to‘lovlari kiradi.",
    noVisits: "Hali yakunlangan tashrif yo‘q. Tizim haqiqiy provayderlar bilan birinchi mavsumga tayyor.",
    offers: "ta taklif sotuvda", providers: "ta provayder", regions: "ta viloyat (14 tadan)", visits: "ta yakunlangan tashrif", guests: "ta mehmon", langs: "ta mehmon tili", letters: "ta tekshirilgan niyat xati",
    share: "— sayyohlar to‘lagan puldan provayderlarga yetgan qismi",
    builtTitle: "Nima qurilgan", builtNote: "Boshidan oxirigacha sinovdan o‘tgan ishlaydigan tizim. Har bir qismi loyihaning README faylida yozilgan.",
    b: [
      ["globe", "Sayyohlar uchun", "10 tildagi sayt va ilova: halol yoki aravachaga qulaylik kabi filtrlar bilan qidiruv, xarita, sayohat rejasi, to‘lov va Apple yoki Google Wallet’ga qo‘shiladigan QR kodli chipta."],
      ["spark", "Provayderlar uchun", "O‘zbekcha nutqdan taklif yaratadigan kabinet: kalendar, har bir vaqtdagi joylar, rollar bilan jamoa, istalgan tildagi xabarlar va daromad tahlili."],
      ["route", "Agentliklar va bron saytlari uchun", "OCTO standartidagi API, ulgurji narxli veb-portal, agentlikka ajratilgan joylar va oyiga bitta raqamli hisob-faktura."],
      ["wallet", "To‘lovlar", "Octo, Click va Payme, oldindan qisman to‘lov, qaytarishlar, sovg‘a sertifikatlari, qaytgan mehmonlarga kredit va bank uchun to‘lov ro‘yxatlari."],
      ["shield", "Ishonch", "Faqat haqiqiy tashrifdan keyingi sharhlar, kafolat, chatda firibgarlikdan himoya va tekshirilgan gidlar."],
      ["chart", "Tahlil", "Sayyohlar nimani qidirib topolmayotgani, viloyatlar bo‘yicha, va har bir provayder uchun jonli panel."],
    ],
    modelTitle: "Qanday daromad qiladi", plan: "Tarif", price: "30 kunlik narx", commission: "Bronlardan komissiya", free: "Bepul", pro: "Pro", business: "Business",
    more: ["Provayderlar va yaqin bizneslar uchun ko‘tarilgan o‘rin va reklama.", "Agentliklar, mehmonxonalar va bron saytlari orqali sotuv, oylik hisob-kitob bilan.", "Narxlar birinchi provayderlar bilan sinovda va natijaga qarab o‘zgaradi."],
    statusTitle: "Hamkor talab qiladigan ishlar", statusNote: "Halol holat: dastur tayyor; bu qadamlar ishga tushirishdan oldin shartnoma yoki tashqi tekshiruvni talab qiladi.",
    s: ["Octo, Click va Payme bilan shartnoma va qabul sinovi.", "Shartlar, soliqlar, fiskal cheklar va shaxsiy ma’lumot saqlanadigan joy bo‘yicha yurist tekshiruvi.", "Apple va Google Wallet emitent hisoblari.", "GetYourGuide va Viator sertifikatsiyasi.", "Tarjimalarni ona tilida so‘zlashuvchilar tekshiruvi.", "Tashqi xavfsizlik sinovi."],
    askTitle: "Investorlar uchun to‘liq raqamlar", askText: "Daromad, komissiya ulushi, bron voronkasi va oylik o‘sish shaxsiy havola orqali ko‘rsatiladi: uning muddati bor va uni bekor qilish mumkin.", askBtn: "Shaxsiy havola so‘rash", askNone: "Shaxsiy havolani asoschidan so‘rang.",
    mailSubject: "SilkRoad Experience OS: shaxsiy havola",
    pTitle: "Jonli raqamlar:", pNote: "Bu havola siz uchun yaratilgan. Iltimos, uni boshqalarga yubormang. U {d} gacha amal qiladi, har bir ochilishi sanaladi.", pBad: "Havola muddati tugagan yoki bekor qilingan. Yangisini so‘rang.",
    days: "Davr", d30: "30 kun", d90: "90 kun", d365: "1 yil",
    gmv: "To‘langan bronlar (GMV)", revenue: "SilkRoad daromadi", take: "Komissiya ulushi", bookings: "To‘langan bronlar", avg: "O‘rtacha bron", repeat: "Qaytib kelgan mehmonlar", hostsPub: "Sotuvdagi provayderlar", hostsSell: "Sotuvi bor provayderlar", reply: "Javob mediani, soat", rating: "O‘rtacha baho", refunds: "Qaytarilgan bronlar",
    months: "Oylar bo‘yicha to‘langan bronlar", monthsNote: "So‘nggi 12 oy, to‘lov oyi bo‘yicha. Grafikni tanlab, strelka tugmalaridan foydalaning yoki ustunga olib boring.", table: "Jadval ko‘rinishida", month: "Oy", fees: "Komissiya", plansCol: "Tariflar", active: "Faol provayderlar", joined: "Yangi provayderlar",
    funnel: "Bron voronkasi", step: "Qadam", count: "Soni", conv: "Oldingi qadamdan", f: ["Taklif ko‘rishlari", "Band qilingan joylar", "To‘langan", "Provayder tasdiqlagan", "Tashrif bo‘lgan"],
    channels: "Bronlar qayerdan kelgan", languages: "Mehmonlar tillari", channel: "Kanal", lang: "Til",
    ch: { web: "Shu sayt", hotel: "Mehmonxona QR kodlari", partner: "Agentliklar va bron saytlari", ai: "AI yordamchilar", widget: "Provayderlarning o‘z saytlari" },
    none: "Bu davrda hali hech narsa yo‘q.", foot: "SilkRoad Experience OS", theme: ["Mavzu", "Avto", "Yorug‘", "Qorong‘i"],
  },
};

const app = document.getElementById("app"), pick = document.getElementById("lang"), $ = (id) => document.getElementById(id);
let lang = [new URLSearchParams(location.search).get("lang"), store.get("lang")].find((l) => T[l]) ?? "en";
pick.value = lang;
pick.onchange = () => { lang = pick.value; store.set("lang", lang); draw(); };

// The private key arrives after "#", which no server sees. It is moved out of the address bar at once and kept only for this tab.
const fromHash = /^#k=(iv_[\w-]{32})$/.exec(location.hash)?.[1];
if (fromHash) { sessionStorage.setItem("investorKey", fromHash); history.replaceState(null, "", location.pathname + location.search); }
const key = sessionStorage.getItem("investorKey");

let pub = null, cfg = null, live = null, liveError = null, days = 90;
const pct = (x, d = 0) => (x == null ? "—" : `${(x * 100).toFixed(d)}%`);
const fx = () => (lang === "en" && cfg?.fx?.rates?.USD ? { code: "USD", rate: cfg.fx.rates.USD } : null);
const money = (n) => (n == null ? "—" : uzs(Math.round(n), lang, fx()));
/** In tables, so'm only: the dollar estimate would make every column twice as wide on a phone. */
const plain = (n) => (n == null ? "—" : uzs(Math.round(n), lang, null));
const short = (n) => new Intl.NumberFormat(lang === "uz" ? "ru" : lang, { notation: "compact", maximumFractionDigits: 1 }).format(n);
const monthName = (m) => new Intl.DateTimeFormat(lang === "uz" ? "uz-Latn" : lang, { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));
const longDay = (d) => new Intl.DateTimeFormat(lang === "uz" ? "uz-Latn" : lang, { day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
const langName = (k) => { try { return new Intl.DisplayNames([lang === "uz" ? "uz-Latn" : lang], { type: "language" }).of(k) ?? k; } catch { return k; } };
const tile = (k, v, label, show = String) => el("div.card.tile", {}, v == null ? el("b", {}, "—") : counter(k, v, show), el("span.muted", {}, label));
const section = (title, ...kids) => el("section.stack", { style: "gap:16px" }, el("h2", {}, title), ...kids);
const table = (label, head, rows, numeric = []) => el("div.scroll", { tabindex: 0, role: "region", "aria-label": label }, el("table", {},
  el("thead", {}, el("tr", {}, head.map((h, i) => el(numeric.includes(i) ? "th.n" : "th", { scope: "col" }, h)))),
  el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c, i) => el(numeric.includes(i) ? "td.n" : "td", {}, c)))))));

/** One series of columns with a single focusable plot: arrow keys walk the months, a pointer shows the nearest one. */
function chart(series, label) {
  const max = Math.max(1, ...series.map((s) => s.value));
  const tip = el("div.tip", { hidden: true }), said = el("span.vh", { role: "status" });
  let at = -1;
  const show = (i) => {
    at = Math.max(0, Math.min(series.length - 1, i)); const s = series[at], c = cols[at];
    cols.forEach((x, j) => x.toggleAttribute("data-on", j === at));
    tip.hidden = false; tip.replaceChildren(el("b", {}, money(s.value)), el("span", {}, s.note));
    const r = c.getBoundingClientRect(), p = plot.getBoundingClientRect();
    tip.style.left = `${Math.min(Math.max(r.left + r.width / 2 - p.left, 90), p.width - 90)}px`;
    said.textContent = `${s.label}: ${money(s.value)}, ${s.note}`;
  };
  const hide = () => { tip.hidden = true; cols.forEach((x) => x.removeAttribute("data-on")); };
  const pickAt = (e) => { const p = plot.getBoundingClientRect(), x = document.dir === "rtl" ? p.right - e.clientX : e.clientX - p.left; show(Math.floor((x / p.width) * series.length)); };
  const cols = series.map((s) => el("span.col", {}, el("i", { style: `height:${s.value ? Math.max(2, (s.value / max) * 100) : 0}%` })));
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  const plot = el("div.plot", { tabindex: 0, role: "group", "aria-label": label, onpointermove: pickAt, onpointerdown: pickAt, onpointerleave: hide, onfocus: () => show(at < 0 ? series.length - 1 : at), onblur: hide,
    onkeydown: (e) => { const to = e.key === "Home" ? 0 : e.key === "End" ? series.length - 1 : e.key in step ? at + step[e.key] : null; if (to !== null) { e.preventDefault(); show(to); } } }, cols, tip, said);
  return el("figure", {}, plot, el("div.row.between.small.muted", {}, el("span", {}, series[0].label), el("span", {}, `${T[lang].gmv}: ${short(max)} UZS max`), el("span", {}, series.at(-1).label)));
}

function privatePart(t) {
  if (liveError) return el("div.note.warn", { role: "alert" }, t.pBad);
  if (!live) return null;
  const m = live.money, h = live.hosts, q = live.quality, f = live.funnel;
  const period = el("div.row", { role: "group", "aria-label": t.days }, [[30, t.d30], [90, t.d90], [365, t.d365]].map(([n, label]) =>
    el("button.mini" + (days === n ? ".primary" : ""), { type: "button", "aria-pressed": String(days === n), onclick: async () => { days = n; await loadLive(); draw(); } }, label)));
  const steps = [f.views, f.holds, f.paid, f.confirmed, f.visited];
  const series = live.months.map((x) => ({ label: monthName(x.month), value: Number(x.gmv), note: `${x.bookings} · ${t.fees} ${money(Number(x.fees))}` }));
  const group = (rows, name) => rows.length ? table(name, [name === t.channels ? t.channel : t.lang, t.bookings, t.gmv], rows.map((r) => [name === t.channels ? t.ch[r.k] ?? r.k : langName(r.k), String(r.n), plain(Number(r.gmv))]), [1, 2]) : el("p.muted", {}, t.none);
  return el("section.card.stack.private", { style: "gap:22px", "aria-labelledby": "pv-h" },
    el("div.row.between", {}, el("div.stack", { style: "gap:4px" }, el("h2", { id: "pv-h" }, `${t.pTitle} ${live.label}`), el("p.small.muted", {}, t.pNote.replace("{d}", longDay(live.expires_at)))), period),
    live.sample && el("div.note.warn", { role: "status" }, t.sample),
    el("div.tiles", {}, tile("gmv", Number(m.gmv), t.gmv, money), tile("rev", Number(m.revenue), t.revenue, money), tile("take", m.take_rate, t.take, (x) => pct(x, 1)), tile("bk", Number(m.bookings), t.bookings),
      tile("avg", Number(m.average), t.avg, money), tile("rep", live.repeat.rate, t.repeat, (x) => pct(x)), tile("pub", Number(h.published), t.hostsPub), tile("sell", Number(h.selling), t.hostsSell),
      tile("reply", q.reply_hours, t.reply, (x) => String(x)), tile("rating", q.rating, t.rating, (x) => (x == null ? "—" : Number(x).toFixed(2))), tile("ref", m.refund_rate, t.refunds, (x) => pct(x, 1))),
    el("div.stack", { style: "gap:8px" }, el("h3", {}, t.months), el("p.small.muted", {}, t.monthsNote), chart(series, `${t.months}. ${t.monthsNote}`),
      el("details", {}, el("summary", {}, t.table), table(t.months, [t.month, t.bookings, t.gmv, t.fees, t.plansCol, t.active, t.joined],
        live.months.map((x) => [monthName(x.month), String(x.bookings), plain(Number(x.gmv)), plain(Number(x.fees)), plain(Number(x.plans)), String(x.active), String(x.joined)]), [1, 2, 3, 4, 5, 6]))),
    el("div.stack", { style: "gap:8px" }, el("h3", {}, t.funnel), table(t.funnel, [t.step, t.count, t.conv], t.f.map((name, i) => [name, String(steps[i] ?? 0), i ? pct(steps[i - 1] ? steps[i] / steps[i - 1] : null) : ""]), [1, 2])),
    el("div.two", {}, el("div.stack", { style: "gap:8px" }, el("h3", {}, t.channels), group(live.channels, t.channels)), el("div.stack", { style: "gap:8px" }, el("h3", {}, t.languages), group(live.languages, t.languages))));
}

function draw() {
  const t = T[lang], k = pub.traction, s = pub.supply;
  document.documentElement.lang = lang;
  document.title = `${t.here} | SilkRoad Experience OS`;
  for (const [id, v] of [["toImpact", t.impact], ["toPanel", t.panel], ["here", t.here], ["foot", t.foot], ["skip", t.skip]]) $(id).textContent = v;
  $("prefs").replaceChildren(themePicker({ theme: t.theme[0], auto: t.theme[1], light: t.theme[2], dark: t.theme[3] }));
  const mail = pub.contact && `mailto:${pub.contact}?subject=${encodeURIComponent(t.mailSubject)}`;
  const plans = ["free", "pro", "business"].filter((p) => pub.plans[p]);
  app.replaceChildren(el("div.wrap", {},
    el("div.stack.investhero", { style: "gap:14px" }, el("h1", {}, t.title), el("p.intro", {}, t.sub),
      el("div.row", {}, el("a.btn.primary", { href: "/" }, t.site), mail && el("a.btn", { href: mail }, t.contact))),
    privatePart(t),
    section(t.liveTitle, pub.sample ? el("div.note.warn", { role: "status" }, t.sample) : el("p.small.muted", {}, t.liveNote),
      el("div.tiles", {}, tile("o", s.listings, t.offers), tile("p", s.hosts, t.providers), tile("r", s.regions, t.regions), tile("v", k.visits, t.visits), tile("g", k.guests, t.guests), tile("l", k.languages, t.langs), tile("lt", pub.letters.confirmed, t.letters)),
      k.visits ? el("p", {}, el("b", {}, pct(k.host_share)), " ", t.share) : el("div.note", {}, t.noVisits)),
    section(t.builtTitle, el("p.small.muted", {}, t.builtNote), el("ul.built", {}, t.b.map(([i, h, x]) => el("li.card", {}, icon(i, 26), el("h3", {}, h), el("p.small", {}, x))))),
    section(t.modelTitle, table(t.modelTitle, [t.plan, t.price, t.commission], plans.map((p) => [t[p], plain(pub.plans[p].price), `${pub.plans[p].commission}%`]), [1, 2]),
      el("ul.stack.small", { style: "gap:6px" }, t.more.map((x) => el("li", {}, x)))),
    section(t.statusTitle, el("p.small.muted", {}, t.statusNote), el("ul.stack", { style: "gap:6px" }, t.s.map((x) => el("li", {}, x)))),
    !live && section(t.askTitle, el("p", { style: "max-width:68ch" }, t.askText), mail ? el("a.btn.primary", { href: mail, style: "justify-self:start" }, t.askBtn) : el("p.muted", {}, t.askNone))));
}

async function loadLive() {
  try { live = await api("/api/investors/live", { key, days }); liveError = null; }
  catch (e) { live = null; liveError = e; if (e.status === 401) sessionStorage.removeItem("investorKey"); }
}
try {
  [pub, cfg] = await Promise.all([api("/api/investors"), api("/api/config")]);
  if (key) await loadLive();
  demoBanner(cfg, "Demo");
  draw();
} catch (e) { app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, e.message))); }
