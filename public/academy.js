// The host academy in the cabinet: short lessons, a test after each, and how far the two marks are. Uzbek only.
import { act, api, el, toast } from "/common.js";
import { icon } from "/art.js";

export function academyTab() {
  const box = el("div.stack", { style: "gap:16px" }, el("p.muted", { role: "status" }, "Yuklanmoqda…"));
  const draw = (a, openId) => {
    const passed = a.lessons.filter((l) => l.passed_at).length, all = a.lessons.length;
    const step = (ok, text) => el("li" + (ok ? ".ok" : ".nice"), {}, el("span.mark", { "aria-hidden": "true" }, ok ? "✓" : "○"), text, el("span.vh", {}, ok ? " (bajarilgan)" : " (hali yo‘q)"));
    box.replaceChildren(
      el("section.card.stack", { style: "gap:12px" },
        el("h2", {}, "Mezbonlar akademiyasi"),
        el("p", {}, `Oltita qisqa dars, har biri 4–5 daqiqa. Darsni o‘qing, uchta savolga javob bering. Hammasidan o‘tsangiz, sahifangizda «O‘qigan mezbon» belgisi chiqadi.`),
        el("div.readybar", { role: "progressbar", "aria-label": "O‘tilgan darslar", "aria-valuemin": "0", "aria-valuemax": String(all), "aria-valuenow": String(passed) }, el("i", { style: `width:${(100 * passed) / all}%` })),
        el("b", { role: "status" }, a.trained_at ? "Barcha darslardan o‘tgansiz. Belgi sahifangizda ko‘rinadi." : `${passed} / ${all} dars o‘tildi`),
        el("div.stack", { style: "gap:6px" }, el("h3", {}, a.quality ? "Sizda SilkRoad sifat belgisi bor" : "SilkRoad sifat belgisi uchun"),
          el("ul.readylist.marks", {}, step(a.trained_at, "Akademiyani tugatish"), step(a.verified, "Ma’muriyat tekshiruvidan o‘tish"), step(a.reviews >= a.need.reviews, `Kamida ${a.need.reviews} ta mehmon bahosi (hozir ${a.reviews})`), step(a.reviews > 0 && a.rating >= a.need.rating, `O‘rtacha baho ${String(a.need.rating).replace(".", ",")} va undan yuqori (hozir ${a.rating == null ? "yo‘q" : String(a.rating).replace(".", ",")})`)),
          el("p.small.muted", {}, "Belgi mehmonlar bahosiga bog‘liq: baho tushsa, yo‘qoladi. Bu SilkRoad belgisi, davlat sertifikati emas."))),
      el("div.lessons", {}, a.lessons.map((l, i) => lesson(l, i + 1, draw, l.id === openId))));
    if (openId) box.querySelector(`[data-l="${openId}"] summary`)?.focus();
  };
  api("/api/host/academy").then((a) => draw(a)).catch((e) => box.replaceChildren(el("div.note.bad", { role: "alert" }, e.message)));
  return box;
}

function lesson(l, n, draw, open) {
  const sets = l.quiz.map((q, i) => el("fieldset", {}, el("legend", {}, q.q), q.options.map((o, k) => el("label.check", {}, el("input", { type: "radio", name: `${l.id}-${i}`, value: String(k) }), el("span", {}, o)))));
  const say = el("p.formerr", { role: "alert", hidden: true });
  const send = act(async () => {
    const answers = sets.map((s) => { const c = s.querySelector("input:checked"); return c ? Number(c.value) : null; });
    const empty = answers.indexOf(null);
    if (empty >= 0) { sets[empty].querySelector("input").focus(); say.textContent = "Hamma savolga javob bering."; say.hidden = false; return; }
    const r = await api(`/api/host/academy/${l.id}`, { answers });
    sets.forEach((s, i) => s.classList.toggle("wrong", r.wrong.includes(i)));
    if (!r.passed) { say.textContent = `${r.wrong.length} ta javob noto‘g‘ri (${r.wrong.map((x) => x + 1).join(", ")}-savol). Darsni qayta o‘qib, yana urinib ko‘ring.`; say.hidden = false; return; }
    toast(r.finished ? "Tabriklaymiz! Siz «O‘qigan mezbon» belgisini oldingiz" : "To‘g‘ri! Dars o‘tildi");
    draw(r, r.lessons.find((x) => !x.passed_at)?.id);
  });
  return el("details.card.lesson", { open, dataset: { l: l.id } },
    el("summary", {}, el("span.stepno", { "aria-hidden": "true" }, l.passed_at ? "✓" : String(n)), icon(l.icon, 22), el("b", {}, l.title), l.passed_at ? el("span.badge.ok", {}, "O‘tildi") : el("span.small.muted", {}, `${l.minutes} daqiqa`)),
    el("ul.points", {}, l.points.map((p) => el("li", {}, p))),
    el("form.stack", { style: "gap:10px", onsubmit: (e) => { e.preventDefault(); send({ currentTarget: e.submitter }); } }, el("h3", {}, "Tekshirib ko‘ring"), sets, say, el("div.row", {}, el("button.primary", { type: "submit" }, "Javoblarni tekshirish"))));
}
