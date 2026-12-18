// The video studio: a provider's own photos become short promo videos, one for each foreign market. Everything visual
// happens in this browser: the photos are never uploaded, only small previews go to the AI when it writes the words,
// and a finished video goes to the server only when the provider puts it on an offer.
import { api, copy, el, photoSrc, toast } from "/common.js";
import { icon } from "/art.js";
import { MUSIC, compose } from "/promomusic.js";
import { FORMATS, STYLES, paint, pattern, plan, ready, sizeOf } from "/promoscene.js";
import { render } from "/promorender.js";
import { writeZip } from "/promomp4.js";

const MAX_PHOTOS = 7, RATE = 48000;
const W = {
  uz: {
    photos: "Suratlar", photosHint: "3–7 ta surat tanlang. Tartibni strelkalar bilan o‘zgartiring, suratni bosib eng muhim joyini belgilang.", drop: "Suratlarni shu yerga tashlang yoki bosib tanlang", first: "Birinchi surat videoni ochadi", up: "Oldinga", down: "Orqaga", del: "Olib tashlash", focus: "Diqqat nuqtasi",
    about: "Biznes haqida", fromOffer: "Taklifdan olish", none: "Tanlanmagan", name: "Nomi", kind: "Turi", kinds: { stay: "Mehmonxona yoki mehmon uyi", tour: "Tur yoki gid", craft: "Hunarmandchilik ustaxonasi", food: "Taom va oshpazlik" }, city: "Shahar", other: "Boshqa shahar", otherCity: "Shahar nomi", contact: "Aloqa (ixtiyoriy)", contactHint: "Telefon, sayt yoki Instagram. Aloqa yozilgan video faqat yuklab olinadi: platformadagi taklifga qo‘yilmaydi.", facts: "Faktlar", factsHint: "Har qatorga bitta haqiqiy fakt: nima bor, nima qilinadi. AI faqat shuni va suratlarda ko‘ringanini yozadi.",
    look: "Ko‘rinish", style: "Naqsh", styles: { suzani: "Suzani", ikat: "Atlas", koshin: "Koshin", oq: "Oq" }, music: "Musiqa", tunes: { dutor: "Dutor", karvon: "Karvon", sokin: "Sokin", yoq: "Ovozsiz" }, listen: "Eshitish", stopSound: "To‘xtatish", format: "Format", formats: { reel: "Reels, Shorts, TikTok 9:16", square: "Kvadrat 1:1", wide: "YouTube 16:9" }, quality: "Sifat",
    langs: "Tillar va matnlar", langsHint: "Qaysi bozorlar uchun? Har bir tilga alohida video.", write: "Matnlarni yozish", writing: "Yozilmoqda…", rewrite: "Qayta yozish", engineAi: "Matnlarni Claude AI yozdi. Tekshirib, kerak bo‘lsa tuzating.", engineTpl: "Tayyor iboralar ishlatildi: AI hozir mavjud emas. Tekshirib, kerak bo‘lsa tuzating.", hook: "Ochilish", line: "Surat", cta: "Chaqiriq", caption: "Post matni", tags: "Heshteglar",
    make: "Videolarni yaratish", makeAll: (n) => `${n} ta videoni yaratish`, stop: "To‘xtatish", making: (l) => `${l} tayyorlanmoqda…`, ready: "Tayyor videolar", download: "Yuklab olish", zip: "Hammasini ZIP qilib olish", copyCap: "Post matnini nusxalash", copied: "Nusxalandi", putOn: "Taklifga qo‘yish", putDone: "Video taklif sahifasida", onOffer: "Taklifdagi videolar", remove: "Olib tashlash", blocked: "Aloqa yozilgan: bu video faqat yuklab olish uchun",
    preview: "Ko‘rib chiqish", play: "Ijro", pause: "Pauza", seek: "Vaqt", needPhotos: "Avval kamida 3 ta surat qo‘shing", needName: "Nomini yozing", needLangs: "Kamida bitta tilni tanlang", needTexts: "Avval matnlarni yozing",
    sample: "Namuna suratlar bilan sinab ko‘rish", loading: "Suratlar yuklanmoqda…", sampleNote: "Namuna: Wikimedia Commons suratlari, mualliflari videoning oxirida ko‘rsatiladi.", local: "Suratlar qurilmangizdan chiqmaydi: video shu brauzerda yaratiladi.", slow: "Bu brauzer videoni real vaqtda yozadi: har bir video o‘z davomiyligicha vaqt oladi.", sec: "soniya",
  },
  en: {
    photos: "Photos", photosHint: "Pick 3–7 photos. Reorder them with the arrows; click a photo to mark what matters most in it.", drop: "Drop photos here or click to choose", first: "The first photo opens the video", up: "Earlier", down: "Later", del: "Remove", focus: "Focus point",
    about: "About the business", fromOffer: "Use an offer", none: "None", name: "Name", kind: "Kind", kinds: { stay: "Hotel or guesthouse", tour: "Tour or guide", craft: "Craft workshop", food: "Food and cooking" }, city: "City", other: "Another city", otherCity: "City name", contact: "Contact (optional)", contactHint: "Phone, website or Instagram. A video with a contact can only be downloaded: it is not put on an offer on the platform.", facts: "Facts", factsHint: "One true fact per line: what is there, what guests do. The AI writes only this and what the photos show.",
    look: "Look", style: "Pattern", styles: { suzani: "Suzani", ikat: "Ikat", koshin: "Tile", oq: "White" }, music: "Music", tunes: { dutor: "Dutar", karvon: "Caravan", sokin: "Calm", yoq: "No sound" }, listen: "Listen", stopSound: "Stop", format: "Format", formats: { reel: "Reels, Shorts, TikTok 9:16", square: "Square 1:1", wide: "YouTube 16:9" }, quality: "Quality",
    langs: "Languages and words", langsHint: "Which markets? One video for each language.", write: "Write the words", writing: "Writing…", rewrite: "Write again", engineAi: "Claude AI wrote the words. Check them and edit where needed.", engineTpl: "Ready-made phrases were used: the AI is not available now. Check them and edit where needed.", hook: "Opening", line: "Photo", cta: "Call to action", caption: "Post caption", tags: "Hashtags",
    make: "Make the videos", makeAll: (n) => `Make ${n} video${n > 1 ? "s" : ""}`, stop: "Stop", making: (l) => `Making ${l}…`, ready: "Finished videos", download: "Download", zip: "Download all as ZIP", copyCap: "Copy the caption", copied: "Copied", putOn: "Put on the offer", putDone: "The video is on the offer page", onOffer: "Videos on the offer", remove: "Remove", blocked: "Has a contact: download only",
    preview: "Preview", play: "Play", pause: "Pause", seek: "Time", needPhotos: "Add at least 3 photos first", needName: "Write the name", needLangs: "Choose at least one language", needTexts: "Write the words first",
    sample: "Try it with sample photos", loading: "Loading the photos…", sampleNote: "Sample: photos from Wikimedia Commons, credited at the end of the video.", local: "Your photos stay on your device: the video is made in this browser.", slow: "This browser records the video in real time: each video takes as long as it lasts.", sec: "seconds",
  },
  ru: {
    photos: "Фото", photosHint: "Выберите 3–7 фото. Меняйте порядок стрелками; нажмите на фото, чтобы отметить главное.", drop: "Перетащите фото сюда или нажмите, чтобы выбрать", first: "Первое фото открывает видео", up: "Раньше", down: "Позже", del: "Убрать", focus: "Точка фокуса",
    about: "О бизнесе", fromOffer: "Из предложения", none: "Не выбрано", name: "Название", kind: "Тип", kinds: { stay: "Отель или гостевой дом", tour: "Тур или гид", craft: "Мастерская ремесла", food: "Еда и кулинария" }, city: "Город", other: "Другой город", otherCity: "Название города", contact: "Контакт (необязательно)", contactHint: "Телефон, сайт или Instagram. Видео с контактом можно только скачать: на предложение в платформе оно не ставится.", facts: "Факты", factsHint: "Один правдивый факт в строке. ИИ пишет только это и то, что видно на фото.",
    look: "Вид", style: "Узор", styles: { suzani: "Сюзане", ikat: "Икат", koshin: "Изразец", oq: "Белый" }, music: "Музыка", tunes: { dutor: "Дутар", karvon: "Караван", sokin: "Спокойная", yoq: "Без звука" }, listen: "Послушать", stopSound: "Стоп", format: "Формат", formats: { reel: "Reels, Shorts, TikTok 9:16", square: "Квадрат 1:1", wide: "YouTube 16:9" }, quality: "Качество",
    langs: "Языки и тексты", langsHint: "Для каких рынков? Отдельное видео на каждый язык.", write: "Написать тексты", writing: "Пишем…", rewrite: "Написать заново", engineAi: "Тексты написал Claude AI. Проверьте и поправьте при необходимости.", engineTpl: "Использованы готовые фразы: ИИ сейчас недоступен. Проверьте и поправьте при необходимости.", hook: "Начало", line: "Фото", cta: "Призыв", caption: "Текст поста", tags: "Хештеги",
    make: "Создать видео", makeAll: (n) => `Создать видео: ${n}`, stop: "Остановить", making: (l) => `Создаётся ${l}…`, ready: "Готовые видео", download: "Скачать", zip: "Скачать всё в ZIP", copyCap: "Скопировать текст поста", copied: "Скопировано", putOn: "Поставить на предложение", putDone: "Видео на странице предложения", onOffer: "Видео на предложении", remove: "Убрать", blocked: "Есть контакт: только скачать",
    preview: "Просмотр", play: "Пуск", pause: "Пауза", seek: "Время", needPhotos: "Сначала добавьте хотя бы 3 фото", needName: "Укажите название", needLangs: "Выберите хотя бы один язык", needTexts: "Сначала напишите тексты",
    sample: "Попробовать на примерах", loading: "Загружаем фото…", sampleNote: "Пример: фото с Wikimedia Commons, авторы указаны в конце видео.", local: "Фото не покидают устройство: видео создаётся в этом браузере.", slow: "Этот браузер записывает видео в реальном времени: каждое видео занимает столько, сколько длится.", sec: "секунд",
  },
};
/** Sample places for the public demo: their photos come through /sights, with the credit the page must show. */
const SAMPLES = {
  samarqand: { name: "Registan Guesthouse", kind: "stay", places: ["registon", "shohizinda", "guramir", "bibixonim", "siyob"] },
  buxoro: { name: "Lyabi House", kind: "stay", places: ["labihovuz", "kalon", "chorminor", "ark", "bolohovuz"] },
  xiva: { name: "Ichan Kala Walks", kind: "tour", places: ["ichonqala", "kaltaminor", "konyaark", "jumamasjid", "toshhovli"] },
};
const REGION_CITY = { samarqand: "samarqand", buxoro: "buxoro", xorazm: "xiva", toshkent: "toshkent", qashqadaryo: "shahrisabz", fargona: "fargona", qoraqalpogiston: "nukus", surxondaryo: "termiz" };
const KIND_OF = { tour: "tour", ticket: "tour", transfer: "tour", village: "tour", cooking: "food", bread: "food" };
const TOP_LANGS = ["en", "ru", "zh", "de"];

/** A photo the canvas can draw, no larger than it needs to be, and a small JPEG of it for the AI. */
async function load(src) {
  const img = src instanceof Blob ? await createImageBitmap(src, { imageOrientation: "from-image" }) : await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("photo")); i.src = src; });
  const iw = img.width, ih = img.height, k = Math.min(1, 2160 / Math.max(iw, ih)), c = document.createElement("canvas");
  c.width = Math.round(iw * k); c.height = Math.round(ih * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  const t = document.createElement("canvas"), s = Math.min(1, 512 / Math.max(iw, ih)); t.width = Math.round(iw * s); t.height = Math.round(ih * s); t.getContext("2d").drawImage(c, 0, 0, t.width, t.height);
  return { img: c, w: c.width, h: c.height, fx: 0.5, fy: 0.45, url: t.toDataURL("image/jpeg", 0.8), thumb: t.toDataURL("image/jpeg", 0.72).split(",")[1] };
}
const slug = (s) => String(s).normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40) || "video";
const save = (blob, name) => { const a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); };

/**
 * The studio. `listings` are the provider's offers (null on the public page), `ui` the language of its words,
 * `sample` a city whose sample photos load at once.
 */
export function studio({ cfg, ui = "uz", listings = null, hostName = "", sample = null }) {
  const w = W[ui] ?? W.en, host = Array.isArray(listings);
  const st = { photos: [], listing: "", name: hostName, kind: "stay", city: "samarqand", otherCity: "", contact: "", facts: "", style: "suzani", music: "dutor", format: "reel", quality: 720, langs: new Set(TOP_LANGS), texts: {}, engine: null, results: {}, lang: "en" };
  let geo = { cities: {}, country: {} }, pat, qr = null, playing = false, t = 1.6, t0 = 0, raf = 0, ac, src, job;
  const root = el("div.reel"), side = el("div.reelside"), main = el("div.reelmain");
  const canvas = el("canvas.reelcanvas", { "aria-label": w.preview, role: "img" }), seek = el("input", { type: "range", min: 0, max: 1, step: 0.01, value: 0, "aria-label": w.seek, oninput: () => { t = Number(seek.value); if (playing) { stopSound(); startSound(); t0 = performance.now() - t * 1000; } frame(); } });
  const playBtn = el("button.btn", { type: "button", onclick: () => (playing ? pause() : play()) }), clock = el("span.small.muted"), tabs = el("div.chips.small", { role: "tablist", "aria-label": w.langs });
  side.append(el("div.reelbox", {}, el("h2.h3", {}, w.preview), el("div.reelstage", {}, canvas), el("div.row", {}, playBtn, seek, clock), tabs, el("p.small.muted", {}, w.local)));
  root.append(el("div.reelin", {}, main, side));

  const cityWords = () => (st.city === "other" ? Object.fromEntries(cfg.langs.map((l) => [l, st.otherCity])) : geo.cities[st.city] ?? {});
  const credits = () => { const c = st.photos.map((p) => p.credit).filter(Boolean); return c.length ? `Photos: ${c.join("; ")}. Wikimedia Commons.` : ""; };
  const kit = () => ({ photos: st.photos, plan: plan(st.photos.length || 1), style: st.style, pattern: pat, music: st.music, format: st.format, name: st.name || "—", city: cityWords(), country: geo.country, contact: st.contact.trim(), qr, credits: credits(), texts: st.texts });

  // ---- preview -------------------------------------------------------------------------------
  function size() { const { w: cw, h: ch } = sizeOf(st.format, 360); canvas.width = cw; canvas.height = ch; canvas.dataset.format = st.format; }
  function frame() {
    const ctx = canvas.getContext("2d"), k = kit();
    if (!st.photos.length || !pat) { ctx.fillStyle = STYLES[st.style].bg; ctx.fillRect(0, 0, canvas.width, canvas.height); clock.textContent = ""; return; }
    seek.max = String(k.plan.seconds.toFixed(2)); t = Math.min(t, k.plan.seconds - 0.01);
    paint(ctx, canvas.width, canvas.height, t, k, st.lang); seek.value = String(t); clock.textContent = `${t.toFixed(1)} / ${k.plan.seconds.toFixed(0)} s`;
  }
  const sounds = new Map();
  function startSound() {
    if (st.music === "yoq") return;
    const seconds = kit().plan.seconds, id = `${st.music}|${seconds}`;
    if (!sounds.has(id)) sounds.set(id, compose(st.music, seconds));
    const s = sounds.get(id); if (!s) return;
    ac ??= new AudioContext({ sampleRate: RATE });
    const b = ac.createBuffer(2, s[0].length, RATE); b.copyToChannel(s[0], 0); b.copyToChannel(s[1], 1);
    src = ac.createBufferSource(); src.buffer = b; src.connect(ac.destination); src.start(0, Math.min(t, b.duration - 0.05));
  }
  function stopSound() { try { src?.stop(); } catch { /* already stopped */ } src = null; }
  function play() {
    if (!st.photos.length) return toast(w.needPhotos, true);
    if (t >= kit().plan.seconds - 0.05) t = 0;
    playing = true; playBtn.replaceChildren(icon("pause", 18), w.pause); t0 = performance.now() - t * 1000; ac?.resume(); startSound();
    const step = () => { if (!playing || !root.isConnected) return pause(); t = (performance.now() - t0) / 1000; if (t >= kit().plan.seconds) { t = kit().plan.seconds - 0.01; frame(); return pause(); } frame(); raf = requestAnimationFrame(step); };
    step();
  }
  function pause() { playing = false; cancelAnimationFrame(raf); stopSound(); playBtn.replaceChildren(icon("play", 18), w.play); }
  async function restyle() { pat = await pattern(st.style); frame(); }
  function drawTabs() {
    const ls = [...st.langs].filter((l) => cfg.langs.includes(l));
    if (!ls.includes(st.lang)) st.lang = ls[0] ?? "en";
    tabs.replaceChildren(...ls.map((l) => el("button", { type: "button", role: "tab", "aria-selected": String(l === st.lang), onclick: () => { st.lang = l; drawTabs(); frame(); } }, cfg.langNames[l])));
  }

  // ---- 1. photos ------------------------------------------------------------------------------
  const file = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: () => { add([...file.files]); file.value = ""; } });
  const drop = el("label.reeldrop", { tabIndex: 0, onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } }, ondragover: (e) => { e.preventDefault(); drop.classList.add("over"); }, ondragleave: () => drop.classList.remove("over"), ondrop: (e) => { e.preventDefault(); drop.classList.remove("over"); add([...e.dataTransfer.files]); } }, icon("share", 22), el("b", {}, w.drop), el("span.small.muted", {}, w.first), file);
  const grid = el("div.reelphotos"), sampleNote = el("p.small", { role: "status", hidden: true });
  async function add(files) {
    const room = MAX_PHOTOS - st.photos.length, list = files.filter((f) => f.type.startsWith("image/")).slice(0, room);
    for (const f of list) { try { st.photos.push(await load(f)); } catch { toast(`${f.name}?`, true); } }
    if (list.length) { st.texts = {}; drawPhotos(); drawTexts(); frame(); }
  }
  function drawPhotos() {
    grid.replaceChildren(...st.photos.map((p, i) => {
      const dot = el("span.reeldot", { style: `left:${p.fx * 100}%;top:${p.fy * 100}%` });
      const pic = el("button.reelpic", { type: "button", "aria-label": `${i + 1}. ${w.focus}`, onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); p.fx = (e.clientX - r.left) / r.width; p.fy = (e.clientY - r.top) / r.height; dot.style.left = `${p.fx * 100}%`; dot.style.top = `${p.fy * 100}%`; frame(); } }, el("img", { src: p.url, alt: "" }), dot, el("span.reelnum", {}, String(i + 1)));
      const move = (d) => { const j = i + d; [st.photos[i], st.photos[j]] = [st.photos[j], st.photos[i]]; st.texts = {}; drawPhotos(); drawTexts(); frame(); };
      return el("figure", {}, pic, el("div.row.small", {},
        el("button.icon", { type: "button", disabled: i === 0, "aria-label": w.up, title: w.up, onclick: () => move(-1) }, "←"),
        el("button.icon", { type: "button", disabled: i === st.photos.length - 1, "aria-label": w.down, title: w.down, onclick: () => move(1) }, "→"),
        el("button.icon", { type: "button", "aria-label": w.del, title: w.del, onclick: () => { st.photos.splice(i, 1); st.texts = {}; drawPhotos(); drawTexts(); frame(); } }, "×")));
    }));
    drop.hidden = st.photos.length >= MAX_PHOTOS;
  }
  async function loadSample(city) {
    const s = SAMPLES[city]; if (!s) return;
    sampleNote.textContent = w.loading; sampleNote.hidden = false;
    Object.assign(st, { city, name: s.name, kind: s.kind, photos: [], texts: {}, facts: "" });
    const got = await Promise.all(s.places.map(async (id) => { try { const p = await load(`/sights/${id}-l.img`); const d = await api(`/api/places/${id}?lang=en`).catch(() => null); return { p, credit: d?.credit?.author ? `${d.name ?? id}: ${d.credit.author}${d.credit.licence ? `, ${d.credit.licence}` : ""}` : `${d?.name ?? id}` }; } catch { return null; } }));
    const ok = got.filter(Boolean);
    st.photos = ok.map((x) => Object.assign(x.p, { credit: x.credit })); sampleNote.hidden = true;
    drawAll();
  }

  // ---- 2. about -------------------------------------------------------------------------------
  const nameIn = el("input", { maxlength: 60, autocomplete: "organization", oninput: () => { st.name = nameIn.value; frame(); } });
  const kindIn = el("select", { onchange: () => { st.kind = kindIn.value; st.texts = {}; drawTexts(); } }, Object.entries(w.kinds).map(([k, v]) => el("option", { value: k }, v)));
  const cityIn = el("select", { onchange: () => { st.city = cityIn.value; otherIn.hidden = st.city !== "other"; st.texts = {}; drawTexts(); frame(); } });
  const otherIn = el("input", { maxlength: 40, placeholder: w.otherCity, "aria-label": w.otherCity, hidden: true, oninput: () => { st.otherCity = otherIn.value; frame(); } });
  const contactIn = el("input", { maxlength: 60, placeholder: "+998 90 123 45 67 · @instagram", oninput: () => { st.contact = contactIn.value; drawResults(); frame(); } });
  const factsIn = el("textarea", { rows: 4, maxlength: 900, placeholder: ui === "uz" ? "Hovlida anor daraxtlari\nRegistongacha piyoda yuriladi\nNonushta tandir noni bilan" : ui === "ru" ? "Двор с гранатовыми деревьями\nДо Регистана можно дойти пешком" : "Courtyard with pomegranate trees\nWalk to the Registan\nBreakfast with tandoor bread", oninput: () => { st.facts = factsIn.value; } });
  const offerIn = host && el("select", { onchange: () => useOffer(offerIn.value) }, el("option", { value: "" }, w.none), listings.filter((l) => l.status !== "draft").map((l) => el("option", { value: l.id }, l.i18n?.[ui]?.title ?? l.i18n?.uz?.title ?? l.id)));
  async function useOffer(id) {
    st.listing = id; const l = listings.find((x) => x.id === id); qr = null;
    if (l) {
      st.name = (l.i18n?.en?.title ?? l.i18n?.uz?.title ?? st.name).slice(0, 60); st.kind = KIND_OF[l.category] ?? (["guesthouse", "hotel"].includes(l.host_type) ? "stay" : "craft");
      const where = `${l.place ?? ""} ${l.i18n?.en?.title ?? ""} ${l.i18n?.uz?.title ?? ""}`.toLowerCase();
      st.city = Object.entries(geo.cities).find(([, v]) => Object.values(v).some((n) => n && where.includes(n.toLowerCase())))?.[0] ?? REGION_CITY[l.region] ?? st.city; st.facts = (l.i18n?.[ui]?.description ?? l.i18n?.uz?.description ?? "").split(/(?<=[.!?])\s+/).slice(0, 4).join("\n");
      if (!st.photos.length && l.photos?.length) { const got = await Promise.all(l.photos.slice(0, MAX_PHOTOS).map((f) => load(photoSrc(f)).catch(() => null))); st.photos = got.filter(Boolean); }
      try { const q = new Image(); q.src = `/api/qr.svg?text=${encodeURIComponent(`${location.origin}/?l=${l.id}`)}`; await q.decode(); qr = q; } catch { qr = null; }
      st.texts = {};
    }
    drawAll(); drawOffer();
  }

  // ---- 3. look --------------------------------------------------------------------------------
  const choice = (label, value, opts, set) => el("div.chips", { role: "radiogroup", "aria-label": label }, Object.entries(opts).map(([k, v]) => el("button", { type: "button", role: "radio", "aria-checked": String(String(value()) === k), onclick: (e) => { set(k); for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-checked", String(b === e.currentTarget)); } }, v)));
  let listening = false; const listenBtn = el("button.btn.small", { type: "button", onclick: () => { if (listening) { stopSound(); listening = false; listenBtn.textContent = w.listen; return; } if (playing) pause(); const keep = t; t = 0; ac?.resume(); startSound(); t = keep; if (src) { listening = true; listenBtn.textContent = w.stopSound; src.onended = () => { listening = false; listenBtn.textContent = w.listen; }; } } }, w.listen);

  // ---- 4. languages and texts ---------------------------------------------------------------
  const langBox = el("div.chips", { role: "group", "aria-label": w.langs }), textBox = el("div.stack"), engineNote = el("p.small.muted", { role: "status" });
  const writeBtn = el("button.primary", { type: "button", onclick: () => write() }, w.write);
  function drawLangs() {
    langBox.replaceChildren(...cfg.langs.map((l) => el("button", { type: "button", "aria-pressed": String(st.langs.has(l)), onclick: (e) => { st.langs.has(l) ? st.langs.delete(l) : st.langs.add(l); e.currentTarget.setAttribute("aria-pressed", String(st.langs.has(l))); drawTabs(); drawMake(); frame(); } }, cfg.langNames[l])));
  }
  async function write() {
    if (st.photos.length < 3) return toast(w.needPhotos, true);
    if (!st.name.trim()) { nameIn.focus(); return toast(w.needName, true); }
    if (!st.langs.size) return toast(w.needLangs, true);
    writeBtn.disabled = true; writeBtn.textContent = w.writing;
    try {
      const body = { kind: st.kind, city: st.city === "other" ? st.otherCity || "Uzbekistan" : st.city, name: st.name.trim(), facts: st.facts.split("\n"), lines: st.photos.length - 1, langs: [...st.langs] };
      const r = host ? await api("/api/host/promo/texts", { ...body, images: st.photos.map((p) => p.thumb) }) : await api("/api/promo/texts", body);
      st.texts = r.texts; st.engine = r.engine; drawTexts(); frame();
    } catch (e) { toast(e.message, true); }
    writeBtn.disabled = false; writeBtn.textContent = Object.keys(st.texts).length ? w.rewrite : w.write;
  }
  function drawTexts() {
    const ls = Object.keys(st.texts);
    engineNote.textContent = !ls.length ? "" : st.engine === "claude" ? w.engineAi : w.engineTpl;
    writeBtn.textContent = ls.length ? w.rewrite : w.write;
    textBox.replaceChildren(...ls.map((l) => {
      const x = st.texts[l], dir = l === "ar" ? "rtl" : "auto";
      const field = (label, v, set, long) => el("label", {}, label, el(long ? "textarea" : "input", { value: v, lang: l, dir, rows: long ? 3 : null, maxlength: long ? 600 : 90, oninput: (e) => { set(e.target.value); if (l === st.lang) frame(); } }));
      return el("details.reeltext", { open: ls.length <= 2 }, el("summary", {}, cfg.langNames[l], el("span.small.muted", {}, ` · ${x.hook}`)),
        el("div.stack", {}, field(w.hook, x.hook, (v) => { x.hook = v; }),
          ...x.lines.map((v, i) => field(`${w.line} ${i + 2}`, v, (s) => { x.lines[i] = s; })),
          field(w.cta, x.cta, (v) => { x.cta = v; }), field(w.caption, x.caption, (v) => { x.caption = v; }, true),
          field(w.tags, x.hashtags.join(" "), (v) => { x.hashtags = v.split(/\s+/).filter(Boolean); })));
    }));
    drawMake();
  }

  // ---- 5. make --------------------------------------------------------------------------------
  const makeBtn = el("button.primary.big", { type: "button", onclick: () => make() }), stopBtn = el("button.btn", { type: "button", hidden: true, onclick: () => job?.abort() }, w.stop);
  const bar = el("progress", { max: 1, value: 0, hidden: true }), barText = el("p.small", { role: "status", "aria-live": "polite" }), results = el("div.reelgrid"), offerBox = el("div.stack");
  const makeNote = el("p.small.muted", {}, typeof VideoEncoder === "undefined" ? w.slow : "");
  function drawMake() { const n = Object.keys(st.texts).filter((l) => st.langs.has(l)).length; makeBtn.textContent = n ? w.makeAll(n) : w.make; }
  async function make() {
    const ls = Object.keys(st.texts).filter((l) => st.langs.has(l));
    if (st.photos.length < 3) return toast(w.needPhotos, true);
    if (!ls.length) return toast(w.needTexts, true);
    pause(); job = new AbortController(); makeBtn.disabled = true; stopBtn.hidden = false; bar.hidden = false;
    const k = { ...kit(), texts: structuredClone(st.texts), pattern: pat };
    try {
      for (const [i, l] of ls.entries()) {
        barText.textContent = w.making(cfg.langNames[l]);
        const r = await render(k, l, { quality: st.quality, signal: job.signal, progress: (p) => { bar.value = (i + Math.min(1, p)) / ls.length; } });
        if (st.results[l]) URL.revokeObjectURL(st.results[l].url);
        st.results[l] = { ...r, url: URL.createObjectURL(r.blob), contact: Boolean(k.contact), caption: k.texts[l].caption, hashtags: k.texts[l].hashtags };
        drawResults();
      }
      barText.textContent = "";
    } catch (e) { barText.textContent = e.name === "AbortError" ? "" : e.message; if (e.name !== "AbortError") toast(e.message, true); }
    makeBtn.disabled = false; stopBtn.hidden = true; bar.hidden = true; job = null;
  }
  function drawResults() {
    const ls = Object.keys(st.results);
    results.replaceChildren(...ls.map((l) => {
      const r = st.results[l], file = `${slug(st.name)}-${l}.${r.ext}`, tags = r.hashtags.join(" ");
      const put = host && st.listing && el("button.btn", { type: "button", disabled: r.contact, title: r.contact ? w.blocked : null, onclick: async (e) => {
        const b = e.currentTarget; b.disabled = true;
        try {
          const res = await fetch(`/api/host/listings/${st.listing}/video?lang=${l}&w=${r.w}&h=${r.h}&seconds=${r.seconds}`, { method: "POST", headers: { "Content-Type": r.blob.type || "video/mp4" }, body: r.blob });
          const v = await res.json().catch(() => ({})); if (!res.ok) throw new Error(v.error ?? res.statusText);
          toast(w.putDone); const o = listings.find((x) => x.id === st.listing); if (o) o.videos = { ...o.videos, [l]: { file: v.file, w: r.w, h: r.h, seconds: r.seconds } }; drawOffer();
        } catch (err) { toast(err.message, true); }
        b.disabled = false;
      } }, icon("share", 16), w.putOn);
      return el("figure.reelresult", {}, el("video", { src: r.url, controls: true, playsInline: true, preload: "metadata", lang: l, style: `aspect-ratio:${r.w}/${r.h}` }),
        el("figcaption.stack", {}, el("b", {}, cfg.langNames[l], el("span.small.muted", {}, ` · ${r.w}×${r.h} · ${r.seconds} ${w.sec} · ${(r.blob.size / 1e6).toFixed(1)} MB`)),
          el("div.row", {}, el("button.primary.small", { type: "button", onclick: () => save(r.blob, file) }, w.download),
            el("button.btn.small", { type: "button", onclick: async () => { await copy(`${r.caption}\n\n${tags}`); toast(w.copied); } }, w.copyCap), put || null),
          r.contact && host && st.listing ? el("p.small.muted", {}, w.blocked) : null));
    }));
    const zip = ls.length > 1 && el("button.btn", { type: "button", onclick: async () => {
      const files = await Promise.all(ls.map(async (l) => { const r = st.results[l]; return [`${slug(st.name)}-${l}.${r.ext}`, new Uint8Array(await r.blob.arrayBuffer())]; }));
      files.push(["captions.txt", new TextEncoder().encode(ls.map((l) => `[${cfg.langNames[l]}]\n${st.results[l].caption}\n${st.results[l].hashtags.join(" ")}\n`).join("\n"))]);
      save(writeZip(files.map(([name, data]) => ({ name, data }))), `${slug(st.name)}-videos.zip`);
    } }, w.zip);
    results.prepend(...(ls.length ? [el("h3.h4", {}, w.ready), zip || ""] : []));
  }
  function drawOffer() {
    const l = host && listings.find((x) => x.id === st.listing), v = l?.videos && Object.entries(l.videos);
    offerBox.replaceChildren(...(v?.length ? [el("h3.h4", {}, w.onOffer), el("div.row", {}, v.map(([lang, x]) => el("span.chip", {}, el("a", { href: `/media/${x.file}`, target: "_blank", rel: "noopener" }, cfg.langNames[lang] ?? lang),
      el("button.icon", { type: "button", "aria-label": `${w.remove}: ${cfg.langNames[lang] ?? lang}`, onclick: async () => { try { await api(`/api/host/listings/${l.id}/video-remove`, { lang }); delete l.videos[lang]; drawOffer(); } catch (e) { toast(e.message, true); } } }, "×"))))] : []));
  }

  function drawAll() {
    nameIn.value = st.name; kindIn.value = st.kind; cityIn.value = st.city in geo.cities ? st.city : "other"; otherIn.hidden = cityIn.value !== "other"; factsIn.value = st.facts;
    drawPhotos(); drawLangs(); drawTexts(); drawTabs(); drawResults(); size(); frame();
  }

  const step = (n, title, hint, ...kids) => el("section.card.stack.reelstep", { "aria-labelledby": `reel-${n}` }, el("h2.h3", { id: `reel-${n}` }, el("span.reelno", {}, String(n)), title), hint && el("p.small.muted", {}, hint), ...kids);
  main.append(
    step(1, w.photos, w.photosHint, !host && el("div.row", {}, Object.keys(SAMPLES).map((c) => el("button.btn.small", { type: "button", onclick: () => loadSample(c) }, `${w.sample}: ${geo.cities[c]?.[ui] ?? c}`))), sampleNote, drop, grid, !host && el("p.small.muted", {}, w.sampleNote)),
    step(2, w.about, null, host && el("label", {}, w.fromOffer, offerIn), el("div.reelfields", {}, el("label", {}, w.name, nameIn), el("label", {}, w.kind, kindIn), el("label", {}, w.city, cityIn, otherIn)),
      el("label", {}, w.facts, factsIn, el("span.small.muted", {}, w.factsHint)), el("label", {}, w.contact, contactIn, el("span.small.muted", {}, w.contactHint))),
    step(3, w.look, null,
      el("div.stack", {}, el("b.small", {}, w.style), choice(w.style, () => st.style, w.styles, (v) => { st.style = v; restyle(); })),
      el("div.stack", {}, el("b.small", {}, w.music), el("div.row", {}, choice(w.music, () => st.music, Object.fromEntries([...MUSIC, "yoq"].map((m) => [m, w.tunes[m] ?? m])), (v) => { st.music = v; stopSound(); listening = false; listenBtn.textContent = w.listen; }), listenBtn)),
      el("div.stack", {}, el("b.small", {}, w.format), choice(w.format, () => st.format, Object.fromEntries(Object.keys(FORMATS).map((f) => [f, w.formats[f]])), (v) => { st.format = v; size(); frame(); })),
      el("div.stack", {}, el("b.small", {}, w.quality), choice(w.quality, () => st.quality, { 720: "720p", 1080: "1080p" }, (v) => { st.quality = Number(v); }))),
    step(4, w.langs, w.langsHint, langBox, el("div.row", {}, writeBtn), engineNote, textBox),
    step(5, w.make, null, makeNote, el("div.row", {}, makeBtn, stopBtn), bar, barText, results, offerBox));

  (async () => {
    try { geo = await api("/api/promo"); } catch { /* the city list is a nicety */ }
    cityIn.replaceChildren(...Object.entries(geo.cities).map(([k, v]) => el("option", { value: k }, v[ui] ?? v.en)), el("option", { value: "other" }, w.other));
    for (const b of main.querySelectorAll(".reelstep:first-child .row button")) { const c = Object.keys(SAMPLES).find((x) => b.textContent.endsWith(x)); if (c) b.textContent = `${w.sample}: ${geo.cities[c]?.[ui] ?? c}`; }
    await ready(); pat = await pattern(st.style); pause(); drawAll();
    if (sample) await loadSample(sample);
  })();
  return root;
}
