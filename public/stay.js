// The traveller's part of registering at the place of stay (E-mehmon): a card on the booking page and a form for
// every guest. Nothing is kept in the browser; the details go to the server, which seals them for the provider.
import { api, el, toast } from "/common.js";
import { icon } from "/art.js";
import { countryOptions } from "/countries.js";

const LATIN = /^[\p{Script=Latin}][\p{Script=Latin}' .-]{0,59}$/u;
const addDays = (d, n) => new Date(+new Date(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const todayTashkent = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);

/** The card: where registration stands, and the button that opens the form. `ctx` = { t, lang, b, stay, longDate, reload }. */
export function stayCard(ctx) {
  const { t, b, stay, longDate } = ctx;
  const say = {
    waiting: el("div.note.warn", { role: "status" }, t("stayMail")),
    ready: el("div.note.ok", { role: "status" }, icon("check", 18), " ", t("staySent")),
    none: el("div.note.ok", { role: "status" }, icon("check", 18), " ", t("stayNone")),
    done: el("div.note.ok", { role: "status" }, icon("check", 18), " ", t("stayDone")),
  }[stay.status];
  let names;
  try { names = new Intl.DisplayNames([ctx.lang, "en"], { type: "region" }); } catch { names = { of: (c) => c }; }
  return el("section.card.staycard", { id: "stay", "aria-labelledby": "stay-title" },
    el("h2.row", { id: "stay-title" }, icon("passport", 22), t("stayTitle")),
    el("dl.facts", {}, [[t("nights"), String(stay.nights)], [t("stayCheckout"), longDate(stay.checkout)]].map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
    say,
    stay.status === "waiting" && el("p", {}, t("stayText")),
    stay.given.length > 0 && el("ul.staypeople", {}, stay.given.map((p) => el("li", {}, el("span", { dir: "ltr" }, p.name), el("span.muted.small", {}, [names.of(p.country) ?? p.country, p.passport && el("span", { dir: "ltr" }, p.passport)].filter(Boolean).flatMap((x, i) => (i ? [" · ", x] : [x])))))),
    stay.can_edit && el("button" + (stay.status === "waiting" ? ".primary" : ""), { type: "button", onclick: () => stayForm(ctx) }, icon("passport", 20), t(stay.status === "waiting" ? "staySend" : "stayEdit")),
    el("p.small.muted.row", {}, icon("shield", 16), el("span", {}, t("stayPrivacy"), " ", el("a", { href: stay.emehmon, target: "_blank", rel: "noopener" }, "emehmon.uz"))));
}

/** One fieldset per guest. Fields that only foreigners need hide when the citizenship is Uzbekistan. */
function personFields(t, lang, n, stay, b) {
  const id = (k) => `stay-${n}-${k}`;
  const field = (k, label, input, hint) => {
    input.id = id(k); input.name = k;
    const err = el("span.fielderr", { id: id(k) + "-err", hidden: true });
    input.setAttribute("aria-describedby", [hint && id(k) + "-hint", id(k) + "-err"].filter(Boolean).join(" "));
    return el("div.field", { dataset: { k } }, el("label", { for: id(k) }, label), input, hint && el("span.small.muted", { id: id(k) + "-hint" }, hint), err);
  };
  const text = (opts) => el("input", { type: "text", autocomplete: "off", spellcheck: "false", dir: "ltr", ...opts });
  const country = el("select", { required: true }, el("option", { value: "" }, "—"), countryOptions(lang).map((c) => el("option", { value: c.code }, c.name)));
  const sex = el("select", {}, el("option", { value: "" }, "—"), el("option", { value: "F" }, t("stayFemale")), el("option", { value: "M" }, t("stayMale")));
  const foreign = el("div.stayforeign.grid2", {},
    field("sex", t("staySex"), sex),
    field("birth", t("stayBirth"), el("input", { type: "date", max: todayTashkent(), min: "1900-01-01", autocomplete: n === 1 ? "bday" : "off" })),
    field("passport", t("stayPassport"), text({ maxlength: 24, autocapitalize: "characters", inputmode: "text" })),
    field("expiry", t("stayExpiry"), el("input", { type: "date", min: stay.checkout })),
    field("entry", t("stayEntry"), el("input", { type: "date", max: b.date, min: addDays(b.date, -365) })),
    field("visa", t("stayVisa"), text({ maxlength: 24, autocapitalize: "characters" })));
  const set = el("fieldset.stayperson", {}, el("legend", {}, t("stayGuestN").replace("{n}", n)),
    el("div.grid2", {},
      field("surname", t("staySurname"), text({ maxlength: 60, autocapitalize: "characters", autocomplete: n === 1 ? "family-name" : "off" }), t("stayLatin")),
      field("given", t("stayGiven"), text({ maxlength: 60, autocapitalize: "characters", autocomplete: n === 1 ? "given-name" : "off" }), t("stayLatin"))),
    field("country", t("stayCountry"), country),
    foreign);
  const sync = () => { foreign.hidden = country.value === "UZ"; };
  country.onchange = sync;
  return set;
}

/** Reads and checks one guest's fields the way the server will; marks what is wrong. */
function readPerson(t, set, stay) {
  const v = (k) => set.querySelector(`[name="${k}"]`)?.value.trim() ?? "";
  const wrong = [];
  const mark = (k, msg) => {
    const box = set.querySelector(`.field[data-k="${k}"]`), input = box.querySelector("input, select"), err = box.querySelector(".fielderr");
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    err.hidden = !msg; err.textContent = msg ?? "";
    if (msg) wrong.push(input);
  };
  const p = { surname: v("surname"), given: v("given"), country: v("country") };
  mark("surname", !p.surname ? t("stayFill") : !LATIN.test(p.surname) ? t("stayLatinErr") : null);
  mark("given", !p.given ? t("stayFill") : !LATIN.test(p.given) ? t("stayLatinErr") : null);
  mark("country", p.country ? null : t("stayFill"));
  const foreign = p.country && p.country !== "UZ";
  for (const k of ["sex", "birth", "passport", "expiry", "entry", "visa"]) mark(k, null);
  if (foreign) {
    Object.assign(p, { sex: v("sex"), birth: v("birth"), passport: v("passport").toUpperCase().replace(/[\s-]/g, ""), expiry: v("expiry") || null, entry: v("entry") || null, visa: v("visa") || null });
    mark("sex", p.sex ? null : t("stayFill"));
    mark("birth", p.birth ? null : t("stayFill"));
    mark("passport", !p.passport ? t("stayFill") : /^[A-Z0-9]{5,20}$/.test(p.passport) ? null : t("stayPassErr"));
    mark("expiry", p.expiry && p.expiry < stay.checkout ? t("stayExpErr") : null);
    if (p.visa && !/^[A-Z0-9-]{3,20}$/i.test(p.visa.replace(/\s/g, ""))) mark("visa", t("stayFill"));
  }
  return { p, wrong };
}

/** The form, in a dialog so that the page refreshing underneath never wipes what is being typed. */
function stayForm(ctx) {
  const { t, lang, b, stay, reload } = ctx;
  const sets = Array.from({ length: stay.guests }, (_, i) => personFields(t, lang, i + 1, stay, b));
  const consent = el("input", { type: "checkbox", id: "stay-consent", required: true });
  const alert = el("div.note.bad", { role: "alert", hidden: true });
  const send = el("button.primary", { type: "submit" }, icon("passport", 20), t("staySend"));
  const d = el("dialog.staydialog", { "aria-labelledby": "staydlg-title" });
  const form = el("form.stack", { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    alert.hidden = true;
    const read = sets.map((s) => readPerson(t, s, stay)), wrong = read.flatMap((r) => r.wrong);
    if (!consent.checked) { wrong.push(consent); consent.setAttribute("aria-invalid", "true"); } else consent.removeAttribute("aria-invalid");
    if (wrong.length) { wrong[0].focus(); return; }
    send.disabled = true; send.setAttribute("aria-busy", "true");
    try {
      await api(`/api/bookings/${encodeURIComponent(b.token)}/stay`, { people: read.map((r) => r.p), consent: true });
      d.close(); d.remove(); toast(t("staySent")); reload();
    } catch (err) {
      alert.textContent = { passport: t("stayExpErr"), registered: t("stayDone"), consent: t("stayConsent") }[err.code] ?? (lang === "uz" ? err.message : t("e_other"));
      alert.hidden = false; alert.focus?.();
    } finally { send.disabled = false; send.removeAttribute("aria-busy"); }
  } },
    el("div.signhead", {}, el("h2", { id: "staydlg-title" }, t("stayTitle")), el("button.ghost.iconbtn", { type: "button", "aria-label": t("close"), title: t("close"), onclick: () => d.close() }, "✕")),
    el("p.small.muted.row", {}, icon("shield", 16), t("stayPrivacy")),
    alert, sets,
    el("label.check", { for: "stay-consent" }, consent, el("span", {}, t("stayConsent"))),
    el("div.row", {}, send, el("button", { type: "button", onclick: () => d.close() }, t("close"))));
  alert.tabIndex = -1;
  d.append(form);
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  d.querySelector("input")?.focus();
}
