// Guides, tour companies and hosts who advertise: their cards, a way to write to them, the directory,
// and the map of a place. Every advertisement is marked as one.
import { api, el, toast } from "/common.js";
import { icon } from "/art.js";
import { mapLinks, slippyMap } from "/map.js";
import { keepChat } from "/chat.js";

const seenAds = new Set();
const count = (adId, kind) => api(`/api/ads/${adId}/seen`, { kind }).catch(() => {});
const words = (t) => ({ map: t("mapOf"), zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), mapOff: t("mapOff"), directions: t("directions") });
/** One observer for every card: an advertisement counts as shown when half of it was on the screen. */
const watcher = "IntersectionObserver" in window ? new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { const a = e.target.dataset.ad; watcher.unobserve(e.target); if (!seenAds.has(a)) { seenAds.add(a); count(a, "shown"); } }
}, { threshold: 0.5 }) : null;

/** A place on a map with its words: exact (pin, address, directions) or approximate (an area, no address). */
export function placeCard(ctx, place, title) {
  const { t } = ctx;
  if (!place?.point) return place?.region ? el("section.card.place", {}, el("div.row", {}, icon("pin", 22), el("h2", {}, t("address"))), el("p", {}, ctx.regionName(place.region)), el("p.small.muted", {}, t("approxArea"))) : null;
  const map = slippyMap({ center: place.point, zoom: place.approx ? 13 : 16, markers: [{ point: place.point, kind: place.approx ? "area" : "pin", label: title }], words: words(t), label: title, height: 260 });
  return el("section.card.place", {}, el("div.row", {}, icon("pin", 22), el("h2", {}, t("address"))),
    ...[place.address && el("p", { dir: "auto" }, place.address), el("p.small.muted", {}, [place.region && ctx.regionName(place.region), place.approx && t("approxArea")].filter(Boolean).join(" · ")),
      map, !place.approx && mapLinks(place.point, place.address, words(t))].filter(Boolean));
}

/** A monument's own map with directions. */
export function siteMap(ctx, point, title) {
  const { t } = ctx;
  return el("section.card.place", {}, el("div.row", {}, icon("pin", 22), el("h2", {}, t("mapOf"))),
    slippyMap({ center: point, zoom: 16, markers: [{ point, kind: "pin", label: title }], words: words(t), label: title, height: 280 }), mapLinks(point, title, words(t)));
}

/**
 * Writing to a provider: date, group, message. An advertiser's card sends it as a request (counted for the advertiser);
 * any other profile or offer opens a conversation directly. Either way the traveller lands in the chat.
 */
export function leadDialog(ctx, ad, site, listing) {
  const { t, lang, run, store } = ctx;
  const name = el("input", { required: true, maxlength: 80, autocomplete: "name", value: store.get("name") ?? "" });
  const email = el("input", { type: "email", required: true, maxlength: 120, autocomplete: "email", value: store.get("email") ?? "" });
  const date = el("input", { type: "date", min: new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10) });
  const guests = el("input", { type: "number", min: 1, max: 300, inputmode: "numeric" });
  const text = el("textarea", { required: true, maxlength: 800, rows: 4, dir: "auto" });
  const body = el("form.stack", { onsubmit: (e) => { e.preventDefault(); send({ currentTarget: e.submitter }); } },
    el("div.row.between", {}, el("h2", {}, `${t("contactProvider")}: ${ad.name}`), el("button.ghost.iconbtn", { type: "button", "aria-label": t("close"), onclick: () => d.close() }, "×")),
    el("p.small.muted", {}, t("leadHelp")),
    el("div.fields", {}, el("label", {}, t("date"), date), el("label", {}, t("guests"), guests)),
    el("label", {}, t("yourMessage"), text),
    el("div.fields", {}, el("label", {}, t("name"), name), el("label", {}, t("email"), email)),
    el("div.row", {}, el("button.primary", { type: "submit" }, t("send")), el("button", { type: "button", onclick: () => d.close() }, t("close"))));
  const send = run(async () => {
    const p = { name: name.value, email: email.value, date: date.value || null, guests: guests.value ? Number(guests.value) : null, text: text.value, site, lang };
    const r = ad.id ? await api(`/api/providers/${ad.host_id}/lead`, p) : await api("/api/chats", { ...p, host_id: ad.host_id, listing_id: listing ?? null });
    store.set("name", name.value.trim()); store.set("email", email.value.trim());
    if (r.token) { keepChat(r.token); d.close(); ctx.go({ chat: r.token }); return; }
    body.replaceChildren(el("div.note.ok", { role: "status" }, t("leadSent")), el("div", {}, el("button.primary", { type: "button", onclick: () => d.close() }, t("close"))));
  });
  const d = el("dialog.lead", { "aria-label": `${t("contactProvider")}: ${ad.name}` }, body);
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  text.focus();
}

/** An advertiser's card. */
export function adCard(ctx, ad, { site, level = "h3" } = {}) {
  const { t, lang, cfg, link, money } = ctx;
  const go = () => count(ad.id, "clicks");
  const pic = ad.avatar ? el("img.avatar", { src: `/photos/${ad.avatar}`, alt: "" }) : el("span.avatar", { "aria-hidden": "true" }, [...ad.name][0].toUpperCase());
  const facts = [
    ad.languages?.length > 0 && [icon("globe", 16), ad.languages.map((g) => cfg.langNames[g]).join(", ")],
    ad.place?.region && [icon("pin", 16), ctx.regionName(ad.place.region)],
    ad.day_rate_uzs && [icon("wallet", 16), `${t("fromPrice")} ${money(ad.day_rate_uzs)} ${t("perDay")}`],
    ad.reviews > 0 && [el("span.star", { "aria-hidden": "true" }, "★"), `${ad.rating} (${ad.reviews})`],
  ].filter(Boolean);
  const card = el("article.card.adcard", { dataset: { ad: ad.id } }, ...[
    el("div.row.between", { style: "align-items:flex-start" },
      el("div.who", {}, pic, el("div.stack", { style: "gap:2px" }, el(level, { style: "margin:0" }, link({ host: ad.host_id }, "a", { before: go }, ad.name)), el("span.small.muted", {}, cfg.providerTypes[ad.type]?.[lang] ?? ""))),
      el("span.badge.ad", { title: t("adsNote") }, t("sponsored"))),
    el("div.row", { style: "gap:6px" }, ...[ad.licence && el("span.badge.ok", {}, icon("shield", 14), t("licenceOk")), ad.verified && el("span.verified", {}, icon("check", 14), t("verified")), ad.demo && el("span.badge", {}, t("sample"))].filter(Boolean)),
    el("p.adhead", { dir: "auto", lang: ad.original ? "uz" : lang }, ad.headline),
    el("p.small", { dir: "auto", lang: ad.original ? "uz" : lang }, ad.text),
    ad.original && lang !== "uz" && el("p.small.muted", {}, t("originalUz")),
    facts.length > 0 && el("ul.specs.small", {}, facts.map((x) => el("li", {}, ...x))),
    el("div.row", {}, el("button.primary", { type: "button", onclick: () => { go(); leadDialog(ctx, ad, site); } }, icon("bell", 18), t("contactProvider")), link({ host: ad.host_id }, "a.btn.ghost", { before: go }, t("profileLink")))].filter(Boolean));
  watcher?.observe(card);
  return card;
}

/** The advertisers for a historic site or a region, with a word for those who want to be there. */
export function adsSection(ctx, { site, region, title }) {
  const { t, link } = ctx;
  const box = el("section.stack.ads", { style: "gap:14px" });
  api(`/api/ads?lang=${ctx.lang}${site ? `&site=${site}` : ""}${region ? `&region=${region}` : ""}&limit=6`).then((ads) => {
    box.replaceChildren(el("div.row.between", {}, el("div.stack", { style: "gap:2px" }, el("h2", {}, title ?? t("guidesHere")), el("p.small.muted", {}, t("adsNote"))), link({ gidlar: 1, ...(region ? { region } : {}) }, "a.btn.ghost.mini", {}, t("guidesTitle"))),
      ads.length ? el("div.grid.ads", {}, ads.map((a) => adCard(ctx, a, { site }))) : el("p.muted", {}, t("noGuides")),
      el("p.small", {}, el("a", { href: "/mezbon" }, t("advertiseHere"))));
  }).catch(() => box.remove());
  return box;
}

/** The directory: filters by region, kind and language. */
export async function guidesPage(ctx, id) {
  const { t, lang, cfg, page, alive, query, go } = ctx;
  const q = query(), region = q.get("region") ?? "", type = q.get("type") ?? "", language = q.get("language") ?? "";
  const ads = await api(`/api/ads?lang=${lang}&limit=30${region ? `&region=${region}` : ""}${type ? `&type=${type}` : ""}${language ? `&language=${language}` : ""}`);
  if (!alive(id)) return;
  document.title = `${t("guidesTitle")} | SilkRoad`;
  const pickOne = (name, value, options, all) => el("label", {}, t(name === "region" ? "region" : name === "type" ? "allTypes" : "language"),
    el("select", { onchange: (e) => go(Object.fromEntries(Object.entries({ gidlar: 1, region, type, language, [name]: e.currentTarget.value }).filter(([, v]) => v))) }, el("option", { value: "" }, all), options.map(([k, v]) => el("option", { value: k, selected: k === value }, v))));
  page(el("div.stack", { style: "gap:8px" }, el("h1", {}, t("guidesTitle")), el("p.muted", { style: "max-width:66ch" }, t("guidesText"))),
    el("form.fields.filters", { role: "search", onsubmit: (e) => e.preventDefault() },
      pickOne("region", region, Object.keys(cfg.regions).map((k) => [k, ctx.regionName(k)]), t("allRegions")),
      pickOne("type", type, [["guide", cfg.providerTypes.guide[lang]], ["agency", cfg.providerTypes.agency[lang]], ["artisan", cfg.providerTypes.artisan[lang]], ["guesthouse", cfg.providerTypes.guesthouse[lang]], ["operator", cfg.providerTypes.operator[lang]], ["provider", cfg.providerTypes.provider[lang]]], t("allTypes")),
      pickOne("language", language, cfg.langs.map((g) => [g, cfg.langNames[g]]), t("anyLanguage"))),
    el("p.small.muted", {}, t("adsNote")),
    ads.length ? el("div.grid.ads", {}, ads.map((a) => adCard(ctx, a, { level: "h2" }))) : el("div.card.empty", {}, icon("people", 40), el("p", {}, t("noGuides"))),
    el("section.card.firms", {}, el("p", {}, t("advertiseHere")), el("div", {}, el("a.btn.primary", { href: "/mezbon" }, t("forHosts")))));
}
