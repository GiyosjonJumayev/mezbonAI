// Entry tickets linked to historic sites, transfers sold per vehicle, and the trip assistant using both.
import test from "node:test";
import assert from "node:assert/strict";
import { req, serve, status } from "./helpers.mjs";

async function app() {
  const s = await serve();
  const office = await s.core.createHost("Kassa", { type: "operator" }), ticket = await s.publishListing(office.key);
  const cars = await s.core.createHost("Afsona", { type: "agency" }), ride = await s.publishListing(cars.key);
  return { ...s, office, ticket, cars, ride };
}

test("a ticket names its historic site; a transfer is sold per vehicle with passengers, pickup and flight", async () => {
  const s = await app();
  await status(s.core.updateListing(s.office.key, s.ticket.id, { site_id: "atlantis" }), 400);
  await s.core.updateListing(s.office.key, s.ticket.id, { category: "ticket", region: "samarqand", site_id: "registon" });
  const pub = await s.get(`/api/listings/${s.ticket.id}`);
  assert.deepEqual([pub.category, pub.site_id, pub.unit], ["ticket", "registon", "person"]);
  assert.ok((await s.get("/api/listings?log=0&category=ticket")).some((l) => l.id === s.ticket.id));
  await status(s.core.updateListing(s.cars.key, s.ride.id, { route: { from_region: "mars" } }), 400);
  await s.core.updateListing(s.cars.key, s.ride.id, { category: "transfer", region: "samarqand", unit: "vehicle", seats: 4, capacity: 3, price_uzs: 600000, route: { from: "Samarqand", to: "Buxoro", from_region: "samarqand", to_region: "buxoro" } });
  const r = await s.get(`/api/listings/${s.ride.id}`);
  assert.deepEqual([r.unit, r.seats, r.route.to_region], ["vehicle", 4, "buxoro"]);
  await status(s.core.book(req(s.ride, { guests: 2, details: { passengers: 9 } })), 400);
  await status(s.core.book(req(s.ride, { guests: 1, details: { flight: "not a flight" } })), 400);
  const b = await s.core.book(req(s.ride, { guests: 2, details: { passengers: 7, pickup: "Hotel Registan Plaza", flight: "hy 271", note: "Call me +998 90 123 45 67" } }));
  const row = await s.db.one("SELECT details, total_uzs FROM bookings WHERE token=?", b.token);
  assert.deepEqual([row.details.passengers, row.details.pickup, row.details.flight], [7, "Hotel Registan Plaza", "HY271"]);
  assert.ok(!row.details.note.includes("123 45"), "contacts never pass in the note");
  assert.ok(Number(row.total_uzs) >= 1_200_000, "two vehicles");
  const plain = await s.core.book(req(s.ride, { guests: 1, time: "15:00" }));
  assert.equal((await s.db.one("SELECT details FROM bookings WHERE token=?", plain.token)).details.passengers, 1, "a transfer always knows its passengers");
});

test("the trip assistant adds the ticket after its site and the transfer on the day of moving", async () => {
  const s = await app();
  await s.core.updateListing(s.office.key, s.ticket.id, { category: "ticket", region: "samarqand", site_id: "registon" });
  await s.core.updateListing(s.cars.key, s.ride.id, { category: "transfer", region: "samarqand", unit: "vehicle", seats: 4, route: { from_region: "samarqand", to_region: "buxoro" } });
  const p = await (await s.post("/api/assistant/plan", { text: "4 days in Samarkand and Bukhara", lang: "en" })).json();
  const all = p.days.flatMap((d) => d.items);
  const reg = all.findIndex((x) => x.type === "site" && x.id === "registon");
  assert.ok(reg >= 0 && all[reg + 1]?.id === s.ticket.id, "the ticket follows Registan");
  const move = p.days.findIndex((d) => d.region === "buxoro");
  assert.equal(p.days[move].items[0].id, s.ride.id, "the ride opens the first Bukhara day");
});
