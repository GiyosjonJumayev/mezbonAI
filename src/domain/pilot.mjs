// How the pilot is doing against its goals. Real providers and real payments only; a demonstration site counts its
// samples and says so. Goals are typed in by an administrator.
import { aiEnabled } from "../ai/claude.mjs";
import { addDays, bad, int, isDate, today } from "../lib/util.mjs";

const KEYS = ["offers", "visits", "agencies", "hotels", "trained"];
export function createPilot({ db, config, audit, payments }) {
  const s = () => Boolean(config.testPayments);
  const SOLD = `EXISTS (SELECT 1 FROM payment_items i JOIN payments p ON p.id=i.payment_id WHERE i.booking_id=b.id AND p.paid_at IS NOT NULL AND (?::boolean OR p.provider NOT IN ('test','credit'))
    AND NOT EXISTS (SELECT 1 FROM refunds r WHERE r.payment_id=p.id AND r.booking_id=b.id))`;
  return {
    async pilot() {
      const t = today(), goals = await db.all("SELECT key, goal, due FROM pilot_goals"), real = "(?::boolean OR NOT h.demo) AND NOT h.stage";
      const hosts = await db.all(`SELECT h.id, h.name, h.created_at, h.verified_at IS NOT NULL verified, h.trained_at IS NOT NULL trained, h.phone IS NOT NULL phone,
          (SELECT l.region FROM listings l WHERE l.host_id=h.id ORDER BY l.status='published' DESC, l.created_at LIMIT 1) region, (SELECT COUNT(*)::int FROM listings l WHERE l.host_id=h.id AND l.status='published') offers,
          (SELECT COUNT(*)::int FROM listings l WHERE l.host_id=h.id AND l.status='published' AND jsonb_array_length(l.photos) >= 3) with_photos, EXISTS (SELECT 1 FROM visits v WHERE v.host_id=h.id AND v.withdrawn_at IS NULL) visited,
          (SELECT COUNT(*)::int FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE l.host_id=h.id AND b.status IN ('paid','confirmed') AND ${SOLD}) sold,
          (SELECT COUNT(*)::int FROM bookings b JOIN listings l ON l.id=b.listing_id WHERE l.host_id=h.id AND b.status='confirmed' AND b.date < ? AND ${SOLD}) done
        FROM hosts h WHERE ${real} AND h.suspended_at IS NULL ORDER BY h.created_at DESC LIMIT 200`, s(), t, s(), s());
      const v = await db.one(`SELECT COUNT(*)::int visits, COALESCE(SUM(b.guests),0)::int guests, COALESCE(SUM(b.host_uzs),0)::bigint host_uzs, MIN(b.date) first FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id WHERE b.status='confirmed' AND b.date < ? AND ${real} AND ${SOLD}`, t, s(), s());
      const letters = await db.one("SELECT COUNT(*) FILTER (WHERE kind='operator')::int agencies, COUNT(*) FILTER (WHERE kind='hotel')::int hotels, COUNT(*) FILTER (WHERE kind='host')::int hosts FROM partners WHERE status IN ('verified','joined')");
      const rating = await db.one(`SELECT AVG(r.rating)::float rating, COUNT(*)::int n FROM reviews r JOIN listings l ON l.id=r.listing_id JOIN hosts h ON h.id=l.host_id WHERE r.hidden_at IS NULL AND ${real}`, s());
      const weeks = await db.all(`WITH w AS (SELECT generate_series(date_trunc('week', ?::date) - interval '11 weeks', date_trunc('week', ?::date), interval '1 week')::date d)
        SELECT w.d::text week, (SELECT COUNT(*)::int FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id WHERE b.status='confirmed' AND b.date >= w.d AND b.date < LEAST(w.d + 7, ?::date) AND ${real} AND ${SOLD}) visits FROM w ORDER BY 1`, t, t, t, s(), s());
      const selling = hosts.filter((h) => h.offers > 0), now = { offers: selling.length, visits: v.visits, agencies: letters.agencies, hotels: letters.hotels, trained: hosts.filter((h) => h.trained).length };
      const site = new URL(config.publicUrl), paid = payments.methods().filter((m) => m !== "test");
      return {
        sample: s(), today: t, goals: KEYS.map((key) => { const g = goals.find((x) => x.key === key); return { key, now: now[key], goal: g?.goal ?? null, due: g?.due ?? null, days: g ? Math.round((new Date(g.due) - new Date(t)) / 864e5) : null }; }),
        totals: { guests: v.guests, host_uzs: Number(v.host_uzs), first: v.first, rating: rating.rating, reviews: rating.n, host_letters: letters.hosts },
        ready: { site: config.https === true && !config.demoSite && !/^(localhost|127\.|\[)/.test(site.hostname), host: site.hostname, payments: paid, mail: Boolean(config.mail), ai: aiEnabled() },
        // What each provider needs next, so that a phone call has a reason.
        hosts: hosts.map((h) => ({ ...h, next: !h.offers ? "offer" : !h.phone ? "phone" : !h.with_photos ? "photos" : !h.verified ? "verify" : !h.trained ? "train" : !h.sold ? "sell" : !h.done ? "visit" : null })), weeks,
      };
    },
    async setPilotGoals(list) {
      if (!Array.isArray(list) || list.length > KEYS.length) throw bad("Maqsadlar noto‘g‘ri");
      const clean = list.map((g) => { if (!KEYS.includes(g?.key)) throw bad("Maqsad noto‘g‘ri"); if (g.goal == null || g.goal === "") return { key: g.key }; if (!isDate(g.due) || g.due > addDays(today(), 1100)) throw bad("Sanani tanlang"); return { key: g.key, goal: int(g.goal, "Maqsad", 1, 100000), due: g.due }; });
      await db.tx(async () => { for (const g of clean) { if (g.goal == null) await db.run("DELETE FROM pilot_goals WHERE key=?", g.key); else await db.run("INSERT INTO pilot_goals (key, goal, due) VALUES (?,?,?) ON CONFLICT (key) DO UPDATE SET goal=EXCLUDED.goal, due=EXCLUDED.due", g.key, g.goal, g.due); } });
      await audit("admin", "pilot_goals", "pilot");
      return this.pilot();
    },
  };
}
