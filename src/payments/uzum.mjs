// Uzum Checkout (Uzum Bank): Visa, Mastercard, Uzcard and Humo on Uzum's own payment page.
// Spec: https://developer.uzumbank.uz/en/checkout/ (Uzum Checkout 1.10.3). Uzum gives each merchant a terminal id,
// an API key and the address of its API (a test one first, then production); the published spec lists no server.
// Callbacks carry no signature, so a callback only makes us ask Uzum for the payment's state (getOrderStatus).
import { createHash } from "node:crypto";

const LANG = { uz: "uz-UZ", ru: "ru-RU" };
/** Uzum wants a UUID as the idempotency key; the same refund always gets the same key, so a retry is never paid twice. */
export const operationId = (seed) => {
  const h = createHash("sha256").update(`silkroad:${seed}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

export function createUzum({ uzum, fiscal, publicUrl, fetchFn = fetch }) {
  async function call(path, body, extra = {}) {
    const r = await fetchFn(`${uzum.api}${path}`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000),
      headers: { "Content-Type": "application/json", Accept: "application/json", "X-Terminal-Id": uzum.terminal, "X-API-Key": uzum.key, ...extra },
      body: JSON.stringify(body),
    });
    const v = await r.json().catch(() => null);
    if (!v || v.errorCode !== 0) throw Object.assign(new Error(String(v?.message ?? `Uzum ${r.status}`).slice(0, 200)), { uzum: v?.errorCode ?? r.status });
    return v.result ?? {};
  }
  // With automatic fiscalization (switched on by Uzum on request), each payment carries its receipt line.
  const cart = (p, amount) => (uzum.autoFiscal && fiscal ? {
    cart: { cartId: p.id, receiptType: "PURCHASE", total: amount * 100,
      items: [{ title: p.kind === "plan" ? "SilkRoad obuna" : "Turistik xizmat", productId: p.kind, quantity: 1, unitPrice: amount * 100, total: amount * 100,
        receiptParams: { spic: fiscal.spic, packageCode: fiscal.pack, vatPercent: fiscal.vat, TIN: fiscal.inn } }] },
  } : {});
  const order = (p) => call("/api/v1/payment/getOrderStatus", { orderId: p.ext_id });
  /** The order Uzum describes must be ours, for our amount. */
  async function checked(p) {
    if (!p.ext_id) throw new Error("Uzum to‘lovi hali ro‘yxatdan o‘tmagan");
    const o = await order(p);
    if (o.orderId && o.orderId !== p.ext_id) throw new Error("Uzum boshqa to‘lovni qaytardi");
    if (o.merchantOrderId && o.merchantOrderId !== p.id) throw new Error("Uzum boshqa to‘lovni qaytardi");
    const total = Number(o.totalAmount ?? o.amount);
    if (Number.isFinite(total) && total > 0 && Math.abs(total - p.amount_uzs * 100) > 50) throw new Error("Uzum summasi mos emas");
    return o;
  }
  return {
    /** One-step payment: the card is charged at once; a declined booking is refunded. */
    async prepare(p, info) {
      const d = await call("/api/v1/payment/register", {
        amount: p.amount_uzs * 100, clientId: p.id, currency: 860, orderNumber: p.id, paymentDetails: info.title.slice(0, 1000),
        successUrl: info.returnUrl, failureUrl: info.returnUrl, viewType: "REDIRECT", paymentParams: {}, payType: "ONE_STEP",
        sessionTimeoutSecs: 1500, ...cart(p, p.amount_uzs),
      }, { "Content-Language": LANG[info.lang] ?? "en-EN" });
      const u = new URL(String(d.paymentRedirectUrl ?? ""));
      if (u.protocol !== "https:" || !d.orderId) throw new Error("Uzum javobi noto‘g‘ri"); // only ever send a guest to a secure page
      return { uuid: String(d.orderId), url: u.href };
    },
    async status(p) {
      const o = await checked(p), refunded = Number(o.refundedAmount ?? 0) + Number(o.reversedAmount ?? 0);
      if (p.amount_uzs > 0 && refunded >= p.amount_uzs * 100) return "refunded";
      if (o.status === "COMPLETED" || (o.status === "REFUNDED" && refunded < p.amount_uzs * 100)) return "paid";
      if (o.status === "DECLINED" || o.status === "REVERSED") return "cancelled";
      return "open";
    },
    /** How much Uzum has already sent back, in so‘m. */
    async refunded(p) { const o = await checked(p); return Math.floor((Number(o.refundedAmount ?? 0) + Number(o.reversedAmount ?? 0)) / 100); },
    /** Uzum confirms a refund later; the status check sees it, so `false` here only means "not yet". */
    async refund(p, r) {
      await call("/api/v1/acquiring/refund", { orderId: p.ext_id, amount: r.amount_uzs * 100, ...(uzum.autoFiscal && fiscal ? { cart: cart(p, r.amount_uzs).cart } : {}) }, { "X-Operation-Id": operationId(r.id) });
      return false;
    },
  };
}
