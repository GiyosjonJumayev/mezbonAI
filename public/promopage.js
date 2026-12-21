// The public video studio: anyone can try it with sample photos or their own. Uzbek, English and Russian.
import { api, el, store } from "/common.js";
import { demoBanner, themePicker } from "/pwa.js";
import { studio } from "/promo.js";

const T = {
  uz: { title: "Bir necha suratdan: o‘nta tilda promo video", sub: "Mehmonxona, mehmon uyi, tur operator yoki hunarmand suratlarini qo‘shadi va xorijiy bozorlar uchun Reels, Shorts va YouTube videolarini oladi. Matnni AI har bir bozor uchun alohida yozadi; musiqa va naqshlar o‘zbekcha.", host: "Mezbonlar uchun", here: "Video studiya", foot: "Video shu brauzerda yaratiladi: suratlar serverga yuklanmaydi.", theme: ["Mavzu", "Avtomatik", "Yorug‘", "Qorong‘i"], join: "Tayyor videoni taklifingizga qo‘yish uchun mezbon sifatida kiring", go: "Mezbon bo‘lish" },
  en: { title: "A few photos in, promo videos in ten languages out", sub: "Hotels, guesthouses, tour operators and craftspeople add their photos and get Reels, Shorts and YouTube videos for foreign markets. The AI writes the words for each market separately; the music and patterns are Uzbek.", host: "For hosts", here: "Video studio", foot: "Videos are made in this browser: the photos are not uploaded.", theme: ["Theme", "Auto", "Light", "Dark"], join: "Sign in as a host to put a finished video on your offer", go: "Become a host" },
  ru: { title: "Несколько фото на входе, промо-видео на десяти языках на выходе", sub: "Отели, гостевые дома, туроператоры и ремесленники добавляют фото и получают видео для Reels, Shorts и YouTube для зарубежных рынков. ИИ пишет тексты отдельно для каждого рынка; музыка и узоры узбекские.", host: "Для хозяев", here: "Видеостудия", foot: "Видео создаётся в этом браузере: фото не загружаются на сервер.", theme: ["Тема", "Авто", "Светлая", "Тёмная"], join: "Войдите как хозяин, чтобы поставить готовое видео на предложение", go: "Стать хозяином" },
};
const app = document.getElementById("app"), pick = document.getElementById("lang"), $ = (id) => document.getElementById(id);
let lang = [new URLSearchParams(location.search).get("lang"), store.get("lang")].find((l) => T[l]) ?? "uz", cfg;
pick.value = lang;
pick.onchange = () => { lang = pick.value; store.set("lang", lang); draw(); };

function draw() {
  const t = T[lang];
  document.documentElement.lang = lang; $("toHost").textContent = t.host; $("here").textContent = t.here; $("foot").textContent = t.foot;
  const [theme, auto, light, dark] = t.theme; $("prefs").replaceChildren(themePicker({ theme, auto, light, dark }));
  app.replaceChildren(el("div.wrap", {},
    el("section.reelhero", {}, el("h1", {}, t.title), el("p.lead", {}, t.sub)),
    studio({ cfg, ui: lang, sample: "samarqand" }),
    el("p.small.muted.reeljoin", {}, t.join, " ", el("a", { href: "/mezbon" }, t.go))));
}
try { cfg = await api("/api/config"); demoBanner(cfg, "Namoyish sayti · Demo site · Демо-сайт"); draw(); }
catch (e) { app.replaceChildren(el("div.wrap", {}, el("div.note.bad", { role: "alert" }, e.message))); }
