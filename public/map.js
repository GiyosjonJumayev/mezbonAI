// A small map: OpenStreetMap pictures served by this site, a pin or an approximate area, zoom buttons, dragging,
// the keyboard, and a pick mode for choosing a point. No library and no third party in the visitor's browser.
import { el } from "/common.js";

const T = 256, MIN = 5, MAX = 18;
const toPx = ([lat, lng], z) => { const s = T * 2 ** z, r = (lat * Math.PI) / 180; return [((lng + 180) / 360) * s, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * s]; };
const toLatLng = ([x, y], z) => { const s = T * 2 ** z, n = Math.PI - (2 * Math.PI * y) / s; return [(180 / Math.PI) * Math.atan(Math.sinh(n)), (x / s) * 360 - 180]; };
const metresPerPx = (lat, z) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;

/**
 * markers: [{ point: [lat, lng], kind: "pin" | "area", label, href?, open?, small? }]; a pin with href is a link (open() follows it in the page).
 * Small pins are for maps of many places: mouse and touch only, so the page must list the same links in text. pick(point) makes a click place the single pin.
 * words: { map, zoomIn, zoomOut, mapOff } in the visitor's language.
 */
export function slippyMap({ center, zoom = 14, markers = [], pick, words, label, height = 300 }) {
  let z = zoom, c = toPx(center, z), errors = 0, shown = 0;
  const tiles = el("div.maptiles"), pins = el("div.mappins"), off = el("p.mapoff", { hidden: true }, words.mapOff);
  const box = el("div.map", { tabindex: "0", role: "group", "aria-label": `${words.map}: ${label}`, style: `height:${height}px` }, tiles, pins, off,
    el("div.mapzoom", {}, el("button", { type: "button", "aria-label": words.zoomIn, title: words.zoomIn, onclick: () => setZoom(z + 1) }, "+"), el("button", { type: "button", "aria-label": words.zoomOut, title: words.zoomOut, onclick: () => setZoom(z - 1) }, "−")),
    el("a.mapcredit", { href: "https://www.openstreetmap.org/copyright", target: "_blank", rel: "noopener noreferrer" }, "© OpenStreetMap"));
  if (pick) box.classList.add("pick");
  const cache = new Map();

  function draw() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w) return;
    const left = c[0] - w / 2, top = c[1] - h / 2, n = 2 ** z, want = new Set();
    for (let x = Math.floor(left / T); x <= Math.floor((left + w) / T); x++) for (let y = Math.floor(top / T); y <= Math.floor((top + h) / T); y++) {
      if (y < 0 || y >= n) continue;
      const key = `${z}/${((x % n) + n) % n}/${y}`;
      want.add(key);
      let img = cache.get(key);
      if (!img) {
        img = el("img", { src: `/tiles/${key}.png`, alt: "", draggable: "false", decoding: "async" });
        img.onload = () => { shown++; off.hidden = true; };
        img.onerror = () => { img.style.visibility = "hidden"; errors++; if (!shown && errors >= 2) off.hidden = false; };
        cache.set(key, img);
      }
      img.style.transform = `translate(${Math.round(x * T - left)}px, ${Math.round(y * T - top)}px)`;
      if (!img.isConnected) tiles.append(img);
    }
    for (const [key, img] of cache) if (!want.has(key)) { img.remove(); if (!key.startsWith(`${z}/`)) cache.delete(key); }
    pins.replaceChildren(...markers.filter((m) => m.point).map((m) => {
      const [px, py] = toPx(m.point, z), at = `translate(${Math.round(px - left)}px, ${Math.round(py - top)}px)`;
      if (m.kind === "area") { const r = Math.max(18, 1000 / metresPerPx(m.point[0], z)); return el("span.maparea", { style: `width:${r * 2}px;height:${r * 2}px;margin:${-r}px 0 0 ${-r}px;transform:${at}`, title: m.label ?? "" }); }
      if (m.href) return el(`a.mappin.go${m.small ? ".small" : ""}`, { href: m.href, style: `transform:${at}`, title: m.label ?? "", "aria-label": m.label ?? "", ...(m.small && { tabindex: "-1", "aria-hidden": "true" }), onclick: m.open && ((e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); m.open(); }) }, el("span", { "aria-hidden": "true" }));
      return el("span.mappin", { style: `transform:${at}`, title: m.label ?? "" }, el("span", { "aria-hidden": "true" }));
    }));
  }
  function setZoom(next, around) {
    next = Math.max(MIN, Math.min(MAX, next));
    if (next === z) return;
    const ll = toLatLng(around ?? c, z);
    const keep = around ? [around[0] - c[0], around[1] - c[1]] : [0, 0];
    z = next;
    const p = toPx(ll, z);
    c = [p[0] - keep[0], p[1] - keep[1]];
    draw();
  }
  // Dragging; a click without dragging picks a point.
  let drag = null;
  box.addEventListener("pointerdown", (e) => { if (e.target.closest("button, a")) return; box.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: 0 }; });
  box.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; c = [c[0] - dx, c[1] - dy]; draw(); });
  box.addEventListener("pointerup", (e) => {
    const d = drag;
    drag = null;
    if (!d || d.moved > 6 || !pick) return;
    const r = box.getBoundingClientRect(), at = [c[0] - r.width / 2 + (e.clientX - r.left), c[1] - r.height / 2 + (e.clientY - r.top)], [lat, lng] = toLatLng(at, z);
    const point = [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5];
    markers = [{ point, kind: "pin" }];
    draw();
    pick(point);
  });
  box.addEventListener("pointercancel", () => { drag = null; });
  box.addEventListener("dblclick", (e) => { const r = box.getBoundingClientRect(); setZoom(z + 1, [c[0] - r.width / 2 + (e.clientX - r.left), c[1] - r.height / 2 + (e.clientY - r.top)]); });
  box.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] }[e.key];
    if (step) { e.preventDefault(); c = [c[0] + step[0], c[1] + step[1]]; draw(); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); setZoom(z + 1); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); setZoom(z - 1); }
  });
  new ResizeObserver(draw).observe(box);
  return Object.assign(box, {
    /** Moves the pin (pick mode) or the view to a point. */
    moveTo(point, zoomTo = Math.max(z, 15)) { if (pick) markers = [{ point, kind: "pin" }]; z = Math.max(MIN, Math.min(MAX, zoomTo)); c = toPx(point, z); draw(); },
    clear() { markers = []; draw(); },
  });
}

/** Links to the phone's map apps, for a point (exact) or an address text. */
export function mapLinks(point, text, words) {
  const q = point ? point.join(",") : `${text}, Uzbekistan`;
  return el("div.row.maplinks", {}, ...[
    el("a.btn.ghost.mini", { href: `https://www.google.com/maps/${point ? `dir/?api=1&destination=${q}` : `search/?api=1&query=${encodeURIComponent(q)}`}`, target: "_blank", rel: "noopener noreferrer" }, words.directions, " · Google"),
    point && el("a.btn.ghost.mini", { href: `https://yandex.com/maps/?pt=${point[1]},${point[0]}&z=16&l=map`, target: "_blank", rel: "noopener noreferrer" }, "Yandex"),
    point && el("a.btn.ghost.mini", { href: `https://2gis.uz/geo/${point[1]},${point[0]}`, target: "_blank", rel: "noopener noreferrer" }, "2GIS")].filter(Boolean));
}
