// A promo video played straight from photos, in any of the ten languages, by the same engine as the video studio
// (promoscene.js). Nothing is downloaded but the photos: the picture is drawn and the music composed in this browser,
// so one offer or one region has a video in every language without a file for each.
import { api, el } from "/common.js";
import { icon } from "/art.js";
import { compose } from "/promomusic.js";
import { paint, pattern, plan, ready, sizeOf } from "/promoscene.js";
import { render } from "/promorender.js";

const RATE = 48000;
/** A picture decoded once, at most 1920 pixels across: an <img> may be decoded again on every frame, which makes a file slow. */
async function still(src, max = 1920) {
  const i = new Image(); i.src = src; await i.decode();
  const iw = i.naturalWidth || max, ih = i.naturalHeight || max, k = Math.min(1, max / Math.max(iw, ih)); // an SVG may have no size of its own
  const c = document.createElement("canvas"); c.width = Math.round(iw * k); c.height = Math.round(ih * k);
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, c.width, c.height);
  return createImageBitmap(c);
}
/** What kind of video an offer gets, its look and its music. */
export const KIND_OF = { tour: "tour", ticket: "tour", transfer: "tour", village: "tour", cooking: "food", bread: "food" };
export const STYLE_OF = { pottery: "koshin", ikat: "ikat", embroidery: "suzani", carpet: "ikat", cooking: "suzani", bread: "ikat", wood: "oq", metal: "koshin", village: "suzani", tour: "suzani", ticket: "suzani", transfer: "koshin" };
const MUSIC_OF = { food: "karvon", tour: "karvon", craft: "dutor" };
const REGION_CITY = { samarqand: "samarqand", buxoro: "buxoro", xorazm: "xiva", toshkent: "toshkent", qashqadaryo: "shahrisabz", fargona: "fargona", qoraqalpogiston: "nukus", surxondaryo: "termiz" };

/** The city a video names: the town of the offer when it is known, else the region's main city. */
export function cityOf(place, region, cities) {
  const where = String(place ?? "").toLowerCase();
  return Object.entries(cities ?? {}).find(([, v]) => Object.values(v).some((n) => n && where.includes(n.toLowerCase())))?.[0] ?? REGION_CITY[region] ?? (place || region);
}
let cities;
const citiesOnce = () => (cities ??= api("/api/promo").then((r) => r.cities).catch(() => ({})));

/**
 * `photos`: image addresses in the order of the video. `name(lang)`: the title shown. `credits`: photo ids whose
 * authors close the video. `words`: { lang, langs, langNames, t } for the controls. `kind`, `place`, `region`, `style`.
 * Optional: `format` (reel, square, wide), `hook()` the viewer's own opening words, `qr` an address for a QR code on the
 * last card, `contact` a line under it. `box.make(options)` renders the video as a file in the chosen language.
 */
export function promoPlayer({ photos, name, kind = "craft", place, region, style = "suzani", music, credits = [], lang, langs, langNames, t, wide = !matchMedia("(max-width: 700px)").matches, format: shape, hook, qr, contact = "" }) {
  const format = shape ?? (wide ? "wide" : "reel"), { w, h } = sizeOf(format, format === "wide" ? 540 : 480);
  const canvas = el("canvas.promocanvas", { width: w, height: h, role: "img", "aria-label": t("vTitle") });
  const big = el("button.promobig", { type: "button", "aria-label": t("vPlay"), onclick: () => toggle() }, icon("play", 34));
  const playBtn = el("button.icon", { type: "button", "aria-label": t("vPlay"), onclick: () => toggle() }, icon("play", 20));
  const seek = el("input", { type: "range", min: 0, max: 1, step: 0.01, value: 0, "aria-label": t("vTime"), oninput: () => { started = true; at = Number(seek.value); if (playing) { sound(false); sound(true); t0 = performance.now() - at * 1000; } draw(); } });
  const clock = el("span.promoclock", {}, "0:00");
  const muteBtn = el("button.icon", { type: "button", "aria-label": t("vMute"), onclick: () => { muted = !muted; if (gain) gain.gain.value = muted ? 0 : 1; muteBtn.replaceChildren(icon(muted ? "mute" : "sound", 20)); muteBtn.setAttribute("aria-label", t(muted ? "vUnmute" : "vMute")); } }, icon("sound", 20));
  const pick = el("select.promolang", { "aria-label": t("vLang"), onchange: () => { now = pick.value; kit && (kit.name = name(now)); draw(); } }, langs.map((l) => el("option", { value: l, selected: l === lang }, langNames[l])));
  const fullBtn = el("button.icon", { type: "button", "aria-label": t("vFull"), onclick: () => (document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen?.().catch(() => {})) }, icon("expand", 20));
  const stage = el("div.promostage", { dataset: { format } }, canvas, big);
  const box = el("figure.promoplay", { dataset: { format } }, stage, el("figcaption.promobar", {}, playBtn, seek, clock, muteBtn, pick, fullBtn), el("p.promonote", {}, icon("spark", 14), t("vNote")));
  let started = false, kit, now = lang, at = 1.6, t0 = 0, playing = false, raf = 0, ac, src, gain, muted = false, loading;
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  async function prepare() {
    return (loading ??= (async () => {
      const cs = await citiesOnce(), city = cityOf(place, region, cs), n = Math.min(photos.length, 7);
      const [words, pat, imgs, who] = await Promise.all([
        api(`/api/promo/words?${new URLSearchParams({ kind, city, lines: String(Math.max(0, n - 1)) })}`),
        pattern(style), Promise.all(photos.slice(0, n).map((src) => still(src).catch(() => null))),
        Promise.all(credits.map((id) => api(`/api/sights/${id}/credit`).catch(() => null))), ready(),
      ]);
      let code = null;
      if (qr) code = await still(`/api/qr.svg?text=${encodeURIComponent(qr)}`, 600).catch(() => null);
      const pics = imgs.filter(Boolean).map((img) => ({ img, w: img.width, h: img.height, fx: 0.5, fy: 0.45 }));
      if (!pics.length) throw new Error("photos");
      const authors = [...new Set(who.filter((c) => c?.author).map((c) => `${c.author}${c.licence ? ` (${c.licence})` : ""}`))];
      kit = { photos: pics, plan: plan(pics.length), style, pattern: pat, music: music ?? MUSIC_OF[kind] ?? "dutor", format, name: name(now), city: words.city, country: words.country, contact, qr: code, credits: authors.length ? `Photos: ${authors.join("; ")}. Wikimedia Commons.` : "", texts: words.texts };
      seek.max = String(kit.plan.seconds.toFixed(2));
      draw();
    })().catch((e) => { loading = null; throw e; }));
  }
  /** The words as they are now: the viewer's own opening line, when they wrote one, in place of the ready one. */
  const own = () => { const mine = hook?.()?.trim(); return mine ? Object.fromEntries(Object.entries(kit.texts).map(([l, x]) => [l, { ...x, hook: mine }])) : kit.texts; };
  function draw() {
    if (!kit) return;
    kit.shown = own();
    at = Math.min(Math.max(0, at), kit.plan.seconds - 0.01);
    paint(canvas.getContext("2d"), w, h, at, { ...kit, texts: kit.shown }, now);
    seek.value = String(at); clock.textContent = `${mmss(at)} / ${mmss(kit.plan.seconds)}`;
  }
  function sound(on) {
    if (!on) { try { src?.stop(); } catch { /* ended */ } src = null; return; }
    const s = compose(kit.music, kit.plan.seconds); if (!s) return;
    ac ??= new AudioContext({ sampleRate: RATE }); gain ??= ac.createGain(); gain.gain.value = muted ? 0 : 1; gain.connect(ac.destination);
    const b = ac.createBuffer(2, s[0].length, RATE); b.copyToChannel(s[0], 0); b.copyToChannel(s[1], 1);
    src = ac.createBufferSource(); src.buffer = b; src.connect(gain); ac.resume(); src.start(0, Math.min(at, b.duration - 0.05));
  }
  async function toggle() {
    if (playing) return stop();
    box.setAttribute("aria-busy", "true");
    try { await prepare(); } catch { box.removeAttribute("aria-busy"); box.classList.add("failed"); return; }
    box.removeAttribute("aria-busy");
    if (!started || at >= kit.plan.seconds - 0.05) at = 0; // the still picture is a moment in; the film starts at the start
    started = true;
    playing = true; box.classList.add("playing"); t0 = performance.now() - at * 1000; sound(true);
    for (const b of [playBtn, big]) { b.setAttribute("aria-label", t("vPause")); }
    playBtn.replaceChildren(icon("pause", 20));
    const step = () => { if (!playing) return; if (!box.isConnected) return stop(); at = (performance.now() - t0) / 1000; if (at >= kit.plan.seconds) { at = kit.plan.seconds - 0.01; draw(); return stop(); } draw(); raf = requestAnimationFrame(step); };
    step();
  }
  function stop() {
    playing = false; cancelAnimationFrame(raf); sound(false); box.classList.remove("playing");
    for (const b of [playBtn, big]) b.setAttribute("aria-label", t("vPlay"));
    playBtn.replaceChildren(icon("play", 20));
  }
  // The first picture is drawn when the player comes near the screen; nothing is loaded for a player never seen.
  const seen = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { seen.disconnect(); prepare().catch(() => {}); } }, { rootMargin: "300px" });
  seen.observe(box);
  box.stop = stop;
  box.redraw = () => draw();
  box.language = () => now; // not .lang: every element has that already
  box.words = () => own()[now];
  box.make = async (o) => { await prepare(); stop(); return render({ ...kit, name: name(now), texts: own() }, now, o); };
  return box;
}
