// The public documents with the operator's own details filled in, the help centre, and requests to support.
import { DOCS, FAQ } from "../lib/legal.mjs";
import { PLANS } from "./plans.mjs";
import { CANCEL_HOURS, DECIDE_HOURS, HOLD_MIN } from "./bookings.mjs";
import { fail, id, lang, notFound, str } from "../lib/util.mjs";
import { cleanEmail } from "./mail.mjs";
import { scan } from "./trust.mjs";

const TOPICS = ["booking", "payment", "host", "safety", "other"];
const HAND = ["uz", "en", "ru"];

export function createSupport({ db, config, events }) {
  const op = config.operator ?? {};
  const fill = (text, g) => text
    .replaceAll("{company}", op.name ?? "SilkRoad Experience OS").replaceAll("{email}", op.email ?? (g === "ru" ? "адрес поддержки на этой странице" : g === "uz" ? "ushbu sahifadagi yordam manzili" : "the support address on this page"))
    .replaceAll("{holdMin}", String(HOLD_MIN)).replaceAll("{decideHours}", String(DECIDE_HOURS)).replaceAll("{cancelHours}", String(CANCEL_HOURS)).replaceAll("{retentionDays}", String(config.retentionDays ?? 365))
    .replaceAll("{free}", String(PLANS.free.commission)).replaceAll("{pro}", String(PLANS.pro.commission)).replaceAll("{business}", String(PLANS.business.commission))
    .replaceAll("{location}", op.dataLocation ? ({ uz: ` Ma’lumotlar ${op.dataLocation}dagi serverlarda saqlanadi.`, ru: ` Данные хранятся на серверах в: ${op.dataLocation}.`, en: ` Data is stored on servers in ${op.dataLocation}.` })[g] : "");
  const operator = () => ({ name: op.name ?? null, address: op.address ?? null, inn: op.inn ?? null, email: op.email ?? null, phone: op.phone ?? null, telegram: op.telegram ?? null });

  return {
    /** terms, privacy or guarantee, in Uzbek, Russian or English (other languages read English). */
    legalDoc(docId, g) {
      const doc = DOCS[docId];
      if (!doc) throw notFound("Topilmadi");
      const l = HAND.includes(g) ? g : "en", d = doc[l];
      return { id: docId, lang: l, title: d.title, sections: d.sections.map((x) => ({ h: x.h, p: x.p.map((t) => fill(t, l)) })), draft: !config.legalReviewed, operator: operator() };
    },
    help(g) {
      const l = HAND.includes(g) ? g : "en";
      return { lang: l, faq: FAQ[l].map((x) => ({ ...x, a: fill(x.a, l) })), operator: operator(), draft: !config.legalReviewed };
    },
    /** A question to support. Stored, and sent to the support address when there is one. */
    async supportAsk(p = {}) {
      const email = cleanEmail(p.email);
      if (!email) throw fail(400, "Email kerak", "email");
      if (!TOPICS.includes(p.topic)) throw fail(400, "Mavzu noto‘g‘ri", "invalid");
      const text = scan(str(p.text, "Xabar", 2000)).text;
      if (text.trim().length < 5) throw fail(400, "Xabarni to‘liqroq yozing", "invalid");
      const booking = typeof p.booking === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(p.booking.trim()) ? p.booking.trim() : null;
      const rid = id("sr_");
      await db.run("INSERT INTO support_requests (id, name, email, lang, topic, booking, text) VALUES (?,?,?,?,?,?,?)", rid, str(p.name, "Ism", 80), email, lang(p.lang), p.topic, booking, text);
      events.emit("support", { id: rid });
      return { ok: true, id: rid };
    },
    supportById: (rid) => db.one("SELECT * FROM support_requests WHERE id=?", rid),
    adminSupport: () => db.all("SELECT * FROM support_requests ORDER BY status='done', created_at DESC LIMIT 200"),
    async adminSupportDone(rid, done = true) {
      const r = await db.run("UPDATE support_requests SET status=?, done_at = CASE WHEN ? THEN now() ELSE NULL END WHERE id=?", done ? "done" : "open", Boolean(done), String(rid ?? ""));
      if (!r.changes) throw notFound("Topilmadi");
      return { ok: true };
    },
  };
}
