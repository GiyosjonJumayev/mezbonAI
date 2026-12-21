// Music for promo videos, played by this code: plucked strings in the manner of a dutor, a frame drum, a soft drone.
// Nothing is recorded or copied, so a video can be posted anywhere without a music licence.
const RATE = 48000;
export const BEAT = 0.65; // scenes change on a beat
const note = (n) => 146.83 * 2 ** (n / 12); // steps above D3

/** A string: a burst of noise that goes round and fades (Karplus and Strong, 1983). */
function pluck(out, at, freq, gain, long, pan, rnd) {
  const n = Math.round(RATE / freq), ring = Float32Array.from({ length: n }, () => rnd() * 2 - 1), from = Math.round(at * RATE), len = Math.round(long * RATE);
  for (let i = 1; i < n; i++) ring[i] = (ring[i] + ring[i - 1]) / 2; // a softer pick
  const keep = 0.5 * 10 ** (-3 / (freq * long)), L = gain * Math.cos(pan), R = gain * Math.sin(pan);
  for (let i = 0, k = 0; i < len && from + i < out[0].length; i++) {
    const next = (k + 1) % n, v = ring[k];
    ring[k] = (ring[k] + ring[next]) * keep; k = next;
    out[0][from + i] += v * L; out[1][from + i] += v * R;
  }
}
/** The drum: "dum" from the middle of the skin, "tak" from its edge. */
function drum(out, at, kind, gain, rnd) {
  const from = Math.round(at * RATE), len = Math.round((kind === "dum" ? 0.42 : 0.12) * RATE); let low = 0;
  for (let i = 0; i < len && from + i < out[0].length; i++) {
    const t = i / RATE; let v;
    if (kind === "dum") v = Math.sin(2 * Math.PI * (82 * t - 5.5 * Math.exp(-t * 16) / 6)) * Math.exp(-t * 9);
    else { const w = rnd() * 2 - 1; low += (w - low) * 0.35; v = (w - low) * 0.55 * Math.exp(-t * 42) + Math.sin(2 * Math.PI * 340 * t) * 0.35 * Math.exp(-t * 38); }
    out[0][from + i] += v * gain; out[1][from + i] += v * gain;
  }
}
function drone(out, freq, gain, total) {
  for (let i = 0; i < out[0].length; i++) {
    const t = i / RATE, env = Math.min(1, t / 1.6) * Math.min(1, (total - t) / 1.8), s = Math.sin(2 * Math.PI * freq * t) * 0.6 + Math.sin(2 * Math.PI * freq * 1.498 * t) * 0.35 + Math.sin(2 * Math.PI * freq * 2.003 * t + Math.sin(t * 1.3)) * 0.2;
    out[0][i] += s * gain * env; out[1][i] += s * gain * env * (0.9 + 0.1 * Math.sin(t * 0.7));
  }
}
// One bar is four beats, here in eighths. Numbers are steps of the scale D Eb F# G A Bb C; "." is a rest.
const SCALE = [0, 1, 4, 5, 7, 8, 10];
const deg = (d) => SCALE[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const TUNES = {
  dutor: { bars: ["7.9.8.76", "5.7.6543", "4.5.6.54", "3.2.1.0."], bass: [0, 3, 4, 0], drum: "", drone: 0.012, low: 0.5 },
  karvon: { bars: ["4.45.4.3", "4.56.543", "7.76.5.4", "3.4321.."], bass: [0, 0, 3, 0], drum: "D.t.Dt.t", drone: 0.016, low: 0.6 },
  sokin: { bars: ["4.......", "..6.5...", "7.......", "..4.3..."], bass: [0, 3, 4, 0], drum: "", drone: 0.05, low: 0.42 },
};
export const MUSIC = Object.keys(TUNES);

/** Stereo sound for a video of `seconds`: [left, right] at 48 kHz, or null for silence. */
export function compose(tune, seconds) {
  const t = TUNES[tune];
  if (!t) return null;
  const out = [new Float32Array(Math.round(seconds * RATE)), new Float32Array(Math.round(seconds * RATE))], half = BEAT / 2, bar = BEAT * 4, end = seconds - 2.2;
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); // the same video always sounds the same
  for (let b = 0; b * bar < end; b++) {
    const line = t.bars[b % t.bars.length], base = b * bar;
    for (let i = 0; i < 8; i++) {
      const at = base + i * half + 0.02, c = line[i];
      if (at > end) break;
      if (c !== "." && c != null) { const f = note(deg(Number(c)) + 12); pluck(out, at + rnd() * 0.006, f, 0.34, 1.5, 0.62, rnd); pluck(out, at + 0.014, f * 1.002, 0.16, 1.2, 0.95, rnd); }
      if (i % 4 === 0) pluck(out, at, note(deg(t.bass[b % 4])), t.low * 0.7, 2.2, 0.785, rnd);
      const d = t.drum[i]; if (d === "D") drum(out, at, "dum", 0.5, rnd); else if (d === "t") drum(out, at, "tak", 0.26, rnd);
    }
  }
  for (const [k, d] of [0, 4, 7, 9].entries()) pluck(out, end + 0.05 + k * 0.07, note(deg(d) + (k ? 12 : 0)), 0.34, 2, 0.5 + k * 0.18, rnd); // the last chord, under the closing card
  if (t.drum) drum(out, end + 0.05, "dum", 0.5, rnd);
  drone(out, note(-12), t.drone, seconds);
  const fade = RATE * 0.6; let peak = 0;
  for (const c of out) for (let i = 0; i < c.length; i++) { c[i] *= Math.min(1, (c.length - i) / fade); peak = Math.max(peak, Math.abs(c[i])); }
  const g = peak > 0 ? 0.82 / peak : 0;
  for (const c of out) for (let i = 0; i < c.length; i++) c[i] *= g;
  return out;
}
