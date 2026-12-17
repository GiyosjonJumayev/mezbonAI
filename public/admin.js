// Administration: the operations tab of the console (refunds, reports, payouts, codes, partners, audit) and the sign-in door.
// The session is an HttpOnly cookie that ends after eight hours. dashboard.js is the page's entry point.
import { PAY_NAME, act, api, ask, copy, el, som, toast, dateFmt } from "/common.js";
import { icon } from "/art.js";
import { themePicker } from "/pwa.js";
import { secretField } from "/signin.js";

const app = document.getElementById("app"), prefs = document.getElementById("prefs");
const page = (...kids) => app.replaceChildren(el("div.wrap", {}, ...kids));
const when = (iso) => dateFmt("uz", { timeZone: "Asia/Tashkent", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const theme = themePicker({ theme: "Mavzu", auto: "Avtomatik", light: "Yorug‘", dark: "Qorong‘i" });
const KIND = { plan: "Tarif", trip: "Sayohat", boost: "Reklama" };
const PROVIDER = { ...PAY_NAME, octo: "Octo", uzum: "Uzum", click: "Click", test: "Sinov", credit: "Hisobdan", reseller: "Sotuv hamkori" };
const PAY_STATUS = { created: ["Kutilmoqda", ".warn"], paid: ["To‘langan", ".ok"], cancelled: ["Bekor", ""], failed: ["Xato", ".bad"], refund_due: ["Qaytarish kerak", ".bad"], refunded: ["Qaytarilgan", ""] };
const REASON = { scam: "Firibgarlik: platformadan tashqarida to‘lov", unsafe: "Xavfli yoki noqonuniy", false: "Noto‘g‘ri ma’lumot", offensive: "Haqoratli", other: "Boshqa" };
const FLAG = { card: "karta", account: "hisob raqami", phone: "telefon", email: "email", link: "havola", handle: "@nik", offsite: "tashqarida to‘lov", report: "shikoyat" };
/** The dashboard sets these: what to redraw after a change, and what to open after signing in. */
export const hooks = { refresh: async () => {}, boot: async () => {} };
export const ACTION = { host_auto_verified: "Avtomatik tasdiqlandi", auto_verify_on: "Avtomatik tasdiqlash yoqildi", auto_verify_off: "Avtomatik tasdiqlash o‘chirildi", category_added: "Yo‘nalish qo‘shildi", category_changed: "Yo‘nalish o‘zgardi", category_removed: "Yo‘nalish o‘chirildi", bank_changed: "Bank hisobi o‘zgardi", bank_removed: "Bank hisobi o‘chirildi", phone_changed: "Telefon o‘zgardi", email_removed: "Email olib tashlandi", reauthenticated: "Qayta tasdiqladi", payment_paid: "To‘lov keldi", refund_due: "Qaytarish navbatga qo‘yildi", refunded: "Pul qaytarildi", payout: "O‘tkazma yozildi", host_verified: "Mezbon tekshirildi", host_unverified: "Tekshiruv bekor qilindi", host_suspended: "Mezbon to‘xtatildi", host_restored: "Mezbon tiklandi", listing_blocked: "Taklif to‘xtatildi", listing_unblocked: "Taklif ochildi", report_resolved: "Shikoyat yopildi", recovery_link: "Tiklash havolasi", key_rotated: "Kalit almashtirildi", passkey_added: "Passkey qo‘shildi", passkey_removed: "Passkey o‘chirildi", calendar_link: "Taqvim havolasi", email_confirmed: "Email tasdiqlandi", anonymized: "Shaxsiy ma’lumot o‘chirildi", letter_verified: "Niyat xati tasdiqlandi", letter_joined: "Hamkor qo‘shildi", letter_rejected: "Niyat xati rad etildi", letter_signed: "Niyat xati qaytarildi", letter_withdrawn: "Niyat xati qaytarib olindi" };
const table = (label, head, rows) => el("div.scroll.tall", { tabindex: 0, role: "region", "aria-label": label }, el("table", {}, el("thead", {}, el("tr", {}, head.map((h) => el("th", { scope: "col" }, h)))), el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c) => el("td", {}, c)))))));
const card = (title, ...kids) => el("section.card", {}, el("h2", {}, title), ...kids);
export const explain = (e) => { if (e.status === 401) login(); return e.message; };
const run = (fn) => act(fn, explain);

export async function login() {
  const { twoStep } = await api("/api/admin/door");
  prefs.replaceChildren(theme);
  const key = el("input", { type: "password", id: "admin-key", required: true, autocomplete: "current-password", maxlength: 200, spellcheck: "false", autocapitalize: "off" });
  const code = el("input.code", { id: "admin-code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, pattern: "[0-9]{6}", required: twoStep, "aria-describedby": "admin-code-hint",
    oninput: () => { code.value = code.value.replace(/\D/g, "").slice(0, 6); } });
  const msg = el("p.formerr", { role: "alert", hidden: true });
  const fail = (text) => { msg.textContent = text; msg.hidden = !text; };
  const btn = el("button.primary.wide", { type: "submit" }, icon("key", 20), "Kirish");
  const form = el("form.stack.card.admindoor", { noValidate: true, onsubmit: async (e) => {
    e.preventDefault(); fail("");
    if (!key.value) { fail("Ma’muriyat kalitini kiriting."); key.focus(); return; }
    if (twoStep && !/^\d{6}$/.test(code.value)) { fail("Ilovadagi 6 xonali kodni kiriting."); code.focus(); return; }
    btn.disabled = true; btn.setAttribute("aria-busy", "true");
    try { await api("/api/admin/login", { key: key.value, code: code.value }); key.value = ""; await hooks.boot(); }
    catch (err) {
      fail(err.status === 429 ? "Urinishlar juda ko‘p. Xavfsizlik uchun kirish 15 daqiqaga to‘xtatildi." : err.status === 401 || err.status === 403 ? (twoStep ? "Kalit yoki kod noto‘g‘ri. Kod har 30 soniyada yangilanadi." : "Kalit noto‘g‘ri.") : explain(err));
      (twoStep && key.value ? code : key).select();
    } finally { btn.disabled = false; btn.removeAttribute("aria-busy"); }
  } },
    el("div.row", { style: "gap:12px" }, el("span.doormark", { "aria-hidden": "true" }, icon("shield", 26)), el("div.stack", { style: "gap:2px" }, el("h1", {}, "Ma’muriyat"), el("p.small.muted", {}, "Faqat platforma ma’murlari uchun. Har bir amal o‘chirib bo‘lmaydigan jurnalga yoziladi."))),
    el("label", { for: "admin-key" }, "Ma’muriyat kaliti"), secretField(key, { show: "Kalitni ko‘rsatish", hide: "Kalitni yashirish", capsOn: "Caps Lock yoqilgan" }),
    twoStep && [el("label", { for: "admin-code" }, "Ilovadagi kod"), code, el("p.small.muted", { id: "admin-code-hint" }, "Google Authenticator yoki shunga o‘xshash ilovadagi 6 xonali kod.")],
    msg, btn,
    el("p.small.muted", {}, "Kalit serverdagi ADMIN_KEY sozlamasida turadi. Sessiya 8 soatdan keyin yopiladi."),
    el("p.small", {}, el("a", { href: "/" }, "← Saytga qaytish")));
  page(form);
  key.focus();
}

let q = "";
export const setQuery = (v) => { q = v; };
const post = (path, body = {}) => api(`/api/admin/${path}`, body);

export async function hosts(box) {
  const rows = await api(`/api/admin/hosts?q=${encodeURIComponent(q)}`);
  const change = (text, path, body, yes) => run(async () => { if (text && !(await ask(text, yes, "Yo‘q"))) return; await post(path, body); await hooks.refresh(); });
  box.replaceChildren(rows.length ? table("Mezbonlar", ["Mezbon", "Holati", "Takliflar", "To‘lashga tayyor", "Amallar"], rows.map((h) => [
    el("div", {}, el("b", {}, h.name), el("div.small.muted", {}, h.id, h.demo && " · namuna", h.certificates && ` · sertifikat: ${h.certificates}`)),
    el("div.row", {}, h.verified_at && el("span.badge.ok", {}, "Tekshirilgan"), h.suspended_at && el("span.badge.bad", {}, "To‘xtatilgan"), !h.verified_at && !h.suspended_at && el("span.badge", {}, "Yangi")),
    String(h.listings), som(h.balance.available),
    el("div.row", {},
      el("button.mini.text", { onclick: change(h.verified_at ? "Tekshirilgan belgisi olib tashlansinmi?" : `${h.name}: hujjatlarni ko‘rib, tasdiqlaysizmi?`, `hosts/${h.id}/verify`, { on: !h.verified_at }, h.verified_at ? "Olib tashlash" : "Tasdiqlash") }, h.verified_at ? "Belgini olish" : "Tekshirildi"),
      h.balance.available > 0 && el("button.mini.text", { onclick: () => payout(h) }, "O‘tkazma"),
      el("button.mini.text", { onclick: run(async () => { if (!(await ask(`${h.name} shaxsini tekshirdingizmi? Havola 15 daqiqa va bir marta ishlaydi.`, "Havola yaratish", "Yo‘q"))) return; const { url } = await post(`hosts/${h.id}/recovery`); toast((await copy(url)) ? "Tiklash havolasi nusxalandi" : url); }) }, "Tiklash havolasi"),
      el("button.mini.text" + (h.suspended_at ? "" : ".danger"), { onclick: change(h.suspended_at ? "Mezbon qayta tiklansinmi?" : `${h.name} to‘xtatilsinmi? Takliflari sotuvdan olinadi, bronlari saqlanadi.`, `hosts/${h.id}/suspend`, { on: !h.suspended_at }, h.suspended_at ? "Tiklash" : "To‘xtatish") }, h.suspended_at ? "Tiklash" : "To‘xtatish")),
  ])) : el("p.muted", {}, "Topilmadi."));
}

function payout(h) {
  const amount = el("input", { type: "number", min: 1, max: h.balance.available, value: h.balance.available, required: true, inputmode: "numeric" }), ref = el("input", { maxlength: 80, required: true, placeholder: "Bank hujjati raqami" });
  const d = el("dialog", { "aria-label": "O‘tkazma" }, el("form.stack", { onsubmit: (e) => { e.preventDefault(); save({ currentTarget: e.submitter }); } }, el("h2", {}, `${h.name}: o‘tkazma`), el("p", {}, "Avval pulni bank orqali o‘tkazing. Bu yerda faqat yozib qo‘yiladi, server pul yubormaydi."), el("label", {}, "Summa, so‘m", amount), el("label", {}, "Bank to‘lov raqami", ref), el("div.row", {}, el("button", { type: "button", onclick: () => d.close() }, "Yopish"), el("button.primary", { type: "submit" }, "Yozib qo‘yish"))));
  const save = run(async () => { await post(`hosts/${h.id}/payout`, { amount: Number(amount.value), reference: ref.value }); d.close(); toast("Yozildi"); await hooks.refresh(); });
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}

/** Refunds, reports, flagged messages, payouts, codes, partners and the audit trail, drawn into `box`. */
export async function operations(root) {
  const a = await api("/api/admin");
  sample ??= !a.methods.some((m) => m !== "test"); // a demonstration starts with its sample data
  const c = a.counts, box = el("div"), ilinks = el("div", {}, el("p.muted", { role: "status" }, "Yuklanmoqda…")), olinks = el("div", {}, el("p.muted", { role: "status" }, "Yuklanmoqda…")), letters = el("div", {}, el("p.muted", { role: "status" }, "Yuklanmoqda…")), sellers = el("div", {}, el("p.muted", { role: "status" }, "Yuklanmoqda…")), codes = el("div", {}, el("p.muted", { role: "status" }, "Yuklanmoqda…")), payouts = el("div", {}, el("p.muted", { role: "status" }, "Yuklanmoqda…")), numbers = el("div", {}, el("p.muted", { role: "status" }, "Yuklanmoqda…")),  search = el("input", { type: "search", value: q, placeholder: "Ism yoki ID", "aria-label": "Mezbon qidirish" });
  const pay = (p) => el("span.badge" + (PAY_STATUS[p.status]?.[1] ?? ""), {}, PAY_STATUS[p.status]?.[0] ?? p.status);
  root.replaceChildren(el("div.stack.ops", {},
    el("div.tiles", {}, [["Mezbonlar", c.hosts], ["Sotuvdagi takliflar", c.listings], ["Javob kutayotgan bronlar", c.waiting], ["Tasdiqlangan bronlar", c.confirmed], ["Qabul qilingan pul", som(c.received)]].map(([k, v]) => el("div.card.tile", {}, el("b", {}, String(v)), el("span.muted", {}, k)))),
    el("div.note" + (a.methods.some((m) => m !== "test") ? ".ok" : ".warn"), {}, a.methods.some((m) => m !== "test") ? `Ulangan to‘lovlar: ${a.methods.map((m) => PROVIDER[m]).join(", ")}` : "Haqiqiy to‘lov hali ulanmagan: Octo, Click yoki Payme shartnomasi va kalitlari kerak. Tekshirish: npm run doctor"),
    a.refunds.length > 0 && card(`Qaytarilishi kerak bo‘lgan pul (${a.refunds.length})`, el("p.small.muted", {}, "Payme pulini uning kabinetida qaytaring: tizim buni o‘zi biladi. Octo va Click avtomatik qaytaradi, bo‘lmasa shu yerdan takrorlang."),
      table("Qaytarishlar", ["To‘lov", "Summa", "Sabab", "Urinish", "Amallar"], a.refunds.map((r) => [el("div", {}, PROVIDER[r.provider], el("div.small.muted", {}, r.payment_id)), el("div", {}, som(r.amount_uzs), r.amount_uzs < r.payment_uzs && el("div.small.muted", {}, `${som(r.payment_uzs)} dan`)), r.note ?? "", String(r.attempts), el("div.row", {}, r.provider !== "payme" && el("button.mini.text", { onclick: run(async () => { await post(`refunds/${r.id}/retry`); await hooks.refresh(); }) }, "Takrorlash"), el("button.mini.text", { onclick: run(async () => { if (!(await ask("Pul to‘lov kabinetida haqiqatan qaytarildimi? Buni bekor qilib bo‘lmaydi.", "Ha, qaytarildi", "Yo‘q"))) return; await post(`refunds/${r.id}/done`); await hooks.refresh(); }) }, "Qaytarildi"))]))),
    a.reports.length > 0 && card(`Shikoyatlar (${a.reports.length})`, table("Shikoyatlar", ["Taklif", "Sabab", "Izoh", "Vaqt", "Amallar"], a.reports.map((r) => [el("div", {}, el("a", { href: `/?l=${r.listing_id}`, target: "_blank", rel: "noopener" }, r.title), el("div.small.muted", {}, r.host)), el("div", {}, el("span.badge" + (r.reason === "scam" ? ".bad" : ""), {}, REASON[r.reason]), r.reporter && r.reporter !== "visitor" && el("div.small.muted", {}, r.reporter === "guest" ? "mehmon xabar berdi" : "mezbon xabar berdi")), el("div", {}, r.details ?? "", r.messages?.length > 0 && el("details", {}, el("summary", {}, `Yozishma (${r.messages.length})`), el("ul.plain.small", {}, r.messages.map((m) => el("li", { dir: "auto" }, el("b", {}, m.sender === "host" ? "Mezbon: " : "Mehmon: "), m.text))))), when(r.created_at),
      el("div.row", {}, el("button.mini.text.danger", { onclick: run(async () => { const on = r.status !== "blocked"; if (!(await ask(on ? "Taklif sotuvdan olinsinmi?" : "Taklif qayta ochilsinmi?", "Ha", "Yo‘q"))) return; await post(`listings/${r.listing_id}/block`, { on }); await hooks.refresh(); }) }, r.status === "blocked" ? "Ochish" : "To‘xtatish"), el("button.mini.text", { onclick: run(async () => { await post(`reports/${r.id}/resolve`); await hooks.refresh(); }) }, "Yopish"))]))),
    a.flagged?.length > 0 && card(`Shubhali xabarlar, 30 kun (${a.flagged.length})`, el("p.small.muted", {}, "Karta, hisob raqami, havola yoki platformadan tashqarida to‘lov so‘rovi topilib yashirilgan xabarlar. Takrorlansa, mezbonni to‘xtating."),
      table("Shubhali xabarlar", ["Vaqt", "Mezbon", "Kim yozdi", "Topildi", "Matn"], a.flagged.map((m) => [when(m.created_at), m.host, m.sender === "host" ? "mezbon" : "mehmon", el("div.row", {}, m.flags.map((f) => el("span.badge.warn", {}, FLAG[f] ?? f))), el("span.small", { dir: "auto" }, m.text)]))),
    card("Mezbonlarga to‘lov", payouts),
    card("Promo kodlar", codes),
    card("Sotuv hamkorlari (OCTO API)", sellers),
    card("Niyat xatlari", letters),
    card("Investor ko‘rsatkichlari", numbers),
    card("Turizm qo‘mitasi va hududlar uchun havolalar", olinks),
    card("Investor havolalari", ilinks),
    card("Mezbonlar", el("form.compose", { role: "search", onsubmit: (e) => { e.preventDefault(); q = search.value.trim(); hosts(box).catch((x) => toast(explain(x), true)); } }, search, el("button", { type: "submit" }, icon("search", 20), "Qidirish")), box),
    card("So‘nggi to‘lovlar", a.payments.length ? table("To‘lovlar", ["Vaqt", "Turi", "Usul", "Summa", "Holati", "Izoh"], a.payments.map((p) => [when(p.created_at), KIND[p.kind] ?? "Bron", PROVIDER[p.provider], som(p.amount_uzs), pay(p), p.note ?? ""])) : el("p.muted", {}, "Hali to‘lov yo‘q.")),
    card("Amallar jurnali", a.audit.length ? table("Jurnal", ["Vaqt", "Kim", "Amal", "Obyekt"], a.audit.map((x) => [when(x.at), x.actor === "system" ? "tizim" : x.actor === "admin" ? "ma’mur" : x.actor, ACTION[x.action] ?? x.action, x.target])) : el("p.muted", {}, "Hali yozuv yo‘q."))));
  await Promise.all([hosts(box), investor(numbers), investorLinks(ilinks), observerLinks(olinks), letterList(letters), sellerList(sellers), promoList(codes), payoutList(payouts)]);
}

// ---- payouts ----------------------------------------------------------------------------------------
/** What each maker is owed, as a list the bank imports; recorded in one step once the bank carried it out. */
const HELD = { unverified: "tekshirilmagan", suspended: "to‘xtatilgan", bank_hold: "bank hisobi yangi, 72 soat" };
async function payoutList(box) {
  const { list, held } = await api("/api/admin/payouts"), again = () => payoutList(box).catch((x) => toast(explain(x), true));
  const ready = list.filter((x) => x.account), missing = list.filter((x) => !x.account), total = ready.reduce((s, x) => s + x.amount_uzs, 0);
  const csv = () => {
    const rows = [["hisob_raqami", "mfo", "oluvchi", "summa_som", "izoh"], ...ready.map((x) => [x.account, x.mfo, x.holder ?? x.name, x.amount_uzs, `SilkRoad ${x.id}`])];
    const a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\r\n")], { type: "text/csv" })), download: `silkroad-tolov-${new Date().toISOString().slice(0, 10)}.csv` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const ref = el("input", { maxlength: 80, required: true, "aria-label": "Bank hujjati raqami", placeholder: "Bank hujjati raqami" });
  const done = run(async () => { if (!(await ask(`${ready.length} ta mezbonga jami ${som(total)} o‘tkazildi deb yozilsinmi? Faqat bank o‘tkazmani bajarganidan keyin.`, "Ha, o‘tkazildi", "Yo‘q"))) return; await api("/api/admin/payouts", { reference: ref.value, items: ready.map((x) => ({ id: x.id, amount_uzs: x.amount_uzs })) }); toast("Yozildi"); await again(); });
  box.replaceChildren(el("div.stack", { style: "gap:16px" },
    list.length ? [el("p.small.muted", {}, "Ro‘yxatni CSV qilib bankka yuklang. Bank o‘tkazgandan keyin hujjat raqamini yozib, bir bosishda belgilang. Sotuv hamkorlari puli kelmagan bo‘lsa, kutib turing."),
      table("To‘lovlar ro‘yxati", ["Mezbon", "Hisob", "Summa"], list.map((x) => [el("b", {}, x.name), x.account ? `${x.account} · ${x.mfo}` : el("span.badge.warn", {}, "Bank ma’lumoti yo‘q"), som(x.amount_uzs)])),
      missing.length > 0 && el("div.note.warn", {}, `${missing.length} ta mezbon bank hisobini kiritmagan: ular ro‘yxatga kirmaydi.`),
      held.length > 0 && el("div.note", {}, el("b", {}, `Kutayotgan to‘lovlar (${held.length}): `), held.map((x) => `${x.name} — ${som(x.amount_uzs)} (${HELD[x.why]})`).join("; ")),
      ready.length > 0 && el("div.row", {}, el("button", { onclick: csv }, `CSV yuklash (${ready.length}, ${som(total)})`)),
      ready.length > 0 && el("form.compose", { onsubmit: (e) => { e.preventDefault(); done({ currentTarget: e.submitter }); } }, ref, el("button.primary", { type: "submit" }, "O‘tkazildi deb belgilash"))]
      : el("div.stack", {}, el("p.muted", {}, "Hozir to‘lanadigan pul yo‘q."), held.length > 0 && el("div.note", {}, el("b", {}, `Kutayotgan to‘lovlar (${held.length}): `), held.map((x) => `${x.name} — ${som(x.amount_uzs)} (${HELD[x.why]})`).join("; ")))));
}

// ---- promo codes -----------------------------------------------------------------------------------
/** Codes for hotels, guides, bloggers and campaigns. The platform pays the discount; makers earn the same. */
async function promoList(box) {
  const { list, referral: ref } = await api("/api/admin/promos"), again = () => promoList(box).catch((x) => toast(explain(x), true));
  const code = el("input", { maxlength: 20, required: true, "aria-label": "Kod", placeholder: "KOD" }), pct = el("select", { "aria-label": "Chegirma" }, [5, 8, 10, 12, 15, 20].map((n) => el("option", { value: n, selected: n === 10 }, `${n}%`)));
  const uses = el("input", { type: "number", min: 1, inputmode: "numeric", "aria-label": "Necha marta", placeholder: "Cheksiz" }), until = el("input", { type: "date", "aria-label": "Muddati" }), note = el("input", { maxlength: 120, "aria-label": "Kim uchun", placeholder: "Kim uchun: mehmonxona, gid, blog" });
  const add = run(async () => { await api("/api/admin/promos", { code: code.value, pct: Number(pct.value), uses_max: uses.value ? Number(uses.value) : null, valid_until: until.value || null, note: note.value }); await again(); toast("Kod yaratildi"); });
  box.replaceChildren(el("div.stack", { style: "gap:16px" }, el("p.small.muted", {}, "Chegirma platforma ulushidan to‘lanadi va hech qachon undan oshmaydi: mezbon daromadi o‘zgarmaydi. Havola: /?promo=KOD"),
    el("form.fields", { onsubmit: (e) => { e.preventDefault(); add({ currentTarget: e.submitter }); } }, el("label", {}, "Kod", code), el("label", {}, "Chegirma", pct), el("label", {}, "Necha marta", uses), el("label", {}, "Muddati", until), el("label", {}, "Kim uchun", note), el("button", { type: "submit", style: "align-self:end" }, "Kod yaratish")),
    list.length ? table("Promo kodlar", ["Kod", "Chegirma", "Ishlatildi", "Aylanma", "Narxi", "Holati"], list.map((p) => [el("div", {}, el("b", {}, p.code), p.note && el("div.small.muted", {}, p.note)), `${p.pct}%`, `${p.sold}${p.uses_max ? ` / ${p.uses_max}` : ""}`, som(p.gross), som(p.cost),
      el("button.mini.text" + (p.active ? ".danger" : ""), { onclick: run(async () => { await post(`promos/${p.code}`, { active: !p.active }); await again(); }) }, p.active ? "O‘chirish" : "Yoqish")])) : el("p.muted", {}, "Hali kod yo‘q."),
    el("div.note", {}, `Do‘stga 10% dasturi: ${ref.codes} ta mehmon kod oldi, ${ref.friends} ta do‘st to‘ladi. Aylanma ${som(ref.gross)}, chegirma ${som(ref.cost)}.`)));
}

// ---- resellers ------------------------------------------------------------------------------------
/** Agencies, hotels and booking sites that sell through the OCTO standard. The key is shown once. */
async function sellerList(box) {
  const list = await api("/api/admin/resellers"), name = el("input", { maxlength: 80, required: true, "aria-label": "Hamkor nomi", placeholder: "Hamkor nomi" }), pct = el("select", { "aria-label": "Hamkor ulushi" }, [0, 5, 8, 10, 12, 15, 20, 25].map((n) => el("option", { value: n, selected: n === 10 }, `${n}%`)));
  const again = () => sellerList(box).catch((x) => toast(explain(x), true)), made = el("div");
  const add = run(async () => { const r = await api("/api/admin/resellers", { name: name.value, pct: Number(pct.value) }); name.value = ""; await again(); box.prepend(el("div.card.keycard", { role: "status" }, el("b", {}, `${r.name} uchun kalit (faqat hozir ko‘rinadi)`), el("code.secret", {}, r.key), el("p.small.muted", {}, `Manzil: ${location.origin}/octo · Sarlavha: Authorization: Bearer <kalit>`))); });
  box.replaceChildren(el("div.stack", { style: "gap:16px" }, made, el("p.small.muted", {}, "Hamkor faqat mezboni ruxsat bergan takliflarni sotadi. Ulush mehmon to‘lagan narxdan olinadi; hamkor qolganini oyma-oy to‘laydi. Pul kelmaguncha mezbonga uning ulushini o‘tkazmang."),
    el("form.compose", { onsubmit: (e) => { e.preventDefault(); add({ currentTarget: e.submitter }); } }, name, pct, el("button", { type: "submit" }, "Kalit yaratish")),
    list.length ? table("Sotuv hamkorlari", ["Hamkor", "Ulush", "Sotildi", "Shu oy to‘laydi", "Jami to‘laydi", "Holati"], list.map((r) => [el("b", {}, r.name), `${r.pct}%`, `${r.sold} · ${som(r.gross)}`, som(r.month), som(r.owed),
      el("button.mini.text" + (r.active ? ".danger" : ""), { onclick: run(async () => { if (r.active && !(await ask(`${r.name}: kalit o‘chirilsinmi? Sotuv darhol to‘xtaydi.`, "O‘chirish", "Yo‘q"))) return; await post(`resellers/${r.id}`, { active: !r.active }); await again(); }) }, r.active ? "O‘chirish" : "Yoqish")])) : el("p.muted", {}, "Hali hamkor yo‘q.")));
}

// ---- letters of intent ----------------------------------------------------------------------------
const LETTER = { signed: ["Qo‘ng‘iroq kutmoqda", ".warn"], verified: ["Tasdiqlangan", ".ok"], joined: ["Platformada", ".ok"], rejected: ["Rad etilgan", ""], withdrawn: ["Qaytarib olgan", ""] };
const WHO = { host: "Hunarmand", hotel: "Mehmonxona", guide: "Gid", operator: "Turoperator" };
async function letterList(box) {
  const { totals: t, list } = await api("/api/admin/partners"), set = (p, status, text) => run(async () => { if (text && !(await ask(text, "Ha", "Yo‘q"))) return; await post(`partners/${p.id}`, { status }); await letterList(box); });
  const share = (n) => (t.confirmed ? `${Math.round((n / t.confirmed) * 100)}%` : "—");
  box.replaceChildren(el("div.stack", { style: "gap:18px" }, el("p.small.muted", {}, "Faqat qo‘ng‘iroq qilib tasdiqlangan xatlar natija hisoblanadi. Imzolash sahifasi: ", el("a", { href: "/hamkor", target: "_blank", rel: "noopener" }, "/hamkor")),
    el("div.tiles.three", {}, [["Tasdiqlangan xat", t.confirmed, `${t.waiting} ta qo‘ng‘iroq kutmoqda`], ["Hunarmand / mehmonxona", `${t.hosts} / ${t.hotels}`, `${t.regions} ta hudud`], ["Haftasiga guruh", t.groups_week, t.price ? `narx medianasi ${som(t.price)}` : null], ["12% ga rozi", share(t.c12)], ["15% ga rozi", share(t.c15)], ["18% ga rozi", share(t.c18)]].map(([k, v, sub]) => el("div.card.tile", {}, el("b", {}, String(v)), el("span.muted", {}, k), sub && el("span.small.muted", {}, sub)))),
    list.length ? table("Niyat xatlari", ["Hamkor", "Taklif", "Komissiya", "Holati", "Amallar"], list.map((p) => [el("div", {}, el("b", {}, p.name), el("div.small.muted", {}, WHO[p.kind], " · ", p.region), p.phone && el("a", { href: `tel:${p.phone}` }, p.phone)), el("div", {}, p.offer, el("div.small.muted", {}, [p.price_uzs && som(p.price_uzs), p.groups_week && `haftasiga ${p.groups_week}`].filter(Boolean).join(" · "))), p.max_commission ? `${p.max_commission}%` : "keyin", el("span.badge" + LETTER[p.status][1], {}, LETTER[p.status][0]),
      p.status === "withdrawn" ? "" : el("div.row", {}, p.status === "signed" && el("button.mini.text", { onclick: set(p, "verified", `${p.name}: qo‘ng‘iroq qildingizmi va niyatini tasdiqladimi?`) }, "Tasdiqlash"), p.status === "verified" && el("button.mini.text", { onclick: set(p, "joined") }, "Platformada"), p.status !== "rejected" && el("button.mini.text.danger", { onclick: set(p, "rejected", "Xat rad etilsinmi?") }, "Rad etish"))])) : el("p.muted", {}, "Hali xat yo‘q.")));
}

// ---- provider profiles ------------------------------------------------------------------------------
const TYPE_UZ = { artisan: "Hunarmand", guesthouse: "Mehmon uyi", hotel: "Mehmonxona", operator: "Turizm biznesi", provider: "Tajriba tashkilotchisi", guide: "Gid", agency: "Tur firma" };
const AD_UZ = { live: "faol", paused: "to‘xtatilgan", expired: "tugagan", stopped: "ma’mur to‘xtatgan", draft: "qoralama" };
let profileDays = 30, profileType = "";
export async function profileNumbers(box) {
  const p = await api(`/api/admin/profiles?days=${profileDays}`), again = () => profileNumbers(box).catch((x) => toast(explain(x), true)), T = p.total;
  const pct = (a, b) => (b && a <= b ? `${Math.round((a / b) * 1000) / 10}%` : "—");
  const rows = p.rows.filter((r) => !profileType || r.type === profileType);
  const csv = () => {
    const head = ["id", "nomi", "turi", "viloyat", "namuna", "korishlar", "aloqa_ochildi", "xabarlar", "bronlar", "aylanma_som", "reklamaga_tolagan_som", "reklama"];
    const lines = [head, ...rows.map((r) => [r.id, `"${r.name.replace(/"/g, '""')}"`, r.type, r.region ?? "", r.demo ? 1 : 0, r.views, r.reveals, r.leads, r.bookings, r.gmv, r.ad_paid, r.ad ?? ""])];
    const a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + lines.map((x) => x.join(",")).join("\r\n")], { type: "text/csv" })), download: `silkroad-profillar-${profileDays}kun.csv` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  box.replaceChildren(el("div.stack", { style: "gap:16px" },
    el("div.row.between", {}, el("div.chips", { role: "group", "aria-label": "Davr" }, [7, 30, 90, 365].map((d) => el("button", { "aria-pressed": String(d === p.days), onclick: () => { profileDays = d; again(); } }, d === 365 ? "1 yil" : `${d} kun`))),
      el("div.row", {}, el("select", { "aria-label": "Turi", onchange: (e) => { profileType = e.currentTarget.value; again(); } }, el("option", { value: "" }, "Barcha turlar"), Object.entries(TYPE_UZ).map(([k, v]) => el("option", { value: k, selected: k === profileType }, v))), el("button", { onclick: csv }, "CSV yuklash"))),
    el("div.tiles.three", {}, [["Profillar", T.providers, `${T.advertising} tasi reklama qilmoqda`], ["Profil ko‘rishlar", T.views], ["Bog‘lanishlar", T.reveals + T.leads, `${T.reveals} aloqa ochildi, ${T.leads} xabar · ${pct(T.reveals + T.leads, T.views)}`], ["Bronlar", T.bookings, `ko‘rishdan ${pct(T.bookings, T.views)}`], ["Bron aylanmasi", som(T.gmv)], ["Reklamadan tushum", som(T.ad_paid)]].map(([k, v, sub]) => el("div.card.tile", {}, el("b", {}, String(v)), el("span.muted", {}, k), sub && el("span.small.muted", {}, sub)))),
    table("Turlar bo‘yicha", ["Turi", "Profillar", "Ko‘rish", "Bog‘lanish", "Bron"], p.byType.map((x) => [TYPE_UZ[x.type] ?? x.type, x.providers, x.views, x.contacts, x.bookings].map(String))),
    table("Profillar", ["Nomi", "Turi", "Ko‘rish", "Aloqa", "Xabar", "Bron", "Aylanma", "Reklama", "To‘lagan"], rows.map((r) => [el("div", {}, el("a", { href: `/?host=${r.id}`, target: "_blank", rel: "noopener" }, r.name), r.demo && el("span.badge", {}, "namuna"), r.licence && el("span.badge.ok", {}, "litsenziya")), TYPE_UZ[r.type] ?? r.type, String(r.views), String(r.reveals), String(r.leads), String(r.bookings), som(r.gmv), r.ad ? AD_UZ[r.ad] : "—", som(r.ad_paid)]))));
}

// ---- advertisements and licences -------------------------------------------------------------------
export async function adList(box) {
  const list = await api("/api/admin/ads"), again = () => adList(box).catch((x) => toast(explain(x), true));
  box.replaceChildren(list.length ? table("Reklamalar", ["Provayder", "Matn", "Holati", "30 kunda", "Litsenziya", "Amallar"], list.map((a) => [
    el("div", {}, el("a", { href: `/?host=${a.host_id}`, target: "_blank", rel: "noopener" }, a.name), el("div.small.muted", {}, TYPE_UZ[a.type] ?? a.type), a.demo && el("span.badge", {}, "namuna")),
    el("div", { style: "max-width:42ch" }, el("b", {}, a.headline), el("div.small", {}, a.text)),
    el("div", {}, AD_UZ[a.status] ?? a.status, a.until && el("div.small.muted", {}, `${dateFmt("uz", { dateStyle: "long" }).format(new Date(a.until))} gacha`), a.stop_reason && el("div.small.bad", {}, a.stop_reason)),
    `${a.shown} ko‘rsatish, ${a.leads} xabar`,
    a.licence_no ? el("div", {}, a.licence_no, el("button.mini", { onclick: run(async () => { await post(`hosts/${a.host_id}/licence`, { ok: !a.licence_checked_at }); again(); }) }, a.licence_checked_at ? "Belgini olish" : "Tekshirildi")) : "—",
    a.stopped_at ? el("button.mini", { onclick: run(async () => { await post(`ads/${a.id}/stop`, { reason: "" }); toast("Reklama qayta ochildi"); again(); }) }, "Qayta ochish")
      : el("button.mini.danger", { onclick: run(async () => { const why = prompt("To‘xtatish sababi (provayderga ko‘rinadi):"); if (!why) return; await post(`ads/${a.id}/stop`, { reason: why }); toast("Reklama to‘xtatildi"); again(); }) }, "To‘xtatish"),
  ])) : el("p.muted", {}, "Hali reklama yo‘q."));
}

// ---- questions to support ----------------------------------------------------------------------
const TOPIC_UZ = { booking: "Bron", payment: "To‘lov yoki qaytarish", host: "Provayder", safety: "Xavfsizlik", other: "Boshqa" };
export async function supportList(box) {
  const list = await api("/api/admin/support"), again = () => supportList(box).catch((x) => toast(explain(x), true));
  const open = list.filter((r) => r.status === "open").length;
  box.replaceChildren(el("p.small.muted", {}, `${open} ta ochiq murojaat. Javobni emailga yozing, keyin “Bajarildi” ni bosing.`), list.length ? table("Murojaatlar", ["Qachon", "Kimdan", "Mavzu", "Xabar", "Holati"], list.map((r) => [
    when(r.created_at),
    el("div", {}, el("b", {}, r.name), el("div.small", {}, el("a", { href: `mailto:${r.email}?subject=${encodeURIComponent("SilkRoad yordam")}` }, r.email)), el("span.badge", {}, r.lang)),
    el("span", { class: r.topic === "safety" ? "bad" : "" }, TOPIC_UZ[r.topic] ?? r.topic),
    el("div", { style: "max-width:52ch;white-space:pre-wrap", dir: "auto" }, r.text, r.booking && el("div.small", {}, el("a", { href: `/?b=${encodeURIComponent(r.booking)}`, target: "_blank", rel: "noopener" }, "Bronni ochish"))),
    r.status === "done" ? el("div", {}, el("span.badge.ok", {}, "Bajarildi"), el("button.mini", { onclick: run(async () => { await post(`support/${r.id}`, { done: false }); again(); }) }, "Qayta ochish"))
      : el("button.mini.primary", { onclick: run(async () => { await post(`support/${r.id}`, { done: true }); toast("Bajarildi"); again(); }) }, icon("check", 16), "Bajarildi"),
  ])) : el("p.muted", {}, "Hali murojaat yo‘q."));
}

// ---- historic sites ------------------------------------------------------------------------------
let heritageDays = 30;
export async function heritageNumbers(box) {
  const h = await api(`/api/admin/heritage?days=${heritageDays}`), pct = (x) => (x == null ? "—" : `${Math.round(x * 100)}%`), again = () => heritageNumbers(box).catch((x) => toast(explain(x), true));
  const T = h.total;
  box.replaceChildren(el("div.stack", { style: "gap:16px" },
    el("div.chips", { role: "group", "aria-label": "Davr" }, [7, 30, 90, 365].map((d) => el("button", { "aria-pressed": String(d === h.days), onclick: () => { heritageDays = d; again(); } }, d === 365 ? "1 yil" : `${d} kun`))),
    el("p.small.muted", {}, "Har bir tashrifchi har bir obida va amal uchun yarim soatda bir marta sanaladi. Shaxsiy ma’lumot saqlanmaydi."),
    el("div.tiles.three", {}, [["Obida sahifasi ko‘rildi", T.views], ["Sayohat boshlandi", T.tours, `oxirigacha: ${pct(h.finish_rate)}`], ["AI gidga savollar", T.questions], ["AR ochildi", T.ar], ["Taklifga o‘tdi", T.clicks, `ko‘rishdan: ${pct(h.click_rate)}`], ["Guruh sayohatlari / saytlarga qo‘yilgan", `${T.groups} / ${T.embeds}`]].map(([k, v, sub]) => el("div.card.tile", {}, el("b", {}, String(v)), el("span.muted", {}, k), sub && el("span.small.muted", {}, sub)))),
    table("Obidalar", ["Obida", "Ko‘rish", "Sayohat", "Oxirigacha", "Savol", "AR", "Taklifga", "Guruh", "Saytda"], h.sites.map((x) => [x.name, x.views, x.tours, x.finished, x.questions, x.ar, x.clicks, x.groups, x.embeds].map(String)))));
}

// ---- private links for investors ------------------------------------------------------------------
/** A link that shows one investor the live numbers until it expires; it is shown once, then only its use is listed. */
/** Read-only links to the regional tourism report (/qomita) for the Tourism Committee or one regional department. */
async function observerLinks(box) {
  const [list, cfg] = await Promise.all([api("/api/admin/observer-links"), api("/api/config")]), again = () => observerLinks(box).catch((x) => toast(x.message, true));
  const label = el("input", { maxlength: 80, required: true, "aria-label": "Kimga (tashkilot)", placeholder: "Kimga: masalan, Turizm qo‘mitasi" });
  const region = el("select", { "aria-label": "Hudud" }, el("option", { value: "" }, "Butun respublika"), Object.entries(cfg.regions).map(([k, n]) => el("option", { value: k }, n)));
  const days = el("select", { "aria-label": "Muddati" }, [[30, "30 kun"], [90, "90 kun"], [365, "1 yil"]].map(([v, t]) => el("option", { value: v, selected: v === 90 }, t)));
  const made = el("div");
  const state = (l) => (l.revoked_at ? "bekor qilingan" : new Date(l.expires_at) < new Date() ? "muddati o‘tgan" : `${when(l.expires_at)} gacha`);
  box.replaceChildren(el("div.stack", { style: "gap:14px" },
    el("p.small.muted", {}, "Havola egasi ma’mur kirishisiz hududiy turizm hisobotini ko‘radi: tashriflar, mehmonlar, tillar, yo‘nalishlar, biznes daromadi (kamida 3 biznes bo‘lsa), talab bo‘shliqlari va E-mehmon intizomi. Hududga bog‘langan havola faqat o‘sha hududni ko‘rsatadi. ", el("a", { href: "/qomita" }, "Hisobotni o‘zingiz ko‘rish")),
    el("form.row", { onsubmit: act(async (e) => { e.preventDefault(); const l = await api("/api/admin/observer-links", { label: label.value, region: region.value || null, days: Number(days.value) }); label.value = "";
      await again(); made.replaceChildren(el("div.note.ok.stack", { role: "status", style: "gap:8px" }, el("b", {}, `${l.label} uchun havola (${l.days} kun). Hozir nusxa oling: boshqa ko‘rsatilmaydi.`), el("code", { style: "overflow-wrap:anywhere" }, l.url),
        el("button.mini", { type: "button", onclick: () => copy(l.url).then(() => toast("Nusxa olindi")) }, "Nusxa olish"))); }) }, label, region, days, el("button.primary", { type: "submit" }, "Havola yaratish")),
    made,
    list.length ? table("Hisobot havolalari", ["Kimga", "Hudud", "Yaratilgan", "Holati", "Ochilgan", "Oxirgi marta", el("span.vh", {}, "Amallar")], list.map((l) => [l.label, l.region ? cfg.regions[l.region] : "Respublika", when(l.created_at), state(l), String(l.views), l.last_seen_at ? when(l.last_seen_at) : "—",
      !l.revoked_at && new Date(l.expires_at) > new Date() ? el("button.mini.text.danger", { type: "button", onclick: act(async () => { if (!(await ask(`${l.label}: havola bekor qilinsinmi? U darhol ishlamay qoladi.`, "Ha, bekor qilish", "Yo‘q"))) return; await api(`/api/admin/observer-links/${l.id}/revoke`, {}); toast("Havola bekor qilindi"); await again(); }) }, "Bekor qilish") : ""]))
      : el("p.muted", {}, "Hali havola yaratilmagan.")));
}

async function investorLinks(box) {
  const list = await api("/api/admin/investor-links"), again = () => investorLinks(box).catch((x) => toast(x.message, true));
  const label = el("input", { maxlength: 80, required: true, "aria-label": "Kimga (fond yoki ism)", placeholder: "Kimga: fond yoki ism" });
  const days = el("select", { "aria-label": "Muddati" }, [[7, "7 kun"], [30, "30 kun"], [90, "90 kun"]].map(([v, t]) => el("option", { value: v, selected: v === 30 }, t)));
  const made = el("div");
  const state = (l) => (l.revoked_at ? "bekor qilingan" : new Date(l.expires_at) < new Date() ? "muddati o‘tgan" : `${when(l.expires_at)} gacha`);
  box.replaceChildren(el("div.stack", { style: "gap:14px" },
    el("p.small.muted", {}, "Investor havolani ochganda ma’mur kirishisiz jonli raqamlarni ko‘radi: aylanma, daromad, voronka, oylik o‘sish. Havola bir marta ko‘rsatiladi; uni faqat shu investorga yuboring."),
    el("form.row", { onsubmit: act(async (e) => { e.preventDefault(); const l = await api("/api/admin/investor-links", { label: label.value, days: Number(days.value) }); label.value = "";
      await again(); made.replaceChildren(el("div.note.ok.stack", { role: "status", style: "gap:8px" }, el("b", {}, `${l.label} uchun havola (${l.days} kun). Hozir nusxa oling: boshqa ko‘rsatilmaydi.`), el("code", { style: "overflow-wrap:anywhere" }, l.url),
        el("button.mini", { type: "button", onclick: () => copy(l.url).then(() => toast("Nusxa olindi")) }, "Nusxa olish"))); }) }, label, days, el("button.primary", { type: "submit" }, "Havola yaratish")),
    made,
    list.length ? table("Investor havolalari", ["Kimga", "Yaratilgan", "Holati", "Ochilgan", "Oxirgi marta", el("span.vh", {}, "Amallar")], list.map((l) => [l.label, when(l.created_at), state(l), String(l.views), l.last_seen_at ? when(l.last_seen_at) : "—",
      !l.revoked_at && new Date(l.expires_at) > new Date() ? el("button.mini.text.danger", { type: "button", onclick: act(async () => { if (!(await ask(`${l.label}: havola bekor qilinsinmi? U darhol ishlamay qoladi.`, "Ha, bekor qilish", "Yo‘q"))) return; await api(`/api/admin/investor-links/${l.id}/revoke`, {}); toast("Havola bekor qilindi"); await again(); }) }, "Bekor qilish") : ""]))
      : el("p.muted", {}, "Hali havola yaratilmagan.")));
}

// ---- numbers for investors ----------------------------------------------------------------------
let range = 90, sample = null;
async function investor(box) {
  const m = await api(`/api/admin/metrics?days=${range}&sample=${sample ? 1 : 0}`), pct = (x) => (x == null ? "—" : `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`), again = () => investor(box).catch((x) => toast(explain(x), true));
  const tiles = (list) => el("div.tiles.three", {}, list.map(([k, v, sub]) => el("div.card.tile", {}, el("b", {}, v), el("span.muted", {}, k), sub && el("span.small.muted", {}, sub))));
  const csv = () => {
    const rows = [["oy", "bronlar", "aylanma_som", "komissiya_som", "obuna_som", "faol_mezbonlar", "yangi_mezbonlar"], ...m.months.map((x) => [x.month, x.bookings, x.gmv, x.fees, x.plans, x.active, x.joined])];
    const a = el("a", { href: URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.join(",")).join("\r\n")], { type: "text/csv" })), download: `silkroad-oylik${sample ? "-namuna" : ""}.csv` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const f = m.funnel, max = Math.max(1, f.views, f.holds), steps = [["Ko‘rishlar", f.views], ["Band qilindi", f.holds], ["To‘landi", f.paid], ["Tasdiqlandi", f.confirmed], ["Tashrif bo‘ldi", f.visited]];
  const top = Math.max(1, ...m.months.map((x) => x.gmv));
  box.replaceChildren(el("div.stack", { style: "gap:20px" },
    el("div.row.between", {}, el("div.chips", { role: "group", "aria-label": "Davr" }, [30, 90, 365].map((d) => el("button", { "aria-pressed": String(d === range), onclick: () => { range = d; again(); } }, d === 365 ? "1 yil" : `${d} kun`)), el("button", { "aria-pressed": String(sample), onclick: () => { sample = !sample; again(); } }, "Namunani ham sanash")), el("button", { onclick: csv }, "CSV yuklash")),
    m.sample ? el("div.note.warn", { role: "status" }, "Namuna va sinov to‘lovlari ham sanaldi. Bu raqamlarni investorga haqiqiy natija deb ko‘rsatmang.") : el("div.note", {}, "Faqat haqiqiy mezbonlar va haqiqiy to‘lovlar."),
    tiles([["Aylanma (GMV)", som(m.money.gmv)], ["Platforma daromadi", som(m.money.revenue), `komissiya ${som(m.money.fees)}, obuna ${som(m.money.plans)}, reklama ${som(m.money.ads ?? 0)}`], ["Komissiya ulushi", pct(m.money.take_rate)], ["O‘rtacha bron", som(m.money.average)], ["Qaytarish ulushi", pct(m.money.refund_rate)], ["Qayta kelgan mehmon", pct(m.repeat.rate), `${m.repeat.again} / ${m.repeat.guests}`]]),
    el("div.two", {}, el("div.stack", {}, el("h3", {}, "Sotuv voronkasi"), el("ol.funnel", {}, steps.map(([k, v], i) => el("li", {}, el("div.row.between", {}, el("span", {}, k), el("b", {}, String(v), i > 0 && steps[i - 1][1] >= v && steps[i - 1][1] > 0 && el("span.small.muted", {}, ` ${pct(v / steps[i - 1][1])}`))), el("div.meter", {}, el("i", { style: `width:${(v / max) * 100}%` })))))),
      el("div.stack", {}, el("h3", {}, "Mezbonlar"), el("dl.sum", {}, [["Ro‘yxatdan o‘tgan", m.hosts.registered], ["Qoralama yaratgan", m.hosts.drafted], ["E’lon qilgan", m.hosts.published], ["Sotgan", m.hosts.selling], ["5 va undan ko‘p sotgan", m.hosts.five], ["E’longacha, kun (mediana)", m.hosts.days_to_publish ?? "—"], ["Javob vaqti, soat (mediana)", m.quality.reply_hours ?? "—"], ["Rad etish", pct(m.quality.decline_rate)], ["Kelmaganlar", pct(m.quality.no_show)], ["O‘rtacha baho", m.quality.rating ?? "—"]].map(([k, v]) => [el("dt", {}, k), el("dd", {}, String(v))])))),
    el("div.stack", {}, el("h3", {}, "Oylar bo‘yicha"), table("Oylik natija", ["Oy", "Bron", "Aylanma", "Komissiya", "Obuna", "Faol mezbon", "Yangi mezbon"], m.months.map((x) => [x.month, String(x.bookings), el("div", {}, som(x.gmv), el("div.meter", {}, el("i", { style: `width:${(x.gmv / top) * 100}%` }))), som(x.fees), som(x.plans), String(x.active), String(x.joined)])))));
}

