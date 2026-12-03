// Platform administration: verification, moderation, refunds, payouts, audit trail and data retention.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { asHost } from "./accounts.mjs";
import { totpChecker } from "../lib/totp.mjs";
import { BANK_HOLD_HOURS } from "./trust.mjs";
import { ago, DAY, fail, notFound, safeEqual, today, addDays } from "../lib/util.mjs";
import { unlink } from "node:fs/promises";
import path from "node:path";

const SESSION_HOURS = 8;

/** Signed, self-expiring administrator sessions. Changing ADMIN_KEY ends all of them. */
export function adminSessions(adminKey, totpSecret) {
  const code = totpSecret && totpChecker(totpSecret);
  const sign = (s) => createHmac("sha256", `admin-session:${adminKey}:${totpSecret ?? ""}`).update(s).digest("base64url");
  return {
    maxAge: SESSION_HOURS * 3600,
    twoStep: Boolean(code),
    open(key, otp) {
      const right = Boolean(adminKey) && typeof key === "string" && safeEqual(key, adminKey);
      // The same answer for a wrong key and a wrong code, and a code is only spent when the key is right.
      if (!right || (code && !code(otp))) throw fail(401, code ? "Kalit yoki kod noto‘g‘ri" : "Ma’muriyat kaliti noto‘g‘ri", "auth");
      const body = `${Date.now() + SESSION_HOURS * 3600e3}.${randomBytes(9).toString("base64url")}`;
      return `${body}.${sign(body)}`;
    },
    check(token) {
      const m = adminKey && /^(\d{13}\.[\w-]{12})\.([\w-]{43})$/.exec(token ?? "");
      if (!m || Number(m[1].split(".")[0]) < Date.now() || !timingSafeEqual(Buffer.from(m[2]), Buffer.from(sign(m[1])))) throw fail(401, "Qaytadan kiring", "auth");
    },
  };
}

export function createAdmin({ db, accounts, payments, audit, events, config }) {
  /** Chat photos and videos of removed conversations. */
  const removeMedia = (files) => Promise.all(files.map((f) => unlink(path.join(config.dataDir, "media", path.basename(f))).catch(() => {})));
  /** Open pages should not keep showing what is no longer on sale. */
  const hostChanged = async (hid) => { for (const l of await db.all("SELECT id FROM listings WHERE host_id=? AND status<>'draft'", hid)) events.emit("listing", { listing: l.id }); };
  const one = async (sql, ...p) => { const r = await db.one(sql, ...p); if (!r) throw notFound("Topilmadi"); return r; };
  return {
    async overview() {
      return {
        counts: await db.one(`SELECT (SELECT COUNT(*) FROM hosts WHERE NOT demo) hosts, (SELECT COUNT(*) FROM listings l JOIN hosts h ON h.id=l.host_id WHERE l.status='published' AND NOT h.demo) listings,
          (SELECT COUNT(*) FROM bookings WHERE status='paid') waiting, (SELECT COUNT(*) FROM bookings WHERE status='confirmed') confirmed,
          (SELECT COALESCE(SUM(amount_uzs),0) FROM payments WHERE status='paid' AND provider<>'test') received, (SELECT COALESCE(SUM(amount_uzs),0) FROM payments WHERE status='paid' AND provider='test') test_received`),
        refunds: await payments.refundsDue(),
        reports: await db.all(`SELECT r.id, r.reason, r.details, r.created_at, r.booking_id, r.reporter, l.id listing_id, l.status, l.i18n->'uz'->>'title' title, h.name host, h.id host_id,
          CASE WHEN r.booking_id IS NOT NULL THEN (SELECT COALESCE(json_agg(json_build_object('sender', m.sender, 'text', m.original, 'flags', m.flags, 'at', m.created_at) ORDER BY m.id), '[]') FROM messages m WHERE m.booking_id=r.booking_id) END messages
          FROM reports r JOIN listings l ON l.id=r.listing_id JOIN hosts h ON h.id=l.host_id WHERE r.resolved_at IS NULL ORDER BY (r.reason='scam') DESC, r.created_at LIMIT 100`),
        // Messages in which a card, an account, a link or a request to pay outside the platform was found and hidden.
        flagged: await db.all(`SELECT m.booking_id, m.sender, m.flags, m.original text, m.created_at, h.name host, h.id host_id
          FROM messages m JOIN bookings b ON b.id=m.booking_id JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id
          WHERE m.flags <> '{}' AND m.created_at > now() - interval '30 days' ORDER BY m.created_at DESC LIMIT 50`),
        payments: await db.all("SELECT id, kind, provider, amount_uzs, status, note, created_at FROM payments ORDER BY created_at DESC LIMIT 30"),
        audit: await db.all("SELECT actor, action, target, at FROM audit_log ORDER BY id DESC LIMIT 60"),
        methods: payments.methods(),
      };
    },
    async hosts(q = "") {
      const like = `%${String(q).slice(0, 60).replace(/[\\%_]/g, "\\$&")}%`;
      const rows = await db.all(`SELECT h.id, h.name, h.type, h.plan, h.demo, h.verified_at, h.suspended_at, h.created_at,
        (SELECT COUNT(*) FROM listings WHERE host_id=h.id AND status='published') listings,
        (SELECT string_agg(DISTINCT cert_no, ', ') FROM listings WHERE host_id=h.id) certificates,
        h.email IS NOT NULL email, h.phone IS NOT NULL phone, h.bank_account IS NOT NULL bank, (SELECT COUNT(*) FROM passkeys WHERE host_id=h.id) passkeys,
        h.bank_changed_at > now() - make_interval(hours => ?::int) bank_hold,
        (SELECT COUNT(*) FROM messages m JOIN bookings b ON b.id=m.booking_id JOIN listings l ON l.id=b.listing_id WHERE l.host_id=h.id AND m.sender='host' AND m.flags <> '{}' AND m.created_at > now() - interval '30 days') flagged,
        (SELECT COUNT(*) FROM reports r JOIN listings l ON l.id=r.listing_id WHERE l.host_id=h.id AND r.resolved_at IS NULL AND r.reason='scam' AND r.reporter<>'host') scam_reports
        FROM hosts h WHERE NOT h.stage AND (h.name ILIKE ? OR h.id ILIKE ?) ORDER BY (h.verified_at IS NULL) DESC, h.created_at DESC LIMIT 50`, BANK_HOLD_HOURS, like, like);
      return Promise.all(rows.map(async (h) => ({ ...h, balance: await payments.balance(h.id) })));
    },
    async verifyHost(hid, on) {
      // An administrator's "no" also tells the automatic rules to leave this provider alone.
      const h = await one("UPDATE hosts SET verified_at = CASE WHEN ?::boolean THEN COALESCE(verified_at, now()) END, verified_by = CASE WHEN ?::boolean THEN 'admin' ELSE 'denied' END WHERE id=? RETURNING id", Boolean(on), Boolean(on), String(hid));
      await audit("admin", on ? "host_verified" : "host_unverified", h.id);
      await hostChanged(h.id);
      return { ok: true };
    },
    async suspendHost(hid, on) {
      const h = await one("UPDATE hosts SET suspended_at = CASE WHEN ?::boolean THEN COALESCE(suspended_at, now()) END WHERE id=? RETURNING id", Boolean(on), String(hid));
      await audit("admin", on ? "host_suspended" : "host_restored", h.id);
      await hostChanged(h.id);
      return { ok: true };
    },
    async blockListing(lid, on) {
      const l = await one("UPDATE listings SET status = CASE WHEN ?::boolean THEN 'blocked' ELSE 'paused' END WHERE id=? AND status <> 'draft' RETURNING id", Boolean(on), String(lid));
      await audit("admin", on ? "listing_blocked" : "listing_unblocked", l.id);
      events.emit("listing", { listing: l.id });
      return { ok: true };
    },
    async resolveReport(rid) {
      const r = await one("UPDATE reports SET resolved_at=now() WHERE id=? AND resolved_at IS NULL RETURNING id", Number.parseInt(rid, 10) || 0);
      await audit("admin", "report_resolved", String(r.id));
      return { ok: true };
    },
    /** For a provider who lost every way in, after the administrator has checked who they are. */
    async recoveryLink(hid) {
      const h = await one("SELECT id FROM hosts WHERE id=?", String(hid));
      const token = await accounts.loginLink(asHost(h.id));
      await audit("admin", "recovery_link", h.id);
      return { url: `${config.publicUrl}/mezbon#kirish=${token}` };
    },

    /** Removes personal data that is no longer needed. Amounts and dates stay for accounting. */
    async retention() {
      const cut = addDays(today(), -config.retentionDays);
      return db.tx(async () => {
        // Conversations, requests and questions hold an e-mail: they go once nobody has written for the retention period.
        const gone = (await db.all("SELECT file FROM chat_uploads u JOIN conversations c ON c.id=u.conversation_id WHERE c.last_at < ?", cut)).map((r) => r.file);
        const talk = await db.all("DELETE FROM conversations WHERE last_at < ? RETURNING id", cut);
        if (gone.length) db.afterCommit(() => removeMedia?.(gone));
        await db.run("DELETE FROM leads WHERE created_at < ?", cut);
        await db.run("DELETE FROM questions WHERE created_at < ?", cut);
        // Old links to a conversation expire; the newest one of each conversation stays, so an e-mail link keeps working.
        await db.run(`DELETE FROM chat_tokens t WHERE t.created_at < now() - interval '180 days'
          AND t.created_at < (SELECT MAX(created_at) FROM chat_tokens n WHERE n.conversation_id=t.conversation_id)`);
        if (talk.length) await audit("system", "chats_removed", `${talk.length} conversations`);
        const rows = await db.all("UPDATE bookings SET guest_name='—', guest_email=NULL, guest_phone=NULL, anonymized_at=now() WHERE anonymized_at IS NULL AND date < ? AND status NOT IN ('paid') RETURNING id", cut);
        if (!rows.length) return 0;
        const ids = rows.map((r) => r.id);
        await db.run("UPDATE trips t SET guest_name='—' WHERE NOT EXISTS (SELECT 1 FROM bookings b WHERE b.trip_id=t.id AND b.anonymized_at IS NULL)");
        await db.run("DELETE FROM messages WHERE booking_id = ANY(?::text[])", ids);
        await db.run("DELETE FROM push_subs WHERE kind='guest' AND ref = ANY(?::text[])", ids);
        await audit("system", "anonymized", `${rows.length} bookings`);
        return rows.length;
      });
    },
    cleanup: async () => {
      await accounts.cleanAccounts();
      // Holds that were never paid and have no bill are only clutter.
      await db.run("DELETE FROM bookings b WHERE b.status='pending' AND b.expires_at < ? AND NOT EXISTS (SELECT 1 FROM payment_items i WHERE i.booking_id=b.id)", ago(7 * DAY));
      await db.run("DELETE FROM trips t WHERE created_at < ? AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.trip_id=t.id)", ago(8 * DAY));
    },
  };
}
