// The provider's conversations: a list and the open conversation side by side (one at a time on a phone).
// The provider reads and writes in one chosen language; each traveller gets every message in their own.
import { act, api, el, toast } from "/common.js";
import { icon } from "/art.js";
import { bubbles, composer } from "/chat.js";

const WORDS = { photo: "Rasm", video: "Video", location: "Joylashuv", attach: "Rasm yoki video", shareLocation: "Joylashuvni yuborish", sendLocation: "Yuborish", useMyLocation: "Hozirgi joyim", pickOnMap: "Xaritada bosib aniq joyni belgilang", placeNote: "Izoh (ixtiyoriy), masalan: kirish darvozasi", removeFile: "Olib tashlash", tooBig: "Fayl juda katta: video 40 MB va 3 daqiqagacha", badFile: "Bu faylni ochib bo‘lmadi", noLocation: "Joylashuv aniqlanmadi", close: "Yopish", map: { map: "Xarita", zoomIn: "Yaqinlashtirish", zoomOut: "Uzoqlashtirish", mapOff: "Xarita hozir yuklanmadi", directions: "Yo‘nalish" }, showOriginal: "Asl matn", showTranslation: "Tarjima", translateTo: "Boshqa tilga", translatedFrom: "{lang} tilidan tarjima", seen: "Ko‘rildi", noTranslation: "Tarjima hozir mavjud emas: asl matn ko‘rsatildi.", hidden: "Telefon, havola yoki karta raqami yashirildi.", writeMessage: "Javob yozing…", send: "Yuborish", sendHint: "Enter — yuborish, Shift+Enter — yangi qator", quickPhrases: "Tayyor javoblar", listen: "Eshitish" };
const when = (iso) => { const d = new Date(iso), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("uz-UZ", { day: "numeric", month: "short" }); };

export function chatDesk({ cfg, speak }) {
  let open = null, data = null;
  const list = el("ul.chatlist", { "aria-label": "Suhbatlar" }), pane = el("section.chatpane", { "aria-live": "polite" });
  const langPick = el("select", { "aria-label": "Men o‘qiydigan va yozadigan til", onchange: act(async () => { await api("/api/host/chat-lang", { lang: langPick.value }); toast(`Endi xabarlar ${cfg.langNames[langPick.value]} tilida`); await refresh(); }) }, cfg.langs.map((g) => el("option", { value: g }, cfg.langNames[g])));
  const box = el("section.card.chatdesk", {},
    el("div.row.between", {}, el("div.stack", { style: "gap:2px" }, el("h2", {}, "Suhbatlar"), el("p.small.muted", {}, "Sayyoh o‘z tilida yozadi, siz o‘z tilingizda o‘qiysiz va javob berasiz.")), el("label.langpick", {}, el("span.small.muted", {}, "Mening tilim"), langPick)),
    el("div.deskgrid", {}, el("nav.desklist", { "aria-label": "Suhbatlar ro‘yxati" }, list), pane));

  const say = (text, lang) => (lang === "uz" ? speak(text) : (() => { if (!("speechSynthesis" in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = lang; speechSynthesis.speak(u); })());
  function drawList() {
    langPick.value = data.lang;
    if (!data.chats.length) { list.replaceChildren(el("li.muted.small", { style: "padding:12px" }, "Hali suhbat yo‘q. Sayyoh profilingiz, taklifingiz yoki reklamangizdan yozsa, shu yerda chiqadi.")); return; }
    list.replaceChildren(...data.chats.map((c) => el("li", {}, el(`button.chatrow${c.id === open ? ".on" : ""}`, { type: "button", "aria-current": c.id === open ? "true" : null, onclick: () => show(c.id) },
      el("span.avatar", { "aria-hidden": "true" }, [...c.guest_name][0].toUpperCase()),
      el("span.stack", { style: "gap:2px;min-width:0" }, el("span.row.between", {}, el("b", {}, c.guest_name), el("span.small.muted", {}, when(c.last_at))),
        el("span.small.muted.oneline", {}, `${cfg.langNames[c.guest_lang]}${c.title ? ` · ${c.title}` : ""}`),
        c.last && el("span.small.oneline", {}, c.last.sender === "host" ? "Siz: " : "", c.last.text || (c.last.kind === "location" ? "📍 Joylashuv" : c.last.video ? "🎬 Video" : `📷 Rasm${c.last.count > 1 ? ` (${c.last.count})` : ""}`))),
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
    pane.replaceChildren(el("div.chathead", {}, back, el("div.stack", { style: "gap:2px" }, el("h3", { style: "margin:0" }, th.guest_name), el("span.small.muted", {}, facts)),
        el("button.ghost.mini", { type: "button", onclick: act(async () => { await api(`/api/host/chats/${cid}/block`, { blocked: !th.blocked }); toast(th.blocked ? "Suhbat qayta ochildi" : "Suhbat yopildi: sayyoh endi yoza olmaydi"); await refresh(); }) }, th.blocked ? "Qayta ochish" : "Suhbatni yopish")),
      log,
      th.blocked ? el("div.note.warn", {}, "Bu suhbatni yopgansiz.") : composer({ words: WORDS, uploadUrl: (kind) => `/api/host/chats/${cid}/upload?kind=${kind}`, phrases: Object.keys(cfg.phrases).filter((k) => k[0] === "r").map((k) => [k, cfg.phrases[k][th.lang]]), onSend: async (p) => { await api(`/api/host/chats/${cid}`, p); await refresh(); } }));
    if (scroll) requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
    const c = data?.chats.find((x) => x.id === cid);
    if (c) { c.unread = 0; drawList(); }
  }
  async function refresh() {
    data = await api("/api/host/chats");
    drawList();
    if (open) await show(open);
    else if (data.chats.length && matchMedia("(min-width: 900px)").matches) await show(data.chats[0].id);
  }
  refresh().catch((e) => pane.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)));
  return Object.assign(box, { refresh: async () => {
    // New messages show while the provider types; files chosen but not sent are never thrown away.
    if (box.querySelector("ul.tray")?.children.length) return;
    const typing = box.querySelector(".chatpane textarea")?.value ?? "", focused = document.activeElement?.tagName === "TEXTAREA";
    await refresh();
    const t = box.querySelector(".chatpane textarea");
    if (t && typing) { t.value = typing; t.dispatchEvent(new Event("input")); }
    if (t && focused) t.focus();
  }, hasChats: () => Boolean(data?.chats.length) });
}
