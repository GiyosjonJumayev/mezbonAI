// Shared pieces for signing in everywhere: an e-mail then a 6-digit code in two clear steps, a hint when an
// e-mail address looks mistyped, a button that opens the mailbox, and a key field that can be shown and warns about Caps Lock.
import { el } from "/common.js";
import { icon } from "/art.js";

const DOMAINS = ["gmail.com", "mail.ru", "yandex.ru", "yandex.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "inbox.ru", "bk.ru", "list.ru", "rambler.ru", "proton.me", "protonmail.com", "gmx.de", "web.de", "naver.com", "qq.com", "163.com", "live.com"];
const MAILBOX = { "gmail.com": ["Gmail", "https://mail.google.com/"], "mail.ru": ["Mail.ru", "https://e.mail.ru/"], "inbox.ru": ["Mail.ru", "https://e.mail.ru/"], "bk.ru": ["Mail.ru", "https://e.mail.ru/"], "list.ru": ["Mail.ru", "https://e.mail.ru/"],
  "yandex.ru": ["Yandex Mail", "https://mail.yandex.ru/"], "yandex.com": ["Yandex Mail", "https://mail.yandex.com/"], "yahoo.com": ["Yahoo Mail", "https://mail.yahoo.com/"], "outlook.com": ["Outlook", "https://outlook.live.com/mail/"],
  "hotmail.com": ["Outlook", "https://outlook.live.com/mail/"], "live.com": ["Outlook", "https://outlook.live.com/mail/"], "icloud.com": ["iCloud Mail", "https://www.icloud.com/mail"], "naver.com": ["Naver Mail", "https://mail.naver.com/"], "qq.com": ["QQ Mail", "https://mail.qq.com/"] };

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** "anna@gmial.con" → "anna@gmail.com"; null when the address looks right. */
export function suggestEmail(value) {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(String(value).trim().toLowerCase());
  if (!m || DOMAINS.includes(m[2])) return null;
  // Endings mistyped most often are fixed first, then the closest well-known mailbox is offered.
  const domain = m[2].replace(/\.(con|cmo|ocm|comm|cpm|xom|vom|om)$/, ".com").replace(/\.(ry|rru|ur)$/, ".ru");
  if (DOMAINS.includes(domain)) return `${m[1]}@${domain}`;
  const best = DOMAINS.map((d) => [d, distance(domain, d)]).sort((a, b) => a[1] - b[1])[0];
  return best[1] > 0 && best[1] <= 2 ? `${m[1]}@${best[0]}` : null;
}
/** A link that opens the person's mailbox, when we know where it is. */
export function mailboxLink(email, label) {
  const hit = MAILBOX[String(email).split("@")[1]?.toLowerCase()];
  return hit ? el("a.btn.ghost.mini", { href: hit[1], target: "_blank", rel: "noopener noreferrer" }, icon("next", 16), label.replace("{name}", hit[0])) : null;
}

/** A message under the form, where a screen reader and the eye look for it. */
export const alertBox = () => el("p.formerr", { role: "alert", hidden: true });
export const say = (box, text) => { box.textContent = text ?? ""; box.hidden = !text; };

/** A hint under an e-mail field that offers the corrected address with one tap. */
export function emailHint(input, w) {
  const hint = el("p.small.emailhint", { "aria-live": "polite" });
  const check = () => {
    const s = suggestEmail(input.value);
    hint.replaceChildren(...(s ? [w.didYouMean.split("{x}")[0], el("button.linkish", { type: "button", onclick: () => { input.value = s; hint.replaceChildren(); input.focus(); } }, s), w.didYouMean.split("{x}")[1] ?? ""] : []));
  };
  input.addEventListener("blur", check);
  input.addEventListener("input", () => { if (hint.firstChild) check(); });
  return hint;
}

/** A secret field with a show/hide button and a Caps Lock warning. */
export function secretField(input, w) {
  const caps = el("p.small.capswarn", { role: "status", hidden: true }, icon("bell", 14), w.capsOn);
  const eye = el("button.ghost.mini.eye", { type: "button", "aria-pressed": "false", "aria-label": w.show, title: w.show, onclick: () => {
    const shown = input.type === "password";
    input.type = shown ? "text" : "password";
    eye.setAttribute("aria-pressed", String(shown));
    eye.setAttribute("aria-label", shown ? w.hide : w.show); eye.title = shown ? w.hide : w.show;
    input.focus();
  } }, icon("eye", 18));
  const watch = (e) => { if (e.getModifierState) caps.hidden = !e.getModifierState("CapsLock"); };
  input.addEventListener("keydown", watch); input.addEventListener("keyup", watch);
  input.addEventListener("blur", () => { caps.hidden = true; });
  return el("div.secretfield", {}, el("div.secretrow", {}, input, eye), caps);
}

/**
 * E-mail, then a 6-digit code. `send(email)` asks for a code, `verify(email, code)` signs in, `done()` follows.
 * w: the words in the reader's language. The second step can go back, resend after 30 s and open the mailbox.
 */
export function codeSignIn({ w, send, verify, done, email: start = "", autofocus = false }) {
  const root = el("div.codesign");
  const steps = (n) => el("ol.signsteps", { "aria-label": w.steps }, [w.stepEmail, w.stepCode].map((s, i) => el("li" + (i + 1 === n ? ".on" : i + 1 < n ? ".done" : ""), { "aria-current": i + 1 === n ? "step" : null }, el("span", { "aria-hidden": "true" }, i + 1 < n ? "✓" : String(i + 1)), s)));
  function first(value = start) {
    const err = alertBox();
    const email = el("input", { type: "email", name: "email", required: true, maxlength: 120, autocomplete: "email", inputmode: "email", spellcheck: "false", value, id: "signin-email" });
    const btn = el("button.primary.wide", { type: "submit" }, w.continue);
    const form = el("form.stack", { style: "gap:12px", noValidate: true, onsubmit: async (e) => {
      e.preventDefault(); say(err, "");
      if (!email.checkValidity()) { say(err, w.emailBad); email.setAttribute("aria-invalid", "true"); email.focus(); return; }
      email.removeAttribute("aria-invalid");
      btn.disabled = true; btn.setAttribute("aria-busy", "true");
      try { await send(email.value.trim()); second(email.value.trim()); }
      catch (x) { say(err, x.status === 429 ? w.tooMany : x.message || w.failed); }
      finally { btn.disabled = false; btn.removeAttribute("aria-busy"); }
    } }, steps(1), el("label", { for: "signin-email" }, w.email), email, emailHint(email, w), err, btn);
    root.replaceChildren(form);
    if (autofocus) email.focus();
  }
  function second(email) {
    const err = alertBox();
    const code = el("input.code", { name: "code", id: "signin-code", required: true, inputmode: "numeric", autocomplete: "one-time-code", pattern: "[0-9]{6}", maxlength: 6, "aria-describedby": "signin-codehint",
      oninput: () => { code.value = code.value.replace(/\D/g, "").slice(0, 6); if (code.value.length === 6) form.requestSubmit(); } });
    const again = el("button.ghost", { type: "button", disabled: true });
    let left = 30;
    const tick = () => { again.textContent = left > 0 ? w.resendIn.replace("{n}", left) : w.resend; again.disabled = left > 0; };
    const timer = setInterval(() => { left--; tick(); if (left <= 0 || !again.isConnected) clearInterval(timer); }, 1000);
    tick();
    again.onclick = async () => { say(err, ""); try { await send(email); left = 30; tick(); const t = setInterval(() => { left--; tick(); if (left <= 0 || !again.isConnected) clearInterval(t); }, 1000); code.value = ""; code.focus(); } catch (x) { say(err, x.status === 429 ? w.tooMany : x.message || w.failed); } };
    const btn = el("button.primary.wide", { type: "submit" }, w.signIn);
    const form = el("form.stack", { style: "gap:12px", onsubmit: async (e) => {
      e.preventDefault(); say(err, "");
      if (!/^\d{6}$/.test(code.value)) { say(err, w.codeShort); code.focus(); return; }
      btn.disabled = true; btn.setAttribute("aria-busy", "true");
      try { await verify(email, code.value); clearInterval(timer); done(email); }
      catch (x) { say(err, x.status === 429 ? w.tooMany : w.codeBad); code.select(); }
      finally { btn.disabled = false; btn.removeAttribute("aria-busy"); }
    } }, steps(2),
      el("p", { id: "signin-codehint" }, w.codeSent.split("{email}")[0], el("b", { dir: "ltr" }, email), w.codeSent.split("{email}")[1] ?? ""),
      el("label", { for: "signin-code" }, w.code), code, err, btn,
      el("p.small.muted", {}, w.checkSpam),
      el("div.row.between.wrap", { style: "gap:8px" }, el("button.ghost", { type: "button", onclick: () => { clearInterval(timer); first(email); root.querySelector("input")?.focus(); } }, icon("prev", 16), w.otherEmail), again, mailboxLink(email, w.openMail) || ""));
    root.replaceChildren(form);
    code.focus();
  }
  first();
  return root;
}
