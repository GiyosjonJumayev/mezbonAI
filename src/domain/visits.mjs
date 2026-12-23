// Visits to providers' homes. A team member fills in the visit on a phone, often without a connection, and sends it later.
// Every step can be repeated: the visit's own number, made on the phone, keeps one provider, one offer and one set of photos.
import { CATEGORIES, REGIONS } from "../lib/i18n.mjs";
import { consentText } from "../../public/consent.js";
import { asHost } from "./accounts.mjs";
import { PLANS } from "./plans.mjs";
import { bad, fail, known, notFound, sha256, str } from "../lib/util.mjs";

const ID = /^v_[0-9a-f]{32}$/, MAX_SIGN = 150_000, PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), MAX_VISIT_PHOTOS = 6;
const offerName = (o) => `${CATEGORIES[o.category].uz}, ${o.place || REGIONS[o.region]}`;

export function createVisits({ db, core, admin, audit }) {
  const busy = new Map(); // one step at a time for a visit, even when a phone sends twice
  const alone = async (vid, job) => { const before = busy.get(vid) ?? Promise.resolve(), mine = before.catch(() => {}).then(job); busy.set(vid, mine); try { return await mine; } finally { if (busy.get(vid) === mine) busy.delete(vid); } };
  const find = async (vid) => { const v = ID.test(String(vid ?? "")) ? await db.one("SELECT * FROM visits WHERE id=?", vid) : null; if (!v) throw notFound("Tashrif topilmadi"); if (v.withdrawn_at) throw fail(409, "Rozilik qaytarib olingan", "state"); return v; };

  return {
    /** Saves the visit: the consent once and for all, then the provider and the draft offer. */
    saveVisit: (p = {}) => {
      if (!ID.test(String(p.id ?? ""))) throw bad("Tashrif raqami noto‘g‘ri");
      return alone(p.id, async () => {
        const o = p.offer ?? {}, c = p.consent ?? {};
        if (!known(CATEGORIES, o.category)) throw bad("Mashg‘ulot turini tanlang");
        if (!known(REGIONS, o.region)) throw bad("Viloyatni tanlang");
        let v = await db.one("SELECT * FROM visits WHERE id=?", p.id);
        if (v?.withdrawn_at) throw fail(409, "Rozilik qaytarib olingan", "state");
        if (!v) {
          const signed = str(c.signed, "To‘liq ism", 80), sign = Buffer.from(String(c.signature ?? ""), "base64"), at = new Date(c.at ?? NaN);
          const text = consentText({ signed, offer: offerName(o), price: Number(o.price_uzs), perVehicle: o.category === "transfer", commission: PLANS.free.commission, photosOk: c.photos_ok === true });
          if (c.agreed !== true || c.text !== text) throw bad("Rozilik matni o‘zgargan. Mezbonga qayta o‘qib bering va imzo oling");
          if (sign.length < 200 || sign.length > MAX_SIGN || !sign.subarray(0, 8).equals(PNG)) throw bad("Imzo yo‘q");
          if (Number.isNaN(+at) || at > new Date(Date.now() + 864e5)) throw bad("Imzo sanasi noto‘g‘ri");
          await db.tx(async () => {
            const h = await core.createHost(p.name, { type: p.type ?? "artisan" });
            if (p.phone) await core.setContact(asHost(h.id), { phone: p.phone });
            await db.run("INSERT INTO visits (id, host_id, signed_name, consent, consent_hash, photos_ok, signature, signed_at) VALUES (?,?,?,?,?,?,?,?)", p.id, h.id, signed, text, sha256(text).toString("hex"), c.photos_ok === true, sign, at.toISOString());
          });
          await audit("admin", "visit_saved", p.id);
          v = await db.one("SELECT * FROM visits WHERE id=?", p.id);
        }
        const me = asHost(v.host_id);
        if (!v.listing_id) {
          const l = await core.createDraft(me, str(p.said, "Mezbon aytganlari", 4000));
          await db.run("UPDATE visits SET listing_id=? WHERE id=?", l.id, v.id); v.listing_id = l.id;
        }
        if (!v.published_at) {
          const vehicle = o.category === "transfer";
          await core.updateListing(me, v.listing_id, { category: o.category, region: o.region, place: o.place || null, price_uzs: o.price_uzs, duration_min: o.duration_min, capacity: o.capacity, weekdays: o.weekdays, times: o.times, address: o.address || null, ...(o.point && { point: o.point }), ...(vehicle && { unit: "vehicle" }) });
        }
        return { id: v.id, host_id: v.host_id, listing_id: v.listing_id, photos: Object.keys(v.photos).map(Number), photos_ok: v.photos_ok };
      });
    },
    /** Photo number `n` of the visit, once. `store(add)` writes the file and calls add(name). */
    visitPhoto: (vid, n, store) => alone(vid, async () => {
      const v = await find(vid);
      if (!Number.isInteger(n) || n < 0 || n >= MAX_VISIT_PHOTOS) throw bad("Surat raqami noto‘g‘ri");
      if (!v.photos_ok) throw fail(403, "Mezbon suratlarga rozilik bermagan", "consent");
      if (!v.listing_id) throw fail(409, "Avval tashrifni saqlang", "state");
      if (v.photos[n]) return { ok: true, photos: Object.keys(v.photos).map(Number) };
      let file;
      await store((name) => { file = name; return core.addPhoto(asHost(v.host_id), v.listing_id, name); });
      await db.run("UPDATE visits SET photos = photos || ?::jsonb WHERE id=?", JSON.stringify({ [n]: file }), v.id);
      return { ok: true, photos: [...Object.keys(v.photos).map(Number), n] };
    }),
    /** Puts the offer on sale and gives a one-time link that opens the provider's own cabinet on their phone. */
    finishVisit: (vid) => alone(vid, async () => {
      const v = await find(vid);
      if (!v.listing_id) throw fail(409, "Avval tashrifni saqlang", "state");
      if (!v.published_at) { await core.publish(asHost(v.host_id), v.listing_id); await db.run("UPDATE visits SET published_at=now() WHERE id=?", v.id); await audit("admin", "visit_published", v.id); }
      return { host_id: v.host_id, listing_id: v.listing_id, ...(await admin.recoveryLink(v.host_id)) };
    }),
    visits: () => db.all(`SELECT v.id, v.host_id, v.listing_id, v.signed_name, v.consent, v.photos_ok, v.signed_at, v.published_at, v.withdrawn_at, h.name, h.phone, l.region, l.place, l.status FROM visits v JOIN hosts h ON h.id=v.host_id LEFT JOIN listings l ON l.id=v.listing_id ORDER BY v.created_at DESC LIMIT 200`),
    async visitSignature(vid) { const v = await db.one("SELECT signature FROM visits WHERE id=?", String(vid)); if (!v?.signature) throw notFound("Imzo topilmadi"); return { png: v.signature.toString("base64") }; },
    /** The provider took the consent back: their offers leave the site and the signature is erased. Bookings already made stay. */
    async withdrawVisit(vid) {
      const v = await find(vid);
      await db.tx(async () => { await db.run("UPDATE listings SET status='paused' WHERE host_id=? AND status='published'", v.host_id); await db.run("UPDATE visits SET withdrawn_at=now(), signature=NULL WHERE id=?", v.id); });
      await audit("admin", "visit_withdrawn", v.id);
      return { ok: true };
    },
  };
}
