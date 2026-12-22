// The craft passport: one stamp for each kind of experience a traveller has really been to, and the three great cities of
// the Silk Road. Made from their own bookings on this device; nothing is sent anywhere.
import { el, toast, copy } from "/common.js";
import { icon } from "/art.js";

const STAMPS = ["pottery", "ikat", "embroidery", "carpet", "wood", "metal", "cooking", "bread", "village", "tour"];
const TRIO = ["samarqand", "buxoro", "xorazm"];

/** `bookings` as the server gives them to the traveller. Shows nothing until there is at least one booking. */
export function passportCard(ctx, bookings) {
  const { t, cfg, lang, link, longDate, regionName, today } = ctx;
  const been = bookings.filter((b) => b.status === "confirmed" && (b.date < today() || (b.date === today() && b.ticket?.used_at))).sort((a, b) => a.date.localeCompare(b.date));
  if (!bookings.length) return null;
  const first = (k, v) => been.find((b) => b[k] === v), got = STAMPS.filter((c) => first("category", c)), cities = TRIO.filter((r) => first("region", r)), next = STAMPS.find((c) => !got.includes(c));
  const share = async () => {
    const text = t("ppShareText").replace("{n}", got.length).replace("{m}", STAMPS.length), url = `${location.origin}/?lang=${lang}`;
    if (navigator.share) await navigator.share({ text, url }).catch(() => {}); else if (await copy(`${text} ${url}`)) toast(t("copied"));
  };
  const stamp = (c) => { const b = first("category", c), name = cfg.categories[c][lang];
    return el("li.stamp" + (b ? ".on" : ""), { title: b ? `${name}: ${b.i18n[lang].title}, ${longDate(b.date)}` : name }, el("span.stampring", {}, icon(c, 30)), el("b", {}, name), el("span.small.muted", {}, b ? `${regionName(b.region)} · ${longDate(b.date)}` : t("ppEmpty"))); };
  return el("section.card.passport", { "aria-labelledby": "pp-h" },
    el("div.row.between", {}, el("div.stack", { style: "gap:4px" }, el("h2", { id: "pp-h" }, icon("passport", 24), " ", t("ppTitle")), el("p.muted.small", {}, t("ppSub"))),
      el("div.ppcount", {}, el("b", {}, `${got.length}/${STAMPS.length}`), el("span.small.muted", {}, t("ppStamps")))),
    el("ol.stamps", {}, STAMPS.map(stamp)),
    el("div.pptrio" + (cities.length === 3 ? ".on" : ""), {}, icon("route", 22), el("div.stack", { style: "gap:2px" }, el("b", {}, t("ppTrio")), el("span.small", {}, TRIO.map((r) => `${cities.includes(r) ? "✓" : "○"} ${regionName(r)}`).join("   ")))),
    el("div.row", {}, next && link({ category: next }, "a.btn.primary", {}, `${t("ppNext")}: ${cfg.categories[next][lang]}`), got.length > 0 && el("button", { type: "button", onclick: share }, icon("share", 18), t("ppShare"))));
}
