// The administrator's console: an overview, statistics by activity, region and provider, money, the verification queue,
// activities ("yo‘nalishlar") and day-to-day operations. Numbers refresh by themselves while the page is open.
import { act, api, ask, el, som, store, subscribe, toast, dateFmt } from "/common.js";
import { icon } from "/art.js";
import { themePicker } from "/pwa.js";
import { placesDesk } from "/placesdesk.js";
import { pilotDesk } from "/pilotdesk.js";
import { adList, explain, heritageNumbers, hooks, supportList, hosts as hostTable, login, operations, profileNumbers, setQuery } from "/admin.js";

const app = document.getElementById("app"), prefs = document.getElementById("prefs");
const run = (fn) => act(fn, explain);
const theme = themePicker({ theme: "Mavzu", auto: "Avtomatik", light: "Yorug‘", dark: "Qorong‘i" });
const read = (k, d) => store.get(`adm.${k}`) ?? d;
const keep = (k, v) => store.set(`adm.${k}`, v);

// ---- formatting ---------------------------------------------------------------------------------------
const nf = new Intl.NumberFormat("uz-UZ"), whole = (n) => nf.format(Math.round(n ?? 0));
/** Money in short form for tiles and axes, full form in tooltips and tables. */
const short = (n) => { const a = Math.abs(n ?? 0); return a >= 1e9 ? `${(n / 1e9).toFixed(1).replace(".0", "")} mlrd` : a >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".0", "")} mln` : a >= 1e4 ? `${Math.round(n / 1e3)} ming` : whole(n); };
const pct = (x) => (x == null || !Number.isFinite(x) ? "—" : `${(x * 100).toFixed(x > 0 && x < 0.1 ? 1 : 0)}%`);
const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
const label = (d, unit, long = false) => {
  const [y, m, day] = d.split("-").map(Number);
  if (unit === "year") return String(y);
  if (unit === "month") return `${MONTHS[m - 1]} ${long ? y : String(y).slice(2)}`;
  if (unit === "week") return long ? `${day}-${MONTHS[m - 1]} haftasi` : `${day}-${MONTHS[m - 1]}`;
  return `${day}-${MONTHS[m - 1]}`;
};
const CURRENT = { day: ["Bugun", "kechaga"], week: ["Shu hafta", "o‘tgan haftaga"], month: ["Shu oy", "o‘tgan oyga"], year: ["Shu yil", "o‘tgan yilga"] };
const PERIOD = { day: "Kun", week: "Hafta", month: "Oy", year: "Yil" };
const SPAN = { day: "oxirgi 30 kun", week: "oxirgi 12 hafta", month: "oxirgi 12 oy", year: "oxirgi 5 yil" };
const LOST = { unpaid: "Band qildi, lekin to‘lamadi", cancelled: "Bekor qildi yoki pul qaytdi", declined: "Mezbon rad etdi", group: "Guruh narx so‘radi, bron qilmadi", wait: "Kutish ro‘yxatiga yozildi" };
const CHANNEL = { web: "Sayt", hotel: "Mehmonxona QR", ai: "AI yordamchi", widget: "Mezbon sayti (vidjet)", partner: "Sotuv hamkori" };
const PAYKIND = { booking: "Bron", trip: "Sayohat", plan: "Tarif obunasi", boost: "Reklama", voucher: "Sovg‘a kartasi" };
const PROVIDER = { octo: "Octo", click: "Click", payme: "Payme", test: "Sinov", credit: "Hisobdan" };

// ---- small SVG toolkit ----------------------------------------------------------------------------------
const NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  n.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return n;
}
/** Up to five round steps from 0 to a little above the largest value. */
function ticks(max) {
  if (max <= 0) return [0, 1];
  if (max <= 5) return Array.from({ length: Math.ceil(max) + 1 }, (_, i) => i); // small counts step by one, never by halves
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}
/** Draws at the width the chart really has, and again when it changes. */
function sized(draw) {
  const box = el("div.chart");
  let w = 0;
  const ro = new ResizeObserver(([e]) => { const nw = Math.round(e.contentRect.width); if (nw && Math.abs(nw - w) > 4) { w = nw; draw(box, w); } });
  ro.observe(box);
  return box;
}
/** A data table behind every chart: for screen readers, print, and anyone who wants the exact numbers. */
const tableView = (head, rows) => el("details", {}, el("summary.small", {}, "Jadval ko‘rinishi"),
  el("div.scroll", { tabindex: 0, role: "region", "aria-label": "Jadval" }, el("table", {}, el("thead", {}, el("tr", {}, head.map((h, i) => el("th" + (i ? ".n" : ""), { scope: "col" }, h)))), el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c, i) => el("td" + (i ? ".n" : ""), {}, c))))))));

/**
 * A line chart of one or two series in the same unit (one axis, never two). Crosshair and tooltip on hover,
 * arrow keys move it when the chart has focus; the last values are labelled at the line ends.
 */
function lineChart({ labels, series, fmt = whole, tipFmt = fmt, unit }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values)), t = ticks(max), top = t.at(-1);
  return sized((box, W) => {
    const H = 240, L = 54, R = series.length > 1 ? 104 : 16, T = 12, B = 28, iw = W - L - R, ih = H - T - B, n = labels.length;
    const x = (i) => L + (n === 1 ? iw / 2 : (i / (n - 1)) * iw), y = (v) => T + ih - (v / top) * ih;
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70))));
    const tip = el("div.tip", { hidden: true, role: "status" });
    const cross = svg("line", { class: "cross", y1: T, y2: T + ih, visibility: "hidden" });
    const dots = series.map((s, k) => svg("circle", { class: `dot s${k + 1}`, r: 5, visibility: "hidden" }));
    const show = (i) => {
      if (i == null) { tip.hidden = true; cross.setAttribute("visibility", "hidden"); dots.forEach((d) => d.setAttribute("visibility", "hidden")); return; }
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
      series.forEach((s, k) => { dots[k].setAttribute("cx", x(i)); dots[k].setAttribute("cy", y(s.values[i])); dots[k].setAttribute("visibility", "visible"); });
      tip.replaceChildren(el("b", {}, label(labels[i], unit, true)), ...series.map((s, k) => el("div.row", {}, el("span", {}, el("i.key" + (k ? ".s2" : "")), s.name), el("b", {}, tipFmt(s.values[i])))));
      tip.hidden = false;
      const left = Math.min(Math.max(0, x(i) + 12), W - 190);
      tip.style.cssText = `left:${x(i) > W - 210 ? x(i) - 200 : left}px;top:${T}px`;
    };
    let at = null;
    const hit = svg("rect", { class: "hit", x: L, y: T, width: Math.max(1, iw), height: ih, tabindex: 0, role: "slider", "aria-label": "Davr bo‘yicha qiymatlar. Chap va o‘ng tugmalar bilan yuring", "aria-valuemin": 0, "aria-valuemax": n - 1, "aria-valuenow": n - 1 });
    const pick = (cx) => { at = Math.max(0, Math.min(n - 1, Math.round(((cx - L) / iw) * (n - 1)))); show(at); hit.setAttribute("aria-valuenow", at); hit.setAttribute("aria-valuetext", `${label(labels[at], unit, true)}: ${series.map((s) => `${s.name} ${tipFmt(s.values[at])}`).join(", ")}`); };
    hit.addEventListener("pointermove", (e) => pick(e.clientX - hit.ownerSVGElement.getBoundingClientRect().left));
    hit.addEventListener("pointerleave", () => show(null));
    hit.addEventListener("blur", () => show(null));
    hit.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
      if (step == null) return;
      e.preventDefault();
      pick(x(Math.max(0, Math.min(n - 1, (at ?? n - 1) + step))));
    });
    const path = (vals) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    // Direct labels at the line ends, nudged apart when they would touch.
    const ends = series.map((s, k) => ({ k, y: y(s.values.at(-1)), text: `${s.name}` }));
    if (ends.length === 2 && Math.abs(ends[0].y - ends[1].y) < 16) { const mid = (ends[0].y + ends[1].y) / 2, up = ends[0].y <= ends[1].y ? 0 : 1; ends[up].y = mid - 9; ends[1 - up].y = mid + 9; }
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group", "aria-label": series.map((s) => `${s.name}: oxirgi qiymat ${tipFmt(s.values.at(-1))}`).join("; ") },
      t.map((v) => [svg("line", { class: v ? "gridline" : "baseline", x1: L, x2: L + iw, y1: y(v), y2: y(v) }), svg("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, fmt(v))]),
      labels.map((d, i) => (i % every === 0 || i === n - 1) && svg("text", { x: x(i), y: H - 8, "text-anchor": i === 0 ? "start" : i === n - 1 ? "end" : "middle" }, label(d, unit))),
      series.length === 1 && svg("path", { class: "area", d: `${path(series[0].values)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z` }),
      series.map((s, k) => svg("path", { class: `line s${k + 1}`, d: path(s.values) })),
      series.length > 1 && ends.map((e) => svg("text", { class: "label", x: L + iw + 8, y: e.y + 4 }, e.text)),
      cross, dots, hit);
    box.replaceChildren(root, tip);
  });
}

/** One series of bars, one per period, rounded at the data end, 2px apart. */
function barChart({ labels, values, name, fmt = whole, tipFmt = fmt, unit }) {
  const max = Math.max(1, ...values), t = ticks(max), top = t.at(-1);
  return sized((box, W) => {
    const H = 220, L = 54, R = 8, T = 10, B = 28, iw = W - L - R, ih = H - T - B, n = labels.length, slot = iw / n, bw = Math.max(2, Math.min(36, slot - 2));
    const y = (v) => T + ih - (v / top) * ih, every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70))));
    const tip = el("div.tip", { hidden: true, role: "status" });
    const bars = values.map((v, i) => {
      const bx = L + i * slot + (slot - bw) / 2, by = y(v), h = T + ih - by, r = Math.min(4, bw / 2, h);
      const d = h <= 0 ? "" : `M${bx},${T + ih}V${by + r}Q${bx},${by} ${bx + r},${by}H${bx + bw - r}Q${bx + bw},${by} ${bx + bw},${by + r}V${T + ih}Z`;
      const g = svg("g", { tabindex: 0, role: "img", "aria-label": `${label(labels[i], unit, true)}: ${tipFmt(v)}` }, svg("rect", { class: "hit", x: L + i * slot, y: T, width: slot, height: ih }), d && svg("path", { class: "bar", d }));
      const on = () => { g.querySelector(".bar")?.classList.add("on"); tip.replaceChildren(el("b", {}, label(labels[i], unit, true)), el("div.row", {}, el("span", {}, name), el("b", {}, tipFmt(v)))); tip.hidden = false; tip.style.cssText = `left:${Math.min(Math.max(0, bx - 60), W - 180)}px;top:${Math.max(0, by - 64)}px`; };
      const off = () => { g.querySelector(".bar")?.classList.remove("on"); tip.hidden = true; };
      g.addEventListener("pointerenter", on); g.addEventListener("pointerleave", off); g.addEventListener("focus", on); g.addEventListener("blur", off);
      return g;
    });
    box.replaceChildren(svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "group", "aria-label": name },
      t.map((v) => [svg("line", { class: v ? "gridline" : "baseline", x1: L, x2: L + iw, y1: y(v), y2: y(v) }), svg("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, fmt(v))]),
      labels.map((d, i) => (i % every === 0 || i === n - 1) && svg("text", { x: L + i * slot + slot / 2, y: H - 8, "text-anchor": "middle" }, label(d, unit))), bars), tip);
  });
}
const spark = (values) => { const max = Math.max(1, ...values), n = values.length; return svg("svg", { viewBox: "0 0 100 34", preserveAspectRatio: "none", "aria-hidden": "true" }, svg("polyline", { points: values.map((v, i) => `${n === 1 ? 50 : (i / (n - 1)) * 100},${32 - (v / max) * 30}`).join(" "), "vector-effect": "non-scaling-stroke" })); };
/** Horizontal bars: a name, a number, and the bar's share of the largest. */
const hbars = (rows, fmt = whole) => { const max = Math.max(1, ...rows.map((r) => r.value)); return rows.length ? el("ul.hbars", {}, rows.map((r) => el("li", {}, el("div.row", {}, el("span", {}, r.name), el("b", {}, fmt(r.value), r.note && el("span.small.muted", {}, ` ${r.note}`))), el("div.track", { "aria-hidden": "true" }, el("i", { style: `width:${(r.value / max) * 100}%` }))))) : el("p.empty-note", {}, "Bu davrda ma’lumot yo‘q."); };
const panel = (title, sub, ...kids) => el("section.panel", {}, el("header", {}, el("h2", {}, title), sub && el("p.sub", {}, sub)), ...kids);
const kpi = (k, v, values, delta) => el("div.kpi", {}, el("span.k", {}, k), el("span.v", {}, v), values && spark(values), delta && el("span.d", {}, delta));
/** "▲ 12% kechaga" — the change, in words a screen reader reads correctly. */
function change(now, before, word) {
  if (!before && !now) return "O‘zgarish yo‘q";
  if (!before) return el("span", {}, el("b", {}, "Yangi"), ` · ${word} nisbatan`);
  const d = (now - before) / before, up = d >= 0;
  return el("span", { "aria-label": `${word} nisbatan ${up ? "o‘sish" : "kamayish"} ${pct(Math.abs(d))}` }, el("b", {}, `${up ? "▲" : "▼"} ${pct(Math.abs(d))}`), ` ${word} nisbatan`);
}
function csv(name, head, rows) {
  const text = "﻿" + [head, ...rows].map((r) => r.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const a = el("a", { href: URL.createObjectURL(new Blob([text], { type: "text/csv" })), download: `silkroad-${name}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- state -----------------------------------------------------------------------------------------------
const TABS = [["overview", "Umumiy", "chart"], ["pilot", "Pilot", "flag"], ["activity", "Faollik", "people"], ["stats", "Statistika", "search"], ["revenue", "Tushum", "wallet"], ["hosts", "Mezbonlar", "shield"], ["categories", "Yo‘nalishlar", "route"], ["profiles", "Profillar", "people"], ["ads", "Reklama", "megaphone"], ["places", "Joylar", "pin"], ["stays", "Ro‘yxat", "passport"], ["heritage", "Meros", "dome"], ["support", "Yordam", "bell"], ["ops", "Amallar", "flag"]];
const state = { tab: (location.hash.slice(1) in Object.fromEntries(TABS)) ? location.hash.slice(1) : read("tab", "overview"), period: read("period", "day"), category: "", region: "", sample: read("sample", "") === "1", queue: "waiting" };
let cfg, body, liveBox, stamp, badges = {};
const q = () => new URLSearchParams({ period: state.period, ...(state.category && { category: state.category }), ...(state.region && { region: state.region }), ...(state.sample && { sample: "1" }) });
const catName = (k) => cfg.categories[k]?.uz ?? k, regName = (k) => cfg.regions[k] ?? k;

function filters({ dims = true } = {}) {
  const seg = el("div.seg", { role: "group", "aria-label": "Davr" }, Object.entries(PERIOD).map(([k, v]) => el("button", { type: "button", "aria-pressed": String(state.period === k), onclick: () => { state.period = k; keep("period", k); draw(); } }, v)));
  const cat = el("select", { "aria-label": "Soha", onchange: () => { state.category = cat.value; draw(); } }, el("option", { value: "" }, "Barcha sohalar"), Object.keys(cfg.categories).map((k) => el("option", { value: k, selected: state.category === k }, catName(k))));
  const reg = el("select", { "aria-label": "Hudud", onchange: () => { state.region = reg.value; draw(); } }, el("option", { value: "" }, "Barcha hududlar"), Object.keys(cfg.regions).map((k) => el("option", { value: k, selected: state.region === k }, regName(k))));
  const sample = el("label.row.small", {}, el("input", { type: "checkbox", checked: state.sample, onchange: (e) => { state.sample = e.target.checked; keep("sample", state.sample ? "1" : null); draw(); } }), "Namuna va sinov to‘lovlarini ham sanash");
  return el("div.filters", { role: "search", "aria-label": "Filtrlar" }, seg, dims && cat, dims && reg, sample, el("span.grow"), liveBox);
}
const loading = () => el("div.kpis", { "aria-busy": "true" }, Array.from({ length: 4 }, () => el("div.skel")));

// ---- tabs ------------------------------------------------------------------------------------------------
async function overview(box) {
  const [d, act] = await Promise.all([api(`/api/admin/stats?${q()}`), api(`/api/admin/activity?period=day${state.sample ? "&sample=1" : ""}`).catch(() => null)]), s = d.series, [now, word] = CURRENT[d.period], col = (k) => s.map((r) => r[k]);
  const t = d.total;
  box.replaceChildren(
    state.sample ? el("div.note.warn", { role: "status" }, "Namuna mezbonlar va sinov to‘lovlari ham sanalmoqda. Haqiqiy natija uchun belgini olib tashlang.") : null,
    act && panel("Hozir faol foydalanuvchilar", "Bugun, 7 va 30 kun ichida kirganlar. To‘liq ma’lumot «Faollik» bo‘limida.", el("div.nowstrip", {}, AUD.map(([k, , name]) =>
      el("div.nowcell", {}, el("span.small.muted", {}, name), el("b", {}, whole(act.now[k].today)), el("span.small", {}, `7 kun: ${whole(act.now[k].week)} · 30 kun: ${whole(act.now[k].month)}`))))),
    el("div.kpis", {},
      kpi(`${now}: tashrif buyurgan turistlar`, whole(d.now.visitors), col("visitors"), change(d.now.visitors, d.before.visitors, word)),
      kpi(`${now}: xizmatdan foydalandi (bron)`, whole(d.now.bookings), col("bookings"), change(d.now.bookings, d.before.bookings, word)),
      kpi(`${now}: muloqot qildi, foydalanmadi`, whole(d.now.lost), col("lost"), change(d.now.lost, d.before.lost, word)),
      kpi(`${now}: aylanma`, short(d.now.gross) + " so‘m", col("gross"), change(d.now.gross, d.before.gross, word)),
      kpi(`${now}: platforma daromadi`, short(d.now.platform) + " so‘m", col("platform"), change(d.now.platform, d.before.platform, word)),
      kpi(`Konversiya, ${SPAN[d.period]}`, pct(t.conversion), null, `${whole(t.bookings)} bron / ${whole(t.asked)} murojaat`),
      kpi(`Yangi mezbonlar, ${SPAN[d.period]}`, whole(t.joined), col("joined")),
      kpi(`Taklif ko‘rishlari, ${SPAN[d.period]}`, whole(t.views), col("views"))),
    el("div.grid2", {},
      panel("Turistlar oqimi", `${SPAN[d.period]}: bron qilgan va haqiqatda kelgan turistlar soni`, el("div.legend", {}, el("span", {}, el("i.key"), "Bron qilgan turistlar"), el("span", {}, el("i.key.s2"), "Tashrif buyurganlar")),
        lineChart({ labels: col("d"), unit: d.unit, series: [{ name: "Bron qilgan", values: col("tourists") }, { name: "Tashrif", values: col("visitors") }] }),
        tableView(["Davr", "Bron qilgan turistlar", "Tashrif buyurganlar"], s.map((r) => [label(r.d, d.unit, true), whole(r.tourists), whole(r.visitors)]))),
      panel("Muloqot qilib, xizmatdan foydalanmaganlar", "Band qilib to‘lamagan, bekor qilgan, guruh narx so‘ragan yoki kutish ro‘yxatiga yozilgan murojaatlar",
        barChart({ labels: col("d"), values: col("lost"), name: "Foydalanmaganlar", unit: d.unit }),
        tableView(["Davr", "Murojaat", "Bron", "Foydalanmagan"], s.map((r) => [label(r.d, d.unit, true), whole(r.asked), whole(r.bookings), whole(r.lost)])))),
    el("div.grid2", {},
      panel("Sotuv voronkasi", SPAN[d.period], hbars([{ name: "Taklif ko‘rishlari", value: t.views }, { name: "Murojaat (band, guruh, kutish)", value: t.asked, note: t.views ? pct(t.asked / t.views) : "" }, { name: "Xizmatdan foydalandi (to‘langan bron)", value: t.bookings, note: pct(t.conversion) }])),
      panel("Nega bron qilinmadi", SPAN[d.period], hbars(d.lost.map((r) => ({ name: LOST[r.why] ?? r.why, value: r.n }))))),
    el("div.grid2", {},
      panel("Eng faol sohalar", "Bron soni bo‘yicha", hbars(d.categories.slice(0, 6).map((r) => ({ name: catName(r.key), value: r.bookings, note: `· ${whole(r.tourists)} turist` })))),
      panel("Eng faol hududlar", "Bron soni bo‘yicha", hbars(d.regions.slice(0, 6).map((r) => ({ name: regName(r.key), value: r.bookings, note: `· ${whole(r.tourists)} turist` }))))));
}

/** A sortable table for one dimension. Clicking a row of an activity or region narrows the whole dashboard to it. */
function breakdown(title, rows, nameOf, pick, file) {
  const cols = [["asked", "Murojaat"], ["bookings", "Bron"], ["tourists", "Turist"], ["visitors", "Tashrif"], ["lost", "Foydalanmagan"], ["conversion", "Konversiya"], ["gross", "Aylanma"], ["platform", "Platforma"]];
  let by = "bookings", dir = -1;
  const box = el("div");
  const paint = () => {
    const sorted = [...rows].sort((a, b) => dir * ((a[by] ?? -1) - (b[by] ?? -1)));
    const top = Math.max(1, ...rows.map((r) => r.bookings));
    box.replaceChildren(sorted.length ? el("div.scroll.tall", { tabindex: 0, role: "region", "aria-label": title }, el("table", {},
      el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Nomi"), cols.map(([k, h]) => el("th.n", { scope: "col", "aria-sort": by === k ? (dir < 0 ? "descending" : "ascending") : null }, el("button", { type: "button", onclick: () => { dir = by === k ? -dir : -1; by = k; paint(); } }, h))))),
      el("tbody", {}, sorted.map((r) => el("tr" + (pick ? ".pick" : ""), pick ? { tabindex: 0, onclick: () => pick(r.key), onkeydown: (e) => { if (e.key === "Enter") pick(r.key); }, title: "Shu bo‘yicha saralash" } : {},
        el("td", {}, el("b", {}, nameOf(r)), el("div.meter", { "aria-hidden": "true" }, el("i", { style: `width:${(r.bookings / top) * 100}%` }))),
        cols.map(([k]) => el("td.n", {}, k === "conversion" ? pct(r[k]) : ["gross", "platform"].includes(k) ? som(r[k]) : whole(r[k])))))))) : el("p.empty-note", {}, "Bu davrda ma’lumot yo‘q."));
  };
  paint();
  return panel(title, null, el("div.row", {}, el("button.mini", { type: "button", onclick: () => csv(file, ["nomi", ...cols.map((c) => c[0])], rows.map((r) => [nameOf(r), ...cols.map(([k]) => r[k] ?? "")])) }, "CSV yuklash")), box);
}
async function statistics(box) {
  const d = await api(`/api/admin/stats?${q()}`), t = d.total;
  box.replaceChildren(
    el("div.kpis", {}, kpi("Murojaat qilganlar", whole(t.asked)), kpi("Xizmatdan foydalanganlar (bron)", whole(t.bookings)), kpi("Bron qilgan turistlar", whole(t.tourists)), kpi("Tashrif buyurgan turistlar", whole(t.visitors)), kpi("Muloqot qilib foydalanmaganlar", whole(t.lost)), kpi("Konversiya", pct(t.conversion))),
    el("p.small.muted", {}, `${SPAN[d.period]}. Soha yoki hudud qatorini bossangiz, butun panel shu bo‘yicha saralanadi.`),
    breakdown("Sohalar bo‘yicha", d.categories, (r) => catName(r.key), (k) => { state.category = k; draw(); }, "sohalar"),
    breakdown("Hududlar bo‘yicha", d.regions, (r) => regName(r.key), (k) => { state.region = k; draw(); }, "hududlar"),
    breakdown("Mezbonlar bo‘yicha", d.hosts, (r) => r.name, null, "mezbonlar"),
    el("div.grid2", {},
      panel("Savdo kanallari", "Qayerdan bron qilindi", hbars(d.channels.map((r) => ({ name: CHANNEL[r.key] ?? r.key, value: r.bookings, note: `· ${short(r.gross)} so‘m` })))),
      panel("Turistlar tili", "Qaysi tilda bron qilishdi", hbars(d.langs.map((r) => ({ name: cfg.langNames[r.key] ?? r.key, value: r.tourists, note: `· ${whole(r.asked)} murojaat` }))))));
}

// ---- activity: who used the platform and what for ----------------------------------------------------
const AUD = [["visitor", "visitors", "Saytga kirganlar", "Sayt sahifasini ochgan odamlar (qurilma bo‘yicha)"], ["guest", "guests", "Kirgan sayohatchilar", "Hisobiga kirgan turistlar"],
  ["host", "hosts", "Mezbon va turfirmalar", "Kabinetga kirgan bizneslar"], ["agency", "agencies", "Agentliklar", "Portalga kirgan turagentliklar"]];
const USAGE = [["bookings", "To‘langan bronlar"], ["agency_bookings", "Agentlik orqali bronlar"], ["searches", "Qidiruvlar"], ["offer_views", "Taklif sahifasi ko‘rishlari"], ["place_visits", "Joylar sahifasi tashriflari"],
  ["heritage_views", "3D obidalar ko‘rildi"], ["guest_messages", "Sayohatchilar xabarlari"], ["host_messages", "Mezbonlar javoblari"], ["trips", "Sayohat rejalari"], ["ai_plans", "AI yordamchi rejalari"],
  ["reviews", "Sharhlar"], ["group_requests", "Guruh narx so‘rovlari"], ["support", "Yordam murojaatlari"]];
const NEW = [["new_guests", "Yangi sayohatchilar"], ["new_hosts", "Yangi mezbon va turfirmalar"], ["new_agencies", "Yangi agentliklar"]];

/** Today, 7 days and 30 days for each group, as a small table that reads in one glance. */
const nowTable = (a) => el("div.scroll", { tabindex: 0, role: "region", "aria-label": "Faol foydalanuvchilar" }, el("table.nowtable", {},
  el("thead", {}, el("tr", {}, ["Guruh", "Bugun", "7 kun", "30 kun", "Bugun / 30 kun"].map((h, i) => el("th" + (i ? ".n" : ""), { scope: "col" }, h)))),
  el("tbody", {}, AUD.map(([k, , name, note]) => el("tr", {}, el("th", { scope: "row" }, el("b", {}, name), el("div.small.muted", {}, note)),
    el("td.n", {}, whole(a.now[k].today)), el("td.n", {}, whole(a.now[k].week)), el("td.n", {}, whole(a.now[k].month)), el("td.n", {}, pct(a.now[k].month ? a.now[k].today / a.now[k].month : null)))))));

/** Foreign guests staying overnight and their registration (E-mehmon): counts only, for the regional report. */
async function staysAdmin(box) {
  const r = await api("/api/admin/stays?days=90");
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "—");
  let names;
  try { names = new Intl.DisplayNames(["uz", "ru", "en"], { type: "region" }); } catch { names = { of: (c) => c }; }
  const head = ["Hudud", "Bronlar", "Mehmonlar", "Mehmon-kechalar", "Ro‘yxatga olingan"], rows = r.regions.map((x) => [regName(x.region), x.stays, x.guests, x.nights, x.registered]);
  box.replaceChildren(
    el("p.small.muted", {}, `Mezbon uyida tunab qolinadigan bronlar, ${r.from.split("-").reverse().join(".")} dan va keyingi 60 kun. Faqat sonlar: ism va pasport bu yerda ko‘rinmaydi; pasport ma’lumotlari shifrlangan va mehmon ketganidan ${r.keepDays} kun keyin o‘chiriladi. Ro‘yxatga olish mehmon kelgan paytda (PF-255); ${r.grace} soatdan keyin kechikkan deb sanaladi.`),
    el("div.kpis", {}, [["Tunab qolinadigan bronlar", whole(r.stays)], ["Mehmon-kechalar", whole(r.guest_nights)], ["Xorijlik mehmonlar", whole(r.foreigners)], ["Ma’lumot oldindan yuborilgan", pct(r.given, r.stays)],
      ["O‘z vaqtida ro‘yxatga olingan", pct(r.on_time, r.arrived)], ["Hozir muddati o‘tgan", whole(r.late_now)]].map(([k, v]) => kpi(k, v))),
    el("div.grid2", {},
      panel("Fuqaroliklar", "Xorijlik mehmonlar kelgan davlatlar, bronlar soni bo‘yicha", r.countries.length ? hbars(r.countries.map((c) => ({ name: `${names.of(c.code) ?? c.code} (${c.code})`, value: c.n }))) : el("p.muted", {}, "Hozircha ma’lumot yo‘q")),
      panel("Hududlar", "Tunab qolish va ro‘yxatga olish", rows.length ? hbars(r.regions.map((x) => ({ name: regName(x.region), value: x.guests }))) : el("p.muted", {}, "Hozircha ma’lumot yo‘q"),
        rows.length > 0 && el("div.row", {}, el("button.mini", { type: "button", onclick: () => csv("royxat-hududlar", head, rows) }, "CSV yuklash")), rows.length > 0 && tableView(head, rows))));
}
async function activityTab(box) {
  const a = await api(`/api/admin/activity?period=${state.period}${state.sample ? "&sample=1" : ""}`), s = a.series, col = (k) => s.map((r) => r[k]), t = a.total;
  const [now, word] = CURRENT[a.period], cur = s.at(-1) ?? {}, prev = s.at(-2) ?? {};
  const usageHead = ["Davr", ...USAGE.map(([, n]) => n)], usageRows = s.map((r) => [label(r.d, a.unit, true), ...USAGE.map(([k]) => r[k])]);
  const peopleHead = ["Davr", ...AUD.map(([, , n]) => n), ...NEW.map(([, n]) => n)], peopleRows = s.map((r) => [label(r.d, a.unit, true), ...AUD.map(([, k]) => r[k]), ...NEW.map(([k]) => r[k])]);
  box.replaceChildren(
    el("p.small.muted", {}, "Har bir odam har bir guruhda kuniga bir marta sanaladi. Haftalik va oylik sonlar takrorlarsiz: bir kishi bir necha kun kirsa ham, bir marta. Email, IP yoki hisob raqami saqlanmaydi, faqat kalitlangan xesh; yozuvlar 400 kundan keyin o‘chadi."),
    el("div.kpis", {}, AUD.map(([k, key, name]) => kpi(`${now}: ${name.toLowerCase()}`, whole(cur[key]), col(key), change(cur[key], prev[key], word)))),
    panel("Hozir faol", "Bugun, so‘nggi 7 va 30 kun. Bugun / 30 kun ulushi — odamlar qanchalik tez-tez qaytishini ko‘rsatadi.", nowTable(a)),
    el("div.grid2", {},
      panel(`Yangi foydalanuvchilar, ${SPAN[a.period]}`, "Birinchi marta kirgan sayohatchilar, kabinet ochgan bizneslar va ulangan agentliklar",
        hbars(NEW.map(([k, n]) => ({ name: n, value: t[k] ?? 0 }))),
        barChart({ labels: col("d"), values: s.map((r) => r.new_guests + r.new_hosts + r.new_agencies), name: "Yangi foydalanuvchilar", unit: a.unit })),
      panel("Qaytib keluvchilar", "30 kun ichida kirganlarning qanchasi bugun ham kirdi", hbars(AUD.map(([k, , name]) => ({ name, value: Math.round(100 * (a.now[k].month ? a.now[k].today / a.now[k].month : 0)), note: "%" }))))),
    el("div.multiples", {}, AUD.map(([k, key, name]) => panel(name, `${SPAN[a.period]}, har bir davrda takrorsiz`, lineChart({ labels: col("d"), unit: a.unit, series: [{ name, values: col(key) }] })))),
    panel("Foydalanuvchilar jadvali", SPAN[a.period], el("div.row", {}, el("button.mini", { type: "button", onclick: () => csv("faollik", peopleHead, peopleRows) }, "CSV yuklash")), tableView(peopleHead, peopleRows.map(([d, ...v]) => [d, ...v.map(whole)]))),
    el("div.grid2", {},
      panel(`Xizmatlardan foydalanish, ${SPAN[a.period]}`, "Qaysi xizmat qancha ishlatildi", hbars(USAGE.map(([k, n]) => ({ name: n, value: t[k] ?? 0 })).sort((x, y) => y.value - x.value))),
      panel("Qidiruv va bronlar", SPAN[a.period], el("div.legend", {}, el("span", {}, el("i.key"), "Qidiruvlar"), el("span", {}, el("i.key.s2"), "Taklif ko‘rishlari")),
        lineChart({ labels: col("d"), unit: a.unit, series: [{ name: "Qidiruv", values: col("searches") }, { name: "Ko‘rish", values: col("offer_views") }] }),
        barChart({ labels: col("d"), values: col("bookings"), name: "To‘langan bronlar", unit: a.unit }))),
    panel("Xizmatlar jadvali", SPAN[a.period], el("div.row", {}, el("button.mini", { type: "button", onclick: () => csv("xizmatlar", usageHead, usageRows) }, "CSV yuklash")), tableView(usageHead, usageRows.map(([d, ...v]) => [d, ...v.map(whole)]))));
}

async function revenue(box) {
  const r = await api(`/api/admin/revenue?${q()}`), s = r.series, t = r.total, col = (k) => s.map((x) => x[k]), [now, word] = CURRENT[state.period], cur = s.at(-1) ?? {}, prev = s.at(-2) ?? {};
  const head = ["Davr", "Qabul qilingan", "Komissiya", "Tarif va reklama", "Platforma daromadi", "Qaytarilgan", "Mezbonlarga o‘tkazilgan"];
  const rows = s.map((x) => [label(x.d, r.unit, true), x.received, x.commission, x.services, x.income, x.refunded, x.paid_out]);
  box.replaceChildren(
    el("div.kpis", {},
      kpi(`${now}: qabul qilingan pul`, short(cur.received) + " so‘m", col("received"), change(cur.received, prev.received, word)),
      kpi(`${now}: platforma daromadi`, short(cur.income) + " so‘m", col("income"), change(cur.income, prev.income, word)),
      kpi(`Jami qabul qilingan, ${SPAN[state.period]}`, som(t.received)),
      kpi("Komissiya", som(t.commission)), kpi("Tarif va reklama", som(t.services)), kpi("Qaytarilgan", som(t.refunded)), kpi("Mezbonlarga o‘tkazilgan", som(t.paid_out)),
      kpi("O‘rtacha bron qiymati", r.average == null ? "—" : som(r.average)), kpi("Platforma ulushi (take rate)", pct(r.takeRate), null, "komissiya / aylanma")),
    panel("Daromad manbalari", `${SPAN[state.period]}: har bir savdo kanalining to‘langan bronlari, aylanmasi va platformaga qolgani`,
      el("h3.subhead", {}, "Savdo kanallari bo‘yicha (platformaga qolgani)"),
      hbars(r.channels.map((c) => ({ name: CHANNEL[c.key] ?? c.key, value: c.platform, note: `· ${whole(c.bookings)} bron · aylanma ${short(c.gross)} so‘m` })), short),
      el("h3.subhead", {}, "Daromad turi bo‘yicha"),
      hbars([{ name: "Brondan komissiya", value: t.commission }, { name: "Tarif va reklama", value: t.services }], short)),
    panel("Pul oqimi", `${SPAN[state.period]}: mehmonlar to‘lagan pul va platformaning ulushi`, el("div.legend", {}, el("span", {}, el("i.key"), "Qabul qilingan"), el("span", {}, el("i.key.s2"), "Platforma daromadi")),
      lineChart({ labels: col("d"), unit: r.unit, fmt: short, tipFmt: som, series: [{ name: "Qabul qilingan", values: col("received") }, { name: "Platforma", values: col("income") }] }),
      el("div.row", {}, el("button.mini", { type: "button", onclick: () => csv("tushum", head, rows) }, "CSV yuklash"), el("button.mini", { type: "button", onclick: () => print() }, "Chop etish / PDF")),
      tableView(head, rows.map(([d, ...v]) => [d, ...v.map(som)]))),
    el("div.grid2", {},
      panel("Qaytarilgan pul", SPAN[state.period], barChart({ labels: col("d"), values: col("refunded"), name: "Qaytarilgan", fmt: short, tipFmt: som, unit: r.unit })),
      panel("To‘lov turlari va usullari", SPAN[state.period], r.kinds.length ? el("div.scroll", {}, el("table", {}, el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Turi"), el("th", { scope: "col" }, "Usul"), el("th.n", { scope: "col" }, "Soni"), el("th.n", { scope: "col" }, "Summa"))),
        el("tbody", {}, r.kinds.map((k) => el("tr", {}, el("td", {}, PAYKIND[k.kind] ?? k.kind), el("td", {}, PROVIDER[k.provider] ?? k.provider), el("td.n", {}, whole(k.n)), el("td.n", {}, som(k.uzs))))))) : el("p.empty-note", {}, "Bu davrda to‘lov yo‘q."))));
}

// Verification: automatic rules on top, the queue below, the full list of providers at the end.
const SIGNAL = (h) => [
  [h.email, "Email"], [h.phone, "Telefon"], [h.passkeys > 0, "Passkey"], [h.listings > 0, `${h.listings} ta taklif`], [h.bank, "Bank hisobi"], [h.confirmed > 0, `${h.confirmed} ta tashrif`],
].map(([ok, text]) => el("span.badge" + (ok ? ".ok" : ""), { "aria-label": `${text}: ${ok ? "bor" : "yo‘q"}` }, ok ? "✓ " : "✕ ", text));
async function autoCard() {
  const a = await api("/api/admin/auto-verify"), box = el("div.stack");
  const sw = el("button", { type: "button", role: "switch", "aria-checked": String(a.on), "aria-labelledby": "auto-label" });
  const rules = Object.entries(a.rules).map(([k, text]) => [k, el("input", { type: "checkbox", checked: a[k] })]);
  const hours = el("input", { type: "number", min: 0, max: 720, value: a.min_hours, inputmode: "numeric", style: "max-width:110px" });
  const save = run(async () => {
    const on = sw.getAttribute("aria-checked") === "true";
    if (on && !a.on && !(await ask(`Avtomatik tasdiqlash yoqilsinmi? Qoidalarga mos ${a.waiting} ta mezbon darhol tasdiqlanadi va ularga pul o‘tkazish mumkin bo‘ladi.`, "Yoqish", "Yo‘q"))) { sw.setAttribute("aria-checked", "false"); return; }
    const r = await api("/api/admin/auto-verify", { on, min_hours: Number(hours.value), ...Object.fromEntries(rules.map(([k, i]) => [k, i.checked])) });
    toast(r.on ? `Saqlandi. ${r.verified} ta mezbon tasdiqlandi` : "Avtomatik tasdiqlash o‘chirildi");
    await draw();
  });
  sw.onclick = (e) => { sw.setAttribute("aria-checked", String(sw.getAttribute("aria-checked") !== "true")); save(e); };
  box.append(
    el("div.row.between", {}, el("label.switch", {}, sw, el("span", { id: "auto-label" }, "Mezbonlarni avtomatik tasdiqlash")), el("span.badge" + (a.on ? ".ok" : ""), {}, a.on ? "Yoqilgan" : "O‘chirilgan")),
    el("p.small.muted", {}, "Yoqilganda quyidagi barcha belgilangan shartlarni bajargan mezbon bir necha daqiqada «Tekshirilgan» bo‘ladi. Siz rad etgan mezbonni tizim qayta tasdiqlamaydi. Tasdiqlangan mezbonga pul o‘tkaziladi, shuning uchun shartlarni qattiq tuting."),
    el("fieldset.rules", {}, el("legend.small", {}, "Shartlar"), rules.map(([k, input]) => el("label", {}, input, a.rules[k])), el("label", {}, "Ro‘yxatdan o‘tganiga kamida", hours, "soat")),
    el("div.row.between", {}, el("span.small", { role: "status" }, a.on ? `Hozir shartlarga mos, lekin hali tasdiqlanmagan: ${a.waiting}` : `Yoqilsa, hozir ${a.waiting} ta mezbon tasdiqlanadi`), el("button", { type: "button", onclick: save }, "Shartlarni saqlash")));
  return panel("Avtomatik tasdiqlash", null, box);
}
async function queue() {
  const list = await api(`/api/admin/verify?state=${state.queue}`), chosen = new Set();
  const bulk = el("div.bulk", { hidden: true }), count = el("b"), allBox = el("input", { type: "checkbox", "aria-label": "Hammasini tanlash" });
  const update = () => { bulk.hidden = !chosen.size; count.textContent = `${chosen.size} ta tanlandi`; allBox.checked = chosen.size > 0 && chosen.size === list.length; allBox.indeterminate = chosen.size > 0 && chosen.size < list.length; };
  const decide = (ids, on) => run(async () => {
    if (!on && !(await ask(`${ids.length} ta mezbon rad etilsinmi? «Tekshirilgan» belgisi olinadi va avtomatik tasdiqlanmaydi.`, "Rad etish", "Yo‘q"))) return;
    await api("/api/admin/verify", { ids, on }); toast(on ? `${ids.length} ta mezbon tasdiqlandi` : "Rad etildi"); await draw();
  });
  const rows = list.map((h) => {
    const box = el("input", { type: "checkbox", "aria-label": `${h.name} ni tanlash`, onchange: (e) => { e.target.checked ? chosen.add(h.id) : chosen.delete(h.id); update(); } });
    const risk = [h.reports > 0 && el("span.badge.bad", {}, `⚠ ${h.reports} ta shikoyat`), h.flagged > 0 && el("span.badge.bad", {}, `⚠ ${h.flagged} ta shubhali xabar`)].filter(Boolean);
    return [box, el("div.qrow", {}, box,
      el("div", {}, el("div.row", {}, el("b", {}, h.name), el("span.small.muted", {}, `${cfg.providerTypes[h.type]?.uz ?? h.type} · ${dateFmt("uz", { dateStyle: "long" }).format(new Date(h.created_at))}`),
        h.verified_at && el("span.badge.ok", {}, h.verified_by === "auto" ? "Avtomatik tasdiqlangan" : "Tasdiqlangan"), h.verified_by === "denied" && el("span.badge", {}, "Rad etilgan"), h.suspended_at && el("span.badge.bad", {}, "To‘xtatilgan")),
        el("div.signals", {}, SIGNAL(h), risk), (h.regions || h.certificates) && el("div.small.muted", {}, [h.regions && h.regions.split(",").map(regName).join(", "), h.certificates && `sertifikat: ${h.certificates}`].filter(Boolean).join(" · "))),
      el("div.acts", {}, !h.verified_at && el("button.mini.primary", { type: "button", onclick: decide([h.id], true) }, "Tasdiqlash"), el("button.mini.text.danger", { type: "button", onclick: decide([h.id], false) }, h.verified_at ? "Belgini olish" : "Rad etish")))];
  });
  allBox.onchange = () => { for (const [b] of rows) { b.checked = allBox.checked; } chosen.clear(); if (allBox.checked) list.forEach((h) => chosen.add(h.id)); update(); };
  bulk.append(count, el("div.row", {}, el("button", { type: "button", onclick: (e) => decide([...chosen], true)(e) }, "Tanlanganlarni tasdiqlash"), el("button.ghost", { type: "button", onclick: () => { chosen.clear(); rows.forEach(([b]) => { b.checked = false; }); update(); } }, "Bekor qilish")));
  const states = { waiting: "Kutayotganlar", verified: "Tasdiqlangan", suspended: "To‘xtatilgan", all: "Hammasi" };
  return panel("Tasdiqlash navbati", "Hujjat va shaxsni tekshirib tasdiqlang: tasdiqlangan mezbonga pul o‘tkaziladi va mehmonlarga «Tekshirilgan mezbon» belgisi ko‘rinadi.",
    el("div.row.between", {}, el("div.seg", { role: "group", "aria-label": "Holat" }, Object.entries(states).map(([k, v]) => el("button", { type: "button", "aria-pressed": String(state.queue === k), onclick: () => { state.queue = k; draw(); } }, v))), list.length > 0 && el("label.row.small", {}, allBox, "Hammasini tanlash")),
    list.length ? el("div.queue", {}, rows.map((r) => r[1])) : el("p.empty-note", {}, state.queue === "waiting" ? "Navbat bo‘sh: hamma mezbon ko‘rib chiqilgan." : "Bu holatda mezbon yo‘q."), bulk);
}
async function hostsTab(box) {
  const [auto, list] = await Promise.all([autoCard(), queue()]), all = el("div"), search = el("input", { type: "search", placeholder: "Ism yoki ID", "aria-label": "Mezbon qidirish" });
  box.replaceChildren(auto, list, panel("Barcha mezbonlar", "To‘xtatish, tiklash havolasi va qo‘lda o‘tkazma", el("form.compose", { role: "search", onsubmit: (e) => { e.preventDefault(); setQuery(search.value.trim()); hostTable(all).catch((x) => toast(explain(x), true)); } }, search, el("button", { type: "submit" }, icon("search", 20), "Qidirish")), all));
  setQuery("");
  await hostTable(all);
}

async function categoriesTab(box) {
  const list = await api("/api/admin/categories");
  const names = (cur = {}) => Object.fromEntries(Object.keys(cfg.langNames).map((g) => [g, el("input", { maxlength: 60, value: cur[g] ?? "", required: g === "uz" || g === "en", dir: g === "ar" ? "rtl" : "auto" })]));
  const form = (cur, done) => {
    const key = el("input", { maxlength: 31, required: true, pattern: "[a-z][a-z0-9_]{1,30}", placeholder: "horse_riding", value: cur?.key ?? "", disabled: Boolean(cur), spellcheck: "false" });
    const n = names(cur?.names), main = ["uz", "en", "ru"], rest = Object.keys(n).filter((g) => !main.includes(g));
    const go = run(async () => { const body = { key: key.value.trim(), names: Object.fromEntries(Object.entries(n).map(([g, i]) => [g, i.value])) }; await api(cur ? `/api/admin/categories/${cur.key}` : "/api/admin/categories", body); toast(cur ? "Yo‘nalish saqlandi" : "Yangi yo‘nalish qo‘shildi: saytda darhol ko‘rinadi"); cfg = await api("/api/config"); done?.(); await draw(); });
    return el("form.stack", { onsubmit: (e) => { e.preventDefault(); go({ currentTarget: e.submitter }); } },
      !cur && el("label", {}, "Kalit (lotin kichik harf, keyin o‘zgarmaydi)", key),
      el("div.langs", {}, main.map((g) => el("label", {}, `${cfg.langNames[g]}${g === "ru" ? " (ixtiyoriy)" : ""}`, n[g]))),
      el("details", {}, el("summary.small", {}, "Boshqa tillar (bo‘sh qolsa, inglizcha ko‘rinadi)"), el("div.langs", {}, rest.map((g) => el("label", {}, cfg.langNames[g], n[g])))),
      el("div.row", {}, el("button.primary", { type: "submit" }, cur ? "Saqlash" : "Yo‘nalish qo‘shish"), cur && el("button.ghost", { type: "button", onclick: done }, "Bekor qilish")));
  };
  const card = (c) => {
    const holder = el("div.cat", {});
    const view = () => holder.replaceChildren(
      el("div.top", {}, el("b", {}, c.names.uz), c.built_in ? el("span.badge", {}, "Tayyor") : el("span.badge.ok", {}, "Qo‘shilgan")),
      el("code", {}, c.key), el("span.small.muted", {}, `${c.names.en} · ${c.names.ru}`),
      el("span.small", {}, `${c.live} ta sotuvda · jami ${c.listings} ta taklif`),
      !c.built_in && el("div.row", {}, el("button.mini.text", { type: "button", onclick: () => holder.replaceChildren(form(c, view)) }, "Tahrirlash"),
        el("button.mini.text.danger", { type: "button", disabled: c.listings > 0, title: c.listings ? "Taklif bor: avval ularni boshqa yo‘nalishga o‘tkazing" : null, onclick: run(async () => { if (!(await ask(`«${c.names.uz}» o‘chirilsinmi?`, "O‘chirish", "Yo‘q"))) return; await api(`/api/admin/categories/${c.key}/remove`, {}); cfg = await api("/api/config"); await draw(); }) }, "O‘chirish")));
    view();
    return holder;
  };
  box.replaceChildren(
    panel("Yangi yo‘nalish", "Masalan: otda sayr, choyxona, tog‘ yurishi. Qo‘shilgach, mezbonlar taklifida tanlay oladi, mehmonlar esa qidiruv va filtrda ko‘radi.", form()),
    panel(`Yo‘nalishlar (${list.length})`, null, el("div.cats", {}, list.map(card))));
}

// ---- shell -------------------------------------------------------------------------------------------------
const DRAW = { overview, pilot: (box) => pilotDesk(box, { panel, cfg, redraw: draw }), activity: activityTab, stays: staysAdmin, stats: statistics, revenue, hosts: hostsTab, categories: categoriesTab, profiles: (box) => panelled(box, "Profillar: ko‘rish, bog‘lanish va bronlar", profileNumbers), ads: (box) => panelled(box, "Reklamalar va litsenziyalar", adList), places: (box) => panelled(box, "Joylar: rasmlar, matnlar va tashriflar", (inner) => placesDesk(inner, cfg)), heritage: (box) => panelled(box, "Meros: 3D, AR va AI gid", heritageNumbers), support: (box) => panelled(box, "Yordam markaziga murojaatlar", supportList), ops: operations };
/** A section of the admin page drawn by one of the admin.js parts. */
async function panelled(box, title, fill) { const inner = el("div"); await fill(inner); box.replaceChildren(el("section.card", {}, el("h2", {}, title), inner)); }
let busy = null;
async function draw() {
  const tab = state.tab, box = el("div.stack", { style: "gap:22px" }, loading());
  body.replaceChildren(...[["overview", "activity", "stats", "revenue"].includes(tab) ? filters({ dims: !["revenue", "activity"].includes(tab) }) : el("div.row.between", {}, el("span"), liveBox), (state.category || state.region) && ["overview", "stats"].includes(tab) ? el("div.note.row.between", { role: "status" }, `Saralangan: ${[state.category && catName(state.category), state.region && regName(state.region)].filter(Boolean).join(", ")}`, el("button.mini", { type: "button", onclick: () => { state.category = state.region = ""; draw(); } }, "Saralashni olib tashlash")) : null, box].filter(Boolean));
  try { await DRAW[tab](box); stamp.textContent = `Yangilandi ${new Date().toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`; }
  catch (e) { if (e.status === 401) return login(); box.replaceChildren(el("div.note.bad", { role: "alert" }, e.message), el("button", { type: "button", onclick: draw }, "Qayta urinish")); }
}
/** Quietly redraws the numbers when something changed, at most every few seconds, never under the administrator's hands. */
function soon() {
  if (busy || !["overview", "activity", "stats", "revenue", "hosts"].includes(state.tab)) return;
  busy = setTimeout(async () => { busy = null; if (document.querySelector("dialog[open]") || document.activeElement?.matches?.("input, textarea, select")) return; const y = scrollY; await draw(); scrollTo({ top: y }); }, 3000);
}

async function boot() {
  cfg = await api("/api/config");
  await api("/api/admin/door").then(() => api("/api/admin/auto-verify")); // 401 here sends the visitor to the door
  prefs.replaceChildren(theme, el("button", { onclick: run(async () => { await api("/api/admin/logout", {}); login(); }) }, "Chiqish"));
  stamp = el("span", { "aria-live": "polite" });
  liveBox = el("span.live", { title: "Raqamlar o‘zgarganda o‘zi yangilanadi" }, el("i"), el("span", {}, "Jonli"), stamp);
  const tabs = el("div", { role: "tablist", "aria-label": "Bo‘limlar" });
  const select = (k, focus) => {
    state.tab = k; keep("tab", k); history.replaceState(null, "", `#${k}`); body.setAttribute("aria-labelledby", `tab-${k}`);
    for (const b of tabs.children) { const on = b.dataset.k === k; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); }
    draw();
  };
  tabs.append(...TABS.map(([k, text, ic]) => el("button", { type: "button", role: "tab", id: `tab-${k}`, "aria-controls": "panel", dataset: { k }, onclick: () => select(k) }, icon(ic, 18), text, badges[k] = el("span.count", { hidden: true }))));
  tabs.addEventListener("keydown", (e) => {
    const keys = TABS.map((t) => t[0]), i = keys.indexOf(state.tab), go = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 }[document.dir === "rtl" && e.key.startsWith("Arrow") ? (e.key === "ArrowRight" ? "ArrowLeft" : "ArrowRight") : e.key];
    if (go == null) return;
    e.preventDefault(); select(keys[(go + keys.length) % keys.length], true);
  });
  body = el("div.stack", { id: "panel", role: "tabpanel", "aria-labelledby": `tab-${state.tab}`, style: "gap:22px" });
  app.replaceChildren(el("div.wrap.console", {}, el("div.head", {}, el("h1", {}, "Boshqaruv paneli"), el("span.small.muted", {}, "Har bir amal o‘chirib bo‘lmaydigan jurnalga yoziladi")), tabs, body));
  select(state.tab);
  const waiting = await api("/api/admin/verify?state=waiting").catch(() => []);
  const asks = await api("/api/admin/support").catch(() => []), openAsks = asks.filter((r) => r.status === "open").length;
  if (openAsks) { badges.support.hidden = false; badges.support.textContent = String(openAsks); badges.support.setAttribute("aria-label", `${openAsks} ta ochiq`); }
  if (waiting.length) { badges.hosts.hidden = false; badges.hosts.textContent = String(waiting.length); badges.hosts.setAttribute("aria-label", `${waiting.length} ta kutmoqda`); }
  subscribe("/api/live", (ev) => { liveBox.classList.remove("off"); if (ev.t !== "hello") soon(); });
  setInterval(() => { if (!document.hidden) soon(); }, 60_000); // in case the stream is blocked by a proxy
}
hooks.boot = boot;
hooks.refresh = () => draw();
boot().catch((e) => { if (e.status === 401) login(); else app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, e.message), el("button", { onclick: () => location.reload() }, "Qayta urinish"))); });
