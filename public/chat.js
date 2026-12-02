// The traveller's side of a conversation: messages in their own language, the words as written one tap away,
// any message in any other language, ready phrases that are exact in every language, live updates.
import { api, el, store, subscribe, toast } from "/common.js";
import { icon } from "/art.js";

/** Conversation links this device keeps (newest first). */
export const myChats = () => store.json("chats", []);
export const keepChat = (token) => store.set("chats", JSON.stringify([token, ...myChats().filter((x) => x !== token)].slice(0, 30)));

const day = (iso, lang) => { try { return new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "long" }).format(new Date(iso)); } catch { return iso.slice(0, 10); } };
const time = (iso, lang) => { try { return new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso)); } catch { return iso.slice(11, 16); } };

/**
 * A message list with each bubble able to show the original or any other language.
 * translate(messageId, to) asks the server. words: the reader's UI words.
 */
export function bubbles({ messages, lang, otherRead, langNames, words, translate, speak }) {
  const out = [];
  let last = "";
  const lastMine = [...messages].reverse().find((m) => m.mine);
  for (const m of messages) {
    const d = day(m.created_at, lang);
    if (d !== last) { out.push(el("div.chatday", { role: "separator" }, d)); last = d; }
    const body = el("p.chattext", { dir: "auto", lang: m.translated ? lang : m.lang }, m.text);
    const extra = el("div.chatextra");
    let showing = "mine";
    const swap = el("button.linkish", { type: "button", "aria-pressed": "false", onclick: () => {
      showing = showing === "mine" ? "original" : "mine";
      body.textContent = showing === "original" ? m.original : m.text;
      body.lang = showing === "original" ? m.lang : lang;
      swap.setAttribute("aria-pressed", String(showing === "original"));
      swap.textContent = showing === "original" ? words.showTranslation : words.showOriginal;
    } }, words.showOriginal);
    const pick = el("select.mini", { "aria-label": words.translateTo, onchange: async () => {
      const to = pick.value;
      if (!to) return;
      try { const r = await translate(m.id, to); extra.replaceChildren(...[el("p.small", { dir: "auto", lang: to }, el("b", {}, `${langNames[to]}: `), r.text), r.untranslated && el("p.small.muted", {}, words.noTranslation)].filter(Boolean)); }
      catch (x) { toast(x.message, true); }
      pick.value = "";
    } }, el("option", { value: "" }, `${words.translateTo}…`), Object.entries(langNames).filter(([g]) => g !== lang).map(([g, n]) => el("option", { value: g }, n)));
    out.push(el(`div.bubble${m.mine ? ".mine" : ""}`, {}, body,
      m.untranslated && !m.mine && el("p.small.muted", {}, words.noTranslation),
      m.flags?.length > 0 && el("p.small.flag", {}, icon("shield", 14), words.hidden),
      extra,
      el("div.chatmeta", {}, el("time", { datetime: m.created_at }, time(m.created_at, lang)),
        m.translated && el("span.small", {}, words.translatedFrom.replace("{lang}", langNames[m.lang] ?? m.lang)),
        m.translated && swap,
        !m.mine && speak && el("button.linkish", { type: "button", onclick: () => speak(body.textContent, body.lang) }, icon("play", 14), words.listen),
        pick,
        m === lastMine && otherRead && otherRead >= m.created_at && el("span.seen", {}, "✓✓ ", words.seen))));
  }
  return out;
}

/** A text box that grows, sends with Enter and keeps Shift+Enter for a new line. */
export function composer({ words, phrases, phraseLang, onSend, disabled }) {
  const text = el("textarea", { rows: 1, maxlength: 2000, placeholder: words.writeMessage, "aria-label": words.writeMessage, dir: "auto", disabled });
  const grow = () => { text.style.height = "auto"; text.style.height = `${Math.min(160, text.scrollHeight)}px`; };
  let busy = false;
  const send = async (payload) => {
    if (busy) return;
    busy = true; btn.disabled = true;
    try { await onSend(payload); if (!payload.code) { text.value = ""; grow(); } } catch (e) { toast(e.message, true); } finally { busy = false; btn.disabled = false; text.focus(); }
  };
  text.addEventListener("input", grow);
  text.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (text.value.trim()) send({ text: text.value }); } });
  const btn = el("button.primary.sendbtn", { type: "submit", "aria-label": words.send, title: words.send, disabled }, icon("next", 22));
  return el("div.composerbox", {},
    phrases.length > 0 && el("div.chips.phrases", { role: "group", "aria-label": words.quickPhrases }, phrases.map(([code, label]) => el("button", { type: "button", disabled, onclick: () => send({ code }) }, label))),
    el("form.chatform", { onsubmit: (e) => { e.preventDefault(); if (text.value.trim()) send({ text: text.value }); } }, text, btn),
    el("p.small.muted.hint", {}, words.sendHint));
}

const say = (text, lang) => {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  speechSynthesis.speak(u);
};

/** The conversation page: /?chat=<link>. */
export async function chatPage(ctx, id, token) {
  const { t, cfg, page, alive, keep, link, lang } = ctx;
  let c = await api(`/api/chats/${encodeURIComponent(token)}`);
  if (!alive(id)) return;
  keepChat(token);
  // The page language follows the conversation unless the visitor changed it in the page.
  const words = { showOriginal: t("showOriginal"), showTranslation: t("showTranslation"), translateTo: t("translateTo"), translatedFrom: t("translatedFrom"), seen: t("seen"), noTranslation: t("noTranslation"), hidden: t("chatHidden"), writeMessage: t("writeMessage"), send: t("send"), sendHint: t("sendHint"), quickPhrases: t("quickPhrases"), listen: t("listen") };
  const log = el("div.chatlog", { role: "log", "aria-live": "polite", "aria-label": t("chats"), tabindex: "0" });
  const head = el("div.chathead");
  const foot = el("div");
  const draw = (scroll = true) => {
    document.title = `${c.host.name} | SilkRoad`;
    const pic = c.host.avatar ? el("img.avatar", { src: `/photos/${c.host.avatar}`, alt: "" }) : el("span.avatar", { "aria-hidden": "true" }, [...c.host.name][0].toUpperCase());
    const pickLang = el("select", { "aria-label": t("myLanguage"), onchange: async (e) => { c = await api(`/api/chats/${encodeURIComponent(token)}/lang`, { lang: e.currentTarget.value }); draw(); } }, cfg.langs.map((g) => el("option", { value: g, selected: g === c.lang }, cfg.langNames[g])));
    head.replaceChildren(el("div.who", {}, pic, el("div.stack", { style: "gap:2px" }, el("h1.h2", { style: "margin:0" }, link({ host: c.host.id }, "a", {}, c.host.name)), el("span.small.muted", {}, [cfg.providerTypes[c.host.type]?.[lang], c.host.languages?.length && c.host.languages.map((g) => cfg.langNames[g]).join(", ")].filter(Boolean).join(" · ")))),
      el("label.langpick", {}, el("span.small.muted", {}, t("myLanguage")), pickLang));
    log.replaceChildren(...bubbles({ messages: c.messages, lang: c.lang, otherRead: c.other_read_at, langNames: cfg.langNames, words, speak: say, translate: (m, to) => api(`/api/chats/${encodeURIComponent(token)}/translate`, { message: m, to }) }));
    foot.replaceChildren(c.blocked ? el("div.note.warn", { role: "status" }, t("chatBlocked")) : composer({ words, phrases: Object.keys(cfg.phrases).filter((k) => k[0] === "q").map((k) => [k, cfg.phrases[k][c.lang]]), onSend: async (p) => { c = await api(`/api/chats/${encodeURIComponent(token)}`, p); draw(); } }));
    if (scroll) requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
  };
  page(link({ my: 1 }, "a.back", {}, t("myBookings")),
    el("section.card.chatcard", {}, head, log, foot),
    el("p.small.muted", {}, t("chatEmailNote")));
  draw();
  keep(subscribe(`/api/chats/${encodeURIComponent(token)}/live`, async (ev) => {
    if (ev.t !== "chat" && ev.t !== "back") return;
    if (document.activeElement?.tagName === "TEXTAREA" && document.activeElement.value) { c = await api(`/api/chats/${encodeURIComponent(token)}`); const keepText = document.activeElement.value; draw(); const box = foot.querySelector("textarea"); if (box) { box.value = keepText; box.focus(); } return; }
    c = await api(`/api/chats/${encodeURIComponent(token)}`);
    if (alive(id)) draw();
  }));
}

/** The conversations of this device and of a signed-in traveller, for "My bookings". */
export async function chatList(ctx, signedIn) {
  const { t, cfg, link } = ctx;
  const [mine, theirs] = await Promise.all([myChats().length ? api("/api/chats/list", { tokens: myChats() }).catch(() => []) : [], signedIn ? api("/api/guest/chats").catch(() => []) : []]);
  const all = [...mine];
  for (const x of theirs) if (!all.some((y) => y.id === x.id)) { all.push(x); keepChat(x.token); }
  if (!all.length) return null;
  all.sort((a, b) => (a.last_at < b.last_at ? 1 : -1));
  return el("section.stack", { style: "gap:12px" }, el("h2", {}, t("chats")),
    el("ul.chatlist", {}, all.map((x) => el("li", {}, link({ chat: x.token }, "a.chatrow", {},
      x.host.avatar ? el("img.avatar", { src: `/photos/${x.host.avatar}`, alt: "" }) : el("span.avatar", { "aria-hidden": "true" }, [...x.host.name][0].toUpperCase()),
      el("span.stack", { style: "gap:2px" }, el("b", {}, x.host.name), el("span.small.muted", {}, cfg.providerTypes[x.host.type]?.[ctx.lang] ?? "")),
      x.unread > 0 && el("span.count", { "aria-label": `${x.unread} ${t("newMessage")}` }, String(x.unread)))))));
}
