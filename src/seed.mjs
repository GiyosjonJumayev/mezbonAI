import { extractFacts, templateI18n } from "./ai/extract.mjs";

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
const SEARCHES = { surxondaryo: 14, qashqadaryo: 11, qoraqalpogiston: 9, namangan: 6, jizzax: 5, navoiy: 3, samarqand: 18, buxoro: 12, fargona: 8, xorazm: 10 };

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
    for (const x of ADVERTISERS) {
      const h = await core.createHost(x.name, { demo: true, type: x.type });
      await db.run("UPDATE hosts SET region=?, lat=?, lng=?, exact_public=?, address=?, experience_since=?, day_rate_uzs=?, languages=?, sites=?, regions=?, services=? WHERE id=?", x.region, ...x.point, x.exact, x.address, x.since, x.rate,
        JSON.stringify(x.langs), JSON.stringify(x.sites), JSON.stringify([x.region]), JSON.stringify(x.services.map(([name, price_uzs, unit]) => ({ name, price_uzs, unit }))), h.id);
      await db.run("INSERT INTO ads (id, host_id, headline, text, sites, regions, until) VALUES (?,?,?,?,?,?, now() + interval '30 days')", "ad_" + h.id.slice(2), h.id, x.headline, x.text, JSON.stringify(x.sites), JSON.stringify([x.region]));
    }
    for (const h of HOTELS) await db.run("INSERT INTO hotels (code,name,region) VALUES (?,?,?)", ...h);
    for (const [r, n] of Object.entries(SEARCHES)) await db.run("INSERT INTO searches (region,results,lang,source,demo) SELECT ?, ?, 'en', 'seed', true FROM generate_series(1, ?::int)", r, covered.has(r) ? 1 : 0, n);
    return true;
  });
}
