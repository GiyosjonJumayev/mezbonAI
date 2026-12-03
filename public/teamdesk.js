// The owner's team and sales channels, in the cabinet.
import { act, api, ask, el, som, toast } from "/common.js";
import { icon } from "/art.js";

export const ROLE = { owner: "Egasi", manager: "Menejer", guide: "Gid" };
const card = (title, ...kids) => el("section.card", {}, el("h2", {}, title), ...kids);
function loading(fn) {
  const box = el("div.stack", { style: "gap:22px" }, el("p.muted", { role: "status" }, "Yuklanmoqda…"));
  const run = () => fn(run).then((kids) => box.replaceChildren(...kids.flat().filter(Boolean))).catch((e) => box.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)));
  run();
  return box;
}

/** Members, their roles and visits, and an invitation form. */
export function teamTab() {
  return loading(async (refresh) => {
    const list = await api("/api/host/team");
    const name = el("input", { required: true, maxlength: 60, autocomplete: "off", placeholder: "Masalan: Aziz" });
    const email = el("input", { type: "email", required: true, maxlength: 120, autocomplete: "off", placeholder: "aziz@example.com" });
    const role = el("select", { "aria-label": "Rol" }, el("option", { value: "guide" }, "Gid — faqat o‘ziga biriktirilgan tashriflar"), el("option", { value: "manager" }, "Menejer — hamma narsa, puldan tashqari"));
    const row = (m) => el("li.member", {},
      el("span.avatar", { "aria-hidden": "true" }, [...m.name][0].toUpperCase()),
      el("span.stack", { style: "gap:2px;min-width:0" }, el("b", {}, m.name), el("span.small.muted.oneline", {}, m.email),
        el("span.small", {}, m.joined_at ? `${m.upcoming} ta kelgusi tashrif` : el("span.badge.warn", {}, "Taklif yuborilgan, hali qo‘shilmagan"))),
      el("select.mini", { "aria-label": `${m.name}: rol`, onchange: act(async (e) => { await api(`/api/host/team/${m.id}`, { role: e.currentTarget.value }); toast("Rol o‘zgardi"); refresh(); }) },
        Object.entries({ manager: "Menejer", guide: "Gid" }).map(([k, v]) => el("option", { value: k, selected: k === m.role }, v))),
      el("div.row", { style: "gap:6px" },
        !m.joined_at && el("button.ghost.mini", { type: "button", onclick: act(async () => { await api(`/api/host/team/${m.id}/resend`, {}); toast("Taklif qayta yuborildi"); }) }, "Qayta yuborish"),
        el("button.ghost.mini.danger", { type: "button", onclick: act(async () => { if (!(await ask(`${m.name} jamoadan chiqarilsinmi? U barcha qurilmalarda kabinetdan chiqadi.`, "Chiqarish", "Bekor qilish"))) return; await api(`/api/host/team/${m.id}`, { remove: true }); toast("Jamoadan chiqarildi"); refresh(); }) }, "Chiqarish")));
    return [
      el("div.note", {}, "Jamoangizni qo‘shing: menejer bron, taklif va xabarlar bilan ishlaydi; gid faqat unga biriktirilgan tashriflarni, chiptani va o‘sha mehmon bilan yozishmani ko‘radi. Pul, tarif, bank va jamoa faqat sizda qoladi. Parol kerak emas: har kim o‘z emailiga kelgan havola bilan kiradi."),
      card(`Jamoa (${list.length})`, list.length ? el("ul.members", {}, list.map(row)) : el("p.muted", {}, "Hali hech kim yo‘q.")),
      card("Taklif qilish", el("form.stack", { onsubmit: act(async (e) => { e.preventDefault(); await api("/api/host/team", { name: name.value, email: email.value, role: role.value }); toast(`Taklif ${email.value} manziliga yuborildi`); refresh(); }) },
        el("div.fields", {}, el("label", {}, "Ism", name), el("label", {}, "Email", email)), el("label", {}, "Rol", role),
        el("div", {}, el("button.primary", { type: "submit" }, icon("people", 18), "Taklif yuborish")))),
    ];
  });
}

/** Partner sites and agencies that resell the offers, what each sold, and sharing each offer on or off. */
export function channelsTab() {
  return loading(async (refresh) => {
    const c = await api("/api/host/channels");
    const total = c.partners.reduce((a, p) => a + p.bookings, 0);
    return [
      el("div.note", {}, "Takliflaringizni bu saytdan tashqari ham sotish mumkin: turoperatorlar, mehmonxonalar va bron saytlari OCTO standarti orqali ulanadi. Joylar va narx bitta kalendardan olinadi, shuning uchun ikki marta sotilmaydi. Hamkor o‘z ulushini oladi, qolgani odatdagidek sizga."),
      el("div.tiles.three", {}, [["Bevosita (shu sayt)", c.direct], ["Hamkorlar orqali", total], ["Ulangan hamkorlar", c.partners.length]].map(([k, v]) => el("div.card.tile", {}, el("b", {}, String(v)), el("span.muted", {}, k)))),
      card(`Hamkorlar, ${c.days} kun`, c.partners.length ? el("div.scroll", { tabindex: 0, role: "region", "aria-label": "Hamkorlar" }, el("table", {}, el("thead", {}, el("tr", {}, ["Hamkor", "Ulushi", "Bron", "Mehmon", "Sizga"].map((h, i) => el(i ? "th.n" : "th", { scope: "col" }, h)))),
        el("tbody", {}, c.partners.map((p) => el("tr", {}, el("td", {}, p.name), el("td.n", {}, `${p.pct}%`), el("td.n", {}, String(p.bookings)), el("td.n", {}, String(p.guests)), el("td.n", {}, som(p.earned))))))) : el("p.muted", {}, "Hozircha ulangan hamkor yo‘q. Ma’muriyat GetYourGuide, Viator yoki mahalliy agentlik bilan shartnoma tuzganda shu yerda chiqadi.")),
      card("Qaysi takliflar hamkorlarga ochiq", c.offers.length ? el("ul.offers", {}, c.offers.map((o) => {
        const sw = el("input", { type: "checkbox", role: "switch", checked: o.resell, "aria-label": `${o.title}: hamkorlar sotsin`, onchange: act(async () => { await api(`/api/host/listings/${o.id}/resell`, { on: sw.checked }); toast(sw.checked ? "Hamkorlarga ochildi" : "Hamkorlardan olib tashlandi"); }) });
        return el("li", {}, el("label.check", {}, sw, el("span", {}, el("b", {}, o.title), o.status === "paused" && el("span.small.muted", {}, " · to‘xtatilgan"))));
      })) : el("p.muted", {}, "Sotuvdagi taklif yo‘q.")),
      void refresh,
    ];
  });
}

/** Who leads a visit, for the owner and managers. */
export function assignRow(b, team, onDone) {
  if (!team.length) return null;
  return el("label.assign", {}, el("span.small.muted", {}, "Kim olib boradi"),
    el("select", { onchange: act(async (e) => { await api(`/api/host/bookings/${b.id}/assign`, { member: e.currentTarget.value || null }); toast(e.currentTarget.value ? "Biriktirildi: gidga email ketdi" : "Biriktirish olib tashlandi"); await onDone(); }) },
      el("option", { value: "" }, "— hech kim —"), team.map((m) => el("option", { value: m.id, selected: m.id === b.assigned_to }, `${m.name} (${ROLE[m.role]})`))));
}
