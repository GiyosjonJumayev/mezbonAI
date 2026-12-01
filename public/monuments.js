// Schematic 3D models of the historic sites, in metres. They teach shape and proportion; they are not survey drawings.
// "then" is a reconstruction of another moment: Kalta Minor as planned, Bibi-Khanym before restoration, Registan in 1420.
import { Builder, MAT } from "/scene3d.js";

const C = { brick: "#c8a571", brickD: "#a9844f", sand: "#d8c39a", turq: "#2ea5b3", blue: "#2563ad", deep: "#173f78", white: "#ece6d6", green: "#3f8f6b", gold: "#d6a83e", dark: "#2b2118", niche: "#1d3557", marble: "#e8e2d6", stone: "#b9ad97", orange: "#d98c2b" };
const { brick: BR, tile: TL, gold: GD, stone: ST } = MAT;

/** About 1.75 m: for scale. */
function person(b, x, z) {
  b.frustum(x, 0, z, 0.17, 0.17, 0.85, 6, "#3d4f6b");
  b.frustum(x, 0.85, z, 0.24, 0.2, 0.62, 6, "#c0533a");
  b.frustum(x, 1.47, z, 0.1, 0.1, 0.12, 6, "#e0b58f");
  b.dome(x, 1.59, z, 0.12, 0.16, "#3a2a1c", 0, { n: 8, rings: 3 });
}
/** A tower of coloured tile bands, repeating the pattern up to the height. */
function tiled(b, x, y, z, r0, r1, h, pattern, n = 40) {
  const bands = [];
  for (let at = 0, i = 0; at < h; i++) { const [m, col] = pattern[i % pattern.length], to = Math.min(h, at + m); bands.push([at / h, to / h, col, TL]); at = to; if (i > 999) break; }
  b.bands(x, y, z, r0, r1, h, n, bands);
}
function minaret(b, x, z, h, { r = 2.1, lantern = true, tile = true } = {}) {
  if (tile) tiled(b, x, 0, z, r, r * 0.86, h, [[2.4, C.brick], [0.5, C.turq], [1.6, C.blue], [0.5, C.turq]], 20);
  else b.frustum(x, 0, z, r, r * 0.86, h, 20, C.brick, BR, { cap: true });
  if (!lantern) return;
  b.frustum(x, h, z, r * 0.86, r * 1.12, 1, 20, C.brickD, BR);
  b.frustum(x, h + 1, z, r * 1.05, r * 1.05, 1.6, 20, C.turq, TL);
  b.dome(x, h + 2.6, z, r * 1.05, r * 0.8, C.turq, TL, { n: 20, rings: 5 });
}
function ground(size, plaza) {
  const g = new Builder().ring(0, Math.max(400, size * 5), C.sand, 48);
  if (plaza) g.box(plaza[0], -0.05, plaza[1], plaza[2], 0.07, plaza[3], C.stone, ST);
  return g;
}

function kalon() {
  const b = new Builder();
  b.frustum(0, 0, 0, 5.1, 4.9, 1.2, 32, C.brickD, BR);
  b.bands(0, 1.2, 0, 4.5, 3.05, 35.8, 32, [[0, 0.12, C.brick, BR], [0.12, 0.14, C.brickD, BR], [0.14, 0.3, C.brick, BR], [0.3, 0.32, C.brickD, BR], [0.32, 0.5, C.brick, BR], [0.5, 0.52, C.brickD, BR], [0.52, 0.7, C.brick, BR], [0.7, 0.72, C.brickD, BR], [0.72, 0.9, C.brick, BR], [0.9, 0.94, C.blue, TL], [0.94, 1, C.brick, BR]]);
  b.frustum(0, 37, 0, 3.05, 3.75, 2.2, 32, C.brickD, BR);
  b.frustum(0, 39.2, 0, 3.45, 3.45, 4.2, 32, C.brick, BR);
  for (let i = 0; i < 16; i++) b.at({ ry: i * 22.5 }, () => b.arch(0, 39.8, 3.38, 0.9, 2.8, C.dark));
  b.frustum(0, 43.4, 0, 3.6, 3.6, 0.5, 32, C.brickD, BR);
  b.dome(0, 43.9, 0, 2.4, 1.6, C.brick, BR, { n: 24, rings: 6 });
  b.frustum(0, 45.5, 0, 0.25, 0.05, 1, 8, C.gold, GD);
  person(b, 7, 4);
  return { model: b, ground: ground(46, [0, 0, 26, 26]) };
}

function somoniylar() {
  const b = new Builder();
  b.box(0, 0, 0, 10.8, 9.5, 10.8, C.brick, BR);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.frustum(x * 5.4, 0, z * 5.4, 0.78, 0.72, 9.5, 14, C.brick, BR);
  for (let k = 0; k < 4; k++) b.at({ ry: k * 90 }, () => { b.box(0, 0, 5.55, 4.6, 7.6, 0.3, C.brick, BR); b.arch(0, 0, 5.7, 3.1, 6.4, C.dark, C.brickD, 0, BR); b.arcade(0, 9.7, 5.31, 10, 0.5, 1.0, 0.48, C.dark); });
  b.box(0, 9.5, 0, 10.6, 1.4, 10.6, C.brick, BR);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.dome(x * 4.6, 10.9, z * 4.6, 0.9, 0.9, C.brick, BR, { n: 12, rings: 4 });
  b.frustum(0, 10.9, 0, 5, 5, 0.5, 36, C.brick, BR);
  b.dome(0, 11.4, 0, 4.9, 3.6, C.brick, BR, { n: 40, rings: 10 });
  person(b, 7.5, 7);
  return { model: b, ground: ground(15, [0, 0, 22, 22]) };
}

function chorminor() {
  const b = new Builder();
  b.box(0, 0, 0, 9, 8.5, 9, C.brick, BR);
  b.box(0, 0, 4.65, 5, 7.5, 0.3, C.brick, BR);
  b.arch(0, 0, 4.82, 3, 5.6, C.dark, C.turq);
  b.at({ ry: 180 }, () => b.arch(0, 0, 4.52, 2.4, 4.6, C.dark, C.brickD, 0, BR));
  b.frustum(0, 8.5, 0, 3.2, 3.2, 1, 24, C.brick, BR);
  b.dome(0, 9.5, 0, 3.2, 2.4, C.brick, BR, { n: 24, rings: 7 });
  // Four towers, each decorated a little differently.
  const looks = [[C.turq, C.white], [C.blue, C.turq], [C.white, C.blue], [C.turq, C.green]];
  [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([x, z], i) => {
    const [a, c] = looks[i], px = x * 4.6, pz = z * 4.6;
    b.bands(px, 0, pz, 1.75, 1.6, 12.5, 20, [[0, 0.45, C.brick, BR], [0.45, 0.5, a, TL], [0.5, 0.7, C.brick, BR], [0.7, 0.76, c, TL], [0.76, 0.86, C.brick, BR], [0.86, 0.92, a, TL], [0.92, 1, C.brick, BR]]);
    b.frustum(px, 12.5, pz, 1.6, 1.85, 0.6, 20, C.brickD, BR);
    b.frustum(px, 13.1, pz, 1.5, 1.5, 0.9, 20, c, TL);
    b.dome(px, 14, pz, 1.55, 1.9, C.turq, TL, { n: 20, rings: 6, tip: 0.1 });
  });
  b.box(0, 0, 12, 7, 0.35, 4.5, C.stone, ST);
  b.box(0, 0.05, 12, 6.2, 0.32, 3.7, "#3a7fa8", TL);
  person(b, 4.5, 9);
  return { model: b, ground: ground(16, [0, 4, 24, 30]) };
}

function kaltaminor(v) {
  const b = new Builder(), pattern = [[1.8, C.turq], [0.3, C.white], [1.1, C.blue], [0.3, C.white], [0.55, C.green]];
  b.frustum(0, 0, 0, 7.4, 7.3, 1.4, 40, C.brick, BR);
  if (v === "then") {
    tiled(b, 0, 1.4, 0, 7.1, 3.7, 64.6, pattern);
    b.frustum(0, 66, 0, 3.7, 4.3, 2, 40, C.white, TL);
    b.frustum(0, 68, 0, 3.9, 3.9, 3.4, 40, C.turq, TL);
    for (let i = 0; i < 12; i++) b.at({ ry: i * 30 }, () => b.arch(0, 68.4, 3.85, 1.1, 2.6, C.dark));
    b.dome(0, 71.4, 0, 3.1, 2.4, C.turq, TL, { n: 32, rings: 7 });
    b.frustum(0, 73.8, 0, 0.3, 0.05, 1.4, 8, C.gold, GD);
  } else {
    tiled(b, 0, 1.4, 0, 7.1, 6.25, 27.6, pattern);
    b.frustum(0, 29, 0, 6.3, 6.3, 0.45, 40, C.white, TL);
  }
  // The Muhammad Amin Khan Madrasa beside it.
  b.box(28, 0, -8, 32, 8, 24, C.brick, BR);
  b.box(28, 0, 4.6, 11, 15, 1.2, C.brick, BR);
  b.arch(28, 0, 5.2, 6, 11, C.niche, C.turq);
  for (const x of [12, 44]) b.frustum(x, 0, 4, 0.9, 0.8, 10, 12, C.brick, BR);
  for (const y of [0.8, 4.4]) { b.arcade(17.6, y, 4.02, 3, 2, 3, 0.9, C.dark, C.turq); b.arcade(38.4, y, 4.02, 3, 2, 3, 0.9, C.dark, C.turq); }
  person(b, -10, 6);
  return { model: b, ground: ground(v === "then" ? 75 : 45, [10, 0, 70, 40]) };
}

function guramir() {
  const b = new Builder();
  b.frustum(0, 0, 0, 9.2, 9.2, 12, 8, C.brick, BR, { turn: Math.PI / 8 });
  for (let k = 0; k < 8; k++) b.at({ ry: k * 45 }, () => b.arch(0, 1, 9.2 * Math.cos(Math.PI / 8), 3.8, 9.5, C.niche, C.turq));
  b.bands(0, 12, 0, 6.4, 6.4, 10, 48, [[0, 0.12, C.deep, TL], [0.12, 0.88, C.blue, TL], [0.88, 1, C.deep, TL]]);
  const letters = [6.6, 3.2, 6.6, 4.6, 6.6, 2.4];
  for (let i = 0; i < 30; i++) b.at({ ry: i * 12 }, () => b.box(0, 13.2, 6.42, 0.8, letters[i % letters.length], 0.12, C.white, TL));
  b.dome(0, 22, 0, 6.6, 10.5, C.turq, TL, { n: 128, rings: 14, bulge: 0.24, ribs: 64, tip: 0.12 });
  b.frustum(0, 33.6, 0, 0.35, 0.08, 2.2, 8, C.gold, GD);
  // The entrance portal of the ensemble, and the walls that join it.
  b.box(0, 0, 28, 16, 18, 3, C.brick, BR);
  b.arch(0, 0, 29.5, 8, 13.5, C.niche, C.turq);
  b.box(0, 15.2, 29.6, 14, 2.2, 0.1, C.blue, TL);
  for (const x of [-9, 9]) b.box(x, 0, 19, 2, 5, 15, C.brick, BR);
  person(b, 4, 33);
  return { model: b, ground: ground(40, [0, 12, 40, 50]) };
}

function bibixonim(v) {
  const b = new Builder(), ruin = v === "then";
  // Main sanctuary.
  if (ruin) { for (const x of [-12.5, 12.5]) b.box(x, 0, -40, 7, 34, 8, C.brick, BR); b.box(0, 0, -40, 18, 8, 8, C.brickD, BR); }
  else { b.box(0, 0, -40, 32, 38, 8, C.brick, BR); b.arch(0, 0, -35.9, 17, 30, C.niche, C.turq); }
  b.box(0, 0, -58, 30, 24, 28, C.brick, BR);
  b.bands(0, 24, -58, 11, 11, 6, 48, [[0, 0.2, C.deep, TL], [0.2, 0.8, C.turq, TL], [0.8, 1, C.deep, TL]]);
  b.dome(0, 30, -58, 12, 12, C.turq, TL, { n: 64, rings: 12, tip: 0.08, gap: ruin ? [0.45, 0.9, 2] : null });
  for (const x of [-16, 16]) ruin ? b.frustum(x, 0, -40, 1.8, 1.7, x < 0 ? 22 : 14, 16, C.brick, BR) : minaret(b, x, -40, 44, { r: 1.8 });
  // Courtyard walls with galleries, side mosques, corner minarets.
  for (const s of [-1, 1]) {
    b.box(s * 34, 0, 0, 6, ruin ? 6 : 10, 72, C.brick, BR);
    b.at({ x: s * 31, ry: -s * 90 }, () => { b.arcade(-20, 0.5, 0.02, 5, 3, 6.5, 1.4, C.dark); b.arcade(20, 0.5, 0.02, 5, 3, 6.5, 1.4, C.dark); b.box(0, 0, 0, 14, ruin ? 14 : 20, 2, C.brick, BR); if (!ruin) b.arch(0, 0, 1.05, 7, 14, C.niche, C.turq); });
    b.box(s * 37, 0, 0, 14, 16, 16, C.brick, BR);
    b.frustum(s * 37, 16, 0, 5.5, 5.5, 3, 32, C.deep, TL);
    b.dome(s * 37, 19, 0, 6.2, 7, C.turq, TL, { n: 64, rings: 10, ribs: 32, bulge: 0.12, gap: ruin ? [0.1, 0.6, 1] : null });
    for (const z of [-36, 36]) ruin ? b.frustum(s * 34, 0, z, 2.6, 2.4, 9 + (z > 0 ? 3 : 0), 16, C.brick, BR) : minaret(b, s * 34, z, 30, { r: 2.6, tile: false });
  }
  for (const s of [-1, 1]) b.box(s * 21, 0, 36, 20, ruin ? 7 : 10, 6, C.brick, BR);
  // Entrance portal.
  if (ruin) { for (const x of [-11.5, 11.5]) b.box(x, 0, 40, 7, 26, 7, C.brick, BR); }
  else { b.box(0, 0, 40, 30, 35, 7, C.brick, BR); b.arch(0, 0, 43.55, 15, 26, C.niche, C.turq); }
  for (const x of [-16, 16]) ruin ? b.frustum(x, 0, 40, 2.2, 2.1, x < 0 ? 26 : 11, 16, C.brick, BR) : minaret(b, x, 40, 46, { r: 2.2 });
  b.box(0, 0, 0, 4, 2.2, 3, C.marble, 0);
  person(b, 6, 50);
  return { model: b, ground: ground(110, [0, 0, 62, 70]) };
}

/** A madrasa facing +z, its facade on z = 0. */
function madrasa(b, { w, d, h, pw, ph, mh, domes = [], lions = false, twoRows = true, guldasta = false, color = C.blue }) {
  b.box(0, 0, -d / 2, w, h, d, C.brick, BR);
  b.box(0, 0, 0.5, pw, ph, 3, color, TL);
  b.arch(0, 0, 2.05, pw * 0.52, ph * 0.72, C.niche, C.turq);
  b.box(0, ph - 3.2, 2.06, pw * 0.9, 2.2, 0.08, C.white, TL);
  if (lions) for (const s of [-1, 1]) b.box(s * pw * 0.34, ph * 0.76, 2.07, pw * 0.2, ph * 0.08, 0.08, C.orange, TL);
  const side = (w - pw) / 2, cx = pw / 2 + side / 2, n = Math.max(2, Math.floor(side / 5.2));
  for (const s of [-1, 1]) {
    b.box(s * cx, 0, 0.02, side, h, 0.1, color, TL);
    b.arcade(s * cx, 0.6, 0.1, n, 3, twoRows ? 4.6 : 8, 2.2, C.niche, C.turq);
    if (twoRows) b.arcade(s * cx, 6, 0.1, n, 3, 4.6, 2.2, C.niche, C.turq);
  }
  if (mh) for (const s of [-1, 1]) minaret(b, s * (w / 2), 0, mh, { r: 2.2 });
  if (guldasta) for (const s of [-1, 1]) { b.frustum(s * (w / 2), 0, 0, 1.6, 1.4, h + 3, 16, C.brick, BR); b.dome(s * (w / 2), h + 3, 0, 1.5, 1.4, C.turq, TL, { n: 16, rings: 4 }); }
  for (const [x, z, r, ribs] of domes) {
    b.frustum(x, h, z, r * 0.92, r * 0.92, r * 0.8, 40, C.deep, TL);
    b.dome(x, h + r * 0.8, z, r, r * 1.1, C.turq, TL, { n: ribs ? 96 : 48, rings: 10, ribs, bulge: ribs ? 0.16 : 0, tip: 0.1 });
  }
}
function registon(v) {
  const b = new Builder();
  b.at({ x: -45, ry: 90 }, () => madrasa(b, { w: 56, d: 50, h: 12, pw: 22, ph: 34, mh: 33 }));
  if (v !== "then") {
    b.at({ x: 45, ry: -90 }, () => madrasa(b, { w: 56, d: 50, h: 12, pw: 22, ph: 32, mh: 31, lions: true, domes: [[-17, -8, 5.5, 32], [17, -8, 5.5, 32]] }));
    b.at({ z: -45 }, () => madrasa(b, { w: 76, d: 66, h: 11, pw: 20, ph: 26, mh: 0, guldasta: true, domes: [[-24, -20, 8.5, 0]], color: C.deep }));
  }
  person(b, -38, 6);
  return { model: b, ground: ground(190, [0, -2, 92, 90]) };
}

const MODELS = { kalon, somoniylar, chorminor, kaltaminor, guramir, bibixonim, registon };
export const hasModel = (id) => Object.hasOwn(MODELS, id);
export const buildModel = (id, variant = "now") => MODELS[id](variant);
