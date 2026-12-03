// The provider's reviews in the inbox: the score and words of each guest, with a public reply.
import { act, api, el, toast } from "/common.js";

const ASPECT = { host: "Mezbon", value: "Narxiga arziydi", accuracy: "Tavsifga mos" };

export function reviewDesk({ cfg }) {
  const box = el("section.stack", { style: "gap:12px" });
  const draw = async () => {
    const list = await api("/api/host/reviews");
    if (!list.length) { box.replaceChildren(); return; }
    const open = list.filter((r) => !r.reply).length;
    box.replaceChildren(el("h2", {}, `Sharhlar${open ? ` (${open} javobsiz)` : ""}`), el("p.small.muted", {}, "Javobingiz taklif sahifasida hamma uchun ko‘rinadi va mehmonlar tiliga tarjima qilinadi. Yaxshi javob yangi mehmonlarga ishonch beradi."),
      el("div.grid.wide", {}, list.slice(0, 20).map((r) => {
        const text = el("textarea", { maxlength: 600, rows: 2, "aria-label": "Javob", dataset: { keep: r.id } });
        text.value = r.reply ?? "";
        return el("article.card.qa", {},
          el("div.row.between", {}, el("span.star", { role: "img", "aria-label": `${r.rating} / 5` }, "★".repeat(r.rating)), el("span.small.muted", {}, `${r.title} · ${r.created_at.slice(0, 10)}`)),
          Object.keys(r.aspects ?? {}).length > 0 && el("p.small.muted", {}, Object.entries(r.aspects).map(([k, v]) => `${ASPECT[k] ?? k} ${v}/5`).join(" · ")),
          r.text && el("p", { dir: "auto", lang: r.lang }, r.text_uz ?? r.text), r.text && r.text_uz && el("p.small.muted", { dir: "auto", lang: r.lang }, r.text), r.text && !r.text_uz && r.lang !== "uz" && el("p.small.muted", {}, `${cfg.langNames[r.lang]} tilida`),
          r.photos?.length > 0 && el("div.revpics", {}, r.photos.map((f) => el("img", { src: `/photos/${f}`, alt: "", loading: "lazy" }))),
          el("form.stack", { style: "gap:8px", onsubmit: act(async (e) => { e.preventDefault(); await api(`/api/host/reviews/${r.id}/reply`, { text: text.value.trim() || null }); toast(text.value.trim() ? "Javob e’lon qilindi" : "Javob olib tashlandi"); await draw(); }) },
            el("label", {}, r.reply ? "Javobingiz (o‘zgartirish mumkin)" : "Ochiq javob", text), el("div", {}, el("button.primary", { type: "submit" }, r.reply ? "Yangilash" : "Javob berish"))));
      })));
  };
  draw().catch(() => box.replaceChildren());
  return box;
}
