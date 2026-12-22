// Trip planner and trip page. `ctx` carries the shared helpers of the traveller app.
import { PAY_NAME, api, el, store, toast, uzs, visual } from "/common.js";
import { icon } from "/art.js";

/** Remembers the form while the traveller looks at one experience and comes back. */
let form = null, plan = null, skip = [], read = "";
let touched = null, buildNow = false;
/** Fields filled in from the traveller's own words; they give way when the words change. */
const auto = new Set();

export function planner(ctx, id) {
  const { t, cfg, lang, run, money, longDate, regionName, placeOf, link, page, back, alive, go, why, hotel, addDays, today, contactFields } = ctx;
  form ??= { from: addDays(today(), 3), days: 3, guests: 2, pace: "full", budget: "", wish: "", regions: new Set(), interests: new Set() };
  touched ??= new Set();
  const out = el("div.stack", { style: "gap:26px", "aria-live": "polite" });
  const chips = (k, label, set, opts, name, pic) => el("div.stack", { style: "gap:8px" }, el("span.small.muted", {}, label), el("div.chips", { role: "group", "aria-label": label }, opts.map((o) => el("button", { type: "button", "aria-pressed": String(set.has(o)), onclick: (e) => { auto.delete(k); set.has(o) ? set.delete(o) : set.add(o); e.currentTarget.setAttribute("aria-pressed", String(set.has(o))); } }, pic && icon(o, 18), name(o)))));
  const field = (k, props) => { const i = el("input", { ...props, value: form[k], oninput: () => { form[k] = i.value; auto.delete(k); touched.add(k); } }); return i; };
  const pace = el("select", { onchange: () => { form.pace = pace.value; auto.delete("pace"); touched.add("pace"); } }, el("option", { value: "full" }, t("paceFull")), el("option", { value: "calm" }, t("paceCalm")));
  pace.value = form.pace;
  const wish = el("textarea", { maxlength: 600, rows: 2, oninput: () => { form.wish = wish.value; } });
  wish.value = form.wish;

  const build = run(async () => {
    const words = form.wish.trim(), fresh = words !== read;
    // A field the traveller did not touch does not overrule what they wrote.
    const own = (k) => !words || (fresh ? touched.has(k) && !auto.has(k) : true), num = (k) => (own(k) ? Number(form[k]) || null : null), list = (k) => (fresh && auto.has(k) ? [] : [...form[k]]);
    out.replaceChildren(el("div.skeleton", { style: "height:180px" }));
    try {
      plan = await api("/api/trips/plan", { from: form.from, days: num("days"), guests: num("guests"), pace: own("pace") ? form.pace : null, budget: num("budget"), wish: fresh ? words : "", regions: list("regions"), interests: list("interests"), skip });
    } catch (e) { out.replaceChildren(); throw e; }
    if (words && fresh) { // show what was understood, so it can be corrected
      const a = plan.asked;
      for (const [k, v] of [["days", a.days], ["guests", a.guests], ["pace", a.perDay === 1 ? "calm" : "full"], ["budget", a.budget ?? ""]]) if (String(form[k]) !== String(v)) { form[k] = v; auto.add(k); }
      for (const k of ["regions", "interests"]) { const set = new Set(a[k]); if (set.size) { if (set.size !== form[k].size || a[k].some((x) => !form[k].has(x))) auto.add(k); form[k] = set; } else if (auto.has(k)) form[k] = new Set(); }
      read = words;
      if (alive(id)) planner(ctx, id);
    } else if (alive(id)) show();
    out.isConnected || document.querySelector(".route")?.scrollIntoView({ block: "start" });
  });
  function show() {
    const count = plan.days.reduce((s, d) => s + d.items.length, 0);
    if (!count) return out.replaceChildren(el("div.note.warn", { role: "status" }, t("tripNone")));
    const name = el("input", { maxlength: 80, autocomplete: "name", required: true, value: store.get("name") ?? "" });
    const contact = contactFields();
    const total = plan.days.flatMap((d) => d.items).reduce((s, x) => s + x.price_uzs, 0) * plan.asked.guests;
    let before = null;
    out.replaceChildren(
      el("ol.route", {}, plan.days.map((d, n) => {
        const moved = before && before !== d.region;
        before = d.region;
        return el("li", {}, el("div.row.between", {}, el("h2", {}, `${lang === "zh" ? `第${n + 1}天` : lang === "ko" || lang === "ja" ? `${n + 1}${t("tripDay")}` : lang === "uz" ? `${n + 1}-kun` : lang === "tr" ? `${n + 1}. ${t("tripDay")}` : `${t("tripDay")} ${n + 1}`}`), el("span.muted", {}, `${longDate(d.date)} · ${regionName(d.region)}`)),
          moved && el("p.small.travel", {}, icon("route", 18), `${t("tripMove")} ${regionName(d.region)}`),
          d.items.length ? d.items.map((x) => el("article.stop", {}, el("div.art", {}, visual({ ...x, id: x.listing_id }), x.demo && el("span.badge", {}, t("sample"))),
            el("div.stack", { style: "gap:5px" }, el("b", { dir: "ltr", style: "justify-self:start" }, x.time), el("h3", {}, x.i18n[lang].title), el("p.small.muted", {}, `${x.host} · ${placeOf(x)} · ${x.duration_min} ${t("minutes")}`), el("span.price", {}, x.before_uzs > x.price_uzs && [el("s", {}, uzs(x.before_uzs, lang, null)), " "], money(x.price_uzs), " ", el("small", {}, t("perPerson"))),
              el("div.row", {}, link({ l: x.listing_id }, "a", {}, t("open")), x.more && el("button.ghost.mini.text", { type: "button", "aria-label": `${t("swap")}: ${x.i18n[lang].title}`, onclick: (e) => { skip = [...skip, x.listing_id]; build(e); } }, t("swap")),
                el("button.ghost.mini.text", { type: "button", "aria-label": `${t("remove")}: ${x.i18n[lang].title}`, onclick: () => { d.items = d.items.filter((y) => y !== x); show(); } }, t("remove"))))))
            : el("p.muted", {}, t("tripFree")));
      })),
      el("form.card", { onsubmit: (e) => { e.preventDefault(); reserve({ currentTarget: e.submitter }); } }, el("dl.sum", {}, el("dt.all", {}, `${t("total")} (${count} × ${plan.asked.guests})`), el("dd.all", {}, money(total))), el("label", {}, t("name"), name), contact.node, el("button.primary.wide", { type: "submit" }, t("tripHold")), el("p.small.muted", {}, t("tripAll"))));
    const reserve = run(async () => {
      store.set("name", name.value.trim());
      try {
        const trip = await api("/api/trips", { guests: plan.asked.guests, guest_name: name.value, ...contact.value(), lang, hotel_code: hotel?.code, items: plan.days.flatMap((d) => d.items.map((x) => ({ listing_id: x.listing_id, date: d.date, time: x.time, expect_uzs: x.price_uzs * plan.asked.guests }))) });
        store.set("trips", JSON.stringify([trip.token, ...store.json("trips", [])].slice(0, 10)));
        store.set("bookings", JSON.stringify([...trip.bookings.map((b) => b.token), ...store.json("bookings", [])].slice(0, 40)));
        plan = null;
        skip = [];
        go({ trip: trip.token });
      } catch (e) {
        if (!["full", "closed", "past", "notfound", "price"].includes(e.code)) throw e;
        toast(why(e), true); // someone was faster: look again at what is free now
        await build({});
      }
    });
  }
  // Ready trips: one tap fills the form and builds the route from what is free.
  const shelf = el("section.stack", { style: "gap:14px" });
  const use = (p) => { Object.assign(form, { days: p.days, regions: new Set(p.regions), interests: new Set(p.interests), pace: p.pace, wish: "" }); read = ""; skip = []; auto.clear(); for (const k of ["days", "regions", "interests", "pace"]) touched.add(k); buildNow = true; planner(ctx, id); };
  api("/api/trips/packages").then((list) => {
    if (!alive(id) || !list.length) return;
    const want = ctx.query().get("paket"), hit = list.find((p) => p.id === want);
    if (hit && !plan) { history.replaceState(null, "", "/?plan=1"); return use(hit); }
    shelf.replaceChildren(el("h2", {}, t("pkTitle")), el("div.packs", {}, list.map((p) => packCard(ctx, p, () => use(p)))));
  }).catch(() => {});
  page(back(), el("div.stack", { style: "gap:10px" }, el("h1", {}, t("trip")), el("p.muted", { style: "max-width:64ch" }, t("tripSub"))), shelf,
    el("form.card", { onsubmit: (e) => { e.preventDefault(); skip = []; build({ currentTarget: e.submitter }); } }, el("label", {}, t("tripWish"), wish),
      el("div.fields", {}, el("label", {}, t("date"), field("from", { type: "date", min: addDays(today(), 1), max: addDays(today(), 330), required: true })), el("label", {}, t("tripDays"), field("days", { type: "number", min: 1, max: 14, inputmode: "numeric" })), el("label", {}, t("guests"), field("guests", { type: "number", min: 1, max: 30, inputmode: "numeric" })), el("label", {}, t("pace"), pace), el("label", {}, t("tripBudget"), field("budget", { type: "number", min: 1000, step: 1000, inputmode: "numeric" }))),
      chips("regions", t("region"), form.regions, Object.keys(cfg.regions), regionName), chips("interests", t("activity"), form.interests, Object.keys(cfg.categories), (o) => cfg.categories[o][lang], true),
      el("button.primary.wide", { type: "submit" }, icon("route", 20), t("tripBuild"))), out);
  if (buildNow) { buildNow = false; build({}); } else if (plan) show();
}

/** A ready trip as a card; `go` opens it in the planner. */
export function packCard(ctx, p, go) {
  const { t, lang, money, regionName } = ctx;
  return el("button.packcard", { type: "button", onclick: go }, el("img", { src: `/sights/${p.photo}-s.img`, alt: "", loading: "lazy" }),
    el("span.packdays", {}, `${p.days} ${t("tripDays").toLowerCase()}`), p.sample && el("span.badge", {}, t("sample")),
    el("span.packbody", {}, el("b", {}, p.name[lang]), el("span.small", {}, p.text[lang]), el("span.small.muted", {}, p.regions.map(regionName).join(" → ")),
      el("span.packprice", {}, `${t("pkFrom")} `, el("b", {}, money(p.from_uzs)), ` ${t("perPerson")}`)));
}

export async function tripPage(ctx, id, token) {
  const { t, lang, run, money, longDate, placeOf, link, page, alive, copy, every } = ctx;
  let last = "";
  const load = async () => {
    let trip = await api(`/api/trips/${encodeURIComponent(token)}`);
    if (!last && trip.bookings.some((b) => b.status === "pending" && b.payment?.provider === "octo")) trip = await api(`/api/trips/${encodeURIComponent(token)}/refresh`, {}).catch(() => trip);
    const sig = JSON.stringify(trip);
    if (!alive(id) || sig === last) return;
    last = sig;
    const tone = (s) => ({ confirmed: ".ok", declined: ".bad", expired: ".bad", cancelled: ".bad", pending: ".warn" })[s] ?? "";
    page(link({ my: 1 }, "a.back", {}, t("myBookings")), el("div.row.between", {}, el("h1", {}, t("tripMine")), el("button", { onclick: async () => { if (await copy(`${location.origin}/?trip=${trip.token}`)) toast(t("copied")); } }, icon("share", 20), t("copyLink"))),
      trip.waiting > 0 && el("div.note.warn", { role: "status" }, `${trip.waiting} ${t("tripLeft")}`),
      trip.waiting > 1 && trip.payMethods.length > 0 && el("fieldset.pay", {}, el("legend", {}, `${t("payTrip")}: ${money(trip.bookings.filter((b) => b.status === "pending").reduce((s, b) => s + b.total_uzs, 0))}`), trip.payMethods.map((method, n) => el("button" + (n ? "" : ".primary") + ".wide", { type: "button", onclick: run(async () => {
        const r = await api(`/api/trips/${trip.token}/pay`, { method });
        if (r.url) location.href = r.url; else await load();
      }) }, PAY_NAME[method] ? [icon("wallet", 20), PAY_NAME[method]] : t("pay"))), el("p.small.muted", {}, t("payTripNote"))),
      el("ol.route", {}, trip.bookings.map((b) => el("li", {}, el("div.row.between", {}, el("h2", {}, longDate(b.date)), el("span.badge" + tone(b.status), {}, t(b.status))),
        el("article.stop", {}, el("div.art", {}, visual({ ...b, id: b.listing_id })), el("div.stack", { style: "gap:5px" }, el("b", { dir: "ltr", style: "justify-self:start" }, b.time), el("h3", {}, b.i18n[lang].title), el("p.small.muted", {}, placeOf(b)), el("span.price", {}, money(b.total_uzs)),
          el("div", {}, link({ b: b.token }, "a.btn" + (b.status === "pending" ? ".primary" : ""), {}, t(b.status === "pending" ? "tripOpen" : "open")))))))),
      el("div.card", {}, el("dl.sum", {}, el("dt.all", {}, t("total")), el("dd.all", {}, money(trip.total_uzs))), el("p.small.muted", {}, t("keepLink"))));
  };
  await load();
  every(load, 5000);
}
