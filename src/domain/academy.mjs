// The host academy. A provider (or their manager) reads a short lesson and takes its test; the server grades it.
// Passing every lesson makes a "trained host". The quality mark also needs verification and guests' own ratings, so it
// can be lost again: it is worked out each time, never stored.
import { LESSONS, lessonOf } from "../lib/academy.mjs";
import { fail, notFound } from "../lib/util.mjs";

export const QUALITY = { reviews: 3, rating: 4.5 };
/** SQL for the two marks of the provider `h`. */
export const TRAINED = "h.trained_at IS NOT NULL";
export const QUALITY_SQL = `(h.trained_at IS NOT NULL AND h.verified_at IS NOT NULL AND (SELECT COUNT(*) >= ${QUALITY.reviews} AND AVG(qr.rating) >= ${QUALITY.rating} FROM reviews qr JOIN listings ql ON ql.id=qr.listing_id WHERE ql.host_id=h.id AND qr.hidden_at IS NULL))`;

export function createAcademy({ db, accounts, audit, events }) {
  async function state(hid) {
    const done = new Map((await db.all("SELECT lesson, passed_at, tries FROM host_lessons WHERE host_id=?", hid)).map((r) => [r.lesson, r]));
    const h = await db.one(`SELECT h.trained_at, h.verified_at IS NOT NULL verified, ${QUALITY_SQL} quality,
      (SELECT COUNT(*)::int FROM reviews r JOIN listings l ON l.id=r.listing_id WHERE l.host_id=h.id AND r.hidden_at IS NULL) reviews,
      (SELECT AVG(r.rating)::float FROM reviews r JOIN listings l ON l.id=r.listing_id WHERE l.host_id=h.id AND r.hidden_at IS NULL) rating FROM hosts h WHERE h.id=?`, hid);
    return {
      trained_at: h.trained_at, verified: h.verified, quality: h.quality, reviews: h.reviews, rating: h.rating == null ? null : Math.round(h.rating * 10) / 10, need: QUALITY,
      lessons: LESSONS.map(({ id, icon, minutes, title, points, quiz }) => ({ id, icon, minutes, title, points, passed_at: done.get(id)?.passed_at ?? null, quiz: quiz.map(({ q, options }) => ({ q, options })) })),
    };
  }
  return {
    academy: async (credential) => state((await accounts.authHost(credential)).id),
    /** Grades one test. Says which questions were wrong, never which option was right. */
    async takeLesson(credential, lessonId, body) {
      const h = await accounts.authHost(credential), l = lessonOf(lessonId);
      if (!l) throw notFound("Dars topilmadi");
      const a = body?.answers;
      if (!Array.isArray(a) || a.length !== l.quiz.length || a.some((x) => !Number.isInteger(x))) throw fail(400, "Hamma savolga javob bering", "invalid");
      const wrong = l.quiz.flatMap((q, i) => (q.answer === a[i] ? [] : [i])), passed = wrong.length === 0;
      let finished = false;
      await db.tx(async () => {
        await db.run(`INSERT INTO host_lessons (host_id, lesson, tries, passed_at) VALUES (?,?,1,CASE WHEN ?::boolean THEN now() END)
          ON CONFLICT (host_id, lesson) DO UPDATE SET tries=host_lessons.tries+1, passed_at=COALESCE(host_lessons.passed_at, EXCLUDED.passed_at)`, h.id, l.id, passed);
        if (!passed) return;
        const n = (await db.one("SELECT COUNT(*)::int n FROM host_lessons WHERE host_id=? AND passed_at IS NOT NULL AND lesson = ANY(?::text[])", h.id, LESSONS.map((x) => x.id))).n;
        if (n === LESSONS.length && (await db.run("UPDATE hosts SET trained_at=now() WHERE id=? AND trained_at IS NULL", h.id)).changes) {
          finished = true;
          await audit(`host:${h.id}`, "academy.trained", h.id);
          for (const x of await db.all("SELECT id FROM listings WHERE host_id=? AND status='published'", h.id)) events.emit("listing", { listing: x.id });
        }
      });
      return { passed, wrong, finished, ...(await state(h.id)) };
    },
  };
}
