// The "Quotes" tab of the agency portal: services at trade prices, the agency's margin, services of its own, and a link the
// client opens in their language. The trade price and the margin never reach the client's page.
import { act, api, ask, copy, el, toast } from "/common.js";
import { icon } from "/art.js";

const W = {
  en: { quotes: "Quotes", new: "New quote", edit: "Change", again: "Copy as new", lead: "Choose services, set your margin and send the client one link. They see your company's name and your price only.", empty: "No quotes yet.", client: "Client", titleF: "Title of the quote", titleEx: "Three days in Samarkand", lang: "Client's language", guests: "Guests", margin: "Your margin, %", valid: "Valid until", note: "Note to the client (optional)", services: "Services", add: "Add an experience", own: "Add your own service", ownName: "Hotel, transport, guide…", price: "Price, UZS", date: "Date", time: "Time", choose: "Choose…", noTimes: "No room that day", remove: "Remove", net: "You pay SilkRoad", earn: "Your margin", total: "Client pays", ownSum: "Your own services", save: "Save and get the link", cancel: "Back", saved: "Quote saved", copy: "Copy the link", copied: "Link copied", open: "Open as the client", book: "Book", booked: "Booked", withdraw: "Withdraw", withdrawAsk: "Withdraw this quote? The client's link stops working.", yes: "Withdraw", no: "Keep", over: "Above the public price", accepted: "Accepted by {n}", st_sent: "Not opened yet", st_opened: "Opened", st_accepted: "Accepted", st_expired: "Expired", st_withdrawn: "Withdrawn", need: "Add at least one service", hold: "Prices are kept until the date you set, but places are held only when you book." },
  ru: { quotes: "Предложения", new: "Новое предложение", edit: "Изменить", again: "Копировать как новое", lead: "Выберите услуги, задайте наценку и отправьте клиенту одну ссылку. Он увидит только название вашей компании и вашу цену.", empty: "Предложений пока нет.", client: "Клиент", titleF: "Название предложения", titleEx: "Три дня в Самарканде", lang: "Язык клиента", guests: "Гости", margin: "Ваша наценка, %", valid: "Действует до", note: "Сообщение клиенту (необязательно)", services: "Услуги", add: "Добавить впечатление", own: "Добавить свою услугу", ownName: "Отель, транспорт, гид…", price: "Цена, UZS", date: "Дата", time: "Время", choose: "Выберите…", noTimes: "В этот день мест нет", remove: "Убрать", net: "Вы платите SilkRoad", earn: "Ваша наценка", total: "Клиент платит", ownSum: "Ваши услуги", save: "Сохранить и получить ссылку", cancel: "Назад", saved: "Предложение сохранено", copy: "Скопировать ссылку", copied: "Ссылка скопирована", open: "Открыть как клиент", book: "Забронировать", booked: "Забронировано", withdraw: "Отозвать", withdrawAsk: "Отозвать предложение? Ссылка клиента перестанет работать.", yes: "Отозвать", no: "Оставить", over: "Выше публичной цены", accepted: "Принял(а): {n}", st_sent: "Ещё не открыто", st_opened: "Открыто", st_accepted: "Принято", st_expired: "Срок истёк", st_withdrawn: "Отозвано", need: "Добавьте хотя бы одну услугу", hold: "Цена действует до указанной даты, но места закрепляются только при бронировании." },
  uz: { quotes: "Takliflar", new: "Yangi taklifnoma", edit: "O‘zgartirish", again: "Yangi nusxa", lead: "Xizmatlarni tanlang, ustamangizni belgilang va mijozga bitta havola yuboring. U faqat kompaniyangiz nomi va sizning narxingizni ko‘radi.", empty: "Hali taklifnoma yo‘q.", client: "Mijoz", titleF: "Taklifnoma nomi", titleEx: "Samarqandda uch kun", lang: "Mijoz tili", guests: "Mehmonlar", margin: "Ustamangiz, %", valid: "Amal qilish muddati", note: "Mijozga izoh (ixtiyoriy)", services: "Xizmatlar", add: "Tajriba qo‘shish", own: "O‘z xizmatingizni qo‘shish", ownName: "Mehmonxona, transport, gid…", price: "Narxi, so‘m", date: "Sana", time: "Vaqt", choose: "Tanlang…", noTimes: "Bu kuni joy yo‘q", remove: "Olib tashlash", net: "SilkRoad’ga to‘laysiz", earn: "Ustamangiz", total: "Mijoz to‘laydi", ownSum: "O‘z xizmatlaringiz", save: "Saqlash va havola olish", cancel: "Orqaga", saved: "Taklifnoma saqlandi", copy: "Havolani nusxalash", copied: "Havola nusxalandi", open: "Mijoz ko‘zi bilan ochish", book: "Bron qilish", booked: "Bron qilingan", withdraw: "Qaytarib olish", withdrawAsk: "Taklifnomani qaytarib olasizmi? Mijozdagi havola ishlamay qoladi.", yes: "Qaytarib olish", no: "Qolsin", over: "Ommaviy narxdan yuqori", accepted: "Qabul qildi: {n}", st_sent: "Hali ochilmagan", st_opened: "Ochilgan", st_accepted: "Qabul qilingan", st_expired: "Muddati o‘tgan", st_withdrawn: "Qaytarib olingan", need: "Kamida bitta xizmat qo‘shing", hold: "Narx siz belgilagan sanagacha saqlanadi, joy esa faqat bron qilinganda band bo‘ladi." },
};
const TONE = { accepted: ".ok", opened: "", sent: "", expired: ".warn", withdrawn: ".bad" };
const plus = (n) => new Date(Date.now() + 5 * 3600e3 + n * 864e5).toISOString().slice(0, 10);

/** `ctx`: { page, head, cfg, lang, money, longDate } of the portal. */
export async function quotesTab(ctx) {
  const { page, head, cfg, lang, money, longDate } = ctx, t = (k) => W[lang]?.[k] ?? W.en[k];

  async function list() {
    const all = await api("/api/agency/quotes");
    page(head(), el("div.row.between", {}, el("div.stack", { style: "gap:4px" }, el("h2", {}, t("quotes")), el("p.muted", {}, t("lead"))), el("button.primary", { type: "button", onclick: act(() => form()) }, t("new"))),
      all.length ? el("div.stack", { style: "gap:14px" }, all.map(card)) : el("div.card.empty", {}, icon("share", 30), el("p", {}, t("empty"))));
  }
  function card(q) {
    const live = ["sent", "opened"].includes(q.status), untouched = !q.items.some((x) => x.booking);
    return el("article.card.stack", { style: "gap:12px" },
      el("div.row.between", {}, el("div.stack", { style: "gap:2px" }, el("h3", {}, q.title), el("span.small.muted", {}, [q.client, `${t("guests")}: ${q.guests}`, cfg.langNames[q.lang], `${t("valid")} ${q.valid_until}`].join(" · "))),
        el("span.badge" + TONE[q.status], {}, q.status === "accepted" ? t("accepted").replace("{n}", q.accepted_name) : t(`st_${q.status}`))),
      el("ul.quoteitems", {}, q.items.map((x, i) => el("li", {}, el("span", {}, x.date && el("span.small.muted", {}, `${longDate(x.date)}${x.time ? `, ${x.time}` : ""} · `), x.title), el("b", {}, money(x.price_uzs)),
        x.kind === "offer" && (x.booking ? el("span.badge.ok", {}, t("booked")) : !["withdrawn"].includes(q.status) && x.date >= plus(0) && el("button.mini", { type: "button", onclick: act(async () => { await api(`/api/agency/quotes/${q.id}/book`, { index: i }); toast(t("booked")); await list(); }) }, t("book")))))),
      sums(q.items),
      el("div.row", {}, q.status !== "withdrawn" && el("button.primary", { type: "button", onclick: act(async () => { if (await copy(q.url)) toast(t("copied")); }) }, icon("share", 18), t("copy")), q.status !== "withdrawn" && el("a.btn", { href: q.url, target: "_blank", rel: "noopener" }, t("open")),
        live && untouched && el("button", { type: "button", onclick: act(() => form(q)) }, t("edit")), el("button", { type: "button", onclick: act(() => form({ ...q, id: null })) }, t("again")),
        q.status !== "withdrawn" && el("button.ghost", { type: "button", onclick: act(async () => { if (await ask(t("withdrawAsk"), t("yes"), t("no"))) { await api(`/api/agency/quotes/${q.id}/withdraw`, {}); await list(); } }) }, t("withdraw"))));
  }
  function sums(items) {
    const s = (f, k) => items.filter(f).reduce((a, x) => a + (x[k] ?? 0), 0), ours = (x) => x.kind === "offer", theirs = (x) => x.kind === "own", net = s(ours, "net_uzs"), own = s(theirs, "price_uzs"), total = s(() => true, "price_uzs");
    return el("dl.quotesum", {}, [[t("net"), net], ...(own ? [[t("ownSum"), own]] : []), [t("earn"), total - own - net], [t("total"), total]].map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, money(v)))));
  }

  async function form(q = null) {
    const offers = await api("/api/agency/offers"), items = (q?.items ?? []).map((x) => ({ ...x, booking: null })), title = (id) => { const o = offers.find((x) => x.id === id); return o ? o.i18n[lang]?.title ?? o.title : "—"; };
    const input = (o) => el("input", o), client = input({ required: true, maxlength: 80, value: q?.client ?? "", autocomplete: "off" }), name = input({ required: true, maxlength: 120, value: q?.title ?? "", placeholder: t("titleEx"), autocomplete: "off" });
    const guests = input({ type: "number", required: true, min: 1, max: 100, value: q?.guests ?? 2, inputmode: "numeric" }), margin = input({ type: "number", required: true, min: 0, max: 100, value: q?.margin_pct ?? 15, inputmode: "numeric" });
    const until = input({ type: "date", required: true, min: plus(0), max: plus(180), value: q && q.valid_until >= plus(0) ? q.valid_until : plus(14) }), note = el("textarea", { rows: 3, maxlength: 1000, value: q?.note ?? "" });
    const tongue = el("select", {}, cfg.langs.map((g) => el("option", { value: g, selected: g === (q?.lang ?? "en") }, cfg.langNames[g]))), rows = el("div.stack", { style: "gap:10px" }), foot = el("div"), msg = el("p.formerr", { role: "alert", hidden: true });
    const err = (m) => { msg.textContent = m; msg.hidden = !m; };

    /** Free times and prices of one service for the chosen day and number of guests. */
    async function times(x) {
      x.slots = null; if (!x.listing_id || !x.date) return;
      const r = await api(`/api/agency/offers/${x.listing_id}/times?guests=${guests.value}&date=${x.date}`), n = offers.find((o) => o.id === x.listing_id)?.unit === "vehicle" ? 1 : Number(guests.value);
      x.slots = (r.days.find((d) => d.date === x.date)?.times ?? []).filter((s) => s.free >= Number(guests.value)).map((s) => ({ time: s.time, net: s.net_uzs * n, open: s.unit_uzs * n }));
      if (Number(guests.value) > r.capacity) x.slots = [];
      if (!x.slots.some((s) => s.time === x.time)) x.time = x.slots[0]?.time ?? null;
    }
    const price = (x) => { const s = x.slots?.find((y) => y.time === x.time); if (s) Object.assign(x, { net_uzs: s.net, public_uzs: s.open }); if (x.kind === "offer") x.price_uzs = x.time && x.net_uzs ? Math.ceil((x.net_uzs * (1 + (Number(margin.value) || 0) / 100)) / 1000) * 1000 : 0; };
    function draw() {
      items.forEach(price);
      rows.replaceChildren(...items.map((x, i) => {
        const drop = el("button.mini.ghost", { type: "button", "aria-label": `${t("remove")}: ${x.kind === "own" ? x.title : title(x.listing_id)}`, onclick: () => { items.splice(i, 1); draw(); } }, "×");
        const day = el("input", { type: "date", min: plus(0), max: plus(365), value: x.date ?? "", required: x.kind === "offer", "aria-label": t("date"), onchange: act(async (e) => { x.date = e.target.value || null; if (x.kind === "offer") await times(x); draw(); }) });
        if (x.kind === "own") return el("div.quoterow", {}, el("input", { value: x.title, maxlength: 120, required: true, placeholder: t("ownName"), "aria-label": t("own"), oninput: (e) => { x.title = e.target.value; } }), day,
          el("input", { type: "number", min: 0, step: 1000, required: true, value: x.price_uzs || "", placeholder: t("price"), "aria-label": t("price"), oninput: (e) => { x.price_uzs = Number(e.target.value) || 0; total(); } }), drop);
        return el("div.quoterow", {}, el("select", { "aria-label": t("add"), required: true, onchange: act(async (e) => { x.listing_id = e.target.value; await times(x); draw(); }) }, el("option", { value: "" }, t("choose")),
          Object.entries(Object.groupBy(offers, (o) => o.region)).map(([rg, os]) => el("optgroup", { label: cfg.regionNames[rg]?.[lang] ?? rg }, os.map((o) => el("option", { value: o.id, selected: o.id === x.listing_id }, `${o.i18n[lang]?.title ?? o.title} (${o.host})`))))), day,
          x.slots && !x.slots.length ? el("span.small.bad", {}, t("noTimes")) : el("select", { "aria-label": t("time"), required: true, disabled: !x.slots, onchange: (e) => { x.time = e.target.value; draw(); } }, (x.slots ?? []).map((s) => el("option", { value: s.time, selected: s.time === x.time }, s.time))),
          el("span.quoteprice", {}, el("b", {}, x.price_uzs ? money(x.price_uzs) : "—"), x.price_uzs > x.public_uzs && el("span.small.warntext", {}, `${t("over")}: ${money(x.public_uzs)}`)), drop);
      }));
      total();
    }
    const total = () => foot.replaceChildren(items.length ? sums(items) : "");
    const add = (x) => { items.push(x); draw(); rows.lastElementChild.querySelector("select, input").focus(); };
    guests.onchange = act(async () => { await Promise.all(items.map(times)); draw(); });
    margin.oninput = () => draw();
    page(head(), el("form.stack", { style: "gap:18px", onsubmit: act(async (e) => {
      e.preventDefault(); err("");
      if (!items.length) return err(t("need"));
      const btn = e.submitter; if (btn) btn.disabled = true;
      try {
        const v = await api(`/api/agency/quotes${q?.id ? `/${q.id}` : ""}`, { client: client.value, title: name.value, lang: tongue.value, guests: Number(guests.value), margin_pct: Number(margin.value), valid_until: until.value, note: note.value || null,
          items: items.map((x) => (x.kind === "own" ? { title: x.title, date: x.date, price_uzs: x.price_uzs } : { listing_id: x.listing_id, date: x.date, time: x.time })) });
        toast((await copy(v.url)) ? `${t("saved")}. ${t("copied")}` : t("saved")); await list();
      } catch (x) { err(x.message); } finally { if (btn) btn.disabled = false; }
    }) },
      el("div.row.between", {}, el("h2", {}, q?.id ? t("edit") : t("new")), el("button", { type: "button", onclick: act(list) }, t("cancel"))),
      el("section.card.stack", { style: "gap:12px" }, el("div.two", {}, el("label", {}, t("client"), client), el("label", {}, t("titleF"), name)),
        el("div.quotefields", {}, el("label", {}, t("lang"), tongue), el("label", {}, t("guests"), guests), el("label", {}, t("margin"), margin), el("label", {}, t("valid"), until))),
      el("section.card.stack", { style: "gap:12px" }, el("h3", {}, t("services")), rows, el("div.row", {}, el("button", { type: "button", onclick: () => add({ kind: "offer", listing_id: "", date: null, time: null, net_uzs: 0, price_uzs: 0 }) }, "+ ", t("add")), el("button", { type: "button", onclick: () => add({ kind: "own", title: "", date: null, net_uzs: 0, price_uzs: 0 }) }, "+ ", t("own"))), foot),
      el("section.card", {}, el("label", {}, t("note"), note)), msg, el("div.row", {}, el("button.primary", { type: "submit" }, t("save")), el("span.small.muted", {}, t("hold")))));
    await Promise.all(items.map(times)); draw();
    (q ? name : client).focus();
  }
  await list();
}
export const quotesName = (lang) => W[lang]?.quotes ?? W.en.quotes;
