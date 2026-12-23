// A visit to a provider's home, filled in on a team member's phone. It works without a connection: everything is kept in
// this phone's own database, sent when there is a network, and erased from the phone as soon as the server has it.
import { api, ask, copy, el, toast } from "/common.js";
import { icon } from "/art.js";
import { consentText } from "/consent.js";
import { worker } from "/pwa.js";

const app = document.getElementById("app"), net = document.getElementById("net"), MAX_PHOTOS = 6;
const DAYS = ["Du", "Se", "Cho", "Pa", "Ju", "Sha", "Ya"], TIMES = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "18:00"], LONG = [[60, "1 soat"], [90, "1,5 soat"], [120, "2 soat"], [180, "3 soat"], [240, "4 soat"], [480, "Kun bo‘yi"]];
const STEPS = ["Mezbon", "Suhbat", "Taklif", "Suratlar", "Rozilik"];

// ---- the phone's own database ------------------------------------------------------------------------
const base = new Promise((ok, no) => { const r = indexedDB.open("silkroad-visits", 1); r.onupgradeneeded = () => { r.result.createObjectStore("visits", { keyPath: "id" }); r.result.createObjectStore("done", { keyPath: "id" }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (store, mode, job) => { const d = await base; return new Promise((ok, no) => { const t = d.transaction(store, mode), r = job(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const all = (s) => tx(s, "readonly", (o) => o.getAll()), put = (s, v) => tx(s, "readwrite", (o) => o.put(v)), drop = (s, id) => tx(s, "readwrite", (o) => o.delete(id));
let cfg, v = null, saving = Promise.resolve();
/** Saves after every change, one write after another, so a dead battery loses nothing. */
const keep = () => { document.querySelector(".formerr")?.setAttribute("hidden", ""); const copy_ = structuredClone(v); saving = saving.catch(() => {}).then(() => put("visits", copy_)).catch(() => toast("Telefon xotirasi to‘lgan. Joy bo‘shating", true)); return saving; };

const fresh = () => ({ id: `v_${[...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("")}`, step: 0, state: "draft", at: Date.now(), name: "", type: "artisan", phone: "", said: "",
  offer: { category: "", region: "", place: "", price_uzs: "", duration_min: 120, capacity: 6, weekdays: [1, 2, 3, 4, 5, 6], times: ["10:00", "15:00"], address: "", point: null }, photos: [], audio: null, consent: { signed: "", photos_ok: null, agreed: false, signature: null, at: null, text: null } });
const words = () => consentText({ signed: v.consent.signed.trim(), offer: `${cfg.categories[v.offer.category]?.uz}, ${v.offer.place.trim() || cfg.regions[v.offer.region]}`, price: Number(v.offer.price_uzs), perVehicle: v.offer.category === "transfer", commission: cfg.plans.free.commission, photosOk: v.consent.photos_ok === true });
/** A signature belongs to the words it was given under: when they change, it goes. */
function stale() { if (v.consent.signature && v.consent.text !== words()) { Object.assign(v.consent, { signature: null, agreed: false, at: null, text: null }); keep(); return true; } return false; }

// ---- what is missing, by step ------------------------------------------------------------------------
const gaps = [
  () => [!v.name.trim() && "Mezbon ismini yozing", v.phone && !/^\+?\d{7,15}$/.test(v.phone.replace(/[\s()-]/g, "")) && "Telefon raqami noto‘g‘ri"],
  () => [v.said.trim().length < 10 && "Mezbon aytganlaridan bir-ikki gap yozing"],
  () => { const o = v.offer; return [!o.category && "Mashg‘ulot turini tanlang", !o.region && "Viloyatni tanlang", !(Number(o.price_uzs) >= 1000) && "Narxni yozing", !(o.capacity >= 1 && o.capacity <= 100) && "Mehmonlar soni 1–100", !o.weekdays.length && "Kamida bitta ish kuni", !o.times.length && "Kamida bitta vaqt", o.category === "tour" && "Ekskursiya uchun gid sertifikati kerak: uni mezbon kabinetida qo‘shing"]; },
  () => [],
  () => [!v.consent.signed.trim() && "Mezbonning to‘liq ismini yozing", v.consent.photos_ok == null && "Suratlar haqida javobni belgilang", !v.consent.agreed && "Mezbon rozi ekanini belgilang", !v.consent.signature && "Imzo oling"],
].map((f) => () => f().filter(Boolean));

// ---- the list of visits ------------------------------------------------------------------------------
async function home() {
  v = null; await saving; const [open, done] = await Promise.all([all("visits"), all("done")]);
  app.replaceChildren(el("div.wrap.visitwrap", {}, el("h1", {}, "Mezbonga tashrif"), el("p.muted", {}, "Ustaning uyida to‘ldiring. Internet bo‘lmasa ham ishlaydi: ma’lumot shu telefonda turadi va tarmoq paydo bo‘lganda yuboriladi."),
    el("button.primary.big.wide", { type: "button", onclick: () => { v = fresh(); keep(); draw(); } }, "Yangi tashrif"),
    open.length > 0 && el("section.stack", { style: "gap:12px" }, el("h2", {}, "Shu telefonda"), open.sort((a, b) => b.at - a.at).map((x) => el("article.card.stack", { style: "gap:10px" },
      el("div.row.between", {}, el("b", {}, x.name || "Ismsiz tashrif"), el("span.badge" + (x.state === "ready" ? ".warn" : ""), {}, x.state === "ready" ? "Yuborilmagan" : `${x.step + 1}-qadam: ${STEPS[x.step]}`)), x.error && el("p.small.bad", { role: "alert" }, x.error),
      el("div.row", {}, x.state === "ready" && el("button.primary", { type: "button", onclick: () => send(x) }, "Yuborish"), el("button", { type: "button", onclick: () => { v = { ...x, state: "draft" }; draw(); } }, x.state === "ready" ? "Tuzatish" : "Davom etish"),
        el("button.ghost", { type: "button", onclick: async () => { if (await ask("Bu tashrif telefondan butunlay o‘chirilsinmi? Yuborilmagan ma’lumot qaytmaydi.", "O‘chirish", "Yo‘q")) { await drop("visits", x.id); home(); } } }, "O‘chirish"))))),
    done.length > 0 && el("section.stack", { style: "gap:8px" }, el("h2", {}, "Yuborilganlar"), done.sort((a, b) => b.at - a.at).slice(0, 20).map((x) => el("article.card.stack", { style: "gap:10px" }, el("b", {}, x.name), el("div.row", {}, el("a.btn", { href: `/?l=${x.listing_id}`, target: "_blank", rel: "noopener" }, "Taklifni ko‘rish"),
      el("button", { type: "button", onclick: async () => { try { ready(x.name, { ...x, ...(await api(`/api/admin/hosts/${x.host_id}/recovery`, {})) }); } catch (e) { toast(e.status === 401 ? "Avval ma’muriyatga kiring (/admin)" : e.message, true); } } }, "Kabinet kodi")))))));
}

// ---- the five steps ----------------------------------------------------------------------------------
const field = (label, input, hint) => el("label", {}, label, input, hint && el("span.small.muted", {}, hint));
const text = (get, set, o = {}) => el(o.rows ? "textarea" : "input", { autocomplete: "off", ...o, value: get() ?? "", oninput: (e) => { set(e.target.value); keep(); } });
const pick = (options, get, set, first) => el("select", { onchange: (e) => { set(e.target.value); keep(); } }, first && el("option", { value: "" }, first), options.map(([k, n]) => el("option", { value: k, selected: String(get()) === String(k) }, n)));
const chips = (label, options, has, flip) => el("div.stack", { style: "gap:6px" }, el("b.small", {}, label), el("div.chips", { role: "group", "aria-label": label }, options.map(([k, n]) => el("button", { type: "button", "aria-pressed": String(has(k)), onclick: (e) => { flip(k); e.currentTarget.setAttribute("aria-pressed", String(has(k))); keep(); } }, n))));

function draw() {
  stopAll();
  const i = v.step, body = [stepHost, stepTalk, stepOffer, stepPhotos, stepConsent][i](), msg = el("p.formerr", { role: "alert", hidden: true }), last = i === STEPS.length - 1;
  const go = (n) => { v.step = n; keep(); draw(); scrollTo(0, 0); };
  app.replaceChildren(el("div.wrap.visitwrap", {},
    el("div.row.between", {}, el("button.ghost", { type: "button", onclick: home }, "← Tashriflar"), el("span.small.muted", {}, `${i + 1} / ${STEPS.length}`)), el("progress.visitbar", { max: STEPS.length, value: i + 1, "aria-label": "Qadamlar" }),
    el("h1", {}, STEPS[i]), body, msg,
    el("div.visitnav", {}, i > 0 && el("button", { type: "button", onclick: () => go(i - 1) }, "Orqaga"), el("button.primary", { type: "button", onclick: async () => {
      stopAll();
      const wrong = gaps[i](); if (wrong.length) { msg.textContent = wrong.join(". "); msg.hidden = false; return; }
      if (!last) return go(i + 1);
      const before = gaps.findIndex((g) => g().length); if (before >= 0) return go(before);
      v.state = "ready"; delete v.error; await keep(); const mine = v;
      if (navigator.onLine) send(mine); else { toast("Saqlandi. Internet paydo bo‘lganda yuboriladi"); home(); }
    } }, last ? "Tugatish va yuborish" : "Keyingisi"))));
}
const stepHost = () => el("div.stack", {}, field("Ismi (saytda ko‘rinadi)", text(() => v.name, (x) => { v.name = x; }, { maxlength: 60, placeholder: "Masalan: Jasur usta" })),
  field("Faoliyat turi", pick(Object.entries(cfg.providerTypes).map(([k, n]) => [k, n.uz]), () => v.type, (x) => { v.type = x; })),
  field("Telefon", text(() => v.phone, (x) => { v.phone = x; }, { type: "tel", inputmode: "tel", placeholder: "90 123 45 67" }), "Faqat to‘lov qilgan mehmonga ko‘rinadi."));

let rec = null, speech = null;
function stopAll() { try { speech?.stop(); } catch { /* ended */ } if (rec?.state === "recording") rec.stop(); }
function stepTalk() {
  const area = text(() => v.said, (x) => { v.said = x; }, { rows: 7, maxlength: 4000, placeholder: "Nima o‘rgatadi, qayerda, qancha vaqt, narxi, necha kishi?" }), sound = el("div");
  const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const mic = el("button.mic", { type: "button", onclick: () => {
    if (speech) return speech.stop();
    if (!navigator.onLine) return toast("Nutqni yozuvga aylantirish uchun internet kerak. Ovoz yozib oling yoki matn yozing", true);
    let kept = v.said ? `${v.said.trim()} ` : ""; speech = new SR(); Object.assign(speech, { lang: "uz-UZ", continuous: true, interimResults: true });
    speech.onresult = (e) => { let now = ""; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) kept += `${e.results[i][0].transcript} `; else now += e.results[i][0].transcript; v.said = area.value = kept + now; keep(); };
    speech.onerror = (e) => { if (!["no-speech", "aborted"].includes(e.error)) toast("Nutqni tanib bo‘lmadi. Matn yozing", true); };
    speech.onend = () => { speech = null; mic.classList.remove("on"); mic.lastChild.textContent = "Gapirsin: matnga aylanadi"; };
    try { speech.start(); mic.classList.add("on"); mic.lastChild.textContent = "Eshityapman. To‘xtatish"; } catch { speech = null; }
  } }, el("i"), el("span", {}, "Gapirsin: matnga aylanadi"));
  const tape = el("button", { type: "button", onclick: async () => {
    if (rec?.state === "recording") return rec.stop();
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast("Mikrofonga ruxsat bering", true); }
    const parts = [], mine = v; rec = new MediaRecorder(stream, { audioBitsPerSecond: 32000 }); rec.ondataavailable = (e) => parts.push(e.data);
    rec.onstop = async () => { clearTimeout(limit); stream.getTracks().forEach((x) => x.stop()); mine.audio = new Blob(parts, { type: rec.mimeType }); await put("visits", mine); tape.textContent = "Qayta yozish"; if (v === mine) player(); };
    const limit = setTimeout(() => rec.state === "recording" && rec.stop(), 5 * 60e3); rec.start(); tape.textContent = "■ Yozishni to‘xtatish";
  } }, v.audio ? "Qayta yozish" : "● Ovoz yozib olish");
  const player = () => sound.replaceChildren(v.audio ? el("audio", { controls: true, src: URL.createObjectURL(v.audio) }) : "");
  player();
  return el("div.stack", {}, el("p.note", {}, "Mezbondan so‘rang: nima o‘rgatasiz? Qancha davom etadi? Bir kishiga narxi? Bir vaqtda necha kishi? Mehmon o‘zi bilan nima olib ketadi?"), SR && mic,
    field("Mezbon aytganlari", area, "Bu yozuvdan taklif matni tayyorlanadi."), el("div.stack", { style: "gap:8px" }, tape, sound, el("span.small.muted", {}, "Internet bo‘lmasa ovozni yozib oling (5 daqiqagacha), keyin tinglab matn yozasiz. Ovoz faqat shu telefonda turadi, yuborilmaydi.")));
}
function stepOffer() {
  const o = v.offer, set = (k, num) => (x) => { o[k] = num ? Number(x) || "" : x; }, where = el("span.small.muted", { role: "status" }, o.point ? "Nuqta saqlandi ✓" : "");
  const flip = (k) => (x) => { o[k] = o[k].includes(x) ? o[k].filter((y) => y !== x) : [...o[k], x].sort(); };
  return el("div.stack", {}, field("Mashg‘ulot", pick(Object.entries(cfg.categories).map(([k, n]) => [k, n.uz]), () => o.category, set("category"), "Tanlang")), field("Viloyat", pick(Object.entries(cfg.regions), () => o.region, set("region"), "Tanlang")),
    field("Shahar yoki qishloq", text(() => o.place, set("place"), { maxlength: 60, placeholder: "Rishton" })), field("Bir kishi uchun narx, so‘m", text(() => o.price_uzs, set("price_uzs", true), { type: "number", inputmode: "numeric", min: 1000, step: 1000, placeholder: "150000" })),
    field("Davomiyligi", pick(LONG, () => o.duration_min, set("duration_min", true))), field("Bir vaqtda ko‘pi bilan necha mehmon", text(() => o.capacity, set("capacity", true), { type: "number", inputmode: "numeric", min: 1, max: 100 })),
    chips("Ish kunlari", DAYS.map((d, i) => [i + 1, d]), (k) => o.weekdays.includes(k), flip("weekdays")), chips("Boshlanish vaqti", TIMES.map((x) => [x, x]), (k) => o.times.includes(k), flip("times")),
    field("Aniq manzil", text(() => o.address, set("address"), { maxlength: 200, placeholder: "Ko‘cha, uy, mo‘ljal" }), "Faqat bron qilgan mehmon ko‘radi."),
    el("div.stack", { style: "gap:6px" }, el("button", { type: "button", onclick: () => { where.textContent = "Aniqlanmoqda…"; navigator.geolocation.getCurrentPosition((p) => { o.point = { lat: p.coords.latitude, lng: p.coords.longitude }; keep(); where.textContent = `Nuqta saqlandi ✓ (${Math.round(p.coords.accuracy)} m aniqlikda)`; }, () => { where.textContent = "Aniqlab bo‘lmadi. Joylashuvga ruxsat bering yoki manzilni yozing."; }, { enableHighAccuracy: true, timeout: 20000 }); } }, icon("pin", 20), " Turgan joyimni xaritaga belgilash"), where));
}
function stepPhotos() {
  const grid = el("div.memthumbs.visitshots"), file = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: () => add(file) }), cam = el("input", { type: "file", accept: "image/*", capture: "environment", hidden: true, onchange: () => add(cam) });
  async function add(input) {
    for (const f of [...input.files].slice(0, MAX_PHOTOS - v.photos.length)) try { v.photos.push(await small(f)); } catch { toast("Rasm ochilmadi", true); }
    input.value = ""; await keep(); show();
  }
  const show = () => { grid.replaceChildren(...v.photos.map((b, i) => el("figure", {}, el("img", { src: URL.createObjectURL(b), alt: `${i + 1}-surat` }), el("button", { type: "button", "aria-label": `${i + 1}-suratni o‘chirish`, onclick: () => { v.photos.splice(i, 1); keep(); show(); } }, "×")))); more.hidden = v.photos.length >= MAX_PHOTOS; };
  const more = el("div.row", {}, el("button.primary", { type: "button", onclick: () => cam.click() }, icon("camera", 20), " Suratga olish"), el("button", { type: "button", onclick: () => file.click() }, "Telefondan tanlash"), cam, file);
  show();
  return el("div.stack", {}, el("p.note", {}, "Yaxshi taklif uchun: 1) mezbon ish paytida, 2) qo‘llari va asboblari, 3) tayyor buyum, 4) mehmon o‘tiradigan joy. Kunduzgi yorug‘likda, kamida 3 ta."), more, grid, el("p.small.muted", {}, `Ko‘pi bilan ${MAX_PHOTOS} ta. Suratlar faqat mezbon rozilik bersa yuboriladi.`));
}
async function small(file) {
  const b = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); b.close?.();
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.84)); // drawn again, so the place and time hidden in the file are gone
}
function stepConsent() {
  const c = v.consent, letter = el("div.visitletter", { "aria-live": "polite" }), note = el("p.small.bad", { role: "status" });
  const pad = el("canvas.signpad", { width: 720, height: 260, role: "img", "aria-label": "Imzo joyi" }), g = pad.getContext("2d");
  const clean = () => { g.fillStyle = "#fff"; g.fillRect(0, 0, 720, 260); g.strokeStyle = "#0c1f33"; g.lineWidth = 5; g.lineCap = g.lineJoin = "round"; };
  const forget = () => { Object.assign(c, { signature: null, at: null, text: null }); clean(); };
  const show = () => { if (stale()) { clean(); agree.checked = false; note.textContent = "Matn o‘zgardi: mezbonga qayta o‘qib bering va yangi imzo oling."; } letter.textContent = c.signed.trim() && c.photos_ok != null ? words() : "Ism va suratlar haqidagi javobdan keyin matn shu yerda chiqadi."; };
  const at = (e) => { const r = pad.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 720, ((e.clientY - r.top) / r.height) * 260]; }; let on = false, length = 0, was;
  pad.onpointerdown = (e) => { if (!c.signed.trim() || c.photos_ok == null) return toast("Avval ism va suratlar haqidagi javob", true); on = true; try { pad.setPointerCapture(e.pointerId); } catch { /* a pen that has gone */ } was = at(e); g.beginPath(); g.moveTo(...was); };
  pad.onpointermove = (e) => { if (!on) return; const p = at(e); length += Math.hypot(p[0] - was[0], p[1] - was[1]); was = p; g.lineTo(...p); g.stroke(); };
  pad.onpointerup = pad.onpointercancel = () => { if (!on) return; on = false; if (length < 80) return; Object.assign(c, { signature: pad.toDataURL("image/png").split(",")[1], at: new Date().toISOString(), text: words() }); note.textContent = ""; keep(); };
  const agree = el("input", { type: "checkbox", checked: c.agreed, onchange: () => { c.agreed = agree.checked; keep(); } });
  const yes = (val, name) => el("label.check", {}, el("input", { type: "radio", name: "photos", checked: c.photos_ok === val, onchange: () => { c.photos_ok = val; keep(); show(); } }), name);
  clean(); show();
  if (c.signature) { const i = new Image(); i.onload = () => g.drawImage(i, 0, 0); i.src = `data:image/png;base64,${c.signature}`; }
  return el("div.stack", {}, field("Mezbonning to‘liq ismi", text(() => c.signed, (x) => { c.signed = x; show(); }, { maxlength: 80, placeholder: "Familiya va ism" })),
    el("fieldset.stack", { style: "gap:8px" }, el("legend", {}, "Suratlarni e’lon qilishga rozimi?"), yes(true, "Ha, rozi"), yes(false, "Yo‘q, suratsiz")),
    el("div.stack", { style: "gap:6px" }, el("b", {}, "Mezbonga ovoz chiqarib o‘qib bering:"), letter), el("label.check", {}, agree, "Mezbon matnni eshitdi, tushundi va rozi"),
    el("div.stack", { style: "gap:6px" }, el("div.row.between", {}, el("b", {}, "Mezbon imzosi"), el("button.mini.ghost", { type: "button", onclick: () => { length = 0; forget(); keep(); } }, "Tozalash")), pad, note));
}

// ---- sending -----------------------------------------------------------------------------------------
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
const sending = new Set();
async function send(x, quiet = false) {
  if (sending.has(x.id)) return; sending.add(x.id);
  const bar = el("progress.visitbar", { max: x.photos.length + 2, value: 0 }), line = el("p", { role: "status" }, "Yuborilmoqda…");
  if (!quiet) app.replaceChildren(el("div.wrap.visitwrap", {}, el("h1", {}, x.name), line, bar));
  try {
    const o = x.offer, saved = await api("/api/admin/visits", { id: x.id, name: x.name.trim(), type: x.type, phone: x.phone || null, said: x.said, offer: { ...o, place: o.place.trim(), price_uzs: Number(o.price_uzs), duration_min: Number(o.duration_min), capacity: Number(o.capacity) }, consent: { ...x.consent, signed: x.consent.signed.trim() } });
    bar.value = 1;
    if (saved.photos_ok) for (const [n, b] of x.photos.entries()) { if (!saved.photos.includes(n)) await api(`/api/admin/visits/${x.id}/photo`, { n, data: await b64(b) }); bar.value = n + 2; }
    const r = await api(`/api/admin/visits/${x.id}/finish`, {});
    await drop("visits", x.id); await put("done", { id: x.id, name: x.name, host_id: r.host_id, listing_id: r.listing_id, at: Date.now() }); // voice, photos and signature leave the phone here
    if (quiet) { toast(`${x.name}: yuborildi`); if (!v) home(); } else ready(x.name, r);
  } catch (e) {
    x.error = e.status === 401 ? "Avval ma’muriyatga kiring (/admin), keyin qayta yuboring." : e.code === "network" ? "Internet yo‘q. Tarmoq paydo bo‘lganda yuboriladi." : e.message;
    await put("visits", x); if (!quiet || !v) await home();
  } finally { sending.delete(x.id); }
}
function ready(name, r) {
  app.replaceChildren(el("div.wrap.visitwrap", {}, el("h1", {}, `${name} saytda`), el("p", {}, "Taklif sotuvda. Endi mezbon o‘z telefonida shu kodni skaner qilsin: kabineti ochiladi."), el("img.visitqr", { src: `/api/qr.svg?text=${encodeURIComponent(r.url)}`, alt: "Mezbon kabinetiga kirish kodi" }),
    el("p.small.muted", {}, "Kod 15 daqiqa va bir marta ishlaydi. Uni faqat mezbonga ko‘rsating."), el("div.row", {}, el("button", { type: "button", onclick: async () => { if (await copy(r.url)) toast("Havola nusxalandi"); } }, "Havolani nusxalash"), el("a.btn", { href: `/?l=${r.listing_id}`, target: "_blank", rel: "noopener" }, "Taklifni ko‘rish")),
    el("button.primary.wide", { type: "button", onclick: home }, "Tashriflarga qaytish")));
}
const sendAll = async () => { for (const x of await all("visits")) if (x.state === "ready" && x.id !== v?.id) await send(x, true); };

// ---- start -------------------------------------------------------------------------------------------
/** Says whether the page would open again without a connection. */
async function state() {
  const kept = "caches" in window && (await caches.match("/api/config")) && (await caches.match("/visit.js"));
  net.className = `badge ${navigator.onLine ? "ok" : "warn"}`; net.textContent = navigator.onLine ? (kept ? "Oflayn tayyor" : "Tayyorlanmoqda…") : "Internet yo‘q";
}
addEventListener("online", () => { state(); sendAll(); }); addEventListener("offline", state);
addEventListener("pagehide", stopAll);
try {
  cfg = await api("/api/config"); await home(); state(); navigator.storage?.persist?.().catch(() => {});
  worker.then(() => navigator.serviceWorker?.ready).then(async () => { if (navigator.onLine) await fetch("/api/config"); setTimeout(state, 1500); }).catch(() => {});
  if (navigator.onLine) sendAll();
} catch (e) { app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, "Sahifani birinchi marta internet bor joyda oching."), el("p.small.muted", {}, e.message))); }
