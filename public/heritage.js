// Historic sites: a schematic 3D model, AR, a virtual tour with an audio guide, and an AI guide to ask.
import { api, copy, el, listen, store, toast } from "/common.js";
import { icon } from "/art.js";
import { buildModel, hasModel } from "/monuments.js";
import { cameraAR, startXR, viewer, webglOk, xrSupported } from "/scene3d.js";
import { adsSection, siteMap } from "/guides.js";

// ---- speech -----------------------------------------------------------------------------------
const VOICE = { uz: "uz-UZ", en: "en-GB", ru: "ru-RU", zh: "zh-CN", ko: "ko-KR", ja: "ja-JP", tr: "tr-TR", ar: "ar-SA", de: "de-DE", fr: "fr-FR" };
const canSpeak = () => "speechSynthesis" in window;
const voices = () => (canSpeak() ? speechSynthesis.getVoices() : []);
const voiceFor = (lang) => voices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang));
/** true, false, or null while the device has not listed its voices yet. */
export const hasVoice = (lang) => (!canSpeak() ? false : voices().length ? Boolean(voiceFor(lang)) : null);
if (canSpeak()) speechSynthesis.addEventListener?.("voiceschanged", () => {});

/** Reads text aloud sentence by sentence (long utterances are cut off in some browsers). Returns a stop function. */
export function say(text, lang, onEnd) {
  if (!canSpeak()) { onEnd?.(false); return () => {}; }
  speechSynthesis.cancel();
  const parts = text.match(/[^.!?。！？]+[.!?。！？]*\s*/g) ?? [text];
  let stopped = false;
  const v = voiceFor(lang);
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p.trim());
    u.lang = v?.lang ?? VOICE[lang] ?? lang;
    if (v) u.voice = v;
    u.rate = 0.96;
    if (i === parts.length - 1) { u.onend = () => { if (!stopped) onEnd?.(true); }; u.onerror = () => { if (!stopped) onEnd?.(false); }; }
    speechSynthesis.speak(u);
  });
  return () => { stopped = true; speechSynthesis.cancel(); };
}

/** A play/stop button for any text. */
export function listenButton(text, lang, t, extra = "") {
  let stop = null;
  const b = el(`button.ghost.mini${extra}`, { type: "button", "aria-pressed": "false", onclick: () => {
    if (stop) { stop(); return done(); }
    if (hasVoice(lang) === false) return toast(t("noVoice"), true);
    b.setAttribute("aria-pressed", "true");
    b.replaceChildren(icon("pause", 18), t("stopListen"));
    stop = say(typeof text === "function" ? text() : text, lang, done);
  } }, icon("play", 18), t("listen"));
  function done() { stop = null; b.setAttribute("aria-pressed", "false"); b.replaceChildren(icon("play", 18), t("listen")); }
  return b;
}

// ---- pictures for the list: one hidden viewer draws each model once ---------------------------
const shots = new Map();
async function snapshot(site) {
  if (shots.has(site.id)) return shots.get(site.id);
  const c = el("canvas", { width: 640, height: 400, "aria-hidden": "true", style: "position:fixed;left:-9999px;width:640px;height:400px" });
  document.body.append(c);
  try {
    const v = viewer(c), m = buildModel(site.id);
    v.setModel(m.model, m.ground);
    const cam = site.thumb;
    await v.flyTo(cam, 0);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const url = c.toDataURL("image/jpeg", 0.82);
    v.dispose();
    shots.set(site.id, url);
    return url;
  } catch { return null; } finally { c.remove(); }
}
const THUMB = { chorminor: [30, 12, 44, 0, 7, 2], kalon: [35, 10, 95, 0, 21, 0], somoniylar: [35, 14, 36, 0, 6, 0], kaltaminor: [25, 10, 92, 10, 12, 0], guramir: [-25, 12, 82, 0, 15, 8], bibixonim: [20, 22, 190, 0, 10, 0], registon: [0, 28, 210, 0, 4, 0] };

// ---- passport and counts --------------------------------------------------------------------------
/** Stamps live on this device only: { site: { tour: date, here: date } }. */
const stamps = () => store.json("stamps", {});
function stamp(id, kind) {
  const all = stamps();
  if (all[id]?.[kind]) return false;
  all[id] = { ...all[id], [kind]: new Date().toISOString().slice(0, 10) };
  store.set("stamps", JSON.stringify(all));
  return true;
}
const seen = (id, kind) => api(`/api/heritage/${id}/seen`, { kind }).catch(() => {});
const km = ([a, b], [c, d]) => { const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const stampMark = (st, t) => [st?.here && el("span.badge.gold", {}, "★ ", t("visited")), st?.tour && !st?.here && el("span.badge.ok", {}, "✓ ", t("tourDone"))].filter(Boolean);

function passport(sites, t) {
  const all = stamps(), got = sites.filter((s) => all[s.id]?.tour || all[s.id]?.here).length;
  return el("section.card.passport", {}, el("div.row.between", {}, el("h2", {}, t("passport")), el("b", {}, `${got} / ${sites.length} ${t("stamps")}`)),
    el("p.muted.small", {}, t("passportText")),
    el("ol.seals", {}, sites.map((s) => { const st = all[s.id]; return el(`li${st?.here ? ".gold" : st?.tour ? ".on" : ""}`, { title: s.name }, el("span", { "aria-hidden": "true" }, st?.here ? "★" : st?.tour ? "✓" : [...s.name][0]), el("span.vh", {}, `${s.name}: ${st?.here ? t("visited") : st?.tour ? t("tourDone") : "—"}`)); })));
}

/** Join a guide's live tour with a code. */
function joinBox(ctx) {
  const { t, run, go } = ctx;
  const code = el("input.code", { required: true, maxlength: 6, minlength: 6, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", pattern: "[A-Za-z0-9]{6}", "aria-label": t("tourCode"), oninput: () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); } });
  const send = run(async () => { const r = await api(`/api/tours/${code.value}`); go({ meros: r.site, tour: r.code }); });
  return el("section.card.joincode", {}, el("h2", {}, t("joinTour")), el("p.muted.small", {}, t("joinText")),
    el("form.compose", { onsubmit: (e) => { e.preventDefault(); send({ currentTarget: e.submitter }); } }, code, el("button.primary", { type: "submit" }, t("joinTour"))));
}

// ---- the list -----------------------------------------------------------------------------------
export async function heritageList(ctx, id) {
  const { t, lang, link, page, alive } = ctx;
  const sites = await api(`/api/heritage?lang=${lang}`);
  if (!alive(id)) return;
  document.title = `${t("heritage")} | SilkRoad`;
  const gl = webglOk(), queue = [], all = stamps();
  const cards = sites.map((s) => {
    const pic = el("div.thumb3d", { "aria-hidden": "true" }, icon("dome", 46));
    if (gl && hasModel(s.id)) queue.push(async () => { const url = await snapshot({ ...s, thumb: THUMB[s.id] }); if (url) pic.replaceChildren(el("img", { src: url, alt: "" })); });
    return link({ meros: s.id }, "a.card.site", {}, pic, el("div.stack", { style: "gap:6px" }, el("div.row", { style: "gap:6px" }, ...stampMark(all[s.id], t)), el("h2.sm", {}, s.name), el("p.small.muted", {}, `${s.city} · ${s.era}`), el("p.small.clamp", {}, s.summary)));
  });
  page(el("div.stack", { style: "gap:8px" }, el("h1", {}, t("heritageTitle")), el("p.muted", { style: "max-width:62ch" }, t("heritageText"))),
    sites.some((s) => s.lang !== lang) && el("p.note", {}, t(sites.some((s) => s.translating) ? "translatingNote" : "englishNote")),
    el("div.grid.sites", {}, cards),
    el("div.two.even", {}, passport(sites, t), joinBox(ctx)),
    el("section.card.firms", {}, el("div.row", {}, icon("people", 24), el("h2", {}, ctx.t("guidesTitle"))), el("p", {}, ctx.t("guidesText")), el("div", {}, link({ gidlar: 1 }, "a.btn.primary", {}, ctx.t("guidesTitle")))),
    el("section.card.firms", {}, el("div.row", {}, icon("people", 24), el("h2", {}, t("forFirms"))), el("p", { style: "max-width:70ch" }, t("forFirmsText"))));
  for (const job of queue) { if (!alive(id)) return; await job(); }
}

// ---- one site -----------------------------------------------------------------------------------
export async function heritageSite(ctx, id, sid) {
  const { t, lang, link, page, alive, keep, card, run, embedded } = ctx;
  const s = await api(`/api/heritage/${encodeURIComponent(sid)}?lang=${lang}`);
  if (!alive(id)) return;
  document.title = `${s.name} | SilkRoad`;
  seen(s.id, embedded ? "embed" : "view");
  let variant = "now", at = 0, playing = false, stopVoice = null, wait = 0, lead = null, sendCam = 0;
  const visited = new Set();
  const stopAll = () => { playing = false; clearTimeout(wait); stopVoice?.(); stopVoice = null; };
  keep(stopAll);
  /** While this phone leads a group, every move goes to the followers. */
  const tell = (x) => { if (lead) api(`/api/tours/${lead.code}`, { key: lead.key, ...x }).then((r) => lead && (lead.count.textContent = `${r.followers} ${t("followers")}`)).catch(() => {}); };

  // The 3D stage, with numbered points for the stops.
  const canvas = el("canvas.scene", { tabindex: "0", role: "img", "aria-label": `${t("model3d")}: ${s.name}`, "aria-describedby": "how3d" });
  const dots = el("div.hotspots");
  const stage = el("div.stage3d", {}, canvas, dots);
  let v = null;
  const seg = s.variants && el("div.seg", { role: "group", "aria-label": t("model3d") }, Object.entries(s.variants).map(([k, label]) => el("button", { type: "button", dataset: { v: k }, "aria-pressed": String(k === "now"), onclick: () => { setVariant(k); tell({ variant: k }); } }, label)));
  const lights = el("div.seg", { role: "group", "aria-label": t("lightLabel") }, [["day", "lightDay"], ["sunset", "lightSunset"], ["night", "lightNight"]].map(([k, label]) => el("button", { type: "button", dataset: { v: k }, "aria-pressed": String(k === "day"), onclick: () => { setLight(k); tell({ light: k }); } }, t(label))));
  const pins = s.stops.map((st, i) => el("button.pin", { type: "button", "aria-label": `${t("stopN")} ${i + 1}: ${st.title}`, title: st.title, onclick: () => { stopAll(); show(i, false); } }, String(i + 1)));
  dots.append(...pins);
  function setVariant(k) {
    if (!v) return;
    const m = buildModel(s.id, k);
    v.setModel(m.model, m.ground);
    variant = k;
    for (const b of seg?.querySelectorAll("button") ?? []) b.setAttribute("aria-pressed", String(b.dataset.v === k));
  }
  function setLight(k) {
    v?.setLight(k);
    for (const b of lights.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.v === k));
  }
  const place = (project) => {
    const shown = [];
    // The current stop first, so a point that would cover it is the one hidden.
    for (const i of [at, ...s.stops.keys()].filter((x, k, a) => a.indexOf(x) === k)) {
      const st = s.stops[i], pin = pins[i], p = st.v && st.v !== variant ? null : project(st.cam.slice(3));
      if (!p || p[0] < 16 || p[1] < 16 || p[0] > canvas.clientWidth - 16 || p[1] > canvas.clientHeight - 16 || shown.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 34)) { pin.hidden = true; continue; }
      shown.push(p);
      pin.hidden = false;
      pin.style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px)`;
    }
  };
  if (webglOk() && hasModel(s.id)) {
    try {
      v = viewer(canvas, { onFrame: place, onMove: (w) => { if (!lead) return; clearTimeout(sendCam); sendCam = setTimeout(() => tell({ cam: [w.yaw, w.pitch, w.dist, ...w.target] }), 300); } });
      keep(() => v.dispose());
      setVariant("now");
      v.flyTo(s.stops.filter((x) => !x.v).reduce((a, x) => (x.cam[2] > a.cam[2] ? x : a)).cam, 0); // start from the widest view
      v.spin(true);
    } catch (e) { console.error(e); v = null; }
  }
  if (!v) stage.replaceChildren(el("div.note", {}, t("noWebgl")));
  const full = v && document.fullscreenEnabled && el("button.ghost.mini", { type: "button", onclick: () => (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen().catch(() => {})) }, icon("expand", 18), t("fullscreen"));
  const arBtn = v && el("button.primary", { type: "button", onclick: run(() => { seen(s.id, "ar"); return openAR(ctx, s, variant); }) }, icon("camera", 20), t("viewAR"));
  if (v) stage.append(el("div.tools", {}, seg, lights, el("span.grow"), full));

  // The tour: stops, with the camera flying and the guide speaking.
  const now = el("div.stopnow", { "aria-live": "polite" });
  const list = el("ol.stops", {}, s.stops.map((st, i) => el("li", {}, el("button", { type: "button", onclick: () => { stopAll(); show(i, false); } }, el("span.n", {}, String(i + 1)), st.title))));
  const playBtn = el("button.primary", { type: "button", onclick: () => { if (playing) { stopAll(); mark(); tell({ playing: false }); } else play(); } });
  const mark = () => {
    list.querySelectorAll("button").forEach((b, i) => (i === at ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    pins.forEach((p, i) => p.classList.toggle("on", i === at));
    playBtn.replaceChildren(icon(playing ? "pause" : "play", 20), t(playing ? "pause" : "playTour"));
  };
  const mine = stamps()[s.id], badges = el("div.row", { style: "gap:6px" }, ...stampMark(mine, t));
  const reward = (kind) => { if (stamp(s.id, kind)) { toast(`${t("stampEarned")} ${kind === "here" ? t("visited") : t("tourDone")}`); badges.replaceChildren(...stampMark(stamps()[s.id], t)); } };
  function show(i, speak, remote = false, fly = true) {
    at = (i + s.stops.length) % s.stops.length;
    const st = s.stops[at];
    visited.add(at);
    if (visited.size === s.stops.length && !show.done) { show.done = true; seen(s.id, "finish"); reward("tour"); }
    if (v && fly) { const want = st.v ?? (s.variants && speak ? "now" : variant); if (want !== variant) setVariant(want); v.flyTo(st.cam); }
    now.replaceChildren(el("h3", {}, `${at + 1}. ${st.title}`), el("p", { dir: "auto" }, st.text), el("div.row", {}, listenButton(() => `${st.title}. ${st.text}`, s.lang, t)));
    mark();
    if (!remote) tell({ stop: at, playing, variant: st.v ?? variant });
    if (!speak) return;
    const next = () => { if (!playing || remote) return; if (at === s.stops.length - 1) { playing = false; mark(); tell({ playing: false }); return; } wait = setTimeout(() => show(at + 1, true), 900); };
    if (hasVoice(s.lang) === false) { if (!show.warned) { toast(t("noVoice")); show.warned = true; } if (!remote) wait = setTimeout(next, Math.max(6000, st.text.length * 65)); }
    else stopVoice = say(`${st.title}. ${st.text}`, s.lang, next);
  }
  function play() { playing = true; seen(s.id, "tour"); show(at, true); }
  show(0, false, true, false); // the first stop is listed, but the camera stays on the wide view
  visited.clear();

  // Lead a group: a code and a QR; the followers' phones mirror this one.
  const leadBox = el("div.leadbox");
  const startLead = run(async () => {
    const r = await api("/api/tours", { site: s.id });
    const url = `${location.origin}/?meros=${s.id}&tour=${r.code}`;
    lead = { code: r.code, key: r.key, count: el("span.muted", { "aria-live": "polite" }, `0 ${t("followers")}`) };
    store.set(`lead.${s.id}`, JSON.stringify({ code: r.code, key: r.key }));
    drawLead(url);
    tell({ stop: at, variant, light: v?.light ?? "day" });
  });
  function drawLead(url) {
    const poll = setInterval(() => lead && api(`/api/tours/${lead.code}`).then((x) => (lead.count.textContent = `${x.followers} ${t("followers")}`)).catch(() => { clearInterval(poll); }), 8000);
    keep(() => clearInterval(poll));
    leadBox.replaceChildren(el("div.lead", {}, el("img.qr", { src: `/api/qr.svg?text=${encodeURIComponent(url)}`, alt: `${t("tourCode")}: ${lead.code}`, width: 132, height: 132 }),
      el("div.stack", { style: "gap:6px" }, el("span.small.muted", {}, t("tourCode")), el("b.tourcode", {}, lead.code), lead.count,
        el("div.row", {}, el("button.ghost.mini", { type: "button", onclick: () => copy(url).then(() => toast(t("copied"))) }, icon("share", 18), url.replace(/^https?:\/\//, "").slice(0, 34) + "…"),
          el("button.ghost.mini", { type: "button", onclick: run(async () => { await api(`/api/tours/${lead.code}/end`, { key: lead.key }).catch(() => {}); clearInterval(poll); lead = null; store.set(`lead.${s.id}`, null); leadBox.replaceChildren(leadStart); }) }, t("endTour"))))));
  }
  const leadStart = el("div.stack", { style: "gap:8px" }, el("p.small.muted", {}, t("leadText")), el("div", {}, el("button", { type: "button", onclick: startLead }, icon("people", 20), t("leadTour"))));
  leadBox.append(leadStart);
  const kept = store.json(`lead.${s.id}`, null);
  if (kept && !embedded) api(`/api/tours/${kept.code}`).then(() => { lead = { ...kept, count: el("span.muted", { "aria-live": "polite" }, `… ${t("followers")}`) }; drawLead(`${location.origin}/?meros=${s.id}&tour=${kept.code}`); }).catch(() => store.set(`lead.${s.id}`, null));

  // Follow a guide: this phone mirrors theirs and reads each stop in this visitor's language.
  const code = ctx.query().get("tour");
  const banner = code && el("div.note.follow", { role: "status" }, el("b", {}, t("following")), el("span.muted", {}, `${t("tourCode")}: ${code.toUpperCase()}`), el("span.grow"),
    canSpeak() && el("button.mini", { type: "button", onclick: (e) => { say(" ", lang); e.currentTarget.remove(); } }, icon("play", 18), t("soundOn")),
    link({ meros: s.id }, "a.btn.ghost.mini", {}, t("leave")));
  if (code) {
    let seq = -1, lastStop = -1;
    const stop = listen(`/api/tours/${encodeURIComponent(code)}/live`, (ev) => {
      if (ev.t === "end") { toast(t("tourEnded")); banner?.remove(); stop(); return; }
      if (ev.t !== "state" || ev.seq <= seq) return;
      seq = ev.seq;
      if (ev.site !== s.id) { ctx.go({ meros: ev.site, tour: ev.code }); return; }
      if (ev.variant !== variant) setVariant(ev.variant);
      if (v && ev.light !== v.light) setLight(ev.light);
      if (ev.stop !== lastStop || ev.playing !== playing) { lastStop = ev.stop; stopAll(); playing = ev.playing; show(ev.stop, ev.playing, true); }
      else if (ev.cam && v) v.flyTo(ev.cam, 500);
    });
    keep(stop);
  }

  // The guide.
  const log = el("ul.chat.plain", { "aria-live": "polite" }), turns = [];
  const qBox = el("input", { required: true, maxlength: 400, autocomplete: "off", "aria-label": t("yourQuestion"), placeholder: t("guideText"), dir: "auto" });
  const chips = el("div.chips", {});
  const setChips = (qs) => chips.replaceChildren(...qs.map((q) => el("button", { type: "button", onclick: () => ask(q) }, q)));
  setChips([t("guideQ1"), t("guideQ2"), t("guideQ3")]);
  const ask = async (q) => {
    q = q.trim();
    if (!q) return;
    const me = el("li.msg.me", { dir: "auto" }, q), reply = el("li.msg.thinking", {}, t("guideThinking"));
    log.append(me, reply);
    qBox.value = "";
    try {
      const r = await api(`/api/heritage/${s.id}/ask`, { question: q, lang, history: turns.slice(-4) });
      turns.push({ q, a: r.answer });
      reply.classList.remove("thinking");
      reply.replaceChildren(el("p", { dir: "auto", lang: r.lang }, r.answer), el("div.row", {}, listenButton(r.answer, r.lang, t)));
      if (r.suggestions?.length) setChips(r.suggestions);
    } catch (e) { reply.classList.remove("thinking"); reply.replaceChildren(el("p.note.bad", { role: "alert" }, ctx.why(e))); }
    reply.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const guide = el("section.card.guide", {}, el("div.row", {}, icon("spark", 24), el("h2", {}, t("guide"))), el("p.muted.small", {}, s.ai ? t("guideText") : t("guideNotes")), log, chips,
    el("form.compose", { onsubmit: (e) => { e.preventDefault(); ask(qBox.value); } }, qBox, el("button.primary", { type: "submit" }, t("askGuide"))));

  // "I'm here": a gold stamp for standing next to the monument.
  const here = !embedded && "geolocation" in navigator && el("button.ghost", { type: "button", onclick: () => navigator.geolocation.getCurrentPosition(
    (p) => { const d = km([p.coords.latitude, p.coords.longitude], s.geo); d <= 0.5 ? reward("here") : toast(t("tooFar").replace("{km}", d < 10 ? d.toFixed(1) : String(Math.round(d)))); },
    () => toast(t("noLocation"), true), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }) }, icon("pin", 18), t("imHere"));

  const tourCard = el("section.card.tour", {}, el("div.row.between", {}, el("h2", {}, t("vtour")), el("div.row", {}, el("button.ghost.iconbtn", { type: "button", "aria-label": t("prevStop"), title: t("prevStop"), onclick: () => { stopAll(); show(at - 1, false); } }, icon("prev", 20)), playBtn, el("button.ghost.iconbtn", { type: "button", "aria-label": t("nextStop"), title: t("nextStop"), onclick: () => { stopAll(); show(at + 1, false); } }, icon("next", 20)))), list, now);
  const head = el("div.stack", { style: "gap:10px" }, el("h1", {}, s.name),
    el("ul.specs", {}, el("li", {}, icon("pin", 20), s.city), el("li", {}, icon("calendar", 20), s.era), s.height && el("li", {}, icon("dome", 20), `${t("height")}: ~${s.height} m`)), badges,
    s.lang !== lang && el("p.note", {}, t(s.translating ? "translatingNote" : "englishNote")));
  const how = el("p.small.muted", { id: "how3d" }, v ? `${t("schematic")} ${t("controls3d")}` : t("schematic"));

  if (embedded) { // inside a tour company's website: the model, the tour, the guide, and a way to the full page
    page(el("div.row.between", {}, el("h1.h2", {}, s.name), el("a.small", { href: `/?meros=${s.id}&lang=${lang}`, target: "_blank", rel: "noopener" }, t("openOnSilkroad"))),
      s.lang !== lang && el("p.note", {}, t(s.translating ? "translatingNote" : "englishNote")),
      el("div.two.heritage", {}, el("div.stack", { style: "gap:12px" }, stage, how), el("div.stack", { style: "gap:14px" }, tourCard, guide)));
    return;
  }
  const embedCode = `<iframe src="${location.origin}/?meros=${s.id}&embed=1&lang=${lang}" width="100%" height="640" style="border:0;border-radius:16px" loading="lazy" allow="fullscreen; xr-spatial-tracking" title="${s.name}"></iframe>`;
  const nearby = el("section.stack", { style: "gap:14px" }), tickets = el("section.stack.tickets", { style: "gap:12px" }), rides = el("section.stack", { style: "gap:12px" });
  page(link({ meros: 1 }, "a.back", {}, t("heritage")), banner, head, tickets,
    el("div.two.heritage", {},
      el("div.stack", { style: "gap:14px" }, stage, how,
        el("div.row", {}, arBtn, listenButton(() => s.summary, s.lang, t), here, el("a.btn.ghost", { href: `https://www.google.com/maps/search/?api=1&query=${s.geo.join(",")}`, target: "_blank", rel: "noopener noreferrer" }, icon("pin", 18), t("openMap"))),
        el("p", { dir: "auto", style: "font-size:1.08rem;max-width:66ch" }, s.summary),
        el("section.card", {}, el("h2", {}, t("facts")), el("ul.facts", {}, s.facts.map((f) => el("li", { dir: "auto" }, f)))),
        siteMap(ctx, s.geo, s.name)),
      el("div.stack", { style: "gap:18px" }, tourCard, guide)),
    !code && adsSection(ctx, { site: s.id }),
    rides,
    nearby,
    !code && el("section.card.firms", {}, el("div.row", {}, icon("people", 24), el("h2", {}, t("forFirms"))), el("p", { style: "max-width:70ch" }, t("forFirmsText")),
      el("div.two.even", {}, el("div.stack", { style: "gap:10px" }, el("h3", {}, t("leadTour")), leadBox),
        el("div.stack", { style: "gap:10px" }, el("h3", {}, t("embedCode")), el("textarea.codebox", { readonly: true, rows: 4, "aria-label": t("embedCode"), onfocus: (e) => e.currentTarget.select() }, embedCode),
          el("div", {}, el("button.ghost.mini", { type: "button", onclick: () => copy(embedCode).then(() => toast(t("copied"))) }, icon("share", 18), t("copyCode")))))));

  const [all, transfers] = await Promise.all([api(`/api/listings?log=0&region=${encodeURIComponent(s.region)}&lang=${lang}`).catch(() => []), api(`/api/listings?log=0&category=transfer&lang=${lang}`).catch(() => [])]);
  if (!alive(id)) return;
  const counted = (l) => { const c = card(l); c.addEventListener("click", () => seen(s.id, "click"), { capture: true }); return c; };
  // Entry tickets for this very site, first; then ways to get here; then experiences nearby.
  const own = all.filter((l) => l.category === "ticket" && l.site_id === s.id);
  if (own.length) tickets.replaceChildren(el("div.row", { style: "gap:10px" }, icon("ticket", 24), el("h2", { style: "margin:0" }, t("entryTickets"))), el("p.muted.small", {}, t("ticketsNote")), el("div.grid", {}, own.map(counted)));
  const arrive = transfers.filter((l) => l.route?.to_region === s.region);
  if (arrive.length) rides.replaceChildren(el("div.row", { style: "gap:10px" }, icon("route", 24), el("h2", { style: "margin:0" }, t("transfersTitle"))), el("div.grid", {}, arrive.slice(0, 4).map(counted)));
  const exp = all.filter((l) => !["ticket", "transfer"].includes(l.category));
  if (exp.length) {
    const cards = exp.slice(0, 4).map((l) => { const c = card(l); c.addEventListener("click", () => seen(s.id, "click"), { capture: true }); return c; });
    nearby.replaceChildren(el("div.stack", { style: "gap:4px" }, el("h2", {}, t("nearby")), el("p.muted", {}, t("nearbyText"))), el("div.grid", {}, cards));
  }
}

// ---- AR -----------------------------------------------------------------------------------------
async function openAR(ctx, s, variant) {
  const { t } = ctx;
  const m = buildModel(s.id, variant);
  if (await xrSupported()) {
    // WebXR: choose the size first, then the browser takes over the screen.
    const scale = await new Promise((done) => {
      const d = el("dialog.arpick", { "aria-label": t("viewAR") }, el("form.stack", { method: "dialog" }, el("h2", {}, t("viewAR")), el("p.muted", {}, t("arHint")),
        el("div.row", {}, el("button.primary", { value: "table" }, t("arTable")), el("button", { value: "real" }, t("arReal")), el("button.ghost", { value: "" }, t("close")))));
      d.onclose = () => { d.remove(); done(d.returnValue); };
      document.body.append(d);
      d.showModal();
    });
    if (!scale) return;
    const canvas = el("canvas", { style: "position:fixed;inset:0;width:100%;height:100%" }), hint = el("p", {}, t("arHint"));
    const overlay = el("div.aroverlay", {}, hint, el("div.row", {}, el("button", { type: "button", "data-turn": "-1", "aria-label": t("turnModel") }, "⟲"), el("button", { type: "button", "data-turn": "1", "aria-label": t("turnModel") }, "⟳"), el("button.primary", { type: "button", onclick: () => session?.end() }, t("close"))));
    document.body.append(canvas, overlay);
    let session;
    const v = viewer(canvas);
    v.setModel(m.model, null);
    try { await startXR(v, { scale, overlay, onStart: (x) => { session = x; }, onPlaced: () => { hint.hidden = true; } }); }
    catch (e) { console.error(e); toast(t("arNoCamera"), true); }
    finally { v.dispose(); canvas.remove(); overlay.remove(); }
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) return toast(t("arNoCamera"), true);
  // Camera AR: the camera picture with the monument drawn in front, real size, steered by the gyroscope.
  const video = el("video", { playsinline: "", muted: "", autoplay: "" }), canvas = el("canvas");
  const d = el("dialog.ar", { "aria-label": `${t("viewAR")}: ${s.name}` }, video, canvas, el("div.aroverlay", {}, el("p", {}, t("arCamHint")), el("button.primary", { type: "button", onclick: () => d.close() }, t("close"))));
  document.body.append(d);
  d.showModal();
  const v = viewer(canvas);
  v.setModel(m.model, null);
  let stop = null;
  d.onclose = () => { stop?.(); v.dispose(); d.remove(); };
  try { stop = await cameraAR(v, video, {}); }
  catch (e) { console.error(e); d.close(); toast(t("arNoCamera"), true); }
}

/** For an offer page: the historic sites in the same region, as small links. */
export async function sitesIn(region, lang) {
  const all = await api(`/api/heritage?lang=${lang}`).catch(() => []);
  return all.filter((x) => x.region === region);
}
