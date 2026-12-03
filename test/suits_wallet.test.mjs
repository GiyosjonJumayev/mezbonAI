// What an offer suits (food rules, access, children, a woman host), and the ticket in Google Wallet and Apple Wallet.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign, verify } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { children, ctx, int, nul, oid, read, seq, set, tlv, utcTime, utf8 } from "../src/lib/der.mjs";
import { loadConfig } from "../src/config.mjs";
import { req, serve, setup, status } from "./helpers.mjs";

test("a provider says what an offer suits, travellers filter on it, and nothing else can be claimed", async () => {
  const s = await setup();
  const { core, host, l } = s;
  await status(core.updateListing(host.key, l.id, { suits: ["halal", "free beer"] }), 400);
  await status(core.updateListing(host.key, l.id, { suits: "halal" }), 400);
  await core.updateListing(host.key, l.id, { suits: ["kids", "halal", "halal"] });
  assert.deepEqual((await core.listing(l.id)).suits, ["halal", "kids"], "kept once, in a fixed order");
  const find = async (suits) => (await core.search({ suits }, async () => new Map())).map((x) => x.id);
  assert.deepEqual(await find("halal"), [l.id]);
  assert.deepEqual(await find("halal,kids"), [l.id], "every chosen need must hold");
  assert.deepEqual(await find("halal,wheelchair"), []);
  assert.deepEqual(await find("nonsense"), [l.id], "an unknown word filters nothing");
  await core.updateListing(host.key, l.id, { suits: [] });
  assert.deepEqual(await find("halal"), []);
});

test("the search page and the API take the same filter", async () => {
  const s = await serve();
  const h = await s.core.createHost("Zulfiya"), l = await s.publishListing(h.key);
  await s.core.updateListing(h.key, l.id, { suits: ["women", "vegetarian"] });
  assert.deepEqual((await s.get("/api/config")).suits, ["halal", "vegetarian", "wheelchair", "kids", "women"]);
  assert.equal((await s.get("/api/listings?suits=women")).length, 1);
  assert.equal((await s.get("/api/listings?suits=wheelchair")).length, 0);
});

// ---- wallets --------------------------------------------------------------------------------------
const dir = () => mkdtempSync(path.join(os.tmpdir(), "silkroad-wallet-"));
/** A self-signed certificate, made here so no key is kept in the repository. */
function selfSigned(name) {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const who = seq(set(seq(oid("2.5.4.3"), utf8(name)))), alg = seq(oid("1.2.840.113549.1.1.11"), nul());
  const tbs = seq(ctx(0, int(2)), int(0x1234abcd), alg, who, seq(utcTime(new Date(Date.now() - 864e5)), utcTime(new Date(Date.now() + 365 * 864e5))), who, publicKey.export({ type: "spki", format: "der" }));
  const der = seq(tbs, alg, tlv(0x03, Buffer.from([0]), sign("sha256", tbs, privateKey)));
  return { pem: `-----BEGIN CERTIFICATE-----\n${der.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END CERTIFICATE-----\n`, key: privateKey.export({ type: "pkcs8", format: "pem" }), publicKey };
}
async function confirmed(s) {
  const h = await s.core.createHost("Rustam"), l = await s.publishListing(h.key);
  const b = await (await s.post("/api/bookings", { ...req(l, { lang: "en" }) })).json();
  return { h, b, confirm: async () => { await s.payTest(b.token); await s.core.decide(h.key, (await s.core.bookingId(b.token)), true); return s.core.guestBooking(b.token); } };
}
/** The entries of a zip whose files are stored, as a .pkpass is. */
function unzip(buf) {
  const out = {};
  for (let at = 0; buf.readUInt32LE(at) === 0x04034b50;) {
    const size = buf.readUInt32LE(at + 18), n = buf.readUInt16LE(at + 26), x = buf.readUInt16LE(at + 28), name = buf.subarray(at + 30, at + 30 + n).toString();
    out[name] = buf.subarray(at + 30 + n + x, at + 30 + n + x + size);
    at += 30 + n + x + size;
  }
  return out;
}

test("Google Wallet: a confirmed ticket becomes a signed save link with the same QR code the provider scans", async () => {
  const d = dir(), { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 }), file = path.join(d, "sa.json");
  writeFileSync(file, JSON.stringify({ client_email: "wallet@silkroad-test.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) }));
  const s = await serve({ env: { GOOGLE_WALLET_ISSUER_ID: "3388000000022", GOOGLE_WALLET_KEY_FILE: file } });
  assert.deepEqual((await s.get("/api/config")).wallet, { google: true, apple: false });
  const { b, confirm } = await confirmed(s);
  assert.equal((await s.post(`/api/bookings/${b.token}/wallet/google`)).status, 409, "no ticket before the provider says yes");
  const seen = await confirm();
  const { url } = await (await s.post(`/api/bookings/${b.token}/wallet/google`)).json();
  assert.ok(url.startsWith("https://pay.google.com/gp/v/save/"));
  const [head, body, sig] = url.split("/").at(-1).split(".");
  assert.ok(verify("RSA-SHA256", Buffer.from(`${head}.${body}`), publicKey, Buffer.from(sig, "base64url")), "signed with the issuer's key");
  const jwt = JSON.parse(Buffer.from(body, "base64url"));
  assert.equal(jwt.aud, "google");
  assert.equal(jwt.iss, "wallet@silkroad-test.iam.gserviceaccount.com");
  const o = jwt.payload.genericObjects[0];
  assert.ok(o.id.startsWith("3388000000022.") && o.classId === "3388000000022.silkroad_ticket");
  assert.equal(o.barcode.value, `http://localhost:4321/mezbon#chipta/${seen.ticket.code}`);
  assert.ok(!JSON.stringify(jwt).includes(b.token.slice(0, 8)), "Google keeps the pass: no part of the booking secret goes there");
  assert.equal((await s.post("/api/bookings/nope/wallet/google")).status, 404);
  const off = await serve();
  assert.equal((await off.post(`/api/bookings/${b.token}/wallet/google`)).status, 404, "off without keys");
});

test("Apple Wallet: the .pkpass carries the ticket, a manifest of every file and a CMS signature that checks", async () => {
  const d = dir(), pass = selfSigned("Pass Type ID: pass.test.silkroad"), wwdr = selfSigned("Test WWDR");
  for (const [n, v] of [["cert.pem", pass.pem], ["key.pem", pass.key], ["wwdr.pem", wwdr.pem]]) writeFileSync(path.join(d, n), v);
  const s = await serve({ env: { APPLE_PASS_TYPE_ID: "pass.test.silkroad", APPLE_TEAM_ID: "ABCDE12345", APPLE_PASS_CERT: path.join(d, "cert.pem"), APPLE_PASS_KEY: path.join(d, "key.pem"), APPLE_WWDR_CERT: path.join(d, "wwdr.pem") } });
  assert.deepEqual((await s.get("/api/config")).wallet, { google: false, apple: true });
  const { b, confirm } = await confirmed(s);
  assert.equal((await fetch(`${s.base}/api/bookings/${b.token}/ticket.pkpass`)).status, 409);
  const seen = await confirm();
  const r = await fetch(`${s.base}/api/bookings/${b.token}/ticket.pkpass`);
  assert.equal(r.headers.get("content-type"), "application/vnd.apple.pkpass");
  const files = unzip(Buffer.from(await r.arrayBuffer()));
  assert.deepEqual(Object.keys(files).sort(), ["icon.png", "icon@2x.png", "logo.png", "manifest.json", "pass.json", "signature"]);
  const p = JSON.parse(files["pass.json"]);
  assert.equal(p.passTypeIdentifier, "pass.test.silkroad");
  assert.equal(p.barcodes[0].message, `http://localhost:4321/mezbon#chipta/${seen.ticket.code}`);
  assert.equal(p.relevantDate, `${seen.date}T${seen.time}:00+05:00`, "Tashkent time");
  const manifest = JSON.parse(files["manifest.json"]);
  for (const [n, hash] of Object.entries(manifest)) assert.equal(createHash("sha1").update(files[n]).digest("hex"), hash, n);
  // The signature: signed attributes carry the manifest's digest and are signed by the pass certificate.
  const sigDer = files.signature, top = read(sigDer), signedData = read(sigDer, children(sigDer, top)[1].start);
  const parts = children(sigDer, signedData), certs = children(sigDer, parts[3]), signer = children(sigDer, children(sigDer, parts[4])[0]);
  assert.equal(certs.length, 2, "the pass certificate and the intermediate");
  const attrs = signer[3], digestAttr = children(sigDer, attrs).map((a) => children(sigDer, a)).find(([o]) => o.raw.equals(oid("1.2.840.113549.1.9.4")));
  assert.ok(sigDer.subarray(children(sigDer, digestAttr[1])[0].start, children(sigDer, digestAttr[1])[0].end).equals(createHash("sha256").update(files["manifest.json"]).digest()));
  const signedAttrs = Buffer.concat([Buffer.from([0x31]), attrs.raw.subarray(1)]), sigValue = signer[5];
  assert.ok(verify("sha256", signedAttrs, pass.publicKey, sigDer.subarray(sigValue.start, sigValue.end)), "the signature checks with the pass certificate");
});

test("a wallet key that cannot be read stops the start instead of failing quietly", () => {
  const c = loadConfig({ DATABASE_URL: "x", GOOGLE_WALLET_ISSUER_ID: "3388000000022", GOOGLE_WALLET_KEY_FILE: path.join(dir(), "missing.json"), APPLE_PASS_TYPE_ID: "pass.x", APPLE_TEAM_ID: "ABCDE12345", APPLE_PASS_CERT: path.join(dir(), "none.pem") });
  assert.ok(c.problems.some((p) => p.startsWith("GOOGLE_WALLET_KEY_FILE")));
  assert.ok(c.problems.some((p) => p.startsWith("APPLE_PASS_CERT")));
  assert.equal(c.googleWallet, null);
  assert.equal(c.appleWallet, null);
});
