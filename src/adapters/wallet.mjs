// A confirmed booking's ticket in Google Wallet and Apple Wallet: on the lock screen, offline, with the same QR code the provider scans.
// Google: a signed "save to wallet" link (a JWT signed with the issuer's service-account key). Google keeps the pass, so it carries no booking link.
// Apple: a .pkpass file (a zip of pass.json, pictures, a manifest of their hashes, and a CMS signature of that manifest).
// Neither needs a package: Node's crypto signs both. Each is switched on only when its keys are configured.
import { createHash, createPrivateKey, sign, X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { crc32 } from "node:zlib";
import { UI } from "../lib/i18n.mjs";
import { ctx, int, issuerAndSerial, nul, octets, oid, seq, set, utcTime } from "../lib/der.mjs";

const label = (k, lang) => UI[k]?.[lang] ?? UI[k]?.en ?? k;
const b64url = (x) => Buffer.from(x).toString("base64url");

/** What both wallets show, from a booking as the guest sees it. Null without a ticket. */
export function ticketPass(b, publicUrl) {
  if (!b?.ticket || b.status !== "confirmed") return null;
  const lang = b.lang, title = b.i18n[lang]?.title ?? b.i18n.en.title;
  return {
    serial: createHash("sha256").update(`silkroad-pass:${b.token}`).digest("hex").slice(0, 32), // stable, but no part of the booking secret
    code: b.ticket.code, lang, title, date: b.date, time: b.time, guests: b.guests, name: b.guest_name,
    place: [b.place, b.meet?.address].filter(Boolean).join(", "), host: b.meet?.host ?? null, onsite: b.onsite_uzs || 0, used: Boolean(b.ticket.used_at),
    point: b.meet?.lat != null ? { lat: b.meet.lat, lng: b.meet.lng } : null,
    scan: `${publicUrl}/mezbon#chipta/${b.ticket.code}`, link: `${publicUrl}/?b=${b.token}&ticket=1&lang=${lang}`,
  };
}

// ---- Google Wallet ---------------------------------------------------------------------------
/** The "Add to Google Wallet" link. `key` is the service account's PEM key, `email` its address, `issuerId` the Wallet issuer number. */
export function googleWalletUrl(p, { issuerId, email, key, origin }) {
  const text = (value) => ({ defaultValue: { language: p.lang, value: String(value) } });
  const object = {
    id: `${issuerId}.${p.serial.replace(/[^\w.-]/g, "_")}`, classId: `${issuerId}.silkroad_ticket`, state: p.used ? "COMPLETED" : "ACTIVE",
    cardTitle: text("SilkRoad"), header: text(p.title), subheader: text(`${p.date} · ${p.time}`), hexBackgroundColor: "#0b1b3a",
    logo: { sourceUri: { uri: `${origin}/icon192.png` } },
    barcode: { type: "QR_CODE", value: p.scan, alternateText: p.code },
    textModulesData: [["guests", p.guests], ["name", p.name], ["where", p.place], ...(p.onsite ? [["onsiteDue", `${p.onsite.toLocaleString("ru-RU").replace(/ /g, " ")} UZS`]] : [])]
      .filter(([, v]) => v).map(([k, v]) => ({ id: k, header: label(k, p.lang), body: String(v) })),
  };
  const claims = { iss: email, aud: "google", typ: "savetowallet", iat: Math.floor(Date.now() / 1000), origins: [origin], payload: { genericClasses: [{ id: object.classId }], genericObjects: [object] } };
  const body = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify(claims))}`;
  return `https://pay.google.com/gp/v/save/${body}.${b64url(sign("RSA-SHA256", Buffer.from(body), key))}`;
}

// ---- Apple Wallet ----------------------------------------------------------------------------
const OID = { data: "1.2.840.113549.1.7.1", signedData: "1.2.840.113549.1.7.2", sha256: "2.16.840.1.101.3.4.2.1", rsa: "1.2.840.113549.1.1.1", ecdsa256: "1.2.840.10045.4.3.2", contentType: "1.2.840.113549.1.9.3", digest: "1.2.840.113549.1.9.4", time: "1.2.840.113549.1.9.5" };
const derOf = (pem) => new X509Certificate(pem).raw;

/** A detached CMS (PKCS #7) signature of `content`, by `cert` with `key`, carrying the intermediate certificate too. */
export function cmsSign(content, { cert, key, chain = [] }, at = new Date()) {
  const k = typeof key === "string" || Buffer.isBuffer(key) ? createPrivateKey(key) : key, ec = k.asymmetricKeyType === "ec";
  const attrs = [seq(oid(OID.contentType), set(oid(OID.data))), seq(oid(OID.time), set(utcTime(at))), seq(oid(OID.digest), set(octets(createHash("sha256").update(content).digest())))];
  const signed = set(...attrs); // what is signed is the attributes as a SET; in the message they carry the tag [0]
  const signature = sign("sha256", signed, k);
  const signer = seq(int(1), issuerAndSerial(derOf(cert)), seq(oid(OID.sha256), nul()), Buffer.concat([Buffer.from([0xa0]), signed.subarray(1)]), ec ? seq(oid(OID.ecdsa256)) : seq(oid(OID.rsa), nul()), octets(signature));
  const body = seq(int(1), set(seq(oid(OID.sha256), nul())), seq(oid(OID.data)), ctx(0, derOf(cert), ...chain.map(derOf)), set(signer));
  return seq(oid(OID.signedData), ctx(0, body));
}

/** A zip with stored (uncompressed) entries: all a .pkpass needs. */
export function zip(files) {
  const local = [], central = [];
  let at = 0;
  for (const [name, data] of Object.entries(files)) {
    const n = Buffer.from(name), crc = crc32(data), head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(0, 8); head.writeUInt16LE(0, 10); head.writeUInt16LE(0x21, 12);
    head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(n.length, 26); head.writeUInt16LE(0, 28);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x0800, 8); dir.writeUInt16LE(0, 10); dir.writeUInt16LE(0, 12); dir.writeUInt16LE(0x21, 14);
    dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(data.length, 24); dir.writeUInt16LE(n.length, 28); dir.writeUInt32LE(at, 42);
    local.push(head, n, data); central.push(dir, n);
    at += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22), count = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, cd, end]);
}

const ICON = () => readFileSync(new URL("../../public/icon192.png", import.meta.url));

/** The .pkpass file. `cert`/`key` are the Pass Type ID certificate and key (PEM), `wwdr` Apple's intermediate certificate. */
export function applePass(p, { passTypeId, teamId, cert, key, wwdr }) {
  const field = (k, value, extra = {}) => ({ key: k, label: label(k, p.lang), value: String(value), ...extra });
  const pass = {
    formatVersion: 1, passTypeIdentifier: passTypeId, teamIdentifier: teamId, serialNumber: p.serial, organizationName: "SilkRoad", description: p.title, logoText: "SilkRoad",
    foregroundColor: "rgb(255,255,255)", labelColor: "rgb(200,214,240)", backgroundColor: "rgb(11,27,58)",
    relevantDate: `${p.date}T${p.time}:00+05:00`, voided: p.used || undefined,
    eventTicket: {
      primaryFields: [{ key: "title", label: "SilkRoad", value: p.title }],
      secondaryFields: [field("date", p.date, { dateStyle: "PKDateStyleMedium" }), field("time", p.time)],
      auxiliaryFields: [field("guests", p.guests), ...(p.onsite ? [field("onsiteDue", `${p.onsite} UZS`)] : [])],
      backFields: [field("name", p.name), ...(p.place ? [field("where", p.place)] : []), { key: "code", label: label("ticket", p.lang), value: p.code }, { key: "link", label: "SilkRoad", value: p.link }],
    },
    barcodes: [{ format: "PKBarcodeFormatQR", message: p.scan, messageEncoding: "iso-8859-1", altText: p.code }],
    ...(p.point && { locations: [{ latitude: p.point.lat, longitude: p.point.lng }] }),
  };
  const icon = ICON(), files = { "pass.json": Buffer.from(JSON.stringify(pass)), "icon.png": icon, "icon@2x.png": icon, "logo.png": icon };
  const manifest = Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(files).map(([n, d]) => [n, createHash("sha1").update(d).digest("hex")]))));
  return zip({ ...files, "manifest.json": manifest, signature: cmsSign(manifest, { cert, key, chain: [wwdr] }) });
}
