// Counts who uses the platform each day: visitors who open a page, travellers, providers and agencies who are signed in.
// Each person is written once a day as a keyed hash, so the dashboard can count daily, weekly and monthly users
// without keeping an e-mail, IP address or account id. Crawlers and link previews are not counted.
import { createHash, createHmac, randomBytes } from "node:crypto";
import { today } from "../lib/util.mjs";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|node-fetch|headless|lighthouse|monitor/i;
const sha256 = (s) => createHash("sha256").update(s).digest();

export function createActivity({ db }) {
  let salt = null, day = null, seen = new Set(), who = new Map();
  async function secret() {
    if (salt) return salt;
    const row = await db.one("SELECT v FROM settings WHERE k='activity_salt'");
    if (row) return (salt = String(row.v).replace(/"/g, ""));
    const fresh = randomBytes(24).toString("hex");
    await db.run("INSERT INTO settings (k,v) VALUES ('activity_salt',?) ON CONFLICT (k) DO NOTHING", JSON.stringify(fresh));
    return (salt = String((await db.one("SELECT v FROM settings WHERE k='activity_salt'")).v).replace(/"/g, ""));
  }
  /** A new day forgets yesterday's memory and drops rows older than 400 days. */
  function roll() {
    const d = today();
    if (d === day) return d;
    day = d; seen = new Set(); who = new Map();
    db.run("DELETE FROM activity WHERE day < ?::date - 400", d).catch(() => {});
    return d;
  }
  async function mark(audience, raw) {
    const d = roll(), mem = `${audience}|${raw}`;
    if (seen.has(mem)) return;
    seen.add(mem);
    if (seen.size > 200_000) seen = new Set(); // memory stays bounded; the database ignores repeats anyway
    const actor = createHmac("sha256", await secret()).update(`${audience}:${raw}`).digest("base64url").slice(0, 22);
    await db.run("INSERT INTO activity (day, audience, actor) VALUES (?,?,?) ON CONFLICT DO NOTHING", d, audience, actor);
  }
  /** Who a session cookie belongs to, looked up once a day per cookie. */
  async function owner(kind, token) {
    roll();
    const k = `${kind}|${token}`;
    if (who.has(k)) return who.get(k);
    const h = sha256(token);
    const row = kind === "host" ? await db.one("SELECT host_id id FROM sessions WHERE token_hash=?", h)
      : kind === "guest" ? await db.one("SELECT email id FROM guest_sessions WHERE token_hash=? AND expires_at > now()", h)
      : await db.one("SELECT reseller_id id FROM agency_sessions WHERE token_hash=? AND expires_at > now()", h);
    const id = row?.id ? String(row.id).toLowerCase() : null;
    if (who.size > 50_000) who = new Map();
    who.set(k, id);
    return id;
  }
  return {
    /** One request: a page opened by a person, and any session cookies it carries. Never throws, never waits the request. */
    track({ page, ip, ua = "", host, guest, agency }) {
      if (BOT.test(ua)) return;
      (async () => {
        if (page) await mark("visitor", `${ip}|${ua}`);
        for (const [kind, token] of [["host", host], ["guest", guest], ["agency", agency]]) if (token) { const id = await owner(kind, token); if (id) await mark(kind, id); }
      })().catch(() => {});
    },
  };
}
