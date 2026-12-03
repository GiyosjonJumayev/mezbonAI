// A provider's team. The owner invites managers (they run everything except money, plans and the team) and guides
// (they see only the visits assigned to them, check tickets and talk to those guests). Members sign in with a link
// sent to their own e-mail; there are no shared passwords or keys.
import { fail, id, notFound, secret, sha256, str } from "../lib/util.mjs";
import { cleanEmail } from "./mail.mjs";

export const ROLES = ["manager", "guide"];
const INVITE_DAYS = 7, LOGIN_MIN = 30;

/** What a guide may do: the visits assigned to them, nothing else. */
const GUIDE = new Set(["GET /api/host", "GET /api/host/tickets/:id", "POST /api/host/tickets/:id/check-in", "POST /api/host/bookings/:id/messages", "POST /api/auth/sign-out"]);
/** What only the owner may do: money, plans, advertising payments, sign-in secrets, contacts and the team. */
const OWNER = new Set(["POST /api/host/bank", "POST /api/host/plans/:id/pay", "POST /api/host/plans/refresh", "POST /api/host/ad/pay", "POST /api/host/listings/:id/boost",
  "POST /api/host/email", "POST /api/host/email/code", "POST /api/host/contact", "POST /api/auth/rotate", "POST /api/auth/passkey/options", "POST /api/auth/passkey",
  "POST /api/host/passkeys/options", "POST /api/host/passkeys", "POST /api/host/passkeys/remove", "POST /api/host/calendar-link", "GET /api/host/balance",
  "GET /api/host/team", "POST /api/host/team", "POST /api/host/team/:id", "POST /api/host/team/:id/resend"]);
export const allowed = (role, route) => role === "owner" || (role === "guide" ? GUIDE.has(route) : !OWNER.has(route));

export function createTeam({ db, accounts, events }) {
  const owner = async (credential) => {
    const h = await accounts.authHost(credential);
    if (h.member) throw fail(403, "Bu amal faqat hisob egasi uchun", "role");
    return h;
  };
  const link = async (mid, minutes) => {
    const token = "j_" + secret();
    await db.run("UPDATE team_members SET link_hash=?, link_expires=now() + make_interval(mins => ?) WHERE id=?", sha256(token), minutes, mid);
    return token;
  };
  const list = (hostId) => db.all(`SELECT m.id, m.name, m.email, m.role, m.joined_at, m.created_at,
      (SELECT COUNT(*) FROM bookings b WHERE b.assigned_to=m.id AND b.date >= CURRENT_DATE AND b.status IN ('paid','confirmed'))::int upcoming
    FROM team_members m WHERE m.host_id=? ORDER BY m.joined_at IS NULL, m.created_at`, hostId);

  return {
    /** "owner", "manager" or "guide" for a credential; an invalid one is left for the route to refuse. */
    async hostRole(credential) {
      const h = await accounts.authHost(credential).catch(() => null);
      return h ? (h.member?.role ?? "owner") : null;
    },
    teamMembers: async (credential) => list((await owner(credential)).id),
    /** Invites a member by e-mail. Returns the link for the e-mail; the caller sends it. */
    async invite(credential, p = {}) {
      const h = await owner(credential);
      const email = cleanEmail(p.email);
      if (!email) throw fail(400, "Email kerak", "email");
      if (!ROLES.includes(p.role)) throw fail(400, "Rol noto‘g‘ri", "invalid");
      if ((await db.one("SELECT COUNT(*)::int n FROM team_members WHERE host_id=?", h.id)).n >= 30) throw fail(400, "Jamoada ko‘pi bilan 30 kishi", "invalid");
      if (await db.one("SELECT 1 x FROM team_members WHERE host_id=? AND lower(email)=lower(?)", h.id, email)) throw fail(409, "Bu email jamoada bor", "exists");
      const mid = id("tm_");
      await db.run("INSERT INTO team_members (id, host_id, name, email, role) VALUES (?,?,?,?,?)", mid, h.id, str(p.name, "Ism", 60), email, p.role);
      return { id: mid, email, token: await link(mid, INVITE_DAYS * 24 * 60), host: h.name };
    },
    async resendInvite(credential, mid) {
      const h = await owner(credential), m = await db.one("SELECT * FROM team_members WHERE id=? AND host_id=?", String(mid ?? ""), h.id);
      if (!m) throw notFound("Topilmadi");
      return { email: m.email, token: await link(m.id, INVITE_DAYS * 24 * 60), host: h.name };
    },
    async updateMember(credential, mid, p = {}) {
      const h = await owner(credential), m = await db.one("SELECT * FROM team_members WHERE id=? AND host_id=?", String(mid ?? ""), h.id);
      if (!m) throw notFound("Topilmadi");
      if (p.remove) { await db.run("DELETE FROM team_members WHERE id=?", m.id); return list(h.id); } // their sessions end with them
      if (p.role != null) {
        if (!ROLES.includes(p.role)) throw fail(400, "Rol noto‘g‘ri", "invalid");
        await db.run("UPDATE team_members SET role=? WHERE id=?", p.role, m.id);
      }
      return list(h.id);
    },
    /** A sign-in link for every team this address belongs to. The answer to the visitor is the same either way. */
    async teamLoginLinks(address) {
      const email = cleanEmail(address);
      if (!email) return [];
      const rows = await db.all("SELECT m.id, m.email, h.name host FROM team_members m JOIN hosts h ON h.id=m.host_id WHERE lower(m.email)=lower(?) AND m.joined_at IS NOT NULL AND h.suspended_at IS NULL", email);
      return Promise.all(rows.map(async (r) => ({ email: r.email, host: r.host, token: await link(r.id, LOGIN_MIN) })));
    },
    /** Opens an invitation or sign-in link once: a session of the member, in their role. */
    async joinTeam(token, label) {
      if (typeof token !== "string" || !token.startsWith("j_")) throw fail(401, "Havola noto‘g‘ri yoki eskirgan", "auth");
      const m = await db.one("UPDATE team_members SET link_hash=NULL, link_expires=NULL, joined_at=COALESCE(joined_at, now()) WHERE link_hash=? AND link_expires > now() RETURNING *", sha256(token));
      if (!m) throw fail(401, "Havola noto‘g‘ri yoki eskirgan", "auth");
      const s = await accounts.openSession(m.host_id, `${m.name} · ${label ?? ""}`);
      await db.run("UPDATE sessions SET member_id=? WHERE token_hash=?", m.id, sha256(s.token));
      events.emit("host", { hostId: m.host_id, type: "team" });
      return { ...s, member: { id: m.id, name: m.name, role: m.role } };
    },
    /** Who leads a visit: a member of this provider's team, or nobody. The guide is told. */
    async assignBooking(credential, bid, mid) {
      const h = await accounts.authHost(credential);
      if (h.member?.role === "guide") throw fail(403, "Ruxsat yo‘q", "role");
      const b = await db.one("SELECT b.id, b.assigned_to FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE b.id=? AND l.host_id=?", String(bid ?? ""), h.id);
      if (!b) throw notFound("Bron topilmadi");
      const m = mid ? await db.one("SELECT id FROM team_members WHERE id=? AND host_id=?", String(mid), h.id) : null;
      if (mid && !m) throw notFound("Jamoa a’zosi topilmadi");
      await db.run("UPDATE bookings SET assigned_to=? WHERE id=?", m?.id ?? null, b.id);
      if (m && m.id !== b.assigned_to) events.emit("assigned", { booking: b.id, member: m.id });
      return { ok: true };
    },
    assignmentById: (bid, mid) => db.one(`SELECT b.date, b.time, b.guests, b.guest_name, l.i18n->'uz'->>'title' title, m.name, m.email, h.name host
      FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN team_members m ON m.id=? JOIN hosts h ON h.id=l.host_id WHERE b.id=?`, mid, bid),
  };
}
