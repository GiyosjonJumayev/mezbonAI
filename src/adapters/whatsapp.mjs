// Booking news by WhatsApp, through Meta's WhatsApp Business Cloud API.
// Business messages must use a template Meta has approved; ours has three body values: the offer, what happened, and the booking link.
// It is sent only to travellers who ticked "send updates by WhatsApp" and gave a phone number.

const LANG_CODE = { uz: "uz", en: "en", ru: "ru", zh: "zh_CN", ko: "ko", ja: "ja", tr: "tr", ar: "ar", de: "de", fr: "fr" };

/** Digits only, with the country code, as the API wants them; Uzbek numbers written as 9 digits get 998. */
export function waNumber(phone) {
  const d = String(phone ?? "").replace(/\D/g, "");
  if (d.length === 9) return `998${d}`;
  return d.length >= 10 && d.length <= 15 ? d : null;
}

export function whatsappSender({ token, phoneId, template, fetchFn = fetch, version = "v21.0" }) {
  return async function send(phone, lang, values) {
    const to = waNumber(phone);
    if (!to) return false;
    const r = await fetchFn(`https://graph.facebook.com/${version}/${encodeURIComponent(phoneId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to, type: "template",
        template: { name: template, language: { code: LANG_CODE[lang] ?? "en" }, components: [{ type: "body", parameters: values.map((v) => ({ type: "text", text: String(v).slice(0, 900) })) }] },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`WhatsApp ${r.status}`);
    return true;
  };
}
