// Just enough ASN.1 DER to sign an Apple Wallet pass with Node's own crypto: build a few types, and read the issuer and serial of a certificate.

const len = (n) => {
  if (n < 0x80) return Buffer.from([n]);
  const bytes = [];
  for (let v = n; v > 0; v = Math.floor(v / 256)) bytes.unshift(v & 0xff);
  return Buffer.from([0x80 | bytes.length, ...bytes]);
};
export const tlv = (tag, ...parts) => { const body = Buffer.concat(parts.flat()); return Buffer.concat([Buffer.from([tag]), len(body.length), body]); };
export const seq = (...parts) => tlv(0x30, ...parts);
/** A SET OF: DER wants its members sorted by their encoding. */
export const set = (...parts) => tlv(0x31, ...parts.flat().sort(Buffer.compare));
export const ctx = (n, ...parts) => tlv(0xa0 + n, ...parts); // [n] constructed
export const nul = () => Buffer.from([0x05, 0x00]);
export const octets = (b) => tlv(0x04, b);
export const utf8 = (s) => tlv(0x0c, Buffer.from(String(s), "utf8"));
export function int(v) {
  let b = Buffer.isBuffer(v) ? v : Buffer.from((v.toString(16).length % 2 ? "0" : "") + v.toString(16), "hex");
  while (b.length > 1 && b[0] === 0 && !(b[1] & 0x80)) b = b.subarray(1);
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
  return tlv(0x02, b);
}
export function oid(s) {
  const [a, b, ...rest] = s.split(".").map(Number), out = [40 * a + b];
  for (const n of rest) { const d = [n & 0x7f]; for (let v = n >>> 7; v > 0; v >>>= 7) d.unshift(0x80 | (v & 0x7f)); out.push(...d); }
  return tlv(0x06, Buffer.from(out));
}
export function utcTime(d) {
  const p = (n) => String(n).padStart(2, "0");
  return tlv(0x17, Buffer.from(`${p(d.getUTCFullYear() % 100)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`));
}

/** One element at `at`: its tag, where its content starts and where it ends. */
export function read(buf, at = 0) {
  const tag = buf[at];
  let n = buf[at + 1], head = 2;
  if (n & 0x80) { const k = n & 0x7f; n = 0; for (let i = 0; i < k; i++) n = n * 256 + buf[at + 2 + i]; head += k; }
  if (at + head + n > buf.length) throw new Error("DER: element runs past the end");
  return { tag, start: at + head, end: at + head + n, raw: buf.subarray(at, at + head + n) };
}
/** The direct children of a constructed element. */
export function children(buf, el) {
  const out = [];
  for (let at = el.start; at < el.end;) { const c = read(buf, at); out.push(c); at = c.end; }
  return out;
}
/** The issuer name and serial number of an X.509 certificate, exactly as encoded: a signature must name its certificate this way. */
export function issuerAndSerial(certDer) {
  const tbs = children(certDer, read(certDer))[0], parts = children(certDer, tbs);
  const i = parts[0].tag === 0xa0 ? 1 : 0; // the version is optional
  return seq(parts[i + 2].raw, parts[i].raw);
}
