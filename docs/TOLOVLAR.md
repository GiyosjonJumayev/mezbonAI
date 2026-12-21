# To‘lovlarni ulash: to‘liq yo‘riqnoma

Holat: 2026-yil dekabr. Sayohatchi har doim to‘lov kompaniyasining o‘z sahifasida to‘laydi: karta ma’lumoti bizning serverga umuman kelmaydi. Shuning uchun saytga PCI DSS sertifikati kerak emas.

## 1. Qaysi usul nima beradi

| Usul | Qaysi kartalar | Kim uchun | Tizimda | Hujjatga mosligi |
|---|---|---|---|---|
| **Octo** | Visa, Mastercard, Uzcard, Humo | Xorijlik va mahalliy | Ulangan | Octo sayti avtomatik o‘qishni to‘sadi. Shartnoma tuzganda Octo bergan hujjat bilan bir marta solishtiring |
| **Uzum Checkout** (Uzum Bank) | Visa, Mastercard, Uzcard, Humo | Xorijlik va mahalliy | **Yangi ulandi** | Rasmiy spetsifikatsiya 1.10.3 asosida ([developer.uzumbank.uz](https://developer.uzumbank.uz/en/checkout/)) |
| **Click** | Uzcard, Humo | Mahalliy | Ulangan | Rasmiy hujjat bilan tekshirildi: imzo formulasi, Prepare/Complete, qaytarish ([docs.click.uz](https://docs.click.uz/en/shop-api/requests)) |
| **Payme** | Uzcard, Humo | Mahalliy | Ulangan | Rasmiy hujjat bilan tekshirildi: 6 ta metod, havola formati, sinov muhiti ([developer.help.paycom.uz](https://developer.help.paycom.uz/)) |

**Xorijlik sayyoh uchun eng muhimi:** Octo yoki Uzum’dan kamida bittasi. Click va Payme o‘z hujjatlarida faqat Uzcard va Humo kartalarini aytadi, ya’ni chet el kartasi bilan ishlamaydi. Sayt buni sayyohga ochiq aytadi: xorijlik tilda karta usuli birinchi turadi, Click va Payme ostida esa «Faqat O‘zbekiston kartalari» yozuvi chiqadi.

**Tavsiya etilgan to‘plam:** Uzum yoki Octo (Visa va Mastercard uchun) + Click + Payme (mahalliy mehmonlar uchun). Ikkala karta shlyuzini birdan ulash shart emas. Bittasi ishlamay qolsa, ikkinchisi zaxira bo‘ladi.

### UnionPay, Apple Pay, Google Pay, Alipay, WeChat Pay

O‘zbekistonda bularni onlayn qabul qiladigan, ochiq texnik hujjati bor mahalliy kompaniyani topa olmadim. Uzum va Click hujjatlarida ular yo‘q, Octo hujjatini esa o‘qib bo‘lmadi.

- Octo va Uzum menejeridan so‘rang: «UnionPay, Apple Pay, Google Pay qabul qila olasizmi?» Xitoylik sayyohlar uchun UnionPay va Alipay ayniqsa muhim.
- Ha desa, odatda ularning to‘lov sahifasida qo‘shimcha tugma paydo bo‘ladi va bizning kodda deyarli o‘zgarish kerak bo‘lmaydi. Hujjatini bersa, men qo‘shib beraman.
- Tasdiqlanmagan usulni saytda ko‘rsatmang: sayyoh tanlaydi-yu, to‘lay olmaydi.

## 2. Hamma uchun umumiy shartlar

Har bir to‘lov kompaniyasi bularni so‘raydi. Avval shularni tayyorlang.

1. **Yuridik shaxs (MChJ).** Payme o‘z hujjatida aytadi: kassa bilan faqat yuridik shaxslar ishlaydi. Qadamlar: `investor/subsidiya/Kompaniya-ochish.md`.
2. **Bank hisobvarag‘i** kompaniya nomida.
3. **Sayt o‘z domeningizda, HTTPS bilan.** Tizim `PUBLIC_URL` `https://` bilan boshlanmasa, haqiqiy to‘lovni yoqmaydi (`docs/LAUNCH.md`).
4. **Saytdagi hujjatlar**, ular tayyor: ommaviy oferta va shartlar (`/?sahifa=terms`), maxfiylik (`/?sahifa=privacy`), qaytarish kafolati (`/?sahifa=guarantee`). Yuridik ma’lumotlarni `.env` ga yozing: `LEGAL_NAME`, `LEGAL_ADDRESS`, `LEGAL_INN`, `SUPPORT_EMAIL`, `SUPPORT_PHONE`. Yurist ko‘rib chiqqach `LEGAL_REVIEWED=1`.
5. **Narx so‘mda.** Tizim shunday ishlaydi; dollar va boshqa valyutalar faqat taxminiy ko‘rsatiladi.
6. **Fiskal chek** (onlayn kassa). Qonun bo‘yicha har bir to‘lovga elektron chek kerak.
   - Xizmatingizning **MXIK (IKPU) kodini** va **o‘lchov birligi kodini** [tasnif.soliq.uz](https://tasnif.soliq.uz/) dan toping. Turistik xizmat uchun to‘g‘ri kodni buxgalter tanlaydi.
   - `.env` ga yozing: `FISCAL_INN` (STIR), `FISCAL_SPIC` (17 xonali MXIK), `FISCAL_PACKAGE` (o‘lchov kodi), `FISCAL_VAT` (QQS foizi, to‘lamasangiz 0).
   - Tizim bu ma’lumotni Payme, Octo va Uzum’ga har bir to‘lov bilan yuboradi.

## 3. Har bir kompaniya: qadamma-qadam

### Uzum Checkout (Visa, Mastercard, Uzcard, Humo)

1. **Ariza:** [merchants.uzumbank.uz](https://merchants.uzumbank.uz/ru/) dagi forma, telefon +998 78 777 07 99 yoki Telegram @uzumbank_business. «Saytda onlayn to‘lov, Uzum Checkout API» deb aniq ayting.
2. **Hujjatlar** (Uzum sahifasidagi ro‘yxat):
   - rekvizitlar: STIR, hisob raqam, bank MFO;
   - davlat ro‘yxatidan o‘tganlik guvohnomasi;
   - direktor pasporti;
   - direktorni tayinlash buyrug‘i;
   - logotip (JPG yoki PNG);
   - mobil raqam.
3. **Ulanish bepul**, komissiyani shartnomada kelishasiz.
4. **Uzum beradi:** Terminal ID, API Key va **API manzili** (avval sinov uchun). Ochiq hujjatda server manzili yo‘q, uni Uzum beradi.
5. **Siz Uzum’ga berasiz:** xabar (callback) manzili `https://sizning-domen/pay/uzum`.
6. **Avtomatik chek:** menejerdan yoqishni so‘rang. Yoqilgach `UZUM_AUTO_FISCAL=1` va `FISCAL_*` ni yozing.
7. **`.env`:**
   ```
   UZUM_TERMINAL_ID=...
   UZUM_API_KEY=...
   UZUM_API_URL=https://...   (Uzum bergan sinov manzili)
   ```
8. **Sinov kartalari** (Uzum hujjatidan, 3-D Secure kodi 777777):
   - Humo: 9860 0901 0121 9724, muddati 10/26;
   - Uzcard: 8600 3129 2957 7175, muddati 09/26.

   Muddati o‘tgan bo‘lsa, yangisini Uzum’dan so‘rang.
9. Sinov o‘tgach, Uzum production kalitlari va manzilini beradi: `.env` dagi uchta qiymatni almashtiring.

**Tizim qanday himoyalaydi.** Uzum xabari imzosiz keladi, shuning uchun unga ishonilmaydi: xabar kelganda server to‘lov holatini Uzum’dan o‘zi so‘raydi va summa hamda buyurtma raqamini tekshiradi. Xabar umuman kelmasa ham, tizim har ikki daqiqada ochiq to‘lovlarni o‘zi tekshiradi. Qaytarish qisman ham bo‘ladi, har bir qaytarish bir xil kalit bilan yuboriladi: qayta urinishda pul ikki marta qaytmaydi.

### Octo (Visa, Mastercard, Uzcard, Humo)

1. **Ariza:** Octo bilan bog‘laning ([octo.uz](https://octo.uz)) va savdogar (merchant) shartnomasini so‘rang.
2. **Octo beradi:** `OCTO_SHOP_ID` va `OCTO_SECRET`. Sinov uchun `OCTO_TEST=1`.
3. **Xabar manzili** `https://sizning-domen/pay/octo` har bir to‘lov bilan avtomatik yuboriladi, kabinetda alohida yozish shart emas.
4. **Octo’dan so‘rang:**
   - API hujjatining amaldagi versiyasi: tizimdagi `prepare_payment`, `refund` va `payment_methods` ga mosligini tekshirish uchun;
   - UnionPay, Apple Pay va Google Pay ham bormi;
   - xorijiy kartalar qabul qilinadimi.
5. **Tekshirish:** `npm run doctor` Octo’ga kalit bilan so‘rov yuboradi. «Topilmadi» desa, kalit to‘g‘ri; «avtorizatsiya» desa, noto‘g‘ri.

### Click (Uzcard, Humo)

1. **Ariza:** Click Business (click.uz) orqali savdogar bo‘ling.
2. **Click beradi:** `service_id`, `merchant_id`, `merchant_user_id`, `secret_key`.
3. **Click kabinetida** Prepare va Complete manzili sifatida ikkalasiga ham `https://sizning-domen/pay/click` ni yozing.
4. **`.env`:** `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_MERCHANT_USER_ID`, `CLICK_SECRET`.
5. **Qaytarish** avtomatik, lekin Click qoidasi bilan:
   - faqat to‘lov qilingan oy ichida (o‘tgan oyniki faqat keyingi oyning 1-kuni);
   - faqat to‘liq summa.

   Boshqa holatda qaytarish `/admin` dagi «Qaytarishlar» ro‘yxatida turadi: Click kabinetida qiling va «Bajarildi» ni bosing.
6. Bitta sayohatdagi bir nechta bronni Click bilan birga to‘lab bo‘lmaydi (qisman qaytarish yo‘q). Har bir bron alohida to‘lanadi.

### Payme (Uzcard, Humo)

1. **Ariza:** Payme Business’da kompaniyani ro‘yxatdan o‘tkazing va **veb-kassa** yarating.
2. **Kassa sozlamasida:**
   - Endpoint URL: `https://sizning-domen/pay/payme`;
   - hisob (account) maydoni: `order_id`.
3. **Payme beradi:** Merchant ID, ishchi `key` va sinov uchun `TEST_KEY`.
4. **Sinov:** `.env` ga `PAYME_MERCHANT_ID=...`, `PAYME_KEY=<TEST_KEY>`, `PAYME_TEST=1` ni yozing. [test.paycom.uz](https://test.paycom.uz) dagi sinovlarni tartib bilan o‘tkazing. Payme quyidagi javoblarni kutadi, tizim ularni qaytaradi:
   - -32504: ruxsat yo‘q;
   - -31001: summa noto‘g‘ri;
   - -31050: buyurtma topilmadi;
   - -31008: amalni bajarib bo‘lmaydi.
5. **Ishga tushirish:** `PAYME_KEY` ni ishchi kalitga almashtiring va `PAYME_TEST` ni o‘chiring. Faqat Payme serverlaridan so‘rov qabul qilish uchun `PAYME_CHECK_IP=1` qo‘ying.
6. **Qaytarish** Payme kabinetida qilinadi. Payme `CancelTransaction` ni chaqiradi va tizim buni o‘zi qayd etadi.
7. Bitta sayohatni Payme bilan birga to‘lab bo‘lmaydi (Click kabi).

## 4. «100% ishlaydi» degani: ishga tushirishdan oldingi tekshiruv

Har bir ulangan kompaniya uchun quyidagilarni **haqiqiy kichik summa bilan** (masalan, 1 000 so‘m) bajaring.

- [ ] `.env` to‘ldirildi, `npm run doctor` xatosiz. U har bir kompaniyaning kalitini va xabar manzilini tekshiradi.
- [ ] Sinov taklifi yarating, narxi 1 000 so‘m.
- [ ] **To‘lov:** bron qiling → kompaniya sahifasida to‘lang → saytga qaytganda bron «To‘landi» bo‘ladi, mezbonga xabar keladi.
- [ ] **Chet el kartasi:** Visa yoki Mastercard bilan (xorijda chiqarilgan karta bo‘lsa yanada yaxshi). Bu faqat Octo yoki Uzum uchun.
- [ ] **Chek:** to‘lovdan keyin fiskal chek chiqdi, soliq.uz da ko‘rinadi.
- [ ] **Rad etish:** mezbon bronni rad etsin → pul kartaga qaytdi, `/admin` → «Qaytarishlar» bo‘sh.
- [ ] **Bekor qilish:** mehmon 24 soatdan oldin bekor qilsin → pul qaytdi.
- [ ] **Uzilish:** to‘lov sahifasini to‘lovdan keyin yopib qo‘ying (saytga qaytmang) → 2–3 daqiqada bron baribir «To‘landi» bo‘ladi.
- [ ] **Ikki marta bosish:** «To‘lash» tugmasini ikki marta bosing → bitta to‘lov yaratiladi.
- [ ] **Mezbonga pul:** tashrifdan keyin `/admin` → «To‘lovlar» da mezbon summasi ko‘rinadi. Bank o‘tkazmasidan keyin «O‘tkazildi» deb belgilang. Server o‘zi pul yubormaydi.
- [ ] **Telefonda:** shu sinovlarni telefondan ham bir marta qiling.

### Ishga tushgandan keyin har kuni

- `/admin` → «Qaytarishlar»: muammoli qaytarishlar shu yerda, sababi bilan.
- Server jurnalida `[uzum]`, `[octo]`, `[click]`, `[payme]` bilan boshlangan xatolar.
- Har oy to‘lov kompaniyasining hisobotini `/admin` dagi tushum bilan solishtiring.

## 5. Kim nima qiladi

| Ish | Kim |
|---|---|
| MChJ, bank hisobi, shartnomalar, kalitlarni olish | Siz |
| MXIK kodi va soliq rejimi | Buxgalter |
| Oferta va maxfiylik matnini tasdiqlash | Yurist |
| `.env` ga kalitlarni yozish, `npm run doctor` | Siz yoki dasturchi |
| UnionPay, Apple Pay va boshqalar uchun qo‘shimcha ulanish | Kompaniya hujjat bergach, dasturchi |
| Kod, himoya va avtomatik tekshiruvlar | Tayyor |
