// For investors: a public page with what is built and what is live, and private links that show one investor the full
// numbers (money, funnel, growth) without an admin login. Every number is counted from the database, never typed in;
// sample providers and test payments are left out unless the whole site is a demonstration, and then it says so.
import { CATEGORIES, LANGS, REGIONS } from "../lib/i18n.mjs";
import { fail, id, secret, sha256, str } from "../lib/util.mjs";
import { PLANS } from "./plans.mjs";

const KEY = /^iv_[\w-]{32}$/, LINK_DAYS = [7, 30, 90];

export function createInvestors({ db, audit, metrics, partners, config }) {
  const sample = () => Boolean(config.testPayments);
  return {
    /** What anyone may see: the product as built, live supply, completed visits and signed interest. No money. */
    async investorSummary() {
      const impact = await metrics.impact(), letters = await partners.letterTotals();
      return {
        sample: impact.sample,
        built: { languages: LANGS.length, regions: Object.keys(REGIONS).length, activities: Object.keys(CATEGORIES).length },
        supply: impact.supply,
        traction: { visits: impact.totals.visits, guests: impact.totals.guests, hosts: impact.totals.hosts, regions: impact.totals.regions, languages: impact.totals.languages, host_share: impact.totals.host_share },
        letters: { confirmed: letters.confirmed, joined: letters.joined, regions: letters.regions, groups_week: letters.groups_week },
        plans: Object.fromEntries(Object.entries(PLANS).map(([k, p]) => [k, { price: p.price, commission: p.commission }])),
        contact: config.investorEmail ?? config.operator?.email ?? null,
      };
    },

    // ---- private links --------------------------------------------------------------------------------
    /** The link is shown once; only its hash is kept. */
    async createInvestorLink({ label, days } = {}) {
      const name = str(label, "Kimga", 80), n = LINK_DAYS.includes(days) ? days : 30, key = `iv_${secret()}`, lid = id("iv_");
      await db.run("INSERT INTO investor_links (id, token_hash, label, expires_at) VALUES (?,?,?, now() + make_interval(days => ?))", lid, sha256(key), name, n);
      await audit("admin", "investor_link_created", lid);
      return { id: lid, label: name, days: n, url: `${config.publicUrl}/investorlar#k=${key}` };
    },
    investorLinks: () => db.all("SELECT id, label, created_at, expires_at, revoked_at, views, last_seen_at FROM investor_links ORDER BY created_at DESC LIMIT 100"),
    async revokeInvestorLink(lid) {
      const r = await db.one("UPDATE investor_links SET revoked_at=now() WHERE id=? AND revoked_at IS NULL RETURNING id", String(lid ?? ""));
      if (!r) throw fail(404, "Topilmadi", "notfound");
      await audit("admin", "investor_link_revoked", r.id);
      return { ok: true };
    },
    /** The full numbers for whoever holds a live link. Each opening is counted, so the founder sees that it was read. */
    async investorLive(key, days) {
      const l = KEY.test(String(key ?? "")) ? await db.one("UPDATE investor_links SET views=views+1, last_seen_at=now() WHERE token_hash=? AND revoked_at IS NULL AND expires_at > now() RETURNING label, expires_at", sha256(key)) : null;
      if (!l) throw fail(401, "This link has expired or was withdrawn", "auth");
      return { label: l.label, expires_at: l.expires_at, ...(await metrics.investor({ days: Number(days) || 90, sample: sample() })) };
    },
  };
}
