// Draws a promo video one moment at a time. The same function feeds the live preview and the finished file, so what the
// provider sees is what they get. The picture language is local: each scene opens through a peshtoq, the pointed portal
// of Samarkand, Bukhara and Khiva, and the colours and patterns are those of suzani, ikat and glazed tile.
import { art } from "/art.js";
import { BEAT } from "/promomusic.js";

export const FPS = 30;
export const FORMATS = { reel: [9, 16], square: [1, 1], wide: [16, 9] };
export const STYLES = {
  suzani: { bg: "#0b1d33", ink: "#ffffff", soft: "#c9dce4", accent: "#f0b440", on: "#0b1d33", art: ["promo-3", "embroidery"] },
  ikat: { bg: "#5e1230", ink: "#fff6ea", soft: "#f3d9c8", accent: "#f4c453", on: "#3d0a1f", art: ["promo-1", "ikat"] },
  koshin: { bg: "#0a4e5c", ink: "#ffffff", soft: "#cfe9ea", accent: "#7fe0d4", on: "#06323b", art: ["promo-2", "pottery"] },
  oq: { bg: "#f4f7f8", ink: "#0c1f33", soft: "#4a6074", accent: "#1746a2", on: "#ffffff", art: ["promo-5", "wood"] },
};
const TURN = 0.75; // how long a portal takes to open
const HOOK = BEAT * 5, EACH = BEAT * 4, END = BEAT * 6;

/** Width and height in even pixels: 720 or 1080 on the short side. */
export function sizeOf(format, short) {
  const [a, b] = FORMATS[format], k = short / Math.min(a, b);
  return { w: Math.round((a * k) / 2) * 2, h: Math.round((b * k) / 2) * 2 };
}
/** The scenes for a number of photos, and how long it all lasts. */
export function plan(photos) {
  const scenes = [{ type: "hook", photo: 0, at: 0 }];
  for (let i = 1; i < photos; i++) scenes.push({ type: "photo", photo: i, at: HOOK + (i - 1) * EACH });
  const at = HOOK + Math.max(0, photos - 1) * EACH;
  scenes.push({ type: "end", photo: 0, at });
  return { scenes, seconds: at + END };
}

const clamp = (x) => Math.min(1, Math.max(0, x)), out = (x) => 1 - (1 - clamp(x)) ** 3, inout = (x) => { const t = clamp(x); return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
const FACE = { zh: '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC"', ja: '"Yu Gothic UI", "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP"', ko: '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR"', ar: '"Segoe UI", "Geeza Pro", "Noto Sans Arabic", Tahoma' };
const font = (lang, weight, size) => `${weight} ${size}px ${FACE[lang] ?? "Onest"}, Onest, "Segoe UI", system-ui, sans-serif`;
/** The web font must be there before the first frame; a canvas does not wait for it. */
export const ready = (words) => Promise.all([500, 700, 780].map((w) => document.fonts.load(`${w} 40px Onest`, words || "Aa").catch(() => {})));

/** A pattern of art.js as something a canvas can draw. */
const patterns = new Map();
export function pattern(style) {
  if (!patterns.has(style)) patterns.set(style, (async () => {
    const svg = art(...STYLES[style].art);
    svg.setAttribute("width", "1280"); svg.setAttribute("height", "960");
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await img.decode();
    const c = document.createElement("canvas"); c.width = 1280; c.height = 960; c.getContext("2d").drawImage(img, 0, 0, 1280, 960);
    return c;
  })());
  return patterns.get(style);
}

/** The portal: upright sides and a pointed arch. The point `y` is its middle. */
function portal(ctx, x, y, w, h) {
  const top = y - h / 2, spring = top + Math.min(h * 0.4, w * 0.62), l = x - w / 2, r = x + w / 2;
  ctx.beginPath();
  ctx.moveTo(l, y + h / 2); ctx.lineTo(l, spring);
  ctx.bezierCurveTo(l, spring - (spring - top) * 0.52, x - w * 0.2, top + (spring - top) * 0.16, x, top);
  ctx.bezierCurveTo(x + w * 0.2, top + (spring - top) * 0.16, r, spring - (spring - top) * 0.52, r, spring);
  ctx.lineTo(r, y + h / 2); ctx.closePath();
}
/** A photo that fills a box around the point the provider chose, moving slowly closer. */
function cover(ctx, p, x, y, w, h, k, drift) {
  const s = Math.max(w / p.w, h / p.h) * k, dw = p.w * s, dh = p.h * s, fx = clamp(p.fx + drift * 0.04), fy = p.fy;
  ctx.drawImage(p.img, x - clamp((dw * fx - w / 2) / Math.max(1, dw - w)) * (dw - w), y - clamp((dh * fy - h / 2) / Math.max(1, dh - h)) * (dh - h), dw, dh);
}

const words = (text, lang) => {
  if (["zh", "ja"].includes(lang) && Intl.Segmenter) return [...new Intl.Segmenter(lang, { granularity: "word" }).segment(text)].map((s) => s.segment);
  return text.split(/(?<=\s)/);
};
/** Words into lines no wider than `max`, as even in length as they go: no single word left alone. */
function wrap(ctx, text, lang, max) {
  const ws = words(text, lang), fit = (m) => { const ls = [""]; for (const w of ws) { const t = ls.at(-1) + w; if (ls.at(-1) && ctx.measureText(t.trimEnd()).width > m) ls.push(w); else ls[ls.length - 1] = t; } return ls.map((l) => l.trim()).filter(Boolean); };
  const best = fit(max); let lo = max * 0.45, hi = max;
  if (best.length > 1) for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2, ls = fit(mid); if (ls.length > best.length || ls.some((l) => ctx.measureText(l).width > mid + 1)) lo = mid; else hi = mid; }
  return best.length > 1 ? fit(hi) : best;
}
/**
 * Text that rises line by line from behind an edge. `align`: "start" follows the reading direction. Grows upward from `bottom`
 * or downward from `top`. Returns its height.
 */
function say(ctx, text, o) {
  if (!text) return 0;
  const rtl = o.lang === "ar"; let size = o.size, lines;
  ctx.save();
  ctx.direction = rtl ? "rtl" : "ltr";
  for (;; size *= 0.93) {
    ctx.font = font(o.lang, o.weight ?? 780, size);
    if ("letterSpacing" in ctx) ctx.letterSpacing = ["zh", "ja", "ko", "ar"].includes(o.lang) ? "0px" : `${(-size * (o.weight ?? 780 > 600 ? 0.022 : 0)).toFixed(2)}px`;
    lines = wrap(ctx, text, o.lang, o.max);
    if (size < o.size * 0.45 || (lines.length <= (o.rows ?? 3) && lines.every((l) => ctx.measureText(l).width <= o.max))) break;
  }
  const lead = size * (["zh", "ja", "ko", "ar"].includes(o.lang) ? 1.32 : 1.12), high = lead * lines.length, y0 = o.bottom != null ? o.bottom - high : o.middle != null ? o.middle - high / 2 : o.top;
  ctx.textAlign = o.align === "center" ? "center" : rtl ? "right" : "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = o.color;
  if (o.shadow) { ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = size * 0.35; }
  const x = o.align === "center" ? o.x : rtl ? o.x + o.max : o.x;
  lines.forEach((line, i) => {
    const k = out((o.t - (o.delay ?? 0) - i * 0.11) / 0.6);
    if (k <= 0) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(o.x - (o.align === "center" ? o.max : o.max * 0.1), y0 + i * lead - size * 0.12, o.max * 2.2, lead + size * 0.26); ctx.clip();
    ctx.globalAlpha *= clamp(k * 1.6);
    ctx.fillText(line, x, y0 + i * lead + lead * 0.5 + size * 0.35 + (1 - k) * lead);
    ctx.restore();
  });
  ctx.restore();
  return high;
}

const shade = (ctx, w, h, from, to, colour, strength) => { const g = ctx.createLinearGradient(0, from, 0, to); g.addColorStop(0, `${colour}00`); g.addColorStop(1, `${colour}${Math.round(strength * 255).toString(16).padStart(2, "0")}`); ctx.fillStyle = g; ctx.fillRect(0, Math.min(from, to), w, Math.abs(to - from) + h); };
/** Pattern seen faintly across a plain ground. */
function ground(ctx, kit, w, h, t, strength = 0.16) {
  const s = STYLES[kit.style]; ctx.fillStyle = s.bg; ctx.fillRect(0, 0, w, h);
  const k = Math.max(w / 1280, h / 960) * 1.12; ctx.save(); ctx.globalAlpha = strength; ctx.drawImage(kit.pattern, (w - 1280 * k) / 2 - t * w * 0.006, (h - 960 * k) / 2, 1280 * k, 960 * k); ctx.restore();
}
/** A photo behind a portal with a band of pattern around it. */
function framed(ctx, kit, p, x, y, w, h, t, band) {
  const s = STYLES[kit.style], rise = out(t / 0.8);
  ctx.save(); ctx.translate(0, (1 - rise) * h * 0.05);
  ctx.save(); portal(ctx, x, y, w + band * 2, h + band * 2); ctx.clip(); const k = Math.max((w + band * 2) / 1280, (h + band * 2) / 960); ctx.drawImage(kit.pattern, x - 640 * k, y - 480 * k, 1280 * k, 960 * k); ctx.restore();
  ctx.save(); portal(ctx, x, y, w + band * 0.36, h + band * 0.36); ctx.fillStyle = s.accent; ctx.fill(); ctx.restore();
  ctx.save(); portal(ctx, x, y, w, h); ctx.clip(); ctx.fillStyle = s.bg; ctx.fillRect(x - w, y - h, w * 2, h * 2); cover(ctx, p, x - w / 2, y - h / 2, w, h, 1.04 + t * 0.022, t / 3 - 0.5); ctx.restore();
  ctx.restore();
}

function scene(ctx, W, H, sc, t, kit, lang) {
  const s = STYLES[kit.style], words = kit.texts[lang] ?? {}, p = kit.photos[sc.photo], wide = W > H * 1.2, u = Math.min(W, H), m = u * 0.075, n = sc.photo;
  if (sc.type === "hook") {
    cover(ctx, p, 0, 0, W, H, 1.05 + t * 0.028, t / 4 - 0.5);
    shade(ctx, W, H, H * (wide ? 0.25 : 0.38), H * 0.94, "#06101d", 0.86);
    const max = wide ? W * 0.62 : W - m * 2, base = H * (wide ? 0.86 : 0.8);
    const high = say(ctx, words.hook, { lang, t, delay: 0.25, x: m, bottom: base, max, size: u * 0.135, rows: 3, color: "#ffffff", shadow: true });
    say(ctx, kit.name, { lang: "en", t, delay: 0.15, x: lang === "ar" ? W - m - max : m, bottom: base - high - u * 0.028, max, size: u * 0.048, weight: 600, rows: 1, color: s.accent === "#1746a2" ? "#ffffff" : s.accent, shadow: true });
  } else if (sc.type === "photo") {
    const line = words.lines?.[n - 1];
    if (n % 2 || !line) { // a photo on the whole screen, its words below
      cover(ctx, p, 0, 0, W, H, 1.12 - t * 0.03, 0.5 - t / 3);
      if (line) { shade(ctx, W, H, H * 0.5, H * 0.95, "#06101d", 0.8); say(ctx, line, { lang, t, delay: 0.4, x: m, bottom: H * (wide ? 0.88 : 0.82), max: wide ? W * 0.6 : W - m * 2, size: u * 0.088, rows: 3, color: "#ffffff", shadow: true, weight: 740 }); }
    } else {
      ground(ctx, kit, W, H, t);
      if (wide) { const h = H * 0.8; framed(ctx, kit, p, W * 0.73, H * 0.5, h * 0.78, h, t, u * 0.03); say(ctx, line, { lang, t, delay: 0.4, x: m * 1.6, middle: H * 0.5, max: W * 0.4, size: u * 0.1, rows: 4, color: s.ink, weight: 740 }); }
      else { const h = H * (H > W * 1.2 ? 0.54 : 0.62), w = Math.min(W * 0.76, h * 0.8); framed(ctx, kit, p, W / 2, H * (H > W * 1.2 ? 0.4 : 0.385), w, h, t, u * 0.034); say(ctx, line, { lang, t, delay: 0.4, align: "center", x: W / 2, top: H * (H > W * 1.2 ? 0.715 : 0.775), max: W - m * 2, size: u * (H > W * 1.2 ? 0.085 : 0.068), rows: H > W * 1.2 ? 3 : 2, color: s.ink, weight: 740 }); }
    }
  } else end(ctx, W, H, t, kit, lang, { s, words, p, wide, u, m });
}
function end(ctx, W, H, t, kit, lang, { s, words, p, wide, u, m }) {
  ground(ctx, kit, W, H, t, 0.2);
  const tall = H > W * 1.2, cx = wide ? W * 0.68 : W / 2, max = wide ? W * 0.5 : W - m * 2;
  if (wide) framed(ctx, kit, p, W * 0.22, H * 0.5, H * 0.56, H * 0.74, t, u * 0.026); else framed(ctx, kit, p, W / 2, H * (tall ? 0.27 : 0.24), W * (tall ? 0.46 : 0.3), H * (tall ? 0.32 : 0.34), t, u * 0.024);
  let y = H * (wide ? 0.2 : tall ? 0.485 : 0.46);
  const line = (text, o) => { const h = say(ctx, text, { align: "center", x: cx, top: y, max, t, lang, ...o }); y += h + (h ? u * (o.gap ?? 0.02) : 0); };
  line(kit.name, { lang: "en", size: u * 0.092, rows: 2, color: s.ink, delay: 0.2, gap: 0.012 });
  line([kit.city[lang], kit.country[lang]].filter(Boolean).join(lang === "ar" ? "، " : ["zh", "ja"].includes(lang) ? "，" : ", "), { size: u * 0.046, weight: 500, rows: 1, color: s.soft, delay: 0.35, gap: 0.045 });
  if (words.cta) { // the invitation, on a plate of the accent colour
    const k = out((t - 0.55) / 0.5); ctx.save(); ctx.font = font(lang, 700, u * 0.054); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    let size = u * 0.054; while (ctx.measureText(words.cta).width > max - u * 0.14 && size > 8) { size *= 0.94; ctx.font = font(lang, 700, size); }
    const bw = ctx.measureText(words.cta).width + u * 0.13, bh = u * 0.125; ctx.globalAlpha = k; ctx.translate(cx, y + bh / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k);
    ctx.fillStyle = s.accent; ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fill();
    ctx.fillStyle = s.on; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.direction = lang === "ar" ? "rtl" : "ltr"; ctx.fillText(words.cta, 0, size * 0.35); ctx.restore(); y += bh + u * 0.04;
  }
  if (kit.qr) { const q = u * (tall ? 0.2 : 0.17), k = out((t - 0.7) / 0.5); ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.roundRect(cx - q / 2, y, q, q, q * 0.08); ctx.fill(); ctx.drawImage(kit.qr, cx - q * 0.45, y + q * 0.05, q * 0.9, q * 0.9); ctx.restore(); y += q + u * 0.025; }
  if (kit.contact) line(kit.contact, { lang: "en", size: u * 0.042, weight: 600, rows: 2, color: s.ink, delay: 0.75 });
  if (kit.credits) say(ctx, kit.credits, { lang: "en", align: "center", x: W / 2, bottom: H * (tall ? 0.965 : 0.985), max: W - m, t, size: u * 0.021, weight: 450, rows: 4, color: s.soft, delay: 0.6 });
}

/** One moment of the video on a canvas. */
export function paint(ctx, W, H, t, kit, lang) {
  const { scenes } = kit.plan, i = Math.max(0, scenes.findLastIndex((x) => x.at <= t)), sc = scenes[i], since = t - sc.at;
  ctx.save(); ctx.imageSmoothingQuality = "high";
  if (i && since < TURN) {
    scene(ctx, W, H, scenes[i - 1], t - scenes[i - 1].at, kit, lang);
    const k = inout(since / TURN), w = W * 0.04 + k * (W * 2.7), h = w * Math.max(1.45, (H / W) * 1.5), cy = H * 0.5 - k * H * 0.12;
    const rim = Math.min(W, H) * 0.022 * (1 - k * 0.4);
    portal(ctx, W / 2, cy, w + rim * 2, h + rim * 2); ctx.fillStyle = STYLES[kit.style].accent; ctx.fill();
    portal(ctx, W / 2, cy, w, h); ctx.clip();
  }
  scene(ctx, W, H, sc, since, kit, lang);
  ctx.restore();
}
