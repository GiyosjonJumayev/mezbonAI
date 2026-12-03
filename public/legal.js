// Terms, privacy, the guarantee, and the help centre with its questions and a way to write to support.
import { api, el } from "/common.js";
import { icon } from "/art.js";

const ICON = { terms: "flag", privacy: "shield", guarantee: "check" };

/** Who runs the platform, as the settings say; nothing is invented when a detail is missing. */
function operatorCard(t, o) {
  const rows = [o.name, o.address, o.inn && `INN / STIR: ${o.inn}`].filter(Boolean);
  const ways = [o.email && el("a.btn.ghost.mini", { href: `mailto:${o.email}` }, icon("bell", 16), o.email), o.telegram && el("a.btn.ghost.mini", { href: `https://t.me/${String(o.telegram).replace(/^@/, "")}`, target: "_blank", rel: "noopener noreferrer" }, "Telegram"), o.phone && el("a.btn.ghost.mini", { href: `tel:${o.phone}`, dir: "ltr" }, o.phone)].filter(Boolean);
  if (!rows.length && !ways.length) return null;
  return el("section.card", {}, el("h2.h3", {}, t("operatorTitle")), ...rows.map((r) => el("p", { style: "margin:0" }, r)), ways.length > 0 && el("div.row", {}, ways));
}

export async function legalPage(ctx, id, doc) {
  const { t, lang, page, alive, link } = ctx;
  const d = await api(`/api/legal/${encodeURIComponent(doc)}?lang=${lang}`);
  if (!alive(id)) return;
  document.title = `${d.title} | SilkRoad`;
  page(el("div.row", { style: "gap:14px" }, el("span.planicon", { "aria-hidden": "true" }, icon(ICON[doc] ?? "flag", 24)), el("h1", { style: "margin:0" }, d.title)),
    el("nav.row.doclinks", { "aria-label": t("helpTitle") }, [["terms", "termsLink"], ["privacy", "privacyLink"], ["guarantee", "guaranteeLink"], ["help", "helpLink"]].map(([k, w]) => link({ sahifa: k }, "a.btn.ghost.mini", { "aria-current": k === doc ? "page" : null }, t(w)))),
    d.draft && el("p.note.warn", { role: "note" }, t("draftNote")),
    d.lang !== lang && el("p.note.small", {}, t("englishVersion")),
    el("article.card.legal", { lang: d.lang }, d.sections.map((s, i) => el("section", {}, el("h2.h3", {}, `${i + 1}. ${s.h}`), s.p.map((p) => el("p", {}, p))))),
    operatorCard(t, d.operator));
}

export async function helpPage(ctx, id) {
  const { t, lang, page, alive, link, run, store } = ctx;
  const h = await api(`/api/help?lang=${lang}`);
  if (!alive(id)) return;
  document.title = `${t("helpTitle")} | SilkRoad`;
  let who = "guest";
  const search = el("input", { type: "search", placeholder: t("searchHelp"), "aria-label": t("searchHelp"), dir: "auto", oninput: () => draw() });
  const tabs = el("div.seg", { role: "group", "aria-label": t("helpTitle") }, [["guest", "forTravellersTab"], ["host", "forProvidersTab"]].map(([k, w]) => el("button", { type: "button", "aria-pressed": String(k === who), onclick: () => { who = k; for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.dataset.k === k)); draw(); }, dataset: { k } }, t(w))));
  const list = el("div.faq");
  const draw = () => {
    const q = search.value.trim().toLowerCase(), words = q.split(/\s+/).filter((w) => w.length > 2);
    const found = h.faq.filter((x) => (q ? words.every((w) => `${x.q} ${x.a}`.toLowerCase().includes(w)) : x.who === who));
    list.replaceChildren(...(found.length ? found.map((x, i) => el("details", { open: Boolean(q) && i < 3 }, el("summary", {}, x.q), el("p", {}, x.a))) : [el("p.muted", {}, t("noHelpMatch"))]));
  };
  draw();
  // Writing to support.
  const name = el("input", { required: true, maxlength: 80, autocomplete: "name", value: store.get("name") ?? "" }), email = el("input", { type: "email", required: true, maxlength: 120, autocomplete: "email", value: store.get("email") ?? "" });
  const topic = el("select", {}, ["booking", "payment", "host", "safety", "other"].map((k) => el("option", { value: k }, t(`topic_${k}`))));
  const booking = el("input", { maxlength: 200, placeholder: "https://…/?b=…", inputmode: "url" }), text = el("textarea", { required: true, minlength: 5, maxlength: 2000, rows: 4, dir: "auto" });
  const box = el("section.card", {}, el("h2", {}, t("contactSupport")));
  const send = run(async () => {
    const b = /[?&]b=([A-Za-z0-9_-]{20,64})/.exec(booking.value)?.[1] ?? (booking.value.trim() || null);
    await api("/api/support", { name: name.value, email: email.value, topic: topic.value, booking: b, text: text.value, lang });
    store.set("name", name.value.trim()); store.set("email", email.value.trim());
    box.replaceChildren(el("h2", {}, t("contactSupport")), el("div.note.ok", { role: "status" }, t("supportSent")));
  });
  box.append(el("form.stack", { onsubmit: (e) => { e.preventDefault(); send({ currentTarget: e.submitter }); } },
    el("div.fields", {}, el("label", {}, t("name"), name), el("label", {}, t("email"), email)), el("div.fields", {}, el("label", {}, t("supportTopic"), topic), el("label", {}, t("bookingLink"), booking)),
    el("label", {}, t("yourMessage"), text), el("div", {}, el("button.primary", { type: "submit" }, t("send")))));
  page(el("h1", {}, t("helpTitle")),
    el("div.stack.helpsearch", { style: "gap:12px" }, search, tabs),
    h.lang !== lang && el("p.note.small", {}, t("englishVersion")),
    list,
    el("div.two.even", {}, box, el("div.stack", { style: "gap:14px" }, operatorCard(t, h.operator),
      el("section.card", {}, el("h2.h3", {}, t("guaranteeLink")), el("p", {}, link({ sahifa: "guarantee" }, "a", {}, t("guaranteeLink"))), el("p", {}, link({ sahifa: "terms" }, "a", {}, t("termsLink")), " · ", link({ sahifa: "privacy" }, "a", {}, t("privacyLink")))))));
}
