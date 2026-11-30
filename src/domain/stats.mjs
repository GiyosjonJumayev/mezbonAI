// The administrator's dashboard: who came, who booked, who asked and did not book, and the money, by day, week, month or year,
// split by activity, region and provider. Sample providers and test money are left out unless asked for.
import { CATEGORIES, REGIONS } from "../lib/i18n.mjs";
import { fail, known } from "../lib/util.mjs";

/** How many buckets each period shows, and the PostgreSQL unit behind it. */
export const PERIODS = { day: { n: 30, unit: "day" }, week: { n: 12, unit: "week" }, month: { n: 12, unit: "month" }, year: { n: 5, unit: "year" } };
const TZ = "Asia/Tashkent";

export function createStats({ db }) {
  /**
   * The window and the filters as SQL. The period is checked against PERIODS before it is written into the text;
   * everything a visitor typed goes in as a bound parameter.
   */
  function scope({ period = "day", category = null, region = null, host = null, sample = false } = {}) {
    const p = PERIODS[period];
    if (!p) throw fail(400, "Davr noto‘g‘ri: day, week, month yoki year");
    const start = `(date_trunc('${p.unit}', now() AT TIME ZONE '${TZ}') - interval '${p.n - 1} ${p.unit}')`;
    const where = [sample ? "true" : "NOT h.demo", "NOT h.stage"], params = [];
    const c = category && known(CATEGORIES, category), r = region && known(REGIONS, region);
    if (category && !c) throw fail(400, "Soha noto‘g‘ri");
    if (region && !r) throw fail(400, "Hudud noto‘g‘ri");
    if (c) { where.push("l.category = ?"); params.push(c); }
    if (r) { where.push("l.region = ?"); params.push(r); }
    if (host) { where.push("h.id = ?"); params.push(String(host).slice(0, 64)); }
    // Sold: a payment arrived and that part was not sent back. Test money counts only when sample data is shown.
    const sold = `EXISTS (SELECT 1 FROM payment_items i JOIN payments p ON p.id=i.payment_id WHERE i.booking_id=b.id AND p.paid_at IS NOT NULL AND (${sample} OR p.provider NOT IN ('test','credit'))
      AND NOT EXISTS (SELECT 1 FROM refunds r WHERE r.payment_id=p.id AND r.booking_id=b.id))`;
    return { p, start, filter: where.join(" AND "), params, sold, sample, bucket: (col) => `date_trunc('${p.unit}', ${col} AT TIME ZONE '${TZ}')` };
  }

  /**
   * Every contact between a traveller and an offer in the window, one row each:
   * a booking (sold or not), a group asking for a price, a place on the waiting list.
   */
  const events = (s) => `
    WITH ev AS (
      SELECT b.created_at at, b.date visit_day, l.category, l.region, l.host_id, h.name host_name, 'booking' kind, b.status, b.channel, b.lang, b.guests,
        (${s.sold}) sold, (b.checked_in_at IS NOT NULL OR (b.status='confirmed' AND b.date < (now() AT TIME ZONE '${TZ}')::date)) came,
        b.total_uzs, b.platform_uzs, b.host_uzs, b.hotel_uzs + COALESCE(b.partner_uzs,0) partner_uzs
      FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id
      WHERE (b.created_at AT TIME ZONE '${TZ}' >= ${s.start} OR b.date >= ${s.start}::date) AND ${s.filter}
      UNION ALL
      SELECT g.created_at, g.date, l.category, l.region, l.host_id, h.name, 'group', g.status, 'group', g.lang, g.guests, false, false, 0, 0, 0, 0
      FROM group_requests g JOIN listings l ON l.id=g.listing_id JOIN hosts h ON h.id=l.host_id
      WHERE g.booking_id IS NULL AND g.created_at AT TIME ZONE '${TZ}' >= ${s.start} AND ${s.filter}
      UNION ALL
      SELECT w.created_at, w.date, l.category, l.region, l.host_id, h.name, 'wait', 'wait', 'wait', w.lang, w.guests, false, false, 0, 0, 0, 0
      FROM waitlist w JOIN listings l ON l.id=w.listing_id JOIN hosts h ON h.id=l.host_id
      WHERE w.created_at AT TIME ZONE '${TZ}' >= ${s.start} AND ${s.filter}
    )`;
  // What each row of a breakdown counts. "Asked" is anyone who made contact; "lost" made contact and did not buy.
  const MEASURES = (s) => `
    COUNT(*) FILTER (WHERE at AT TIME ZONE '${TZ}' >= ${s.start}) asked,
    COUNT(*) FILTER (WHERE sold AND at AT TIME ZONE '${TZ}' >= ${s.start}) bookings,
    COALESCE(SUM(guests) FILTER (WHERE sold AND at AT TIME ZONE '${TZ}' >= ${s.start}), 0) tourists,
    COALESCE(SUM(guests) FILTER (WHERE sold AND came AND visit_day >= ${s.start}::date), 0) visitors,
    COUNT(*) FILTER (WHERE NOT sold AND at AT TIME ZONE '${TZ}' >= ${s.start}) lost,
    COALESCE(SUM(total_uzs) FILTER (WHERE sold AND at AT TIME ZONE '${TZ}' >= ${s.start}), 0) gross,
    COALESCE(SUM(platform_uzs) FILTER (WHERE sold AND at AT TIME ZONE '${TZ}' >= ${s.start}), 0) platform,
    COALESCE(SUM(host_uzs) FILTER (WHERE sold AND at AT TIME ZONE '${TZ}' >= ${s.start}), 0) to_hosts`;
  const num = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v]));
  const withRate = (r) => ({ ...r, conversion: r.asked ? r.bookings / r.asked : null });

  /** Views of offer pages, by day; kept apart because they are counted per day, not per visitor. */
  const viewsSql = (s) => `SELECT date_trunc('${s.p.unit}', v.day::timestamp) d, SUM(v.n) views FROM views v JOIN listings l ON l.id=v.listing_id JOIN hosts h ON h.id=l.host_id WHERE v.day >= ${s.start}::date AND ${s.filter} GROUP BY 1`;

  return {
    PERIODS,
    async dashboard(q = {}) {
      const s = scope(q), P = s.params;
      const series = await db.all(`${events(s)},
        k AS (SELECT generate_series(${s.start}, date_trunc('${s.p.unit}', now() AT TIME ZONE '${TZ}'), interval '1 ${s.p.unit}') d),
        a AS (SELECT ${s.bucket("at")} d, ${MEASURES(s)} FROM ev GROUP BY 1),
        v AS (SELECT date_trunc('${s.p.unit}', visit_day::timestamp) d, COALESCE(SUM(guests) FILTER (WHERE sold AND came), 0) visitors FROM ev WHERE visit_day >= ${s.start}::date GROUP BY 1),
        w AS (${viewsSql(s)}),
        n AS (SELECT ${s.bucket("h.created_at")} d, COUNT(*) joined FROM hosts h WHERE ${s.sample ? "true" : "NOT h.demo"} AND NOT h.stage AND h.created_at AT TIME ZONE '${TZ}' >= ${s.start} GROUP BY 1)
        SELECT to_char(k.d, 'YYYY-MM-DD') d, COALESCE(a.asked,0) asked, COALESCE(a.bookings,0) bookings, COALESCE(a.tourists,0) tourists, COALESCE(v.visitors,0) visitors, COALESCE(a.lost,0) lost,
          COALESCE(a.gross,0) gross, COALESCE(a.platform,0) platform, COALESCE(a.to_hosts,0) to_hosts, COALESCE(w.views,0) views, COALESCE(n.joined,0) joined
        FROM k LEFT JOIN a ON a.d=k.d LEFT JOIN v ON v.d=k.d LEFT JOIN w ON w.d=k.d LEFT JOIN n ON n.d=k.d ORDER BY k.d`, ...P, ...P, ...P, ...P);
      const by = async (key, name) => (await db.all(`${events(s)} SELECT ${key} key, ${name} name, ${MEASURES(s)} FROM ev GROUP BY 1, 2 ORDER BY bookings DESC, asked DESC LIMIT 50`, ...P, ...P, ...P)).map(num).map(withRate);
      const [categories, regions, hosts] = [await by("category", "category"), await by("region", "region"), await by("host_id", "host_name")];
      // Why contact did not become a sale
      const lost = (await db.all(`${events(s)} SELECT CASE WHEN kind='booking' AND status='pending' THEN 'unpaid' WHEN kind='booking' AND status='declined' THEN 'declined' WHEN kind='booking' THEN 'cancelled' ELSE kind END why, COUNT(*) n
        FROM ev WHERE NOT sold AND at AT TIME ZONE '${TZ}' >= ${s.start} GROUP BY 1 ORDER BY 2 DESC`, ...P, ...P, ...P)).map(num);
      const channels = (await db.all(`${events(s)} SELECT channel key, COUNT(*) FILTER (WHERE sold) bookings, COALESCE(SUM(total_uzs) FILTER (WHERE sold), 0) gross FROM ev WHERE kind='booking' AND at AT TIME ZONE '${TZ}' >= ${s.start} GROUP BY 1 ORDER BY 2 DESC`, ...P, ...P, ...P)).map(num);
      const langs = (await db.all(`${events(s)} SELECT lang key, COALESCE(SUM(guests) FILTER (WHERE sold), 0) tourists, COUNT(*) asked FROM ev WHERE at AT TIME ZONE '${TZ}' >= ${s.start} GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT 12`, ...P, ...P, ...P)).map(num);
      const rows = series.map(num), cur = rows.at(-1) ?? {}, prev = rows.at(-2) ?? {};
      const total = rows.reduce((t, r) => { for (const [k, v] of Object.entries(r)) if (typeof v === "number") t[k] = (t[k] ?? 0) + v; return t; }, {});
      return { period: Object.keys(PERIODS).find((k) => PERIODS[k] === s.p), unit: s.p.unit, series: rows, now: cur, before: prev, total: withRate(total), categories, regions, hosts, lost, channels, langs };
    },

    /** Money in and out over the window: what guests paid, the platform's part, refunds, payouts, and what is still owed. */
    async revenue(q = {}) {
      const s = scope({ ...q, category: null, region: null, host: null });
      const real = s.sample ? "true" : "p.provider NOT IN ('test','credit')";
      const rows = await db.all(`WITH k AS (SELECT generate_series(${s.start}, date_trunc('${s.p.unit}', now() AT TIME ZONE '${TZ}'), interval '1 ${s.p.unit}') d),
          pay AS (SELECT ${s.bucket("p.paid_at")} d, p.kind, SUM(p.amount_uzs) uzs FROM payments p WHERE p.paid_at IS NOT NULL AND p.paid_at AT TIME ZONE '${TZ}' >= ${s.start} AND ${real} GROUP BY 1, 2),
          back AS (SELECT ${s.bucket("r.created_at")} d, SUM(r.amount_uzs) uzs FROM refunds r JOIN payments p ON p.id=r.payment_id WHERE r.created_at AT TIME ZONE '${TZ}' >= ${s.start} AND ${real} GROUP BY 1),
          fee AS (SELECT ${s.bucket("b.created_at")} d, SUM(b.platform_uzs) uzs FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id WHERE b.created_at AT TIME ZONE '${TZ}' >= ${s.start} AND ${s.filter} AND ${s.sold} GROUP BY 1),
          out AS (SELECT ${s.bucket("o.created_at")} d, SUM(o.amount_uzs) uzs FROM payouts o JOIN hosts h ON h.id=o.host_id WHERE o.created_at AT TIME ZONE '${TZ}' >= ${s.start} AND ${s.sample ? "true" : "NOT h.demo"} GROUP BY 1)
        SELECT to_char(k.d, 'YYYY-MM-DD') d,
          COALESCE((SELECT SUM(uzs) FROM pay WHERE pay.d=k.d), 0) received,
          COALESCE((SELECT SUM(uzs) FROM pay WHERE pay.d=k.d AND kind IN ('plan','boost')), 0) services,
          COALESCE((SELECT uzs FROM fee WHERE fee.d=k.d), 0) commission,
          COALESCE((SELECT uzs FROM back WHERE back.d=k.d), 0) refunded,
          COALESCE((SELECT uzs FROM out WHERE out.d=k.d), 0) paid_out
        FROM k ORDER BY k.d`, ...s.params);
      const series = rows.map(num).map((r) => ({ ...r, income: r.commission + r.services }));
      const kinds = (await db.all(`SELECT p.kind, p.provider, COUNT(*) n, SUM(p.amount_uzs) uzs FROM payments p WHERE p.paid_at IS NOT NULL AND p.paid_at AT TIME ZONE '${TZ}' >= ${s.start} AND ${real} GROUP BY 1, 2 ORDER BY 4 DESC`)).map(num);
      const total = series.reduce((t, r) => { for (const [k, v] of Object.entries(r)) if (typeof v === "number") t[k] = (t[k] ?? 0) + v; return t; }, {});
      return { unit: s.p.unit, series, kinds, total };
    },
  };
}
