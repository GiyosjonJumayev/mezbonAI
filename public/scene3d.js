// A small WebGL renderer for schematic monument models: flat-shaded geometry, brick and tile patterns drawn
// in the shader, an orbit camera with smooth flights between tour stops, and AR (WebXR, or the camera with the gyroscope).
// No library: the page's Content-Security-Policy allows scripts from this site only.

// ---- geometry -------------------------------------------------------------------------------
export const MAT = { plain: 0, brick: 1, tile: 2, gold: 3, stone: 4 };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Collects triangles. Every vertex: position, normal, colour, material. Transforms: turn about y, move, scale. */
export class Builder {
  constructor() { this.data = []; this.t = { ry: 0, s: 1, o: [0, 0, 0] }; this.min = [Infinity, Infinity, Infinity]; this.max = [-Infinity, -Infinity, -Infinity]; }
  apply([x, y, z], t = this.t) {
    const c = Math.cos(t.ry), s = Math.sin(t.ry);
    return [t.o[0] + t.s * (c * x + s * z), t.o[1] + t.s * y, t.o[2] + t.s * (-s * x + c * z)];
  }
  /** Runs fn with a transform relative to the current one. */
  at({ x = 0, y = 0, z = 0, ry = 0, s = 1 }, fn) {
    const prev = this.t;
    this.t = { ry: prev.ry + (ry * Math.PI) / 180, s: prev.s * s, o: this.apply([x, y, z]) };
    try { fn(this); } finally { this.t = prev; }
    return this;
  }
  tri(a, b, c, col, m = 0) {
    const [p, q, r] = [a, b, c].map((v) => this.apply(v)), color = typeof col === "string" ? rgb(col) : col;
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n);
    if (len < 1e-9) return;
    n = n.map((x) => x / len);
    for (const w of [p, q, r]) {
      this.data.push(...w, ...n, ...color, m);
      for (let i = 0; i < 3; i++) { this.min[i] = Math.min(this.min[i], w[i]); this.max[i] = Math.max(this.max[i], w[i]); }
    }
  }
  quad(a, b, c, d, col, m) { this.tri(a, b, c, col, m); this.tri(a, c, d, col, m); }
  /** An axis-aligned box standing on y. */
  box(x, y, z, w, h, d, col, m = 0, { top = true, bottom = false } = {}) {
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, m);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, m);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, m);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, m);
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, m);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, m);
    return this;
  }
  /** A truncated cone (n sides) standing on y; r1 = 0 makes a cone. */
  frustum(x, y, z, r0, r1, h, n, col, m = 0, { cap = true, turn = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2, b = turn + ((i + 1) / n) * Math.PI * 2;
      const P = (r, ang, yy) => [x + r * Math.sin(ang), yy, z + r * Math.cos(ang)];
      this.quad(P(r0, a, y), P(r0, b, y), P(r1, b, y + h), P(r1, a, y + h), col, m);
      if (cap && r1 > 0) this.tri([x, y + h, z], P(r1, a, y + h), P(r1, b, y + h), col, m);
    }
    return this;
  }
  /** A tapering tower in coloured bands: bands = [[from 0..1, to 0..1, colour, material], …]. */
  bands(x, y, z, r0, r1, h, n, bands, opts) {
    for (const [f, t, col, m] of bands) this.frustum(x, y + f * h, z, r0 + (r1 - r0) * f, r0 + (r1 - r0) * t, (t - f) * h, n, col, m, { cap: false, ...opts });
    return this;
  }
  /** A dome on y. bulge swells it like Gur-e-Amir's, ribs make a melon, gap removes a slice (a fallen dome). */
  dome(x, y, z, r, h, col, m = 0, { n = 32, rings = 10, bulge = 0, ribs = 0, gap = null, tip = 0 } = {}) {
    const P = (i, j) => {
      const phi = (j / rings) * (Math.PI / 2), th = (i / n) * Math.PI * 2;
      const rib = ribs ? 1 + 0.035 * Math.abs(Math.cos((ribs * th) / 2)) : 1;
      const rr = r * (Math.cos(phi) + bulge * Math.sin(2 * phi)) * rib;
      return [x + rr * Math.sin(th), y + h * Math.sin(phi) + tip * Math.pow(j / rings, 6) * h, z + rr * Math.cos(th)];
    };
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) {
      if (gap && j >= gap[2] && i / n >= gap[0] && i / n < gap[1]) continue;
      if (j === rings - 1) this.tri(P(i, j), P(i + 1, j), P(i, rings), col, m);
      else this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col, m);
    }
    return this;
  }
  /** A pointed (two-centred) arch on the plane z = z, facing +z: a dark opening, with an optional frame. */
  arch(x, y, z, w, h, col = "#2b2118", frame = null, m = 0, fm = MAT.tile) {
    const shape = (w, h, dz, c, mm) => {
      const e = 0.18 * w, R = w / 2 + e, end = Math.acos(e / R), apex = R * Math.sin(end), spring = Math.max(0, h - apex * 0.9), k = (h - spring) / apex;
      const pts = [[x - w / 2, y], [x + w / 2, y]];
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * end; pts.push([x - e + R * Math.cos(a), y + spring + R * Math.sin(a) * k]); }
      for (let i = 8; i >= 0; i--) { const a = (i / 8) * end; pts.push([x + e - R * Math.cos(a), y + spring + R * Math.sin(a) * k]); }
      const c0 = [x, y + h * 0.4, z + dz];
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; this.tri(c0, [p[0], p[1], z + dz], [q[0], q[1], z + dz], c, mm); }
    };
    if (frame) shape(w + Math.min(w, h) * 0.18, h + Math.min(w, h) * 0.12, 0.03, frame, fm);
    shape(w, h, 0.06, col, m);
    return this;
  }
  /** A row of arches along x, centred on x. */
  arcade(x, y, z, count, w, h, gapX, col, frame, fm) {
    const step = w + gapX, x0 = x - ((count - 1) * step) / 2;
    for (let i = 0; i < count; i++) this.arch(x0 + i * step, y, z, w, h, col, frame, 0, fm);
    return this;
  }
  /** A flat ring on the ground: used for the AR target. */
  ring(r0, r1, col, n = 40) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, P = (r, t) => [r * Math.sin(t), 0, r * Math.cos(t)];
      this.quad(P(r0, a), P(r0, b), P(r1, b), P(r1, a), col, 0);
    }
    return this;
  }
  get bounds() { return { min: this.min, max: this.max, height: this.max[1], size: Math.max(this.max[0] - this.min[0], this.max[2] - this.min[2], this.max[1]) }; }
}

// ---- matrices (column-major, as WebGL wants) -------------------------------------------------
const perspective = (fov, aspect, near, far) => { const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far); return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]; };
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function lookAt(eye, at) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
const modelMatrix = (s, [x, y, z], ry = 0) => { const c = Math.cos(ry) * s, n = Math.sin(ry) * s; return [c, 0, -n, 0, 0, s, 0, 0, n, 0, c, 0, x, y, z, 1]; };

// ---- shaders ----------------------------------------------------------------------------------
const VS = `attribute vec3 p; attribute vec3 n; attribute vec3 c; attribute float m;
uniform mat4 vp; uniform mat4 model; uniform mat3 nm;
varying vec3 vo; varying vec3 vw; varying vec3 vn; varying vec3 vc; varying float vm;
void main() { vec4 w = model * vec4(p, 1.0); vo = p; vw = w.xyz; vn = nm * n; vc = c; vm = m; gl_Position = vp * w; }`;
const FS = `precision mediump float;
varying vec3 vo; varying vec3 vw; varying vec3 vn; varying vec3 vc; varying float vm;
uniform vec3 sun; uniform vec3 sunc; uniform vec3 sky; uniform vec3 ground; uniform vec3 eye; uniform vec3 fogc; uniform float fogd; uniform float detail; uniform float flood; uniform float top;
float hash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 n = normalize(gl_FrontFacing ? vn : -vn);
  vec3 col = vc;
  float u = abs(n.x) > abs(n.z) ? vo.z : vo.x;
  if (abs(n.y) > 0.8) u = vo.x;
  float v = abs(n.y) > 0.8 ? vo.z : vo.y;
  float shine = 0.0;
  if (vm > 0.5 && vm < 1.5) { // baked brick: courses and staggered joints
    float row = floor(v * 4.0), x = u * 2.0 + mod(row, 2.0) * 0.5;
    float joint = max(step(fract(v * 4.0), 0.12), step(fract(x), 0.06)) * detail;
    col *= mix(0.9 + 0.16 * hash(vec2(row, floor(x))), 0.72, joint);
  } else if (vm > 1.5 && vm < 2.5) { // glazed tile: small squares with light grout and a gloss
    vec2 g = vec2(u, v) * 2.5;
    float grout = max(step(fract(g.x), 0.07), step(fract(g.y), 0.07)) * detail;
    col *= mix(0.88 + 0.2 * hash(floor(g)), 1.25, grout * 0.6);
    shine = 0.35;
  } else if (vm > 2.5 && vm < 3.5) { shine = 0.8; }
  else if (vm > 3.5) { // paving
    vec2 g = vec2(vo.x, vo.z) * 0.5;
    col *= mix(0.92 + 0.1 * hash(floor(g)), 0.8, max(step(fract(g.x), 0.04), step(fract(g.y), 0.04)) * detail);
  }
  float d = max(dot(n, sun), 0.0);
  vec3 amb = mix(ground, sky, n.y * 0.5 + 0.5);
  vec3 lit = col * (amb * 0.6 + d * sunc * 0.78);
  if (shine > 0.0) { vec3 view = normalize(eye - vw); lit += shine * pow(max(dot(reflect(-sun, n), view), 0.0), 24.0) * sunc; }
  if (flood > 0.0) { // evening floodlights: warm light from below, strongest near the ground
    vec3 toEye = normalize(vec3(eye.x - vw.x, 0.0, eye.z - vw.z));
    lit += col * flood * vec3(1.0, 0.78, 0.5) * mix(1.0, 0.35, clamp(vo.y / top, 0.0, 1.0)) * (0.45 + 0.55 * max(dot(n, toEye), 0.0));
  }
  float f = fogd > 0.0 ? 1.0 - exp(-pow(length(eye - vw) * fogd, 2.0)) : 0.0;
  gl_FragColor = vec4(mix(lit, fogc, f), 1.0);
}`;

function compile(gl) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = Object.fromEntries(["p", "n", "c", "m"].map((k) => [k, gl.getAttribLocation(p, k)]));
  const un = Object.fromEntries(["vp", "model", "nm", "sun", "sunc", "sky", "ground", "eye", "fogc", "fogd", "detail", "flood", "top"].map((k) => [k, gl.getUniformLocation(p, k)]));
  return { p, at, un };
}
function upload(gl, b) { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.data), gl.STATIC_DRAW); return { buf, count: b.data.length / 10 }; }

export const webglOk = () => { try { const c = document.createElement("canvas"); return Boolean(c.getContext("webgl", { failIfMajorPerformanceCaveat: false })); } catch { return false; } };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const isDark = () => { const m = /\d+/g, [r, g, b] = (getComputedStyle(document.body).backgroundColor.match(m) ?? [255, 255, 255]).map(Number); return r * 0.3 + g * 0.59 + b * 0.11 < 110; };
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
/** Day follows the page theme; sunset and night are their own. Night lights the buildings from below, like the evening illumination in Samarkand. */
const LIGHT = {
  day: (dark) => ({ sun: unit([0.45, 0.78, 0.43]), sunc: [1, 0.94, 0.84], bg: dark ? [0.05, 0.09, 0.15] : [0.83, 0.9, 0.97], sky: dark ? [0.42, 0.5, 0.62] : [0.78, 0.86, 0.96], ground: dark ? [0.25, 0.2, 0.16] : [0.62, 0.54, 0.44], flood: 0 }),
  sunset: () => ({ sun: unit([0.9, 0.2, 0.35]), sunc: [1.15, 0.66, 0.4], bg: [0.94, 0.68, 0.52], sky: [0.82, 0.6, 0.6], ground: [0.5, 0.34, 0.26], flood: 0 }),
  night: () => ({ sun: unit([-0.3, 0.7, 0.5]), sunc: [0.2, 0.24, 0.36], bg: [0.03, 0.05, 0.11], sky: [0.12, 0.16, 0.3], ground: [0.08, 0.07, 0.06], flood: 0.95 }),
};

/**
 * A viewer on a canvas. view = { yaw, pitch, dist, target }. onChange fires when the user moves the camera.
 * transparent = true draws over the camera picture (AR); the ground is then hidden.
 */
export function viewer(canvas, { onMove, onFrame } = {}) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true, xrCompatible: true });
  if (!gl) throw new Error("WebGL");
  const prog = compile(gl);
  let model = null, groundMesh = null, reticle = null, bounds = null, dirty = true, raf = 0, anim = null, idle = 0, auto = !reduced(), transparent = false, gone = false, light = "day", lastVp = null;
  const view = { yaw: 30, pitch: 12, dist: 60, target: [0, 10, 0] };
  const set = (b) => { const m = upload(gl, b); return m; };

  function setModel(b, ground) {
    if (model) gl.deleteBuffer(model.buf);
    if (groundMesh) gl.deleteBuffer(groundMesh.buf);
    model = set(b); bounds = b.bounds; groundMesh = ground ? set(ground) : null; kick();
  }
  function draw(vp, eye, mm = modelMatrix(1, [0, 0, 0]), viewport, clear = true) {
    const L = LIGHT[light](isDark()), sky = L.bg;
    gl.useProgram(prog.p);
    if (viewport) gl.viewport(...viewport);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    if (clear) { gl.clearColor(...(transparent ? [0, 0, 0, 0] : [...sky, 1])); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
    gl.uniformMatrix4fv(prog.un.vp, false, vp);
    gl.uniform3fv(prog.un.sun, L.sun);
    gl.uniform3fv(prog.un.sunc, L.sunc);
    gl.uniform3fv(prog.un.sky, L.sky);
    gl.uniform3fv(prog.un.ground, L.ground);
    gl.uniform1f(prog.un.top, Math.max(1, bounds?.height ?? 20));
    gl.uniform3fv(prog.un.eye, eye);
    gl.uniform3fv(prog.un.fogc, sky);
    gl.uniform1f(prog.un.fogd, transparent ? 0 : 1 / Math.max(300, (bounds?.size ?? 100) * 6));
    gl.uniform1f(prog.un.detail, Math.min(1, 900 / Math.max(1, view.dist * 18)));
    const mesh = (m, M) => {
      gl.uniformMatrix4fv(prog.un.model, false, M);
      const s = Math.hypot(M[0], M[1], M[2]) || 1;
      gl.uniformMatrix3fv(prog.un.nm, false, [M[0] / s, M[1] / s, M[2] / s, M[4] / s, M[5] / s, M[6] / s, M[8] / s, M[9] / s, M[10] / s]);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
      for (const [k, size, off] of [["p", 3, 0], ["n", 3, 3], ["c", 3, 6], ["m", 1, 9]]) { gl.enableVertexAttribArray(prog.at[k]); gl.vertexAttribPointer(prog.at[k], size, gl.FLOAT, false, 40, off * 4); }
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    };
    gl.uniform1f(prog.un.flood, L.flood * 0.3);
    if (groundMesh && !transparent) mesh(groundMesh, mm);
    gl.uniform1f(prog.un.flood, L.flood);
    if (model) mesh(model, mm);
    return mesh;
  }
  const eyeOf = (v) => { const y = (v.yaw * Math.PI) / 180, p = (v.pitch * Math.PI) / 180; return [v.target[0] + v.dist * Math.sin(y) * Math.cos(p), v.target[1] + v.dist * Math.sin(p), v.target[2] + v.dist * Math.cos(y) * Math.cos(p)]; };
  function frame(now) {
    raf = 0;
    if (gone) return;
    if (anim) {
      const k = Math.min(1, (now - anim.start) / anim.ms), e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      view.yaw = anim.a.yaw + anim.dy * e; view.pitch = anim.a.pitch + (anim.b.pitch - anim.a.pitch) * e;
      view.dist = Math.exp(Math.log(anim.a.dist) + (Math.log(anim.b.dist) - Math.log(anim.a.dist)) * e);
      view.target = anim.a.target.map((v, i) => v + (anim.b.target[i] - v) * e);
      if (k >= 1) { const done = anim.done; anim = null; done?.(); }
      dirty = true;
    } else if (auto && now - idle > 6000) { view.yaw += 0.06; dirty = true; }
    if (transparent) dirty = false; // AR draws its own frames
    if (dirty && !transparent) {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      const eye = eyeOf(view), size = bounds?.size ?? 100;
      const vp = mul(perspective(Math.PI / 4, w / Math.max(1, h), Math.max(0.3, view.dist / 200), Math.max(2000, size * 20)), lookAt(eye, view.target));
      draw(vp, eye, undefined, [0, 0, canvas.width, canvas.height]);
      lastVp = vp;
      dirty = false;
      onFrame?.(project);
    }
    if (anim || (auto && !transparent) || dirty) raf = requestAnimationFrame(frame);
  }
  /** A point of the model in CSS pixels on the canvas, or null when it is behind the camera. */
  const project = ([x, y, z]) => {
    if (!lastVp) return null;
    const m = lastVp, cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w <= 0.01) return null;
    return [((cx / w + 1) / 2) * canvas.clientWidth, ((1 - cy / w) / 2) * canvas.clientHeight];
  };
  const kick = () => { dirty = true; if (!raf && !gone) raf = requestAnimationFrame(frame); };
  const touched = () => { idle = performance.now(); auto = false; anim = null; };

  // ---- orbit controls: drag, wheel, pinch, keyboard -----------------------------------------
  const moved = () => { kick(); onMove?.(view); };
  const pts = new Map();
  let pinch = 0;
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); touched(); });
  canvas.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    const [x0, y0] = pts.get(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(pinch / d);
      pinch = d;
      return;
    }
    view.yaw -= (e.clientX - x0) * 0.35;
    view.pitch = Math.max(-5, Math.min(85, view.pitch + (e.clientY - y0) * 0.25));
    moved();
  });
  const up = (e) => { pts.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const limits = () => { const s = bounds?.size ?? 100; return [s * 0.25, s * 6]; };
  const zoom = (k) => { const [lo, hi] = limits(); view.dist = Math.max(lo, Math.min(hi, view.dist * k)); moved(); };
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); touched(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key];
    if (step) { e.preventDefault(); touched(); view.yaw += step[0]; view.pitch = Math.max(-5, Math.min(85, view.pitch + step[1])); moved(); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); touched(); zoom(0.85); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); touched(); zoom(1.18); }
  });
  const ro = new ResizeObserver(kick);
  ro.observe(canvas);
  const themeWatch = matchMedia("(prefers-color-scheme: dark)");
  themeWatch.addEventListener("change", kick);
  const mo = new MutationObserver(kick);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  return {
    gl, view, setModel, draw, eyeOf, kick, project,
    get light() { return light; },
    setLight(v) { if (LIGHT[v]) { light = v; kick(); } },
    get bounds() { return bounds; },
    set transparent(v) { transparent = v; kick(); },
    /** Flies the camera to a stop; instant when the visitor prefers less motion. */
    flyTo([yaw, pitch, dist, tx, ty, tz], ms = 1600) {
      return new Promise((done) => {
        auto = false;
        const b = { yaw, pitch, dist, target: [tx, ty, tz] };
        if (reduced() || ms === 0) { Object.assign(view, b); kick(); done(); return; }
        const a = { ...view, target: [...view.target] };
        anim = { a, b, dy: ((((yaw - a.yaw) % 360) + 540) % 360) - 180, start: performance.now(), ms, done };
        kick();
      });
    },
    spin(on) { auto = on && !reduced(); idle = 0; kick(); },
    reticleMesh() { return (reticle ??= set(new Builder().ring(0.08, 0.1, "#ffffff"))); },
    dispose() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); themeWatch.removeEventListener("change", kick); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

// ---- AR ---------------------------------------------------------------------------------------
export const xrSupported = async () => { try { return Boolean(await navigator.xr?.isSessionSupported("immersive-ar")); } catch { return false; } };

/**
 * WebXR AR (Android Chrome and others): a ring follows the floor; a tap places the model there.
 * scale "table" fits the model into about 60 cm; "real" is 1:1. Resolves when the session ends.
 */
export async function startXR(v, { scale, overlay, onStart, onPlaced }) {
  const gl = v.gl, session = await navigator.xr.requestSession("immersive-ar", { requiredFeatures: ["hit-test"], optionalFeatures: ["dom-overlay"], domOverlay: overlay ? { root: overlay } : undefined });
  onStart?.(session);
  await gl.makeXRCompatible();
  session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
  const local = await session.requestReferenceSpace("local"), viewerSpace = await session.requestReferenceSpace("viewer");
  const hits = await session.requestHitTestSource({ space: viewerSpace });
  const s = scale === "real" ? 1 : 0.6 / Math.max(1, v.bounds.size), ring = v.reticleMesh();
  let aim = null, placed = null, turn = 0;
  v.transparent = true;
  session.addEventListener("select", () => { if (aim) { placed = [...aim]; onPlaced?.(); } });
  overlay?.addEventListener("click", (e) => { if (e.target.dataset.turn) turn += Number(e.target.dataset.turn) * (Math.PI / 12); });
  await new Promise((resolve) => {
    session.addEventListener("end", resolve);
    const tick = (t, f) => {
      session.requestAnimationFrame(tick);
      const pose = f.getViewerPose(local), layer = session.renderState.baseLayer;
      if (!pose) return;
      const hit = f.getHitTestResults(hits)[0]?.getPose(local);
      aim = hit ? [hit.transform.position.x, hit.transform.position.y, hit.transform.position.z] : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const view of pose.views) {
        const vpt = layer.getViewport(view), vp = mul(Array.from(view.projectionMatrix), Array.from(view.transform.inverse.matrix)), p = view.transform.position;
        const mesh = v.draw(vp, [p.x, p.y, p.z], placed ? modelMatrix(s, placed, turn) : modelMatrix(0.0001, [0, -100, 0]), [vpt.x, vpt.y, vpt.width, vpt.height], false);
        if (aim && !placed) mesh(ring, modelMatrix(1, aim));
      }
    };
    session.requestAnimationFrame(tick);
  });
  v.transparent = false;
  return session;
}

/**
 * Camera AR for phones without WebXR (iPhone Safari, older Android): the camera picture behind the canvas and
 * the model in front of you, real size, steered by the gyroscope. Without a gyroscope, dragging turns the view.
 */
export async function cameraAR(v, video, { distance }) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  video.srcObject = stream;
  await video.play().catch(() => {});
  if (typeof DeviceOrientationEvent?.requestPermission === "function") await DeviceOrientationEvent.requestPermission().catch(() => "denied");
  const canvas = v.gl.canvas, b = v.bounds;
  let R = null, heading = null, drag = { yaw: 0, pitch: 0 }, dist = distance ?? Math.max(30, b.size * 2.2), raf = 0, stop = false;
  const deg = Math.PI / 180;
  const orient = (e) => {
    if (e.alpha == null) return;
    const [a, bb, g] = [e.alpha * deg, e.beta * deg, e.gamma * deg], [ca, sa, cb, sb, cg, sg] = [Math.cos(a), Math.sin(a), Math.cos(bb), Math.sin(bb), Math.cos(g), Math.sin(g)];
    // Device → earth (x east, y north, z up), as in the DeviceOrientation spec (Z-X'-Y'').
    R = [[ca * cg - sa * sb * sg, -cb * sa, ca * sg + cg * sa * sb], [cg * sa + ca * sb * sg, ca * cb, sa * sg - ca * cg * sb], [-cb * sg, sb, cb * cg]];
  };
  addEventListener("deviceorientation", orient);
  const pts = new Map();
  const down = (e) => pts.set(e.pointerId, [e.clientX, e.clientY]);
  const move = (e) => { if (!pts.has(e.pointerId)) return; const [x, y] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (R) dist = Math.max(b.size * 0.4, Math.min(b.size * 6, dist * Math.exp((y - e.clientY) * -0.004))); else { drag.yaw += (e.clientX - x) * 0.3; drag.pitch = Math.max(-60, Math.min(60, drag.pitch + (e.clientY - y) * 0.2)); } };
  const up = (e) => pts.delete(e.pointerId);
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up);
  v.transparent = true;
  const tick = () => {
    if (stop) return;
    raf = requestAnimationFrame(tick);
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    let right, upv, back;
    if (R) {
      const sa = ((screen.orientation?.angle ?? 0) * deg), c = Math.cos(sa), s = Math.sin(sa);
      const col = (i) => [R[0][i], R[1][i], R[2][i]], X = col(0), Y = col(1), Z = col(2);
      const rx = X.map((v, i) => c * v - s * Y[i]), uy = Y.map((v, i) => s * X[i] + c * v); // the screen turned by the angle
      const toWorld = ([e, n, u]) => [e, u, -n]; // earth → scene: y is up, the south is +z
      right = toWorld(rx); upv = toWorld(uy); back = toWorld(Z);
      if (heading == null) heading = Math.atan2(-back[0], -back[2]); // the model appears where the phone first looks
    } else {
      const y = drag.yaw * deg, p = drag.pitch * deg;
      back = [-Math.sin(y) * Math.cos(p), -Math.sin(p), -Math.cos(y) * Math.cos(p)].map((x) => -x);
      right = [Math.cos(y), 0, -Math.sin(y)];
      upv = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]];
      heading ??= Math.PI;
    }
    const eye = [0, 1.6, 0], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const viewM = [right[0], upv[0], back[0], 0, right[1], upv[1], back[1], 0, right[2], upv[2], back[2], 0, -dot(right, eye), -dot(upv, eye), -dot(back, eye), 1];
    const vp = mul(perspective(Math.PI / 3.2, w / Math.max(1, h), 0.5, dist * 10 + 2000), viewM);
    const at = [Math.sin(heading) * dist, 0, Math.cos(heading) * dist];
    v.draw(vp, eye, modelMatrix(1, at, heading + Math.PI), [0, 0, canvas.width, canvas.height]);
  };
  tick();
  return () => {
    stop = true; cancelAnimationFrame(raf);
    removeEventListener("deviceorientation", orient);
    canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up);
    for (const t of stream.getTracks()) t.stop();
    video.srcObject = null;
    v.transparent = false;
  };
}
