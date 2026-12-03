// When places are free. Everything that sells or moves a place asks here, inside the same transaction.
import { addDays, bad, fail, int, isDate, isoWeekday, tashkentNow, today } from "../lib/util.mjs";

/** A booking holds its place while it is paid, confirmed, or still within its payment time. */
export const LIVE = "(status IN ('paid','confirmed') OR (status='pending' AND expires_at > now()))";
export const openOn = (l, date) => l.weekdays.includes(isoWeekday(date)) && !l.closed.includes(date);

/** `room(date, time)` gives { free, held }: free is what this buyer can take; held is the part of it kept for this buyer alone. */
function build(l, from, days, clock, room) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    if (!openOn(l, date)) continue;
    const times = l.times.filter((t) => `${date}T${t}` > clock).map((time) => { const r = room(date, time); return r.held ? { time, free: r.free, held: r.held } : { time, free: r.free }; });
    if (times.length) out.push({ date, times });
  }
  return out;
}

/** Places kept for an agency count while the visit is more than `release_days` away. */
export const holding = (a, date, day = today()) => a.date_from <= date && date <= a.date_to && date > addDays(day, a.release_days);

export function createAvailability({ db, catalog, events }) {
  const key = (lid, date, time) => `${lid}|${date}T${time}`;
  /**
   * Everything that decides the room at some listings between two dates, in three queries:
   * what is booked (and by which agency), the provider's changed sizes, and the places kept for agencies.
   * Returns room(l, date, time, viewer) → { free, held, kept }: `kept` is what agencies still hold there in all.
   */
  async function state(ids, from, to, except = null) {
    const rows = await db.all(`SELECT listing_id, date, time, reseller_id, SUM(guests)::int n FROM bookings WHERE listing_id = ANY(?::text[]) AND date>=? AND date<? AND ${LIVE} AND (?::text IS NULL OR id<>?) GROUP BY listing_id, date, time, reseller_id`, ids, from, to, except, except);
    const rules = new Map((await db.all("SELECT listing_id, date, time, capacity FROM slot_rules WHERE listing_id = ANY(?::text[]) AND date>=? AND date<?", ids, from, to)).map((r) => [key(r.listing_id, r.date, r.time), r.capacity]));
    const allots = await db.all("SELECT listing_id, reseller_id, date_from, date_to, places, release_days FROM allotments WHERE listing_id = ANY(?::text[]) AND ended_at IS NULL AND date_to >= ? AND date_from < ?", ids, from, to);
    const used = new Map(), by = new Map(), day = today();
    for (const r of rows) {
      const k = key(r.listing_id, r.date, r.time);
      used.set(k, (used.get(k) ?? 0) + r.n);
      if (r.reseller_id) by.set(`${k}|${r.reseller_id}`, (by.get(`${k}|${r.reseller_id}`) ?? 0) + r.n);
    }
    return (l, date, time, viewer = null) => {
      const k = key(l.id, date, time), total = (rules.get(k) ?? l.capacity) - (used.get(k) ?? 0), kept = new Map();
      for (const a of allots) if (a.listing_id === l.id && holding(a, date, day)) kept.set(a.reseller_id, (kept.get(a.reseller_id) ?? 0) + a.places);
      let others = 0, own = 0;
      for (const [rid, places] of kept) { const left = Math.max(0, places - (by.get(`${k}|${rid}`) ?? 0)); if (rid === viewer) own = left; else others += left; }
      const free = Math.max(0, total - others);
      return { free, held: Math.min(own, free), kept: others + own };
    };
  }
  /** The same for many listings at once. Travellers' view: places kept for agencies are not offered. */
  async function slotsMany(list, from, days) {
    const room = await state(list.map((l) => l.id), from, addDays(from, days)), clock = tashkentNow().slice(0, 16);
    return new Map(list.map((l) => [l.id, build(l, from, days, clock, (date, time) => room(l, date, time))]));
  }
  /** Free places per open slot for `days` calendar days from `from`. Past slots are left out. An agency (`viewer`) also sees the places kept for it. */
  async function slots(l, from, days, except = null, viewer = null) {
    const room = await state([l.id], from, addDays(from, days), except);
    return build(l, from, days, tashkentNow().slice(0, 16), (date, time) => room(l, date, time, viewer));
  }
  return {
    slots, slotsMany,
    /** Queues everyone who wants a place at this listing, so two guests can never buy the last one. Call inside a transaction. */
    lock: (lid) => db.one("SELECT id FROM listings WHERE id=? FOR UPDATE", lid),
    async free(l, date, time, except, viewer = null) { return (await slots(l, date, 1, except, viewer))[0]?.times.find((t) => t.time === time)?.free ?? 0; },
    /** Checks that a date and time can be chosen at all. */
    check(l, date, time) {
      if (!isDate(date)) throw bad("Sana noto‘g‘ri");
      const clock = tashkentNow();
      if (`${date}T${time}` <= clock.slice(0, 16)) throw fail(400, "Bu vaqt o‘tib ketgan", "past");
      if (date > addDays(clock.slice(0, 10), 365)) throw bad("Sana bir yildan uzoq");
      if (!openOn(l, date) || !l.times.includes(time)) throw fail(409, "Mezbon bu vaqtda ishlamaydi", "closed");
    },
    async availability(lid, from, days = 21) {
      const d = today();
      return slots(await catalog.published(lid), isDate(from) && from > d && from <= addDays(d, 366) ? from : d, Math.min(60, Math.max(1, days | 0)));
    },
    async slotCalendar(credential, lid, from, days = 14) {
      const l = await catalog.ownListing(credential, lid), start = isDate(from) && from > today() && from <= addDays(today(), 366) ? from : today();
      const n = Math.min(31, Math.max(1, days | 0)), end = addDays(start, n);
      const used = new Map((await db.all(`SELECT date, time, SUM(guests)::int n FROM bookings WHERE listing_id=? AND date>=? AND date<? AND ${LIVE} GROUP BY date, time`, l.id, start, end)).map((r) => [`${r.date}T${r.time}`, r.n]));
      const rules = new Map((await db.all("SELECT date, time, capacity FROM slot_rules WHERE listing_id=? AND date>=? AND date<?", l.id, start, end)).map((r) => [`${r.date}T${r.time}`, r.capacity]));
      const room = await state([l.id], start, end);
      return {
        id: l.id, title: l.i18n.uz.title, base: l.capacity, status: l.status,
        days: Array.from({ length: n }, (_, i) => {
          const date = addDays(start, i);
          return { date, open: openOn(l, date), closed: l.closed.includes(date), slots: l.times.map((time) => {
            const k = `${date}T${time}`, rule = rules.get(k);
            return { time, booked: used.get(k) ?? 0, capacity: rule ?? l.capacity, changed: rule != null, kept: room(l, date, time).kept };
          }) };
        }),
      };
    },
    /** capacity null returns the slot to the listing's normal size; 0 stops new bookings. Existing bookings are never touched. */
    async setSlot(credential, lid, { date, time, capacity }) {
      const l = await catalog.ownListing(credential, lid);
      if (!isDate(date) || date < today()) throw bad("Sana noto‘g‘ri");
      if (!l.times.includes(time)) throw bad("Bu vaqt jadvalda yo‘q");
      if (capacity === null || capacity === l.capacity) await db.run("DELETE FROM slot_rules WHERE listing_id=? AND date=? AND time=?", l.id, date, time);
      else {
        int(capacity, "Joylar soni", 0, 100);
        await db.run("INSERT INTO slot_rules (listing_id,date,time,capacity) VALUES (?,?,?,?) ON CONFLICT (listing_id,date,time) DO UPDATE SET capacity=excluded.capacity", l.id, date, time, capacity);
      }
      events.emit("slots", { listing: l.id });
      return (await this.slotCalendar(credential, lid, date, 1)).days[0];
    },
  };
}
