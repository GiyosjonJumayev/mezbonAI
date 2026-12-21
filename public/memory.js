// A traveller's own video of a visit: their photos (and the offer's, if they like) become a short video in any of the
// ten languages, made on their device with the video studio's engine, to share or keep. The last card leads back to
// the offer with a QR code, so every shared video is a door to the platform. Nothing is uploaded.
import { copy, el, photoSrc, toast } from "/common.js";
import { icon } from "/art.js";
import { STYLE_OF, promoPlayer } from "/promoplayer.js";

const SHAPES = { reel: "shapeReel", square: "shapeSquare", wide: "shapeWide" };
const LOOKS = { suzani: "stSuzani", ikat: "stIkat", koshin: "stKoshin", oq: "stOq" };
const TUNES = { dutor: "musDutor", karvon: "musKarvon", sokin: "musSokin", yoq: "musNone" };
const MAX_OWN = 6;

/** A lighter copy of a photo from the phone, turned the right way: enough for a 1080p video. */
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return URL.createObjectURL(await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.9)));
}
const slug = (s) => String(s).normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 32) || "trip";

/** `offer`: { id, title(lang), category, region, place, photos }. Returns the maker; `.close()` frees what it holds. */
export function memoryMaker({ t, cfg, lang, offer }) {
  const st = { mine: [], withOffer: true, style: STYLE_OF[offer.category] ?? "suzani", music: "dutor", shape: "reel", words: "" };
  let player = null, made = [];
  const slot = el("div.memplayer"), result = el("div.memresult", { role: "status", "aria-live": "polite" });
  const file = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: () => { add([...file.files]); file.value = ""; } });
  const thumbs = el("div.memthumbs");
  const addBtn = el("button.btn", { type: "button", onclick: () => file.click() }, icon("camera", 20), t("memAdd"));
  const offerBox = el("input", { type: "checkbox", checked: true, onchange: () => { st.withOffer = offerBox.checked; rebuild(); } });
  const words = el("input", { type: "text", maxlength: 40, dir: "auto", placeholder: "…", oninput: () => { st.words = words.value; player?.redraw(); } });
  const choice = (label, opts, value, set) => el("div.stack", { style: "gap:6px" }, el("b.small", {}, label), el("div.chips.small", { role: "radiogroup", "aria-label": label },
    Object.entries(opts).map(([k, key]) => el("button", { type: "button", role: "radio", "aria-checked": String(k === value), onclick: (e) => { for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-checked", String(b === e.currentTarget)); set(k); rebuild(); } }, t(key)))));
  const bar = el("progress", { max: 1, value: 0, hidden: true });
  const makeBtn = el("button.primary.big", { type: "button", onclick: () => make() }, icon("play", 20), t("memMake"));

  async function add(files) {
    const room = MAX_OWN - st.mine.length;
    for (const f of files.filter((x) => x.type.startsWith("image/")).slice(0, room)) { try { st.mine.push(await shrink(f)); } catch { toast(f.name, true); } }
    drawThumbs(); rebuild();
  }
  function drawThumbs() {
    thumbs.replaceChildren(...st.mine.map((u, i) => el("figure", {}, el("img", { src: u, alt: "" }),
      el("button.icon", { type: "button", "aria-label": `${t("remove")} ${i + 1}`, onclick: () => { URL.revokeObjectURL(u); st.mine.splice(i, 1); drawThumbs(); rebuild(); } }, "×"))));
    addBtn.hidden = st.mine.length >= MAX_OWN;
  }
  function rebuild() {
    const keep = player?.language() ?? lang;
    player?.stop();
    const photos = [...st.mine, ...(st.withOffer ? offer.photos.map((p) => photoSrc(p)) : [])].slice(0, 7);
    if (photos.length < 2) { player = null; slot.replaceChildren(el("p.note", {}, t("memNeed"))); return; }
    player = promoPlayer({ photos, name: offer.title, kind: "memory", place: offer.place, region: offer.region, style: st.style, music: st.music, format: st.shape,
      credits: st.withOffer ? offer.photos.filter((p) => p.startsWith("@")).map((p) => p.slice(1)) : [], lang: keep, langs: cfg.langs, langNames: cfg.langNames, t,
      hook: () => st.words, qr: `${location.origin}/?l=${offer.id}`, contact: location.host });
    slot.replaceChildren(player);
  }
  async function make() {
    if (!player) return toast(t("memNeed"), true);
    makeBtn.disabled = true; bar.hidden = false; bar.value = 0; result.replaceChildren(el("p.small", {}, t("memMaking")));
    try {
      const r = await player.make({ quality: 720, progress: (p) => { bar.value = Math.min(1, p); } }), g = player.language();
      const name = `silkroad-${slug(offer.title("en"))}-${g}.${r.ext}`, vid = new File([r.blob], name, { type: r.blob.type }), url = URL.createObjectURL(r.blob);
      made.push(url);
      const w = player.words(), caption = [w.caption, w.hashtags.join(" "), `${location.origin}/?l=${offer.id}`].join("\n\n");
      const share = navigator.canShare?.({ files: [vid] });
      result.replaceChildren(el("h3.h4", {}, t("memDone")), el("video", { src: url, controls: true, playsInline: true, style: `aspect-ratio:${r.w}/${r.h}` }),
        el("div.row", {}, share && el("button.primary", { type: "button", onclick: () => navigator.share({ files: [vid], text: caption }).catch(() => {}) }, icon("share", 18), t("memShare")),
          el(share ? "a.btn" : "a.btn.primary", { href: url, download: name }, t("memDownload")),
          el("button", { type: "button", onclick: async () => { if (await copy(caption)) toast(t("copied")); } }, t("memCaption"))));
    } catch (e) { result.replaceChildren(); toast(e.message, true); }
    makeBtn.disabled = false; bar.hidden = true;
  }

  const box = el("div.memory", {},
    el("p.muted", {}, t("memSub")),
    el("div.memgrid", {},
      el("div.stack", { style: "gap:16px" },
        el("div.stack", { style: "gap:8px" }, el("div.row", {}, addBtn, file), thumbs, offer.photos.length > 0 && el("label.check", {}, offerBox, t("memOffer"))),
        el("label.stack", { style: "gap:6px" }, el("b.small", {}, t("memWords")), words),
        choice(t("memLook"), LOOKS, st.style, (v) => { st.style = v; }),
        choice(t("memMusic"), TUNES, st.music, (v) => { st.music = v; }),
        choice(t("memShape"), SHAPES, st.shape, (v) => { st.shape = v; }),
        el("div.stack", { style: "gap:8px" }, makeBtn, bar, result)),
      slot));
  box.close = () => { player?.stop(); for (const u of [...st.mine, ...made]) URL.revokeObjectURL(u); };
  rebuild();
  return box;
}
