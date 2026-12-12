// Sealing small personal records (passport details) with AES-256-GCM. The result is one base64url string:
// version byte, 12-byte IV, 16-byte tag, ciphertext. A record sealed for one booking cannot be moved to another,
// because the booking id is bound in as additional data.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function keyFrom(text) {
  const t = String(text ?? "").trim();
  const k = /^[0-9a-f]{64}$/i.test(t) ? Buffer.from(t, "hex") : Buffer.from(t, "base64url");
  if (k.length !== 32) throw new Error("Kalit 32 bayt bo‘lishi kerak (64 ta hex belgi)");
  return k;
}

export function createSeal(key) {
  return {
    seal(value, bound) {
      const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv);
      c.setAAD(Buffer.from(String(bound)));
      const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
      return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]).toString("base64url");
    },
    open(text, bound) {
      const b = Buffer.from(String(text), "base64url");
      if (b[0] !== 1 || b.length < 30) throw new Error("Muhrlangan yozuv o‘qilmadi");
      const d = createDecipheriv("aes-256-gcm", key, b.subarray(1, 13));
      d.setAAD(Buffer.from(String(bound)));
      d.setAuthTag(b.subarray(13, 29));
      return JSON.parse(Buffer.concat([d.update(b.subarray(29)), d.final()]).toString("utf8"));
    },
  };
}
