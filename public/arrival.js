// "Before you arrive": the visa answer for one's passport, registration, money, numbers to call. Kept for offline reading.
import { api, dateFmt, el, store } from "/common.js";
import { icon } from "/art.js";
import { countryOptions } from "/countries.js";

const DIAL = ["112", "1173", "103", "102", "101"], LINK = { evisa: "evisa", india: "evisa" };
export async function arrivalPage(ctx, id) {
  const { lang, page, back, alive } = ctx, g = await api(`/api/arrival?lang=${lang}`), w = g.words;
  if (!alive(id)) return;
  document.title = `${w.title} | SilkRoad`;
  const out = (href, text) => el("a", { href, target: "_blank", rel: "noopener noreferrer" }, text), old = Date.now() - Date.parse(g.checked) > 92 * 864e5;
  const answer = el("div.visaanswer", { "aria-live": "polite" }), pick = el("select", { onchange: () => { store.set("passport", pick.value || null); show(); } }, el("option", { value: "" }, w.choose), countryOptions(lang).filter((c) => c.code !== "UZ").map((c) => el("option", { value: c.code }, c.name)));
  function show() {
    const v = g.visa[pick.value];
    if (!v) return answer.replaceChildren();
    const text = v.kind === "free" ? (v.days ? w.free : w.unlimited) : v.kind === "visa" ? w.consulate : w[v.kind], tone = v.kind === "free" ? ".ok" : ".warn";
    answer.replaceChildren(el("div.note" + tone, {}, el("p", {}, el("b", {}, text.replace("{n}", v.days))), el("p.small", {}, w.valid)), out(g.sources[LINK[v.kind] ?? "visa"], w.official));
  }
  pick.value = store.get("passport") ?? "";
  const part = (title, ...kids) => el("section.arrivalpart", {}, el("h2", {}, title), el("div.stack", { style: "gap:12px" }, ...kids));
  page(back(), el("div.stack", { style: "gap:8px" }, el("h1", {}, w.title), el("p.muted", {}, w.sub)), old && el("div.note.warn", { role: "note" }, w.old),
    part(w.visa, el("label", {}, w.passport, pick), answer),
    part(w.sosTitle, el("ul.dials", {}, DIAL.map((n) => el("li", {}, el("a", { href: `tel:${n}` }, el("b", { dir: "ltr" }, n), el("span", {}, w[`n${n}`])))))),
    part(w.regTitle, el("p", {}, w.reg), el("p", {}, w.regSelf), out(g.sources.registration, w.official)),
    part(w.moneyTitle, el("p", {}, w.money), el("p", {}, w.declare)),
    part(w.packTitle, el("ul.knowlist", {}, [["passport", "id"], ["shield", "med"], ["camera", "photo"], ["flag", "drone"], ["route", "taxi"]].map(([i, k]) => el("li", {}, icon(i, 22), el("span", {}, w[k]))))),
    el("footer.arrivalfoot.small.muted", {}, el("p", {}, w.checked.replace("{d}", dateFmt(lang, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${g.checked}T00:00:00Z`)))),
      el("p", {}, `${w.sources}: `, Object.values(g.sources).flatMap((u, i) => [i ? ", " : "", out(u, `${new URL(u).hostname.replace("www.", "")} ${i + 1}`)]))));
  show();
}
