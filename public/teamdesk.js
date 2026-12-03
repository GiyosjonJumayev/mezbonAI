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
    const [c, kept] = await Promise.all([api("/api/host/channels"), api("/api/host/allotments")]);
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
      heldCard(c, kept, refresh),
    ];
  });
}

const dmy = (d) => d.split("-").reverse().join(".");
const plusDays = (n) => { const d = new Date(Date.now() + 5 * 3600e3 + n * 864e5); return d.toISOString().slice(0, 10); };
/** Places kept for one agency: the agency can sell them for sure; what it does not use goes back on sale before the visit. */
function heldCard(c, kept, refresh) {
  const shared = c.offers.filter((o) => o.resell);
  const list = kept.length ? el("div.scroll", { tabindex: 0, role: "region", "aria-label": "Ajratilgan joylar" }, el("table", {},
    el("thead", {}, el("tr", {}, ["Agentlik va taklif", "Sanalar", "Joy", el("span.vh", {}, "Amallar")].map((h, i) => el(i === 2 ? "th.n" : "th", { scope: "col" }, h)))),
    el("tbody", {}, kept.map((a) => el("tr", {}, el("td", {}, el("b", {}, a.agency), el("div.small.muted", {}, a.title)),
      el("td", {}, `${dmy(a.date_from)} – ${dmy(a.date_to)}`, el("div.small.muted", {}, a.release_days ? `${a.release_days} kun oldin qaytadi` : "Tashrif kuni qaytadi")),
      el("td.n", {}, `${a.places} / vaqt`, el("div.small.muted", {}, `${a.used} ishlatildi`)),
      el("td", {}, el("button.mini.ghost", { type: "button", onclick: act(async () => { if (!(await ask(`${a.agency}: ajratilgan joylar hammaga qaytarilsinmi? Qilingan bronlar qoladi.`, "Ha, qaytarish", "Yo‘q"))) return; await api(`/api/host/allotments/${a.id}/end`, {}); toast("Joylar sotuvga qaytdi"); refresh(); }) }, "Tugatish")))))))
    : el("p.muted", {}, "Hozircha hech bir agentlikka joy ajratilmagan.");
  if (!c.partners.length || !shared.length) return card("Agentliklarga ajratilgan joylar", el("p.small.muted", {}, "Joy ajratish uchun kamida bitta taklif hamkorlarga ochiq va bitta agentlik ulangan bo‘lishi kerak."), list);
  const agency = el("select", { required: true }, c.partners.map((p) => el("option", { value: p.id }, p.name)));
  const offer = el("select", { required: true }, shared.map((o) => el("option", { value: o.id }, o.title)));
  const from = el("input", { type: "date", required: true, min: plusDays(0), value: plusDays(14) }), to = el("input", { type: "date", required: true, min: plusDays(0), value: plusDays(44) });
  const places = el("input", { type: "number", required: true, min: 1, max: 100, value: 2, inputmode: "numeric" });
  const release = el("select", {}, [[0, "Tashrif kuni"], [1, "1 kun oldin"], [3, "3 kun oldin"], [7, "7 kun oldin"], [14, "14 kun oldin"], [30, "30 kun oldin"]].map(([v, t]) => el("option", { value: v, selected: v === 7 }, t)));
  const msg = el("p.small.bad", { role: "alert" });
  const form = el("form.stack", { style: "gap:12px", onsubmit: act(async (e) => {
    e.preventDefault(); msg.textContent = "";
    try {
      await api("/api/host/allotments", { reseller_id: agency.value, listing_id: offer.value, date_from: from.value, date_to: to.value, places: Number(places.value), release_days: Number(release.value) });
      toast("Joylar ajratildi"); refresh();
    } catch (err) { msg.textContent = err.message; }
  }) },
    el("div.two", {}, el("label", {}, "Agentlik", agency), el("label", {}, "Taklif", offer)),
    el("div.two", {}, el("label", {}, "Qaysi kundan", from), el("label", {}, "Qaysi kungacha", to)),
    el("div.two", {}, el("label", {}, "Har bir vaqtda nechta joy", places), el("label", {}, "Ishlatilmagani qachon sotuvga qaytadi", release)),
    msg, el("div.row", {}, el("button.primary", { type: "submit" }, "Joy ajratish")));
  return card("Agentliklarga ajratilgan joylar",
    el("p.small.muted", {}, "Agentlik bu joylarni aniq sotishi mumkin, boshqalar ularni ololmaydi. Agentlik ishlatmagan joylar siz tanlagan muddatda yana hammaga sotuvga chiqadi. Allaqachon qilingan bronlarga tegilmaydi."),
    list, el("h3", {}, "Yangi joy ajratish"), form);
}

/** Who leads a visit, for the owner and managers. */
export function assignRow(b, team, onDone) {
  if (!team.length) return null;
  return el("label.assign", {}, el("span.small.muted", {}, "Kim olib boradi"),
    el("select", { onchange: act(async (e) => { await api(`/api/host/bookings/${b.id}/assign`, { member: e.currentTarget.value || null }); toast(e.currentTarget.value ? "Biriktirildi: gidga email ketdi" : "Biriktirish olib tashlandi"); await onDone(); }) },
      el("option", { value: "" }, "— hech kim —"), team.map((m) => el("option", { value: m.id, selected: m.id === b.assigned_to }, `${m.name} (${ROLE[m.role]})`))));
}
