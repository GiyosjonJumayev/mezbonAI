// Festivals and holidays by month, each with offers near it. Dates are shown only when they are fixed or announced.
import { api, dateFmt, el } from "/common.js";
import { icon } from "/art.js";

const DAY = { timeZone: "UTC", day: "numeric", month: "long" };
export async function eventsPage(ctx, id) {
  const { t, lang, cfg, page, back, link, regionName, alive } = ctx, [{ events }, offers] = await Promise.all([api("/api/events"), api("/api/listings?log=0")]);
  if (!alive(id)) return;
  document.title = `${t("evTitle")} | SilkRoad`;
  const show = (d, o = DAY) => dateFmt(lang, o).format(new Date(`${d}T00:00:00Z`)), span = (a, b) => (a === b ? show(a) : `${show(a)} – ${show(b)}`), months = [...new Set(events.map((e) => e.month))];
  const box = (e) => {
    const near = offers.filter((l) => (!e.region || l.region === e.region) && (!e.categories || e.categories.includes(l.category)));
    return el("article.eventrow", {}, e.photo ? el("img", { src: `/sights/${e.photo}-s.img`, alt: "", loading: "lazy" }) : el("div.eventblank", { "aria-hidden": "true" }, icon("calendar", 34)),
      el("div.stack", { style: "gap:6px" }, el("h3", {}, e.name[lang]), el("p.row.small", { style: "gap:14px" }, el("span.row", { style: "gap:5px" }, icon("pin", 16), e.region ? regionName(e.region) : t("allRegions"))),
        e.from ? el("p", {}, el("b", {}, span(e.from, e.to)), " ", el("span.badge.ok", {}, t(e.kind === "fixed" ? "evFixed" : "evAnnounced"))) : el("p", {}, el("b", {}, t("evUsual")), el("span.badge", {}, t("evWait"))),
        e.last && el("p.small.muted", {}, `${t("evLast")}: ${span(...e.last)} ${e.last[1].slice(0, 4)}`),
        el("div.row", {}, near.length > 0 && link({ ...(e.region && { region: e.region }), ...(e.categories?.length === 1 && { category: e.categories[0] }), ...(e.from && e.from === e.to && { date: e.from }) }, "a.btn", {}, `${t("evNear")} (${near.length})`), e.source && el("a.small", { href: e.source, target: "_blank", rel: "noopener noreferrer" }, t("evSource")))));
  };
  page(back(), el("div.stack", { style: "gap:8px" }, el("h1", {}, t("evTitle")), el("p.muted", {}, t("evNote"))),
    ...months.map((m) => el("section.eventmonth", {}, el("h2", {}, show(`${m}-01`, { timeZone: "UTC", month: "long", year: "numeric" })), el("div.stack", { style: "gap:22px" }, events.filter((e) => e.month === m).map(box)))));
}
