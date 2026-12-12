// The provider's «Ro‘yxat» tab: foreign guests who stay overnight, the passport details they sent, the deadline,
// and a mark once they are registered in the state's E-mehmon system. Uzbek only, like the rest of the cabinet.
import { act, api, ask, copy, el, toast } from "/common.js";
import { icon } from "/art.js";

const uzDate = (d) => d.split("-").reverse().join(".");
const clock = (iso) => { const t = new Date(+new Date(iso) + 5 * 3600e3).toISOString(); return `${uzDate(t.slice(0, 10))}, ${t.slice(11, 16)}`; };
let names;
try { names = new Intl.DisplayNames(["uz", "ru", "en"], { type: "region" }); } catch { names = { of: (c) => c }; }
const country = (c) => `${names.of(c) ?? c} (${c})`;
const STATUS = {
  waiting: ["Ma’lumot kutilmoqda", ""],
  ready: ["Ro‘yxatga olish kerak", ".warn"],
  none: ["Shart emas: O‘zbekiston fuqarolari", ".ok"],
  done: ["Ro‘yxatga olingan", ".ok"],
};
const FIELDS = [["surname", "Familiya"], ["given", "Ism"], ["country", "Fuqaroligi"], ["sex", "Jinsi"], ["birth", "Tug‘ilgan sana"], ["passport", "Pasport raqami"], ["expiry", "Pasport amal qiladi"], ["entry", "O‘zbekistonga kirgan sana"], ["visa", "Viza raqami"]];
const show = (k, v) => (v == null || v === "" ? null : k === "country" ? country(v) : k === "sex" ? (v === "M" ? "Erkak" : "Ayol") : ["birth", "expiry", "entry"].includes(k) ? uzDate(v) : v);

/** The tab. `ctx.home` tells whether any offer includes nights. */
export function staysTab(ctx) {
  const box = el("div.stack", { style: "gap:18px" }, el("p.muted", { role: "status" }, "Yuklanmoqda…"));
  const draw = async () => {
    let data;
    try { data = await api("/api/host/stays"); } catch (e) { box.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)); return; }
    const offers = ctx.home.listings.filter((l) => l.nights > 0);
    const order = (s) => (s.late ? 0 : s.status === "ready" ? 1 : s.status === "waiting" ? 2 : 3);
    const list = [...data.stays].sort((a, b) => order(a) - order(b) || a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const n = (f) => data.stays.filter(f).length;
    box.replaceChildren(...[
      el("section.card.stack", { style: "gap:12px" },
        el("h2.row", {}, icon("passport", 22), "Xorijlik mehmonlarni ro‘yxatga olish (E-mehmon)"),
        el("p", {}, "Uyingizda tunab qoladigan xorijlik mehmon yashash joyida ro‘yxatga olinishi kerak. Mehmon pasport ma’lumotlarini bron sahifasidan oldindan yuboradi: siz ularni E-mehmon tizimiga kiritasiz va shu yerda «Ro‘yxatga oldim» deb belgilaysiz."),
        el("p.note.small", { role: "note" }, "Mehmonni kelgan paytida ro‘yxatga oling: ", el("a", { href: data.rule, target: "_blank", rel: "noopener" }, "PF-255-son farmon"), ` (01.12.2026) shuni talab qiladi. Eslatma kelish kuni va ${data.grace} soat o‘tib belgi qo‘yilmasa keladi. Ro‘yxatga olish uchun mezbonning o‘zi javobgar.`),
        el("div.row", {}, el("a.btn.primary", { href: data.emehmon, target: "_blank", rel: "noopener" }, icon("passport", 20), "E-mehmon tizimini ochish"), offers.length === 0 && el("a.btn", { href: "#takliflar" }, "Taklifga tunash qo‘shish")),
        el("p.small.muted.row", {}, icon("shield", 16), `Pasport ma’lumotlari shifrlangan, har bir ochilishi jurnalga yoziladi va mehmon ketganidan ${data.keepDays} kun o‘tib o‘chiriladi.`)),
      offers.length === 0 && el("div.note", {}, "Takliflaringizda tunab qolish yo‘q. Mehmon uyingizda tunasa, taklif sahifasida «Tunab qolish, kecha» maydonini to‘ldiring."),
      data.stays.length > 0 && el("div.tiles", {}, [["Muddati o‘tgan", n((s) => s.late)], ["Ro‘yxatga olish kerak", n((s) => s.status === "ready")], ["Ma’lumot kutilmoqda", n((s) => s.status === "waiting")], ["Ro‘yxatga olingan", n((s) => s.status === "done")]].map(([k, v]) => el("div.card.tile", {}, el("span.small.muted", {}, k), el("strong", {}, String(v))))),
      list.length ? el("div.stack", { style: "gap:12px" }, list.map((s) => stayRow(s, draw))) : el("div.card.empty", {}, el("p", {}, "Hozircha tunab qoladigan mehmon yo‘q."))].filter(Boolean));
  };
  draw();
  return box;
}

function stayRow(s, redraw) {
  const [label, tone] = STATUS[s.status];
  return el("article.card.stack.stayrow", { style: "gap:10px" },
    el("div.row.between", {}, el("h3", {}, s.title), el("span.badge" + (s.late ? ".bad" : tone), {}, s.late ? "Muddati o‘tdi" : label)),
    el("p", {}, el("strong", {}, s.guest_name), ` · ${s.guests} kishi · ${uzDate(s.date)}, ${s.time} → ${uzDate(s.checkout)} (${s.nights} kecha)`),
    s.status !== "done" && s.status !== "none" && el("p.small" + (s.late ? ".bad" : ".muted"), {}, `Ro‘yxatga olish: kelgan paytda, ${clock(s.deadline)}`),
    s.countries.length > 0 && el("p.small.muted", {}, `Fuqarolik: ${s.countries.map(country).join(", ")}`),
    s.status === "done" && el("p.small.muted", {}, `Belgilangan: ${clock(s.registered_at)}${s.reg_no ? ` · raqam ${s.reg_no}` : ""}`),
    s.status === "waiting" && el("p.small.muted", {}, s.late ? "Muddat o‘tdi. Mehmonni pasporti bo‘yicha ro‘yxatga olgan bo‘lsangiz, «Ro‘yxatga oldim» deb belgilang." : "Mehmon hali ma’lumot yubormagan: unga eslatma avtomatik boradi. Kelganda pasportini so‘rab, o‘zingiz ham kiritishingiz mumkin."),
    s.wiped && el("p.small.muted", {}, "Pasport ma’lumotlari muddati o‘tgani uchun o‘chirildi."),
    el("div.row", {},
      s.has_details && el("button" + (s.status === "ready" ? ".primary" : ""), { type: "button", onclick: act(async () => detailsDialog(await api(`/api/host/stays/${s.id}`))) }, icon("eye", 20), "Pasport ma’lumotlari"),
      s.status !== "done" && s.status !== "none" && el("button", { type: "button", onclick: () => markDialog(s, redraw) }, icon("check", 20), "Ro‘yxatga oldim"),
      s.status === "done" && el("button.ghost", { type: "button", onclick: act(async () => { if (!(await ask("Belgini olib tashlaysizmi? Mehmon yana «ro‘yxatga olish kerak» bo‘ladi.", "Olib tashlash", "Qolsin"))) return; await api(`/api/host/stays/${s.id}`, { registered: false }); await redraw(); }) }, "Belgini olib tashlash")));
}

/** The details, one table per guest, each value with its own copy button: they are typed into E-mehmon one by one. */
function detailsDialog(r) {
  const text = r.people.map((p, i) => [`${i + 1}-mehmon`, ...FIELDS.map(([k, name]) => show(k, p[k]) && `${name}: ${show(k, p[k])}`).filter(Boolean)].join("\n")).join("\n\n");
  const d = el("dialog.staydialog", { "aria-labelledby": "staydet-title" },
    el("div.stack", {},
      el("div.signhead", {}, el("h2", { id: "staydet-title" }, `${r.guest_name}: ro‘yxat ma’lumotlari`), el("button.ghost.iconbtn", { type: "button", "aria-label": "Yopish", title: "Yopish", onclick: () => d.close() }, "✕")),
      el("p.small.muted", {}, `Ketish: ${uzDate(r.checkout)} · ${r.nights} kecha. Har bir ochilish jurnalga yoziladi. Ma’lumotni boshqa joyga saqlamang.`),
      r.people.map((p, i) => el("section.stayperson.card", {}, el("h3", {}, `${i + 1}-mehmon${p.country === "UZ" ? " (O‘zbekiston fuqarosi: ro‘yxat shart emas)" : ""}`),
        el("dl.staydl", {}, FIELDS.filter(([k]) => show(k, p[k])).map(([k, name]) => el("div", {}, el("dt", {}, name), el("dd", {}, el("span", { dir: "ltr" }, show(k, p[k])),
          el("button.ghost.mini", { type: "button", "aria-label": `${name}ni nusxalash`, title: "Nusxalash", onclick: async () => { if (await copy(String(k === "country" ? p[k] : show(k, p[k])))) toast("Nusxalandi"); } }, "⧉"))))))),
      el("div.row", {},
        el("button.primary", { type: "button", onclick: async () => { if (await copy(text)) toast("Hammasi nusxalandi"); } }, "Hammasini nusxalash"),
        el("a.btn", { href: "https://emehmon.uz", target: "_blank", rel: "noopener" }, "E-mehmon"),
        el("button", { type: "button", onclick: () => d.close() }, "Yopish"))));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}

/** "Registered": an optional number from E-mehmon, for the provider's own records. */
function markDialog(s, redraw) {
  const no = el("input", { type: "text", maxlength: 40, id: "stay-regno", autocomplete: "off", dir: "ltr" });
  const save = act(async () => { await api(`/api/host/stays/${s.id}`, { registered: true, reg_no: no.value.trim() || null }); d.close(); toast("Belgilandi"); await redraw(); });
  const d = el("dialog", { "aria-labelledby": "staymark-title" }, el("form.stack", { onsubmit: (e) => { e.preventDefault(); save({ currentTarget: e.submitter }); } },
    el("h2", { id: "staymark-title" }, "Mehmonlar E-mehmon’da ro‘yxatga olindimi?"),
    el("p", {}, `${s.guest_name}, ${s.guests} kishi, ${uzDate(s.date)}.`),
    el("label", { for: "stay-regno" }, "Ro‘yxat raqami (ixtiyoriy)"), no,
    el("div.row", {}, el("button.primary", { type: "submit" }, "Ha, ro‘yxatga oldim"), el("button", { type: "button", onclick: () => d.close() }, "Bekor qilish"))));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  no.focus();
}
