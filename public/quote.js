// The page a client opens from an agency's link: the programme day by day, one price, and a button to accept.
// It carries the agency's name; prices are those the agency set.
import { act, api, dateFmt, el, photoSrc, uzs } from "/common.js";
import { icon } from "/art.js";

const app = document.getElementById("app"), q = new URLSearchParams(location.search), token = q.get("q") ?? "";
const [cfg, first] = await Promise.all([api("/api/config"), api(`/api/quotes/${encodeURIComponent(token)}`).catch((e) => e)]);
let lang = cfg.langs.includes(q.get("lang")) ? q.get("lang") : first.lang ?? "en";
const t = (k) => cfg.ui[k][lang], group = (list, key) => { const m = new Map(); for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x]); return [...m]; };

function draw(v) {
  document.documentElement.lang = lang; document.dir = lang === "ar" ? "rtl" : "ltr"; document.title = `${v.title} | ${v.agency}`;
  const day = (d) => dateFmt(lang, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${d}T00:00:00Z`)), sum = (n) => uzs(n, lang, null);
  const name = el("input", { required: true, maxlength: 80, autocomplete: "name", value: v.client });
  app.replaceChildren(el("div.wrap.quotesheet", {},
    el("header.stack", { style: "gap:8px" }, el("b.quoteagency", {}, v.agency), el("h1", { dir: "auto" }, v.title), el("p.muted", {}, `${t("qFor")}: `, el("bdi", {}, v.client), ` · ${t("guests")}: ${v.guests} · ${t("qValid")}: ${day(v.valid_until)}`)),
    v.status === "expired" && el("div.note.warn", { role: "note" }, t("qExpired")), v.note && el("p.quotenote", { dir: "auto" }, v.note),
    ...group(v.items, (x) => x.date ?? "").map(([d, items]) => el("section.stack", { style: "gap:12px" }, d && el("h2.h3", {}, day(d)), ...items.map((x) => el("article.quotestop", {},
      x.photo && el("img", { src: photoSrc(x.photo, "s"), alt: "", loading: "lazy" }), el("div.stack", { style: "gap:4px" }, el("h3", { dir: "auto" }, x.title),
        (x.time || x.place) && el("p.small.muted", {}, [x.time, x.duration_min && `${x.duration_min} ${t("minutes")}`, x.place].filter(Boolean).join(" · ")), x.description && el("p.small", { dir: "auto" }, x.description)), el("b.quoteprice", {}, sum(x.price_uzs)))))),
    el("div.quotetotal", {}, el("div", {}, el("span.muted", {}, t("qTotal")), el("b", {}, sum(v.total_uzs))), v.guests > 1 && el("div", {}, el("span.muted", {}, t("perPerson")), el("span", {}, sum(Math.ceil(v.total_uzs / v.guests))))),
    v.status === "accepted" ? el("div.note.ok", { role: "status" }, icon("check", 20), ` ${t("qAccepted")} `, el("bdi", {}, v.accepted_name)) : v.status !== "expired" && el("form.card.stack.noprint", { style: "gap:12px", onsubmit: act(async (e) => { e.preventDefault(); draw(await api(`/api/quotes/${encodeURIComponent(token)}/accept`, { name: name.value })); }) },
      el("label", {}, t("name"), name), el("button.primary.big", { type: "submit" }, t("qAccept")), el("p.small.muted", {}, t("qAcceptNote"))),
    el("div.row.between.noprint", {}, el("button", { type: "button", onclick: () => print() }, t("qPrint")), v.agency_email && el("a.btn", { href: `mailto:${v.agency_email}?subject=${encodeURIComponent(v.title)}` }, t("qAsk")),
      el("select", { "aria-label": "Language", onchange: (e) => { lang = e.target.value; draw(v); } }, cfg.langs.map((g) => el("option", { value: g, selected: g === lang }, cfg.langNames[g]))))));
}
if (first instanceof Error) app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, t("qGone")))); else draw(first);
