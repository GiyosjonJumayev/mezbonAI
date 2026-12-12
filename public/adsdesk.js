// The provider's side of advertising and place: the advertisement, its price and free trial, its numbers,
// the address with a point on the map, and the details of a guide or a tour company.
import { PAY_NAME, act, api, ask, el, som, toast, dateFmt } from "/common.js";
import { icon } from "/art.js";
import { slippyMap } from "/map.js";

const CENTER = { toshkent: [41.311, 69.28], samarqand: [39.654, 66.975], buxoro: [39.775, 64.42], xorazm: [41.378, 60.36], fargona: [40.384, 71.786], andijon: [40.783, 72.344], namangan: [40.998, 71.672], jizzax: [40.116, 67.842], sirdaryo: [40.488, 68.782], qashqadaryo: [38.861, 65.789], surxondaryo: [37.224, 67.278], navoiy: [40.103, 65.379], qoraqalpogiston: [42.461, 59.603] };
const WORDS = { map: "Xarita", zoomIn: "Yaqinlashtirish", zoomOut: "Uzoqlashtirish", mapOff: "Xarita hozir yuklanmadi. Manzilni yozib saqlashingiz mumkin.", directions: "Yo‘nalish" };
const PERIOD = { week: "1 hafta", month: "1 oy", quarter: "3 oy", year: "1 yil" };
const STATUS = { none: ["Reklama yo‘q", ""], draft: ["Qoralama: hali ko‘rinmaydi", "warn"], live: ["Ko‘rinmoqda", "ok"], paused: ["To‘xtatib qo‘yilgan", "warn"], expired: ["Muddati tugagan", "bad"], stopped: ["Ma’mur to‘xtatgan", "bad"] };
const until = (iso) => dateFmt("uz", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
const daysLeft = (iso) => Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 864e5));
const card = (title, ...kids) => el("section.card", {}, el("h2", {}, title), ...kids);
/** Toggle chips that return the chosen keys. */
function chips(options, chosen, label) {
  const on = new Set(chosen);
  const box = el("div.chips", { role: "group", "aria-label": label }, options.map(([k, name]) => el("button", { type: "button", "aria-pressed": String(on.has(k)), onclick: (e) => { on.has(k) ? on.delete(k) : on.add(k); e.currentTarget.setAttribute("aria-pressed", String(on.has(k))); box.dispatchEvent(new Event("change")); } }, name)));
  return Object.assign(box, { value: () => [...on] });
}
/** Shows the content of a loader; errors go to the screen. */
function loading(fn) {
  const box = el("div.stack", { style: "gap:22px" }, el("p.muted", { role: "status" }, "Yuklanmoqda…"));
  const run = () => fn(run).then((kids) => box.replaceChildren(...kids.flat().filter(Boolean))).catch((e) => box.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)));
  run();
  return box;
}

// ---- the advertisement ------------------------------------------------------------------------------
export function adsTab({ cfg, home }) {
  return loading(async (refresh) => {
    const [m, place] = await Promise.all([api("/api/host/ad"), api("/api/host/place")]), a = m.ad;
    const statsBox = profileStats();
    const sites = cfg.sites.map((s) => [s.id, s.name.uz]), regions = Object.keys(cfg.regions).map((k) => [k, cfg.regions[k]]);
    const headline = el("input", { required: true, minlength: 3, maxlength: 70, value: a?.headline ?? "", placeholder: "Masalan: Samarqand bo‘ylab litsenziyali gid, 5 tilda" });
    const text = el("textarea", { required: true, minlength: 10, maxlength: 400, rows: 4, placeholder: "Nima taklif qilasiz, kim uchun, nimasi bilan alohida. Telefon va havola yozmang: mehmonlar platforma orqali yozadi." });
    text.value = a?.text ?? "";
    const where = chips(sites, a?.sites ?? place.sites ?? [], "Qaysi obidalarda chiqsin"), areas = chips(regions, a?.regions ?? place.regions ?? (place.region ? [place.region] : []), "Qaysi viloyatlarda chiqsin");
    // The card exactly as travellers will see it.
    const preview = el("div");
    const drawPreview = () => preview.replaceChildren(el("article.card.adcard", {},
      el("div.row.between", {}, el("div.who", {}, home.avatar ? el("img.avatar", { src: `/photos/${home.avatar}`, alt: "" }) : el("span.avatar", { "aria-hidden": "true" }, [...home.name][0].toUpperCase()), el("div", {}, el("b", {}, home.name), el("div.small.muted", {}, cfg.providerTypes[place.type].uz))), el("span.badge.ad", {}, "Reklama")),
      place.licence_checked && el("span.badge.ok", {}, icon("shield", 14), "Litsenziya tekshirilgan"),
      el("p.adhead", {}, headline.value || "Sarlavha"), el("p.small", { style: "white-space:pre-line" }, text.value || "Matn"),
      place.day_rate_uzs && el("p.small.muted", {}, `${som(place.day_rate_uzs)} dan, kuniga`),
      el("div.row", {}, el("span.btn.primary", {}, "Yozish"), el("span.btn.ghost", {}, "Profil"))));
    for (const x of [headline, text]) x.addEventListener("input", drawPreview);
    drawPreview();
    const save = act(async () => { await api("/api/host/ad", { headline: headline.value, text: text.value, sites: where.value(), regions: areas.value() }); toast(cfg.ai ? "Saqlandi va 9 tilga tarjima qilindi" : "Saqlandi"); refresh(); });

    const [word, tone] = STATUS[m.status];
    const state = el("section.card.adstate", {}, el("div.row.between", {}, el("h2", {}, "Holati"), el(`span.badge${tone ? "." + tone : ""}`, {}, word)),
      a?.until && m.status === "live" && el("p", {}, `${until(a.until)} gacha ko‘rinadi (${daysLeft(a.until)} kun qoldi).`),
      m.status === "expired" && el("p", {}, `${until(a.until)} da tugagan. Muddatni uzaytiring — reklama darhol qaytadi.`),
      m.status === "draft" && el("p", {}, m.trial.available ? `Matn saqlangan. ${m.trial.days} kunlik bepul sinovni boshlang yoki muddat sotib oling.` : "Matn saqlangan. Ko‘rinishi uchun muddat sotib oling."),
      m.status === "stopped" && el("div.note.bad", {}, `Sabab: ${a.stop_reason ?? "ko‘rsatilmagan"}. Savollar bo‘lsa, ma’muriyatga yozing.`),
      a && ["live", "paused"].includes(m.status) && el("div", {}, el("button", { type: "button", onclick: act(async () => { await api("/api/host/ad/pause", { paused: !a.paused }); toast(a.paused ? "Reklama qayta yoqildi" : "Reklama to‘xtatildi"); refresh(); }) }, a.paused ? "Qayta yoqish" : "Vaqtincha to‘xtatish")),
      el("p.small.muted", {}, "Reklama obida sahifalarida, «Gidlar» katalogida va profilingizda «Reklama» belgisi bilan chiqadi. Tartib har kuni almashadi. Sayyohlar platforma orqali yozadi; so‘rovlar «Xabarlar» bo‘limiga keladi."));

    const week = m.plans.week.price / 7;
    const pay = (period) => cfg.payMethods.map((method) => el(`button${period === "month" ? ".primary" : ""}`, { type: "button", onclick: act(async () => {
      const p = m.plans[period], test = method === "test";
      if (!(await ask(`${PERIOD[period]} reklama: ${som(p.price)}${test ? " (sinov to‘lovi, haqiqiy pul yechilmaydi)" : ""}. Kunlar qolgan muddatga qo‘shiladi.`, "To‘lash", "Bekor qilish"))) return;
      const r = await api("/api/host/ad/pay", { period, method });
      if (r.url) { location.href = r.url; return; }
      toast("To‘lov qabul qilindi. Reklama ko‘rinmoqda");
      refresh();
    }) }, method === "test" ? "Sinov to‘lovi" : PAY_NAME[method]));
    const prices = el("section.stack", { style: "gap:14px" }, el("h2", {}, "Narxlar"),
      el("div.grid.adplans", {},
        m.trial.available && el("section.card.adplan.trial", {}, el("h3", {}, `${m.trial.days} kun bepul`), el("p.price.big", {}, "0 so‘m"), el("p.small.muted", {}, "Bir marta. Karta so‘ralmaydi, o‘zi pullik bo‘lib qolmaydi."),
          el("button.primary", { type: "button", disabled: !a, onclick: act(async () => { await api("/api/host/ad/trial", {}); toast(`Bepul sinov boshlandi: ${m.trial.days} kun`); refresh(); }) }, a ? "Bepul boshlash" : "Avval matnni saqlang")),
        Object.entries(m.plans).map(([k, p]) => { const save = Math.round((1 - p.price / p.days / week) * 100); return el(`section.card.adplan${k === "month" ? ".best" : ""}`, {}, el("div.row.between", {}, el("h3", {}, PERIOD[k]), k === "month" && el("span.badge.ok", {}, "Ko‘p tanlanadi")),
          el("p.price.big", {}, som(p.price)), el("p.small.muted", {}, `${som(Math.round(p.price / p.days))} kuniga${save > 0 ? ` · ${save}% tejaysiz` : ""}`), el("div.stack", { style: "gap:6px" }, a ? pay(k) : el("p.small.muted", {}, "Avval matnni saqlang"))); })),
      el("p.small.muted", {}, "Obuna o‘zi yangilanmaydi: muddat tugashidan 3 kun oldin emailga eslatma keladi. To‘langan kunlar hech qachon yo‘qolmaydi — qolgan muddatga qo‘shiladi."));

    const checks = [[place.point, "Manzil va xaritadagi nuqta", "Sozlamalar → Manzil va xarita"], [home.avatar, "Profil rasmi", "Sozlamalar → Profilingiz"], [["guide", "agency"].includes(place.type) ? place.licence_no : true, "Litsenziya yoki guvohnoma raqami", "Sozlamalar → Faoliyat"], [(a?.sites?.length ?? 0) + (a?.regions?.length ?? 0) > 0, "Qayerda chiqishi tanlangan", "pastdagi tanlov"]];
    return [
      statsBox,
      el("div.note", {}, "Gid, tur firma yoki usta sifatida sayyohlarga ko‘rining: obidalar yonida, katalogda va profilingizda. Dastlabki 14 kun bepul."),
      el("div.two", {}, state, card("Yaxshi ishlashi uchun", el("ul.checks", {}, checks.map(([ok, what, where]) => el(`li${ok ? ".done" : ""}`, {}, icon(ok ? "check" : "flag", 18), el("span", {}, what, !ok && el("span.small.muted", {}, ` — ${where}`))))))),
      el("div.two", {},
        card("Reklama matni", el("form.stack", { onsubmit: (e) => { e.preventDefault(); save(e); } },
          el("label", {}, "Sarlavha (70 belgigacha)", headline), el("label", {}, "Matn (400 belgigacha, o‘zbekcha)", text),
          el("div.stack", { style: "gap:6px" }, el("span.small.muted", {}, "Qaysi obidalar sahifasida chiqsin"), where),
          el("div.stack", { style: "gap:6px" }, el("span.small.muted", {}, "Qaysi viloyatlarda chiqsin"), areas),
          el("p.small.muted", {}, cfg.ai ? "Saqlaganda matn 9 tilga tarjima qilinadi." : "AI ulanmagan: sayyohlar matnni o‘zbekcha ko‘radi."),
          el("div", {}, el("button.primary", { type: "submit" }, a ? "Saqlash" : "Reklamani yaratish")))),
        el("section.stack", { style: "gap:10px" }, el("h2", {}, "Sayyohlar shunday ko‘radi"), preview)),
      prices,
    ];
  });
}

// ---- profile numbers ------------------------------------------------------------------------------------
let statDays = 30;
/** Views, contacts and bookings of the profile, against the period before, with a bar for each day. */
export function profileStats() {
  return loading(async (refresh) => {
    const st = await api(`/api/host/stats?days=${statDays}`), n = st.now, b = st.before;
    const diff = (x, y) => (y ? `${x >= y ? "+" : "−"}${Math.abs(Math.round((x / y - 1) * 100))}% oldingi davrga` : x ? "yangi" : "");
    const rate = (x, y) => (y && x <= y ? `${Math.round((x / y) * 1000) / 10}%` : "—");
    const top = Math.max(1, ...st.series.map((d) => d.views));
    return [card("Profilingiz statistikasi",
      el("div.chips", { role: "group", "aria-label": "Davr" }, [7, 30, 90, 365].map((d) => el("button", { type: "button", "aria-pressed": String(d === st.days), onclick: () => { statDays = d; refresh(); } }, d === 365 ? "1 yil" : `${d} kun`))),
      el("div.tiles.three", {}, [["Profilni ko‘rganlar", n.views, diff(n.views, b.views)], ["Bog‘langanlar", n.contacts, `${n.reveals} aloqa ochildi, ${n.leads} xabar · ${rate(n.contacts, n.views)}`], ["Xizmatdan foydalanganlar", n.bookings, `${n.guests} mehmon · ko‘rishdan ${rate(n.bookings, n.views)}`], ["Reklama ko‘rsatildi", n.ad_shown, `${n.ad_clicks} bosish`], ["Javob berilgan xabarlar", `${n.answered} / ${n.leads}`], ["Daromad (bron)", som(n.earned)]].map(([k, v, sub]) => el("div.card.tile", {}, el("b", {}, String(v)), el("span.muted", {}, k), sub && el("span.small.muted", {}, sub)))),
      st.days <= 90 && n.views > 0 && el("div.bars", { role: "img", "aria-label": `Kunlik ko‘rishlar: jami ${n.views}` }, st.series.map((d) => el("span", { title: `${d.day}: ${d.views} ko‘rish, ${d.contacts} bog‘lanish, ${d.bookings} bron`, style: `height:${Math.max(2, (d.views / top) * 100)}%` }, d.contacts > 0 && el("i", { style: `height:${Math.min(100, (d.contacts / Math.max(1, d.views)) * 100)}%` })))),
      el("p.small.muted", {}, "Har bir tashrifchi yarim soatda bir marta sanaladi. «Bog‘langanlar» — aloqa ma’lumotlarini ochgan yoki xabar yozganlar. «Foydalanganlar» — to‘langan bronlar."))];
  });
}

// ---- place and work, in the settings ------------------------------------------------------------------
export function placeEditor({ cfg }) {
  return loading(async (refresh) => {
    const p = await api("/api/host/place");
    let point = p.point ? [p.point.lat, p.point.lng] : null;
    const address = el("input", { maxlength: 200, value: p.address ?? "", placeholder: "Masalan: Samarqand, Registon ko‘chasi 12", autocomplete: "street-address" });
    const region = el("select", { "aria-label": "Viloyat" }, el("option", { value: "" }, "Viloyatni tanlang"), Object.keys(cfg.regions).map((k) => el("option", { value: k, selected: k === p.region }, cfg.regions[k])));
    const exact = el("input", { type: "checkbox", checked: p.exact_public, disabled: !p.office });
    const status = el("p.small.muted", { role: "status" });
    const show = () => { status.textContent = point ? `Nuqta: ${point[0].toFixed(5)}, ${point[1].toFixed(5)}` : "Xaritada bosib nuqtani belgilang"; };
    const map = slippyMap({ center: point ?? CENTER[p.region] ?? CENTER.toshkent, zoom: point ? 16 : 12, markers: point ? [{ point, kind: "pin" }] : [], pick: (x) => { point = x; show(); }, words: WORDS, label: "Manzilingiz", height: 320 });
    region.onchange = () => { if (!point && CENTER[region.value]) map.moveTo(CENTER[region.value], 12); };
    const found = el("div.stack.results", { style: "gap:6px" });
    const search = act(async () => {
      const list = await api(`/api/geo?q=${encodeURIComponent(address.value)}&lang=uz`);
      found.replaceChildren(...(list.length ? list.map((x) => el("button.ghost.mini.text", { type: "button", onclick: () => { point = [x.lat, x.lng]; map.moveTo(point, 17); show(); found.replaceChildren(); } }, icon("pin", 16), x.name)) : [el("p.small.muted", {}, "Topilmadi. Xaritada o‘zingiz belgilang.")]));
    });
    const locate = el("button", { type: "button", onclick: () => navigator.geolocation?.getCurrentPosition((g) => { point = [Math.round(g.coords.latitude * 1e5) / 1e5, Math.round(g.coords.longitude * 1e5) / 1e5]; map.moveTo(point, 17); show(); }, () => toast("Joylashuvga ruxsat berilmadi", true), { enableHighAccuracy: true, timeout: 15000 }) }, icon("pin", 18), "Hozirgi joyim");
    show();
    return [el("form.stack", { onsubmit: act(async (e) => { e.preventDefault(); const r = await api("/api/host/place", { address: address.value.trim() || null, region: region.value || null, point: point && { lat: point[0], lng: point[1] }, exact_public: exact.checked }); toast(r.exact_public ? "Saqlandi: aniq manzil ko‘rinadi" : "Saqlandi: sayyohlar taxminiy hududni ko‘radi"); refresh(); }) },
      el("div.fields", {}, el("label", {}, "Manzil", el("div.compose", {}, address, el("button", { type: "button", onclick: search }, icon("search", 18), "Topish"))), el("label", {}, "Viloyat", region)), found,
      map, el("div.row.between", {}, status, el("div.row", {}, locate, point && el("button.ghost", { type: "button", onclick: () => { point = null; map.clear(); show(); } }, "Nuqtani olib tashlash"))),
      el("label.check", {}, exact, el("span", {}, "Sayyohlar aniq manzil va nuqtani ko‘rsin", el("span.small.muted", {}, p.office ? " — ofis yoki uchrashuv joyi uchun." : " — faqat gid, tur firma va turizm biznesi uchun. Uyingiz manzili faqat bron qilgan mehmonga ko‘rinadi; boshqalar ~1 km hududni ko‘radi."))),
      el("div", {}, el("button.primary", { type: "submit" }, "Saqlash")))];
  });
}

const UNIT = { hour: "soatiga", day: "kuniga", person: "kishi boshiga", group: "guruh uchun", tour: "ekskursiya uchun" };
/** A photo made smaller on the phone before it is sent: the longest side at most 1600 px. */
async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => { throw new Error("Rasm ochilmadi"); }), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = el("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}

export function workEditor({ cfg, reload }) {
  return loading(async (refresh) => {
    const p = await api("/api/host/place");
    const type = el("select", { "aria-label": "Faoliyat turi" }, Object.keys(cfg.providerTypes).map((k) => el("option", { value: k, selected: k === p.type }, cfg.providerTypes[k].uz)));
    const licence = el("input", { maxlength: 40, value: p.licence_no ?? "", placeholder: "Gid guvohnomasi yoki firma litsenziyasi raqami" });
    const rate = el("input", { type: "number", min: 10000, max: 100000000, step: 1000, inputmode: "numeric", value: p.day_rate_uzs ?? "", placeholder: "Masalan 600000" });
    const year = el("input", { type: "number", min: 1950, max: new Date().getFullYear(), inputmode: "numeric", value: p.experience_since ?? "", placeholder: "Masalan 2012" });
    const sites = chips(cfg.sites.map((s) => [s.id, s.name.uz]), p.sites, "Qaysi obidalarda ishlaysiz"), regions = chips(Object.keys(cfg.regions).map((k) => [k, cfg.regions[k]]), p.regions, "Qaysi viloyatlarda ishlaysiz");
    // Services with prices.
    const rows = el("div.stack.servicerows", { style: "gap:8px" });
    const addRow = (x = { name: "", price_uzs: "", unit: "day" }) => {
      const r = el("div.servicerow", {}, el("input", { maxlength: 80, value: x.name, placeholder: "Xizmat nomi", "aria-label": "Xizmat nomi", "data-k": "name" }),
        el("input", { type: "number", min: 1000, step: 1000, inputmode: "numeric", value: x.price_uzs ?? "", placeholder: "Narx, so‘m", "aria-label": "Narx, so‘m", "data-k": "price" }),
        el("select", { "aria-label": "Birlik", "data-k": "unit" }, Object.entries(UNIT).map(([k, v]) => el("option", { value: k, selected: k === x.unit }, v))),
        el("button.ghost.iconbtn", { type: "button", "aria-label": "Olib tashlash", onclick: () => r.remove() }, "×"));
      rows.append(r);
    };
    (p.services.length ? p.services : [undefined]).forEach((x) => addRow(x));
    const services = () => [...rows.children].map((r) => ({ name: r.querySelector("[data-k=name]").value.trim(), price_uzs: r.querySelector("[data-k=price]").value ? Number(r.querySelector("[data-k=price]").value) : null, unit: r.querySelector("[data-k=unit]").value })).filter((x) => x.name);
    // Contacts a provider publishes; shown to travellers only while advertising, after a tap.
    const phone = el("input", { type: "tel", maxlength: 20, value: p.phone ?? "", placeholder: "+998 90 123 45 67", autocomplete: "tel" });
    const telegram = el("input", { maxlength: 40, value: p.telegram ?? "", placeholder: "@username" });
    const website = el("input", { type: "url", maxlength: 200, value: p.website ?? "", placeholder: "https://…" });
    const open = el("input", { type: "checkbox", checked: p.contacts_public });
    // Photos of the work.
    const pics = el("div.gallery.profile.edit", {}, p.photos.map((f) => el("figure", {}, el("img", { src: `/photos/${f}`, alt: "" }), el("button.ghost.mini", { type: "button", onclick: act(async () => { if (!(await ask("Rasm o‘chirilsinmi?", "O‘chirish", "Bekor qilish"))) return; await api("/api/host/photos/remove", { file: f }); refresh(); }) }, "O‘chirish"))));
    const upload = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, "aria-label": "Rasm qo‘shish", onchange: act(async () => {
      for (const f of [...upload.files].slice(0, 8 - p.photos.length)) await api("/api/host/photos", { data: await shrink(f) });
      toast("Rasmlar qo‘shildi");
      refresh();
    }) });
    const submit = act(async (e) => {
      e.preventDefault();
      await api("/api/host/work", { type: type.value, licence_no: licence.value.trim() || null, day_rate_uzs: rate.value ? Number(rate.value) : null, experience_since: year.value ? Number(year.value) : null, sites: sites.value(), regions: regions.value(), services: services(),
        phone: phone.value.trim() || null, telegram: telegram.value.trim() || null, website: website.value.trim() || null, contacts_public: open.checked });
      toast("Saqlandi");
      await reload?.();
      refresh();
    });
    return [el("form.stack", { onsubmit: submit },
      el("div.fields", {}, el("label", {}, "Faoliyat turi", type), el("label", {}, "Qaysi yildan beri ishlaysiz", year)),
      el("div.fields", {}, el("label", {}, "Litsenziya yoki guvohnoma raqami", licence), el("label", {}, "Kunlik narx, so‘mdan (ixtiyoriy)", rate)),
      p.licence_no && el(`p.small${p.licence_checked ? ".deal" : ".muted"}`, {}, p.licence_checked ? "✓ Ma’muriyat tekshirgan: sayyohlarga «Litsenziya tekshirilgan» belgisi ko‘rinadi." : "Tekshiruvda. Ma’muriyat raqamni rasmiy ro‘yxat bilan solishtiradi."),
      el("fieldset.stack", { style: "gap:8px" }, el("legend", {}, "Xizmatlar va narxlar (10 tagacha)"), rows, el("div", {}, el("button.ghost.mini", { type: "button", onclick: () => rows.children.length < 10 ? addRow() : toast("Ko‘pi bilan 10 ta", true) }, "+ Xizmat qo‘shish"))),
      el("div.stack", { style: "gap:6px" }, el("span.small.muted", {}, "Qaysi obidalarda ishlaysiz"), sites),
      el("div.stack", { style: "gap:6px" }, el("span.small.muted", {}, "Qaysi viloyatlarda ishlaysiz"), regions),
      el("fieldset.stack", { style: "gap:8px" }, el("legend", {}, "Aloqa ma’lumotlari"),
        el("div.fields", {}, el("label", {}, "Telefon", phone), el("label", {}, "Telegram", telegram)), el("label", {}, "Sayt", website),
        el("label.check", {}, open, el("span", {}, "Sayyohlarga ko‘rsatilsin", el("span.small.muted", {}, " — faqat reklamangiz faol bo‘lganda, «Aloqa ma’lumotlari» tugmasi bosilganda. Har bir ochilish statistikaga yoziladi. Pulni baribir platforma orqali olish xavfsizroq.")))),
      el("div", {}, el("button.primary", { type: "submit" }, "Saqlash"))),
      el("section.stack", { style: "gap:10px;margin-block-start:18px" }, el("h3", {}, `Rasmlar (${p.photos.length}/8)`), el("p.small.muted", {}, "Ishingiz, ofisingiz yoki sayohatlaringizdan. Yuz va hujjatlar ko‘rinmasin."), p.photos.length > 0 && pics, p.photos.length < 8 && el("label", {}, "Rasm qo‘shish", upload))];
  });
}

// ---- requests from advertisements, in the inbox ----------------------------------------------------
export async function leadsSection({ cfg, draw, speak }) {
  const list = await api("/api/host/leads");
  if (!list.length) return null;
  const open = list.filter((x) => !x.answered_at), site = (id) => cfg.sites.find((s) => s.id === id)?.name.uz;
  const item = (q) => el("article.card.qa", {}, el("div.row.between", {}, el("b", {}, q.name), el("span.small.muted", {}, [cfg.langNames[q.lang], q.date, q.guests && `${q.guests} kishi`, q.site_id && site(q.site_id)].filter(Boolean).join(" · "))),
    el("p", { dir: "auto" }, q.translated), q.translated !== q.text && el("p.small.muted", { dir: "auto", lang: q.lang }, q.text),
    q.flags?.length > 0 && el("p.note.warn", {}, "Xabarda telefon, havola yoki to‘lov haqida gap bor edi: ular yashirildi."),
    q.answered_at ? el("p.small.deal", {}, "Javob berilgan: ", q.answer) : (() => {
      const text = el("textarea", { required: true, maxlength: 1000, rows: 2, "aria-label": `${q.name}ga javob`, dataset: { keep: q.id } });
      return el("form.stack", { style: "gap:8px", onsubmit: act(async (e) => { e.preventDefault(); await api(`/api/host/leads/${q.id}`, { text: text.value }); toast("Javob sayyohga yuborildi"); draw(); }) }, text,
        el("div.row", {}, el("button.primary", { type: "submit" }, "Javob yuborish"), el("button", { type: "button", onclick: () => speak(q.translated) }, "Eshitish")));
    })());
  return el("section.stack", { style: "gap:12px" }, el("h2", {}, `Reklamadan so‘rovlar${open.length ? ` (${open.length} javobsiz)` : ""}`), el("div.grid.wide", {}, list.slice(0, 30).map(item)));
}
