// Protection against fraud between guests and providers: names that cannot pass for the platform,
// text that cannot lead a guest to pay outside the platform, and the rules behind payouts.
import { bad } from "../lib/util.mjs";

/** Invisible and direction-changing characters that make one text look like another (Trojan Source, RTL tricks). */
const HIDDEN = "\\u007f-\\u009f\\u00ad\\u061c\\u115f\\u1160\\u17b4\\u17b5\\u180e\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u206f\\u3164\\ufe00-\\ufe0f\\ufeff\\uffa0";
const INVISIBLE = new RegExp(`[\\u0000-\\u001f${HIDDEN}]`, "gu"), INVISIBLE_IN_TEXT = new RegExp(`[\\u0000-\\u0009\\u000b-\\u001f${HIDDEN}]`, "gu");

/** NFKC folds look-alike forms (full-width letters, ligatures) into ordinary ones, then hidden characters go. */
export const normalize = (s) => String(s ?? "").normalize("NFKC").replace(INVISIBLE, " ").replace(/\s+/g, " ").trim();

/** Cyrillic and Greek letters and digits that look like Latin ones, folded for the reserved-word check only. */
const LOOKALIKE = { а: "a", е: "e", о: "o", р: "p", с: "c", у: "y", х: "x", к: "k", м: "m", т: "t", н: "h", в: "b", і: "i", ј: "j", ѕ: "s", ο: "o", α: "a", ε: "e", ρ: "p", κ: "k", ν: "v", τ: "t", 0: "o", 1: "l", 3: "e", 5: "s", "@": "a", $: "s" };
const fold = (s) => s.toLowerCase().replace(/[’'`ʻʼ‘-]/g, "").replace(/./gu, (c) => LOOKALIKE[c] ?? c);
/** Names only the platform itself, a bank or a payment company may use: whole words, and stems that start a word. */
const RESERVED_WORDS = new Set(["silkroad", "mezbonai", "payme", "click", "octo", "uzcard", "humo", "visa", "mastercard", "bank", "банк", "official", "rasmiy"]);
const RESERVED_STEMS = ["admin", "moderat", "support", "helpdesk", "mamuriy", "mamuriat", "qollabquvvat", "xavfsizlik", "администр", "админ", "модерат", "поддержк", "служб", "официальн"];
const RESERVED_PHRASES = ["silk road", "mezbon ai"];
const WORDS = new Set([...RESERVED_WORDS].map(fold)), STEMS = RESERVED_STEMS.map(fold); // compared the same way as the name
function posesAsPlatform(s) {
  const f = fold(s), words = f.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return RESERVED_PHRASES.some((p) => f.replace(/[^\p{L}\p{N}]+/gu, " ").includes(p)) || words.some((w) => WORDS.has(w) || STEMS.some((p) => w.startsWith(p)));
}

const SCRIPTS = [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u];
/** One word written with letters of two alphabets is how "Pаyme" (with a Cyrillic а) is made to look genuine. */
const mixedWord = (s) => s.split(/[^\p{L}]+/u).some((w) => SCRIPTS.filter((r) => r.test(w)).length > 1);

/**
 * A person's or a business's name as others will see it. It may not pose as the platform, a bank or a payment company,
 * may not carry a phone, an address or a link, and may not mix alphabets inside one word.
 */
export function cleanName(v, label = "Ism", max = 60) {
  if (typeof v !== "string") throw bad(`${label} kerak`);
  const s = normalize(v);
  if (!s) throw bad(`${label} kerak`);
  if (s.length > max) throw bad(`${label} juda uzun (${max} belgigacha)`);
  if (!/\p{L}/u.test(s)) throw bad(`${label}da harf bo‘lsin`);
  if (mixedWord(s)) throw bad(`${label}: bitta so‘zda turli alifbo harflari bo‘lmasin`);
  if (posesAsPlatform(s)) throw bad(`${label} platforma, ma’muriyat, bank yoki to‘lov tizimi nomiga o‘xshamasin`);
  if (scan(s).found.size) throw bad(`${label}da telefon, email, havola yoki karta raqami bo‘lmasin`);
  return s;
}

/** Luhn check: card numbers pass it, most other long numbers do not. */
function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) { let d = Number(digits[digits.length - 1 - i]); if (i % 2) { d *= 2; if (d > 9) d -= 9; } sum += d; }
  return sum % 10 === 0;
}
/** Uzcard, Humo, Visa, Mastercard and UnionPay start like this. */
const CARD_START = /^(?:8600|9860|5614|6262|4|5[1-5]|2[2-7]|62)/;

// What a scammer needs to take a guest or a provider off the platform. Longer numbers are looked at first.
const PATTERNS = [
  ["card", /(?<!\d)(?:\d[ .-]?){12,18}\d(?!\d)/g, (m) => { const d = m.replace(/\D/g, ""); return d.length >= 13 && (d.length === 16 || (CARD_START.test(d) && luhn(d))); }],
  ["account", /(?<!\d)(?:\d[ .-]?){19}\d(?!\d)/g],
  ["email", /[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.\p{L}{2,}/gu],
  ["link", /(?:https?:\/\/|www\.)\S+|(?<![\p{L}\p{N}])(?:t\.me|telegram\.me|wa\.me|chat\.whatsapp\.com|bit\.ly|tinyurl\.com|goo\.gl|instagram\.com|vk\.com|ok\.ru)\/\S*|(?<![\p{L}\p{N}@.-])[a-z0-9-]{2,63}\.(?:com|net|org|uz|ru|me|io|app|link|site|online|xyz|top|info|biz|pay|shop|click)(?![\p{L}\p{N}])(?:\/\S*)?/giu],
  ["phone", /(?<![\p{L}\p{N}])\+?\d(?:[ ().-]{0,2}\d){8,13}(?!\d)/gu],
  ["handle", /(?<![\p{L}\p{N}@])@[a-z0-9_]{4,32}(?![\p{L}\p{N}_])/giu],
];
/** Phrases that ask for money or contact outside the platform, in the languages guests and providers write in. */
const APOS = "[‘'ʻʼ`]?";
const OFFSITE = new RegExp(`(?<!\\p{L})(?:${[
  "kartag?a\\b", "kartamga", "karta\\s*raqam", "naqd", `to${APOS}g${APOS}ridan[- ]to${APOS}g${APOS}ri`, `o${APOS}tkazib\\s*(?:bering|yuboring)`, `pul\\s*o${APOS}tkaz`,
  "telegramga\\s*yozing", "whatsappga", "bronni\\s*bekor\\s*qiling", `oldindan\\s*to${APOS}lov`, "zaklad", `to${APOS}laganimni\\s*tasdiqla`, "chekni\\s*yubor",
  "предоплат", "переве(?:ди|сти|дите)", "на\\s*карт", "наличн", "напрямую", "минуя", "отмени(?:те)?\\s*бронь",
  "western\\s*union", "moneygram", "wire\\s*transfer", "bank\\s*transfer", "pay\\s*(?:me\\s*)?(?:directly|outside|in\\s*cash|by\\s*card)", "cash\\s*(?:only|instead)",
  "send\\s*(?:me\\s*)?(?:the\\s*)?money", "deposit\\s*first", "cancel\\s*(?:the\\s*|your\\s*)?booking\\s*and", "usdt", "bitcoin", "gift\\s*card", "screenshot\\s*of\\s*(?:the\\s*|my\\s*)?payment",
].join("|")})`, "iu");

/**
 * Finds contact and payment details in a text. `keep` names the kinds that may stay (a phone once a visit is confirmed);
 * everything else is replaced, so a translation or a notification can never carry it either. `self` is our own host name.
 */
export function scan(text, { keep = [], self = null } = {}) {
  let out = String(text ?? "").normalize("NFKC").replace(INVISIBLE_IN_TEXT, "");
  const found = new Set();
  for (const [kind, re, real = () => true] of PATTERNS) {
    out = out.replace(re, (m) => {
      if (!real(m)) return m;
      if (kind === "link" && self && m.toLowerCase().includes(self)) return m; // our own pages are fine
      found.add(kind);
      return keep.includes(kind) ? m : "[•••]";
    });
  }
  if (OFFSITE.test(out)) found.add("offsite");
  return { text: out, found };
}

const CONTACT = ["card", "account", "phone", "email", "link", "handle"];
/** A listing is read by everyone before any booking: it may hold no way to reach or pay the provider directly. */
export function listingGaps(i18n = {}) {
  for (const t of Object.values(i18n ?? {})) for (const v of [t?.title, t?.description]) {
    if (typeof v === "string" && CONTACT.some((k) => scan(v).found.has(k)))
      return [{ field: "text", text: "Taklif matnida telefon, email, havola, karta yoki hisob raqami bo‘lmasin: mehmon faqat platforma orqali bron qiladi va to‘laydi." }];
  }
  return [];
}

/** A changed bank account receives no money for this long, so a stolen session cannot redirect a payout. */
export const BANK_HOLD_HOURS = 72;
/** How long a sign-in counts as fresh enough for changes that decide where money and sign-in codes go. */
export const FRESH_MIN = 15;
