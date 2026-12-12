// One place that reads the environment. The server refuses to start with an unsafe combination.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { base32 } from "./lib/totp.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function loadConfig(env = process.env) {
  const problems = [], production = env.NODE_ENV === "production";
  const publicUrl = (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${env.PORT || 4321}`).replace(/\/+$/, "");
  let site;
  try { site = new URL(publicUrl); } catch { problems.push("PUBLIC_URL noto‘g‘ri"); site = new URL("http://localhost"); }
  const https = site.protocol === "https:";

  const pair = (a, b) => { if (Boolean(env[a]) !== Boolean(env[b])) problems.push(`${a} va ${b} birga berilishi kerak`); return env[a] && env[b]; };
  const octo = pair("OCTO_SHOP_ID", "OCTO_SECRET") ? { shopId: Number(env.OCTO_SHOP_ID), secret: env.OCTO_SECRET, test: env.OCTO_TEST === "1" } : null;
  const payme = pair("PAYME_MERCHANT_ID", "PAYME_KEY") ? {
    merchant: env.PAYME_MERCHANT_ID, key: env.PAYME_KEY, login: env.PAYME_LOGIN || "Paycom", test: env.PAYME_TEST === "1",
    checkout: (env.PAYME_CHECKOUT_URL || (env.PAYME_TEST === "1" ? "https://test.paycom.uz" : "https://checkout.paycom.uz")).replace(/\/+$/, ""),
    ips: env.PAYME_CHECK_IP === "1" ? Array.from({ length: 15 }, (_, i) => `185.234.113.${i + 1}`) : null,
  } : null;
  // Uzum Checkout: Uzum gives the terminal id, the API key and the API address (test first, then production).
  const uzumKeys = ["UZUM_TERMINAL_ID", "UZUM_API_KEY", "UZUM_API_URL"], uzumSet = uzumKeys.filter((k) => env[k]).length;
  if (uzumSet && uzumSet < uzumKeys.length) problems.push(`${uzumKeys.join(", ")} birga berilishi kerak`);
  const uzum = uzumSet === uzumKeys.length ? { terminal: env.UZUM_TERMINAL_ID, key: env.UZUM_API_KEY, api: env.UZUM_API_URL.replace(/\/+$/, ""), autoFiscal: env.UZUM_AUTO_FISCAL === "1" } : null;
  if (uzum && !/^https:\/\//.test(uzum.api)) problems.push("UZUM_API_URL https:// bilan boshlanishi kerak");
  const clickKeys = ["CLICK_SERVICE_ID", "CLICK_MERCHANT_ID", "CLICK_MERCHANT_USER_ID", "CLICK_SECRET"], clickSet = clickKeys.filter((k) => env[k]).length;
  if (clickSet && clickSet < clickKeys.length) problems.push(`${clickKeys.join(", ")} birga berilishi kerak`);
  const click = clickSet === clickKeys.length ? { serviceId: env.CLICK_SERVICE_ID, merchantId: env.CLICK_MERCHANT_ID, userId: env.CLICK_MERCHANT_USER_ID, secret: env.CLICK_SECRET } : null;
  if (click && !/^\d+$/.test(click.serviceId)) problems.push("CLICK_SERVICE_ID butun son bo‘lishi kerak");
  if (octo && !Number.isInteger(octo.shopId)) problems.push("OCTO_SHOP_ID butun son bo‘lishi kerak");
  if ((octo || uzum || payme || click) && !https) problems.push("Haqiqiy to‘lov uchun PUBLIC_URL https:// bilan boshlanishi kerak");
  const fiscalKeys = ["FISCAL_INN", "FISCAL_SPIC", "FISCAL_PACKAGE"], fiscalSet = fiscalKeys.filter((k) => env[k]).length;
  if (fiscalSet && fiscalSet < 3) problems.push(`${fiscalKeys.join(", ")} birga berilishi kerak`);
  const fiscal = fiscalSet === 3 ? { inn: env.FISCAL_INN, spic: env.FISCAL_SPIC, pack: env.FISCAL_PACKAGE, vat: Number(env.FISCAL_VAT) || 0 } : null;

  if (Boolean(env.SMTP_URL) !== Boolean(env.MAIL_FROM)) problems.push("SMTP_URL va MAIL_FROM birga berilishi kerak");
  if (env.SMTP_URL && !/^smtps?:\/\//.test(env.SMTP_URL)) problems.push("SMTP_URL smtp:// yoki smtps:// bilan boshlanishi kerak");
  const mail = env.SMTP_URL && env.MAIL_FROM ? { url: env.SMTP_URL, from: env.MAIL_FROM } : null;
  const adminTotp = env.ADMIN_TOTP || null;
  if (adminTotp && !base32(adminTotp)) problems.push("ADMIN_TOTP noto‘g‘ri. Yaratish: npm run admin:totp");
  const adminKey = env.ADMIN_KEY || null;
  if (adminKey && adminKey.length < 24) problems.push("ADMIN_KEY kamida 24 belgi bo‘lsin");
  if (!env.DATABASE_URL) problems.push("DATABASE_URL yo‘q. Mahalliy baza uchun: npm run db:local");
  // Test payments must never be reachable on a real deployment by accident.
  // A public demonstration: sample data, test payments, clearly marked. Never together with real money.
  const demoSite = env.DEMO_SITE === "1";
  if (demoSite && (octo || uzum || payme || click)) problems.push("DEMO_SITE va haqiqiy to‘lov birga ishlamaydi");
  const testPayments = env.ALLOW_TEST_PAYMENTS === "1" || demoSite || (!production && !octo && !uzum && !payme && !click);
  if (production) {
    if (!https) problems.push("Ishlab chiqarishda PUBLIC_URL https:// bo‘lishi shart");
    if (!adminKey) problems.push("Ishlab chiqarishda ADMIN_KEY shart");
  }
  return {
    production, publicUrl, https, origin: site.origin, rpId: site.hostname, problems,
    databaseUrl: env.DATABASE_URL, migrateUrl: env.MIGRATE_URL || env.DATABASE_URL, dbSsl: env.DATABASE_SSL === "1" ? { rejectUnauthorized: true } : undefined,
    port: Number(env.PORT) || 4321, host: env.HOST || "127.0.0.1", trustProxy: env.TRUST_PROXY === "1",
    dataDir: env.MEZBON_DATA || path.join(ROOT, "data"), mapTiles: env.MAP_TILES || undefined,
    // Who runs the platform, as the public documents and the help centre show it; a lawyer's yes turns off the draft notes.
    investorEmail: /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[A-Za-z]{2,}$/.test(env.INVESTOR_EMAIL ?? "") ? env.INVESTOR_EMAIL : null,
    operator: { name: env.LEGAL_NAME || undefined, address: env.LEGAL_ADDRESS || undefined, inn: env.LEGAL_INN || undefined, email: env.SUPPORT_EMAIL || undefined, phone: env.SUPPORT_PHONE || undefined, telegram: env.SUPPORT_TELEGRAM || undefined, dataLocation: env.DATA_LOCATION || undefined },
    // Booking news by WhatsApp (Meta Cloud API): an access token, the sender's phone number id and an approved template with three values.
    whatsapp: env.WHATSAPP_TOKEN && /^\d{5,30}$/.test(env.WHATSAPP_PHONE_ID ?? "") ? { token: env.WHATSAPP_TOKEN, phoneId: env.WHATSAPP_PHONE_ID, template: env.WHATSAPP_TEMPLATE || "booking_update" } : null,
    // Tickets in the phone's wallet. Each turns on only when all of its keys are given; a key that cannot be read stops the start.
    googleWallet: walletFile(env.GOOGLE_WALLET_KEY_FILE, "GOOGLE_WALLET_KEY_FILE", problems, (f) => {
      const j = JSON.parse(f);
      return /^\d{5,30}$/.test(env.GOOGLE_WALLET_ISSUER_ID ?? "") && j.client_email && j.private_key ? { issuerId: env.GOOGLE_WALLET_ISSUER_ID, email: j.client_email, key: j.private_key, origin: publicUrl } : (problems.push("GOOGLE_WALLET_ISSUER_ID yoki kalit fayli to‘liq emas"), null);
    }),
    appleWallet: env.APPLE_PASS_TYPE_ID && /^[A-Z0-9]{10}$/.test(env.APPLE_TEAM_ID ?? "") ? walletFile(env.APPLE_PASS_CERT, "APPLE_PASS_CERT", problems, (cert) => {
      const key = walletFile(env.APPLE_PASS_KEY, "APPLE_PASS_KEY", problems, (k) => k), wwdr = walletFile(env.APPLE_WWDR_CERT, "APPLE_WWDR_CERT", problems, (w) => w);
      return key && wwdr ? { passTypeId: env.APPLE_PASS_TYPE_ID, teamId: env.APPLE_TEAM_ID, cert, key, wwdr } : (problems.push("Apple Wallet uchun APPLE_PASS_KEY va APPLE_WWDR_CERT kerak"), null);
    }) : null,
    // Passport details for registering foreign guests are sealed with this key (64 hex characters). See SECURITY.md.
    stayKey: stayKey(env.STAY_KEY, problems), stayGrace: Math.min(72, Math.max(1, Number(env.STAY_GRACE_HOURS) || 3)),
    legalReviewed: env.LEGAL_REVIEWED === "1", geocoder: env.GEOCODER_URL || undefined, seed: demoSite || (env.SEED !== "0" && !production), demoSite, stage: demoSite || (!production && testPayments), usdRate: Number(env.USD_RATE) || null,
    octo, uzum, payme, click, fiscal, testPayments, adminKey, adminTotp, mail,
    telegramToken: env.TELEGRAM_BOT_TOKEN || null, telegramBot: /^[A-Za-z0-9_]{5,32}$/.test(env.TELEGRAM_BOT_NAME ?? "") ? env.TELEGRAM_BOT_NAME : null, pushContact: env.PUSH_CONTACT || (https ? publicUrl : "mailto:noreply@example.com"),
    retentionDays: Math.max(30, Number(env.RETENTION_DAYS) || 365),
  };
}

/** Reads a key or certificate file named in the environment; null when it is not set. */
/** STAY_KEY: 32 random bytes as 64 hex characters, e.g. `openssl rand -hex 32`. Without it a key kept in the database is used. */
function stayKey(v, problems) {
  if (!v) return null;
  if (!/^[0-9a-fA-F]{64}$/.test(v.trim())) { problems.push("STAY_KEY 64 ta hex belgi bo‘lishi kerak (openssl rand -hex 32)"); return null; }
  return v.trim();
}
function walletFile(file, name, problems, use) {
  if (!file) return null;
  try { return use(readFileSync(file, "utf8")); } catch (e) { problems.push(`${name}: faylni o‘qib bo‘lmadi (${e.message})`); return null; }
}
