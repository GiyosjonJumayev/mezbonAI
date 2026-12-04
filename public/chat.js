// The traveller's side of a conversation: messages in their own language, the words as written one tap away,
// any message in any other language, ready phrases that are exact in every language, live updates.
import { api, el, store, subscribe, toast, uzs } from "/common.js";
import { icon } from "/art.js";
import { mapLinks, slippyMap } from "/map.js";

/** Conversation links this device keeps (newest first). */
export const myChats = () => store.json("chats", []);
export const keepChat = (token) => store.set("chats", JSON.stringify([token, ...myChats().filter((x) => x !== token)].slice(0, 30)));

const day = (iso, lang) => { try { return new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "long" }).format(new Date(iso)); } catch { return iso.slice(0, 10); } };
const time = (iso, lang) => { try { return new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso)); } catch { return iso.slice(11, 16); } };

/** Photos on the whole screen: swipe, arrow keys, or the buttons. */
function viewer(items, at, words) {
  const strip = el("div.lightstrip", { tabindex: 0 }, items.map((x) => el("div", {}, el("img.photo", { src: x.url, alt: "" }))));
  const n = el("span", { role: "status" }), say = () => { n.textContent = `${at + 1} / ${items.length}`; };
  const turn = (k) => { at = (at + k + items.length) % items.length; strip.children[at].scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); say(); };
  const d = el("dialog.light", { "aria-label": words.photo, onkeydown: (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); turn(document.dir === "rtl" ? -k : k); } } }, strip,
    el("div.lightbar", {}, ...[n, items.length > 1 && el("button", { type: "button", "aria-label": "‹", onclick: () => turn(-1) }, "‹"), items.length > 1 && el("button", { type: "button", "aria-label": "›", onclick: () => turn(1) }, "›"), el("button", { type: "button", onclick: () => d.close() }, words.close)].filter(Boolean)));
  strip.onscrollend = () => { at = Math.max(0, Math.min(items.length - 1, Math.round(Math.abs(strip.scrollLeft) / strip.clientWidth))); say(); };
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  strip.children[at].scrollIntoView({ inline: "center", block: "nearest" });
  say();
}

/** Photos and videos of one message: one large, two side by side, more in a grid. */
function mediaGrid(m, words) {
  const pics = m.media.filter((x) => x.type === "image");
  return el("div.chatmedia", { dataset: { n: String(Math.min(m.media.length, 4)) } }, m.media.map((x) => x.type === "image"
    ? el("button.chatpic", { type: "button", "aria-label": `${words.photo} ${pics.indexOf(x) + 1} / ${pics.length}`, onclick: () => viewer(pics, pics.indexOf(x), words) }, el("img", { src: x.url, alt: "", loading: "lazy", decoding: "async", ...(x.w && x.h ? { width: x.w, height: x.h } : {}) }))
    : el("video", { src: x.url, poster: x.poster, controls: true, playsinline: true, preload: "metadata", "aria-label": words.video, ...(x.w && x.h ? { width: x.w, height: x.h } : {}) })));
}

/** A shared place: a small map with the pin and buttons for the phone's map apps. */
function placeCard(m, words) {
  const point = [m.place.lat, m.place.lng], mw = words.map;
  return el("div.chatplace", {}, slippyMap({ center: point, zoom: 16, markers: [{ point, kind: "pin" }], words: mw, label: m.text || words.location, height: 170 }), mapLinks(point, m.text, mw));
}

/** A ready-to-book offer from the provider. Its price is today's; the traveller books it with one tap while there is room. */
function offerCard(m, words, lang, book) {
  const o = m.offer, state = o.gone ? words.offerGone : o.past ? words.offerPast : !o.open ? words.offerFull : null;
  const when = (() => { try { return new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${o.date}T00:00:00Z`)); } catch { return o.date; } })();
  return el("div.chatoffer", {},
    el("span.small.muted.row", { style: "gap:6px" }, icon("ticket", 16), words.offerFromHost),
    o.title && el("b", { dir: "auto" }, o.title),
    el("span.small", {}, `${when}, ${o.time} · ${words.peopleN.replace("{n}", o.guests)}`),
    !o.gone && el("span", {}, el("span.small.muted", {}, `${words.priceNow}: `), el("b", {}, uzs(o.total_uzs, lang))),
    state ? el("span.badge", {}, state) : book ? el("a.btn.primary", { href: book(o) }, words.bookThis) : null);
}

/**
 * A message list with each bubble able to show the original or any other language.
 * translate(messageId, to) asks the server. words: the reader's UI words.
 */
export function bubbles({ messages, lang, otherRead, langNames, words, translate, speak, book }) {
  const out = [];
  let last = "";
  const lastMine = [...messages].reverse().find((m) => m.mine);
  for (const m of messages) {
    const d = day(m.created_at, lang);
    if (d !== last) { out.push(el("div.chatday", { role: "separator" }, d)); last = d; }
    const body = m.text ? el("p.chattext", { dir: "auto", lang: m.translated ? lang : m.lang }, m.text) : null;
    const extra = el("div.chatextra");
    let showing = "mine";
    const swap = el("button.linkish", { type: "button", "aria-pressed": "false", onclick: () => {
      showing = showing === "mine" ? "original" : "mine";
      body.textContent = showing === "original" ? m.original : m.text;
      body.lang = showing === "original" ? m.lang : lang;
      swap.setAttribute("aria-pressed", String(showing === "original"));
      swap.textContent = showing === "original" ? words.showTranslation : words.showOriginal;
    } }, words.showOriginal);
    const pick = m.text && el("select.mini", { "aria-label": words.translateTo, onchange: async () => {
      const to = pick.value;
      if (!to) return;
      try { const r = await translate(m.id, to); extra.replaceChildren(...[el("p.small", { dir: "auto", lang: to }, el("b", {}, `${langNames[to]}: `), r.text), r.untranslated && el("p.small.muted", {}, words.noTranslation)].filter(Boolean)); }
      catch (x) { toast(x.message, true); }
      pick.value = "";
    } }, el("option", { value: "" }, `${words.translateTo}…`), Object.entries(langNames).filter(([g]) => g !== lang).map(([g, n]) => el("option", { value: g }, n)));
    out.push(el(`div.bubble${m.mine ? ".mine" : ""}${m.kind !== "text" ? ".rich" : ""}`, {},
      m.kind === "media" && mediaGrid(m, words),
      m.kind === "location" && placeCard(m, words),
      m.kind === "offer" && m.offer && offerCard(m, words, lang, book),
      m.kind === "location" && !m.text && el("p.chattext", {}, icon("pin", 16), " ", words.location),
      body,
      m.text && m.untranslated && !m.mine && el("p.small.muted", {}, words.noTranslation),
      m.flags?.length > 0 && el("p.small.flag", {}, icon("shield", 14), words.hidden),
      extra,
      el("div.chatmeta", {}, el("time", { datetime: m.created_at }, time(m.created_at, lang)),
        m.translated && el("span.small", {}, words.translatedFrom.replace("{lang}", langNames[m.lang] ?? m.lang)),
        m.translated && swap,
        !m.mine && speak && body && el("button.linkish", { type: "button", onclick: () => speak(body.textContent, body.lang) }, icon("play", 14), words.listen),
        pick,
        m === lastMine && otherRead && otherRead >= m.created_at && el("span.seen", {}, "✓✓ ", words.seen))));
  }
  return out;
}

// ---- sending photos, videos and places -----------------------------------------------------------
const MAX_VIDEO = 40e6, MAX_SECONDS = 180;
/** A photo made smaller on the phone: the longest side at most 1920 px, saved as JPEG (which also drops its GPS data). */
async function preparePhoto(file) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1920 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
  return { blob, w: c.width, h: c.height };
}
/** A video's length and size, and a still from it to show before it plays. */
async function prepareVideo(file) {
  const v = document.createElement("video"), url = URL.createObjectURL(file);
  v.muted = true; v.playsInline = true; v.preload = "metadata"; v.src = url;
  try {
    await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = no; });
    let duration = v.duration;
    if (!Number.isFinite(duration)) { // recorded WebM often has no length in its header: seeking far finds it
      v.currentTime = 1e9;
      await new Promise((ok) => { v.ontimeupdate = ok; setTimeout(ok, 2500); });
      duration = Number.isFinite(v.duration) ? v.duration : null;
    }
    v.currentTime = Math.min(0.5, (duration || 1) / 2);
    await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 2500); });
    const k = Math.min(1, 720 / Math.max(v.videoWidth || 1, v.videoHeight || 1)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round((v.videoWidth || 320) * k)); c.height = Math.max(1, Math.round((v.videoHeight || 240) * k));
    c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    const poster = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8));
    return { duration, w: v.videoWidth, h: v.videoHeight, poster };
  } finally { URL.revokeObjectURL(url); }
}
/** Sends bytes with progress (fetch cannot report upload progress). */
function upload(url, blob, progress) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open("POST", url);
    x.setRequestHeader("Content-Type", "application/octet-stream");
    x.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total);
    x.onload = () => { let r = null; try { r = JSON.parse(x.responseText); } catch {} if (x.status === 200) ok(r); else no(new Error(r?.error ?? `HTTP ${x.status}`)); };
    x.onerror = () => no(new Error("Network"));
    x.send(blob);
  });
}

/** Choosing a place: the phone's position, or a tap on the map, and an optional note. */
function placeDialog(words, onPick) {
  let point = null;
  const status = el("p.small.muted", { role: "status" }, words.pickOnMap);
  const map = slippyMap({ center: [41.3, 64.6], zoom: 6, pick: (p) => { point = p; status.textContent = `${p[0].toFixed(5)}, ${p[1].toFixed(5)}`; send.disabled = false; }, words: words.map, label: words.shareLocation, height: 300 });
  const note = el("input", { maxlength: 120, placeholder: words.placeNote, "aria-label": words.placeNote, dir: "auto" });
  const mine = el("button", { type: "button", onclick: () => {
    if (!navigator.geolocation) return toast(words.noLocation, true);
    mine.disabled = true;
    navigator.geolocation.getCurrentPosition((g) => { point = [Math.round(g.coords.latitude * 1e6) / 1e6, Math.round(g.coords.longitude * 1e6) / 1e6]; map.moveTo(point, 17); status.textContent = `${point[0].toFixed(5)}, ${point[1].toFixed(5)} (±${Math.round(g.coords.accuracy)} m)`; send.disabled = false; mine.disabled = false; },
      () => { toast(words.noLocation, true); mine.disabled = false; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  } }, icon("pin", 18), words.useMyLocation);
  const send = el("button.primary", { type: "button", disabled: true, onclick: () => { d.close(); onPick({ lat: point[0], lng: point[1] }, note.value.trim()); } }, words.sendLocation);
  const d = el("dialog.placepick", { "aria-label": words.shareLocation }, el("div.stack", {},
    el("div.row.between", {}, el("h2", { style: "margin:0" }, words.shareLocation), el("button.ghost.iconbtn", { type: "button", "aria-label": words.close, onclick: () => d.close() }, "×")),
    el("div.row", {}, mine), map, status, el("label", {}, words.placeNote, note), el("div.row", {}, send, el("button", { type: "button", onclick: () => d.close() }, words.close))));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}

/**
 * A text box that grows, sends with Enter and keeps Shift+Enter for a new line; photos and videos with a preview
 * and progress before they go, and a place. uploadUrl(kind) is where the bytes go.
 */
export function composer({ words, phrases, onSend, disabled, uploadUrl, onTyping, replies = [], onOffer }) {
  const text = el("textarea", { rows: 1, maxlength: 2000, placeholder: words.writeMessage, "aria-label": words.writeMessage, dir: "auto", disabled });
  const grow = () => { text.style.height = "auto"; text.style.height = `${Math.min(160, text.scrollHeight)}px`; };
  const tray = el("ul.tray", { "aria-label": words.attach });
  let busy = false, items = [];
  const drawTray = () => tray.replaceChildren(...items.map((x) => el("li", {}, x.kind === "image" ? el("img", { src: x.preview, alt: "" }) : x.poster ? el("img", { src: URL.createObjectURL(x.poster), alt: "" }) : el("span.videoicon", { "aria-hidden": "true" }, icon("play", 30)),
    x.kind === "video" && x.duration && el("span.dur", {}, `${Math.floor(x.duration / 60)}:${String(Math.round(x.duration % 60)).padStart(2, "0")}`),
    el("span.bar", {}, x.bar), el("button.drop", { type: "button", "aria-label": words.removeFile, onclick: () => { URL.revokeObjectURL(x.preview); items = items.filter((y) => y !== x); drawTray(); } }, "×"))));
  const add = async (files) => {
    for (const f of [...files].slice(0, 6 - items.length)) {
      try {
        if (f.type.startsWith("image/")) { const p = await preparePhoto(f); items.push({ kind: "image", ...p, preview: URL.createObjectURL(p.blob), bar: el("i") }); }
        else if (f.type.startsWith("video/")) {
          if (f.size > MAX_VIDEO) { toast(words.tooBig, true); continue; }
          // A browser that cannot preview a format (HEVC on a computer, say) still sends it; the server checks the bytes.
          const p = await prepareVideo(f).catch(() => ({ duration: null, w: null, h: null, poster: null }));
          if (p.duration && p.duration > MAX_SECONDS) { toast(words.tooBig, true); continue; }
          items.push({ kind: "video", blob: f, ...p, preview: URL.createObjectURL(f), bar: el("i") });
        } else toast(words.badFile, true);
      } catch { toast(words.badFile, true); }
    }
    drawTray();
    text.focus();
  };
  const send = async (payload) => {
    if (busy) return;
    busy = true; btn.disabled = true;
    try {
      if (items.length && !payload.code && !payload.place && !payload.offer) {
        const media = [];
        for (const x of items) {
          const step = (share, base) => (v) => { x.bar.style.inlineSize = `${Math.round((base + v * share) * 100)}%`; };
          const poster = x.poster ? (await upload(uploadUrl("image"), x.poster, step(0.1, 0))).file : null;
          const r = await upload(uploadUrl(x.kind), x.blob, step(x.poster ? 0.9 : 1, x.poster ? 0.1 : 0));
          media.push({ type: x.kind, file: r.file, poster, w: x.w, h: x.h, duration: x.duration });
        }
        await onSend({ ...payload, media });
        for (const x of items) URL.revokeObjectURL(x.preview);
        items = []; drawTray();
      } else await onSend(payload);
      if (!payload.code && !payload.offer) { text.value = ""; grow(); }
    } catch (e) { toast(e.message, true); } finally { busy = false; btn.disabled = false; text.focus(); }
  };
  const ready = () => text.value.trim() || items.length;
  text.addEventListener("input", grow);
  // "Writing…" for the other side, at most every four seconds while keys are pressed.
  let told = 0;
  if (onTyping) text.addEventListener("input", () => { if (text.value.trim() && Date.now() - told > 4000) { told = Date.now(); onTyping().catch(() => {}); } });
  text.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (ready()) send({ text: text.value }); } });
  // Pasting or dropping a picture attaches it.
  text.addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) { e.preventDefault(); add(f); } });
  const file = el("input", { type: "file", accept: "image/*,video/*", multiple: true, hidden: true, onchange: () => { add(file.files); file.value = ""; } });
  const btn = el("button.primary.sendbtn", { type: "submit", "aria-label": words.send, title: words.send, disabled }, icon("next", 22));
  const tools = !disabled && uploadUrl && el("div.chattools", {},
    el("button.ghost.iconbtn", { type: "button", "aria-label": words.attach, title: words.attach, onclick: () => file.click() }, icon("image", 22)),
    el("button.ghost.iconbtn", { type: "button", "aria-label": words.shareLocation, title: words.shareLocation, onclick: () => placeDialog(words, (place, note) => send({ place, text: note })) }, icon("pin", 22)),
    onOffer && el("button.ghost.iconbtn", { type: "button", "aria-label": words.sendOffer, title: words.sendOffer, onclick: () => onOffer((offer) => send({ offer })) }, icon("ticket", 22)));
  // Saved answers go into the box, to be read over and changed before sending.
  const saved = replies.length > 0 && !disabled && el("details.savedreplies", {}, el("summary", {}, words.savedReplies),
    el("div.chips", { role: "group", "aria-label": words.savedReplies }, replies.map((r) => el("button", { type: "button", title: r.text, onclick: (e) => { text.value = r.text; grow(); e.currentTarget.closest("details").open = false; text.focus(); } }, r.title))));
  const box = el("div.composerbox", {},
    phrases.length > 0 && el("div.chips.phrases", { role: "group", "aria-label": words.quickPhrases }, phrases.map(([code, label]) => el("button", { type: "button", disabled, onclick: () => send({ code }) }, label))),
    saved,
    tray,
    el("form.chatform", { onsubmit: (e) => { e.preventDefault(); if (ready()) send({ text: text.value }); } }, tools, text, btn, file),
    el("p.small.muted.hint", {}, words.sendHint));
  box.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); box.classList.add("dropping"); } });
  box.addEventListener("dragleave", () => box.classList.remove("dropping"));
  box.addEventListener("drop", (e) => { box.classList.remove("dropping"); if (e.dataTransfer?.files.length) { e.preventDefault(); add(e.dataTransfer.files); } });
  return box;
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
  const words = { photo: t("photosTitle"), video: t("video"), location: t("location"), attach: t("attach"), shareLocation: t("shareLocation"), sendLocation: t("sendLocation"), useMyLocation: t("useMyLocation"), pickOnMap: t("pickOnMap"), placeNote: t("placeNote"), removeFile: t("removeFile"), tooBig: t("tooBig"), badFile: t("badFile"), noLocation: t("noLocation"), close: t("close"), map: { map: t("mapOf"), zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), mapOff: t("mapOff"), directions: t("directions") }, showOriginal: t("showOriginal"), showTranslation: t("showTranslation"), translateTo: t("translateTo"), translatedFrom: t("translatedFrom"), seen: t("seen"), noTranslation: t("noTranslation"), hidden: t("chatHidden"), writeMessage: t("writeMessage"), send: t("send"), sendHint: t("sendHint"), quickPhrases: t("quickPhrases"), listen: t("listen"),
    offerFromHost: t("offerFromHost"), bookThis: t("bookThis"), offerFull: t("offerFull"), offerPast: t("offerPast"), offerGone: t("offerGone"), priceNow: t("priceNow"), peopleN: t("peopleN") };
  const REPLIES = { hour: "replyHour", hours: "replyHours", day: "replyDay", days: "replyDays" };
  const writing = el("p.small.muted.typing", { role: "status" });
  let quiet = null;
  const log = el("div.chatlog", { role: "log", "aria-live": "polite", "aria-label": t("chats"), tabindex: "0" });
  const head = el("div.chathead");
  const foot = el("div");
  const draw = (scroll = true) => {
    document.title = `${c.host.name} | SilkRoad`;
    const pic = c.host.avatar ? el("img.avatar", { src: `/photos/${c.host.avatar}`, alt: "" }) : el("span.avatar", { "aria-hidden": "true" }, [...c.host.name][0].toUpperCase());
    const pickLang = el("select", { "aria-label": t("myLanguage"), onchange: async (e) => { c = await api(`/api/chats/${encodeURIComponent(token)}/lang`, { lang: e.currentTarget.value }); draw(); } }, cfg.langs.map((g) => el("option", { value: g, selected: g === c.lang }, cfg.langNames[g])));
    head.replaceChildren(el("div.who", {}, pic, el("div.stack", { style: "gap:2px" }, el("h1.h2", { style: "margin:0" }, link({ host: c.host.id }, "a", {}, c.host.name)), el("span.small.muted", {}, [cfg.providerTypes[c.host.type]?.[lang], c.host.languages?.length && c.host.languages.map((g) => cfg.langNames[g]).join(", ")].filter(Boolean).join(" · ")),
      c.host.replies && el("span.small.muted", {}, icon("clock", 14), " ", t(REPLIES[c.host.replies])))),
      el("label.langpick", {}, el("span.small.muted", {}, t("myLanguage")), pickLang));
    log.replaceChildren(...[c.booking && el("p.chatbooking", {}, icon("ticket", 16), " ", link({ b: c.booking.token }, "a", {}, `${t("chatBooking")}: ${c.booking.title ?? ""}, ${c.booking.date}, ${c.booking.time}`))].filter(Boolean),
      ...bubbles({ messages: c.messages, lang: c.lang, otherRead: c.other_read_at, langNames: cfg.langNames, words, speak: say, translate: (m, to) => api(`/api/chats/${encodeURIComponent(token)}/translate`, { message: m, to }),
        book: (o) => `/?l=${encodeURIComponent(o.listing_id)}&date=${o.date}&t=${encodeURIComponent(o.time)}&g=${o.guests}` }));
    foot.replaceChildren(c.blocked ? el("div.note.warn", { role: "status" }, t("chatBlocked")) : composer({ words, uploadUrl: (kind) => `/api/chats/${encodeURIComponent(token)}/upload?kind=${kind}`, phrases: Object.keys(cfg.phrases).filter((k) => k[0] === "q").map((k) => [k, cfg.phrases[k][c.lang]]), onSend: async (p) => { c = await api(`/api/chats/${encodeURIComponent(token)}`, p); draw(); },
      onTyping: () => api(`/api/chats/${encodeURIComponent(token)}/typing`, {}) }));
    if (scroll) requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
  };
  page(link({ my: 1 }, "a.back", {}, t("myBookings")),
    el("section.card.chatcard", {}, head, log, writing, foot),
    el("p.small.muted", {}, t("chatEmailNote")));
  draw();
  keep(subscribe(`/api/chats/${encodeURIComponent(token)}/live`, async (ev) => {
    if (ev.t === "typing") { writing.textContent = t("writing").replace("{name}", c.host.name); clearTimeout(quiet); quiet = setTimeout(() => { writing.textContent = ""; }, 6000); return; }
    if (ev.t !== "chat" && ev.t !== "back") return;
    writing.textContent = "";
    // What the visitor is typing, and the files waiting to go, survive the redraw.
    const typing = foot.querySelector("textarea")?.value ?? "", focused = document.activeElement?.tagName === "TEXTAREA", waiting = foot.querySelector("ul.tray")?.children.length;
    if (waiting) return; // never throw away chosen photos: the new message shows after sending
    c = await api(`/api/chats/${encodeURIComponent(token)}`);
    if (!alive(id)) return;
    draw();
    const box = foot.querySelector("textarea");
    if (box && typing) { box.value = typing; box.dispatchEvent(new Event("input")); }
    if (box && focused) box.focus();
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
