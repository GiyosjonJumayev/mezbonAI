// Writes an MP4 file from encoded H.264 pictures and AAC sound. Everything a player needs comes first ("fast start"),
// and sound and picture are laid side by side second by second, so a phone can play while it downloads.
const text = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const u16 = (...v) => Uint8Array.from(v.flatMap((n) => [(n >>> 8) & 255, n & 255]));
const u32 = (...v) => Uint8Array.from(v.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]));
const join = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const box = (type, ...parts) => { const body = join(parts); return join([u32(body.length + 8), text(type), body]); };
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts); // version 0 and 24 bits of flags
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** Samples of equal length, grouped into chunks of about a second. Returns [{ at (first sample), n }]. */
const chunked = (count, per) => Array.from({ length: Math.ceil(count / per) }, (_, i) => ({ at: i * per, n: Math.min(per, count - i * per) }));

function track({ id, kind, scale, step, samples, entry, width = 0, height = 0, movieLength, offsets, chunks }) {
  const length = samples.length * step, video = kind === "vide", keys = video ? samples.flatMap((s, i) => (s.key ? [i + 1] : [])) : [];
  const runs = chunks.filter((c, i) => !i || c.n !== chunks[i - 1].n).map((c) => [chunks.indexOf(c) + 1, c.n, 1]);
  return box("trak",
    full("tkhd", 3, u32(0, 0, id, 0, movieLength, 0, 0), u16(0, 0, video ? 0 : 0x100, 0), MATRIX, u32(width * 65536, height * 65536)),
    box("mdia",
      full("mdhd", 0, u32(0, 0, scale, length), u16(0x55c4, 0)), // language "und"
      full("hdlr", 0, u32(0), text(kind), u32(0, 0, 0), text(video ? "Video\0" : "Sound\0")),
      box("minf",
        video ? full("vmhd", 1, u16(0, 0, 0, 0)) : full("smhd", 0, u16(0, 0)),
        box("dinf", full("dref", 0, u32(1), full("url ", 1))),
        box("stbl",
          full("stsd", 0, u32(1), entry),
          full("stts", 0, u32(1, samples.length, step)),
          ...(video ? [full("stss", 0, u32(keys.length, ...keys))] : []),
          full("stsc", 0, u32(runs.length, ...runs.flat())),
          full("stsz", 0, u32(0, samples.length), join(samples.map((s) => u32(s.data.length)))),
          full("stco", 0, u32(offsets.length, ...offsets))))));
}
const size7 = (n) => Uint8Array.from([0x80, 0x80, 0x80, n]); // an MPEG-4 descriptor length, four bytes long
const descriptor = (tag, ...parts) => { const b = join(parts); return join([Uint8Array.from([tag]), size7(b.length), b]); };

/**
 * video: { width, height, fps, config (avcC bytes), samples: [{ data, key }] }
 * audio: { rate, channels, config (AudioSpecificConfig bytes), samples: [{ data }] } or null. An AAC sample is 1024 steps.
 */
export function writeMp4(video, audio) {
  const avc1 = box("avc1", u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(video.width, video.height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), box("avcC", video.config));
  const vChunks = chunked(video.samples.length, video.fps), aPer = audio && Math.max(1, Math.round(audio.rate / 1024)), aChunks = audio ? chunked(audio.samples.length, aPer) : [];
  const mp4a = audio && box("mp4a", u32(0), u16(0, 1), u32(0, 0), u16(audio.channels, 16, 0, 0), u32(audio.rate * 65536),
    full("esds", 0, descriptor(3, u16(1), Uint8Array.from([0]), descriptor(4, Uint8Array.from([0x40, 0x15, 0, 0, 0]), u32(160_000, 128_000), descriptor(5, audio.config)), descriptor(6, Uint8Array.from([2])))));
  const ms = (samples, step, scale) => Math.round((samples.length * step * 1000) / scale), movieLength = ms(video.samples, 1, video.fps);
  // Two tracks' data: chunk 0 of the picture, chunk 0 of the sound, chunk 1 of the picture…
  const order = [];
  for (let i = 0; i < Math.max(vChunks.length, aChunks.length); i++) { if (vChunks[i]) order.push(["v", vChunks[i]]); if (aChunks[i]) order.push(["a", aChunks[i]]); }
  const bytes = ([k, c]) => (k === "v" ? video : audio).samples.slice(c.at, c.at + c.n).reduce((n, s) => n + s.data.length, 0);
  const ftyp = box("ftyp", text("isom"), u32(0x200), text("isomiso2avc1mp41"));
  const moov = (start) => {
    let at = start; const offsets = { v: [], a: [] };
    for (const o of order) { offsets[o[0]].push(at); at += bytes(o); }
    return box("moov",
      full("mvhd", 0, u32(0, 0, 1000, movieLength, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, u32(0, 0, 0, 0, 0, 0, 3)),
      track({ id: 1, kind: "vide", scale: video.fps, step: 1, samples: video.samples, entry: avc1, width: video.width, height: video.height, movieLength, offsets: offsets.v, chunks: vChunks }),
      ...(audio ? [track({ id: 2, kind: "soun", scale: audio.rate, step: 1024, samples: audio.samples, entry: mp4a, movieLength: Math.min(movieLength, ms(audio.samples, 1024, audio.rate)), offsets: offsets.a, chunks: aChunks })] : []));
  };
  const head = ftyp.length + moov(0).length + 8, total = order.reduce((n, o) => n + bytes(o), 0);
  return new Blob([ftyp, moov(head), u32(total + 8), text("mdat"), ...order.flatMap(([k, c]) => (k === "v" ? video : audio).samples.slice(c.at, c.at + c.n).map((s) => s.data))], { type: "video/mp4" });
}

/** A ZIP without compression (videos do not shrink), so every language is one download. files: [{ name, data: Uint8Array }] */
let table;
export function crc32(b) {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  let c = ~0; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}
export function writeZip(files) {
  const l16 = (...v) => Uint8Array.from(v.flatMap((n) => [n & 255, (n >>> 8) & 255])), l32 = (...v) => Uint8Array.from(v.flatMap((n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]));
  const parts = [], dir = []; let at = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), crc = crc32(f.data), same = [l16(20, 0x800, 0, 0, 0x21), l32(crc, f.data.length, f.data.length), l16(name.length, 0)]; // 0x800: the name is UTF-8
    const local = join([l32(0x04034b50), ...same, name]);
    dir.push(join([l32(0x02014b50), l16(20), ...same, l16(0, 0, 0), l32(0, at), name]));
    parts.push(local, f.data); at += local.length + f.data.length;
  }
  const d = join(dir);
  return new Blob([...parts, d, l32(0x06054b50), l16(0, 0, files.length, files.length), l32(d.length, at), l16(0)], { type: "application/zip" });
}
