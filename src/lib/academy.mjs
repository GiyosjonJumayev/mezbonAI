// The lessons of the host academy (Uzbek, like the rest of the cabinet). Practical advice in plain words, not a state
// certificate: the cabinet says so. `answer` is the index of the right option and never leaves the server.
export const LESSONS = [
  { id: "kutish", icon: "home", minutes: 4, title: "Mehmonni kutib olish", points: [
    "Tashrifdan bir kun oldin yozing: aniq manzil, qayerga mashina qo‘yish, kim kutib oladi.",
    "Belgilangan vaqtdan 10 daqiqa oldin tayyor bo‘ling: joy toza, asboblar joyida, suv va choy bor.",
    "Boshida uch narsani ayting: nima qilamiz, qancha davom etadi, hojatxona qayerda.",
    "Til bilmasangiz ham ko‘rsatib o‘rgating. Savol bo‘lsa, platformadagi tarjimali yozishmadan foydalaning.",
    "Suratga olishdan oldin so‘rang. Bolalarni ota-onasi ruxsatisiz suratga olmang."],
    quiz: [
      { q: "Mehmon kelishidan bir kun oldin nima qilasiz?", options: ["Hech narsa, manzil saytda bor", "Yo‘l, uchrashuv joyi va kim kutib olishini yozaman", "Qo‘shimcha to‘lov so‘rayman"], answer: 1 },
      { q: "Mehmon bilan umumiy tilingiz yo‘q. Nima qilasiz?", options: ["Ko‘rsatib o‘rgataman, savolga tarjimali yozishmani ishlataman", "Tashrifni bekor qilaman", "Baland ovozda o‘zbekcha gapiraman"], answer: 0 },
      { q: "Mehmonning bolasini suratga olmoqchisiz:", options: ["Olaveraman, esdalik bo‘ladi", "Bolaning o‘zidan so‘rayman", "Avval ota-onasidan ruxsat so‘rayman"], answer: 2 }] },
  { id: "gigiena", icon: "cooking", minutes: 5, title: "Ovqat va gigiena", points: [
    "Ovqat tayyorlashdan oldin va xom go‘shtga tekkandan keyin qo‘lni sovun bilan kamida 20 soniya yuving.",
    "Xom go‘sht va tayyor taom uchun alohida taxta va pichoq ishlating.",
    "Issiq taomni issiq, sovuq taomni sovuq holda bering. Tez buziladigan taomni xonada 2 soatdan ortiq qoldirmang, jazirama issiqda undan ham kam.",
    "Mehmonga yopiq idishdagi yoki qaynatilgan suv bering.",
    "Kasal bo‘lsangiz yoki ichingiz buzilgan bo‘lsa, ovqat tayyorlamang: boshqa kishini qo‘ying yoki mehmonga vaqtni ko‘chirishni taklif qiling."],
    quiz: [
      { q: "Go‘sht to‘g‘ragan pichoq bilan salat to‘g‘rash mumkinmi?", options: ["Mumkin, artib olsam bo‘ladi", "Yo‘q, alohida pichoq va taxta kerak", "Mumkin, agar go‘sht yangi bo‘lsa"], answer: 1 },
      { q: "Mehmonga qanday suv berasiz?", options: ["Yopiq idishdagi yoki qaynatilgan", "Ariqdan olingan tiniq suv", "Farqi yo‘q"], answer: 0 },
      { q: "Bugun ichingiz buzilgan, ertalab oshpazlik darsi bor:", options: ["Dori ichib, darsni o‘tkazaman", "Mehmonga aytmayman", "Boshqa oshpaz qo‘yaman yoki vaqtni ko‘chirishni taklif qilaman"], answer: 2 }] },
  { id: "xavfsizlik", icon: "shield", minutes: 5, title: "Ustaxona va uydagi xavfsizlik", points: [
    "Ishdan oldin xavfli joylarni ko‘rsating: tandir, xumdon, pichoq, dastgoh, zinapoya, it.",
    "Asbobni avval o‘zingiz ishlatib ko‘rsating. Bolalar o‘tkir asbob va olovga faqat kattalar yonida yaqinlashadi.",
    "Birinchi yordam qutisi va o‘t o‘chirgich ko‘rinadigan joyda tursin. Qayerdaligini yordamchingiz ham bilsin.",
    "Favqulodda raqamlar: 103 tez yordam, 101 yong‘in xavfsizligi, 102 ichki ishlar, 112 yagona raqam.",
    "Baxtsiz hodisada avval yordam bering va 103 ga qo‘ng‘iroq qiling, keyin platformaga yozing."],
    quiz: [
      { q: "Mehmon birinchi marta kulolchilik charxiga o‘tirdi:", options: ["Avval o‘zim ishlatib ko‘rsataman", "O‘zi o‘rgansin", "Faqat rasmga tushsin"], answer: 0 },
      { q: "Mehmon qattiq kuyib qoldi. Birinchi navbatda:", options: ["Platformaga shikoyat yozaman", "Yordam beraman va 103 ga qo‘ng‘iroq qilaman", "Mehmonxonasiga jo‘nataman"], answer: 1 },
      { q: "O‘t o‘chirgich qayerda turishi kerak?", options: ["Omborda, qulf ostida", "Mashinada", "Ko‘rinadigan va tez olinadigan joyda"], answer: 2 }] },
  { id: "ehtiyoj", icon: "heart", minutes: 4, title: "Turli mehmonlar, turli ehtiyojlar", points: [
    "Ovqatli tajribadan oldin so‘rang: allergiya bormi, nima yemaydi.",
    "«Halol», «vegetarian», «bolalar uchun» belgisini faqat har safar to‘g‘ri bo‘lsa qo‘ying.",
    "Vegetarian mehmonga go‘shtli osh ichidan go‘shtni olib berish yetarli emas: alohida tayyorlang.",
    "Nogironlik aravachasidagi mehmonga zina, eshik kengligi va hojatxona haqida oldindan rostini yozing.",
    "Din, siyosat va shaxsiy hayot haqida so‘roq qilmang. Mehmon o‘zi ochsa, hurmat bilan tinglang."],
    quiz: [
      { q: "Yong‘oqqa allergiyasi bor mehmon kelmoqda:", options: ["Yong‘oqni chetga olib qo‘yaman", "Taomni yong‘oqsiz, toza idishda tayyorlayman va tarkibini aytaman", "Ozgina bo‘lsa zarari yo‘q deyman"], answer: 1 },
      { q: "Uyingizga uch pog‘ona zina bor. Taklifda:", options: ["«Aravacha uchun mos» belgisini qo‘ymayman va zinani yozaman", "Belgini qo‘yaman, ko‘tarib o‘tamiz", "Hech narsa yozmayman"], answer: 0 },
      { q: "Vegetarian mehmonga osh:", options: ["Go‘shtini olib tashlab beraman", "Go‘sht yo‘q deb aytaman", "Go‘shtsiz, alohida qozonda tayyorlayman"], answer: 2 }] },
  { id: "halollik", icon: "wallet", minutes: 4, title: "Narx, bron va halollik", points: [
    "Mehmon ko‘rgan narx yakuniy narx. Joyida qo‘shimcha pul so‘ramang; qo‘shimcha xizmatni taklifda oldindan belgilang.",
    "To‘lov platforma orqali o‘tadi. Kartaga yoki chet elga pul o‘tkazishni so‘ramang: mehmonning ham, sizning ham himoyangiz yo‘qoladi.",
    "Bronga 24 soat ichida javob bering. Kechiksangiz, bron rad etiladi va pul qaytadi.",
    "Qabul qila olmasangiz, oldindan ayting va boshqa vaqt taklif qiling.",
    "Buyum sotmoqchi bo‘lsangiz, narxini ayting, lekin sotib olishga undamang."],
    quiz: [
      { q: "Tashrif oxirida mehmondan «material uchun» yana 50 000 so‘m so‘rash:", options: ["Mumkin, kichik pul", "Mumkin emas: narx oldindan yozilgan bo‘lishi kerak", "Faqat xorijlikdan mumkin"], answer: 1 },
      { q: "Mehmon kartangizga to‘lashni taklif qildi:", options: ["Rad etaman: to‘lov platformada qoladi", "Roziman, komissiya tejaladi", "Yarmini kartaga olaman"], answer: 0 },
      { q: "Ertangi bronni qabul qila olmaysiz:", options: ["Mehmon kelganda tushuntiraman", "Telefonni o‘chiraman", "Darhol yozib, boshqa vaqt taklif qilaman"], answer: 2 }] },
  { id: "royxat", icon: "passport", minutes: 4, title: "Xorijlik mehmon va shaxsiy ma’lumot", points: [
    "Uyingizda tunaydigan xorijlik mehmonni kelgan paytida E-mehmon tizimida ro‘yxatga oling (PF-255-son farmon, 2026-yil 1-dekabr). Aniq tartib: emehmon.uz va lex.uz.",
    "Pasport ma’lumotini kabinetdagi «Ro‘yxat» bo‘limidan oling. Pasportni suratga olib telefoningizda saqlamang.",
    "Mehmon ma’lumotini boshqa odamga, guruhga yoki ijtimoiy tarmoqqa bermang.",
    "Pasportni garovga olmang: ma’lumotni yozib, darhol qaytaring.",
    "Ro‘yxatga olgach, «Ro‘yxatga oldim» belgisini qo‘ying: shunda eslatmalar to‘xtaydi."],
    quiz: [
      { q: "Xorijlik mehmon uyingizda tunaydi. Qachon ro‘yxatga olasiz?", options: ["Ketayotganda", "Kelgan paytida", "Bir haftadan keyin"], answer: 1 },
      { q: "Mehmon pasportini:", options: ["Ketguncha o‘zimda saqlayman", "Suratga olib guruhga tashlayman", "Ma’lumotni yozib, darhol qaytaraman"], answer: 2 },
      { q: "Qo‘shningiz mehmonning telefonini so‘radi:", options: ["Bermayman", "Beraman, tanish odam", "Pulga beraman"], answer: 0 }] },
];
export const lessonOf = (id) => LESSONS.find((l) => l.id === id) ?? null;
