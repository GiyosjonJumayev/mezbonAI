// The regional report for public bodies: the Tourism Committee for the whole country, a regional tourism department
// for its own region. Counts and sums only. Money earned by providers is shown for a region only when at least
// MIN_HOSTS of them earned, so no single provider's income can be read. Sample providers and test money are left out
// on a real site. Read-only links let an official open the report without an administrator account.
import { REGIONS } from "../lib/i18n.mjs";
import { addDays, fail, id, isoWeekday, secret, sha256, str, today } from "../lib/util.mjs";
import { daysIn, forecast, nextMonths, WINDOW } from "../lib/forecast.mjs";

export const MIN_HOSTS = 3;
const KEY = /^ob_[\w-]{32}$/, LINK_DAYS = [30, 90, 365], PERIODS = [30, 90, 365];

export function createCommittee({ db, config, audit, places }) {
  const s = () => Boolean(config.testPayments);
  // Paid for and not refunded, as in the investor numbers.
  const SOLD = `EXISTS (SELECT 1 FROM payment_items i JOIN payments p ON p.id=i.payment_id WHERE i.booking_id=b.id AND p.paid_at IS NOT NULL AND (?::boolean OR p.provider NOT IN ('test','credit'))
    AND NOT EXISTS (SELECT 1 FROM refunds r WHERE r.payment_id=p.id AND r.booking_id=b.id))`;
  const REAL = "(?::boolean OR NOT h.demo)";
  const FROM = "FROM bookings b JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id";
  // A visit that happened (or is happening): confirmed, paid, on a day in the period.
  const SERVED = `b.status='confirmed' AND b.date BETWEEN ? AND ? AND ${REAL} AND ${SOLD}`;
  const inRegion = "(?::text IS NULL OR l.region=?)";

  async function report({ days = 90, region = null } = {}) {
    const n = PERIODS.includes(Number(days)) ? Number(days) : 90, t = today(), from = addDays(t, -n + 1), r = region || null;
    if (r && !Object.hasOwn(REGIONS, r)) throw fail(400, "Viloyat noto‘g‘ri", "invalid");
    const sv = [from, t, s(), s()], rg = [r, r];
    const totals = await db.one(`SELECT COUNT(*)::int visits, COALESCE(SUM(b.guests),0)::int guests, COALESCE(SUM(b.guests * b.nights),0)::int guest_nights,
        COALESCE(SUM(b.host_uzs),0)::bigint host_uzs, COALESCE(SUM(b.total_uzs),0)::bigint total_uzs, COUNT(DISTINCT l.host_id)::int hosts,
        COALESCE(SUM(b.guests) FILTER (WHERE b.lang <> 'uz'),0)::int foreign_lang, COUNT(DISTINCT b.lang)::int languages,
        COALESCE(SUM(b.host_uzs) FILTER (WHERE l.region <> 'toshkent'),0)::bigint outside_uzs
      ${FROM} WHERE ${SERVED} AND ${inRegion}`, ...sv, ...rg);
    const byRegion = await db.all(`SELECT l.region, COUNT(*)::int visits, SUM(b.guests)::int guests, SUM(b.guests * b.nights)::int guest_nights, SUM(b.host_uzs)::bigint host_uzs, COUNT(DISTINCT l.host_id)::int hosts
      ${FROM} WHERE ${SERVED} GROUP BY 1`, ...sv);
    const supply = await db.all(`SELECT l.region, COUNT(*)::int offers, COUNT(DISTINCT l.host_id)::int providers FROM listings l JOIN hosts h ON h.id=l.host_id
      WHERE l.status='published' AND NOT l.unlisted AND h.suspended_at IS NULL AND ${REAL} GROUP BY 1`, s());
    const searches = await db.all(`SELECT region, COUNT(*)::int searches, COUNT(*) FILTER (WHERE results=0)::int unmet FROM searches
      WHERE region IS NOT NULL AND created_at >= ? AND (?::boolean OR NOT demo) GROUP BY 1`, `${from}T00:00:00+05:00`, s());
    const placeById = new Map((await places.placesList("uz")).places.map((p) => [p.id, p]));
    const visitsRows = await db.all("SELECT place_id, SUM(visitors)::int n FROM place_daily WHERE day BETWEEN ? AND ? GROUP BY 1", from, t);
    const placeVisits = new Map();
    for (const v of visitsRows) { const p = placeById.get(v.place_id); if (p) placeVisits.set(p.region, (placeVisits.get(p.region) ?? 0) + v.n); }
    const rows = Object.keys(REGIONS).map((k) => {
      const b = byRegion.find((x) => x.region === k), sp = supply.find((x) => x.region === k), q = searches.find((x) => x.region === k);
      return {
        region: k, name: REGIONS[k], visits: b?.visits ?? 0, guests: b?.guests ?? 0, guest_nights: b?.guest_nights ?? 0, earning_hosts: b?.hosts ?? 0,
        host_uzs: b && b.hosts >= MIN_HOSTS ? Number(b.host_uzs) : null, offers: sp?.offers ?? 0, providers: sp?.providers ?? 0,
        searches: q?.searches ?? 0, unmet: q?.unmet ?? 0, place_visits: placeVisits.get(k) ?? 0,
      };
    });

    const months = await db.all(`WITH m AS (SELECT generate_series(date_trunc('month', ?::date - interval '11 months'), date_trunc('month', ?::date), interval '1 month')::date d)
      SELECT to_char(m.d, 'YYYY-MM') "month", COUNT(b.id)::int visits, COALESCE(SUM(b.guests),0)::int guests, COALESCE(SUM(b.host_uzs),0)::bigint host_uzs, COUNT(DISTINCT l.host_id)::int hosts
      FROM m LEFT JOIN (bookings b JOIN listings l ON l.id=b.listing_id JOIN hosts h ON h.id=l.host_id)
        ON date_trunc('month', b.date)::date = m.d AND b.status='confirmed' AND b.date <= ? AND ${REAL} AND ${SOLD} AND ${inRegion}
      GROUP BY m.d ORDER BY m.d`, t, t, t, s(), s(), ...rg);
    const languages = await db.all(`SELECT b.lang, SUM(b.guests)::int guests ${FROM} WHERE ${SERVED} AND ${inRegion} GROUP BY 1 ORDER BY 2 DESC`, ...sv, ...rg);
    const categories = await db.all(`SELECT l.category, COUNT(*)::int visits, SUM(b.guests)::int guests ${FROM} WHERE ${SERVED} AND ${inRegion} GROUP BY 1 ORDER BY 3 DESC`, ...sv, ...rg);
    const gaps = await db.all(`SELECT category, COUNT(*)::int searches, COUNT(*) FILTER (WHERE results=0)::int unmet FROM searches
      WHERE category IS NOT NULL AND created_at >= ? AND (?::boolean OR NOT demo) AND (?::text IS NULL OR region=?) GROUP BY 1 HAVING COUNT(*) FILTER (WHERE results=0) > 0 ORDER BY 3 DESC LIMIT 10`, `${from}T00:00:00+05:00`, s(), r, r);
    const providers = await db.one(`SELECT COUNT(*)::int registered, COUNT(*) FILTER (WHERE h.created_at >= ?)::int new, COUNT(*) FILTER (WHERE h.verified_at IS NOT NULL)::int verified, COUNT(*) FILTER (WHERE h.trained_at IS NOT NULL)::int trained,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM listings l WHERE l.host_id=h.id AND l.status='published' AND ${inRegion}))::int selling
      FROM hosts h WHERE ${REAL} AND NOT h.stage AND (?::text IS NULL OR EXISTS (SELECT 1 FROM listings l WHERE l.host_id=h.id AND l.region=?))`, `${from}T00:00:00+05:00`, ...rg, s(), ...rg);
    const types = await db.all(`SELECT h.type, COUNT(*)::int n FROM hosts h WHERE ${REAL} AND NOT h.stage AND EXISTS (SELECT 1 FROM listings l WHERE l.host_id=h.id AND l.status='published' AND ${inRegion}) GROUP BY 1 ORDER BY 2 DESC`, s(), ...rg);
    const stays = await db.one(`SELECT COUNT(*)::int stays, COALESCE(SUM(st.foreigners),0)::int foreigners, COUNT(st.given_at)::int given, COUNT(st.registered_at)::int registered
      ${FROM} LEFT JOIN stays st ON st.booking_id=b.id WHERE b.nights > 0 AND ${SERVED} AND ${inRegion}`, ...sv, ...rg);
    const countries = await db.all(`SELECT c code, COUNT(*)::int n ${FROM} JOIN stays st ON st.booking_id=b.id CROSS JOIN unnest(st.countries) c
      WHERE ${SERVED} AND ${inRegion} GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, ...sv, ...rg);
    const topPlaces = visitsRows.map((v) => ({ v, p: placeById.get(v.place_id) })).filter(({ p }) => p && (!r || p.region === r))
      .sort((a, b) => b.v.n - a.v.n).slice(0, 10).map(({ v, p }) => ({ id: p.id, name: p.name, region: p.region, visitors: v.n }));

    const one = r ? rows.find((x) => x.region === r) : null, ahead = await outlook(r, t);
    const earning = r ? one.earning_hosts : totals.hosts;
    return {
      generated_at: new Date().toISOString(), days: n, from, to: t, region: r, name: r ? REGIONS[r] : null, sample: s(), min_hosts: MIN_HOSTS,
      totals: {
        visits: totals.visits, guests: totals.guests, guest_nights: totals.guest_nights, foreign_lang_guests: totals.foreign_lang, languages: totals.languages,
        earning_hosts: totals.hosts, host_uzs: earning >= MIN_HOSTS ? Number(totals.host_uzs) : null,
        host_share: totals.total_uzs > 0 && earning >= MIN_HOSTS ? Number(totals.host_uzs) / Number(totals.total_uzs) : null,
        outside_capital: !r && totals.host_uzs > 0 && earning >= MIN_HOSTS ? Number(totals.outside_uzs) / Number(totals.host_uzs) : null,
        regions_reached: rows.filter((x) => x.visits > 0).length,
      },
      providers: { ...providers, types }, stays: { ...stays, countries },
      regions: r ? rows.filter((x) => x.region === r) : rows,
      months: months.map((m) => ({ ...m, host_uzs: m.hosts >= MIN_HOSTS ? Number(m.host_uzs) : null })),
      languages, categories, gaps, places: topPlaces, outlook: ahead,
    };
  }

  /** The coming months: searches expected, guests already booked, dates asked for, and places on offer. */
  async function outlook(r, t) {
    const now = t.slice(0, 7), months = nextMonths(now), [first, last] = [`${months[0]}-01`, `${months.at(-1)}-${daysIn(months.at(-1))}`];
    const since = (n) => `${addDays(t, -n)}T00:00:00+05:00`, real = "(?::boolean OR NOT demo)", mine = "(?::text IS NULL OR region=?)";
    const counts = await db.all(`SELECT region, COUNT(*) FILTER (WHERE created_at >= ?)::int recent, COUNT(*) FILTER (WHERE created_at < ?)::int previous
      FROM searches WHERE region IS NOT NULL AND created_at >= ? AND ${real} AND ${mine} GROUP BY 1`, since(WINDOW), since(WINDOW), since(WINDOW * 2), s(), r, r);
    // Months are counted from the first search of the whole site: before that, "none" would only mean "not open yet".
    const history = await db.all(`SELECT region, to_char(created_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM') "month", COUNT(*)::int n FROM searches
      WHERE region IS NOT NULL AND ${real} AND ${mine} AND created_at >= ?::date - interval '13 months' GROUP BY 1, 2`, s(), r, r, `${now}-01`);
    const opened = (await db.one(`SELECT to_char(MIN(created_at) AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM') m FROM searches WHERE ${real}`, s()))?.m;
    const asked = await db.all(`SELECT region, to_char(for_date::date, 'YYYY-MM') "month", COUNT(*)::int n FROM searches
      WHERE region IS NOT NULL AND for_date IS NOT NULL AND for_date::date BETWEEN ?::date AND ?::date AND ${real} AND ${mine} GROUP BY 1, 2`, first, last, s(), r, r);
    const booked = await db.all(`SELECT l.region, to_char(b.date::date, 'YYYY-MM') "month", SUM(b.guests)::int n ${FROM}
      WHERE b.status IN ('paid','confirmed') AND b.date::date BETWEEN ?::date AND ?::date AND ${REAL} AND ${SOLD} AND ${inRegion} GROUP BY 1, 2`, first, last, s(), s(), r, r);
    const live = await db.all(`SELECT l.region, l.category, l.capacity, l.weekdays, l.times FROM listings l JOIN hosts h ON h.id=l.host_id
      WHERE l.status='published' AND NOT l.unlisted AND h.suspended_at IS NULL AND ${REAL} AND ${inRegion}`, s(), r, r);
    const open = (l, m) => { let n = 0; for (let d = 1; d <= daysIn(m); d++) if (l.weekdays.includes(isoWeekday(`${m}-${String(d).padStart(2, "0")}`))) n++; return n * l.times.length * l.capacity; };
    const at = (list, k, m) => list.find((x) => x.region === k && x.month === m)?.n ?? 0;
    const regions = Object.keys(REGIONS).filter((k) => !r || k === r).map((k) => {
      const c = counts.find((x) => x.region === k) ?? { recent: 0, previous: 0 }, past = {};
      for (let i = 12; i >= 1; i--) { const [y, mo] = now.split("-").map(Number), m = new Date(Date.UTC(y, mo - 1 - i, 1)).toISOString().slice(0, 7); if (opened && m > opened) past[m] = at(history, k, m); }
      const f = forecast({ ...c, history: past, now }), own = live.filter((l) => l.region === k);
      return { region: k, name: REGIONS[k], recent: c.recent, previous: c.previous, offers: own.length, status: f.status, trend: f.trend, seasonal: f.seasonal,
        months: f.months.map((x) => ({ ...x, booked_guests: at(booked, k, x.month), asked: at(asked, k, x.month), places: own.reduce((a, l) => a + open(l, x.month), 0) })) };
    });
    // Where a new provider would meet people who already looked: searches that found nothing, most first.
    const chances = (await db.all(`SELECT region, category, COUNT(*)::int searches, COUNT(*) FILTER (WHERE results=0)::int unmet FROM searches
      WHERE region IS NOT NULL AND category IS NOT NULL AND created_at >= ? AND ${real} AND ${mine} GROUP BY 1, 2 HAVING COUNT(*) FILTER (WHERE results=0) > 0 ORDER BY 4 DESC, 3 DESC, 1, 2 LIMIT 8`, since(90), s(), r, r))
      .map((x) => ({ ...x, name: REGIONS[x.region], offers: live.filter((l) => l.region === x.region && l.category === x.category).length }));
    return { months, window: WINDOW, regions, chances };
  }

  return {
    committeeReport: report,

    /** The link is shown once; only its hash is kept. `region` limits it to one region. */
    async createObserverLink({ label, region, days } = {}) {
      const name = str(label, "Kimga", 80), n = LINK_DAYS.includes(Number(days)) ? Number(days) : 90;
      if (region && !Object.hasOwn(REGIONS, region)) throw fail(400, "Viloyat noto‘g‘ri", "invalid");
      const key = `ob_${secret()}`, lid = id("ob_");
      await db.run("INSERT INTO observer_links (id, token_hash, label, region, expires_at) VALUES (?,?,?,?, now() + make_interval(days => ?))", lid, sha256(key), name, region || null, n);
      await audit("admin", "observer_link_created", lid);
      return { id: lid, label: name, region: region || null, days: n, url: `${config.publicUrl}/qomita#k=${key}` };
    },
    observerLinks: () => db.all("SELECT id, label, region, created_at, expires_at, revoked_at, views, last_seen_at FROM observer_links ORDER BY created_at DESC LIMIT 100"),
    async revokeObserverLink(lid) {
      const row = await db.one("UPDATE observer_links SET revoked_at=now() WHERE id=? AND revoked_at IS NULL RETURNING id", String(lid ?? ""));
      if (!row) throw fail(404, "Topilmadi", "notfound");
      await audit("admin", "observer_link_revoked", row.id);
      return { ok: true };
    },
    /** For whoever holds a live link. A regional link always shows its own region, whatever is asked. */
    async observerReport(key, { days, region } = {}) {
      const l = KEY.test(String(key ?? "")) ? await db.one("UPDATE observer_links SET views=views+1, last_seen_at=now() WHERE token_hash=? AND revoked_at IS NULL AND expires_at > now() RETURNING label, region, expires_at", sha256(key)) : null;
      if (!l) throw fail(401, "Havola muddati o‘tgan yoki bekor qilingan", "auth");
      return { viewer: { label: l.label, region: l.region, expires_at: l.expires_at }, ...(await report({ days, region: l.region ?? region ?? null })) };
    },
  };
}
