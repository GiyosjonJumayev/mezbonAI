import { act, api, ask, copy, counter, el, listen, photoSrc, plate, som, store, tint, toast, visual, dateFmt } from "/common.js";
import { account, enter, keyCard } from "/account.js";
import { authScreen, secureCard } from "/auth.js";
import { assistant, forget } from "/assistant.js";
import { icon } from "/art.js";
import { demoBanner, installButton, themePicker } from "/pwa.js";
import { EXTRAS, PRICE_LIMITS, unitPrice } from "/price.js";
import { analytics, calendar, market, PLAN_NAME, plans, tickets } from "/studio.js";
import { adsTab } from "/adsdesk.js";
import { chatDesk } from "/chatdesk.js";
import { reviewDesk } from "/reviewdesk.js";
import { ROLE, assignRow, channelsTab, teamTab } from "/teamdesk.js";
import { staysTab } from "/hoststays.js";
import { academyTab } from "/academy.js";
import { studio } from "/promo.js";

const app = document.getElementById("app");
let cfg, videoDesk; // the studio keeps its photos and videos across redraws
try { cfg = await api("/api/config"); } catch (e) { app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, e.message))); throw e; }
demoBanner(cfg, "Namoyish sayti: ma’lumotlar namuna, pul yechilmaydi.");
document.getElementById("mode").textContent = cfg.ai ? "Matn va tarjima: Claude AI" : "Demo rejim: matn shablondan olinadi, erkin yozishma tarjima qilinmaydi";

document.getElementById("prefs").append(installButton("Ilovani o‘rnatish"), themePicker({ theme: "Mavzu", auto: "Avtomatik", light: "Yorug‘", dark: "Qorong‘i" }), el("a", { href: "/" }, "Sayt"), el("a", { href: "/panel" }, "Talab paneli"), el("a", { href: "/qr" }, "QR kodlar"));

const SAMPLE = "Assalomu alaykum! Men Rishtonda kulolman. Mehmonlarga loydan lagan yasashni o‘rgataman. Ikki soat davom etadi, narxi yuz ellik ming so‘m, sakkiz kishigacha qabul qilaman.";
const DAYS = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const WEEK = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const CHANNEL = { web: "Sayt", hotel: "Mehmonxona QR", ai: "AI yordamchi", widget: "Sayt vidjeti", partner: "Sotuv hamkori" };
const STATUS = { paid: ["Javob kutilmoqda", ".warn"], confirmed: ["Tasdiqlangan", ".ok"], declined: ["Rad etilgan", ""], cancelled: ["Bekor qilingan", ".bad"] };
const STATE = { draft: ["Qoralama", ".warn"], published: ["Sotuvda", ".ok"], paused: ["To‘xtatilgan", ""], blocked: ["Ma’muriyat to‘xtatgan", ".bad"] };
const uzDate = (d) => `${+d.slice(8)}-${MONTHS[+d.slice(5, 7) - 1]}, ${WEEK[new Date(d + "T00:00:00Z").getUTCDay()]}`;
const today = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const page = (...kids) => app.replaceChildren(el("div.wrap", {}, ...kids));

let show = "all", find = "";
let home = null, stop = null, dirty = false, speech = "", freshKey = null, fresh = null;
const tab = () => location.hash.slice(1) || "yordamchi";

function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices();
    // Few devices ship an Uzbek voice; Turkish reads Uzbek Latin closest.
    u.voice = v.find((x) => x.lang.startsWith("uz")) ?? v.find((x) => x.lang.startsWith("tr")) ?? null;
    u.lang = u.voice?.lang ?? "uz-UZ";
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {}
}

const PILLARS = [
  ["AI Business Assistant", "Professional raqamli xizmat yaratadi va boshqarishga yordam beradi: matn, narx, jadval, javoblar."],
  ["Smart Experience Booking", "Xizmat, vaqt, sig‘im, bron va QR check-in bitta joyda."],
  ["Tourism Intelligence", "Turistlar nimani qidirayotgani va biznesingiz natijalari."],
];

// ---- first visit ----------------------------------------------------------------------------
/** Signed out: the sign-in and sign-up screen. */
function welcome() {
  document.getElementById("bottom").replaceChildren();
  page(authScreen({ cfg, start, onCreated: (f) => { fresh = f; } }));
}

// ---- new listing ----------------------------------------------------------------------------
function composer() {
  const text = el("textarea", { maxlength: 4000, placeholder: "Nima o‘rgatasiz, qayerda, qancha vaqt, narxi va necha kishi?", oninput: () => { speech = text.value; heard(); } });
  // As the provider speaks or types, the five things to say are ticked off.
  const ASKS = [["Nima o‘rgatasiz yoki ko‘rsatasiz", (s) => s.trim().split(/\s+/).length >= 4],
    ["Qayerda: shahar yoki tuman", (s) => /\p{Lu}[\p{L}‘’'ʻ-]+(da|dan|dagi)/u.test(s) || Object.values(cfg.regions).some((r) => s.toLowerCase().includes(r.toLowerCase().slice(0, 5))) || /shahar|tuman|qishloq|mahalla/i.test(s)],
    ["Qancha davom etadi", (s) => /soat|daqiqa|minut|kun bo/i.test(s)], ["Bir kishi uchun narxi", (s) => /so[‘’'`]?m|ming|sum|\d{4,}/i.test(s)], ["Necha kishini qabul qilasiz", (s) => /kishi|nafar|odam/i.test(s)]];
  const askList = el("ol.steps.heard", { style: "grid-template-columns:1fr", "aria-live": "polite" });
  function heard() { askList.replaceChildren(...ASKS.map(([t, ok]) => { const y = ok(text.value); return el("li" + (y ? ".done" : ""), {}, t, el("span.vh", {}, y ? " — aytildi" : " — hali aytilmadi")); })); }
  text.value = speech;
  const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const label = el("span", {}, "Gapirishni boshlash");
  const mic = el("button.mic", { type: "button" }, el("i"), label);
  if (SR) {
    let rec = null, final = "";
    mic.onclick = () => {
      if (rec) return rec.stop();
      final = text.value ? text.value.trim() + " " : "";
      rec = new SR();
      rec.lang = "uz-UZ";
      rec.continuous = rec.interimResults = true;
      rec.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) e.results[i].isFinal ? (final += e.results[i][0].transcript + " ") : (interim += e.results[i][0].transcript);
        speech = text.value = final + interim;
        heard();
      };
      rec.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") toast({ "not-allowed": "Mikrofonga ruxsat bering", network: "Nutqni tanish uchun internet kerak", "language-not-supported": "Bu brauzer o‘zbekchani tanimaydi. Matn yozing" }[e.error] ?? "Nutqni tanib bo‘lmadi. Matn yozing", true); };
      rec.onend = () => { rec = null; mic.classList.remove("on"); label.textContent = "Gapirishni boshlash"; };
      try { rec.start(); } catch { rec = null; return toast("Mikrofonni ishga tushirib bo‘lmadi", true); }
      mic.classList.add("on");
      label.textContent = "Eshityapman. To‘xtatish";
    };
  }
  const clock = el("span.muted", { role: "status" });
  return el("div.two", {}, el("div.card", {}, el("h2", {}, "Hunaringiz haqida gapiring"), SR ? mic : el("p.note", {}, "Bu brauzer nutqni tanimaydi. Matn yozing yoki Chrome’da oching."), el("label", {}, "Aytganlaringiz (tuzatish mumkin)", text),
    el("div.row", {},
      el("button.primary", { onclick: act(async () => {
        if (text.value.trim().length < 10) throw new Error("Avval gapiring yoki bir-ikki gap yozing");
        const t0 = performance.now(), sec = () => ((performance.now() - t0) / 1000).toFixed(1);
        const timer = setInterval(() => (clock.textContent = `Tayyorlanmoqda: ${sec()} s`), 100);
        try {
          const l = await api("/api/host/drafts", { transcript: text.value });
          if (l.note) toast(`${l.note}. Demo rejimda tayyorlandi`, true);
          speech = "";
          await reload();
          location.hash = `taklif/${l.id}`;
          toast(`10 tilda tayyor: ${sec()} soniya`);
        } finally { clearInterval(timer); clock.textContent = ""; }
      }) }, "Taklifni tayyorlash"),
      el("button", { onclick: () => { speech = text.value = SAMPLE; heard(); text.focus(); } }, "Namuna matn"), clock)),
  el("div.card", {}, el("h2", {}, "Nimalarni ayting"), el("p.small.muted", {}, "Aytganingiz sari belgilanadi. Aytilmaganini keyin formada to‘ldirasiz."), (heard(), askList), el("p.small.muted", {}, "Keyin: rasmlar, ish kunlari va uchrashuv joyi. Taxminan 5 daqiqa.")));
}

async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => { throw new Error("Rasm ochilmadi. JPG yoki PNG tanlang"); });
  const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = el("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  // A small picture still goes up, but the provider is told that a larger one looks better.
  return { data: c.toDataURL("image/jpeg", 0.82).split(",")[1], small: Math.max(img.width, img.height) < 800 };
}

// ---- listing editor -------------------------------------------------------------------------
const DURATIONS = [[60, "1 soat"], [90, "1,5 soat"], [120, "2 soat"], [180, "3 soat"], [240, "4 soat"], [480, "Kun bo‘yi"]];
const TIME_PRESETS = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "18:00"];
const howLong = (m) => (!m ? "—" : m % 60 === 0 ? `${m / 60} soat` : m > 60 ? `${Math.floor(m / 60)} soat ${m % 60} daqiqa` : `${m} daqiqa`);
let peers = null; // published offers, for the price hint; asked once per page
const askPeers = () => (peers ??= api("/api/listings?log=0").catch(() => []));
/** Template text still waiting for a number ("Davomiyligi: ? daqiqa"). */
const unfilled = (t) => /:\s*\?|\?\s*(daqiqa|kishi|so‘m|soat)/.test(`${t?.title ?? ""} ${t?.description ?? ""}`);

/**
 * The offer editor in numbered steps, with what is still needed before publishing, the guest's view and what the
 * provider earns per guest kept beside it. A draft saves itself a few seconds after each change.
 */
function editor(l) {
  const published = l.status === "published";
  let autosave = null, saving = Promise.resolve(), edits = 0; // `edits` tells a save whether something changed while it was on its way
  const touch = () => { dirty = true; edits++; refresh(); if (!published) { clearTimeout(autosave); autosave = setTimeout(() => quietSave(), 2500); savedNote.textContent = "Saqlanmagan o‘zgarishlar bor"; } else savedNote.textContent = "Saqlanmagan o‘zgarishlar bor: «Saqlash»ni bosing"; };
  const field = (id, label, input, hint) => { input.id = id; return el("div.efield", {}, el("label", { for: id }, label), input, hint && el("span.small.muted", {}, hint)); };
  const numIn = (name, attrs = {}) => el("input", { type: "number", name, value: l[name] ?? "", inputmode: "numeric", oninput: touch, ...attrs });
  const opts = (m, name) => Object.keys(m).map((k) => el("option", { value: k }, name(k)));

  // 1. What and where
  const category = el("select", { name: "category", onchange: () => { touch(); kind(); } }, opts(cfg.categories, (k) => cfg.categories[k].uz));
  category.value = l.category;
  const region = el("select", { name: "region", onchange: touch }, el("option", { value: "" }, "Tanlang"), opts(cfg.regions, (k) => cfg.regions[k]));
  region.value = l.region ?? "";
  const place = el("input", { maxlength: 60, value: l.place ?? "", oninput: touch, placeholder: "Masalan: Rishton" });
  const cert = el("input", { maxlength: 40, value: l.cert_no ?? "", oninput: touch });
  const certBox = field("e-cert", "Gid sertifikati raqami", cert, "Ekskursiya uchun shart");
  const site = el("select", { onchange: touch }, el("option", { value: "" }, "— obida tanlanmagan —"), cfg.sites.map((s) => el("option", { value: s.id, selected: s.id === l.site_id }, s.name.uz)));
  const siteBox = field("e-site", "Qaysi obida uchun", site);
  const r0 = l.route ?? {};
  const from = el("input", { maxlength: 80, value: r0.from ?? "", placeholder: "Masalan: Toshkent aeroporti", oninput: touch }), to = el("input", { maxlength: 80, value: r0.to ?? "", placeholder: "Masalan: Samarqand, mehmonxonangiz", oninput: touch });
  const regionPick = (v) => el("select", { onchange: touch }, el("option", { value: "" }, "— viloyat —"), Object.keys(cfg.regions).map((k) => el("option", { value: k, selected: k === v }, cfg.regions[k])));
  const fromRegion = regionPick(r0.from_region), toRegion = regionPick(r0.to_region);
  const seats = el("input", { type: "number", min: 1, max: 60, value: l.seats ?? "", inputmode: "numeric", oninput: touch });
  const transfer = el("fieldset.stack.transferbox", { style: "gap:8px" }, el("legend", {}, "Transfer: narx bitta mashina uchun"),
    el("div.fields", {}, field("e-from", "Qayerdan", from), field("e-fromr", "Viloyat", fromRegion), field("e-to", "Qayerga", to), field("e-tor", "Viloyat", toRegion), field("e-seats", "Bitta mashinada o‘rindiq", seats)),
    el("p.small.muted", {}, "«Mehmonlar» maydoni endi mashinalar soni: bir vaqtda nechta mashina bera olasiz. Mehmon yo‘lovchilar sonini, olib ketish manzilini va reys raqamini yozadi."));

  // 2. Price, length, group
  const price = numIn("price_uzs", { min: 1000, step: 1000, placeholder: "Masalan: 150000" });
  const duration = numIn("duration_min", { min: 15, max: 720, step: 15, placeholder: "daqiqa" });
  const capacity = numIn("capacity", { min: 1, max: 100, placeholder: "kishi" });
  const nights = el("input", { type: "number", name: "nights", min: 0, max: 30, value: l.nights ?? 0, inputmode: "numeric", oninput: touch });
  const nightsBox = field("e-nights", "Tunab qolish, kecha", nights, "0 — tunab qolinmaydi. Kecha bo‘lsa, xorijlik mehmonni E-mehmon’da ro‘yxatga olish yordamchisi yoqiladi.");
  const durChips = el("div.chips.small", { role: "group", "aria-label": "Tez tanlash: davomiylik" });
  const drawDur = () => durChips.replaceChildren(...DURATIONS.map(([m, t]) => el("button", { type: "button", "aria-pressed": String(Number(duration.value) === m), onclick: () => { duration.value = m; touch(); drawDur(); } }, t)));
  duration.addEventListener("input", drawDur);
  drawDur();
  const priceHint = el("p.small.pricehint", { role: "status" });
  const unitWord = () => (category.value === "transfer" ? "mashina" : "kishi");
  const priceBox = field("e-price", "Narx", price), capBox = field("e-cap", "Mehmonlar", capacity);

  // 3. When
  const times = new Set(l.times), days = new Set(l.weekdays), closed = new Set(l.closed.filter((d) => d >= today()));
  const timeChips = el("div.chips", { role: "group", "aria-label": "Boshlanish vaqtlari", id: "e-times" });
  const drawTimes = () => timeChips.replaceChildren(...[...new Set([...TIME_PRESETS, ...times])].sort().map((t) => el("button", { type: "button", "aria-pressed": String(times.has(t)), onclick: () => { times.has(t) ? times.delete(t) : times.add(t); touch(); drawTimes(); } }, t)));
  drawTimes();
  const otherTime = el("input", { type: "time", step: 900, "aria-label": "Boshqa vaqt" });
  const dayChips = el("div.chips", { role: "group", "aria-label": "Ish kunlari", id: "e-days" }, DAYS.map((d, i) => el("button", { type: "button", "aria-pressed": String(days.has(i + 1)), onclick: (e) => { days.has(i + 1) ? days.delete(i + 1) : days.add(i + 1); e.currentTarget.setAttribute("aria-pressed", String(days.has(i + 1))); touch(); } }, d)));
  const dayOff = el("input", { type: "date", min: today(), "aria-label": "Dam olish kuni" });
  const closedList = el("div.chips");
  const drawClosed = () => closedList.replaceChildren(...[...closed].sort().map((d) => el("button", { type: "button", "aria-label": `${uzDate(d)} kunini ochish`, onclick: () => { closed.delete(d); touch(); drawClosed(); } }, `${uzDate(d)} ×`)));
  drawClosed();

  // 4. Where to meet
  const address = el("input", { maxlength: 200, value: l.address ?? "", oninput: touch, placeholder: "Masalan: Kulollar ko‘chasi 12, Rishton" });
  let point = l.lat == null ? null : { lat: l.lat, lng: l.lng };
  const pointText = el("span.small.muted", { role: "status" });
  const showPoint = () => { pointText.textContent = point ? `Nuqta belgilangan: ${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}` : "Xaritada nuqta belgilanmagan"; };
  const locate = el("button", { type: "button", onclick: act(() => new Promise((done, failed) => {
    if (!navigator.geolocation) return failed(new Error("Bu qurilma joylashuvni bilmaydi"));
    navigator.geolocation.getCurrentPosition((p) => { point = { lat: p.coords.latitude, lng: p.coords.longitude }; touch(); showPoint(); done(); }, () => failed(new Error("Joylashuvga ruxsat berilmadi")), { enableHighAccuracy: true, timeout: 15000 });
  })) }, icon("pin", 20), "Hozir turgan joyim");
  showPoint();

  // 6. Text, one language at a time
  let lg = "uz", textDirty = false;
  const title = el("input", { maxlength: 120, dir: "auto", oninput: () => { textDirty = true; count(); touch(); } }), desc = el("textarea", { maxlength: 1500, rows: 8, dir: "auto", oninput: () => { textDirty = true; count(); touch(); } });
  const counts = el("span.small.muted", { "aria-live": "polite" });
  const count = () => { counts.textContent = `Sarlavha ${title.value.length}/120 · tavsif ${desc.value.length}/1500`; };
  const texts = structuredClone(l.i18n);
  const keep = () => { if (textDirty) { texts[lg] = { title: title.value, description: desc.value }; textDirty = false; } };
  const langChips = el("div.chips", { role: "group", "aria-label": "Til" }, cfg.langs.map((g) => el("button", { type: "button", dataset: { lang: g }, onclick: () => { keep(); lg = g; showText(); refresh(); } }, cfg.langNames[g])));
  function showText() {
    title.lang = desc.lang = lg;
    title.value = texts[lg].title;
    desc.value = texts[lg].description;
    for (const c of langChips.children) c.setAttribute("aria-pressed", String(c.dataset.lang === lg));
    count();
  }
  showText();
  const textNote = el("p.note.warn.small", { role: "note", hidden: true }, "Matnda «?» qolgan: narx, davomiylik va mehmonlar sonini kiriting. Qoralama saqlanganda matn raqamlar bilan o‘zi yangilanadi.");

  // 5. Photos: drop or choose; each is made smaller in the browser first.
  const file = el("input", { type: "file", accept: "image/*", multiple: true, id: "e-photos", onchange: () => upload([...file.files]) });
  async function upload(list) {
    const chosen = list.filter((f) => f.type.startsWith("image/")).slice(0, cfg.maxPhotos - l.photos.length);
    if (!chosen.length) return;
    file.disabled = true;
    try {
      await save();
      let small = 0;
      for (const f of chosen) { const s = await shrink(f); if (s.small) small++; await api(`/api/host/listings/${l.id}/photo`, { data: s.data }); }
      toast(`${chosen.length} ta rasm saqlandi${small ? `. ${small} tasi kichik: sifatliroq rasm yaxshi ko‘rinadi` : ""}`);
    } catch (e) { toast(e.message, true); }
    await reload();
    draw();
  }
  const photo = (what, f) => act(async () => { await save(); await api(`/api/host/listings/${l.id}/photo-${what}`, { file: f }); await reload(); draw(); });
  const drop = el("label.dropzone", { for: "e-photos", ondragover: (e) => { e.preventDefault(); drop.classList.add("over"); }, ondragleave: () => drop.classList.remove("over"), ondrop: (e) => { e.preventDefault(); drop.classList.remove("over"); upload([...e.dataTransfer.files]); } },
    icon("share", 22), el("b", {}, "Rasm qo‘shish"), el("span.small.muted", {}, `Bu yerga tashlang yoki bosib tanlang · ${l.photos.length}/${cfg.maxPhotos}`));
  const photos = el("div.stack", { style: "gap:10px" },
    l.photos.length > 0 && el("div.photos", {}, l.photos.map((f, i) => el("figure", {}, el("img", { src: photoSrc(f, "s"), alt: `${i + 1}-rasm`, loading: "lazy" }),
      el("div.row", { style: "gap:6px" }, i === 0 ? el("span.badge.ok", {}, "Muqova") : el("button.mini", { type: "button", onclick: photo("cover", f) }, "Muqova qilish"), el("button.mini.danger", { type: "button", "aria-label": `${i + 1}-rasmni o‘chirish`, onclick: photo("remove", f) }, "O‘chirish"))))),
    l.photos.length < cfg.maxPhotos ? [drop, file] : el("p.small.muted", {}, "Barcha rasm joylari band"),
    el("ul.tips.small.muted", {}, el("li", {}, "Kamida 3 ta: ish jarayoni, tayyor buyum yoki taom, joyning o‘zi."), el("li", {}, "Kunduzgi yorug‘likda, telefonni yotiq ushlab oling."), el("li", {}, "Rasmda telefon raqami yoki yozuv bo‘lmasin.")));

  // 7. More: flexible prices, add-ons, sales channels
  const form = el("form.stack.editform", { style: "gap:18px", onsubmit: (e) => e.preventDefault() });
  const rules = priceRules(l, { elements: { price_uzs: price } }, touch), sell = channels(l, touch);

  const kind = () => {
    certBox.hidden = category.value !== "tour";
    siteBox.hidden = !["ticket", "tour"].includes(category.value);
    transfer.hidden = category.value !== "transfer";
    nightsBox.hidden = ["ticket", "transfer"].includes(category.value);
    priceBox.querySelector("label").textContent = `Narx, so‘m / ${unitWord()}`;
    capBox.querySelector("label").textContent = category.value === "transfer" ? "Bir vaqtda mashinalar" : "Bir vaqtda mehmonlar, kishi";
  };
  kind();

  // What is still needed. Required items stop publishing; the others make the offer sell better.
  const checks = () => {
    const n = (x) => Number(x.value || 0);
    return [
      ["Viloyat", Boolean(region.value), region, true],
      ["Narx", n(price) >= 1000, price, true],
      ["Davomiylik", n(duration) >= 15, duration, true],
      ["Mehmonlar soni", n(capacity) >= 1, capacity, true],
      ...(category.value === "tour" ? [["Gid sertifikati raqami", cert.value.trim().length > 0, cert, true]] : []),
      ["Kamida bitta boshlanish vaqti", times.size > 0, timeChips, true],
      ["Kamida bitta ish kuni", days.size > 0, dayChips, true],
      ["Kamida 3 ta rasm", l.photos.length >= 3, drop, false],
      ["Uchrashuv manzili yoki xaritadagi nuqta", Boolean(address.value.trim() || point), address, false],
      ["Matn to‘liq, «?» qolmagan", !unfilled(texts.uz) && !unfilled(texts.en), title, false],
    ];
  };
  const goTo = (target) => { target.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); (target.matches("input,select,textarea") ? target : target === drop ? file : target.querySelector("button,input"))?.focus({ preventScroll: true }); };
  const checklist = el("ul.readylist"), bar = el("div.readybar", { role: "progressbar", "aria-label": "Tayyorlik" }, el("i")), readyText = el("b");
  const preview = el("article.card.previewcard", { "aria-label": "Mehmon ko‘rinishi" });
  const earn = el("div.earnbox", { role: "status" });
  const publishBtn = el("button.primary", { type: "button" }, published ? "Saqlash" : "E’lon qilish");
  const savedNote = el("span.small.muted", { role: "status" }, published ? "" : "Qoralama o‘zi saqlanadi");
  function refresh() {
    const list = checks(), need = list.filter((c) => c[3] && !c[1]), done = list.filter((c) => c[1]).length;
    readyText.textContent = need.length ? `E’lon qilish uchun yana ${need.length} ta narsa kerak` : done === list.length ? (published ? "Sotuvda, hammasi to‘liq" : "Hammasi tayyor") : published ? "Sotuvda. Yana yaxshilash mumkin:" : "E’lon qilsa bo‘ladi";
    bar.firstChild.style.width = `${Math.round((100 * done) / list.length)}%`;
    bar.setAttribute("aria-valuenow", String(Math.round((100 * done) / list.length)));
    checklist.replaceChildren(...list.map(([text, ok, target, must]) => el("li" + (ok ? ".ok" : must ? ".need" : ".nice"), {}, el("button.linkish", { type: "button", onclick: () => goTo(target) },
      el("span.mark", { "aria-hidden": "true" }, ok ? "✓" : must ? "!" : "○"), text, el("span.vh", {}, ok ? " (bajarilgan)" : must ? " (shart)" : " (tavsiya)")))));
    publishBtn.setAttribute("aria-disabled", String(need.length > 0 && !published));
    textNote.hidden = !unfilled(texts.uz);
    // The guest's card, in the language being edited.
    const p = Number(price.value || 0), m = Number(duration.value || 0), c = Number(capacity.value || 0), nn = nightsBox.hidden ? 0 : Number(nights.value || 0);
    preview.replaceChildren(el("div.art", {}, l.photos[0] ? el("img.photo", { src: photoSrc(l.photos[0], "s"), alt: "" }) : visual(l)),
      el("div.stack", { style: "gap:6px;padding:14px" }, el("span.small.muted", {}, `${cfg.categories[category.value]?.[lg] ?? cfg.categories[category.value]?.uz ?? ""} · ${[place.value, cfg.regions[region.value]].filter(Boolean).join(", ") || "joy ko‘rsatilmagan"}`),
        el("h3", { dir: "auto", lang: lg }, title.value || "Sarlavha"), el("p.small", {}, [howLong(m), c ? `${c} ${unitWord()}gacha` : null, nn ? `${nn} kecha` : null].filter(Boolean).join(" · ")),
        el("p", {}, el("b", {}, p ? som(p) : "Narx yo‘q"), p ? ` / ${unitWord()}` : "")));
    const pct = home.plan.commission ?? 12;
    earn.replaceChildren(p >= 1000 ? el("div.stack", { style: "gap:4px" }, el("span.small.muted", {}, `Har bir ${unitWord()}dan sizga qoladi`), el("b.big", {}, som(Math.round(p * (1 - pct / 100)))), el("span.small.muted", {}, `SilkRoad ulushi ${pct}% (${home.plan.plan === "free" ? "bepul tarif" : "tarifingiz"}). Mehmonxona QR orqali kelgan mehmondan mehmonxona ulushi ham olinadi.`)) : el("span.small.muted", {}, "Narxni kiriting: sizga qancha qolishini ko‘rsatamiz."));
    hintPrice();
  }
  async function hintPrice() {
    const all = (await askPeers()).filter((x) => x.category === category.value && x.id !== l.id && x.price_uzs > 0 && (x.unit ?? "person") === (category.value === "transfer" ? "vehicle" : "person"));
    if (all.length < 3) return priceHint.replaceChildren();
    const ps = all.map((x) => x.price_uzs).sort((a, b) => a - b), mid = ps[Math.floor(ps.length / 2)], p = Number(price.value || 0);
    const same = all.filter((x) => x.region === region.value).length;
    priceHint.replaceChildren(`Shu yo‘nalishdagi ${all.length} ta taklif${same ? ` (${same} tasi shu viloyatda)` : ""}: ${som(ps[0])} – ${som(ps.at(-1))}, o‘rtachasi ${som(mid)}.`,
      p >= 1000 && p > mid * 1.6 ? el("span.warn", {}, " Narxingiz ancha yuqori: tavsifda nima uchun qimmatligini yozing.") : p >= 1000 && p < mid * 0.5 ? el("span", {}, " Narxingiz ancha past: o‘zingizni arzonga sotmayapsizmi?") : "");
  }

  async function save() {
    const at = edits;
    keep();
    const p = { category: category.value, place: place.value, address: address.value, point, weekdays: [...days], closed: [...closed], pricing: rules.value(), ...sell.value(), times: [...times].sort() };
    if (region.value) p.region = region.value;
    if (category.value === "tour") p.cert_no = cert.value;
    p.site_id = ["ticket", "tour"].includes(category.value) && site.value ? site.value : null;
    p.unit = category.value === "transfer" ? "vehicle" : "person";
    p.seats = category.value === "transfer" && seats.value ? Number(seats.value) : null;
    p.route = category.value === "transfer" ? { from: from.value.trim() || null, to: to.value.trim() || null, from_region: fromRegion.value || null, to_region: toRegion.value || null } : null;
    for (const [f, input] of [["price_uzs", price], ["duration_min", duration], ["capacity", capacity]]) if (input.value !== "") p[f] = Number(input.value);
    p.nights = nightsBox.hidden ? 0 : Number(nights.value || 0);
    let out = await api(`/api/host/listings/${l.id}`, p);
    for (const g of cfg.langs) {
      // Send only what the host rewrote, so untouched template text keeps following the numbers.
      const diff = Object.fromEntries(["title", "description"].filter((f) => texts[g][f] !== l.i18n[g][f]).map((f) => [f, texts[g][f]]));
      if (Object.keys(diff).length) out = await api(`/api/host/listings/${l.id}`, { text: { lang: g, ...diff } });
    }
    if (out.engine === "claude" && ["price_uzs", "duration_min", "capacity"].some((f) => l[f] != null && out[f] !== l[f])) toast("Raqamlar o‘zgardi. Matnda eski raqam qolmaganini tekshiring");
    // Template text that followed the new numbers replaces what is shown, unless the host is typing in it.
    for (const g of cfg.langs) if (texts[g].title === l.i18n[g].title && texts[g].description === l.i18n[g].description) texts[g] = structuredClone(out.i18n[g]);
    Object.assign(l, { i18n: out.i18n, price_uzs: out.price_uzs, duration_min: out.duration_min, capacity: out.capacity, missing: out.missing });
    if (!textDirty && (title.value !== texts[lg].title || desc.value !== texts[lg].description)) showText(); // otherwise the cursor would jump
    if (edits === at) { dirty = false; savedNote.textContent = `Saqlandi ${new Date().toTimeString().slice(0, 5)}`; } // changed meanwhile: the next save takes it
    refresh();
    return out;
  }
  // Saves run one after another, so an autosave never races a click.
  const queued = () => (saving = saving.catch(() => {}).then(save));
  const quietSave = () => { if (!form.isConnected || !dirty) return; savedNote.textContent = "Saqlanmoqda…"; queued().catch((e) => { savedNote.textContent = `Saqlanmadi: ${e.message}`; }); };

  publishBtn.onclick = act(async () => {
    clearTimeout(autosave);
    const need = checks().filter((c) => c[3] && !c[1]);
    if (need.length && !published) { goTo(need[0][2]); toast(`Hali yetishmaydi: ${need.map((c) => c[0].toLowerCase()).join(", ")}`, true); return; }
    await queued();
    await api(`/api/host/listings/${l.id}/publish`, {});
    await reload();
    location.hash = published ? "takliflar" : `tayyor/${l.id}`;
    toast(published ? "Saqlandi" : "E’lon qilindi");
  });

  const step = (n, name, sub, ...kids) => el("section.card.estep", { "aria-labelledby": `step-${n}` }, el("header", {}, el("span.stepno", { "aria-hidden": "true" }, String(n)), el("div", {}, el("h2", { id: `step-${n}` }, name), sub && el("p.small.muted", {}, sub))), ...kids);
  form.append(
    step(1, "Nima va qayerda", "Mehmon qidiruvda shu bo‘yicha topadi.",
      el("div.fields", {}, field("e-cat", "Mashg‘ulot turi", category), field("e-region", "Viloyat", region), field("e-place", "Shahar, tuman yoki qishloq", place), certBox, siteBox), transfer),
    step(2, "Narx va davomiylik", null,
      el("div.fields", {}, priceBox, field("e-dur", "Davomiyligi, daqiqa", duration), capBox, nightsBox),
      durChips, priceHint),
    step(3, "Qachon", "Mehmon faqat shu kun va vaqtlarda bron qila oladi.",
      el("div.stack", { style: "gap:6px" }, el("span.small", {}, "Ish kunlari"), dayChips),
      el("div.stack", { style: "gap:6px" }, el("span.small", {}, "Boshlanish vaqtlari: bosib yoqing yoki o‘chiring"), timeChips, el("div.compose", {}, otherTime, el("button", { type: "button", onclick: () => { if (!otherTime.value) return toast("Avval vaqtni tanlang", true); times.add(otherTime.value.slice(0, 5)); otherTime.value = ""; touch(); drawTimes(); } }, "Vaqt qo‘shish"))),
      el("div.stack", { style: "gap:6px" }, el("span.small", {}, "Dam olish kunlari (bron qabul qilinmaydi)"), el("div.compose", {}, dayOff, el("button", { type: "button", onclick: () => { if (!dayOff.value) return toast("Avval sanani tanlang", true); closed.add(dayOff.value); dayOff.value = ""; touch(); drawClosed(); } }, "Qo‘shish")), closedList)),
    step(4, "Uchrashuv joyi", "Aniq manzil va nuqta faqat to‘lov qilgan, tasdiqlangan mehmonga ko‘rinadi.",
      field("e-address", "Aniq manzil", address), el("div.row", {}, locate, point && el("button.ghost", { type: "button", onclick: (e) => { point = null; touch(); showPoint(); e.currentTarget.remove(); } }, "Nuqtani olib tashlash"), pointText)),
    step(5, "Rasmlar", "Birinchi rasm muqova bo‘ladi. Yaxshi rasm bronlarni sezilarli oshiradi.", photos),
    step(6, "Matn", "AI 10 tilga tarjima qilgan. Istalgan tilni tanlab tuzating: boshqa tillar o‘zgarmaydi.", langChips, textNote, field("e-title", "Sarlavha", title), field("e-desc", "Tavsif", desc), counts),
    el("details.card.estep.more", {}, el("summary", {}, el("span.stepno", { "aria-hidden": "true" }, "7"), el("span", {}, el("b", {}, "Qo‘shimcha sozlamalar"), el("br"), el("span.small.muted", {}, "Moslashuvchan narx, qo‘shimcha xizmatlar, darhol tasdiqlash, oldindan to‘lov, sotuv hamkorlari"))), rules.node, sell.node));

  const node = el("div.stack.offereditor", { style: "gap:18px" },
    el("div.row.between", {}, el("a", { href: "#takliflar" }, "← Takliflarimga qaytish"), el("div.row", {}, el("span.badge" + STATE[l.status][1], {}, STATE[l.status][0]), el("span.badge" + (l.engine === "claude" ? ".ok" : ".warn"), {}, l.engine === "claude" ? "Claude AI matni" : "Shablon matn"),
      l.status === "draft" && el("button.danger.ghost.mini", { type: "button", onclick: act(async () => { if (!(await ask("Qoralama butunlay o‘chirilsinmi?", "O‘chirish", "Qoldirish"))) return; clearTimeout(autosave); await api(`/api/host/listings/${l.id}/delete`, {}); dirty = false; await reload(); location.hash = "takliflar"; }) }, "Qoralamani o‘chirish"))),
    el("div.editorgrid", {},
      form,
      el("aside.stack.editorside", { style: "gap:14px", "aria-label": "Tayyorlik va ko‘rinish" },
        el("section.card.stack.readycard", { style: "gap:10px" }, el("h2.sm", {}, "Tayyorlik"), readyText, bar, checklist),
        el("section.stack", { style: "gap:8px" }, el("h2.sm", {}, "Mehmon shunday ko‘radi"), preview, earn),
        published && el("a.btn", { href: `/?l=${l.id}`, target: "_blank", rel: "noopener" }, "Sahifani ochish"))),
    el("div.editbar", {}, publishBtn,
      !published && el("button.savedraft", { type: "button", onclick: act(async () => { clearTimeout(autosave); await queued(); await reload(); toast("Saqlandi"); }) }, "Qoralamani saqlash"),
      savedNote));
  refresh();
  return node;
}

function done(l) {
  const link = `${location.origin}/?l=${l.id}`;
  return el("div.card.empty", {}, plate(l.id, l.category), el("h2", {}, "Taklifingiz sotuvda"), el("p.muted", {}, "Havolani ulashing yoki QR kodni do‘koningizga osib qo‘ying."),
    el("img.qr", { src: `/api/qr.svg?text=${encodeURIComponent(link)}`, alt: "Taklif QR kodi" }), el("a", { href: link, target: "_blank", rel: "noopener" }, link),
    el("div.row", {}, el("button.primary", { onclick: async () => { if (await copy(link)) toast("Nusxalandi"); } }, "Havolani nusxalash"), el("a.btn", { href: "#yangi" }, "Yana taklif qo‘shish")));
}

// ---- add-ons and channels -------------------------------------------------------------------------
const EXTRA_NAME = { transfer: "Mehmonxonadan olib ketish va qaytarish", lunch: "Oila bilan tushlik", souvenir: "Yasagan buyumi, yo‘lga qadoqlangan", photo: "Tashrif suratlari" };
/** Paid add-ons, resale through partners, and the booking box for the provider's own website. */
function channels(l, touch) {
  const rows = EXTRAS.map((kind) => {
    const had = l.extras.find((x) => x.kind === kind), price = el("input", { type: "number", min: 1000, step: 1000, inputmode: "numeric", value: had?.price ?? "", "aria-label": `${EXTRA_NAME[kind]}: narx, so‘m`, placeholder: "yo‘q", oninput: touch });
    const per = el("select", { "aria-label": `${EXTRA_NAME[kind]}: kim uchun`, onchange: touch }, el("option", { value: "person" }, "kishiga"), el("option", { value: "booking" }, "guruhga"));
    per.value = had?.per ?? "person";
    return { kind, price, per, node: el("div.extra", {}, el("span", {}, EXTRA_NAME[kind]), price, per) };
  });
  const resell = el("input", { type: "checkbox", checked: l.resell, onchange: touch }), instant = el("input", { type: "checkbox", checked: l.instant, onchange: touch });
  const deposit = el("select", { onchange: touch }, [["", "Yo‘q: hammasi oldindan"], ["20", "20% oldindan"], ["30", "30% oldindan"], ["50", "50% oldindan"]].map(([v, text]) => el("option", { value: v }, text)));
  deposit.value = l.deposit_pct ? String(l.deposit_pct) : "";
  // What the offer suits: travellers filter on these, so only tick what is true every time.
  const suits = cfg.suits.map((x) => ({ x, box: el("input", { type: "checkbox", checked: l.suits?.includes(x), onchange: touch }) }));
  const code = `<iframe src="${location.origin}/?l=${l.id}&embed=1&lang=en" title="${l.i18n.en.title.replace(/"/g, "")}" width="100%" height="760" style="border:0" loading="lazy"></iframe>`;
  const node = el("div.stack.rules", { style: "gap:12px" },
    el("div.stack", { style: "gap:2px" }, el("h3", {}, "Qo‘shimcha xizmatlar"), el("span.small.muted", {}, "Mehmon bron qilayotganda belgilaydi. Bo‘sh qoldirilgani ko‘rinmaydi.")), el("div.stack", { style: "gap:8px" }, rows.map((r) => r.node)),
    el("label.check", {}, instant, el("span", {}, el("b", {}, "Darhol tasdiqlash"), el("br"), el("span.small.muted", {}, "To‘langan bron o‘zi tasdiqlanadi va mehmon chiptani darhol oladi. Ko‘proq mehmon bron qiladi, lekin har bir bronga tayyor bo‘lishingiz kerak."))),
    el("label", {}, el("b", {}, "Qisman oldindan to‘lov"), el("span.small.muted", {}, "Mehmon bir qismini hozir to‘laydi, qolganini uchrashuvda sizga beradi. SilkRoad ulushi oldindan to‘lovdan olinadi; qolgan summa chiptada va bronda ko‘rinadi."), deposit),
    el("fieldset.suitpick", {}, el("legend", {}, el("b", {}, "Kimga mos")), el("span.small.muted", {}, "Mehmonlar shu belgilar bo‘yicha qidiradi. Faqat har safar to‘g‘ri bo‘ladiganini belgilang: sahifada \"mezbon ma’lumoti\" deb ko‘rsatiladi."),
      el("div.chips", {}, suits.map(({ x, box }) => el("label.check", {}, box, el("span", {}, cfg.ui[`s_${x}`].uz))))),
    el("label.check", {}, resell, el("span", {}, el("b", {}, "Sotuv hamkorlari ham sotsin"), el("br"), el("span.small.muted", {}, "Turoperatorlar, mehmonxonalar va bron saytlari. Hamkor ulushi (odatda 10–15%) sizning ulushingizdan olinadi."))),
    l.status === "published" && el("details", {}, el("summary", { style: "cursor:pointer;font-weight:600" }, "O‘z saytingizga bron oynasi"), el("p.small.muted", {}, "Bu kodni saytingizga qo‘ying. Mehmon sizning saytingizda bron qiladi."), el("code.secret", {}, code), el("button", { type: "button", onclick: async () => { if (await copy(code)) toast("Nusxalandi"); } }, "Kodni nusxalash")));
  const value = () => ({ instant: instant.checked, resell: resell.checked, deposit_pct: deposit.value ? Number(deposit.value) : null, suits: suits.filter((s) => s.box.checked).map((s) => s.x), extras: rows.filter((r) => r.price.value !== "").map((r) => ({ kind: r.kind, price: Number(r.price.value), per: r.per.value })) });
  return { node, value };
}

// ---- price rules ------------------------------------------------------------------------------
/** Weekend, last-minute and group prices, with what a guest would really pay. */
function priceRules(l, form, touch) {
  const p = structuredClone(l.pricing ?? {}), box = el("output.small"), pick = (value, opts, set, label) => { const s = el("select", { "aria-label": label, onchange: () => { set(Number(s.value)); touch(); say(); } }, opts.map(([v, text]) => el("option", { value: v }, text))); s.value = String(value); return s; };
  const pcts = ([lo, hi], sign) => [[0, "yo‘q"], ...[5, 10, 15, 20, 25, 30, 40, 50].filter((n) => n >= lo && n <= hi).map((n) => [n, `${sign}${n}%`])];
  const last = { hours: p.last?.hours ?? 24, pct: p.last?.pct ?? 0 }, group = { from: p.group?.from ?? 4, pct: p.group?.pct ?? 0 };
  let weekend = p.weekend ?? 0;
  const value = () => ({ ...(weekend && { weekend }), ...(last.pct && { last: { ...last } }), ...(group.pct && { group: { ...group } }) });
  // A value set elsewhere stays selectable, so saving never changes it silently.
  const withOwn = (opts, v, text) => (opts.some(([x]) => x === v) ? opts : [...opts, [v, text]]);
  function say() {
    const price = Number(form.elements.price_uzs.value), x = { price_uzs: price, pricing: value() };
    if (!(price >= 1000)) return box.replaceChildren("Avval narxni kiriting");
    const d = (n) => new Date(Date.now() + 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10), far = [10, 11, 12, 13, 14, 15, 16].map(d), week = (s) => [6, 0].includes(new Date(s + "T00:00:00Z").getUTCDay());
    const normal = unitPrice(x, far.find((s) => !week(s)), "10:00").unit, sat = unitPrice(x, far.find(week), "10:00").unit, many = unitPrice(x, far.find((s) => !week(s)), "10:00", group.from).unit;
    const soon = unitPrice({ ...x, pricing: { last: value().last } }, d(0), "10:00", 1, Date.parse(`${d(0)}T09:30:00+05:00`)).unit;
    box.replaceChildren(...[["Oddiy kun", normal], ["Dam olish kuni", sat], [`${group.from} kishidan`, many], ["Oxirgi daqiqa", soon]].map(([k, v]) => el("span", {}, `${k}: `, el("b", {}, som(v)))));
  }
  form.elements.price_uzs.addEventListener("input", say);
  const node = el("div.stack.rules", { style: "gap:10px" }, el("div.stack", { style: "gap:2px" }, el("h3", {}, "Moslashuvchan narx"), el("span.small.muted", {}, "Chegirmalar qo‘shilmaydi, kattasi ishlaydi. Eski bronlar o‘zgarmaydi.")),
    el("div.fields", {}, el("label", {}, "Shanba va yakshanba", pick(weekend, withOwn([[-20, "−20%"], [-10, "−10%"], [0, "farqsiz"], [10, "+10%"], [20, "+20%"], [30, "+30%"], [50, "+50%"]], weekend, `${weekend}%`), (v) => { weekend = v; }, "Shanba va yakshanba narxi")),
      el("label", {}, "Oxirgi daqiqa chegirmasi", pick(last.pct, withOwn(pcts(PRICE_LIMITS.last, "−"), last.pct, `−${last.pct}%`), (v) => { last.pct = v; }, "Oxirgi daqiqa chegirmasi")), el("label", {}, "Necha soat qolganda", pick(last.hours, PRICE_LIMITS.hours.map((h) => [h, `${h} soat`]), (v) => { last.hours = v; }, "Necha soat qolganda")),
      el("label", {}, "Guruh chegirmasi", pick(group.pct, withOwn(pcts(PRICE_LIMITS.group, "−"), group.pct, `−${group.pct}%`), (v) => { group.pct = v; }, "Guruh chegirmasi")), el("label", {}, "Necha kishidan", pick(group.from, withOwn([2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30].map((n) => [n, `${n} kishi`]), group.from, `${group.from} kishi`), (v) => { group.from = v; }, "Necha kishidan"))), box);
  say();
  return { node, value };
}

// ---- bookings -------------------------------------------------------------------------------
/** Asks what happened before a scam report. Resolves the text (maybe empty), or null when cancelled. */
function reason() {
  return new Promise((resolve) => {
    let out = null;
    const text = el("textarea", { maxlength: 600, "aria-label": "Nima bo‘ldi?" });
    const d = el("dialog", { "aria-label": "Firibgarlik haqida xabar" }, el("form.stack", { onsubmit: (e) => { e.preventDefault(); out = text.value.trim(); d.close(); } },
      el("h2", {}, "Firibgarlik haqida xabar"), el("p", {}, "Masalan: mehmon soxta to‘lov chekini yubordi, pulni boshqa kartaga qaytarishni yoki platformadan tashqarida to‘lashni so‘radi. Ma’muriyat bron va yozishmani ko‘radi."),
      el("label", {}, "Nima bo‘ldi? (ixtiyoriy)", text), el("div.row", {}, el("button", { type: "button", onclick: () => d.close() }, "Bekor qilish"), el("button.primary", { type: "submit" }, "Yuborish"))));
    d.onclose = () => { d.remove(); resolve(out); };
    document.body.append(d);
    d.showModal();
  });
}

function bookingCard(b) {
  const [label, tone] = STATUS[b.status], live = ["paid", "confirmed"].includes(b.status);
  const talk = act(async () => { const r = await api(`/api/host/bookings/${b.id}/chat`, {}); sessionStorage.setItem("openChat", r.id); location.hash = "xabarlar"; });
  const decide = (what) => act(async () => { home = await api(`/api/host/bookings/${b.id}/${what}`, {}); draw(); });
  return el("div.card", {}, el("div.row.between", {}, el("h2.sm", {}, b.title), el("span.badge" + tone, {}, label)),
    b.extras?.length > 0 && el("div.note", {}, "Qo‘shimcha: ", b.extras.map((x) => EXTRA_NAME[x.kind]).join(", ")),
    el("dl.facts", {}, [["Mehmon", `${b.guest_name}, ${b.guests} kishi`], ...(b.guest_phone ? [["Telefon", el("a", { href: `tel:${b.guest_phone}` }, b.guest_phone)]] : []), ["Vaqt", `${uzDate(b.date)}, ${b.time}`], ...(b.host_uzs == null ? [] : [["Sizga", som(b.host_uzs)]]), ...(b.onsite_uzs > 0 ? [["Joyida olinadi", som(b.onsite_uzs)]] : []), ["Tili va kanali", `${cfg.langNames[b.lang]}, ${CHANNEL[b.channel]}`]].map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
    Object.keys(b.details ?? {}).length > 0 && el("dl.facts", {}, [["Yo‘lovchilar", b.details.passengers], ["Olib ketish", b.details.pickup], ["Reys", b.details.flight], ["Izoh", b.details.note]].filter(([, v]) => v != null).map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", { dir: "auto" }, String(v))))),
    ["paid", "confirmed"].includes(b.status) && home.me?.role !== "guide" && assignRow(b, home.team ?? [], async () => { await reload(); draw(); }),
    b.assigned_to && home.me?.role === "guide" && el("p.small.muted", {}, "Sizga biriktirilgan"),
    b.checked_in_at && el("div.note.ok", {}, "Mehmon chipta bilan keldi"),
    b.moved_at && b.status === "paid" && el("div.note.warn", {}, "Mehmon vaqtni o‘zgartirdi. Yangi vaqtni tasdiqlang"),
    b.status === "paid" && b.decide_by && el("p.small.muted", {}, `Javob muddati: ${dateFmt("uz", { timeZone: "Asia/Tashkent", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(b.decide_by))}. Javob berilmasa, bron rad etiladi va pul mehmonga qaytadi.`),
    b.status === "paid" && home.me?.role !== "guide" && el("div.row", {}, el("button.primary", { onclick: decide("accept") }, "Qabul qilish"),
      el("button", { onclick: act(async () => { if (await ask("Bron rad etilsinmi? Mehmonga xabar boradi va puli qaytariladi.", "Rad etish", "Yo‘q")) { home = await api(`/api/host/bookings/${b.id}/decline`, {}); draw(); } }) }, "Rad etish")),
    b.messages.length > 0 && el("div.chat", { role: "log" }, b.messages.map((m) => { const mine = m.sender === "host"; return el("div.msg" + (mine ? ".me" : ""), { dir: "auto" }, mine ? m.original : m.translated,
      m.engine === "untranslated" ? el("small", {}, "Tarjima qilinmadi (AI ulanmagan)") : !mine && m.original !== m.translated && el("small", {}, m.original),
      m.flags?.length > 0 && el("small.warn", { role: "note" }, !mine && m.flags.includes("offsite") ? "Ehtiyot bo‘ling: mehmon platformadan tashqarida to‘lov yoki aloqani so‘rayotganga o‘xshaydi. Pul faqat platforma orqali keladi: «to‘ladim» degan skrinshotga ishonmang, holatni kabinetdan tekshiring." : "Xavfsizlik uchun karta, havola yoki kontakt yashirildi. Platformadan tashqarida to‘lov so‘rash qoidaga zid va hisob to‘xtatilishiga olib keladi.")); })),
    live && el("p.small.muted", {}, "Pul faqat platforma orqali keladi. Kabinetda «To‘langan» ko‘rinmasa, to‘lov bo‘lmagan."),
    ["paid", "confirmed"].includes(b.status) && home.me?.role !== "guide" && el("div", {}, el("button.ghost.mini.text", { onclick: act(async () => { const why = await reason(); if (why == null) return; await api(`/api/host/bookings/${b.id}/report`, { details: why || null }); toast("Rahmat. Ma’muriyat tekshiradi"); }) }, icon("flag", 18), "Firibgarlik haqida xabar berish")),
    live && el("div.row", {}, el("button", { onclick: talk }, icon("megaphone"), "Chatda yozish"), el("span.small.muted", {}, "Rasm, joylashuv va bron taklifi bilan, mehmon tilida")));
}

/** The coming visits on one line, with the time left to each. */
function dayLine(next) {
  const list = next.filter((b) => ["paid", "confirmed"].includes(b.status) && !b.checked_in_at && Date.parse(`${b.date}T${b.time}:00+05:00`) > Date.now() - 2 * 3600e3).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 6);
  if (!list.length) return null;
  const left = (b) => { const min = Math.round((Date.parse(`${b.date}T${b.time}:00+05:00`) - Date.now()) / 60e3); return min < 0 ? "boshlandi" : min < 60 ? `${min} daqiqadan keyin` : min < 48 * 60 ? `${Math.round(min / 60)} soatdan keyin` : `${Math.round(min / 1440)} kundan keyin`; };
  return el("section.card", {}, el("h2", {}, "Yaqin tashriflar"), el("ol.dayline", { tabindex: 0, "aria-label": "Yaqin tashriflar" }, list.map((b) => el("li" + (b.status === "paid" ? ".wait" : ""), {}, el("b", {}, `${+b.date.slice(8)}-${MONTHS[+b.date.slice(5, 7) - 1]}, ${b.time}`), el("span", {}, `${b.guest_name}, ${b.guests} kishi`), el("span.small.muted", { dataset: { at: `${b.date}T${b.time}` } }, left(b)), b.status === "paid" && el("span.badge.warn", {}, "Javob bering")))));
}

function bookings() {
  const next = home.bookings.filter((b) => !b.past), past = home.bookings.filter((b) => b.past);
  if (!home.bookings.length) return el("div.card.empty", {}, plate("bron", "pottery"), el("h2", {}, "Hali bron yo‘q"), el("p.muted", {}, home.listings.some((l) => l.status === "published") ? "Yangi bron tushganda shu yerda chiqadi va ovoz chiqarib aytiladi." : "Avval taklif qo‘shing va e’lon qiling."), el("a.btn.primary", { href: "#yangi" }, "Taklif qo‘shish"));
  const d = today(), kinds = { all: ["Hammasi", () => true], wait: ["Javob kutmoqda", (b) => b.status === "paid"], today: ["Bugun", (b) => b.date === d], sure: ["Tasdiqlangan", (b) => b.status === "confirmed"] };
  const grid = el("div.grid.wide"), chips = el("div.chips", { role: "group", "aria-label": "Bronlarni saralash" }, Object.entries(kinds).map(([k, [name, is]]) => el("button", { type: "button", dataset: { k }, onclick: () => { show = k; fill(); } }, `${name} (${next.filter(is).length})`)));
  const word = el("input", { type: "search", placeholder: "Mehmon ismi yoki taklif", "aria-label": "Bron qidirish", value: find, oninput: () => { find = word.value; fill(); } });
  function fill() {
    const list = next.filter((b) => kinds[show][1](b) && `${b.guest_name} ${b.title}`.toLowerCase().includes(find.trim().toLowerCase()));
    for (const c of chips.children) c.setAttribute("aria-pressed", String(c.dataset.k === show));
    grid.replaceChildren(...(list.length ? list.map(bookingCard) : [el("p.muted", {}, "Bunday bron yo‘q.")]));
  }
  fill();
  return el("div.stack", { style: "gap:20px" }, dayLine(next), next.length ? [el("div.toolbar", {}, chips, next.length > 4 && word), grid] : el("p.muted", {}, "Kutilayotgan bron yo‘q."),
    past.length > 0 && el("details", {}, el("summary", { style: "cursor:pointer;padding:8px 0;font-weight:600" }, `O‘tgan bronlar (${past.length})`), el("div.grid.wide", { style: "margin-block-start:12px" }, past.map(bookingCard))));
}

// ---- inbox ------------------------------------------------------------------------------------
/** Every conversation that waits for the provider: questions before booking, and booked guests who wrote last. */
let chats = null; // the conversations panel while the inbox is open
function inbox() {
  const box = el("div.stack", { style: "gap:18px" }, el("p.muted", { role: "status" }, "Yuklanmoqda…"));
  const talks = home.bookings.filter((b) => ["paid", "confirmed"].includes(b.status) && b.messages.at(-1)?.sender === "guest");
  const desk = chatDesk({ cfg, speak, listings: () => home.listings });
  chats = desk;
  api("/api/host/questions").then((qs) => {
    const open = qs.filter((q) => !q.answered_at), done = qs.filter((q) => q.answered_at);
    const answer = (q) => {
      const text = el("textarea", { required: true, maxlength: 1000, rows: 2, "aria-label": `${q.name}ga javob`, dataset: { keep: q.id } });
      return el("form.stack", { style: "gap:8px", onsubmit: act(async (e) => { e.preventDefault(); await api(`/api/host/questions/${q.id}`, { text: text.value }); toast("Javob mehmonga yuborildi"); draw(); }) }, text, el("div.row", {}, el("button.primary", { type: "submit" }, "Javob yuborish"), el("button", { type: "button", onclick: () => speak(q.translated) }, "Eshitish")));
    };
    const item = (q) => el("article.card.qa", {}, el("div.row.between", {}, el("b", {}, q.name), el("span.small.muted", {}, `${cfg.langNames[q.lang]} · ${q.title}`)),
      el("p", { dir: "auto" }, q.translated), q.translated !== q.text && el("p.small.muted", { dir: "auto", lang: q.lang }, q.text),
      q.flags?.length > 0 && el("p.note.warn", {}, "Xabarda telefon, havola yoki to‘lov haqida gap bor edi: ular yashirildi. Pul faqat platforma orqali."),
      q.answered_at ? el("p.small.deal", {}, "Javob berilgan: ", q.answer) : answer(q));
    box.replaceChildren(...[
      desk,
      reviewDesk({ cfg }),
      !open.length && !talks.length && el("div.card.empty", {}, plate("xabar", "embroidery"), el("h2", {}, "Hamma xabarga javob berilgan"), el("p.muted", {}, "Mehmon savol yozsa yoki bron yozishmasida xabar qoldirsa, shu yerda chiqadi va ovoz bilan aytiladi.")),
      open.length > 0 && el("section.stack", { style: "gap:12px" }, el("h2", {}, `Bron qilishdan oldingi savollar (${open.length})`), el("div.grid.wide", {}, open.map(item))),
      talks.length > 0 && el("section.stack", { style: "gap:12px" }, el("h2", {}, `Bron yozishmalari (${talks.length})`), el("div.grid.wide", {}, talks.map(bookingCard))),
      done.length > 0 && el("details", {}, el("summary", { style: "cursor:pointer;padding:8px 0;font-weight:600" }, `Javob berilgan savollar (${done.length})`), el("div.grid.wide", { style: "margin-block-start:12px" }, done.map(item)))].filter(Boolean));
  }).catch((e) => box.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)));
  return box;
}

// ---- group requests ---------------------------------------------------------------------------
/** Groups and private visits asking for a price. The guest's e-mail stays hidden; the answer goes to them by the platform. */
function requests() {
  const box = el("div.stack", { style: "gap:18px" }, el("p.muted", { role: "status" }, "Yuklanmoqda…"));
  api("/api/host/requests").then((list) => {
    if (!list.length) return box.replaceChildren(el("div.card.empty", {}, plate("guruh", "village"), el("h2", {}, "Hali so‘rov yo‘q"), el("p.muted", {}, "Katta guruh yoki alohida tashrif istagan mehmon narx so‘raganda shu yerda chiqadi.")));
    box.replaceChildren(el("div.grid.wide", {}, list.map((g) => {
      const time = el("select", { "aria-label": "Vaqt" }, g.times.map((x) => el("option", { value: x, selected: x === g.quote_time }, x)));
      const total = el("input", { type: "number", min: 1000, step: 1000, inputmode: "numeric", required: true, "aria-label": "Jami narx, so‘m", value: g.quote_uzs ?? g.price_uzs * g.guests }), note = el("input", { maxlength: 600, "aria-label": "Izoh", placeholder: "Izoh (ixtiyoriy)", value: g.quote_note ?? "" });
      const answer = (body) => act(async () => { await api(`/api/host/requests/${g.id}`, body()); toast("Javob mehmonga yuborildi"); draw(); });
      const STATE = { new: ["Javob kutmoqda", ".warn"], quoted: ["Narx yuborilgan", ""], booked: ["Bron qilindi", ".ok"], declined: ["Rad etilgan", ""] }[g.status];
      return el("div.card", {}, el("div.row.between", {}, el("h2.sm", {}, g.title), el("span.badge" + STATE[1], {}, STATE[0])),
        el("dl.facts", {}, [["Mehmon", `${g.name}, ${g.guests} kishi${g.private ? ", faqat o‘z guruhi" : ""}`], ["Sana", uzDate(g.date)], ["Tili", cfg.langNames[g.lang]], ...(g.phone ? [["Telefon", el("a", { href: `tel:${g.phone}` }, g.phone)]] : [])].map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
        g.note && el("p.note", { dir: "auto" }, g.note),
        ["new", "quoted"].includes(g.status) && el("form.stack", { style: "gap:10px", onsubmit: (e) => { e.preventDefault(); answer(() => ({ time: time.value, total_uzs: Number(total.value), note: note.value.trim() || null }))({ currentTarget: e.submitter }); } },
          el("div.fields", {}, el("label", {}, "Vaqt", time), el("label", {}, "Jami narx, so‘m", total)), el("label", {}, "Izoh", note),
          el("p.small.muted", {}, `Odatdagi narxda: ${som(g.price_uzs * g.guests)}. Mehmon to‘lasa, bron o‘zi tasdiqlanadi.`),
          el("div.row", {}, el("button.primary", { type: "submit" }, g.status === "quoted" ? "Narxni yangilash" : "Narx yuborish"), el("button", { type: "button", onclick: act(async () => { if (await ask("So‘rov rad etilsinmi? Mehmonga xabar boradi.", "Rad etish", "Yo‘q")) await answer(() => ({ decline: true }))({}); }) }, "Rad etish"))));
    })));
  }).catch((e) => box.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)));
  return box;
}

// ---- promotion ----------------------------------------------------------------------------------
/** A week at the top of search, always marked. Paid like a plan. */
function boost(x) {
  if (x.status !== "published") return null;
  const until = x.promoted_until && new Date(x.promoted_until) > new Date() ? dateFmt("uz", { day: "numeric", month: "long" }).format(new Date(x.promoted_until)) : null;
  const pay = (method) => act(async () => { const r = await api(`/api/host/listings/${x.id}/boost`, { method }); if (r.url) location.href = r.url; else { await reload(); draw(); toast("Taklif 7 kun qidiruvda birinchi ko‘rinadi"); } });
  return el("details.boost", {}, el("summary", {}, until ? `Reklamada: ${until} gacha` : "Ko‘proq ko‘rsatish"),
    el("p.small.muted", {}, `${cfg.boost.days} kun qidiruv boshida, “Reklama” belgisi bilan: ${som(cfg.boost.price)}. Muddat qo‘shilib boradi.`),
    el("div.row", {}, cfg.payMethods.map((m, i) => el("button" + (i ? "" : ".primary"), { onclick: pay(m) }, m === "test" ? "Sinov to‘lovi" : { octo: "Karta (Octo)", uzum: "Karta (Uzum)", click: "Click", payme: "Payme" }[m]))));
}

function listings() {
  if (!home.listings.length) return el("div.card.empty", {}, plate("taklif", "ikat"), el("h2", {}, "Hali taklif yo‘q"), el("a.btn.primary", { href: "#yangi" }, "Taklif qo‘shish"));
  return el("div.grid", {}, home.listings.map((x) => el("div.item", {}, el("div.art", { style: tint(x.category) }, visual(x), el("span.badge" + STATE[x.status][1], {}, STATE[x.status][0])),
    el("div.in", {}, el("h2.sm", {}, x.i18n.uz.title), el("p.small.muted", {}, [x.price_uzs && som(x.price_uzs), x.duration_min && `${x.duration_min} daqiqa`, x.reviews > 0 && `★ ${x.rating} (${x.reviews})`].filter(Boolean).join(" · ")), Object.keys(x.pricing ?? {}).length > 0 && el("p.small", {}, el("span.off", { style: "margin:0" }, "Moslashuvchan narx")),
      el("div.row", {}, el("a.btn", { href: `#taklif/${x.id}` }, "Tahrirlash"), x.status === "published" && el("a", { href: `/?l=${x.id}`, target: "_blank", rel: "noopener" }, "Ko‘rish"),
        x.status === "published" && el("button.ghost", { onclick: act(async () => { if (!(await ask("Taklif qidiruvdan olinsinmi? Mavjud bronlar saqlanadi.", "To‘xtatish", "Yo‘q"))) return; await api(`/api/host/listings/${x.id}/pause`, {}); await reload(); draw(); }) }, "To‘xtatish")), boost(x)))));
}

async function signOut() {
  await api("/api/auth/sign-out", {});
  stop?.();
  forget();
  home = freshKey = null;
  history.replaceState(null, "", "/mezbon");
  document.getElementById("bottom").replaceChildren();
  welcome();
}

// ---- shell ----------------------------------------------------------------------------------
function draw() {
  if (!home) return;
  // Keep half-typed replies across live updates.
  const kept = Object.fromEntries([...app.querySelectorAll("[data-keep]")].map((i) => [i.dataset.keep, i.value])), active = document.activeElement?.dataset?.keep;
  const role = home.me?.role ?? "owner";
  let [where, lid] = tab().split("/");
  if (role === "guide" && !["bronlar", "chiptalar", "chipta"].includes(where)) where = "bronlar";
  const l = home.listings.find((x) => x.id === lid);
  const ctx = { cfg, home, reload, speak };
  const body = where === "video" ? (videoDesk ??= studio({ cfg, ui: "uz", listings: home.listings, hostName: home.name })) : where === "royxat" ? staysTab(ctx) : where === "akademiya" ? academyTab() : where === "yordamchi" ? assistant(ctx) : where === "yangi" ? composer() : where === "xabarlar" ? inbox() : where === "sorovlar" ? requests() : where === "kalendar" ? calendar(ctx) : where === "chipta" || where === "chiptalar" ? tickets(ctx, lid) : where === "tahlil" ? analytics(ctx) : where === "bozor" ? market(ctx) : where === "tarif" ? plans(ctx) : where === "reklama" ? adsTab(ctx) : where === "jamoa" && role === "owner" ? teamTab() : where === "kanallar" ? channelsTab() : where === "taklif" && l ? editor(l) : where === "tayyor" && l ? done(l) : where === "takliflar" || (lid && where !== "chipta") ? listings() : where === "hisob" ? account({ home, cfg, planName: PLAN_NAME[home.plan.plan], onKey: (k) => { freshKey = k; draw(); }, signOut, redraw: draw }) : bookings();
  const cur = { taklif: "takliflar", tayyor: "takliflar", chipta: "chiptalar" }[where] ?? where;
  const GROUPS = [["AI yordamchi", [["yordamchi", "AI yordamchi"]]], ["Smart bron", [["bronlar", "Bronlar"], ["xabarlar", "Xabarlar"], ["sorovlar", "Guruh so‘rovlari"], ["takliflar", "Takliflarim"], ["kalendar", "Kalendar"], ["chiptalar", "Chiptalar"], ["royxat", "Ro‘yxat (E-mehmon)"]]], ["Tahlil", [["tahlil", "Daromad"], ["bozor", "Bozor tahlili"]]], ["Reklama", [["reklama", "Reklama"], ["video", "Video studiya"]]], ["Hisob", [["tarif", "Tarif"], ["akademiya", "Akademiya"], ["hisob", "Sozlamalar"]]]];
  if (role === "owner") { GROUPS.find(([n]) => n === "Hisob")[1].splice(1, 0, ["jamoa", "Jamoa"]); GROUPS.find(([n]) => n === "Tahlil")[1].push(["kanallar", "Sotuv kanallari"]); }
  else if (role === "manager") { GROUPS.find(([n]) => n === "Hisob")[1].splice(0, 1); GROUPS.find(([n]) => n === "Tahlil")[1].push(["kanallar", "Sotuv kanallari"]); }
  else GROUPS.splice(0, GROUPS.length, ["Tashriflarim", [["bronlar", "Tashriflarim"], ["chiptalar", "Chiptalar"]]]);
  const group = GROUPS.find(([, t]) => t.some(([id]) => id === cur)) ?? GROUPS[1];
  const ICON = { jamoa: "people", kanallar: "share", reklama: "megaphone", video: "play", yordamchi: "spark", xabarlar: "bell", sorovlar: "people", bronlar: "calendar", takliflar: "home", kalendar: "clock", chiptalar: "ticket", royxat: "passport", tahlil: "chart", bozor: "globe", tarif: "wallet", akademiya: "spark", hisob: "gear" };
  const unread = Number(home.sums.questions) + Number(home.sums.chats ?? 0) + home.bookings.filter((b) => ["paid", "confirmed"].includes(b.status) && b.messages.at(-1)?.sender === "guest").length;
  const badge = (n) => n > 0 && el("span.count", { "aria-label": `${n} ta yangi` }, String(n));
  const count = (id) => (id === "bronlar" ? badge(home.sums.waiting) : id === "xabarlar" ? badge(unread) : false);
  document.getElementById("bottom").replaceChildren(...GROUPS.map((g) => el("a", { href: "#" + g[1][0][0], "aria-current": g === group ? "true" : null }, icon(ICON[g[1][0][0]], 23), g[0], count(g[1][0][0]))));
  page(el("div.shell", {}, el("nav.side", { "aria-label": "Kabinet" }, GROUPS.map(([name, items]) => el("section", {}, el("h2", {}, name), items.map(([id, text]) => el("a", { href: "#" + id, "aria-current": cur === id ? "page" : null }, icon(ICON[id], 20), text, count(id)))))), el("div.stack", {},
    el("div.row.between", {}, el("div.row", {}, el("h1", {}, home.name), home.verified && el("span.verified", {}, icon("shield", 18), "Tekshirilgan"), home.plan.plan !== "free" && role === "owner" && el("span.badge.ok", {}, PLAN_NAME[home.plan.plan]), role !== "owner" && el("span.badge", {}, `${home.me.name} · ${ROLE[role]}`)), role !== "guide" && el("a.btn.primary", { href: "#yangi" }, "Yangi taklif")),
    fresh && secureCard({ cfg, fresh, name: home.name, close: () => { fresh = null; draw(); } }),
    freshKey && keyCard(freshKey, home.name, () => { freshKey = null; draw(); }),
    home.suspended && cur !== "hisob" && el("div.note.bad", { role: "alert" }, "Hisobingiz ma’muriyat tomonidan to‘xtatilgan. Takliflaringiz ko‘rinmaydi."),
    cur === "bronlar" && role === "guide" && el("div.note", {}, home.bookings.length ? "Sizga biriktirilgan tashriflar. Mehmon kelganda chiptasini «Chiptalar» bo‘limida tekshiring." : "Hozircha sizga tashrif biriktirilmagan. Biriktirilganda emailga xabar keladi."),
    cur === "bronlar" && role !== "guide" && home.bookings.length > 0 && el("div.tiles", {}, [["Tasdiqlangan daromad" + (cfg.testPayments ? " (sinov)" : ""), home.sums.earned, som], ["Tasdiqlangan mehmonlar", home.sums.guests], ["Javob kutayotgan bronlar", home.sums.waiting]].map(([k, v, f]) => el("div.card.tile", {}, counter(k, v, f), el("span.muted", {}, k)))),
    group[1].length > 1 && el("nav.chips.sub", { "aria-label": group[0] }, group[1].map(([id, text]) => el("a.chip", { href: "#" + id, "aria-current": cur === id ? "page" : null }, text, count(id)))), body)));
  for (const i of app.querySelectorAll("[data-keep]")) { i.value = kept[i.dataset.keep] ?? ""; if (i.dataset.keep === active) i.focus(); }
  for (const c of app.querySelectorAll(".chat")) c.scrollTo(0, 1e6);
  app.querySelector(".sub [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
}
async function reload() { home = await api("/api/host"); }

let here = location.hash;
addEventListener("hashchange", async () => {
  if (location.hash.startsWith("#kirish=") || location.hash.startsWith("#email=") || location.hash.startsWith("#jamoa=")) return open().catch((e) => { if (e.status === 401) welcome(); else toast(e.message, true); });
  if (!home || location.hash === here) return;
  if (dirty && !(await ask("Saqlanmagan o‘zgarishlar bor. Chiqasizmi?", "Saqlamay chiqish", "Qolish"))) { history.replaceState(null, "", here || "/mezbon"); return; }
  dirty = false;
  here = location.hash;
  speechSynthesis?.cancel?.();
  draw();
  scrollTo(0, 0);
});
addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });

async function start() {
  await reload();
  here = location.hash;
  draw();
  stop?.();
  stop = listen("/api/host/events", async (ev) => {
    if (ev.type === "typing") { if (tab() === "xabarlar" && chats?.isConnected) chats.typing(ev.id); return; }
    try { await reload(); } catch { return; }
    // Never redraw over a form or a recording; news still arrives as a toast and by voice.
    // A search being typed is not interrupted either.
    if (["bronlar", "takliflar"].includes(tab()) && document.activeElement?.type !== "search") draw();
    else if (tab() === "yordamchi") app.querySelector(".shell > .stack > .stack:last-child")?.refresh?.();
    if (ev.type === "chat") { // a traveller wrote, or another tab of this provider answered
      if (tab() === "xabarlar" && chats?.isConnected) chats.refresh();
      else { home = await api("/api/host"); toast("Yangi xabar keldi"); speak("Yangi xabar keldi. Xabarlar bo‘limida javob bering."); draw(); }
      return;
    }
    if (ev.type === "question" || ev.type === "request") { // a traveller asks before booking, or a group asks for a price
      const say = ev.type === "question" ? "Yangi savol keldi. Xabarlar bo‘limida javob bering." : "Guruh narx so‘ramoqda. Guruh so‘rovlari bo‘limida javob bering.";
      toast(say);
      speak(say);
      if (["xabarlar", "sorovlar"].includes(tab()) && document.activeElement?.tagName !== "TEXTAREA") draw();
      return;
    }
    if (ev.type === "stay") { // passport details for registering a foreign guest
      const say = "Mehmon ro‘yxat uchun pasport ma’lumotlarini yubordi. «Ro‘yxat» bo‘limini oching.";
      toast(say);
      speak(say);
      if (tab() === "royxat" && !document.querySelector("dialog[open]")) draw();
      return;
    }
    const b = home.bookings.find((x) => x.id === ev.id);
    if (!b) return;
    const say = ev.type === "booking" ? `Yangi bron! ${b.guest_name}, ${b.guests} kishi, ${uzDate(b.date)}, soat ${b.time}. Sizga ${som(b.host_uzs)}.`
      : ev.type === "moved" ? `${b.guest_name} vaqtni o‘zgartirdi: ${uzDate(b.date)}, soat ${b.time}. Qayta tasdiqlang.`
      : ev.type === "unanswered" ? `Javob berilmagani uchun bron rad etildi: ${b.guest_name}, ${uzDate(b.date)}.`
      : ev.type === "cancelled" ? `${b.guest_name} bronni bekor qildi: ${uzDate(b.date)}, soat ${b.time}.`
      : `Mehmondan xabar: ${b.messages.findLast((m) => m.sender === "guest").translated}`;
    toast(say);
    speak(say);
  });
}

async function open() {
  const mail = /^#email=(e_[\w-]{32})$/.exec(location.hash)?.[1];
  if (mail) {
    history.replaceState(null, "", "/mezbon");
    try { await api("/api/auth/email-confirm", { token: mail }); toast("Email tasdiqlandi"); } catch (e) { toast(e.status === 401 ? "Havola eskirgan yoki ishlatilgan" : e.message, true); }
  }
  const join = /^#jamoa=(j_[\w-]{20,})$/.exec(location.hash)?.[1];
  if (join) {
    history.replaceState(null, "", "/mezbon#bronlar");
    try { const r = await api("/api/team/join", { token: join }); toast(`Xush kelibsiz, ${r.member.name}!`); } catch (e) { toast(e.status === 401 ? "Havola eskirgan yoki ishlatilgan. Kirish sahifasida yangisini so‘rang." : e.message, true); }
  }
  if (location.hash.startsWith("#kirish=")) await reload().catch((e) => { if (e.status !== 401) throw e; });
  if (await enter(home?.name)) { forget(); freshKey = null; }
  await start();
}
open().catch((e) => { if (e.status === 401) welcome(); else page(el("div.note.bad", { role: "alert" }, e.message), el("button", { onclick: () => location.reload() }, "Qayta urinish")); });
