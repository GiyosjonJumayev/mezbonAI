// The traveller's trip assistant: a few words in any language become a day-by-day plan of real offers and sites.
import { api, el } from "/common.js";
import { icon } from "/art.js";

export async function tripAssistant(ctx, id) {
  const { t, lang, link, page, query, card, alive, run, store } = ctx;
  document.title = `${t("assistantTitle")} | SilkRoad`;
  const ask = el("textarea", { rows: 3, maxlength: 600, dir: "auto", placeholder: t("assistantEx1"), "aria-label": t("assistantTitle") });
  ask.value = query().get("ask") ?? store.get("tripask") ?? "";
  const guests = el("input", { type: "number", min: 1, max: 30, value: store.get("tripguests") ?? 2, inputmode: "numeric" });
  const out = el("section.stack.tripplan", { "aria-live": "polite", style: "gap:18px" });
  const examples = el("div.chips", { role: "group", "aria-label": t("assistantTitle") }, ["assistantEx1", "assistantEx2", "assistantEx3"].map((k) => el("button", { type: "button", onclick: () => { ask.value = t(k); go(); } }, t(k))));
  const [sites, offers] = await Promise.all([api(`/api/heritage?lang=${lang}`).catch(() => []), api(`/api/listings?log=0&lang=${lang}`).catch(() => [])]);
  if (!alive(id)) return;
  const siteOf = new Map(sites.map((s) => [s.id, s])), offerOf = new Map(offers.map((l) => [l.id, l]));

  const draw = (p) => {
    const rows = p.days.map((d, i) => el("article.card.planday", {},
      el("div.row.between", {}, el("h2.h3", { style: "margin:0" }, t("dayN").replace("{n}", i + 1)), d.region && el("span.badge", {}, ctx.regionName(d.region))),
      d.travel && el("p.small.travel", {}, icon("route", 16), ` ${t("travelBetween")}: ${d.travel}`),
      el("ol.planitems", {}, d.items.map((x) => {
        if (x.type === "site" && siteOf.has(x.id)) { const s = siteOf.get(x.id); return el("li", {}, link({ meros: s.id }, "a.planitem", {}, el("span.planicon", { "aria-hidden": "true" }, icon("dome", 22)), el("span.stack", { style: "gap:2px" }, el("b", {}, s.name), el("span.small.muted", {}, x.note || `${s.city} · ${s.era}`)))); }
        if (x.type === "listing" && offerOf.has(x.id)) return el("li.planoffer", {}, card(offerOf.get(x.id), "h3"), x.note && el("p.small", { dir: "auto" }, x.note));
        return el("li", {}, el("span.planitem.free", {}, el("span.planicon", { "aria-hidden": "true" }, icon("clock", 22)), el("span", {}, x.note || t("freeTime"))));
      }))));
    out.replaceChildren(...[
      (p.title || p.summary) && el("div.stack", { style: "gap:4px" }, p.title && el("h2", { dir: "auto", style: "margin:0" }, p.title), p.summary && el("p.muted", { dir: "auto" }, p.summary)),
      p.engine !== "claude" && el("p.note.small", {}, t("planByRules")),
      el("div.plandays", {}, rows),
      p.tips?.length > 0 && el("section.card", {}, el("h2.h3", {}, t("planTips")), el("ul", {}, p.tips.map((x) => el("li", { dir: "auto" }, x)))),
    ].filter(Boolean));
    out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  const go = run(async () => {
    if (!ask.value.trim()) { ask.focus(); return; }
    store.set("tripask", ask.value); store.set("tripguests", guests.value);
    out.replaceChildren(el("p.muted.thinking", { role: "status" }, t("guideThinking")));
    const p = await api("/api/assistant/plan", { text: ask.value, lang, guests: Number(guests.value) || 1 });
    if (alive(id)) draw(p);
  });
  page(el("div.stack", { style: "gap:8px" }, el("h1", {}, t("assistantTitle")), el("p.muted", { style: "max-width:64ch" }, t("assistantText"))),
    el("form.card.askbox", { onsubmit: (e) => { e.preventDefault(); go(e); } },
      ask, examples,
      el("div.row.between", {}, el("label.inline", {}, t("guests"), guests), el("button.primary", { type: "submit" }, icon("spark", 20), t("makePlan")))),
    out);
  if (ask.value.trim() && query().get("ask")) go();
}
