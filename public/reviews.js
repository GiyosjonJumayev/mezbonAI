// Reviews on an offer page: the score in detail, what guests say, their photos, each review in the reader's language,
// and the host's public reply. And the form a guest fills in after the visit.
import { api, el, toast } from "/common.js";
import { icon } from "/art.js";

const ASPECTS = [["host", "aspectHost"], ["value", "aspectValue"], ["accuracy", "aspectAccuracy"]];
const stars = (n, label) => el("span.star", { role: "img", "aria-label": label ?? `${n} / 5` }, "★".repeat(n), el("span.starsoff", { "aria-hidden": "true" }, "★".repeat(5 - n)));

export function reviewsSection(ctx, l) {
  const { t, lang, lightbox } = ctx;
  const box = el("section.card.reviewsbox", { "aria-busy": "true" }, el("h2", {}, t("reviews")));
  api(`/api/listings/${l.id}/reviews?lang=${lang}`).then((r) => {
    box.removeAttribute("aria-busy");
    if (!r.count) { box.remove(); return; }
    const pics = r.photos.map((f) => () => el("img.photo", { src: `/photos/${f}`, alt: "" }));
    const bar = (label, value, max) => el("div.rbar", {}, el("span", {}, label), el("span.track", { "aria-hidden": "true" }, el("i", { style: `inline-size:${max ? Math.round((value / max) * 100) : 0}%` })), el("b", {}, String(value)));
    const one = (x) => {
      const body = x.text && el("p", { dir: "auto", lang: x.translated ? lang : x.lang }, x.text);
      const tools = el("div.row.small", { style: "gap:10px" });
      if (x.text && x.lang !== lang) {
        let showing = x.translated ? "translated" : "original";
        const turn = el("button.linkish", { type: "button", onclick: async () => {
          if (showing === "original") {
            const res = await api(`/api/reviews/${x.id}/translate`, { to: lang }).catch((e) => { toast(e.message, true); return null; });
            if (!res) return;
            if (res.untranslated || !res.text) { toast(t("noTranslation")); return; }
            x.translatedText = res.text; body.textContent = res.text; body.lang = lang; showing = "translated"; turn.textContent = t("showOriginal");
          } else { body.textContent = x.original; body.lang = x.lang; showing = "original"; turn.textContent = t("translateReview"); }
        } }, showing === "translated" ? t("showOriginal") : t("translateReview"));
        tools.append(el("span.muted", {}, ctx.cfg.langNames[x.lang]), turn);
      }
      return el("article.review", {}, el("div.row", {}, stars(x.rating), el("b", {}, x.by), el("span.muted.small", {}, x.date)),
        Object.keys(x.aspects ?? {}).length > 0 && el("div.row.small.muted", { style: "gap:12px" }, ASPECTS.filter(([k]) => x.aspects[k]).map(([k, w]) => el("span", {}, `${t(w)} ${x.aspects[k]}/5`))),
        body, tools.children.length > 0 && tools,
        x.photos.length > 0 && el("div.revpics", {}, x.photos.map((f, i) => el("button.chatpic", { type: "button", "aria-label": `${t("guestPhotos")} ${i + 1}`, onclick: () => lightbox(x.photos.map((p) => () => el("img.photo", { src: `/photos/${p}`, alt: "" })), i, t("guestPhotos")) }, el("img", { src: `/photos/${f}`, alt: "", loading: "lazy" })))),
        x.reply && el("div.hostreply", {}, el("b", {}, t("hostReply")), el("p", { dir: "auto", lang: x.reply.translated ? lang : x.reply.lang }, x.reply.text)));
    };
    const top = Math.max(...r.spread.map((s) => s.count));
    box.replaceChildren(...[
      el("div.row.between", {}, el("h2", {}, t("reviews")), el("div.bigscore", {}, el("b", {}, String(r.average)), stars(Math.round(r.average), `${r.average} / 5`), el("span.muted", {}, `(${r.count})`))),
      el("div.two.even.revstats", {},
        el("div.stack", { style: "gap:6px" }, r.spread.map((s) => bar(`${s.stars} ★`, s.count, top))),
        ASPECTS.some(([k]) => r.aspects[k] != null) && el("div.stack", { style: "gap:6px" }, ASPECTS.filter(([k]) => r.aspects[k] != null).map(([k, w]) => bar(t(w), r.aspects[k], 5)))),
      r.summary && el("div.aisummary", {}, el("div.row", { style: "gap:8px" }, icon("spark", 18), el("b", {}, t("whatGuestsSay"))), el("p", { dir: "auto" }, r.summary), el("p.small.muted", {}, t("aiSummaryNote"))),
      r.photos.length > 0 && el("div.stack", { style: "gap:8px" }, el("h3", { style: "margin:0" }, `${t("guestPhotos")} (${r.photos.length})`),
        el("div.revpics.strip", {}, r.photos.slice(0, 8).map((f, i) => el("button.chatpic", { type: "button", "aria-label": `${t("guestPhotos")} ${i + 1}`, onclick: () => lightbox(pics, i, t("guestPhotos")) }, el("img", { src: `/photos/${f}`, alt: "", loading: "lazy" }))))),
      el("div.stack", { style: "gap:14px" }, r.list.map(one))].filter(Boolean));
  }).catch(() => box.remove());
  return box;
}

/** A photo made smaller on the phone (also drops its hidden GPS data), as base64 JPEG. */
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82).split(",")[1];
}

/** After the visit: stars, three optional detail scores, a few words and up to four photos. */
export function reviewForm(ctx, b, done) {
  const { t, run } = ctx;
  let n = 0;
  const aspects = {}, photos = [];
  const starRow = (label, set) => {
    const g = el("div.stars", { role: "radiogroup", "aria-label": label }, [1, 2, 3, 4, 5].map((i) => el("button", { type: "button", role: "radio", "aria-checked": "false", "aria-label": `${label}: ${i} / 5`, onclick: () => {
      set(i);
      [...g.children].forEach((s, k) => { s.classList.toggle("on", k < i); s.setAttribute("aria-checked", String(k === i - 1)); });
    } }, "★")));
    return g;
  };
  const text = el("textarea", { maxlength: 600, rows: 3, dir: "auto" });
  const thumbs = el("div.revpics");
  const file = el("input", { type: "file", accept: "image/*", multiple: true, "aria-label": t("addPhotos"), onchange: async () => {
    for (const f of [...file.files].slice(0, 4 - photos.length)) {
      try { const data = await shrink(f); photos.push(data); thumbs.append(el("img", { src: `data:image/jpeg;base64,${data}`, alt: "" })); } catch { toast(t("badFile"), true); }
    }
    file.value = "";
    if (photos.length >= 4) file.disabled = true;
  } });
  const send = el("button.primary", { disabled: true, onclick: run(async () => { await api(`/api/bookings/${b.token}/review`, { rating: n, text: text.value, aspects, photos }); toast(t("thanks")); await done(); }) }, t("send"));
  return el("div.card.reviewform", {}, el("h2", {}, t("rate")), starRow(t("rate"), (i) => { n = i; send.disabled = false; }),
    el("details", {}, el("summary", {}, t("rateDetails")), el("div.stack", { style: "gap:8px;margin-block-start:10px" }, ASPECTS.map(([k, w]) => el("div.row.between", {}, el("span", {}, t(w)), starRow(t(w), (i) => { aspects[k] = i; }))))),
    el("label", {}, t("rateText"), text),
    el("label", {}, t("addPhotos"), file), thumbs,
    send);
}
