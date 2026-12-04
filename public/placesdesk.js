// The administration's places desk: every place with its photos and visitors, an editor for texts and position,
// new places, and photos uploaded, ordered, removed, or put in place of the Wikimedia photo.
import { act, api, ask, el, toast } from "/common.js";
import { icon } from "/art.js";
import { slippyMap } from "/map.js";

const LANGS = [["uz", "O‘zbekcha"], ["en", "English"], ["ru", "Русский"]];
const FIELDS = [["name", "Nomi", 120], ["city", "Shahar yoki tuman", 80], ["address", "Manzil", 200], ["years", "Yillar (ixtiyoriy)", 60]];
const MAP = { map: "Xarita", zoomIn: "Yaqinlashtirish", zoomOut: "Uzoqlashtirish", mapOff: "Xarita hozir yuklanmadi.", directions: "Yo‘nalish" };
const KINDS = ["architecture", "religious", "museum", "ancient", "bazaar", "nature", "leisure", "resort", "craft", "modern"];
const thumb = (p) => (p?.file ? `/photos/${p.file}` : p?.commons ? `/sights/${p.id}-s.img` : null);
const n = (x) => new Intl.NumberFormat("uz").format(x ?? 0);

/** A photo made smaller in the browser before it is sent: the longest side at most 1600 px. */
async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => { throw new Error(`${file.name}: rasm ochilmadi`); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = el("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}

export async function placesDesk(box, cfg) {
  const kindName = (k) => cfg.ui[`kind_${k}`]?.uz ?? k, regName = (r) => cfg.regions[r] ?? r;
  const f = { q: "", region: "", show: "all", sort: "visitors" };
  let list = await api("/api/admin/places");
  const tiles = el("div.tiles"), rows = el("div"), editor = el("div");

  const reload = async () => { list = await api("/api/admin/places"); drawList(); };
  function drawList() {
    const noPhoto = list.filter((p) => !p.hidden && p.photos === 0).length;
    tiles.replaceChildren(...[["Joylar", list.filter((p) => !p.hidden).length], ["Rasmsiz", noPhoto], ["Qo‘shilgan", list.filter((p) => p.custom).length], ["30 kunda tashrif", list.reduce((a, p) => a + p.visitorsMonth, 0)]]
      .map(([k, v]) => el("div.card.tile", {}, el("b", {}, n(v)), el("span", {}, k))));
    const q = f.q.toLowerCase();
    const shown = list.filter((p) => (!f.region || p.region === f.region) && (!q || `${p.name} ${p.city}`.toLowerCase().includes(q))
      && (f.show === "all" ? !p.hidden : f.show === "nophoto" ? !p.hidden && p.photos === 0 : f.show === "custom" ? p.custom : p.hidden))
      .sort((a, b) => (f.sort === "visitors" ? b.visitors - a.visitors : f.sort === "photos" ? a.photos - b.photos : a.name.localeCompare(b.name, "uz")));
    rows.replaceChildren(shown.length ? el("div.scroll.tall", { tabindex: 0, role: "region", "aria-label": "Joylar ro‘yxati" }, el("table.placestable", {},
      el("thead", {}, el("tr", {}, ["Rasm", "Joy", "Hudud", "Turi", "Rasmlar", "Tashrif (30 kun / jami)", el("span.vh", {}, "Amallar")].map((h) => el("th", { scope: "col" }, h)))),
      el("tbody", {}, shown.map((p) => el("tr", {},
        el("td", {}, thumb({ ...p.cover, id: p.id }) ? el("img.placethumb", { src: thumb({ ...p.cover, id: p.id }), alt: "", loading: "lazy" }) : el("span.placethumb.none", { title: "Rasm yo‘q" }, icon("image", 18))),
        el("td", {}, el("b", {}, p.name), el("div.small.muted", {}, p.city), p.custom && el("span.badge.ok", {}, "Yangi"), p.edited && el("span.badge", {}, "Tahrirlangan"), p.hidden && el("span.badge.bad", {}, "Yashirilgan")),
        el("td", {}, regName(p.region)), el("td", {}, kindName(p.kind)),
        el("td", {}, p.photos ? String(p.photos) : el("span.badge.warn", {}, "Rasm yo‘q")),
        el("td.n", {}, `${n(p.visitorsMonth)} / ${n(p.visitors)}`),
        el("td", {}, el("button.mini", { type: "button", onclick: () => open(p.id) }, icon("gear", 16), "Tahrirlash"))))))) : el("p.muted", {}, "Hech narsa topilmadi."));
  }

  // ---- one place: texts, position, photos ----
  async function open(id) {
    const p = id ? await api(`/api/admin/places/${id}`) : { id: null, region: "toshkent", kind: "architecture", geo: [41.3111, 69.2797], i18n: Object.fromEntries(LANGS.map(([l]) => [l, {}])), uploads: [] };
    const region = el("select", { "aria-label": "Hudud" }, Object.keys(cfg.regions).map((r) => el("option", { value: r, selected: r === p.region }, regName(r))));
    const kind = el("select", { "aria-label": "Turi" }, KINDS.map((k) => el("option", { value: k, selected: k === p.kind }, kindName(k))));
    const lat = el("input", { type: "number", step: "0.00001", min: 37, max: 45.6, required: true, value: p.geo[0], "aria-label": "Kenglik" });
    const lng = el("input", { type: "number", step: "0.00001", min: 55.9, max: 73.2, required: true, value: p.geo[1], "aria-label": "Uzunlik" });
    const map = slippyMap({ center: p.geo, zoom: id ? 15 : 7, height: 260, words: MAP, label: "Joyning o‘rni", markers: [{ point: p.geo, kind: "pin" }], pick: ([a, b]) => { lat.value = a; lng.value = b; } });
    const inputs = {};
    const langs = LANGS.map(([l, title]) => el("fieldset.placelang", {}, el("legend", {}, title),
      ...FIELDS.map(([k, label, max]) => el("label", {}, el("span.small.muted", {}, label), inputs[`${l}.${k}`] = el("input", { maxlength: max, required: k !== "years", value: p.i18n[l]?.[k] ?? "", dir: "auto" }))),
      el("label", {}, el("span.small.muted", {}, "Tavsif (10–1200 belgi)"), inputs[`${l}.about`] = el("textarea", { rows: 4, minlength: 10, maxlength: 1200, required: true, dir: "auto" }, p.i18n[l]?.about ?? ""))));
    const save = act(async (e) => {
      e.preventDefault();
      const body = { region: region.value, kind: kind.value, geo: [Number(lat.value), Number(lng.value)],
        i18n: Object.fromEntries(LANGS.map(([l]) => [l, Object.fromEntries([...FIELDS.map(([k]) => k), "about"].map((k) => [k, inputs[`${l}.${k}`].value]))])) };
      const r = await api(id ? `/api/admin/places/${id}` : "/api/admin/places", body);
      toast(id ? "Saqlandi. Boshqa tillarga qayta tarjima qilinadi" : "Yangi joy qo‘shildi");
      await reload();
      return open(r.id);
    });
    const form = el("form.stack.placeform", { style: "gap:14px", onsubmit: save },
      el("div.row.wrap", { style: "gap:12px" }, el("label", {}, el("span.small.muted", {}, "Hudud"), region), el("label", {}, el("span.small.muted", {}, "Turi"), kind),
        el("label", {}, el("span.small.muted", {}, "Kenglik"), lat), el("label", {}, el("span.small.muted", {}, "Uzunlik"), lng)),
      el("p.small.muted", {}, "Xaritada bosib joyni belgilang yoki koordinatani yozing."), map,
      el("div.placelangs", {}, langs),
      el("p.small.muted", {}, "Uch tilni ham to‘ldiring. Qolgan yetti tilga AI tarjima qiladi."),
      el("div.row", {}, el("button.primary", { type: "submit" }, icon("check", 18), id ? "Saqlash" : "Joyni qo‘shish"), el("button", { type: "button", onclick: () => editor.replaceChildren() }, "Yopish")));
    editor.replaceChildren(el("section.card.placeedit", { "aria-label": "Joyni tahrirlash" },
      el("div.row.between", {}, el("h3", {}, id ? p.i18n.uz.name : "Yangi joy"), id && el("span.small.muted", {}, `Tashrif: 30 kunda ${n(p.visitorsMonth)}, jami ${n(p.visitors)}`)),
      id && photosBox(p), form,
      id && el("div.row", {}, el("button" + (p.hidden ? ".primary" : ".danger"), { type: "button", onclick: act(async () => {
        if (!p.hidden && !(await ask("Joy sayyohlar ro‘yxatidan olib tashlansinmi? Keyin qaytarish mumkin.", "Yashirish", "Yo‘q"))) return;
        await api(`/api/admin/places/${id}/hide`, { on: !p.hidden }); toast(p.hidden ? "Joy qaytarildi" : "Joy yashirildi"); await reload(); open(id);
      }) }, p.hidden ? "Ro‘yxatga qaytarish" : "Yashirish"))));
    editor.scrollIntoView({ behavior: "smooth", block: "start" });
    editor.querySelector("h3")?.setAttribute("tabindex", "-1");
    editor.querySelector("h3")?.focus({ preventScroll: true });
  }

  function photosBox(p) {
    const credit = el("input", { maxlength: 120, placeholder: "Muallif, masalan: Ali Valiyev", "aria-label": "Rasm muallifi" });
    const file = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, "aria-label": "Rasm tanlash" });
    const upload = act(async () => {
      if (!file.files.length) return toast("Avval rasm tanlang", true);
      for (const x of file.files) await api(`/api/admin/places/${p.id}/photo`, { data: await shrink(x), credit: credit.value });
      toast(`${file.files.length} ta rasm qo‘shildi`); await reload(); open(p.id);
    });
    const tile = (u, i) => el("figure.placephoto", {}, el("img", { src: `/photos/${u.file}`, alt: `Rasm ${i + 1}` }),
      el("figcaption", {}, i === 0 && el("span.badge.ok", {}, "Muqova"), u.credit && el("span.small.muted", {}, u.credit),
        el("span.row", { style: "gap:6px" },
          i > 0 && el("button.mini", { type: "button", onclick: act(async () => { await api(`/api/admin/places/${p.id}/photo-cover`, { photo: u.id }); await reload(); open(p.id); }) }, "Muqova qilish"),
          el("button.mini.danger", { type: "button", "aria-label": `Rasm ${i + 1}ni o‘chirish`, onclick: act(async () => { if (!(await ask("Rasm o‘chirilsinmi?", "O‘chirish", "Yo‘q"))) return; await api(`/api/admin/places/${p.id}/photo-remove`, { photo: u.id }); await reload(); open(p.id); }) }, "O‘chirish"))));
    const commons = p.commonsFile && el("figure.placephoto" + (p.commonsHidden ? ".off" : ""), {}, el("img", { src: `/sights/${p.id}-s.img`, alt: "Wikimedia rasmi" }),
      el("figcaption", {}, el("span.small.muted", {}, p.commonsHidden ? "Wikimedia rasmi yashirilgan" : "Wikimedia rasmi (yuklanganlardan keyin)"),
        el("button.mini", { type: "button", onclick: act(async () => { await api(`/api/admin/places/${p.id}/commons`, { hidden: !p.commonsHidden }); await reload(); open(p.id); }) }, p.commonsHidden ? "Qaytarish" : "Almashtirish uchun yashirish")));
    return el("div.stack", { style: "gap:10px" }, el("h4", {}, `Rasmlar (${p.uploads.length + (p.commonsFile && !p.commonsHidden ? 1 : 0)})`),
      el("p.small.muted", {}, "Yuklangan rasmlar birinchi ko‘rinadi; birinchisi muqova. Wikimedia rasmini almashtirish uchun yangi rasm yuklab, Wikimedia rasmini yashiring. Bitta joyga 12 tagacha."),
      el("div.placephotos", {}, ...p.uploads.map(tile), commons || ""),
      el("div.row.wrap", { style: "gap:8px" }, file, credit, el("button.primary", { type: "button", onclick: upload }, icon("image", 18), "Yuklash")));
  }

  const search = el("input", { type: "search", placeholder: "Joy yoki shahar", "aria-label": "Joy qidirish", oninput: () => { f.q = search.value.trim(); drawList(); } });
  const reg = el("select", { "aria-label": "Hudud", onchange: () => { f.region = reg.value; drawList(); } }, el("option", { value: "" }, "Barcha hududlar"), Object.keys(cfg.regions).map((r) => el("option", { value: r }, regName(r))));
  const sort = el("select", { "aria-label": "Tartib", onchange: () => { f.sort = sort.value; drawList(); } }, [["visitors", "Ko‘p ko‘rilgan"], ["photos", "Rasmi kam"], ["name", "Nomi bo‘yicha"]].map(([v, t]) => el("option", { value: v }, t)));
  const shows = el("div.chips", { role: "group", "aria-label": "Ko‘rsatish" }, [["all", "Hammasi"], ["nophoto", "Rasmsiz"], ["custom", "Qo‘shilgan"], ["hidden", "Yashirilgan"]].map(([k, t]) =>
    el("button", { type: "button", "aria-pressed": String(f.show === k), onclick: (e) => { f.show = k; for (const b of shows.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); drawList(); } }, t)));
  box.replaceChildren(el("div.stack", { style: "gap:16px" }, tiles,
    el("p.small.muted", {}, "Tashrif — joy sahifasini ochgan odamlar soni: har bir kishi har bir joy uchun kuniga bir marta sanaladi. Shaxsiy ma’lumot saqlanmaydi."),
    el("div.row.wrap", { style: "gap:10px" }, search, reg, sort, el("button.primary", { type: "button", onclick: () => open(null) }, icon("pin", 18), "Yangi joy qo‘shish")),
    shows, editor, rows));
  drawList();
}
