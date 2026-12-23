// A month of sample activity for demonstrations. Every provider in it is marked as a sample.
import { dressSamples, seed } from "./seed.mjs";
import { addDays, DAY, today } from "./lib/util.mjs";

/** Fills an empty database; returns null when there is data already. */
export async function fillDemo({ db, core, payments, admin, resellers, agencies, quotes }) {
  const day = (n) => addDays(today(), n);
  if (!(await seed(db, core))) return null;

  const offer = async (who, type, texts) => {
    const h = await core.createHost(who, { type, demo: true }), out = [];
    for (const t of texts) {
      const l = await core.createDraft(h.key, t);
      await core.updateListing(h.key, l.id, { weekdays: [1, 2, 3, 4, 5, 6, 7] });
      out.push(await core.publish(h.key, l.id));
    }
    return { ...h, listings: out };
  };
  const rustam = await offer("Rustam usta", "artisan", ["Men Rishtonda kulolman. Loydan lagan yasashni o‘rgataman. Ikki soat, yuz ellik ming so‘m, sakkiz kishi.", "Rishtonda qishloq hayotini ko‘rsataman, uch soat, 80 ming so‘m, olti kishi"]);
  const more = [];
  for (const x of [
    ["Samarqand oilasi", "guesthouse", ["Samarqandda palov damlashni o‘rgataman, uch soat, 180 ming so‘m, 8 kishi", "Samarqandda kashta tikamiz, ikki soat, 110 ming so‘m, 6 kishi"]],
    ["Buxoro misgari", "artisan", ["Buxoroda misgarlik, ikki soat, 140 ming so‘m, 5 kishi"]],
    ["Xiva yog‘och ustasi", "artisan", ["Xivada yog‘och o‘ymakorligi, ikki soat, 160 ming so‘m, 4 kishi"]],
    ["Toshkent sayohat", "provider", ["Toshkentda milliy taomlar pishiramiz, uch soat, 190 ming so‘m, 10 kishi"]],
    ["Kulol Aziz", "artisan", ["Rishtonda kulolman, ikki soat, 170 ming so'm, 6 kishi"]], ["Kulol Baxrom", "artisan", ["Rishtonda kulolman, ikki soat, 200 ming so'm, 6 kishi"]], ["Kulol Dilshod", "artisan", ["Rishtonda kulolman, ikki soat, 230 ming so'm, 6 kishi"]],
  ]) more.push(await offer(...x));
  await dressSamples(db);
  for (const h of [rustam, more[0], more[1]]) await admin.verifyHost(h.id, true);
  await core.setContact(rustam.key, { phone: "+998 90 000 00 00" });
  for (const l of rustam.listings) await core.updateListing(rustam.key, l.id, { address: "Namuna ko‘chasi 1, Rishton", point: { lat: 40.3567, lng: 71.2834 } });
  for (const plan of ["pro", "business"]) await payments.startPlan(rustam.key, plan, "test");
  await core.updateListing(rustam.key, rustam.listings[1].id, { nights: 1 }); // a night in the village: registration of foreign guests (E-mehmon)

  const names = ["Li Wei", "Emma", "Kim", "Anna", "Yuki", "Omar", "Paul"], langs = ["zh", "de", "ko", "en", "ja", "ar", "fr"], channel = ["web", "hotel", "ai"], out = { key: rustam.key, host: rustam.id, a: rustam.listings[0].id, b: rustam.listings[1].id };
  for (let i = 0; i < 26; i++) {
    const l = rustam.listings[i % 4 === 3 ? 1 : 0];
    const x = await core.book({ listing_id: l.id, date: day(1 + (i % 12)), time: i % 2 ? "10:00" : "15:00", guests: 1 + (i % 3), guest_name: names[i % 7], email: `mehmon${i % 9}@example.com`, phone: "+998900000001", lang: langs[i % 7], hotel_code: channel[i % 3] === "hotel" ? "vodiy" : undefined, source: channel[i % 3] === "ai" ? "ai" : undefined });
    await payments.startBooking(x.token, "test");
    if (i < 24) await core.decide(rustam.key, await core.bookingId(x.token), true);
    await db.run("UPDATE bookings SET created_at=?, asked_at = CASE WHEN decided_at IS NULL THEN asked_at ELSE decided_at - interval '2 hours' END WHERE token=?", new Date(Date.now() - ((i * 7) % 29) * DAY - 3600e3).toISOString(), x.token);
    if (i === 0) out.today = x.token;
    if (i === 1) out.future = x.token;
    if (i === 25) out.waiting = x.token;
    if (i > 1 && i < 10) { // visits that already happened, with reviews
      await db.run("UPDATE bookings SET date=?, checked_in_at=now() - interval '1 day' WHERE token=?", day(-i), x.token);
      if (i < 7) await core.review(x.token, { rating: i === 4 ? 4 : 5 });
    }
  }
  for (const [i, o] of more.entries()) for (let k = 0; k < 3; k++) { // the other providers had visitors too
    const x = await core.book({ listing_id: o.listings[0].id, date: day(8 + k), time: "15:00", guests: 2, guest_name: names[(i + k) % 7], email: `mehmon${10 + i * 3 + k}@example.com`, lang: langs[(i + k) % 7] });
    await payments.startBooking(x.token, "test");
    await core.decide(o.key, await core.bookingId(x.token), true);
    await db.run("UPDATE bookings SET date=?, created_at=?, checked_in_at=now() - interval '1 day' WHERE token=?", day(-2 - k - i), new Date(Date.now() - (6 + k * 17 + i * 5) * DAY).toISOString(), x.token);
  }
  // Sample passport details (marked SAMPLE) for two of the overnight stays; one is already registered.
  const nightly = await db.all("SELECT token, guests FROM bookings WHERE listing_id=? AND status='confirmed' AND date >= ? ORDER BY date LIMIT 2", rustam.listings[1].id, day(1));
  const sample = (n) => Array.from({ length: n }, (_, k) => (k === 2 ? { surname: "Namuna", given: "Aziz", country: "UZ" } : { surname: ["Li", "Weber"][k], given: ["Wei", "Emma"][k], country: ["CN", "DE"][k], sex: ["M", "F"][k], birth: ["1990-04-12", "1987-09-03"][k], passport: `SAMPLE00${k + 1}`, expiry: "2032-01-01" }));
  for (const [k, s] of nightly.entries()) {
    await core.saveStay(s.token, { people: sample(s.guests), consent: true });
    if (k === 1) await core.markStay(rustam.key, await core.bookingId(s.token), { reg_no: "NAMUNA-1" });
  }
  await db.run("UPDATE bookings SET date=?, time='23:30' WHERE token=?", day(0), out.today);
  out.code = (await core.guestBooking(out.today)).ticket.code;
  await core.message("guest", out.future, { code: "q_vegetarian" });
  const back = await core.book({ listing_id: more[0].listings[0].id, date: day(6), time: "10:00", guests: 2, guest_name: "Emma", lang: "de" });
  await payments.startBooking(back.token, "test");
  await core.cancel(back.token);
  out.refunded = back.token;
  out.pending = (await core.book({ listing_id: more[1].listings[0].id, date: day(7), time: "10:00", guests: 2, guest_name: "Kim", lang: "ko" })).token;
  const plan = await core.planTrip({ from: day(4), days: 5, guests: 2 });
  out.trip = (await core.bookTrip({ items: plan.days.flatMap((d) => d.items.map((x) => ({ listing_id: x.listing_id, date: d.date, time: x.time }))), guests: 2, guest_name: "Anna", lang: "en" })).token;
  for (let i = 0; i < 90; i++) await core.view(i % 3 ? out.a : out.b, langs[i % 7]);
  for (const [region, category, n, lang] of [["surxondaryo", "wood", 6, "ko"], ["namangan", "metal", 4, "zh"], ["fargona", "pottery", 9, "de"], ["buxoro", "wood", 3, "en"]]) for (let i = 0; i < n; i++) await core.search({ region, category, lang });
  // Prices that follow the day and the group
  await core.updateListing(rustam.key, out.a, { pricing: { weekend: 10, group: { from: 4, pct: 10 } } });
  await core.updateListing(more[0].key, more[0].listings[0].id, { pricing: { last: { hours: 72, pct: 20 } } });
  await core.updateListing(more[4].key, more[4].listings[0].id, { pricing: { last: { hours: 48, pct: 15 }, group: { from: 5, pct: 12 } } });
  await db.run("UPDATE searches SET demo=true");
  // Sample searches of the last eight weeks, more of them lately, some for a day in the coming months.
  await db.run(`UPDATE searches x SET created_at = now() - make_interval(days => ((y.i * y.i * 7919 % 100)::int * (y.i % 56) / 100)::int), for_date = CASE WHEN y.i % 3 = 0 THEN (now() + make_interval(days => (20 + y.i * 13 % 90)::int))::date END
    FROM (SELECT id, row_number() OVER (ORDER BY id) i FROM searches) y WHERE y.id = x.id`);
  await db.run("INSERT INTO pilot_goals (key, goal, due) VALUES ('offers', 12, ?::date), ('visits', 30, ?::date), ('agencies', 3, ?::date)", day(80), day(80), day(80)); // sample goals
  await core.report(more[4].listings[0].id, { reason: "false", details: "Namuna shikoyat" });
  if (resellers) { // a sample agency, to try the agency portal
    await resellers.setResell(rustam.key, out.a, true);
    await resellers.setResell(rustam.key, out.b, true);
    const agency = await resellers.createReseller({ name: "Namuna Travel (namuna)", pct: 10 });
    out.agencyKey = agency.key;
    await resellers.giveAllotment(rustam.key, { listing_id: out.a, reseller_id: agency.id, date_from: day(10), date_to: day(60), places: 2, release_days: 7 });
    if (quotes) { // a sample quote of that agency to its own client
      const { token } = await agencies.agencySignIn(agency.key), row = await agencies.agencyOf(token);
      await quotes.saveQuote(row, null, { client: "Emma (namuna)", title: "Two days in Rishton (sample)", lang: "en", guests: 2, margin_pct: 15, valid_until: day(21), note: "Your guide meets you at the station.",
        items: [{ listing_id: out.a, date: day(20), time: "10:00" }, { listing_id: out.b, date: day(21), time: "10:00" }, { title: "Car with a driver", date: day(20), price_uzs: 900000 }] });
    }
  }

  // Sample daily users for the dashboard's Activity tab: 60 days of visitors, travellers, providers and agencies,
  // drawn from fixed pools so the same "person" comes back on several days, as real people do. Marked as sample actors.
  const pools = { visitor: [400, 30, 110], guest: [60, 3, 14], host: [9, 2, 7], agency: [3, 0, 2] };
  for (let back = 59; back >= 0; back--) {
    const d = day(-back), weekend = [0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay());
    for (const [audience, [size, lo, hi]] of Object.entries(pools)) {
      const n = Math.round((lo + Math.random() * (hi - lo)) * (audience === "visitor" && weekend ? 1.3 : 1) * (1 + (59 - back) / 120));
      const who = new Set(Array.from({ length: n }, () => Math.floor(Math.random() * size)));
      for (const i of who) await db.run("INSERT INTO activity (day, audience, actor) VALUES (?,?,?) ON CONFLICT DO NOTHING", d, audience, `sample-${audience}-${i}`);
    }
  }
  return out;
}
