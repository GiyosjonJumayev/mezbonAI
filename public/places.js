// Places to visit: every place with a photo, filters by region and kind, a map of them all,
// and a page for each place with its story, address, map, directions and 3D.
import { api, copy, el, toast } from "/common.js";
import { icon } from "/art.js";
import { mapLinks, slippyMap } from "/map.js";
import { listenButton } from "/heritage.js";

const KIND_ICON = { architecture: "dome", religious: "heart", museum: "image", ancient: "flag", bazaar: "wallet", nature: "globe", leisure: "spark", resort: "home", craft: "ikat", modern: "route" };
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[ʻʼ‘’'`]/g, "");
const mapWords = (t) => ({ map: t("mapView"), zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), mapOff: t("mapOff"), directions: t("directions") });
/** Google Earth opens on the place, tilted, so buildings and hills stand up in 3D. */
const earth = ([lat, lng]) => `https://earth.google.com/web/@${lat},${lng},500a,700d,35y,0h,65t,0r`;

/** Where a photo is served: an upload of the administration, or the Wikimedia photo kept by this server. */
const srcOf = (p, ph, size) => (ph.file ? `/photos/${ph.file}` : `/sights/${p.id}-${size}.img`);
const fmt = (n, lang) => new Intl.NumberFormat(lang).format(n);

/** A map picture of the place, for a place with no photo yet: map tiles around the point with the pin in the middle. */
function mapPicture(geo, z, n) {
  const T = 256, s = T * 2 ** z, r = (geo[0] * Math.PI) / 180;
  const px = ((geo[1] + 180) / 360) * s, py = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * s;
  const cx = Math.floor(px / T), cy = Math.floor(py / T), side = (2 * n + 1) * T;
  const inner = el("div.mappicinner", { style: `width:${side}px;height:${side}px;transform:translate(${-Math.round(px - (cx - n) * T)}px,${-Math.round(py - (cy - n) * T)}px)` });
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) inner.append(el("img", { src: `/tiles/${z}/${cx + dx}/${cy + dy}.png`, alt: "", loading: "lazy", decoding: "async", style: `left:${(dx + n) * T}px;top:${(dy + n) * T}px` }));
  return el("div.mappic", { "aria-hidden": "true" }, inner, el("span.mappin.center", {}, el("span")));
}

/** The cover photo; a place without one yet shows a map of where it is, labelled as a map. */
function picture(p, size, alt = "", t = null) {
  const box = el(`div.placepic.k-${p.kind}`, {}, el("span.placeicon", { "aria-hidden": "true" }, icon(KIND_ICON[p.kind] ?? "pin", size === "l" ? 64 : 40)));
  const cover = p.photos?.[0];
  if (cover) {
    const img = el("img", { src: srcOf(p, cover, size), alt, loading: size === "l" ? "eager" : "lazy", decoding: "async", onload: () => box.classList.add("loaded"), onerror: () => img.remove() });
    box.prepend(img);
  } else {
    box.classList.add("mapped", "loaded");
    box.prepend(mapPicture(p.geo, size === "l" ? 14 : 13, size === "l" ? 2 : 1));
    if (t) box.append(el("span.mapbadge", {}, icon("pin", 14), t("mapView")));
  }
  return box;
}

function placeCard(ctx, p, level = "h2") {
  const { t, link, regionName } = ctx;
  return el("article.placecard", {}, link({ joy: p.id }, "a", {},
    el("div.placetop", {}, picture(p, "s", "", t), el("div.placebadges", {}, el("span.badge", {}, t(`kind_${p.kind}`)), p.tour && el("span.badge.three", { title: t("tour3d") }, "3D"))),
    el("div.placebody", {}, el(level, { dir: "auto" }, p.name), el("p.small.muted", {}, [p.city, regionName(p.region)].filter((x, i, a) => a.indexOf(x) === i).join(" · "), p.km != null && ` · ${t("kmAway").replace("{n}", p.km)}`, p.visitors > 0 && el("span.placevisits", { title: t("visitorsN").replace("{n}", fmt(p.visitors, ctx.lang)) }, " · ", icon("people", 14), el("span", { "aria-hidden": "true" }, fmt(p.visitors, ctx.lang)), el("span.vh", {}, t("visitorsN").replace("{n}", fmt(p.visitors, ctx.lang))))),
      el("p.small.clamp", { dir: "auto" }, p.about))));
}

/** A centre and zoom that show all the points on a map of this width. */
function fit(points, width, height) {
  if (!points.length) return { center: [41.3, 64.6], zoom: 6 };
  const lats = points.map((p) => p[0]), lngs = points.map((p) => p[1]);
  const center = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2];
  const span = Math.max((Math.max(...lngs) - Math.min(...lngs)) / (width / 256), (Math.max(...lats) - Math.min(...lats)) * 1.25 / (height / 256), 0.004);
  return { center, zoom: Math.max(5, Math.min(15, Math.floor(Math.log2(360 / span)) - 1)) };
}

const km = ([a, b], [c, d]) => { const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
/** For an offer page: the places to see nearest to it (or in its region when its spot is not known). */
export async function placesNear(lang, point, region, n = 3) {
  const { places = [] } = await api(`/api/places?lang=${lang}`).catch(() => ({}));
  const near = point ? places.map((p) => ({ ...p, km: Math.round(km(point, p.geo)) })).filter((p) => p.km <= 60).sort((a, b) => a.km - b.km) : places.filter((p) => p.region === region);
  return near.slice(0, n);
}

// ---- all places --------------------------------------------------------------------------------
export async function placesList(ctx, id) {
  const { t, lang, page, alive, cfg, link, regionName, query } = ctx;
  const data = await api(`/api/places?lang=${lang}`);
  if (!alive(id)) return;
  document.title = `${t("places")} | SilkRoad`;
  const q = query(), regions = Object.keys(cfg.regions).filter((r) => data.places.some((p) => p.region === r));
  const f = { region: regions.includes(q.get("r")) ? q.get("r") : "", kind: data.kinds.includes(q.get("k")) ? q.get("k") : "", text: "", view: q.get("v") === "map" ? "map" : "list", sort: q.get("s") === "popular" ? "popular" : "" };
  const texts = new Map(data.places.map((p) => [p.id, fold([p.name, p.city, p.address, ...Object.values(cfg.regionNames[p.region])].join(" "))]));
  const shown = () => { const l = data.places.filter((p) => (!f.region || p.region === f.region) && (!f.kind || p.kind === f.kind) && (!f.text || texts.get(p.id).includes(fold(f.text)))); return f.sort === "popular" ? l.sort((a, b) => b.visitors - a.visitors) : l; };
  const remember = () => { const u = new URLSearchParams({ joy: 1 }); if (f.region) u.set("r", f.region); if (f.kind) u.set("k", f.kind); if (f.view === "map") u.set("v", "map"); if (f.sort) u.set("s", f.sort); history.replaceState(history.state, "", `/?${u}`); };

  const count = el("p.placecount", { role: "status" }), results = el("div.placeresults");
  const region = el("select", { "aria-label": t("region"), onchange: () => { f.region = region.value; draw(); } }, el("option", { value: "" }, t("allRegions")), regions.map((r) => el("option", { value: r, selected: r === f.region }, regionName(r))));
  const find = el("input", { type: "search", placeholder: t("placesFind"), "aria-label": t("placesFind"), oninput: () => { f.text = find.value.trim(); draw(); } });
  const kinds = el("div.chips.placekinds", { role: "group", "aria-label": t("places") }, ["", ...data.kinds.filter((k) => data.places.some((p) => p.kind === k))].map((k) =>
    el("button", { type: "button", "aria-pressed": String(f.kind === k), dataset: { k }, onclick: () => { f.kind = k; draw(); } }, k && icon(KIND_ICON[k], 18), k ? t(`kind_${k}`) : t("kindAll"))));
  const sort = el("select", { "aria-label": t("sortBy"), onchange: () => { f.sort = sort.value; draw(); } }, [["", t("sortRecommended")], ["popular", t("sortPopular")]].map(([v, w]) => el("option", { value: v, selected: v === f.sort }, w)));
  const views = el("div.segmented", { role: "group", "aria-label": `${t("listView")} / ${t("mapView")}` }, [["list", "listView", "image"], ["map", "mapView", "pin"]].map(([v, w, i]) =>
    el("button", { type: "button", "aria-pressed": String(f.view === v), dataset: { v }, onclick: () => { f.view = v; draw(); } }, icon(i, 18), t(w))));

  const PAGE = 24;
  let limit = PAGE;
  function draw(more = false) {
    if (!more) limit = PAGE;
    remember();
    for (const b of kinds.children) b.setAttribute("aria-pressed", String(b.dataset.k === f.kind));
    for (const b of views.children) b.setAttribute("aria-pressed", String(b.dataset.v === f.view));
    const list = shown();
    count.textContent = t("placesShown").replace("{n}", list.length);
    if (!list.length) return results.replaceChildren(el("div.card.empty", {}, icon("search", 40), el("p", {}, t("noPlaces"))));
    if (f.view === "list") {
      const grid = el("div.grid.places", {}, list.slice(0, limit).map((p) => placeCard(ctx, p)));
      // More cards come in pages, so a phone never builds three hundred photos at once; focus moves to the first new card.
      const moreBtn = list.length > limit && el("button.placemore", { type: "button", onclick: () => {
        const next = list.slice(limit, limit + PAGE).map((p) => placeCard(ctx, p));
        limit += PAGE;
        grid.append(...next);
        next[0]?.querySelector("a")?.focus();
        if (limit >= list.length) moreBtn.remove(); else moreBtn.lastChild.textContent = ` (${list.length - limit})`;
      } }, t("showMore"), el("span", {}, ` (${list.length - limit})`));
      return results.replaceChildren(grid, moreBtn || "");
    }
    const height = Math.round(Math.min(640, Math.max(420, innerHeight * 0.68))), width = Math.min(innerWidth, 1180);
    const { center, zoom } = fit(list.map((p) => p.geo), width, height);
    results.replaceChildren(el("div.placemap", {}, slippyMap({ center, zoom, height, words: mapWords(t), label: t("places"), markers: list.map((p) => ({ point: p.geo, kind: "pin", small: list.length > 40, label: p.name, href: `/?joy=${p.id}`, open: () => ctx.go({ joy: p.id }) })) })),
      el("ul.placeindex", {}, list.map((p) => el("li", {}, link({ joy: p.id }, "a", {}, el("b", { dir: "auto" }, p.name), el("span.small.muted", {}, p.city))))));
  }

  page(
    el("header.placehead", {}, el("div.stack", { style: "gap:10px" }, el("h1", {}, t("placesTitle")), el("p.muted.lead", {}, t("placesText").replace("{n}", data.places.length))),
      link({ meros: 1 }, "a.card.tourlink", {}, el("span.tourmark", { "aria-hidden": "true" }, "3D"), el("span.stack", { style: "gap:4px" }, el("b", {}, t("placeTours")), el("span.small.muted", {}, t("placeToursText"))), icon("next", 20))),
    data.places.some((p) => p.lang !== lang) && el("p.note", {}, t(data.translating ? "translatingNote" : "englishNote")),
    el("div.placetools", {}, el("div.placebar", {}, el("label.placefind", {}, icon("search", 18), find), region, sort, views), kinds),
    count, results);
  draw();
}

// ---- one place ---------------------------------------------------------------------------------
export async function placePage(ctx, id, pid) {
  const { t, lang, page, alive, link, regionName } = ctx;
  const p = await api(`/api/places/${encodeURIComponent(pid)}?lang=${lang}`);
  if (!alive(id)) return;
  document.title = `${p.name} | SilkRoad`;
  const url = `${location.origin}/?joy=${p.id}`;
  const share = async () => { try { if (navigator.share) return await navigator.share({ title: p.name, url }); } catch (e) { if (e.name === "AbortError") return; } if (await copy(url)) toast(t("copied")); };
  const cover = p.photos[0];
  const credit = cover?.commons ? p.credit && el("p.placecredit", {}, `${t("photoBy")}: `,
    p.credit.page ? el("a", { href: p.credit.page, target: "_blank", rel: "noopener noreferrer" }, p.credit.author || "Wikimedia Commons") : (p.credit.author || "Wikimedia Commons"),
    p.credit.licence && " · ", p.credit.licence && (p.credit.licenceUrl ? el("a", { href: p.credit.licenceUrl, target: "_blank", rel: "noopener noreferrer" }, p.credit.licence) : p.credit.licence), " · Wikimedia Commons") : cover?.credit ? el("p.placecredit", {}, `${t("photoBy")}: ${cover.credit}`) : null;
  const hero = picture(p, "l", p.name, t);
  const shots = p.photos.map((ph) => () => el("img.photo", { src: srcOf(p, ph, "l"), alt: p.name }));
  const gallery = p.photos.length > 1 && el("div.placegallery", { role: "list", "aria-label": t("photosTitle") }, p.photos.map((ph, i) =>
    el("button", { type: "button", role: "listitem", "aria-label": `${t("photosTitle")}: ${i + 1} / ${p.photos.length}`, onclick: () => ctx.lightbox(shots, i, p.name) }, el("img", { src: srcOf(p, ph, "s"), alt: "", loading: "lazy" }))));
  const offers = el("section.stack.placeoffers", { style: "gap:14px" }, el("div.row.between", {}, el("h2", {}, t("offersIn").replace("{region}", regionName(p.region))),
    link({ region: p.region }, "a.btn.ghost.mini", {}, t("seeAll"), icon("next", 18))));
  const facts = [[t("region"), regionName(p.region)], ...(p.years ? [["", p.years]] : [])];

  page(
    el("nav.crumbs", { "aria-label": t("places") }, link({ joy: 1 }, "a", {}, icon("prev", 16), t("allPlaces")), el("span", { "aria-hidden": "true" }, "/"), link({ joy: 1, r: p.region }, "a", {}, regionName(p.region))),
    el("figure.placehero", {}, el("div.placeframe", {}, hero, el("div.placebadges", {}, el("span.badge", {}, icon(KIND_ICON[p.kind], 16), t(`kind_${p.kind}`)), p.tour && el("span.badge.three", {}, "3D"))), credit, gallery || ""),
    p.lang !== lang && el("p.note", {}, t(p.translating ? "translatingNote" : "englishNote")),
    el("div.placegrid", {},
      el("article.stack.placetext", { style: "gap:16px" },
        el("div.stack", { style: "gap:6px" }, el("h1", { dir: "auto" }, p.name), el("p.muted", {}, [p.city, ...facts.map(([, v]) => v)].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ")),
          el("p.small.placevisitors", {}, icon("people", 16), t("visitorsN").replace("{n}", fmt(p.visitors, lang)), p.visitorsMonth > 0 && el("span.muted", {}, ` · ${t("visitorsMonth").replace("{n}", fmt(p.visitorsMonth, lang))}`))),
        el("p.placeabout", { dir: "auto" }, p.about),
        el("div.row.placeactions", {},
          p.tour && link({ meros: p.tour }, "a.btn.primary", {}, icon("dome", 18), t("tour3d")),
          el("a.btn", { href: earth(p.geo), target: "_blank", rel: "noopener noreferrer" }, icon("globe", 18), t("earth3d")),
          listenButton(() => `${p.name}. ${p.about}`, lang, t), el("button.ghost.mini", { type: "button", onclick: share }, icon("share", 18), t("share"))),
        el("div.card.placeaddress", {}, el("span.addricon", { "aria-hidden": "true" }, icon("pin", 22)),
          el("div.stack", { style: "gap:2px" }, el("span.small.muted", {}, t("address")), el("b", { dir: "auto" }, p.address)),
          el("button.ghost.mini", { type: "button", onclick: async () => { if (await copy(p.address)) toast(t("copied")); } }, t("copyAddress")))),
      el("aside.card.placemapcard", { "aria-label": t("mapView") }, slippyMap({ center: p.geo, zoom: p.kind === "nature" ? 11 : 16, height: 320, words: mapWords(t), label: p.name, markers: [{ point: p.geo, kind: "pin", label: p.name }] }), mapLinks(p.geo, p.name, mapWords(t)))),
    offers,
    p.nearby.length > 0 && el("section.stack", { style: "gap:14px" }, el("h2", {}, t("nearbyPlaces")), el("div.grid.places", {}, p.nearby.map((n) => placeCard(ctx, n, "h3")))));
  hero.onclick = p.photos.length ? () => ctx.lightbox(shots, 0, p.name) : null;
  api(`/api/places/${encodeURIComponent(p.id)}/seen`, {}).catch(() => {}); // counted once a day per visitor
  // Bookable experiences in the same region, nearest first, so a visit can include a maker's home.
  api("/api/listings?log=0").then((all) => {
    if (!alive(id)) return;
    const here = all.filter((l) => l.region === p.region).map((l) => [l, l.area ? km(p.geo, l.area) : 999]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    if (here.length) offers.append(el("div.grid", {}, here.map(([l]) => ctx.card(l, "h3"))));
    else offers.querySelector("a").className = "btn primary";
  }).catch(() => {});
  if (p.photos.length) { hero.tabIndex = 0; hero.setAttribute("role", "button"); hero.setAttribute("aria-label", `${t("photoBy")}: ${p.name}`); hero.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hero.onclick(); } }; }
}
