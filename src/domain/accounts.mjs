// Provider accounts: access keys, sessions, one-time links and passkeys. Only hashes of secrets are stored.
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { randomInt, timingSafeEqual } from "node:crypto";
import { PROVIDER_TYPES } from "../lib/i18n.mjs";
import { cleanEmail, cleanPhone } from "./mail.mjs";
import { ago, bad, DAY, fail, id, known, secret, sha256 } from "../lib/util.mjs";
import { BANK_HOLD_HOURS, cleanName, FRESH_MIN } from "./trust.mjs";

const SESSION_DAYS = 30, CHALLENGE_MIN = 5, LINK_MIN = 15, MAX_PASSKEYS = 10;

/** Proof that server code, not a visitor, chose this provider (Telegram, background jobs). It can never arrive in a request. */
class HostRef {
  #id;
  constructor(hostId) { this.#id = hostId; }
  static read(v) { return v instanceof HostRef ? v.#id : null; }
}
export const asHost = (hostId) => new HostRef(hostId);

const CODE_MIN = 10, CODE_TRIES = 5;
const codeHash = (email, code) => sha256(`${String(email).toLowerCase()}|${code}`);
const codeFailed = () => fail(401, "Kod noto‘g‘ri yoki eskirgan", "code");

/** A change that decides where money or sign-in codes go asks for a fresh sign-in first (NIST SP 800-63B-4 reauthentication). */
const stale = () => fail(403, "Xavfsizlik uchun shaxsingizni qayta tasdiqlang: passkey, emailga kelgan kod yoki zaxira havola", "reauth");

export function createAccounts({ db, audit, site, events = { emit() {} } }) {
  /** Tells the provider, at the confirmed address, about a change to the account. Nothing secret travels in it. */
  const alert = (hostId, what) => events.emit("security", { hostId, what });
  /** Spends a code: it must be the newest of its kind for that address, unexpired, and within its tries. */
  async function useCode(email, code, purpose, hostId = null) {
    const c = typeof email === "string" && /^\d{6}$/.test(String(code ?? "").trim()) ? await db.one("SELECT * FROM login_codes WHERE lower(email)=lower(?) AND purpose=? AND expires_at > now() AND (?::text IS NULL OR host_id=?) ORDER BY id DESC LIMIT 1", email.trim(), purpose, hostId, hostId) : null;
    if (!c) throw codeFailed();
    const r = await db.one("UPDATE login_codes SET attempts=attempts+1 WHERE id=? AND attempts < ? RETURNING attempts", c.id, CODE_TRIES);
    if (!r || !timingSafeEqual(codeHash(email.trim(), String(code).trim()), c.code_hash)) throw codeFailed();
    await db.run("DELETE FROM login_codes WHERE host_id=? AND purpose=?", c.host_id, purpose);
    return c.host_id;
  }
  const denied = () => fail(401, "Kirish havolasi noto‘g‘ri yoki eskirgan", "auth");
  const future = (ms) => new Date(Date.now() + ms).toISOString();

  async function authHost(credential) {
    const ref = HostRef.read(credential);
    if (ref) return (await db.one("SELECT * FROM hosts WHERE id=?", ref)) ?? (() => { throw denied(); })();
    if (typeof credential !== "string" || credential.length < 20 || credential.length > 100) throw denied();
    const h = sha256(credential);
    const host = credential.startsWith("s_")
      ? await db.one("SELECT h.*, s.member_id FROM sessions s JOIN hosts h ON h.id=s.host_id WHERE s.token_hash=? AND s.expires_at > now()", h)
      : await db.one("SELECT * FROM hosts WHERE key_hash=?", h);
    if (!host) throw denied();
    // A team member's session: the provider's cabinet, in the member's role.
    if (host.member_id) {
      const m = await db.one("SELECT id, name, role FROM team_members WHERE id=?", host.member_id);
      if (!m) throw denied();
      host.member = m;
    }
    delete host.member_id;
    return host;
  }
  async function openSession(hostId, label = "") {
    const token = "s_" + secret();
    await db.run("INSERT INTO sessions (token_hash,host_id,label,expires_at,fresh_until) VALUES (?,?,?,?,?)", sha256(token), hostId, label.slice(0, 60), future(SESSION_DAYS * DAY), future(FRESH_MIN * 60e3));
    // Twenty devices are plenty; the oldest ones are signed out.
    await db.run("DELETE FROM sessions WHERE host_id=? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE host_id=? ORDER BY created_at DESC LIMIT 20)", hostId, hostId);
    return { token, maxAge: SESSION_DAYS * 86400, host: await brief(hostId) };
  }
  const isFresh = async (credential) => typeof credential !== "string" || !credential.startsWith("s_") || Boolean(await db.one("SELECT 1 FROM sessions WHERE token_hash=? AND fresh_until > now()", sha256(credential)));
  /**
   * The provider behind a credential, if it was confirmed within FRESH_MIN minutes. Server code (HostRef) and the access key
   * itself, the strongest secret there is, always count as fresh; a session counts only after a sign-in or a new confirmation.
   */
  async function freshHost(credential) {
    const h = await authHost(credential);
    if (!(await isFresh(credential))) throw stale();
    return h;
  }
  /** After a passkey, a code or the backup key: this session may make sensitive changes for a few minutes. */
  async function refresh(credential, hostId) {
    if (typeof credential === "string" && credential.startsWith("s_")) await db.run("UPDATE sessions SET fresh_until=? WHERE token_hash=? AND host_id=?", future(FRESH_MIN * 60e3), sha256(credential), hostId);
    await audit(hostId, "reauthenticated", hostId);
    return { ok: true, fresh_min: FRESH_MIN };
  }
  const brief = (hostId) => db.one("SELECT id, name, type FROM hosts WHERE id=?", hostId);

  async function challenge(text, hostId = null) {
    const cid = id("c_");
    await db.run("DELETE FROM challenges WHERE expires_at < now()");
    await db.run("INSERT INTO challenges (id,challenge,host_id,expires_at) VALUES (?,?,?,?)", cid, text, hostId, future(CHALLENGE_MIN * 60e3));
    return cid;
  }
  /** Each challenge works once. */
  const spend = (cid) => db.one("DELETE FROM challenges WHERE id=? AND expires_at > now() RETURNING challenge, host_id", String(cid ?? "").slice(0, 64));
  const passkeyFailed = () => fail(401, "Passkey tasdiqlanmadi. Qayta urinib ko‘ring", "auth");

  const api = {
    authHost,
    async createHost(name, { telegramChat = null, demo = false, type = "artisan" } = {}) {
      if (!known(PROVIDER_TYPES, type)) throw bad("Faoliyat turi noto‘g‘ri");
      const h = { id: id("h_"), key: secret(), name: cleanName(name, "Ism", 60) };
      await db.run("INSERT INTO hosts (id,key_hash,name,telegram_chat,demo,type) VALUES (?,?,?,?,?,?)", h.id, sha256(h.key), h.name, telegramChat, demo, type);
      return h; // the only time the key can be read
    },
    hostByTelegram: (chat) => db.one("SELECT * FROM hosts WHERE telegram_chat=?", String(chat)),

    async signIn(key, label) {
      if (typeof key !== "string" || key.startsWith("s_")) throw denied();
      const h = await authHost(key);
      return openSession(h.id, label);
    },
    openSession,
    async signOut(token) { if (typeof token === "string") await db.run("DELETE FROM sessions WHERE token_hash=?", sha256(token)); return { ok: true }; },
    /** Signs out every device and replaces the access key, for a lost phone or a leaked link. */
    async rotateKey(credential) {
      const h = await freshHost(credential), key = secret(); // otherwise a stolen session could lock the owner out
      await db.tx(async () => {
        await db.run("UPDATE hosts SET key_hash=?, calendar_hash=NULL WHERE id=?", sha256(key), h.id);
        await db.run("DELETE FROM sessions WHERE host_id=?", h.id);
        await db.run("DELETE FROM challenges WHERE host_id=?", h.id); // links already on their way stop working too
        await audit(h.id, "key_rotated", h.id);
      });
      alert(h.id, "key_rotated");
      return { key };
    },
    /** A one-time sign-in link, e.g. sent by the Telegram bot. */
    async loginLink(credential) {
      const h = await authHost(credential), token = "l_" + secret();
      await db.run("INSERT INTO challenges (id,challenge,host_id,expires_at) VALUES (?,?,?,?)", sha256(token).toString("hex"), "link", h.id, future(LINK_MIN * 60e3));
      return token;
    },
    async useLink(token, label) {
      if (typeof token !== "string" || !token.startsWith("l_")) throw denied();
      const c = await spend(sha256(token).toString("hex"));
      if (c?.challenge !== "link") throw denied();
      return openSession(c.host_id, label);
    },
    /** A private address for Google, Apple or Outlook calendars. A new one replaces the old one. */
    async calendarLink(credential) {
      const h = await authHost(credential), token = secret();
      await db.run("UPDATE hosts SET calendar_hash=? WHERE id=?", sha256(token), h.id);
      await audit(h.id, "calendar_link", h.id);
      return token;
    },
    async hostByCalendar(token) {
      const h = typeof token === "string" ? await db.one("SELECT id, name FROM hosts WHERE calendar_hash=?", sha256(token)) : null;
      if (!h) throw denied();
      return h;
    },
    /** Confirmed guests call this number, so replacing one needs a fresh sign-in: a stolen session cannot put a scammer's phone there. */
    async setContact(credential, { phone }) {
      let h = await authHost(credential);
      const next = cleanPhone(phone);
      if (next === h.phone) return { ok: true };
      if (h.phone) h = await freshHost(credential);
      await db.run("UPDATE hosts SET phone=? WHERE id=?", next, h.id);
      await audit(h.id, "phone_changed", h.id);
      if (h.phone) alert(h.id, "phone_changed");
      return { ok: true };
    },
    /** The provider's bank details, for the payout list. Empty removes them. */
    /** Needs a fresh sign-in, and a new account receives nothing for BANK_HOLD_HOURS: time for the owner to see the alert. */
    async setBank(credential, { account, mfo, holder } = {}) {
      const h = await freshHost(credential), a = String(account ?? "").replace(/[\s-]/g, ""), m = String(mfo ?? "").replace(/\s/g, "");
      if (!a && !m) {
        await db.run("UPDATE hosts SET bank_account=NULL, bank_mfo=NULL, bank_holder=NULL, bank_changed_at=now() WHERE id=?", h.id);
        if (h.bank_account) { await audit("host", "bank_removed", h.id); alert(h.id, "bank_removed"); }
        return { ok: true };
      }
      if (!/^\d{20}$/.test(a)) throw fail(400, "Hisob raqami 20 ta raqam bo‘lsin");
      if (!/^\d{5}$/.test(m)) throw fail(400, "Bank kodi (MFO) 5 ta raqam bo‘lsin");
      const who = holder == null || String(holder).trim() === "" ? h.name : cleanName(String(holder), "Hisob egasi", 80);
      if (a === h.bank_account && m === h.bank_mfo && who === h.bank_holder) return { ok: true };
      await db.run("UPDATE hosts SET bank_account=?, bank_mfo=?, bank_holder=?, bank_changed_at=now() WHERE id=?", a, m, who, h.id);
      await audit("host", "bank_changed", h.id);
      alert(h.id, "bank_changed");
      return { ok: true };
    },
    /** An address counts only after its owner opened the link sent to it. An empty one removes it. */
    async askEmail(credential, value) {
      const email = cleanEmail(value), h = await freshHost(credential); // sign-in codes go to this address
      if (!email) {
        await db.run("UPDATE hosts SET email=NULL WHERE id=?", h.id);
        if (h.email) { await audit(h.id, "email_removed", h.id); events.emit("security", { hostId: h.id, what: "email_removed", to: h.email }); }
        return {};
      }
      const token = "e_" + secret();
      await db.run("INSERT INTO challenges (id,challenge,host_id,expires_at) VALUES (?,?,?,?)", sha256(token).toString("hex"), `email:${email}`, h.id, future(3600e3));
      return { email, token };
    },
    async confirmEmail(token) {
      const c = typeof token === "string" && token.startsWith("e_") ? await spend(sha256(token).toString("hex")) : null;
      if (!c?.challenge.startsWith("email:")) throw denied();
      const email = c.challenge.slice(6), before = (await db.one("SELECT email FROM hosts WHERE id=?", c.host_id))?.email;
      try { await db.run("UPDATE hosts SET email=? WHERE id=?", email, c.host_id); } catch (e) { if (e.code === "23505") throw fail(409, "Bu email boshqa kabinetga ulangan"); throw e; }
      await audit(c.host_id, "email_confirmed", c.host_id);
      if (before && before.toLowerCase() !== email.toLowerCase()) events.emit("security", { hostId: c.host_id, what: "email_changed", to: before });
      return { ok: true };
    },
    // ---- six-digit codes by e-mail -------------------------------------------------------------------
    /** A new code replaces older ones of the same kind. Returned once, to be e-mailed; only its hash is kept. */
    async emailCode(hostId, email, purpose = "login") {
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      await db.run("DELETE FROM login_codes WHERE host_id=? AND purpose=?", hostId, purpose);
      await db.run("INSERT INTO login_codes (host_id,purpose,email,code_hash,expires_at) VALUES (?,?,?,?,?)", hostId, purpose, email, codeHash(email, code), future(CODE_MIN * 60e3));
      return code;
    },
    /** Signs in with the code from the e-mail. Five tries per code; every failure looks the same. */
    async signInWithCode(email, code, label) {
      const host = await useCode(email, code, "login");
      return openSession(host, label);
    },
    /** Confirms the provider's own address with the code sent to it. */
    async verifyEmailCode(credential, code) {
      const h = await authHost(credential), c = await db.one("SELECT email FROM login_codes WHERE host_id=? AND purpose='verify' ORDER BY id DESC LIMIT 1", h.id);
      if (!c) throw codeFailed();
      await useCode(c.email, code, "verify", h.id);
      const before = h.email;
      try { await db.run("UPDATE hosts SET email=? WHERE id=?", c.email, h.id); } catch (e) { if (e.code === "23505") throw fail(409, "Bu email boshqa kabinetga ulangan"); throw e; }
      await audit(h.id, "email_confirmed", h.id);
      if (before && before.toLowerCase() !== c.email.toLowerCase()) events.emit("security", { hostId: h.id, what: "email_changed", to: before });
      return { ok: true, email: c.email };
    },
    hostByEmail: (email) => db.one("SELECT id, email FROM hosts WHERE lower(email)=lower(?)", email),
    async account(credential) {
      const h = await authHost(credential);
      return {
        fresh: await isFresh(credential),
        bank_hold_until: h.bank_account && h.bank_changed_at && +new Date(h.bank_changed_at) + BANK_HOLD_HOURS * 3600e3 > Date.now() ? new Date(+new Date(h.bank_changed_at) + BANK_HOLD_HOURS * 3600e3).toISOString() : null,
        id: h.id, name: h.name, type: h.type, verified: Boolean(h.verified_at), suspended: Boolean(h.suspended_at), telegram: Boolean(h.telegram_chat), calendar: Boolean(h.calendar_hash), phone: h.phone, email: h.email, profile: { bio: h.bio, languages: h.languages, avatar: h.avatar, translated: Object.keys(h.bio_i18n ?? {}).length }, bank: h.bank_account ? { account: h.bank_account, mfo: h.bank_mfo, holder: h.bank_holder } : null,
        sessions: await db.all("SELECT label, created_at FROM sessions WHERE host_id=? AND expires_at > now() ORDER BY created_at DESC", h.id),
        passkeys: await db.all("SELECT id, created_at FROM passkeys WHERE host_id=? ORDER BY created_at", h.id),
      };
    },

    // ---- passkeys ------------------------------------------------------------------------------
    async passkeyRegisterOptions(credential) {
      const h = await freshHost(credential); // a stolen session must not be able to add its own way in
      const have = await db.all("SELECT id, transports FROM passkeys WHERE host_id=?", h.id);
      if (have.length >= MAX_PASSKEYS) throw fail(409, `Ko‘pi bilan ${MAX_PASSKEYS} ta passkey`);
      const options = await generateRegistrationOptions({
        rpName: "SilkRoad Experience OS", rpID: site.rpId, userName: h.name, userDisplayName: h.name, userID: new TextEncoder().encode(h.id), attestationType: "none",
        excludeCredentials: have.map((c) => ({ id: c.id, transports: c.transports })), authenticatorSelection: { residentKey: "required", userVerification: "required" },
      });
      return { id: await challenge(options.challenge, h.id), options };
    },
    async passkeyRegister(credential, body) {
      const h = await authHost(credential), c = await spend(body?.id);
      if (!c || c.host_id !== h.id || /^(email|reauth):/.test(c.challenge)) throw passkeyFailed();
      let v;
      try { v = await verifyRegistrationResponse({ response: body.response, expectedChallenge: c.challenge, expectedOrigin: site.origin, expectedRPID: site.rpId, requireUserVerification: true }); } catch { throw passkeyFailed(); }
      if (!v.verified) throw passkeyFailed();
      const k = v.registrationInfo.credential;
      const r = await db.run("INSERT INTO passkeys (id,host_id,public_key,counter,transports) VALUES (?,?,?,?,?) ON CONFLICT (id) DO NOTHING", k.id, h.id, Buffer.from(k.publicKey), k.counter, JSON.stringify(k.transports ?? []));
      if (!r.changes) throw fail(409, "Bu passkey allaqachon qo‘shilgan");
      await audit(h.id, "passkey_added", h.id);
      alert(h.id, "passkey_added");
      return { ok: true };
    },
    async passkeyRemove(credential, pid) {
      const h = await freshHost(credential);
      const r = await db.run("DELETE FROM passkeys WHERE id=? AND host_id=?", String(pid ?? ""), h.id);
      if (r.changes) { await audit(h.id, "passkey_removed", h.id); alert(h.id, "passkey_removed"); }
      return { ok: true };
    },
    async passkeyLoginOptions() {
      const options = await generateAuthenticationOptions({ rpID: site.rpId, userVerification: "required" });
      return { id: await challenge(options.challenge), options };
    },
    async passkeyLogin(body, label) {
      const c = await spend(body?.id);
      const k = c && c.challenge !== "link" && !c.host_id && (await db.one("SELECT * FROM passkeys WHERE id=?", String(body.response?.id ?? "").slice(0, 2000)));
      if (!k) throw passkeyFailed();
      let v;
      try {
        v = await verifyAuthenticationResponse({ response: body.response, expectedChallenge: c.challenge, expectedOrigin: site.origin, expectedRPID: site.rpId, requireUserVerification: true,
          credential: { id: k.id, publicKey: new Uint8Array(k.public_key), counter: k.counter, transports: k.transports } });
      } catch { throw passkeyFailed(); }
      if (!v.verified) throw passkeyFailed();
      await db.run("UPDATE passkeys SET counter=? WHERE id=?", v.authenticationInfo.newCounter, k.id);
      return openSession(k.host_id, label);
    },
    // ---- confirming again, for sensitive changes ---------------------------------------------------
    freshHost,
    /** Which ways this provider has to confirm again. The address is shown only in part. */
    async reauthWays(credential) {
      const h = await authHost(credential);
      return { fresh: await isFresh(credential), passkey: Boolean(await db.one("SELECT 1 FROM passkeys WHERE host_id=? LIMIT 1", h.id)), email: h.email ? h.email.replace(/^(.)[^@]*(@.*)$/, "$1•••$2") : null, key: true };
    },
    /** A passkey prompt bound to this provider: only their own passkeys are offered and accepted. */
    async reauthOptions(credential) {
      const h = await authHost(credential), have = await db.all("SELECT id, transports FROM passkeys WHERE host_id=?", h.id);
      if (!have.length) throw fail(409, "Passkey yo‘q. Emailga kod yoki zaxira havoladan foydalaning", "auth");
      const options = await generateAuthenticationOptions({ rpID: site.rpId, userVerification: "required", allowCredentials: have.map((c) => ({ id: c.id, transports: c.transports })) });
      return { id: await challenge(`reauth:${options.challenge}`, h.id), options };
    },
    async reauthPasskey(credential, body) {
      const h = await authHost(credential), c = await spend(body?.id);
      const k = c?.host_id === h.id && c.challenge.startsWith("reauth:") && (await db.one("SELECT * FROM passkeys WHERE id=? AND host_id=?", String(body.response?.id ?? "").slice(0, 2000), h.id));
      if (!k) throw passkeyFailed();
      let v;
      try {
        v = await verifyAuthenticationResponse({ response: body.response, expectedChallenge: c.challenge.slice(7), expectedOrigin: site.origin, expectedRPID: site.rpId, requireUserVerification: true,
          credential: { id: k.id, publicKey: new Uint8Array(k.public_key), counter: k.counter, transports: k.transports } });
      } catch { throw passkeyFailed(); }
      if (!v.verified) throw passkeyFailed();
      await db.run("UPDATE passkeys SET counter=? WHERE id=?", v.authenticationInfo.newCounter, k.id);
      return refresh(credential, h.id);
    },
    /** A code to the confirmed address only; returned once, to be e-mailed. */
    async reauthCode(credential) {
      const h = await authHost(credential);
      if (!h.email) throw fail(409, "Tasdiqlangan email yo‘q. Passkey yoki zaxira havoladan foydalaning", "email");
      return { email: h.email, code: await api.emailCode(h.id, h.email, "reauth") };
    },
    async reauthWithCode(credential, code) {
      const h = await authHost(credential);
      if (!h.email) throw codeFailed();
      await useCode(h.email, code, "reauth", h.id);
      return refresh(credential, h.id);
    },
    /** The backup link holds the access key; typing it proves the same as signing in with it. */
    async reauthWithKey(credential, key) {
      const h = await authHost(credential);
      if (typeof key !== "string" || key.startsWith("s_") || key.length < 20 || key.length > 100 || !timingSafeEqual(sha256(key), h.key_hash)) throw denied();
      return refresh(credential, h.id);
    },
    /** Housekeeping. */
    cleanAccounts: async () => { await db.run("DELETE FROM sessions WHERE expires_at < now()"); await db.run("DELETE FROM challenges WHERE expires_at < ?", ago(0)); },
  };
  return api;
}
