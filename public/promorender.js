// Turns a kit into a video file on this device. The fast way encodes picture by picture (WebCodecs); where a browser
// cannot, the video is recorded while it plays. Nothing is sent anywhere.
import { compose } from "/promomusic.js";
import { writeMp4 } from "/promomp4.js";
import { FPS, paint, ready, sizeOf } from "/promoscene.js";

const RATE = 48000;
const PROFILES = ["avc1.640028", "avc1.4D4028", "avc1.42E028", "avc1.42E01F"];
async function fast(w, h, bitrate) {
  if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") return null;
  const a = { codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: 128_000 };
  if (!(await AudioEncoder.isConfigSupported(a).catch(() => null))?.supported) return null;
  for (const codec of PROFILES) {
    const v = { codec, width: w, height: h, bitrate, framerate: FPS, avc: { format: "avc" } };
    if ((await VideoEncoder.isConfigSupported(v).catch(() => null))?.supported) return { v, a };
  }
  return null;
}
const bytes = (x) => { const b = new Uint8Array(x.byteLength); x.copyTo(b); return b; };
const view = (d) => new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); // unlike a timer, not slowed in a background tab
const gone = (signal) => { if (signal?.aborted) throw new DOMException("stopped", "AbortError"); };

async function encode(kit, lang, { w, h, set, progress, signal }) {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false }), total = Math.round(kit.plan.seconds * FPS), video = { width: w, height: h, fps: FPS, samples: [], config: null };
  let broken = null;
  const ve = new VideoEncoder({ output: (c, meta) => { video.samples.push({ data: bytes(c), key: c.type === "key" }); if (meta?.decoderConfig?.description) video.config = view(meta.decoderConfig.description); }, error: (e) => { broken = e; } });
  ve.configure(set.v);
  try {
    for (let i = 0; i < total; i++) {
      gone(signal); if (broken) throw broken;
      paint(ctx, w, h, i / FPS, kit, lang);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      ve.encode(frame, { keyFrame: i % (FPS * 2) === 0 }); frame.close();
      while (ve.encodeQueueSize > 4 && !broken) await breathe();
      if (i % 6 === 0) { progress?.(i / total); await breathe(); }
    }
    await ve.flush(); if (broken) throw broken;
  } finally { if (ve.state !== "closed") ve.close(); }
  const sound = compose(kit.music, kit.plan.seconds); let audio = null;
  if (sound) {
    audio = { rate: RATE, channels: 2, samples: [], config: null };
    const ae = new AudioEncoder({ output: (c, meta) => { audio.samples.push({ data: bytes(c) }); if (meta?.decoderConfig?.description) audio.config = view(meta.decoderConfig.description); }, error: (e) => { broken = e; } });
    ae.configure(set.a);
    for (let at = 0; at < sound[0].length; at += 4800) {
      const n = Math.min(4800, sound[0].length - at), data = new Float32Array(n * 2); data.set(sound[0].subarray(at, at + n)); data.set(sound[1].subarray(at, at + n), n);
      const a = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((at * 1e6) / RATE), data }); ae.encode(a); a.close();
    }
    await ae.flush(); ae.close(); if (broken) throw broken;
    audio.config ??= Uint8Array.from([0x11, 0x90]); // AAC-LC, 48 kHz, stereo
  }
  if (!video.config) throw new Error("no decoder configuration");
  return writeMp4(video, audio);
}

async function record(kit, lang, { w, h, bitrate, progress, signal }) {
  const type = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((x) => globalThis.MediaRecorder?.isTypeSupported(x));
  if (!type) throw Object.assign(new Error("no recorder"), { code: "unsupported" });
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false }), stream = canvas.captureStream(FPS), sound = compose(kit.music, kit.plan.seconds); let ac;
  paint(ctx, w, h, 0, kit, lang);
  if (sound) { ac = new AudioContext({ sampleRate: RATE }); await ac.resume(); const buf = ac.createBuffer(2, sound[0].length, RATE); buf.copyToChannel(sound[0], 0); buf.copyToChannel(sound[1], 1); const src = ac.createBufferSource(), to = ac.createMediaStreamDestination(); src.buffer = buf; src.connect(to); for (const x of to.stream.getAudioTracks()) stream.addTrack(x); src.start(); }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitrate }), parts = []; rec.ondataavailable = (e) => parts.push(e.data);
  const done = new Promise((ok) => { rec.onstop = ok; }); rec.start(1000);
  const t0 = performance.now();
  try {
    await new Promise((ok, no) => { const step = () => { if (signal?.aborted) return no(new DOMException("stopped", "AbortError")); const t = (performance.now() - t0) / 1000; paint(ctx, w, h, Math.min(t, kit.plan.seconds - 0.01), kit, lang); progress?.(t / kit.plan.seconds); t < kit.plan.seconds ? requestAnimationFrame(step) : ok(); }; step(); });
  } finally { rec.stop(); await done; ac?.close(); }
  return new Blob(parts, { type: type.split(";")[0] });
}

/** Returns { blob, w, h, seconds, ext }. `quality` is 720 or 1080. */
export async function render(kit, lang, { quality = 720, progress, signal } = {}) {
  const { w, h } = sizeOf(kit.format, quality), bitrate = quality > 720 ? 9_000_000 : 5_000_000, x = kit.texts[lang];
  await ready([kit.name, kit.contact, x?.hook, ...(x?.lines ?? []), x?.cta].join(" "));
  const set = await fast(w, h, bitrate);
  let blob;
  try { if (set) blob = await encode(kit, lang, { w, h, set, progress, signal }); } catch (e) { if (e.name === "AbortError") throw e; console.warn("[video]", e.message); }
  blob ??= await record(kit, lang, { w, h, bitrate, progress, signal });
  progress?.(1);
  return { blob, w, h, seconds: Math.round(kit.plan.seconds), ext: blob.type.includes("webm") ? "webm" : "mp4" };
}
