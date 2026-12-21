// Festivals and holidays worth planning a trip around. Only what a source says: public holidays with a fixed day, dates an
// organiser has announced, and for the rest the month it is usually held with the dates of the last known edition.
// Sources: gov.uz/uzbektourism (Silk and Spices 2025, Melon Festival 2026) and the 2026-2027 schedule of advantour.com.
import { LANGS } from "./i18n.mjs";

const T = (...v) => Object.fromEntries(LANGS.map((l, i) => [l, v[i]])); // uz en ru zh ko ja tr ar de fr
const GOV = "https://gov.uz/en/uzbektourism", ADV = "https://www.advantour.com/uzbekistan/festivals.htm";
/** `day`: every year on this day. `dates`: announced. `last`: the last known edition; `month` alone: only the month is known. */
export const EVENTS = [
  { id: "navruz", region: null, city: null, day: "03-21", photo: "xplov3", categories: ["cooking", "bread"], name: T("Navro‘z", "Navruz, the spring new year", "Навруз, весенний новый год", "纳吾鲁孜节（春季新年）", "나브루즈, 봄맞이 새해", "ナウルーズ（春の新年）", "Nevruz", "نوروز، رأس السنة الربيعية", "Navruz, das Frühlingsneujahr", "Navrouz, le nouvel an du printemps") },
  { id: "dishes", region: "samarqand", city: "samarqand", last: ["2026-03-23", "2026-03-24"], photo: "siyob", source: ADV, categories: ["cooking", "bread"], name: T("Sharq taomlari festivali", "Dishes of the East Festival", "Фестиваль «Блюда Востока»", "东方美食节", "동방 음식 축제", "東方料理フェスティバル", "Doğu Yemekleri Festivali", "مهرجان أطباق الشرق", "Festival der Speisen des Orients", "Festival des plats d’Orient") },
  { id: "embroidery", region: "samarqand", city: "samarqand", last: ["2026-04-17", "2026-04-19"], photo: "xsuzani1", source: ADV, categories: ["embroidery"], name: T("Xalqaro kashtachilik festivali", "International Embroidery Festival", "Международный фестиваль вышивки", "国际刺绣节", "국제 자수 축제", "国際刺繍フェスティバル", "Uluslararası Nakış Festivali", "المهرجان الدولي للتطريز", "Internationales Stickereifestival", "Festival international de la broderie") },
  { id: "jazz", region: "toshkent", city: "toshkent", last: ["2026-04-28", "2026-05-12"], photo: "navoiyteatri", source: ADV, name: T("Xalqaro jaz festivali", "International Jazz Festival", "Международный джазовый фестиваль", "国际爵士音乐节", "국제 재즈 페스티벌", "国際ジャズフェスティバル", "Uluslararası Caz Festivali", "المهرجان الدولي للجاز", "Internationales Jazzfestival", "Festival international de jazz") },
  { id: "boysun", region: "surxondaryo", city: null, last: ["2026-05-01", "2026-05-07"], photo: null, source: ADV, categories: ["village"], name: T("Boysun bahori", "Boysun Bahori Festival", "Фестиваль «Байсун бахори»", "拜松之春民俗节", "보이순 바호리 축제", "ボイスン・バホリ祭", "Boysun Baharı Festivali", "مهرجان ربيع بايسون", "Festival Boysun Bahori", "Festival Boysun Bahori") },
  { id: "gold", region: "buxoro", city: "buxoro", last: ["2026-05-15", "2026-05-17"], photo: "xsuzani4", source: ADV, categories: ["embroidery", "metal"], name: T("Zardo‘zlik va zargarlik festivali", "Festival of Gold Embroidery and Jewellery", "Фестиваль золотого шитья и ювелирного искусства", "金线刺绣与珠宝节", "금자수·보석 축제", "金刺繍と宝飾のフェスティバル", "Altın İşleme ve Mücevher Festivali", "مهرجان التطريز بالذهب والمجوهرات", "Festival der Goldstickerei und Juwelierkunst", "Festival de la broderie d’or et de la joaillerie") },
  { id: "flowers", region: "namangan", city: null, last: ["2026-05-24", "2026-07-12"], photo: null, source: ADV, name: T("Namangan xalqaro gullar festivali", "International Flower Festival, Namangan", "Международный фестиваль цветов в Намангане", "纳曼干国际花卉节", "나망간 국제 꽃 축제", "ナマンガン国際花祭り", "Namangan Uluslararası Çiçek Festivali", "مهرجان الزهور الدولي في نامانغان", "Internationales Blumenfestival Namangan", "Festival international des fleurs de Namangan") },
  { id: "silk", region: "buxoro", city: "buxoro", last: ["2025-06-06", "2025-06-08"], photo: "labihovuz", source: `${GOV}/news/view/55953`, categories: ["ikat", "embroidery", "cooking"], name: T("Ipak va ziravorlar festivali", "Silk and Spices Festival", "Фестиваль «Шёлк и специи»", "丝绸与香料节", "실크와 향신료 축제", "シルクとスパイスのフェスティバル", "İpek ve Baharat Festivali", "مهرجان الحرير والتوابل", "Seiden- und Gewürzfestival", "Festival de la soie et des épices") },
  { id: "melon", region: "xorazm", city: "xiva", last: ["2026-08-07", "2026-08-09"], photo: "ichonqala", source: `${GOV}/news/view/204131`, categories: ["cooking", "carpet", "wood"], name: T("Qovun sayli", "Melon Festival", "Праздник дыни", "甜瓜节", "멜론 축제", "メロン祭り", "Kavun Festivali", "مهرجان الشمّام", "Melonenfest", "Fête du melon") },
  { id: "plov", region: "samarqand", city: "samarqand", month: 8, photo: "xplov1", source: ADV, categories: ["cooking"], name: T("Samarqand oshi festivali", "Samarkand Plov Festival", "Фестиваль самаркандского плова", "撒马尔罕抓饭节", "사마르칸트 플로브 축제", "サマルカンド・プロフ祭り", "Semerkant Pilavı Festivali", "مهرجان البلوف في سمرقند", "Plow-Festival Samarkand", "Festival du plov de Samarcande") },
  { id: "independence", region: null, city: null, day: "09-01", photo: "mustaqillik", name: T("Mustaqillik kuni", "Independence Day", "День независимости", "独立日", "독립기념일", "独立記念日", "Bağımsızlık Günü", "عيد الاستقلال", "Unabhängigkeitstag", "Fête de l’Indépendance") },
  { id: "biennial", region: "buxoro", city: "buxoro", dates: ["2027-09-03", "2027-11-21"], photo: "kalon", source: ADV, categories: ["pottery", "ikat", "embroidery"], name: T("Buxoro biennalesi", "Bukhara Biennial", "Бухарская биеннале", "布哈拉双年展", "부하라 비엔날레", "ブハラ・ビエンナーレ", "Buhara Bienali", "بينالي بخارى", "Biennale Buchara", "Biennale de Boukhara") },
  { id: "handicrafts", region: "fargona", city: "qoqon", month: 9, photo: "xudoyorxon", source: ADV, categories: ["pottery", "ikat", "wood"], name: T("Xalqaro hunarmandchilik festivali", "International Festival of Handicrafts", "Международный фестиваль ремесленников", "国际手工艺节", "국제 수공예 축제", "国際手工芸フェスティバル", "Uluslararası El Sanatları Festivali", "المهرجان الدولي للحرف اليدوية", "Internationales Kunsthandwerkfestival", "Festival international de l’artisanat") },
  { id: "gastro", region: "toshkent", city: "toshkent", month: 9, photo: "chorsu", source: ADV, categories: ["cooking", "bread"], name: T("“Gastro-bozor” xalqaro festivali", "Gastro-bazaar Food Festival", "Гастрономический фестиваль «Гастро-базар»", "国际美食市集节", "가스트로 바자르 음식 축제", "ガストロ・バザール食の祭典", "Gastro-bazaar Yemek Festivali", "مهرجان غاسترو بازار للطعام", "Gastro-Basar, Festival der Küche", "Festival gastronomique Gastro-bazaar") },
  { id: "carpets", region: "xorazm", city: "xiva", last: ["2026-10-17", "2026-10-18"], photo: "xcarpet1", source: ADV, categories: ["carpet"], name: T("“Gilamlar jilosi” xalqaro ko‘rgazmasi", "Radiance of Carpets Exhibition", "Международная выставка «Сияние ковров»", "“地毯之光”国际展", "국제 카펫 전시회 ‘카펫의 광채’", "国際絨毯展「絨毯の輝き」", "Halıların Işıltısı Sergisi", "معرض بريق السجاد الدولي", "Ausstellung „Glanz der Teppiche“", "Exposition « L’éclat des tapis »") },
];

/** The events ahead of `now`, soonest first: { …, kind: fixed | announced | usual, from, to, month: "2027-05" }. */
export function upcoming(now, { region = null, city = null } = {}) {
  const y = Number(now.slice(0, 4)), out = [];
  for (const e of EVENTS) {
    if ((region && e.region && e.region !== region) || (city && e.city && e.city !== city)) continue;
    if (e.day) { const d = `${y}-${e.day}` >= now ? `${y}-${e.day}` : `${y + 1}-${e.day}`; out.push({ ...e, kind: "fixed", from: d, to: d, month: d.slice(0, 7) }); }
    else if (e.dates) { if (e.dates[1] >= now) out.push({ ...e, kind: "announced", from: e.dates[0], to: e.dates[1], month: (e.dates[0] < now ? now : e.dates[0]).slice(0, 7) }); }
    else {
      // The next edition: the same month of the year after the last known one, or later. No day is promised.
      const mo = e.month ? String(e.month).padStart(2, "0") : e.last[0].slice(5, 7); let year = y;
      if (`${year}-${mo}` < now.slice(0, 7) || (e.last && `${year}-${mo}` <= e.last[1].slice(0, 7) && e.last[1] < now)) year++;
      out.push({ ...e, kind: "usual", from: null, to: null, month: `${year}-${mo}` });
    }
  }
  return out.sort((a, b) => (a.from && a.from > now ? a.from : `${a.month}-15`).localeCompare(b.from && b.from > now ? b.from : `${b.month}-15`) || a.id.localeCompare(b.id));
}
