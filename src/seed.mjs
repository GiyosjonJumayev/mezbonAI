import { extractFacts, templateI18n } from "./ai/extract.mjs";
import { stockFor } from "./lib/stock.mjs";

const HOSTS = [
  ["Gulnora opa", "Xivada gilam to'qish, 2 soat, 130 ming so'm, 6 kishi"],
  ["Anvar novvoy", "Samarqandda tandirda non yopamiz, 90 daqiqa, 100 ming so'm, 5 kishi"],
  ["Zulfiya opa", "Buxoroda uyimda palov damlashni o'rgataman, uch soat, ikki yuz ming so'm, 10 kishi"],
  ["Nodira opa", "Marg'ilonda atlas to'qiymiz, bir yarim soat, 120 ming so'm, 6 kishi"],
];
const HOTELS = [["registon", "Registon Plaza (namuna)", "samarqand"], ["ark", "Ark Boutique (namuna)", "buxoro"], ["vodiy", "Vodiy Guest House (namuna)", "fargona"]];
/** Sample advertisers: a guide and a tour company, without contacts, so nobody calls a made-up number. */
const ADVERTISERS = [
  { name: "Dilshod (namuna gid)", type: "guide", region: "samarqand", point: [39.6551, 66.9757], exact: true, address: "Samarqand, Registon maydoni oldida uchrashamiz (namuna)", since: 2014, rate: 500000, langs: ["uz", "en", "ru"], sites: ["registon", "guramir", "bibixonim"],
    services: [["Samarqand bo‘ylab kunlik ekskursiya", 500000, "day"], ["Registon kechki sayri", 120000, "person"], ["Shahrisabzga safar", 900000, "group"]],
    headline: "Samarqand obidalari bo‘ylab gid, 3 tilda (namuna)", text: "Registon, Go‘ri Amir va Bibixonimni tarixi va rivoyatlari bilan ko‘rsataman. Guruhlar va oilalar uchun. Bu namuna reklama." },
  { name: "Silk Way Tours (namuna)", type: "agency", region: "buxoro", point: [39.7747, 64.4183], exact: true, address: "Buxoro, Labi Hovuz yonida (namuna)", since: 2009, rate: 1200000, langs: ["uz", "en", "de", "fr"], sites: ["kalon", "somoniylar", "chorminor"],
    services: [["Buxoro: 2 kunlik tur, transport bilan", 2400000, "group"], ["Xivaga bir kunlik safar", 1500000, "person"], ["Aeroportdan kutib olish", 200000, "group"]],
    headline: "Buxoro va Xiva turlari, transport va gid bilan (namuna)", text: "Kichik guruhlar uchun tayyor va shaxsiy turlar: Buxoro, Xiva, Samarqand. 4 tilda gidlar. Bu namuna reklama." },
];
/** A sample ticket office and a sample transfer company, so the historic-site pages show tickets and rides. */
const SERVICES = [
  { host: "Registon chipta kassasi (namuna)", type: "operator", category: "ticket", region: "samarqand", place: "Samarqand", price: 65000, duration: 120, capacity: 50, site: "registon", times: ["09:00", "12:00", "15:00"], i18n: {"uz": {"title": "Registon: kirish chiptasi (namuna)", "description": "Uchala madrasaga kirish. QR kodni kirishda ko‘rsating. Bu namuna taklif."}, "en": {"title": "Registan: entry ticket (sample)", "description": "Entry to all three madrasas. Show the QR code at the entrance. This is a sample offer."}, "ru": {"title": "Регистан: входной билет (пример)", "description": "Вход во все три медресе. Покажите QR-код на входе. Это пример."}, "zh": {"title": "雷吉斯坦广场：门票（示例）", "description": "可进入三座经学院。入口出示二维码。此为示例。"}, "ko": {"title": "레기스탄: 입장권(예시)", "description": "세 마드라사 모두 입장. 입구에서 QR 코드를 보여 주세요. 예시 상품입니다."}, "ja": {"title": "レギスタン：入場券（サンプル）", "description": "3つのマドラサすべてに入場可。入口でQRコードを提示。サンプルです。"}, "tr": {"title": "Registan: giriş bileti (örnek)", "description": "Üç medreseye de giriş. Girişte QR kodu gösterin. Bu bir örnektir."}, "ar": {"title": "ريجستان: تذكرة دخول (عينة)", "description": "دخول المدارس الثلاث. أظهر رمز QR عند المدخل. هذا عرض تجريبي."}, "de": {"title": "Registan: Eintrittskarte (Beispiel)", "description": "Eintritt in alle drei Medresen. QR-Code am Eingang zeigen. Dies ist ein Beispiel."}, "fr": {"title": "Registan : billet d’entrée (exemple)", "description": "Entrée aux trois médersas. Montrez le QR code à l’entrée. Ceci est un exemple."}} },
  { host: "Afsona Transfer (namuna)", type: "agency", category: "transfer", region: "samarqand", place: "Samarqand", price: 650000, duration: 180, capacity: 3, unit: "vehicle", seats: 4, deposit: 30, route: { from: "Samarqand, mehmonxonangiz", to: "Buxoro, manzilingiz", from_region: "samarqand", to_region: "buxoro" }, times: ["08:00", "13:00"], i18n: {"uz": {"title": "Samarqand → Buxoro transfer (namuna)", "description": "Mehmonxonangizdan olib, Buxorodagi manzilingizga eltib qo‘yamiz. Konditsionerli sedan, 4 kishigacha. Bu namuna taklif."}, "en": {"title": "Samarkand → Bukhara transfer (sample)", "description": "Picked up at your hotel and taken to your address in Bukhara. Air-conditioned sedan, up to 4 people. This is a sample offer."}, "ru": {"title": "Трансфер Самарканд → Бухара (пример)", "description": "Заберём из отеля и довезём до адреса в Бухаре. Седан с кондиционером, до 4 человек. Это пример."}, "zh": {"title": "撒马尔罕 → 布哈拉 接送（示例）", "description": "酒店接您，送到布哈拉目的地。空调轿车，最多4人。此为示例。"}, "ko": {"title": "사마르칸트 → 부하라 이동(예시)", "description": "호텔에서 픽업해 부하라 주소까지 모셔다 드립니다. 에어컨 세단, 최대 4명. 예시 상품입니다."}, "ja": {"title": "サマルカンド → ブハラ 送迎（サンプル）", "description": "ホテルでお迎えし、ブハラの目的地までお送りします。エアコン付きセダン、4名まで。サンプルです。"}, "tr": {"title": "Semerkant → Buhara transfer (örnek)", "description": "Otelinizden alıp Buhara'daki adresinize bırakıyoruz. Klimalı sedan, en fazla 4 kişi. Bu bir örnektir."}, "ar": {"title": "توصيل سمرقند ← بخارى (عينة)", "description": "نقلّك من فندقك إلى عنوانك في بخارى. سيارة سيدان مكيفة حتى 4 أشخاص. هذا عرض تجريبي."}, "de": {"title": "Transfer Samarkand → Buchara (Beispiel)", "description": "Abholung am Hotel, Fahrt zu Ihrer Adresse in Buchara. Klimatisierte Limousine, bis 4 Personen. Dies ist ein Beispiel."}, "fr": {"title": "Transfert Samarcande → Boukhara (exemple)", "description": "Prise en charge à votre hôtel et dépose à Boukhara. Berline climatisée, jusqu’à 4 personnes. Ceci est un exemple."}} },
];
const SAMPLE_SUITS = { cooking: ["halal", "kids", "women"], bread: ["halal", "vegetarian", "kids"], ikat: ["women"], carpet: ["women", "kids"] };
const SEARCHES = { surxondaryo: 14, qashqadaryo: 11, qoraqalpogiston: 9, namangan: 6, jizzax: 5, navoiy: 3, samarqand: 18, buxoro: 12, fargona: 8, xorazm: 10 };

/** Real photos (see lib/stock.mjs) for the sample offers that have none, so a demonstration looks like the real thing. */
export async function dressSamples(db) {
  const rows = await db.all("SELECT l.id, l.category, l.region FROM listings l JOIN hosts h ON h.id = l.host_id WHERE h.demo AND l.photos = '[]'::jsonb ORDER BY l.created_at, l.id");
  const turns = {};
  for (const l of rows) {
    const turn = (turns[l.category] = (turns[l.category] ?? -1) + 1), photos = stockFor(l.category, l.region, turn);
    if (photos.length) await db.run("UPDATE listings SET photos=? WHERE id=?", JSON.stringify(photos), l.id);
  }
}

/** Sample content for an empty database, marked as demo wherever it is stored and shown. Never runs in production. */
export function seed(db, core) {
  return db.tx(async () => {
    await db.one("SELECT pg_advisory_xact_lock(7411002)");
    if ((await db.one("SELECT COUNT(*) n FROM hosts")).n) return false;
    const covered = new Set();
    for (const [i, [name, text]] of HOSTS.entries()) {
      const h = await core.createHost(name, { demo: true }), f = extractFacts(text), t = new Date(Date.now() - (HOSTS.length - i) * 1000).toISOString();
      covered.add(f.region);
      await db.run(`INSERT INTO listings (id,host_id,status,category,region,place,price_uzs,duration_min,capacity,weekdays,times,transcript,i18n,engine,created_at,published_at)
        VALUES (?,?,'published',?,?,?,?,?,?,?,?,?,?,'demo',?,?)`, "l_" + h.id.slice(2), h.id, f.category, f.region, f.place, f.price_uzs, f.duration_min, f.capacity,
        JSON.stringify([1, 2, 3, 4, 5, 6, 7]), JSON.stringify(["10:00", "15:00"]), text, JSON.stringify(templateI18n(f, name)), t, t);
    }
    for (const x of SERVICES) {
      const h = await core.createHost(x.host, { demo: true, type: x.type }), t = new Date().toISOString();
      await db.run(`INSERT INTO listings (id,host_id,status,category,region,place,price_uzs,duration_min,capacity,weekdays,times,transcript,i18n,engine,created_at,published_at,site_id,unit,seats,route,deposit_pct)
        VALUES (?,?,'published',?,?,?,?,?,?,?,?,?,?,'demo',?,?,?,?,?,?,?)`, "l_" + h.id.slice(2), h.id, x.category, x.region, x.place, x.price, x.duration, x.capacity,
        JSON.stringify([1, 2, 3, 4, 5, 6, 7]), JSON.stringify(x.times), x.i18n.en.description, JSON.stringify(x.i18n), t, t, x.site ?? null, x.unit ?? "person", x.seats ?? null, x.route ? JSON.stringify(x.route) : null, x.deposit ?? null);
    }
    for (const x of ADVERTISERS) {
      const h = await core.createHost(x.name, { demo: true, type: x.type });
      await db.run("UPDATE hosts SET region=?, lat=?, lng=?, exact_public=?, address=?, experience_since=?, day_rate_uzs=?, languages=?, sites=?, regions=?, services=? WHERE id=?", x.region, ...x.point, x.exact, x.address, x.since, x.rate,
        JSON.stringify(x.langs), JSON.stringify(x.sites), JSON.stringify([x.region]), JSON.stringify(x.services.map(([name, price_uzs, unit]) => ({ name, price_uzs, unit }))), h.id);
      await db.run("INSERT INTO ads (id, host_id, headline, text, sites, regions, until) VALUES (?,?,?,?,?,?, now() + interval '30 days')", "ad_" + h.id.slice(2), h.id, x.headline, x.text, JSON.stringify(x.sites), JSON.stringify([x.region]));
    }
    // What the sample offers suit, so the filters have something to find. Women's crafts here are taught by women.
    for (const [c, suits] of Object.entries(SAMPLE_SUITS)) await db.run("UPDATE listings SET suits=?::text[] WHERE category=?", suits, c);
    await dressSamples(db);
    for (const h of HOTELS) await db.run("INSERT INTO hotels (code,name,region) VALUES (?,?,?)", ...h);
    for (const [r, n] of Object.entries(SEARCHES)) await db.run("INSERT INTO searches (region,results,lang,source,demo) SELECT ?, ?, 'en', 'seed', true FROM generate_series(1, ?::int)", r, covered.has(r) ? 1 : 0, n);
    return true;
  });
}
