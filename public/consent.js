// The words a provider agrees to during a visit. One text for the phone, which may be without a connection, and for the
// server, which refuses a signature under any other text.
const sum = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
export function consentText({ signed, offer, price, perVehicle, commission, photosOk }) {
  return [`Men, ${signed}, SilkRoad Experience OS platformasida quyidagilarga roziman:`,
    `1. “${offer}” taklifim saytda 10 tilda e’lon qilinadi. Narxi: ${perVehicle ? "bir mashina" : "bir kishi"} uchun ${sum(price)} so‘m.`,
    `2. Bo‘lib o‘tgan har bir brondan platforma ${commission} foiz komissiya oladi, qolgani menga tegishli.`,
    photosOk ? "3. Bugun olingan suratlar taklif sahifasida va platforma reklamasida ko‘rsatiladi." : "3. Bugun olingan suratlarni e’lon qilishga rozi emasman.",
    "4. Telefon raqamim faqat to‘lov qilgan mehmonga ko‘rsatiladi.",
    "5. Istalgan vaqtda taklifni to‘xtatishim va roziligimni qaytarib olishim mumkin."].join("\n");
}
