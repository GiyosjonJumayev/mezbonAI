// The provider's conversations: a list and the open conversation side by side (one at a time on a phone).
// The provider reads and writes in one chosen language; each traveller gets every message in their own.
import { act, api, el, toast, dateFmt } from "/common.js";
import { icon } from "/art.js";
import { bubbles, composer } from "/chat.js";

const WORDS = { offerFromHost: "Bron taklifi", bookThis: "Bron qilish", offerFull: "Endi joy yetarli emas", offerPast: "Bu vaqt o‘tib ketgan", offerGone: "Taklif endi yo‘q", priceNow: "Hozirgi narx", peopleN: "{n} kishi", sendOffer: "Bron taklifini yuborish", savedReplies: "Tayyor javoblar", photo: "Rasm", video: "Video", location: "Joylashuv", attach: "Rasm yoki video", shareLocation: "Joylashuvni yuborish", sendLocation: "Yuborish", useMyLocation: "Hozirgi joyim", pickOnMap: "Xaritada bosib aniq joyni belgilang", placeNote: "Izoh (ixtiyoriy), masalan: kirish darvozasi", removeFile: "Olib tashlash", tooBig: "Fayl juda katta: video 40 MB va 3 daqiqagacha", badFile: "Bu faylni ochib bo‘lmadi", noLocation: "Joylashuv aniqlanmadi", close: "Yopish", map: { map: "Xarita", zoomIn: "Yaqinlashtirish", zoomOut: "Uzoqlashtirish", mapOff: "Xarita hozir yuklanmadi", directions: "Yo‘nalish" }, showOriginal: "Asl matn", showTranslation: "Tarjima", translateTo: "Boshqa tilga", translatedFrom: "{lang} tilidan tarjima", seen: "Ko‘rildi", noTranslation: "Tarjima hozir mavjud emas: asl matn ko‘rsatildi.", hidden: "Telefon, havola yoki karta raqami yashirildi.", writeMessage: "Javob yozing…", send: "Yuborish", sendHint: "Enter — yuborish, Shift+Enter — yangi qator", quickPhrases: "Tayyor javoblar", listen: "Eshitish" };
const when = (iso) => { const d = new Date(iso), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }) : dateFmt("uz", { day: "numeric", month: "short" }).format(d); };

const STATUS = { paid: "To‘langan, javobingizni kutmoqda", confirmed: "Tasdiqlangan", cancelled: "Bekor qilingan", declined: "Rad etilgan" };

/** One of the provider's offers at a date, time and group size; the traveller sees today's price and books it with one tap. */
function offerDialog(listings, th, onPick) {
  const live = listings.filter((l) => l.status === "published");
  if (!live.length) return toast("Avval taklifni e’lon qiling", true);
  const tomorrow = new Date(Date.now() + 5 * 3600e3 + 864e5).toISOString().slice(0, 10);
  const which = el("select", { required: true }, live.map((l) => el("option", { value: l.id, selected: l.id === th.listing_id }, l.i18n?.uz?.title ?? l.title)));
  const date = el("input", { type: "date", required: true, min: new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), value: th.date && th.date >= tomorrow ? th.date : tomorrow });
  const time = el("select", { required: true }), guests = el("input", { type: "number", min: 1, required: true, inputmode: "numeric", value: th.guests ?? 2 });
  const fit = () => { const l = live.find((x) => x.id === which.value); time.replaceChildren(...l.times.map((x) => el("option", { value: x }, x))); guests.max = l.capacity; if (Number(guests.value) > l.capacity) guests.value = l.capacity; };
  which.onchange = fit; fit();
  const d = el("dialog", { "aria-labelledby": "of-h" }, el("form.stack", { method: "dialog", style: "gap:12px", onsubmit: (e) => { e.preventDefault(); d.close(); onPick({ listing_id: which.value, date: date.value, time: time.value, guests: Number(guests.value) }); } },
    el("h2", { id: "of-h" }, "Bron taklifi"),
    el("p.small.muted", {}, "Sayyoh shu sana, vaqt va kishilar soni bilan tayyor taklifni ko‘radi. Narx o‘sha paytdagi narxingiz bo‘yicha o‘zi hisoblanadi; sayyoh bir bosishda bron qiladi."),
    el("label", {}, "Taklif", which), el("div.two", {}, el("label", {}, "Sana", date), el("label", {}, "Vaqt", time)), el("label", {}, "Kishilar soni", guests),
    el("div.row", {}, el("button", { type: "button", onclick: () => d.close() }, "Bekor qilish"), el("button.primary", { type: "submit" }, "Yuborish"))));
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
}

/** Answers the provider writes often: added and removed here, put into the message box with one tap. */
function repliesEditor(replies, save) {
  const title = el("input", { maxlength: 60, required: true, placeholder: "Nomi, masalan: Manzil", "aria-label": "Javob nomi" });
  const text = el("textarea", { maxlength: 1000, required: true, rows: 2, placeholder: "Matn, o‘z tilingizda", "aria-label": "Javob matni" });
  return el("details.repliesedit", {}, el("summary", {}, `Tayyor javoblar (${replies.length})`),
    el("p.small.muted", {}, "Ko‘p beriladigan savollarga javoblarni bir marta yozing. Suhbatda “Tayyor javoblar” dan tanlab, tekshirib yuborasiz; sayyoh o‘z tilida o‘qiydi."),
    replies.length > 0 && el("ul.stack", { style: "gap:6px;padding:0;list-style:none" }, replies.map((r) => el("li.row.between", {}, el("span", {}, el("b", {}, r.title), el("span.small.muted", {}, ` — ${r.text.slice(0, 80)}${r.text.length > 80 ? "…" : ""}`)),
      el("button.mini.ghost", { type: "button", "aria-label": `${r.title}: o‘chirish`, onclick: act(async () => save(await api(`/api/host/replies/${r.id}/delete`, {}))) }, "O‘chirish")))),
    el("form.stack", { style: "gap:8px", onsubmit: act(async (e) => { e.preventDefault(); save(await api("/api/host/replies", { title: title.value, text: text.value })); }) }, title, text, el("div.row", {}, el("button", { type: "submit" }, "Qo‘shish"))));
}

export function chatDesk({ cfg, speak, listings = () => [] }) {
  let open = null, data = null, replies = [], only = "all", find = "", quiet = null;
  const writing = el("p.small.muted.typing", { role: "status" });
  const tools = el("div");
  const list = el("ul.chatlist", { "aria-label": "Suhbatlar" }), pane = el("section.chatpane", { "aria-live": "polite" });
  const langPick = el("select", { "aria-label": "Men o‘qiydigan va yozadigan til", onchange: act(async () => { await api("/api/host/chat-lang", { lang: langPick.value }); toast(`Endi xabarlar ${cfg.langNames[langPick.value]} tilida`); await refresh(); }) }, cfg.langs.map((g) => el("option", { value: g }, cfg.langNames[g])));
  const box = el("section.card.chatdesk", {},
    el("div.row.between", {}, el("div.stack", { style: "gap:2px" }, el("h2", {}, "Suhbatlar"), el("p.small.muted", {}, "Sayyoh o‘z tilida yozadi, siz o‘z tilingizda o‘qiysiz va javob berasiz.")), el("label.langpick", {}, el("span.small.muted", {}, "Mening tilim"), langPick)),
    tools,
    el("div.deskgrid", {}, el("nav.desklist", { "aria-label": "Suhbatlar ro‘yxati" },
      el("div.deskfilter", {}, el("input", { type: "search", placeholder: "Ism bo‘yicha qidirish", "aria-label": "Ism bo‘yicha qidirish", oninput: (e) => { find = e.currentTarget.value.trim().toLowerCase(); drawList(); } }),
        el("div.chips", { role: "group", "aria-label": "Ko‘rsatish" }, [["all", "Hammasi"], ["unread", "O‘qilmagan"]].map(([k, label]) => el("button", { type: "button", "aria-pressed": String(only === k), dataset: { only: k }, onclick: (e) => { only = k; e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.only === k))); drawList(); } }, label)))),
      list), pane));
  const drawTools = () => tools.replaceChildren(repliesEditor(replies, (r) => { replies = r; drawTools(); tools.querySelector("details").open = true; if (open) show(open, false); }));

  const say = (text, lang) => (lang === "uz" ? speak(text) : (() => { if (!("speechSynthesis" in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = lang; speechSynthesis.speak(u); })());
  function drawList() {
    langPick.value = data.lang;
    if (!data.chats.length) { list.replaceChildren(el("li.muted.small", { style: "padding:12px" }, "Hali suhbat yo‘q. Sayyoh profilingiz, taklifingiz yoki reklamangizdan yozsa, shu yerda chiqadi.")); return; }
    const shown = data.chats.filter((c) => (only === "all" || c.unread > 0) && (!find || c.guest_name.toLowerCase().includes(find)));
    if (!shown.length) { list.replaceChildren(el("li.muted.small", { style: "padding:12px" }, only === "unread" ? "O‘qilmagan xabar yo‘q." : "Bu ism bilan suhbat topilmadi.")); return; }
    list.replaceChildren(...shown.map((c) => el("li", {}, el(`button.chatrow${c.id === open ? ".on" : ""}`, { type: "button", "aria-current": c.id === open ? "true" : null, onclick: () => show(c.id) },
      el("span.avatar", { "aria-hidden": "true" }, [...c.guest_name][0].toUpperCase()),
      el("span.stack", { style: "gap:2px;min-width:0" }, el("span.row.between", {}, el("b", {}, c.guest_name), el("span.small.muted", {}, when(c.last_at))),
        el("span.small.muted.oneline", {}, `${cfg.langNames[c.guest_lang]}${c.title ? ` · ${c.title}` : ""}`),
        c.last && el("span.small.oneline", {}, c.last.sender === "host" ? "Siz: " : "", c.last.text || (c.last.kind === "offer" ? "🎟 Bron taklifi" : c.last.kind === "location" ? "📍 Joylashuv" : c.last.video ? "🎬 Video" : `📷 Rasm${c.last.count > 1 ? ` (${c.last.count})` : ""}`))),
      c.unread > 0 && el("span.count", { "aria-label": `${c.unread} ta yangi` }, String(c.unread)), c.blocked && el("span.badge", {}, "yopilgan")))));
  }
  async function show(cid, scroll = true) {
    open = cid;
    box.classList.add("reading");
    const th = await api(`/api/host/chats/${cid}`);
    if (open !== cid) return;
    const back = el("button.ghost.mini.deskback", { type: "button", onclick: () => { open = null; box.classList.remove("reading"); pane.replaceChildren(); drawList(); } }, icon("prev", 16), "Ro‘yxat");
    const facts = [cfg.langNames[th.guest_lang], th.title, th.date, th.guests && `${th.guests} kishi`, th.site_id && cfg.sites.find((s) => s.id === th.site_id)?.name.uz].filter(Boolean).join(" · ");
    const log = el("div.chatlog", { role: "log", tabindex: "0", "aria-label": `${th.guest_name} bilan suhbat` }, ...bubbles({ messages: th.messages, lang: th.lang, otherRead: th.other_read_at, langNames: cfg.langNames, words: WORDS, speak: say, translate: (m, to) => api(`/api/host/chats/${cid}/translate`, { message: m, to }) }));
    const booked = th.booking && el("p.chatbooking", {}, icon("ticket", 16), ` Bron: ${th.booking.title ?? ""}, ${th.booking.date}, ${th.booking.time}, ${th.booking.guests} kishi · ${STATUS[th.booking.status] ?? th.booking.status}`);
    if (booked) log.prepend(booked);
    writing.textContent = "";
    pane.replaceChildren(el("div.chathead", {}, back, el("div.stack", { style: "gap:2px" }, el("h3", { style: "margin:0" }, th.guest_name), el("span.small.muted", {}, facts)),
        el("button.ghost.mini", { type: "button", onclick: act(async () => { await api(`/api/host/chats/${cid}/block`, { blocked: !th.blocked }); toast(th.blocked ? "Suhbat qayta ochildi" : "Suhbat yopildi: sayyoh endi yoza olmaydi"); await refresh(); }) }, th.blocked ? "Qayta ochish" : "Suhbatni yopish")),
      log, writing,
      th.blocked ? el("div.note.warn", {}, "Bu suhbatni yopgansiz.") : composer({ words: WORDS, uploadUrl: (kind) => `/api/host/chats/${cid}/upload?kind=${kind}`, phrases: Object.keys(cfg.phrases).filter((k) => k[0] === "r").map((k) => [k, cfg.phrases[k][th.lang]]), onSend: async (p) => { await api(`/api/host/chats/${cid}`, p); await refresh(); },
        replies, onTyping: () => api(`/api/host/chats/${cid}/typing`, {}), onOffer: (send) => offerDialog(listings(), th, send) }));
    if (scroll) requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
    const c = data?.chats.find((x) => x.id === cid);
    if (c) { c.unread = 0; drawList(); }
  }
  async function refresh() {
    [data, replies] = await Promise.all([api("/api/host/chats"), api("/api/host/replies").catch(() => replies)]);
    if (!tools.firstChild) drawTools();
    // A booking card's "write in the chat" opens that conversation here.
    const asked = sessionStorage.getItem("openChat");
    if (asked) { sessionStorage.removeItem("openChat"); open = asked; }
    drawList();
    if (open) await show(open);
    else if (data.chats.length && matchMedia("(min-width: 900px)").matches) await show(data.chats[0].id);
  }
  refresh().catch((e) => pane.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)));
  return Object.assign(box, { typing: (cid) => {
    if (cid !== open) return;
    const who = data?.chats.find((c) => c.id === cid)?.guest_name ?? "Mehmon";
    writing.textContent = `${who} yozmoqda…`;
    clearTimeout(quiet); quiet = setTimeout(() => { writing.textContent = ""; }, 6000);
  }, refresh: async () => {
    // New messages show while the provider types; files chosen but not sent are never thrown away.
    if (box.querySelector("ul.tray")?.children.length) return;
    const typing = box.querySelector(".chatpane textarea")?.value ?? "", focused = document.activeElement?.tagName === "TEXTAREA";
    await refresh();
    const t = box.querySelector(".chatpane textarea");
    if (t && typing) { t.value = typing; t.dispatchEvent(new Event("input")); }
    if (t && focused) t.focus();
  }, hasChats: () => Boolean(data?.chats.length) });
}
