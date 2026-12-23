# SilkRoad Experience OS 32.0

**AI-powered Tourism Business Operating System**

[English](../README.md)

Oddiy marketplace emas. Bu mahalliy turizm bizneslarini raqamlashtiradigan, ularning xizmatlarini sotishga va daromadini oshirishga yordam beradigan tizim.

## Uchta asosiy ustunlik

1. **AI Business Assistant**: kichik biznesga professional raqamli xizmat yaratish va boshqarish imkonini beradi.
   - Ovoz yoki matndan 10 tilli taklif.
   - Suhbat: daromad, jadval, narx, talab haqida o‘z raqamlaringiz bilan javob. O‘zgarishni taklif qiladi, siz tasdiqlaysiz.
   - Bugungi ishlar va tashriflar, har bir taklifning tayyorlik bali.
2. **Smart Experience Booking**: xizmat, vaqt, sig‘im, bron va QR check-in.
   - Har bir vaqtni alohida yopish yoki kengaytirish. Mavjud bronlar saqlanadi.
   - Mehmon 24 soat oldin vaqtni ko‘chiradi yoki bekor qiladi.
   - Bir martalik QR chipta, tarjimali yozishma.
3. **Tourism Intelligence**: talab va biznes natijalari.
   - Daromad, konversiya, eng band vaqtlar, kelmaganlar, CSV.
   - Narx taqqosi, javobsiz talab, turistlar qidirgan sanalar va tillar.

## 34.0 da yangi: talab prognozi, agentlik taklifnomalari, shahar sahifalari, festivallar, tayyor sayohatlar va hunarlar pasporti

- **Turizm qo‘mitasi uchun talab prognozi** (`/qomita`). Har bir hudud uchun keyingi uch oyda kutilayotgan qidiruvlar soni ehtimoliy oralig‘i bilan, yonida bron qilgan mehmonlar, so‘ralgan sanalar va sotuvdagi o‘rinlar. Pastda yangi mezbon qayerda kerakligi: natijasiz qolgan qidiruvlar. Hisoblash usuli jadval ostida yozilgan. Oxirgi 28 kunda 10 tadan kam qidiruv bo‘lgan hududga son berilmaydi.
- **Tur agentliklari uchun taklifnoma** (`/agentlik`, “Takliflar”). Agentlik tajribalarni tanlaydi, o‘z xizmatlarini (mehmonxona, mashina) qo‘shadi, ustamasini belgilaydi va mijozga o‘nta tildan birida bitta havola yuboradi. Mijoz faqat agentlik nomi va narxini ko‘radi, ulgurji narx va ustama ko‘rinmaydi; qabul qilishi, chop etishi yoki PDF qilishi mumkin. Agentlik taklifnoma ochilgani va qabul qilinganini ko‘radi va har bir xizmatni bir marta bron qiladi.
- **Shahar va hunar sahifalari** (`/uz/samarkand`, `/de/rishton/pottery`). O‘n bir shahar, o‘nta tilda, qidiruv tizimlari uchun serverda yoziladi: takliflar, joylar va festivallar bilan.
- **Tayyor sayohatlar** (bosh sahifa va `/?plan=1`). Beshta nomli yo‘nalish o‘nta tilda: Samarqand va Buxoro 3 kunda, Farg‘ona vodiysi hunarlari, Xiva va Buxoro, O‘zbekiston ta’mi, Buyuk Ipak yo‘li 6 kunda. Rejalashtiruvchi ularni bir necha kundan keyin haqiqatan bo‘sh takliflar bilan to‘ldiradi va bir kishi uchun narxini ko‘rsatadi. Bo‘sh joyi yetmagan yo‘nalish ko‘rsatilmaydi. Bitta bosish bilan yo‘nalish tuziladi va bitta sayohat sifatida bron va to‘lov qilinadi.
- **Hunarlar pasporti** (Mening bronlarim). Sayyoh haqiqatan borgan har bir hunar turi uchun muhr, Samarqand, Buxoro va Xiva uchligi, keyingi muhrga havola va ulashish. Sayyohning o‘z qurilmasidagi bronlaridan tuziladi.
- **Tashrif to‘plami** (`/tashrif`, jamoa uchun, telefonda). Ustaning uyida: ismi va telefoni, aytganlari (matnga aylanadi yoki keyin tinglash uchun yoziladi), narx va vaqtlar, joylashuv, suratlar va ekranda imzolanadigan rozilik. Internetsiz ishlaydi: ma’lumot telefonda turadi, tarmoq paydo bo‘lganda yuboriladi, ikki marta yuborilsa ham bitta mezbon ochiladi. Server faqat aynan o‘sha matn ostidagi imzoni qabul qiladi (narx va komissiya matnda bor); suratlar alohida “ha” bilan yuboriladi. Yuborilgach ovoz, suratlar va imzo telefondan o‘chadi. Mezbon kodni skaner qiladi va kabineti ochiladi. Rozilikni qaytarib olish mumkin: takliflar saytdan olinadi, imzo o‘chiriladi. **Borishdan oldin** `/admin` ga kiring va `/tashrif` sahifasini internet bor joyda bir marta oching. Rozilik matnini (`public/consent.js`) yurist ko‘rib chiqsin.
- **Pilot paneli** (`/admin`, “Pilot”). Jamoa o‘zi qo‘ygan maqsadlar va bazadan sanalgan natija: sotuvdagi mezbonlar, bo‘lib o‘tgan va to‘langan tashriflar, tasdiqlangan xatlar, akademiyani tugatganlar. Yana: nima hali tayyor emas (domen, to‘lov, email, AI) va har bir mezbon uchun keyingi qadam. Haqiqiy saytda namuna mezbonlar va sinov to‘lovlari sanalmaydi.
- **Kelishdan oldin** (`/?safar=1`). O‘nta tilda, internetsiz ham o‘qiladi: pasportiga qarab viza kerakmi, ro‘yxatdan o‘tish, pul, bosib qo‘ng‘iroq qilinadigan yordam raqamlari va nimani olib kelmaslik. Viza javoblari Tashqi ishlar vazirligi ro‘yxatiga asoslangan; o‘sha sahifa noaniq bo‘lgan joyda (AQSH, Xitoy) buni ochiq aytadi va elchixonaga yo‘naltiradi. Manbalar va oxirgi tekshiruv sanasi yozilgan, uch oydan keyin sahifa eskirgan bo‘lishi mumkinligini aytadi: manbalarni qayta o‘qib, `src/lib/arrival.mjs` dagi `CHECKED` sanasini o‘zgartiring.
- **Festivallar va bayramlar taqvimi** (`/?taqvim=1`). O‘n beshta tadbir, manbasi va yaqin takliflari bilan. Sana faqat aniq yoki e’lon qilingan bo‘lsa ko‘rsatiladi, aks holda odatdagi oyi. Ro‘yxat `src/lib/events.mjs` faylida, har yili tekshirish kerak.

## 33.0 da yangi: o‘nta tilda promo video uchun video studiya

Samarqand, Buxoro, Xiva va boshqa shaharlardagi mehmonxona, mehmon uyi, tur operator va mezbonlar 3–7 ta surat qo‘shib, xorijiy bozorlar uchun qisqa promo videolar oladi: har bir tilga alohida video, Reels, Shorts va TikTok (9:16), kvadrat (1:1) yoki YouTube (16:9) shaklida, 720p yoki 1080p. Hamma uchun `/video` sahifasida (Samarqand, Buxoro va Xiva namuna suratlari bilan) va mezbon kabinetida “Video studiya” bo‘limida ochiq.

- **Har bir bozor uchun o‘z matni.** Claude har bir til uchun alohida ochilish jumlasi, har bir suratga bitta qator, chaqiriq, post matni va heshteglarni yozadi: faqat mezbon yozgan faktlar va suratlarda ko‘ringan narsa asosida. Narx, reyting, mukofot yoki tarixni to‘qib chiqarish taqiqlangan. AI kaliti bo‘lmasa, tekshirilgan tayyor iboralar ishlatiladi. Video yaratilishidan oldin har bir so‘zni tuzatish mumkin.
- **Brauzerda yaratiladi.** Video canvas’da chiziladi va WebCodecs (H.264 va AAC) bilan darhol ochiladigan MP4 ga yoziladi; WebCodecs bo‘lmasa real vaqtda yozib olinadi. Suratlar qurilmadan chiqmaydi, AI ga faqat kichik nusxalar boradi. To‘rtta 18 soniyalik video noutbukda taxminan 40 soniyada tayyor bo‘ladi.
- **O‘zbekcha ko‘rinish va ovoz.** Har bir sahna peshtoq orqali ochiladi, suzani, atlas yoki koshin naqshlari bilan. Musiqani (dutor, doira va burdon) dastur o‘zi yaratadi, har safar bir xil: litsenziya kerak emas.
- **Taklif sahifasida.** Mezbon tayyor videoni e’lon qilingan taklifiga qo‘yadi, har bir tilga bittadan. Sayyoh videoni o‘z tilida, bo‘lmasa inglizchasini ko‘radi. Telefon yoki boshqa aloqa yozilgan videoni faqat yuklab olish mumkin: platformadagi takliflarda aloqa ko‘rsatilmaydi.

## 33.0 da yana: haqiqiy suratlar va jonliroq bosh sahifa

- **Namuna takliflarda haqiqiy suratlar.** Kulolchilik, atlas, so‘zana, gilam, non, palov, misgarlik, yog‘och o‘ymakorligi, turlar va transfer endi Wikimedia Commons’dagi haqiqiy suratlar bilan ko‘rsatiladi: qo‘lda tanlangan, sun’iy yaratilgan surat yo‘q. Server ularni joylar suratlari kabi yuklab saqlaydi, taklif sahifasida mualliflar va litsenziyalar ko‘rsatiladi.
- **Suratlarga asoslangan bosh sahifa.** Bosh devorda hunar, taom va qadimiy shaharlar suratlari naqshlar bilan aralash. Yangi “Qayerga borish” qatori Samarqand, Buxoro, Xiva, Farg‘ona vodiysi va boshqa hududlarni takliflar soni bilan ko‘rsatadi. Sahifa oxirida “Suratlar mualliflari” ro‘yxati bor.
- **Suratlardan 10 tilda video.** Har bir namuna taklif (oshpazlik, non, kulolchilik, atlas, so‘zana, gilam, misgarlik, yog‘och o‘ymakorligi, tur, transfer) va “Qayerga borish”dagi har bir hudud uchun promo video bor. Uni video studiyaning o‘z dvigateli suratlardan to‘g‘ridan-to‘g‘ri ijro etadi: tasvir va musiqa sayyohning brauzerida yaratiladi, video fayl saqlanmaydi. Sayyohning tilida boshlanadi va o‘nta tilning istalganiga o‘tadi; ijro, pauza, vaqt, ovoz va to‘liq ekran bor; telefonda tik (9:16), kompyuterda keng (16:9). Matnlar studiyaning tekshirilgan tayyor iboralari. Mezbon o‘zi yaratib qo‘ygan video doim birinchi ko‘rsatiladi.
- **Sayyohning o‘z safar videosi.** Bron qilgandan keyin sayyoh o‘z suratlaridan (xohlasa, taklif suratlari bilan) o‘nta tilning istalganida qisqa video yaratadi: Reels, Shorts va TikTok uchun tik, kvadrat yoki keng. Ko‘rinish va musiqani tanlaydi, o‘z jumlasini yozadi, jonli ko‘radi va telefonida haqiqiy MP4 oladi: ulashadi yoki yuklab oladi. Suratlar qurilmadan chiqmaydi. Oxirgi kartochkada taklif, shahar, “SilkRoad’da toping” va taklifga olib boruvchi QR kod bor: har bir ulashilgan video yangi sayyohlarni olib keladi. To‘langan yoki tasdiqlangan har bir bron sahifasida va har bir taklif sahifasida (`/?xotira=<taklif>`) bor.
- **Kartochkada suratlarni varaqlash.** Har bir kartochkada beshtagacha surat, nuqtalar va sichqoncha uchun strelkalar.

## 32.0 da yangi: mezbonlar akademiyasi va sifat belgisi

Kabinetda oltita qisqa dars: mehmonni kutish, gigiena, xavfsizlik, turli ehtiyojlar, halol narx, xorijlik mehmon va shaxsiy ma’lumot. Har birida server tekshiradigan uch savollik test. Hammasidan o‘tgan mezbonda «O‘qigan mezbon» belgisi chiqadi. SilkRoad sifat belgisi uchun tekshiruv va kamida uchta bahodan o‘rtacha 4,5 ham kerak; baho tushsa, belgi yo‘qoladi. Bu platforma belgisi, davlat sertifikati emas.

## 32.0 da yangi: taklif joylashtirish osonlashdi

Mezbon gapirgan yoki yozgan sari beshta muhim narsa (nima, qayerda, qancha vaqt, narx, necha kishi) belgilanib boradi. Bitta uzun forma o‘rniga yettita raqamlangan qadam: maydonga olib boradigan tayyorlik ro‘yxati, tayyor davomiylik va vaqtlar, rasmni sudrab tashlash, mehmon ko‘radigan karta, komissiyadan keyin sizga qoladigan summa va o‘xshash takliflar narxi. Qoralama o‘zi saqlanadi; sotuvdagi taklif faqat «Saqlash» bosilganda o‘zgaradi. Telefonda faqat yetishmayotgan narsalar ko‘rinadi.

## 32.0 da yangi: Turizm qo‘mitasi uchun hududiy hisobot

`/qomita` — Turizm qo‘mitasi (butun respublika) yoki viloyat turizm boshqarmasi (o‘z hududi) uchun chop etiladigan bitta sahifa: 30 kun, 90 kun yoki 1 yil.

- **Nimani ko‘rsatadi.** Amalga oshgan tashriflar (to‘langan, tasdiqlangan, qaytarilmagan), mehmonlar, chet tilida bron qilganlar, oilaviy mehmon uylaridagi mehmon-kechalar, mahalliy bizneslarga tushgan daromad va uning tushumdagi ulushi, Toshkentdan tashqaridagi ulush, tashrif bo‘lgan hududlar, daromad olgan bizneslar, javobsiz qidiruvlar. Keyin: barcha hududlar yonma-yon, 12 oylik dinamika, bron tillari, xorijlik mehmonlarning fuqaroligi, mashhur yo‘nalishlar, eng ko‘p ko‘rilgan joylar, talab bo‘shliqlari (eng kattasi nomi bilan), E-mehmon intizomi va bizneslar (ro‘yxatdan o‘tgan, yangi, sotayotgan, tekshirilgan, turi bo‘yicha).
- **Maxfiylik.** Faqat sonlar: ism, telefon, email yoki pasport yo‘q. Biznes daromadi hudud yoki oy bo‘yicha kamida uchta biznes daromad olganda ko‘rsatiladi. Haqiqiy saytda namuna bizneslar va sinov to‘lovlari sanalmaydi.
- **Kirish.** Ma’mur /admin da faqat o‘qish uchun havola yaratadi: kimga, butun respublika yoki bitta hudud, 30/90/365 kun. Faqat sirning xeshi saqlanadi; sir manzil satridan darhol olib tashlanadi. Hududiy havola doim o‘z hududini ko‘rsatadi. Har bir ochilish sanaladi, havolani bekor qilish mumkin. Kirgan ma’mur sahifani havolasiz ochadi.
- **Natija.** Chop etish yoki PDF, hududlar jadvali CSV.

## 32.0 da yangi: tunab qolish va xorijlik mehmonni ro‘yxatga olish (E-mehmon)

Mezbon uyida tunab qoladigan xorijlik mehmon yashash joyida E-mehmon tizimida ro‘yxatga olinishi kerak. Oilaviy mehmon uyi yoki qishloq mezboni uchun bu tunab qoladigan mehmondan voz kechish sababi bo‘lib kelgan. Endi SilkRoad bron qilishdan ro‘yxatga olishgacha bo‘lgan ishni yengillashtiradi.

- **Tunab qolinadigan taklif.** Mezbon taklifda «Tunab qolish, kecha» (0–30) ni belgilaydi. Sayohatchi «Mezbon uyida tunash» belgisini ko‘radi; bron sotilgan paytdagi kechalar sonini saqlaydi. Chipta va transferda tunash bo‘lmaydi.
- **Pasport ma’lumotlari oldindan.** Bron sahifasida sayohatchining tilida (10 til) ro‘yxat kartasi: har bir mehmon uchun familiya va ism (pasportdagidek, lotincha), fuqarolik, jinsi, tug‘ilgan sana, pasport raqami va muddati, kirgan sana, viza. O‘zbekiston fuqarosi faqat ismini yozadi. Forma server tekshiradigan narsalarni tekshiradi va rozilik so‘raydi. Keyin sayohatchi yashirilgan nusxani ko‘radi (•••678) va mezbon ro‘yxatga olguncha tuzatishi mumkin.
- **Faqat shu mezbon uchun shifrlangan.** AES-256-GCM, bronga bog‘langan; faqat shu bron mezboni (egasi yoki menejer) ochadi, ma’muriyat paneli ko‘rmaydi. Har bir ochilish jurnalga yoziladi. Ma’lumotlar ketgandan 30 kun keyin yoki bron bekor qilinishi bilan o‘chiriladi; ro‘yxatga olingani haqidagi yozuv qoladi.
- **Mezbon kabinetida «Ro‘yxat» bo‘limi.** Holat (ma’lumot kutilmoqda, ro‘yxatga olish kerak, muddati o‘tgan, ro‘yxatga olingan), muddat, fuqaroliklar; E-mehmon’ga kiritish uchun har bir qiymatni nusxalash tugmasi bilan jadval. «Ro‘yxatga oldim» ixtiyoriy raqam bilan, mehmon pasportini eshik oldida ko‘rsatgan bo‘lsa ham ishlaydi.
- **Eslatmalar.** Ma’lumot kelmasa, sayohatchiga kelishidan 3 kun oldin o‘z tilida email; mezbonga kelish kuni va kelganidan 3 soat o‘tib belgi qo‘yilmagan bo‘lsa (`STAY_GRACE_HOURS`) xabar va email. Joylashtirish joyi mehmonni [kelgan paytida](https://lex.uz/docs/8644096) ro‘yxatga oladi (PF-255, 2026-yil 1-dekabr). Har biri bir marta.
- **Ma’muriyat va hududiy hisobot.** Paneldagi «Ro‘yxat» bo‘limi: tunab qolinadigan bronlar, mehmon-kechalar, xorijlik mehmonlar, oldindan ma’lumot yuborganlar va o‘z vaqtida ro‘yxatga olinganlar ulushi, hozir muddati o‘tganlar, fuqaroliklar va hududlar, CSV. Faqat sonlar.

SilkRoad davlat tizimiga o‘zi hech narsa yubormaydi: buning uchun ochiq E-mehmon interfeysi yo‘q, qoidalar esa o‘zgarib turadi (xorijliklarni ro‘yxatga olish bo‘yicha yangi farmon 2026-yil 1-dekabrda imzolangan). Ro‘yxatga olish uchun mezbonning o‘zi javobgar; amaldagi tartib va muddatni [emehmon.uz](https://emehmon.uz) dan tekshirishi so‘raladi.

## Ma’muriyat paneli: kim foydalanmoqda va daromad

- «Faollik» bo‘limi: saytga kirganlar, kirgan sayohatchilar, mezbon va turfirmalar hamda agentliklar soni kun, hafta, oy va yil bo‘yicha. Har bir odam har bir guruh va davrda bir marta sanaladi, shuning uchun haftalik va oylik sonlarda takror yo‘q. Bugun, 7 va 30 kun jadvali, har bir guruh uchun alohida grafik va yangi foydalanuvchilar.
- Xizmatlardan foydalanish: to‘langan va agentlik bronlari, qidiruvlar, taklif va joy ko‘rishlari, 3D obidalar, xabarlar, sayohat va AI rejalari, sharhlar, guruh so‘rovlari va yordam murojaatlari; CSV yuklash.
- «Tushum» bo‘limida o‘rtacha bron qiymati, platforma ulushi va daromad manbalari (savdo kanallari, komissiya, tarif va reklama). «Umumiy» bo‘lim bugungi faol foydalanuvchilar bilan ochiladi.
- Maxfiylik: odam faqat kalitlangan xesh sifatida saqlanadi; email, IP yoki hisob raqami saqlanmaydi; botlar sanalmaydi; yozuvlar 400 kundan keyin o‘chadi.

## Hamma uchun kirish va ro‘yxatdan o‘tish

- Sayyohlar: sarlavhadagi "Kirish" tugmasi sayyoh tilida oyna ochadi. Parol yo‘q: emailga 6 xonali kod keladi, yangi kishi uchun shu kod hisob ochadi. Ikki aniq bosqich, email xato yozilganda maslahat ("anna@gmail.com demoqchimisiz?"), Gmail, Outlook, Mail.ru yoki Yandex pochtasini ochish tugmasi, 30 soniyadan keyin qayta yuborish va xatolar maydon ostida. Kirgach, sarlavhada ism harfi va menyu: bronlarim, saqlanganlar, chiqish.
- Mezbonlar va turfirmalar: passkey va email kod saqlanadi; email maslahati, pochtani ochish tugmasi, kirish va kabinet ochish orasidagi havolalar qo‘shildi.
- Agentliklar: portal eshigi agentlik nimaga ega bo‘lishini tushuntiradi, kalit formatini tekshiradi, kalitni ko‘rsatish/yashirish, Caps Lock ogohlantirishi va ruxsat so‘rash havolasi bor.
- Ma’murlar: kalitni ko‘rsatish/yashirish, Caps Lock ogohlantirishi, ilova kodi maydoni, xatolar forma ostida va saytga qaytish havolasi.

## 31.0 da yangi: ko‘rish kerak bo‘lgan joylar

- Menyudagi "Joylar" (`/?joy=1`) butun mamlakat bo‘ylab qariyb 300 ta joyni ko‘rsatadi: har bir viloyatda, Toshkent shahri va Toshkent viloyatida kamida 20 tadan (Sirdaryo cho‘lida haqiqatan ham 11 ta). Yodgorliklar va muzeylar, ziyoratgohlar, qadimiy shaharlar, bozorlar va hunarmandchilik, shuningdek ko‘ngilochar joylar (bog‘lar, akvaparklar, teatr, sirk) va dam olish maskanlari (tog‘ va ko‘l bo‘yidagi kurortlar, sanatoriylar, o‘tovli lagerlar). Har birining o‘zbek, ingliz va rus tillarida qo‘lda yozilgan matni, manzili va sanasi bor. Qolgan yetti tilga AI bir marta tarjima qiladi va saqlanadi. Koordinatalar Wikidata va OpenStreetMap’dan olingan.
- Rasmlar Wikimedia Commons’dan olinadi: server har birini bir marta yuklab, diskda saqlaydi va muallifi hamda litsenziyasi bilan ko‘rsatadi. Sayyoh brauzeri begona saytga murojaat qilmaydi.
- Har bir joyda xarita, Google Maps, Yandex va 2GIS’da yo‘nalish bor. Ro‘yxatni bitta xaritada ko‘rish mumkin; har bir belgi o‘z joyini ochadi.
- Yetti joyda o‘z 3D modeli va audiogid, har bir joyda Google Earth’dagi 3D ko‘rinish.
- Nomi yoki shahar bo‘yicha qidiruv, hudud va tur bo‘yicha filtr; filtrlar havolada saqlanadi.
- Joy sahifasida shu hududdagi bron qilinadigan tajribalar va eng yaqin to‘rtta joy; taklif sahifasida 60 km ichidagi joylar.
- Ma’muriyat panelidagi "Joylar" bo‘limi: har bir joyning muqovasi, rasmlar soni va tashriflari; rasmsiz joylar filtri; matnlarni (o‘zbek, ingliz, rus), hudud, tur va xaritadagi o‘rnini tahrirlash; yangi joy qo‘shish va joyni yashirish. Har bir joyga 12 tagacha rasm yuklanadi, istalganini muqova qilish yoki Wikimedia rasmini yashirib, almashtirish mumkin. Har bir o‘zgarish jurnalga yoziladi.
- Har bir joyda rasmlar galereyasi; rasmi hali yo‘q joyda "Xarita" belgisi bilan joylashuv xaritasi ko‘rsatiladi.
- Tashriflar: har bir joy sahifasini ko‘rganlar soni (kishi boshiga kuniga bir marta), jami va so‘nggi 30 kun. Ro‘yxatni "Ko‘p ko‘rilgan" bo‘yicha saralash mumkin.

## 30.0 da yangi: sayyoh va biznes o‘rtasida qulayroq chat

- To‘langan bron sahifasida sayyohda "Message the host", biznes kabinetidagi bron kartasida "Chatda yozish" tugmasi bor. Ikkalasi ham bron oldidagi savollar chatini ochadi: rasm, joylashuv, ovoz va tarjima bilan, mehmon e-pochta bermagan bo‘lsa ham. Bron oldidan yozgan mehmon o‘sha bitta suhbatda qoladi. Chatda qaysi bron haqida ekani ko‘rinadi.
- Bron taklifi: biznes o‘z taklifi, sana, vaqt va kishilar sonini tanlab karta yuboradi. Sayyoh o‘sha paytdagi narxni ko‘radi va bir bosishda bron qiladi; sana va vaqt tanlangan bo‘ladi. Joy qolmasa, vaqt o‘tsa yoki taklif sotuvdan olinsa, karta buni aytadi.
- Tayyor javoblar: ko‘p beriladigan javoblar (manzil, nima olib kelish, mashina qo‘yish) bir marta yoziladi va bir bosishda xabar oynasiga tushadi, yuborishdan oldin tekshiriladi. Sayyoh o‘z tilida o‘qiydi.
- "Yozmoqda…": har ikki tomon ikkinchisi yozayotganini ko‘radi. Bu hech qayerda saqlanmaydi.
- Javob tezligi: biznes kamida uchta suhbatga javob bergach, sayyoh chatida odatda qancha vaqtda javob berishi ko‘rinadi (so‘nggi 90 kun bo‘yicha).
- Suhbatlar ro‘yxatida ism bo‘yicha qidiruv va "O‘qilmagan" filtri bor.
- Bron chatida telefon raqami biznes tasdiqlaguncha yashiriladi, tashrif tasdiqlangach o‘tadi.

## 29.0 da yangi: investorlar uchun sahifa

- `/investorlar` sahifasi uch tilda (ingliz, rus, o‘zbek): tizim nima qilishi, nima qurilgani, qanday daromad qilishi (tarif narxlari va komissiya koddan olinadi) va qaysi ishlar hamkor talab qilishi. Jonli raqamlar ma’lumotlar bazasidan olinadi; pul summalari ko‘rsatilmaydi. Namuna provayderlar va sinov to‘lovlari kirmaydi.
- Ma’muriyatdagi "Investor havolalari" bo‘limida bitta investor uchun 7, 30 yoki 90 kunlik shaxsiy havola yaratiladi. U to‘liq jonli raqamlarni ko‘rsatadi: aylanma, daromad, voronka, oylik o‘sish, kanallar. Har bir havola necha marta ochilgani ko‘rinadi, uni darhol bekor qilish mumkin.
- `INVESTOR_EMAIL` berilsa, sahifada "Bog‘lanish" tugmasi chiqadi.

## 28.0 da yangi: agentliklarga ajratilgan joylar

- Provayder kabinetdagi "Sotuv kanallari" bo‘limida bitta agentlikka bitta taklifdan joy ajratadi. Bunda har bir vaqt uchun nechta joy va qaysi sanalar oralig‘ida (bir yilgacha) ekanini tanlaydi. Bu joylarni sayt, sayohat rejalashtiruvchisi yoki boshqa agentlik ololmaydi.
- Agentlik ishlatmagan joylar provayder tanlagan muddatda yana hammaga sotuvga chiqadi: tashrif kuni yoki 1, 3, 7, 14, 30 kun oldin. Provayder ajratishni oldinroq ham tugatishi mumkin. Qilingan bronlarga tegilmaydi.
- Bitta taklifga ajratilgan joylar jami taklif sig‘imidan oshmaydi. Kalendarda har bir vaqtda agentlikka ajratilgan joylar ko‘rinadi.

## 27.0 da yangi: turagentliklar uchun portal

- `/agentlik` sahifasida agentlik SilkRoad bergan `sr_` kaliti bilan kiradi. Kalit brauzerda saqlanmaydi: uning o‘rniga 30 kunlik xavfsiz sessiya ochiladi.
- Agentlik faqat agentliklarga ochilgan takliflarni ko‘radi: ommaviy narx va o‘z narxi (komissiyasi ayirilgan) yonma-yon turadi.
- Sayyoh uchun 7 kun ichidagi vaqtni tanlab bron qiladi: ism, ixtiyoriy e-pochta va telefon, o‘z raqami. Mezbon tasdiqlagach, chipta havolasi chiqadi. Tashrifdan 24 soat oldingacha bekor qilish bepul.
- Har oy uchun bitta raqamli hisob-faktura (`SR-YYYY-NNNNNN`) beriladi. Unda kompaniya rekvizitlari (nomi, STIR, manzil, e-pochta) bo‘ladi. Berilgan hisob-faktura keyin o‘zgarmaydi. Uni chop etish yoki CSV qilib yuklab olish mumkin.
- `npm run demo` namuna agentlik yaratadi va uning kalitini chiqaradi.

## 26.0 da yangi: "Kimga mos" va telefondagi chipta

- Provayder taklif nimaga mosligini belgilaydi: halol taom, vegetarian taom, nogironlar aravachasi uchun qulaylik, bolalar, mezbon ayol. Sayyohlar qidiruvda shu tugmalar bilan saralaydi; taklif sahifasida "mezbon ma’lumoti" deb ko‘rsatiladi.
- Tasdiqlangan chipta Google Wallet va Apple Wallet’ga qo‘shiladi (kalitlar `.env.example`da). Google’dagi chiptada bron havolasi yo‘q.

## 25.0 da yangi: oldindan qisman to‘lov, SilkRoad krediti va WhatsApp

- Provayder mehmonga 20, 30 yoki 50% ni oldindan, qolganini uchrashuvda to‘lashga ruxsat berishi mumkin. Oldindan to‘lov har doim SilkRoad, mehmonxona va hamkor ulushini qoplaydi. Joyida olinadigan summa bronda, chiptada va chipta skanerida ko‘rinadi.
- Tashrifdan bir kun o‘tib, mehmon to‘lagan summaning 3% ini SilkRoad krediti sifatida oladi (joyida to‘lanadigan qism chipta skanerlangandan keyin hisoblanadi): bitta email uchun bitta karta, bir yil amal qiladi, sovg‘a kodi kabi ishlatiladi.
- WhatsApp: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` va tasdiqlangan shablon bilan mehmon bron yangiliklarini WhatsApp’da olishni tanlashi mumkin.
- Sayqal: bosh sahifa sarlavhasi planshetda o‘qiladi, qidiruvda sana kesilmaydi, kabinet havolalari har kenglikda ko‘rinadi, daromad grafigi klaviatura va ekran o‘quvchi bilan ishlaydi, eskirgan havola sarlavha va "Kashf etish" tugmasi bilan sahifa ochadi. `cross-spawn` zaifligi yopildi.

## 24.0 da yangi: shartlar, maxfiylik, kafolat va yordam markazi

- Foydalanish shartlari, maxfiylik siyosati va SilkRoad kafolati o‘zbek, ingliz va rus tillarida; ulardagi raqamlar (to‘lovni ushlab turish, javob muddati, bepul bekor qilish, komissiya) tizimning o‘zidan olinadi.
- Yurist tekshirmaguncha har bir hujjatda "loyiha" belgisi turadi (`LEGAL_REVIEWED=1`). Operator nomi, manzili, STIR va yordam aloqalari sozlamalardan olinadi.
- Yordam markazi: sayyohlar va provayderlar uchun savol-javoblar, qidiruv va yordamga yozish shakli. Murojaatlar emailga va boshqaruv panelidagi yangi "Yordam" bo‘limiga tushadi.

## 23.0 da yangi: kirish chiptalari va transferlar

- Kirish chiptasi — obidaga bog‘langan yangi taklif turi: obida sahifasida birinchi bo‘lib ko‘rinadi, QR chipta bilan kiriladi.
- Transfer — mashina uchun narx, yo‘nalish (qayerdan–qayerga) va o‘rindiqlar soni; mehmon yo‘lovchilar, olib ketish manzili va reys raqamini yozadi.
- Sayohat yordamchisi rejaga chiptani obidadan keyin, transferni esa shaharlar orasidagi yo‘l kuni qo‘shadi.

## 22.0 da yangi: jamoa va sotuv kanallari

- Jamoa: egasi menejer va gidlarni email orqali taklif qiladi. Menejer bron, taklif, xabar va reklama matni bilan ishlaydi; pul, tarif, bank va jamoa faqat egasida. Gid faqat unga biriktirilgan tashriflarni (narxsiz), chiptani va o‘sha mehmon bilan yozishmani ko‘radi. Parol yo‘q — har kim o‘z emailiga kelgan havola bilan kiradi.
- Har bir bronga gid biriktiriladi, gidga email boradi.
- Sotuv kanallari: OCTO orqali ulangan hamkorlar, har biri qancha sotgani va har bir taklifni hamkorlarga ochish/yopish.

## 21.0 da yangi: sayohat yordamchisi va ishonchli sharhlar

- Sayohat yordamchisi: «Samarqand va Buxoroda 3 kun, bolalar bilan» — kunma-kun reja: obidalar, haqiqiy takliflar, shaharlar orasidagi yo‘l va maslahatlar. AI’siz ham 10 tilda ishlaydi.
- Sharhlar: mezbon, narx va «tavsifga mos» bo‘yicha alohida baho, 4 tagacha rasm, AI qisqacha mazmuni, istalgan tilga tarjima.
- Mezbon sharhlarga «Xabarlar» bo‘limidan ochiq javob beradi.

## 20.0 da yangi: chatda rasm, video va joylashuv

- Ikkala tomon ham bir yo‘la 6 tagacha rasm yoki video yuboradi (izoh bilan, u ham tarjima qilinadi); yuborishdan oldin ko‘rib chiqish va yuklanish chizig‘i bor.
- «Joylashuvni yuborish»: telefonning hozirgi joyi yoki xaritada bosilgan nuqta, izoh bilan; qabul qiluvchi xaritani va Google, Yandex, 2GIS tugmalarini ko‘radi.
- Rasm va videolardagi yashirin GPS ma’lumoti saqlashdan oldin o‘chiriladi; fayllar faqat o‘z suhbatiga tegishli.

## 19.0 da yangi: har kim o‘z tilida chat

- Sayyoh mezbon, gid yoki tur firmaga profil, taklif yoki reklamadan yozadi: ism, email va xabar yetarli.
- Har kim o‘z tilida o‘qiydi va yozadi: xabar o‘quvchi tiliga tarjima qilinadi, asl matn bir bosishda; istalgan xabarni 10 tilning istalganiga o‘girish mumkin.
- Tayyor iboralar («Narxi qancha?», «Shu kuni bo‘shman» va boshqalar) AI’siz ham 10 tilda aniq.
- Xabarlar sahifani yangilamay keladi, «Ko‘rildi» belgisi bor; o‘qilmasa emailga xabar boradi.
- Telefon, havola va karta raqami yashiriladi; mezbon sayyoh emailini ko‘rmaydi; suhbatni yopish mumkin.

## 18.0 da yangi: xaritalar, profillar, gidlar va pullik reklama

- **Xarita:** har bir obida, mezbon, gid, tur firma va taklif xaritada; Google, Yandex va 2GIS orqali yo‘nalish. Xarita rasmlari serverimiz orqali keladi — begona xizmat kim qayerni ko‘rayotganini bilmaydi. Uy manzili bron qilgunga qadar faqat ~1 km hudud bo‘lib ko‘rinadi.
- **Profil:** rasmlar, tajriba yillari, xizmatlar va narxlar, tillar, obidalar, manzil, reyting. Gid va tur firma — yangi faoliyat turlari; litsenziyani ma’muriyat tekshiradi.
- **«Bu yerda kim olib boradi»:** obida sahifasida va «Gidlar» katalogida; sayyoh platforma orqali yozadi, javob emailiga keladi.
- **Reklama:** 14 kun bepul, so‘ng 1 hafta 39 000, 1 oy 119 000, 3 oy 299 000, 1 yil 990 000 so‘m. O‘zi yangilanmaydi; tugashidan 3 kun oldin eslatma keladi.
- **Statistika:** mezbon o‘z profilini necha kishi ko‘rgani, bog‘langani va xizmatdan foydalanganini ko‘radi; ma’muriyatda Profillar, Reklama va Meros bo‘limlari.

## 13.0 da yangi: kirish va ro‘yxatdan o‘tish

- **Avval passkey**: brauzer saqlangan passkeyni email maydonining o‘zida taklif qiladi. Parol yo‘q.
- **Emailga 6 xonali kod**: istalgan qurilmadan kirish. Kod bir marta, 10 daqiqa va 5 urinish uchun.
- **Qisqa ro‘yxatdan o‘tish**: ism, faoliyat turi va email. Keyin kabinetda himoya ro‘yxati: passkey, emailni kod bilan tasdiqlash, zaxira havola.

## 12.0 da

- **Sovg‘a sertifikati**: tajribani sovg‘a qilish (`/?gift=1`). Chop etiladigan sovg‘a kartasi emailga keladi, kod bir yoki bir necha bronni to‘liq yoki qisman to‘laydi.
- **Telegramda bron yangiliklari**: mehmon bitta tugma bilan bron haqidagi xabarlarni Telegramda o‘z tilida oladi.
- **Hudud hisoboti**: `/panel` da har bir viloyat uchun chop etiladigan bitta sahifa: qidiruv, javobsiz talab, takliflar, bronlar va daromad.
- **Bank orqali to‘lov**: mezbon hisob raqami va MFO ni kiritadi; ma’mur bankka CSV ro‘yxat yuklaydi va bir bosishda to‘langan deb belgilaydi.

## 11.0 da

- **Mavzu sahifalari**: “Ipak yo‘li hunarlari”, “O‘zbek dasturxoni”, “Qishloq hayoti”, “Farg‘ona vodiysi”, “Ikki soatgacha”. Har biri Google va ulashilgan havolalar uchun alohida sahifa.
- **Pullik reklama**: mezbon 99 000 so‘mga taklifini 7 kun qidiruv boshida ko‘rsatadi. Har doim “Reklama” belgisi bilan.
- **Do‘stga 10%, sizga 10%**: to‘lagan mehmon kod oladi; do‘sti 10% arzon bron qiladi, mehmon esa keyingi bron uchun 10% chegirma oladi.
- **Guruh va alohida tashrif**: mehmon narx so‘raydi, mezbon kabinetda vaqt va bitta narx yozadi, mehmon shu narxda bron qiladi va to‘laganda bron o‘zi tasdiqlanadi.

## 10.0 da

- **Qidiruv va ulashilgan havolalar**: har bir taklif sahifasida sarlavha, tavsif, rasm, narx va baho Google va Telegram, WhatsApp, Instagram uchun, 10 tilda. Sayt xaritasi (sitemap).
- **Promo kodlar**: mehmonxona, gid, bloger va kampaniyalar uchun. Chegirmani platforma o‘z ulushidan to‘laydi: mezbon daromadi o‘zgarmaydi.
- **To‘lanmagan bronni qaytarish**: joy hali bo‘sh bo‘lsa, mehmonga bir marta xat.
- **Tashrifdan keyin**: baho so‘rash va yaqin atrofdagi yana uchta taklif.
- **Darhol tasdiqlash**: mezbon xohlasa, to‘langan bron o‘zi tasdiqlanadi.

## 9.0 da

- **Sotuv hamkorlari (OCTO standarti)**: turoperator, mehmonxona va bron saytlari o‘z kaliti bilan sotadi.
- **Qo‘shimcha xizmatlar**: transfer, tushlik, buyumni qadoqlash, suratlar.
- **O‘z saytingizga bron oynasi**.

## 8.0 da

- **Hammasi jonli**: bo‘sh joy, taklif, bron, talab paneli va ta’sir sahifasi ochiq ekranda o‘zi yangilanadi. Oqimda shaxsiy ma’lumot yo‘q.
- **Tezkor qidiruv**: har bir harfdan keyin natija, 10 tilda; tur va hudud bo‘yicha son, tezkor kunlar, narx chegarasi. Kun band bo‘lsa, yaqin bo‘sh kunlar taklif qilinadi.
- **Eng yaqin bo‘sh vaqt**: har bir kartada vaqt, qolgan joy va o‘sha vaqtdagi narx.
- **Moslashuvchan narx**: dam olish kuni, oxirgi daqiqa va guruh narxi. Saqlashdan oldin natija ko‘rinadi. Narx oshsa, mehmon qayta rozilik beradi.
- **Kutish ro‘yxati**: joy ochilsa, mehmonga bir marta xat boradi. Mezbon necha kishi kutayotganini ko‘radi va bir bosishda joy ochadi.
- **Mezbon kuni**: yaqin tashriflar, qolgan vaqt, bronlarni saralash va qidirish.

## 7.0 da

- **Niyat xati** (`/hamkor`): usta, mehmonxona yoki hamkor xatni o‘qib, narx va rozi bo‘ladigan komissiyasi bilan imzolaydi. Ma’mur qo‘ng‘iroq qilib tasdiqlaydi, faqat tasdiqlangani sanaladi.
- **Jonli sahna** (`/stage`): sayyoh, usta va ochiq natija bitta ekranda, haqiqatan bog‘langan. O‘zbekcha yoki inglizcha, taqdimot pulti bilan, faqat namoyishda.
- **Ochiq namoyish**: `render.yaml` namuna ma’lumotli saytni internetga qo‘yadi. Haqiqiy to‘lov kaliti bilan ishlamaydi.

## 6.0 da

- **Click** to‘lovi: Octo va Payme yoniga uchinchi tizim, pul qaytarish bilan.
- **Sayohat uchun bitta to‘lov**: bir mezbon qabul qila olmasa, faqat uning puli qaytadi.
- **Manzil va telefon**: faqat tasdiqlangan mehmonga, xarita bilan.
- **Email**: chek, tasdiq, eslatma, bronni topish, kirish havolasi.
- **O‘z valyutasida narx**: Markaziy bank kursi bo‘yicha, to‘lov so‘mda.
- **`/impact`**: sayyoh pulining qanchasi mahalliy oilalarga yetgani ochiq.
- **Investor ko‘rsatkichlari**: `/admin` da, faqat haqiqiy to‘lovlardan.
- **`npm run doctor`** va [ishga tushirish qo‘llanmasi](LAUNCH.md).

## 5.0 da

- **PostgreSQL**: pul va joyni himoya qiladigan qoidalar bazaning o‘zida ham tekshiriladi.
- **Haqiqiy to‘lov**: Octo (Visa, Mastercard, Uzcard, Humo) va Payme, pul qaytarish, obuna, o‘tkazmalar hisobi.
- **Sayohat rejasi**: faqat haqiqatan bo‘sh joylardan yo‘nalish tuzadi, hammasini birga band qiladi yoki hech birini.
- **Passkey**: kabinetga barmoq izi, yuz yoki PIN bilan kiriladi, parol yo‘q.
- **Ma’muriyat** (`/admin`): mezbonni tekshirish, shikoyatlar, qaytarishlar, o‘tkazmalar, o‘chirib bo‘lmaydigan jurnal.
- **Ishonch**: mezbon sahifasi, javob vaqti, “Tekshirilgan” belgisi. Mezbon 24 soatda javob bermasa, pul o‘zi qaytadi.

**Tariflar**: Bepul (12% komissiya, 3 taklif, kuniga 15 AI xabar), Pro (149 000 so‘m, 8%, 100), Business (490 000 so‘m, 6%, 300). Narxlar taxminiy: `src/domain/plans.mjs` da o‘zgaradi.

![Bosh sahifa](screenshots/home.png)

## Ishga tushirish

[Node.js 24+](https://nodejs.org) va [PostgreSQL](https://www.postgresql.org/download/) o‘rnatilgan bo‘lishi kerak (18 da sinalgan).

```powershell
npm install
```

```powershell
npm run db:local
```

```powershell
npm start
```

`npm run db:local` loyiha uchun alohida baza ochadi: o‘z papkasi, porti va tasodifiy parollari bor, boshqa bazalaringizga tegmaydi.

| Sahifa | Kim uchun |
|---|---|
| http://localhost:4321 | Turist |
| http://localhost:4321/mezbon | Mahalliy biznes |
| http://localhost:4321/panel | Turizm qo‘mitasi, hokimlik |
| http://localhost:4321/qr | Mehmonxona |
| http://localhost:4321/admin | Ma’muriyat (`.env` da `ADMIN_KEY` kerak) |

**Taqdimot uchun**: `npm run demo` bir oylik namuna faoliyat bilan alohida bazada, 4322-portda ochiladi va barcha havolalarni ko‘rsatadi.

Testlar: `npm test`. Zaxira: `npm run backup -- --verify`.

## To‘lovni ulash

1. Octo yoki Payme bilan savdogar shartnomasi tuzing va kalitlarni oling.
2. Sayt `https://` manzilda ishlashi kerak (`compose.yaml` sertifikatni o‘zi oladi).
3. `.env` ga `OCTO_SHOP_ID` va `OCTO_SECRET` yoki `PAYME_MERCHANT_ID` va `PAYME_KEY` yozing. Payme kabinetida manzil: `https://domeningiz/pay/payme`, hisob maydoni: `order_id`.
4. Sinov to‘lovi o‘zi o‘chadi.

Karta ma’lumoti bu serverga kelmaydi. Server hech kimga pul yubormaydi: mezbonlarga o‘tkazma bankda qilinadi va `/admin` da yoziladi.

Barcha sozlamalar: [.env.example](../.env.example). Xavfsizlik: [SECURITY.md](../SECURITY.md).

## 3 daqiqalik demo

`npm run demo` ni ishga tushiring va chiqqan havolalardan foydalaning.

1. Sayohatchi sahifasida **Sayohat rejasi**: “5 kun, 2 kishi, Samarqand va Buxoro, oshpazlik” deb yozing. Yo‘nalish chiqadi, hammasini band qiling.
2. Bitta bronni oching, sinov to‘lovini bosing. Ustada bron chiqadi va ovoz eshitiladi. Usta qabul qiladi, mehmonda QR chipta paydo bo‘ladi.
3. Boshqa bronni bekor qiling: pul qaytgani ko‘rinadi.
4. Kabinetda mikrofonni bosib yangi taklif yarating (mikrofon ishlamasa: **Namuna matn**), 10 tilni ko‘rsating, **E’lon qilish**.
5. **AI yordamchi**da “narxni 180 ming qil” deng va tasdiqlang. **Daromad** va **Bozor tahlili**ni ko‘rsating.
6. `/admin` da mezbonni tekshiring, shikoyat va jurnalni ko‘rsating.
7. `/panel`: talab bor, taklif yo‘q hududlar.

Demo oldidan Claude kaliti bilan vaqtni o‘lchang. “60 soniya”ni faqat o‘lchagandan keyin ayting.

## Tashqi dunyodan nima kerak

- **To‘lov shartnomasi**: Octo va Payme ularning hujjatlari bo‘yicha yozilgan va mahalliy sinov serverida tekshirilgan, haqiqiy xizmatda hali emas. Click ham shunday. Shartnoma, kalitlar va ularning qabul sinovi kerak.
- **Docker va Caddy** ishlab chiquvchi kompyuterida ishga tushirib ko‘rilmagan, GitHub CI konteynerni ishga tushiradi.
- **Claude** haqiqiy API bilan hali sinalmagan. Kalitsiz yordamchi va sayohat rejasi faqat tayyor iboralarni tushunadi.
- **Push, email va Telegram** sinov jo‘natuvchi bilan tekshirilgan. HTTPS va bot tokeni kerak.
- **Rasmlar** avtomatik naqsh, haqiqiysini mezbon yuklaydi.
- **Nutqni tanish** brauzerniki (Chrome, internet kerak). Ovoz brauzer ishlab chiqaruvchisiga yuboriladi.
- **Tarjimalar**ni til egalari tekshirmagan.
- **“Tekshirilgan” belgisi va gid sertifikati** ma’mur hujjatni haqiqatan ko‘rishiga bog‘liq, reyestr bilan aloqa yo‘q.
- **Tunash** broni yo‘q. **GetYourGuide, Viator, Klook** ulanmagan, faqat `/feeds/products.json` bor.
- **Qonun**: shartnoma, soliq, fiskal chek va shaxsiy ma’lumotni O‘zbekistonda saqlash bo‘yicha yurist maslahati kerak.
