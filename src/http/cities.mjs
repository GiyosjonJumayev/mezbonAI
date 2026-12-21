// A page for each city, and for each craft in a city, in ten languages: /en/samarkand, /de/rishton/pottery. Written on the
// server from what is in the catalogue and the guide to places, so a search engine reads the same page a traveller sees.
import { CATEGORIES, LANGS, LANG_NAMES, UI } from "../lib/i18n.mjs";
import { upcoming } from "../lib/events.mjs";
import { CITIES } from "../lib/promo.mjs";
import { fail, today } from "../lib/util.mjs";

/** The address of a city, its region, and whether it stands for the whole region or only for itself. */
export const CITY_PAGES = {
  samarkand: ["samarqand", "samarqand", true], bukhara: ["buxoro", "buxoro", true], khiva: ["xiva", "xorazm", true], tashkent: ["toshkent", "toshkent", true], fergana: ["fargona", "fargona", true], nukus: ["nukus", "qoraqalpogiston", true], termez: ["termiz", "surxondaryo", true],
  shahrisabz: ["shahrisabz", "qashqadaryo", false], margilan: ["margilon", "fargona", false], rishton: ["rishton", "fargona", false], kokand: ["qoqon", "fargona", false],
};
const PATH = new RegExp(`^/(${LANGS.join("|")})/(${Object.keys(CITY_PAGES).join("|")})(?:/(${Object.keys(CATEGORIES).join("|")}))?$`);
const HERO = { samarkand: "registon", bukhara: "labihovuz", khiva: "ichonqala", tashkent: "chorsu", fergana: "yodgorlik", shahrisabz: "oqsaroy", margilan: "yodgorlik", rishton: "xpot1", kokand: "xudoyorxon", termez: "sultonsaodat" };
const KEEP = 5 * 60e3, MIN_PLACES = 3;
const MONTHS_UZ = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ld = (v) => JSON.stringify(v).replace(/</g, "\\u003c"), cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const fold = (s) => String(s ?? "").toLowerCase().replace(/[ʻʼ‘’'`]/g, "");
const src = (f, size = "s") => (f.startsWith("@") ? `/sights/${f.slice(1)}-${size}.img` : `/photos/${f}`);
const monthOf = (m, lang) => (lang === "uz" ? `${MONTHS_UZ[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}` : new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : lang, { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${m}-01T00:00:00Z`)));
const dayOf = (d, lang) => (lang === "uz" ? `${Number(d.slice(8))}-${MONTHS_UZ[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : lang, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${d}T00:00:00Z`)));

export function createCities({ core, config, sights }) {
  const base = config.publicUrl, cache = new Map();
  const inCity = (slug, list) => { const [key, region, whole] = CITY_PAGES[slug], names = [fold(CITIES[key].uz), fold(CITIES[key].en)]; return list.filter((l) => l.region === region && (whole || names.some((n) => fold(l.place ?? l.city).includes(n)))); };
  /** Offers of a city, real ones first. Never logged: a page being built is not a traveller's search. */
  const offersOf = async (slug) => inCity(slug, await core.search({ log: false })).sort((a, b) => a.demo - b.demo);
  async function placesOf(slug, lang) {
    const region = CITY_PAGES[slug][1], [uz, own] = [await core.placesList("uz", { region }), await core.placesList(lang, { region })];
    const ids = new Set(inCity(slug, uz.places.map((p) => ({ ...p, place: p.city }))).map((p) => p.id));
    return own.places.filter((p) => ids.has(p.id)).sort((a, b) => Number(Boolean(b.photos.length)) - Number(Boolean(a.photos.length)));
  }

  async function build(lang, slug, category) {
    const t = (k) => UI[k][lang], [key, region] = CITY_PAGES[slug], city = CITIES[key][lang], all = await offersOf(slug), offers = category ? all.filter((l) => l.category === category) : all;
    if (category && !offers.length) throw fail(404, "Sahifa topilmadi", "notfound");
    const places = (await placesOf(slug, lang)).slice(0, category ? 6 : 12), craft = category && CATEGORIES[category][lang], events = upcoming(today(), { region, city: key }).filter((e) => e.region && (!category || e.categories?.includes(category))).slice(0, 5);
    const path = (g, s = slug, c = category) => `/${g}/${s}${c ? `/${c}` : ""}`, url = base + path(lang), h1 = category ? `${craft}: ${city}` : t("gTitle").replace("{city}", city);
    const hero = offers[0]?.photo && category ? src(offers[0].photo, "l") : HERO[slug] ? `/sights/${HERO[slug]}-l.img` : null, used = [HERO[slug], ...offers.flatMap((l) => (l.photo?.startsWith("@") ? [l.photo.slice(1)] : [])), ...places.filter((p) => p.photos[0]?.commons).map((p) => p.id)].filter((x) => x && sights.has(x));
    const facts = [places.length && `${t("gPlaces")}: ${places.length}`, offers.length && `${t("gOffers")}: ${offers.length}`].filter(Boolean).join(" · ");
    const description = cut(category ? offers.map((l) => (l.i18n[lang] ?? l.i18n.en).description).join(" ") : `${h1}. ${places.slice(0, 5).map((p) => p.name).join(", ")}. ${facts}.`, 200);
    const real = offers.filter((l) => !l.demo), index = !config.demoSite && (category ? real.length > 0 : places.length >= MIN_PLACES || real.length > 0);
    // Authors of the photos, if Wikimedia answers in time; every place's own page names them too.
    const credits = (await Promise.all([...new Set(used)].map((x) => Promise.race([sights.credit(x).catch(() => null), new Promise((ok) => setTimeout(ok, 1500, null))])))).filter((c) => c?.author);
    const names = [...new Map(credits.map((c) => [`${c.author}|${c.licence}`, c])).values()], price = (n) => `${new Intl.NumberFormat("ru-RU").format(n).replace(/\s/g, " ")} UZS`;
    const crafts = Object.keys(CATEGORIES).map((c) => [c, all.filter((l) => l.category === c).length]).filter(([, n]) => n);

    const card = (l) => { const x = l.i18n[lang] ?? l.i18n.en; return `<article class="tile-l"><a href="/?l=${esc(l.id)}&amp;lang=${lang}"><div class="art">${l.photo ? `<img class="photo" src="${esc(src(l.photo))}" alt="" loading="lazy">` : ""}${l.demo ? `<span class="badge">${esc(t("sample"))}</span>` : ""}</div><div class="body"><h3>${esc(x.title)}</h3><div class="meta"><span>${l.duration_min} ${esc(t("minutes"))}</span>${l.reviews ? `<span>★ ${l.rating} (${l.reviews})</span>` : ""}</div><div class="foot"><span class="price">${price(l.price_uzs)} <small>${esc(t(l.unit === "vehicle" ? "perVehicle" : "perPerson"))}</small></span></div></div></a></article>`; };
    const spot = (p) => { const ph = p.photos[0]; return `<article class="tile-l"><a href="/?joy=${esc(p.id)}&amp;lang=${lang}"><div class="art">${ph ? `<img class="photo" src="${ph.file ? `/photos/${esc(ph.file)}` : `/sights/${esc(p.id)}-s.img`}" alt="" loading="lazy">` : ""}</div><div class="body"><h3>${esc(p.name)}</h3><p class="small muted">${esc(cut(p.about ?? "", 140))}</p></div></a></article>`; };
    const when = (e) => (e.kind === "usual" ? `${esc(t("evUsual"))}: ${esc(monthOf(e.month, lang))}` : esc(e.from === e.to ? dayOf(e.from, lang) : `${dayOf(e.from, lang)} – ${dayOf(e.to, lang)}`));
    const crumbs = [[UI.headline ? "SilkRoad" : "", `${base}/?lang=${lang}`], [city, base + path(lang, slug, null)], ...(category ? [[craft, url]] : [])];
    const data = [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
      { "@context": "https://schema.org", "@type": "ItemList", name: h1, itemListElement: (category ? real.map((l) => `${base}/?l=${l.id}&lang=${lang}`) : [...real.map((l) => `${base}/?l=${l.id}&lang=${lang}`), ...places.map((p) => `${base}/?joy=${p.id}&lang=${lang}`)]).slice(0, 30).map((u, i) => ({ "@type": "ListItem", position: i + 1, url: u })) }];
    return `<!doctype html>
<html lang="${lang}"${lang === "ar" ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(h1)} | SilkRoad</title><meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0a141f" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website"><meta property="og:site_name" content="SilkRoad Experience OS"><meta property="og:title" content="${esc(h1)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}">${hero ? `<meta property="og:image" content="${esc(base + hero)}">` : ""}
<meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="${esc(url)}">
${LANGS.map((g) => `<link rel="alternate" hreflang="${g}" href="${esc(base + path(g))}">`).join("")}<link rel="alternate" hreflang="x-default" href="${esc(base + path("en"))}">${index ? "" : '\n<meta name="robots" content="noindex">'}
<link rel="icon" href="/icon.svg"><link rel="manifest" href="/manifest.webmanifest"><script src="/theme.js"></script><link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/components.css">
${data.filter((x) => x.itemListElement.length).map((x) => `<script type="application/ld+json">${ld(x)}</script>`).join("\n")}
</head>
<body class="citypage">
<a class="skip" href="#app">${esc(h1)}</a>
<header class="top"><div class="wrap"><a class="brand" href="/?lang=${lang}"><img src="/icon.svg" alt="">SilkRoad <span>Experience OS</span></a><nav aria-label="SilkRoad"><a href="/?lang=${lang}">${esc(t("explore"))}</a><a href="/?joy=1&amp;lang=${lang}">${esc(t("gPlaces"))}</a><a href="/?taqvim=1&amp;lang=${lang}">${esc(t("evTitle"))}</a></nav></div></header>
<main id="app" tabindex="-1">
<section class="cityhero">${hero ? `<img src="${esc(hero)}" alt="">` : ""}<div class="wrap">${category ? `<p><a href="${path(lang, slug, null)}">${esc(city)}</a></p>` : ""}<h1>${esc(h1)}</h1><p>${esc(facts)}</p></div></section>
<div class="wrap citybody">
${offers.length ? `<section><h2>${esc(category ? craft : t("gOffers"))}</h2><div class="grid">${offers.slice(0, 24).map(card).join("")}</div></section>` : ""}
${crafts.length && (!category || crafts.length > 1) ? `<nav class="citylinks" aria-label="${esc(t("activity"))}">${crafts.filter(([c]) => c !== category).map(([c, n]) => `<a class="btn" href="${path(lang, slug, c)}">${esc(CATEGORIES[c][lang])} (${n})</a>`).join("")}</nav>` : ""}
${places.length ? `<section><h2>${esc(t("gPlaces"))}</h2><div class="grid">${places.map(spot).join("")}</div></section>` : ""}
${events.length ? `<section><h2>${esc(t("evTitle"))}</h2><ul class="cityevents">${events.map((e) => `<li><b>${esc(e.name[lang])}</b><span>${when(e)}</span></li>`).join("")}</ul><p class="small muted">${esc(t("evNote"))}</p></section>` : ""}
<nav class="cityfoot" aria-label="${esc(t("gCities"))}"><h2 class="h3">${esc(t("gCities"))}</h2><p>${Object.keys(CITY_PAGES).filter((s) => s !== slug).map((s) => `<a href="${path(lang, s, null)}">${esc(CITIES[CITY_PAGES[s][0]][lang])}</a>`).join(" ")}</p><p>${LANGS.filter((g) => g !== lang).map((g) => `<a href="${path(g)}" hreflang="${g}" lang="${g}">${esc(LANG_NAMES[g])}</a>`).join(" ")}</p></nav>
${names.length ? `<p class="placecredit">${esc(t("photoCredits"))}: ${names.map((c) => `${c.page ? `<a href="${esc(c.page)}" rel="noopener">${esc(c.author)}</a>` : esc(c.author)}${c.licence ? ` (${esc(c.licence)})` : ""}`).join("; ")} · Wikimedia Commons</p>` : ""}
</div></main>
</body>
</html>
`;
  }

  return {
    match: (pathname) => PATH.exec(pathname),
    async page([, lang, slug, category]) {
      const k = `${lang}/${slug}/${category ?? ""}`, hit = cache.get(k);
      if (hit && Date.now() - hit.at < KEEP) return hit.html;
      const html = await build(lang, slug, category);
      cache.set(k, { at: Date.now(), html }); // at most cities × crafts × languages
      return html;
    },
    /** For the sitemap: cities with something to see, and crafts somebody real offers there. */
    async paths() {
      const out = [];
      for (const slug of Object.keys(CITY_PAGES)) {
        const real = (await offersOf(slug)).filter((l) => !l.demo);
        if (real.length || (await placesOf(slug, "uz")).length >= MIN_PLACES) out.push(slug);
        for (const c of new Set(real.map((l) => l.category))) out.push(`${slug}/${c}`);
      }
      return out.flatMap((p) => LANGS.map((g) => `/${g}/${p}`));
    },
  };
}
