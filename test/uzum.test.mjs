// Uzum Checkout against a local stand-in that follows its published spec (developer.uzumbank.uz/en/checkout/).
import test from "node:test";
import assert from "node:assert/strict";
import { operationId } from "../src/payments/uzum.mjs";
import { testConfig, day, settle, setup, status } from "./helpers.mjs";

const UZUM = { PUBLIC_URL: "https://silkroad.test", UZUM_TERMINAL_ID: "3fa85f64-5717-4562-b3fc-2c963f66afa6", UZUM_API_KEY: "8e2c1c9a-6a50-4d0e-9b1f-1c2d3e4f5a6b", UZUM_API_URL: "https://checkout-test.uzum.example/" };

/** A small Uzum: registers orders, can be told to complete, decline or confirm refunds later. */
function fakeUzum() {
  const orders = new Map(), calls = [], u = { orders, calls, url: "https://pay.uzum.example/form/1", down: false, confirmRefunds: true };
  u.fetch = async (url, init) => {
    const { origin, pathname } = new URL(url), b = JSON.parse(init.body), h = init.headers;
    calls.push({ path: pathname, body: b, headers: h });
    assert.equal(origin, "https://checkout-test.uzum.example");
    assert.deepEqual([h["X-Terminal-Id"], h["X-API-Key"]], [UZUM.UZUM_TERMINAL_ID, UZUM.UZUM_API_KEY]);
    if (u.down) throw Object.assign(new Error("timeout"), { name: "TimeoutError" });
    const reply = (result, errorCode = 0) => ({ status: 200, json: async () => ({ errorCode, message: errorCode ? "error" : "OK", result }) });
    if (pathname === "/api/v1/payment/register") {
      const id = `00000000-0000-4000-8000-${String(orders.size + 1).padStart(12, "0")}`;
      orders.set(id, { orderId: id, merchantOrderId: b.orderNumber, status: "REGISTERED", totalAmount: b.amount, refundedAmount: 0, reversedAmount: 0 });
      return reply({ orderId: id, paymentRedirectUrl: u.url });
    }
    const o = orders.get(b.orderId);
    if (!o) return reply(null, 3005);
    if (pathname === "/api/v1/payment/getOrderStatus") return reply({ ...o });
    if (pathname === "/api/v1/acquiring/refund") {
      if (u.seen?.has(h["X-Operation-Id"])) return reply(null, 3028); // the same operation twice is refused
      (u.seen ??= new Set()).add(h["X-Operation-Id"]);
      if (u.confirmRefunds) { o.refundedAmount += b.amount; if (o.refundedAmount >= o.totalAmount) o.status = "REFUNDED"; }
      return reply({ operationId: "op" });
    }
    return reply(null, 2000);
  };
  return u;
}
const uzumSetup = async () => { const uzum = fakeUzum(); return { uzum, ...(await setup({ env: UZUM, fetchFn: uzum.fetch })) }; };

test("settings: the three Uzum keys go together, over https", () => {
  assert.ok(testConfig({ UZUM_TERMINAL_ID: "x" }).problems.some((p) => p.includes("UZUM_API_KEY")));
  assert.ok(testConfig({ ...UZUM, UZUM_API_URL: "http://plain.example" }).problems.some((p) => p.includes("UZUM_API_URL")));
  assert.equal(testConfig(UZUM).uzum.api, "https://checkout-test.uzum.example");
  assert.equal(testConfig(UZUM).testPayments, false, "test payments switch off once a real company is set");
  assert.match(operationId("r_1"), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(operationId("r_1"), operationId("r_1"), "a retry carries the same key");
});

test("Uzum: the guest goes to Uzum's page, and only Uzum's own answer marks the booking paid", async () => {
  const { uzum, core, payments, book, db } = await uzumSetup();
  assert.ok(payments.methods().includes("uzum") && payments.tripMethods().includes("uzum"), "partial refunds, so trips can be paid in one go");
  const b = await book();
  const { url } = await payments.startBooking(b.token, "uzum");
  assert.equal(url, uzum.url);
  const sent = uzum.calls[0];
  assert.deepEqual([sent.body.amount, sent.body.currency, sent.body.payType, sent.body.viewType, sent.headers["Content-Language"]], [30_000_000, 860, "ONE_STEP", "REDIRECT", "en-EN"], "tiyin, UZS (860), one step");
  assert.deepEqual(await payments.startBooking(b.token, "uzum"), { url }, "pressing twice makes no second bill");
  const [oid, o] = [...uzum.orders][0];
  // A callback is never believed by itself.
  await payments.uzumNotify({ orderId: oid, orderNumber: o.merchantOrderId, operationState: "SUCCESS", operationType: "AUTHORIZE" });
  assert.equal((await core.guestBooking(b.token)).status, "pending");
  assert.equal((await payments.uzumNotify({ orderNumber: "p_made_up", operationState: "SUCCESS" })).status, "ignored");
  o.status = "COMPLETED";
  for (let i = 0; i < 3; i++) await payments.uzumNotify({ orderId: oid, orderNumber: o.merchantOrderId, operationState: "SUCCESS" });
  const paid = await core.guestBooking(b.token);
  assert.deepEqual([paid.status, paid.payment.status, paid.payment.provider], ["paid", "paid", "uzum"]);
  assert.equal((await db.one("SELECT COUNT(*)::int n FROM audit_log WHERE action='payment_paid'")).n, 1);
});

test("Uzum: a wrong amount, someone else's order or an insecure page is refused; a missed callback is caught up", async () => {
  const { uzum, core, payments, book } = await uzumSetup();
  const b = await book();
  await payments.startBooking(b.token, "uzum");
  const [oid, o] = [...uzum.orders][0];
  Object.assign(o, { status: "COMPLETED", totalAmount: 100 });
  await payments.uzumNotify({ orderId: oid, orderNumber: o.merchantOrderId });
  assert.equal((await core.guestBooking(b.token)).status, "pending", "an amount that does not match pays nothing");
  Object.assign(o, { totalAmount: 30_000_000, merchantOrderId: "p_other" });
  await payments.uzumNotify({ orderId: oid, orderNumber: (await core.guestBooking(b.token)).payment?.id ?? "x" });
  assert.equal((await core.guestBooking(b.token)).status, "pending");
  o.merchantOrderId = [...uzum.calls][0].body.orderNumber;
  await payments.work(); // no callback at all: the background check asks Uzum
  assert.equal((await core.guestBooking(b.token)).status, "paid");
  uzum.url = "http://pay.uzum.example/form";
  await status(payments.startBooking((await book({ date: day(5), guests: 1 })).token, "uzum"), 502);
  uzum.down = true;
  await status(payments.startBooking((await book({ date: day(6), guests: 1 })).token, "uzum"), 502);
});

test("Uzum: a declined booking is refunded once, with the same operation key on every try", async () => {
  const { uzum, core, payments, book, host, db } = await uzumSetup();
  const b = await book();
  await payments.startBooking(b.token, "uzum");
  const [oid, o] = [...uzum.orders][0];
  o.status = "COMPLETED";
  await payments.uzumNotify({ orderId: oid, orderNumber: o.merchantOrderId });
  uzum.confirmRefunds = false; // Uzum accepts the refund and confirms it later
  await core.decide(host.key, await core.bookingId(b.token), false);
  await settle(120);
  const refunds = () => uzum.calls.filter((c) => c.path === "/api/v1/acquiring/refund");
  assert.deepEqual([refunds().length, refunds()[0].body.amount, (await core.guestBooking(b.token)).payment.status], [1, 30_000_000, "refund_due"]);
  o.refundedAmount = 30_000_000; o.status = "REFUNDED"; // now confirmed
  await db.run("UPDATE refunds SET updated_at = now() - interval '2 minutes'");
  await payments.work();
  assert.deepEqual([refunds().length, (await core.guestBooking(b.token)).payment.status], [1, "refunded"], "it looks before sending a second refund");
});
