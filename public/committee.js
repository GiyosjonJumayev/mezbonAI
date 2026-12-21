// The regional tourism report for the Tourism Committee and regional tourism departments. Opened with a read-only
// link (#k=…, kept only for this browser tab) or by a signed-in administrator. Counts only, printable, with CSV.
import { api, el, som, toast, dateFmt } from "/common.js";
import { themePicker } from "/pwa.js";

document.getElementById("prefs").append(themePicker({ theme: "Mavzu", auto: "Avtomatik", light: "Yorug‘", dark: "Qorong‘i" }));
const app = document.getElementById("app");
const LANG = { uz: "O‘zbekcha", en: "Inglizcha", ru: "Ruscha", zh: "Xitoycha", ko: "Koreyscha", ja: "Yaponcha", tr: "Turkcha", ar: "Arabcha", de: "Nemischa", fr: "Fransuzcha" };
const TYPE = { artisan: "Hunarmand", guesthouse: "Oilaviy mehmon uyi", hotel: "Mehmonxona", operator: "Turizm biznesi", provider: "Tajriba tashkilotchisi", guide: "Gid", agency: "Tur firma" };
const PERIODS = [[30, "30 kun"], [90, "90 kun"], [365, "1 yil"]];
const nf = new Intl.NumberFormat("uz-UZ"), num = (n) => nf.format(n ?? 0);
const pct = (x) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const uzDate = (d) => d.split("-").reverse().join(".");
let names;
try { names = new Intl.DisplayNames(["uz", "ru", "en"], { type: "region" }); } catch { names = { of: (c) => c }; }

// The link's secret leaves the address bar at once and lives only in this tab.
const hashKey = /^#k=(ob_[\w-]{32})$/.exec(location.hash)?.[1];
if (hashKey) { sessionStorage.setItem("obkey", hashKey); history.replaceState(null, "", "/qomita"); }
const key = () => sessionStorage.getItem("obkey");
let cfg, days = 90, region = "", data;

const fetchReport = () => (key()
  ? api("/api/committee/report", { key: key(), days, region: region || null })
  : api(`/api/admin/committee?days=${days}${region ? `&region=${region}` : ""}`));

function door(message) {
  const input = el("input", { id: "oblink", type: "url", required: true, autocomplete: "off", placeholder: "https://…/qomita#k=ob_…" });
  const err = el("p.formerr", { role: "alert", hidden: !message }, message ?? "");
  app.replaceChildren(el("div.wrap.narrow", {}, el("section.card.stack", { style: "gap:14px" },
    el("h1", {}, "Hududiy turizm hisoboti"),
    el("p", {}, "Bu sahifa Turizm qo‘mitasi va viloyat turizm boshqarmalari uchun: turistlar oqimi, tillar, mashhur yo‘nalishlar va qishloq bizneslariga yetib borgan daromad. Kirish uchun SilkRoad ma’muriyati bergan havola kerak."),
    err,
    el("form.stack", { style: "gap:10px", onsubmit: (e) => {
      e.preventDefault();
      const k = /#k=(ob_[\w-]{32})/.exec(input.value)?.[1];
      if (!k) { err.textContent = "Havola noto‘g‘ri. To‘liq havolani joylashtiring."; err.hidden = false; input.focus(); return; }
      sessionStorage.setItem("obkey", k); load();
    } }, el("label", { for: "oblink" }, "Sizga berilgan havola"), input, el("button.primary", { type: "submit" }, "Hisobotni ochish")),
    el("p.small.muted", {}, "Havolani olish uchun platforma ma’muriyatiga murojaat qiling. Havola muddatli va istalgan vaqtda bekor qilinishi mumkin."))));
}

async function load() {
  try { data = await fetchReport(); }
  catch (e) {
    if (e.status === 401) { const had = key(); sessionStorage.removeItem("obkey"); return door(had ? "Havola muddati o‘tgan yoki bekor qilingan." : null); }
    app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, e.message)));
    return;
  }
  draw();
}

const table = (caption, head, rows, numeric = []) => el("div.scroll", { tabindex: 0, role: "region", "aria-label": caption },
  el("table", {}, el("caption.vh", {}, caption), el("thead", {}, el("tr", {}, head.map((h, i) => el(numeric.includes(i) ? "th.n" : "th", { scope: "col" }, h)))),
    el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c, i) => el(numeric.includes(i) ? "td.n" : "td", {}, c)))))));
const bar = (value, max, text) => el("div.bar", {}, value > 0 && el("i", { style: `width:${Math.max(2, (value / Math.max(1, max)) * 80)}%` }), el("span", {}, text ?? num(value)));
const section = (title, sub, ...kids) => el("section.card.stack", { style: "gap:12px" }, el("h2", {}, title), sub && el("p.small.muted", {}, sub), ...kids);
const empty = (t = "Bu davrda ma’lumot yo‘q.") => el("p.muted", {}, t);
const earned = (x) => (x.visits ? money(x.host_uzs) : "—"); // nothing happened is not the same as hidden
const money = (v, why = `kamida ${data.min_hosts} mezbon daromad olganda ko‘rsatiladi`) => (v == null ? el("span.muted.small", { title: why }, "yashirin") : som(v));

function draw() {
  const r = data, t = r.totals, scope = r.name ?? "Butun respublika", locked = Boolean(r.viewer?.region);
  const maxGuests = Math.max(...r.regions.map((x) => x.guests)), maxMonth = Math.max(...r.months.map((m) => m.guests));
  const unmet = r.regions.reduce((a, x) => a + x.unmet, 0), searches = r.regions.reduce((a, x) => a + x.searches, 0);
  const regionSelect = el("select", { id: "obregion", disabled: locked, onchange: (e) => { region = e.target.value; load(); } },
    el("option", { value: "" }, "Butun respublika"), Object.entries(cfg.regions).map(([k, n]) => el("option", { value: k, selected: (r.region ?? "") === k }, n)));
  const gap = r.regions.filter((x) => x.unmet > 0).sort((a, b) => b.unmet - a.unmet)[0];
  document.title = `${scope}: hududiy turizm hisoboti | SilkRoad`;
  app.replaceChildren(el("div.wrap.stack.report-page", { style: "gap:20px" },
    el("div.row.between", {},
      el("div.stack", { style: "gap:4px" }, el("p.small.muted", {}, "SilkRoad Experience OS · Hududiy turizm hisoboti"), el("h1", {}, `${scope}: ${uzDate(r.from)} – ${uzDate(r.to)}`),
        r.viewer && el("p.small.muted", {}, `Kim uchun: ${r.viewer.label} · havola ${uzDate(r.viewer.expires_at.slice(0, 10))} gacha amal qiladi`)),
      el("div.row.noprint", {}, el("button.primary", { type: "button", onclick: () => print() }, "Chop etish / PDF"), el("button", { type: "button", onclick: csv }, "CSV yuklash"))),
    el("div.row.noprint", {},
      el("div.chips", { role: "group", "aria-label": "Davr" }, PERIODS.map(([d, n]) => el("button", { type: "button", "aria-pressed": String(r.days === d), onclick: () => { days = d; load(); } }, n))),
      el("label.row", { for: "obregion" }, el("span", {}, "Hudud"), regionSelect)),
    r.sample && el("div.note.warn", { role: "note" }, "Namoyish sayti: raqamlar namuna mezbonlar va sinov to‘lovlaridan olingan. Haqiqiy saytda faqat haqiqiy to‘lovlar sanaladi."),
    el("div.tiles", {}, [
      ["Amalga oshgan tashriflar", num(t.visits)], ["Mehmonlar", num(t.guests)], ["Chet tilida bron qilgan mehmonlar", `${num(t.foreign_lang_guests)} (${pct(t.guests ? t.foreign_lang_guests / t.guests : null)})`],
      ["Mehmon-kechalar (oilaviy mehmon uylarida)", num(t.guest_nights)], ["Mahalliy bizneslarga tushgan daromad", money(t.host_uzs)], ["Tushumning biznesga qolgan ulushi", pct(t.host_share)],
      ...(r.region ? [] : [["Daromadning Toshkentdan tashqaridagi ulushi", pct(t.outside_capital)], ["Tashrif bo‘lgan hududlar", `${t.regions_reached} / ${r.regions.length}`]]),
      ["Daromad olgan bizneslar", num(t.earning_hosts)], ["Javobsiz qidiruvlar", `${num(unmet)} / ${num(searches)}`],
    ].map(([k, v]) => el("div.card.tile", {}, el("b", {}, v), el("span.muted", {}, k)))),
    gap && el("div.note", { role: "note" }, `Eng katta bo‘shliq: ${gap.name}. ${num(gap.unmet)} ta qidiruv natijasiz qoldi, hududda ${num(gap.offers)} ta taklif bor. Bu yerda yangi mezbonlarni o‘qitish va qo‘llab-quvvatlash eng katta samara beradi.`),
    section("Hududlar kesimida", `Amalga oshgan tashriflar va ta’minot. Daromad faqat kamida ${r.min_hosts} ta biznes ishlagan hududda ko‘rsatiladi, shunda birorta biznesning shaxsiy daromadi bilinmaydi.`,
      table("Hududlar", ["Hudud", "Mehmonlar", "Tashriflar", "Mehmon-kechalar", "Biznes daromadi", "Faol takliflar", "Bizneslar", "Joy sahifalari ko‘rilgan", "Javobsiz qidiruv"],
        r.regions.map((x) => [x.name, bar(x.guests, maxGuests), num(x.visits), num(x.guest_nights), earned(x), num(x.offers), num(x.providers), num(x.place_visits), num(x.unmet)]), [2, 3, 4, 5, 6, 7, 8])),
    section("12 oylik dinamika", "Tashrif sanasi bo‘yicha. Daromad kamida uchta biznes ishlagan oylarda ko‘rsatiladi.",
      table("Oylar", ["Oy", "Mehmonlar", "Tashriflar", "Biznes daromadi"], r.months.map((m) => [dateFmt("uz", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${m.month}-01T00:00:00Z`)), bar(m.guests, maxMonth), num(m.visits), earned(m)]), [2, 3])),
    ahead(r.outlook),
    el("div.two", {},
      section("Turistlar qaysi tilda bron qildi", "Bron qilingan til: turist qaysi bozordan kelayotganini ko‘rsatadi.", r.languages.length ? table("Tillar", ["Til", "Mehmonlar"], r.languages.map((x) => [LANG[x.lang] ?? x.lang, num(x.guests)]), [1]) : empty()),
      section("Xorijlik mehmonlarning fuqaroligi", "Tunab qolgan va E-mehmon uchun ma’lumot bergan mehmonlar bo‘yicha.", r.stays.countries.length ? table("Fuqaroliklar", ["Davlat", "Bronlar"], r.stays.countries.map((c) => [`${names.of(c.code) ?? c.code}`, num(c.n)]), [1]) : empty())),
    el("div.two", {},
      section("Mashhur yo‘nalishlar", "Qaysi turdagi tajribalar bron qilindi.", r.categories.length ? table("Yo‘nalishlar", ["Yo‘nalish", "Tashriflar", "Mehmonlar"], r.categories.map((c) => [cfg.categories[c.category]?.uz ?? c.category, num(c.visits), num(c.guests)]), [1, 2]) : empty()),
      section("Eng ko‘p qiziqish uyg‘otgan joylar", "Joylar qo‘llanmasidagi sahifalar ko‘rilishi (bir qurilma kuniga bir marta).", r.places.length ? table("Joylar", ["Joy", "Hudud", "Ko‘rishlar"], r.places.map((p) => [p.name, cfg.regions[p.region] ?? p.region, num(p.visitors)]), [2]) : empty())),
    el("div.two", {},
      section("Talab bo‘shliqlari", "Turist qidirdi, lekin taklif topmadi: yangi xizmatlarni qayerda rivojlantirish kerak.", r.gaps.length ? table("Bo‘shliqlar", ["Yo‘nalish", "Qidiruv", "Natijasiz"], r.gaps.map((g) => [cfg.categories[g.category]?.uz ?? g.category, num(g.searches), num(g.unmet)]), [1, 2]) : empty("Bu davrda natijasiz qidiruv yo‘q.")),
      section("Xorijlik mehmonlarni ro‘yxatga olish (E-mehmon)", "Oilaviy mehmon uylarida tunab qolishlar va ro‘yxatga olish intizomi.",
        el("dl.facts", {}, [["Tunab qolingan tashriflar", num(r.stays.stays)], ["Xorijlik mehmonlar", num(r.stays.foreigners)], ["Pasport ma’lumoti oldindan yuborilgan", `${num(r.stays.given)} (${pct(r.stays.stays ? r.stays.given / r.stays.stays : null)})`], ["Mezbon ro‘yxatga olganini belgilagan", `${num(r.stays.registered)} (${pct(r.stays.stays ? r.stays.registered / r.stays.stays : null)})`]].map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))))),
    section("Bizneslar", "Platformadagi mahalliy turizm bizneslari.",
      el("dl.facts", {}, [["Ro‘yxatdan o‘tgan", num(r.providers.registered)], ["Davr ichida yangi", num(r.providers.new)], ["Sotuvdagi taklifi bor", num(r.providers.selling)], ["Tekshirilgan", num(r.providers.verified)], ["Mezbonlar akademiyasini tugatgan", num(r.providers.trained)]].map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
      r.providers.types.length > 0 && el("p.small", {}, "Turi bo‘yicha: ", r.providers.types.map((x) => `${TYPE[x.type] ?? x.type} ${x.n}`).join(", "))),
    section("Metodika", null, el("ul.small.muted", {},
      el("li", {}, "Tashrif: to‘langan, qaytarilmagan va mezbon tasdiqlagan bron, sanasi hisobot davrida va bugungacha."),
      el("li", {}, "Daromad: mezbonga qoladigan qism (platforma komissiyasidan keyin). Kamida uchta biznes ishlagan joyda ko‘rsatiladi."),
      el("li", {}, "Qidiruvlar: turistlar saytdagi qidiruvi; botlar va namuna qidiruvlar sanalmaydi."),
      el("li", {}, "Hisobotda ism, telefon, email yoki pasport ma’lumoti yo‘q. Hisobot har ochilganda yangidan hisoblanadi."),
      el("li", {}, `Tuzilgan: ${dateFmt("uz", { timeZone: "Asia/Tashkent", dateStyle: "long", timeStyle: "short" }).format(new Date(r.generated_at))}.`)))));
}

const STATUS = { up: ["▲ O‘smoqda", ".ok"], steady: ["● Barqaror", ""], down: ["▼ Kamaymoqda", ".warn"], unknown: ["Ma’lumot kam", ""] };
/** The next three months: what travellers will probably look for, what is booked already, and where offers are missing. */
function ahead(o) {
  const name = (m) => dateFmt("uz", { timeZone: "UTC", month: "long" }).format(new Date(`${m}-01T00:00:00Z`));
  const known = o.regions.filter((x) => x.status !== "unknown").sort((a, b) => b.months[0].searches - a.months[0].searches), few = o.regions.length - known.length;
  const cell = (m) => el("span", {}, el("b", {}, num(m.searches)), el("span.small.muted", {}, ` (${num(m.low)}–${num(m.high)})`));
  const sum = (x, k) => x.months.reduce((a, m) => a + m[k], 0);
  return section("Talab prognozi: keyingi uch oy", "Turistlar nechta qidiruv qilishi kutilmoqda. Qavsda ehtimoliy oraliq: haqiqiy son ko‘pincha shu oraliqda bo‘ladi.",
    known.length ? table("Talab prognozi", ["Hudud", "Yo‘nalish", ...o.months.map(name), "Shu oylar uchun so‘ralgan", "Bron qilgan mehmonlar", "Sotuvdagi o‘rinlar"],
      known.map((x) => [x.name, el(`span.badge${STATUS[x.status][1]}`, {}, STATUS[x.status][0]), ...x.months.map(cell), num(sum(x, "asked")), num(sum(x, "booked_guests")), x.offers ? num(sum(x, "places")) : "taklif yo‘q"]), [2, 3, 4, 5, 6, 7]) : empty("Prognoz uchun qidiruvlar hali kam."),
    few > 0 && known.length > 0 && el("p.small.muted", {}, `${few} ta hududda oxirgi to‘rt haftada 10 tadan kam qidiruv bo‘lgan: taxminiy son berilmaydi.`),
    o.chances.length > 0 && el("h3", {}, "Yangi mezbon qayerda kerak"),
    o.chances.length > 0 && table("Yangi mezbon qayerda kerak", ["Hudud", "Yo‘nalish", "Natijasiz qidiruv (90 kun)", "Hozirgi takliflar"], o.chances.map((c) => [c.name, cfg.categories[c.category]?.uz ?? c.category, `${num(c.unmet)} / ${num(c.searches)}`, num(c.offers)]), [2, 3]),
    el("p.small.muted", {}, `Hisoblash usuli: oxirgi ${o.window} kundagi qidiruvlar, ulardan oldingi ${o.window} kunga nisbatan o‘zgarish (yumshatilgan holda)`, known.some((x) => x.seasonal) ? " va o‘tgan yilgi mavsum." : ". Mavsum hali hisobga olinmagan: buning uchun kamida bir yillik ma’lumot kerak."));
}

function csv() {
  const head = ["hudud", "mehmonlar", "tashriflar", "mehmon_kechalar", "biznes_daromadi_som", "faol_takliflar", "bizneslar", "joy_korishlari", "javobsiz_qidiruv"];
  const rows = data.regions.map((x) => [x.name, x.guests, x.visits, x.guest_nights, x.host_uzs ?? "", x.offers, x.providers, x.place_visits, x.unmet]);
  const blob = new Blob(["﻿" + [head, ...rows].map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\r\n")], { type: "text/csv" });
  const a = el("a", { href: URL.createObjectURL(blob), download: `hududiy-hisobot-${data.region ?? "respublika"}-${data.to}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("CSV saqlandi");
}

try { cfg = await api("/api/config"); } catch (e) { app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, e.message))); throw e; }
load();
