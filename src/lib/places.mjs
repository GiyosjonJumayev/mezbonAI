// Places to visit across Uzbekistan: what each one is, where it is, and a photo from Wikimedia Commons.
// Texts are written by hand in Uzbek, English and Russian; the other languages are translated by AI once and kept.
// Coordinates were checked against OpenStreetMap. Dates are rounded where sources differ.
// `photo` is a file on Wikimedia Commons (shown with its author and licence); `site` links to a 3D model with an audio tour.

import { P } from "./places/p.mjs";
import toshkent from "./places/toshkent.mjs";
import samarqand from "./places/samarqand.mjs";
import buxoro from "./places/buxoro.mjs";
import xorazm from "./places/xorazm.mjs";
import qoraqalpogiston from "./places/qoraqalpogiston.mjs";
import navoiy from "./places/navoiy.mjs";
import qashqadaryo from "./places/qashqadaryo.mjs";
import surxondaryo from "./places/surxondaryo.mjs";
import fargona from "./places/fargona.mjs";
import andijon from "./places/andijon.mjs";
import namangan from "./places/namangan.mjs";
import jizzax from "./places/jizzax.mjs";
import sirdaryo from "./places/sirdaryo.mjs";
const REGION_ORDER = ["toshkent", "samarqand", "buxoro", "xorazm", "qoraqalpogiston", "navoiy", "qashqadaryo", "surxondaryo", "fargona", "andijon", "namangan", "jizzax", "sirdaryo"];

/** Kinds of place, in the order the filter shows them. */
export const PLACE_KINDS = ["architecture", "religious", "museum", "ancient", "bazaar", "nature", "leisure", "resort", "craft", "modern"];


const CORE = [
  // ---- Tashkent and around ----
  P("hazratiimom", "toshkent", "religious", [41.33731, 69.24008], "Barakhan_Madrasah_Tashkent.jpg", { years: ["XVI asr", "16th century", "XVI век"] },
    ["Hazrati Imom majmuasi", "Toshkent", "Eski shahar markazidagi diniy majmua: Baroqxon madrasasi, Hazrati Imom jome masjidi va Qaffol Shoshiy maqbarasi. Muyi Muborak kutubxonasida VII asrga oid Usmon Qur’oni saqlanadi, u dunyodagi eng qadimgi Qur’on qo‘lyozmalaridan biri hisoblanadi.", "Zarqaynar ko‘chasi, Olmazor tumani, Toshkent"],
    ["Hazrati Imam Complex", "Tashkent", "The religious heart of the old city: the Barakhan Madrasa, the Hazrati Imam Friday Mosque and the mausoleum of Kaffal Shashi. The Muyi Muborak library keeps the Uthman Quran, a 7th-century manuscript counted among the oldest Qurans in the world.", "Zarqaynar Street, Olmazor district, Tashkent"],
    ["Комплекс Хазрати Имам", "Ташкент", "Духовный центр старого города: медресе Барак-хана, пятничная мечеть Хазрати Имам и мавзолей Каффаля Шаши. В библиотеке Муйи Мубарак хранится Коран Усмана — рукопись VII века, одна из древнейших в мире.", "улица Заркайнар, Алмазарский район, Ташкент"]),
  P("chorsu", "toshkent", "bazaar", [41.32623, 69.23686], "Chorsu_Market_general_view.jpg", {},
    ["Chorsu bozori", "Toshkent", "Toshkentning eng mashhur bozori katta moviy gumbaz ostida joylashgan. Bu yerda ziravorlar, quruq mevalar, non, choynak-piyola va mahalliy hunarmandlar buyumlari sotiladi. Ertalab bozor eng jonli bo‘ladi.", "Beruniy ko‘chasi, Shayxontohur tumani, Toshkent"],
    ["Chorsu Bazaar", "Tashkent", "Tashkent's best-known market sits under a great blue dome. Spices, dried fruit, bread, teapots and local crafts are sold here, and it is liveliest in the morning.", "Beruniy Street, Shaykhantahur district, Tashkent"],
    ["Базар Чорсу", "Ташкент", "Самый известный базар Ташкента под большим синим куполом. Здесь продают специи, сухофрукты, лепёшки, посуду и изделия местных мастеров. Живее всего он утром.", "улица Беруни, Шайхантахурский район, Ташкент"]),
  P("kokaldosh", "toshkent", "religious", [41.32343, 69.23601], "Kukeldash_Madrasah_inner_yard.jpg", { years: ["1570-yillar", "1570s", "1570-е годы"] },
    ["Ko‘kaldosh madrasasi", "Toshkent", "XVI asrda qurilgan, Toshkentdagi eng katta saqlanib qolgan madrasalardan biri. Chorsu bozori yonidagi tepalikda turadi; peshtoqi va hovlisi eski shahar ko‘rinishini yaxshi saqlagan.", "Navoiy ko‘chasi, 46, Shayxontohur tumani, Toshkent"],
    ["Kukeldash Madrasa", "Tashkent", "Built in the 16th century, one of the largest madrasas left in Tashkent. It stands on a rise beside Chorsu Bazaar, with a tall portal and a quiet inner courtyard.", "46 Navoi Street, Shaykhantahur district, Tashkent"],
    ["Медресе Кукельдаш", "Ташкент", "Построено в XVI веке, одно из крупнейших сохранившихся медресе Ташкента. Стоит на возвышении рядом с базаром Чорсу; высокий портал и тихий внутренний двор.", "улица Навои, 46, Шайхантахурский район, Ташкент"]),
  P("temuriylar", "toshkent", "museum", [41.31361, 69.27889], "Amir_Timur_Museum,_Taskhent_(Темурийлар_тарихи_давлат_музейи,_Тошкент,_Государственный_музей_истории_Тимуридов).jpg", { years: "1996" },
    ["Temuriylar tarixi davlat muzeyi", "Toshkent", "Moviy gumbazli bino Amir Temur va temuriylar davri tarixiga bag‘ishlangan. Ichida qo‘lyozmalar, qurollar, kiyimlar va ulkan devoriy suratlar bor. Amir Temur xiyobonidan bir necha qadam narida.", "Amir Temur xiyoboni yonida, Toshkent"],
    ["Amir Timur Museum", "Tashkent", "A blue-domed building about Amir Timur and the Timurid age, with manuscripts, weapons, costumes and great wall paintings inside. A few steps from Amir Timur Square.", "By Amir Timur Square, Tashkent"],
    ["Государственный музей истории Темуридов", "Ташкент", "Здание с синим куполом посвящено Амиру Темуру и эпохе Темуридов: рукописи, оружие, одежда и большие росписи. В нескольких шагах от сквера Амира Темура.", "у сквера Амира Темура, Ташкент"]),
  P("tarixmuzeyi", "toshkent", "museum", [41.31152, 69.26933], "History_Museum_(8145371419).jpg", {},
    ["O‘zbekiston tarixi davlat muzeyi", "Toshkent", "Mamlakatdagi eng katta tarix muzeyi: tosh davridan bugungacha. Fayoztepadan topilgan Budda haykali, qadimiy tangalar va So‘g‘d buyumlari eng ko‘p ko‘riladigan eksponatlardir.", "Sharof Rashidov ko‘chasi, 3, Toshkent"],
    ["State Museum of History of Uzbekistan", "Tashkent", "The country's largest history museum, from the Stone Age to today. The Buddha group from Fayaz Tepe, ancient coins and Sogdian finds are among the most visited pieces.", "3 Sharof Rashidov Street, Tashkent"],
    ["Государственный музей истории Узбекистана", "Ташкент", "Крупнейший исторический музей страны: от каменного века до наших дней. Самые посещаемые экспонаты — скульптура Будды из Фаёз-тепа, древние монеты и согдийские находки.", "улица Шарафа Рашидова, 3, Ташкент"]),
  P("amaliysanat", "toshkent", "museum", [41.30102, 69.25959], "Tashkent_museum_of_applied_arts.jpg", { years: ["XIX asr oxiri", "late 19th century", "конец XIX века"] },
    ["Amaliy san’at muzeyi", "Toshkent", "Rus diplomati Polovsovning uyi, uni o‘zbek ustalari ganch, yog‘och o‘ymakorligi va naqshlar bilan bezagan. Ichida suzana, kulolchilik, zargarlik va do‘ppilar to‘plami bor. Binoning o‘zi asosiy eksponat.", "Rakatboshi ko‘chasi, 15, Yakkasaroy tumani, Toshkent"],
    ["Museum of Applied Arts", "Tashkent", "The house of the Russian diplomat Polovtsov, decorated by Uzbek masters with carved plaster, carved wood and painted ceilings. Inside are suzani, ceramics, jewellery and skullcaps; the building itself is the main exhibit.", "15 Rakatboshi Street, Yakkasaray district, Tashkent"],
    ["Музей прикладного искусства", "Ташкент", "Дом русского дипломата Половцова, украшенный узбекскими мастерами резным ганчем, резьбой по дереву и росписью. Внутри — сюзане, керамика, украшения и тюбетейки. Главный экспонат — само здание.", "улица Ракатбоши, 15, Яккасарайский район, Ташкент"]),
  P("teleminora", "toshkent", "modern", [41.34559, 69.28475], "Toshkent_teleminorasi.jpg", { years: "1985" },
    ["Toshkent teleminorasi", "Toshkent", "Balandligi 375 metr bo‘lgan Markaziy Osiyodagi eng baland inshoot. Taxminan 100 metr balandlikdagi kuzatuv maydonidan butun shahar ko‘rinadi, yuqorida aylanadigan restoran bor.", "Amir Temur ko‘chasi, 109, Yunusobod tumani, Toshkent"],
    ["Tashkent Tower", "Tashkent", "At 375 metres, the tallest structure in Central Asia. The viewing deck at about 100 metres looks over the whole city, and there is a revolving restaurant higher up.", "109 Amir Timur Street, Yunusabad district, Tashkent"],
    ["Ташкентская телебашня", "Ташкент", "Высота 375 метров — самое высокое сооружение Центральной Азии. С обзорной площадки примерно на 100 метрах видно весь город, выше есть вращающийся ресторан.", "улица Амира Темура, 109, Юнусабадский район, Ташкент"]),
  P("chorvoq", "toshkent", "resort", [41.64, 70.03], "Lac_Tcharvak.jpg", {},
    ["Chorvoq suv ombori", "Bo‘stonliq", "Toshkentdan taxminan 80 km uzoqlikda, tog‘lar orasidagi moviy ko‘l. Yozda cho‘milish, qayiqda sayr va dam olish maskanlari; atrofda Chimyon va Ugom tog‘lari.", "Bo‘stonliq tumani, Toshkent viloyati"],
    ["Charvak Reservoir", "Bostanlyk", "A blue lake among mountains about 80 km from Tashkent. In summer: swimming, boat trips and resorts, with the Chimgan and Ugam ranges all around.", "Bostanlyk district, Tashkent Region"],
    ["Чарвакское водохранилище", "Бостанлык", "Голубое озеро среди гор примерно в 80 км от Ташкента. Летом — купание, прогулки на лодке и зоны отдыха; вокруг хребты Чимган и Угам.", "Бостанлыкский район, Ташкентская область"]),
  P("chimyon", "toshkent", "resort", [41.55947, 70.0154], "Chimgan_ski.JPG", {},
    ["Chimyon tog‘lari", "Bo‘stonliq", "Toshkent aholisining sevimli tog‘ maskani. Qishda chang‘i va kanat yo‘li, yozda piyoda sayohat, otda sayr va toza havo. Eng baland cho‘qqi Katta Chimyon taxminan 3300 metr.", "Bo‘stonliq tumani, Toshkent viloyati"],
    ["Chimgan Mountains", "Bostanlyk", "Tashkent's favourite mountain escape: skiing and a chairlift in winter, hiking, horse riding and fresh air in summer. Big Chimgan, the highest peak, is about 3,300 metres.", "Bostanlyk district, Tashkent Region"],
    ["Горы Чимган", "Бостанлык", "Любимое горное место ташкентцев: зимой лыжи и канатная дорога, летом походы, конные прогулки и чистый воздух. Высшая точка — Большой Чимган, около 3300 метров.", "Бостанлыкский район, Ташкентская область"]),
  P("ugomchotqol", "toshkent", "nature", [41.66031, 70.08463], "Ugam_Range.jpg", {},
    ["Ugom-Chotqol milliy bog‘i", "Bo‘stonliq", "G‘arbiy Tyan-Shan tog‘laridagi katta qo‘riqlanadigan hudud: archazorlar, sharsharalar, tog‘ daryolari va qoyalardagi qadimiy suratlar. Piyoda yo‘llar uchun eng yaxshi payt bahor va kuz.", "Bo‘stonliq tumani, Toshkent viloyati"],
    ["Ugam-Chatkal National Park", "Bostanlyk", "A large protected area in the western Tian Shan: juniper woods, waterfalls, mountain rivers and ancient rock drawings. Spring and autumn are best for the trails.", "Bostanlyk district, Tashkent Region"],
    ["Угам-Чаткальский национальный парк", "Бостанлык", "Большая заповедная территория в Западном Тянь-Шане: арчовые леса, водопады, горные реки и древние наскальные рисунки. Лучшее время для троп — весна и осень.", "Бостанлыкский район, Ташкентская область"]),

  // ---- Samarkand ----
  P("registon", "samarqand", "architecture", [39.65472, 66.97556], "RegistanSquare_Samarkand.jpg", { site: "registon", years: "1417–1660" },
    ["Registon maydoni", "Samarqand", "Uchta madrasa o‘ralgan maydon: Ulug‘bek (1417–1420), Sherdor (1619–1636) va Tillakori (1646–1660). Kechqurun yorug‘lik ko‘rsatuvi bo‘ladi. Samarqandning ramzi va YUNESKO merosi.", "Registon ko‘chasi, Samarqand"],
    ["Registan Square", "Samarkand", "A square framed by three madrasas: Ulugh Beg (1417–1420), Sher-Dor (1619–1636) and Tilya-Kori (1646–1660). There is a light show in the evening. The symbol of Samarkand and a UNESCO site.", "Registan Street, Samarkand"],
    ["Площадь Регистан", "Самарканд", "Площадь в окружении трёх медресе: Улугбека (1417–1420), Шердор (1619–1636) и Тилля-Кари (1646–1660). Вечером проходит световое шоу. Символ Самарканда и объект ЮНЕСКО.", "улица Регистан, Самарканд"]),
  P("guramir", "samarqand", "religious", [39.64833, 66.96889], "ShrineofAmirTimur.jpg", { site: "guramir", years: "1403–1404" },
    ["Go‘ri Amir maqbarasi", "Samarqand", "Amir Temur, uning o‘g‘illari va nabirasi Ulug‘bek dafn etilgan maqbara. Qovurg‘ali moviy gumbazi va oltin bezakli ichki zali temuriylar me’morchiligining eng go‘zal namunalaridan.", "Registondan taxminan 900 m janubi-g‘arbda, Samarqand"],
    ["Gur-e-Amir", "Samarkand", "The tomb of Amir Timur, his sons and his grandson Ulugh Beg. Its ribbed blue dome and gilded hall are among the finest Timurid work.", "About 900 m south-west of Registan, Samarkand"],
    ["Мавзолей Гур-Эмир", "Самарканд", "Усыпальница Амира Темура, его сыновей и внука Улугбека. Рёбристый синий купол и позолоченный зал — среди лучших образцов тимуридской архитектуры.", "примерно в 900 м к юго-западу от Регистана, Самарканд"]),
  P("bibixonim", "samarqand", "religious", [39.66056, 66.97917], "Мечеть_Биби_Ханум._Самарканд.jpg", { site: "bibixonim", years: "1399–1404" },
    ["Bibixonim masjidi", "Samarqand", "Amir Temur Hindiston yurishidan so‘ng qurdirgan ulkan jome masjidi. O‘z davrida islom olamidagi eng katta masjidlardan biri edi. Hovlisida marmardan ishlangan katta Qur’on lavhi turadi.", "Islom Karimov ko‘chasi, Siyob bozori yonida, Samarqand"],
    ["Bibi-Khanym Mosque", "Samarkand", "The great Friday mosque Amir Timur built after his campaign in India, in its day one of the largest mosques in the Islamic world. A huge marble Quran stand sits in its courtyard.", "Islam Karimov Street, by Siyob Bazaar, Samarkand"],
    ["Мечеть Биби-Ханым", "Самарканд", "Огромная соборная мечеть, построенная Амиром Темуром после индийского похода; в своё время одна из крупнейших в исламском мире. Во дворе стоит большая мраморная подставка для Корана.", "улица Ислама Каримова, у базара Сиаб, Самарканд"]),
  P("shohizinda", "samarqand", "religious", [39.66248, 66.98781], "Shah-i-Zinda,_Samarkand_(Shohi-Zinda_majmuasi,_Samarqand,_Шахи_Зинда).jpg", { years: ["XI–XIX asr", "11th–19th century", "XI–XIX века"] },
    ["Shohi Zinda", "Samarqand", "Tor ko‘cha bo‘ylab tizilgan maqbaralar: har biri o‘ziga xos moviy va feruza koshinlar bilan bezatilgan. An’anaga ko‘ra, bu yerda Payg‘ambarning amakivachchasi Qusam ibn Abbos dafn etilgan. Ziyorat joyi, kiyimga e’tibor bering.", "Shohizinda ko‘chasi, Samarqand"],
    ["Shah-i-Zinda", "Samarkand", "A narrow lane of mausoleums, each covered in its own blue and turquoise tile. Tradition holds that Qusam ibn Abbas, a cousin of the Prophet, is buried here. It is a place of pilgrimage, so dress modestly.", "Shohizinda Street, Samarkand"],
    ["Шахи-Зинда", "Самарканд", "Узкая улица мавзолеев, каждый в своей синей и бирюзовой облицовке. По преданию, здесь похоронен Кусам ибн Аббас, двоюродный брат Пророка. Место паломничества — одевайтесь скромно.", "улица Шахизинда, Самарканд"]),
  P("ulugbekrasadxona", "samarqand", "museum", [39.67523, 67.00554], "Ulugh_Beg's_Astronomic_Observatory.jpg", { years: ["1420-yillar", "1420s", "1420-е годы"] },
    ["Ulug‘bek rasadxonasi", "Samarqand", "Mirzo Ulug‘bek qurdirgan rasadxonadan katta sekstantning yer ostidagi qismi saqlanib qolgan. Bu yerda 1000 dan ortiq yulduzning jadvali tuzilgan. Yonida kichik muzey bor.", "Toshkent yo‘li bo‘yida, shahar shimoli-sharqida, Samarqand"],
    ["Ulugh Beg Observatory", "Samarkand", "What remains of Ulugh Beg's observatory is the underground arc of its great sextant. A catalogue of more than 1,000 stars was made here. A small museum stands beside it.", "On the Tashkent road, north-east of the centre, Samarkand"],
    ["Обсерватория Улугбека", "Самарканд", "От обсерватории Улугбека сохранилась подземная часть большого секстанта. Здесь был составлен каталог более чем 1000 звёзд. Рядом небольшой музей.", "у Ташкентской дороги, северо-восток города, Самарканд"]),
  P("afrosiyob", "samarqand", "ancient", [39.66941, 66.99334], "Afrasiyab_ruins_in_Samarkand.jpg", { years: ["mil. avv. VII asr – XIII asr", "7th century BC – 13th century", "VII век до н. э. – XIII век"] },
    ["Afrosiyob va uning muzeyi", "Samarqand", "Mo‘g‘ullar 1220-yilda vayron qilgunga qadar qadimiy Samarqand shu tepaliklarda bo‘lgan. Muzeyda VII asrga oid «Elchilar» devoriy surati saqlanadi: So‘g‘d shohi Varxumon huzuriga kelgan elchilar.", "Islom Karimov ko‘chasi, Samarqand"],
    ["Afrasiyab and its museum", "Samarkand", "Ancient Samarkand stood on these hills until the Mongols destroyed it in 1220. The museum keeps the 7th-century Ambassadors' Painting, showing envoys at the court of the Sogdian king Varkhuman.", "Islam Karimov Street, Samarkand"],
    ["Афрасиаб и его музей", "Самарканд", "Древний Самарканд стоял на этих холмах, пока его не разрушили монголы в 1220 году. В музее хранится «Роспись послов» VII века — посольства при дворе согдийского царя Вархумана.", "улица Ислама Каримова, Самарканд"]),
  P("siyob", "samarqand", "bazaar", [39.66135, 66.98109], "Siyob_bozori_(Siyab_bazaar).jpg", {},
    ["Siyob bozori", "Samarqand", "Samarqandning asosiy bozori, Bibixonim masjidi yonida. Mashhur Samarqand noni, holva, quruq meva, yong‘oq va ziravorlarni shu yerdan oling.", "Islom Karimov ko‘chasi, Samarqand"],
    ["Siyob Bazaar", "Samarkand", "Samarkand's main market, next to the Bibi-Khanym Mosque. The place for the famous Samarkand bread, halva, dried fruit, nuts and spices.", "Islam Karimov Street, Samarkand"],
    ["Базар Сиаб", "Самарканд", "Главный базар Самарканда рядом с мечетью Биби-Ханым. Здесь берут знаменитую самаркандскую лепёшку, халву, сухофрукты, орехи и специи.", "улица Ислама Каримова, Самарканд"]),
  P("hazratixizr", "samarqand", "religious", [39.66342, 66.98332], "Hazrati_Xizr_masjidi.jpg", { years: ["1854 (qayta qurilgan)", "1854 (rebuilt)", "1854 (перестроена)"] },
    ["Hazrati Xizr masjidi", "Samarqand", "Afrosiyob tepaligidagi masjid, ayvonining bo‘yalgan shiftlari bilan mashhur. Ichida O‘zbekistonning birinchi Prezidenti Islom Karimov maqbarasi bor. Ayvondan Bibixonim va Siyob bozori yaxshi ko‘rinadi.", "Islom Karimov ko‘chasi, Samarqand"],
    ["Hazrat Khizr Mosque", "Samarkand", "A mosque on the edge of the Afrasiyab hill, known for the painted ceilings of its porch. The mausoleum of Islam Karimov, Uzbekistan's first President, is here. The porch looks over Bibi-Khanym and Siyob Bazaar.", "Islam Karimov Street, Samarkand"],
    ["Мечеть Хазрет-Хызр", "Самарканд", "Мечеть на краю холма Афрасиаб, известная расписными потолками айвана. Здесь мавзолей первого Президента Узбекистана Ислама Каримова. С айвана видны Биби-Ханым и базар Сиаб.", "улица Ислама Каримова, Самарканд"]),
  P("doniyor", "samarqand", "religious", [39.6734, 66.99456], "Mausoleum_Khoja_Daniyar_5221.JPG", {},
    ["Xo‘ja Doniyor maqbarasi", "Samarqand", "Siyob daryosi bo‘yidagi uzun maqbara, an’anaga ko‘ra Doniyor payg‘ambarga bog‘lanadi. Qabr taxminan 18 metr uzunlikda. Musulmonlar, yahudiylar va nasroniylar birdek ziyorat qiladi; pastda shifobaxsh deb hisoblangan buloq bor.", "Obi Rahmat mahallasi, Samarqand"],
    ["Tomb of Daniel", "Samarkand", "A long mausoleum by the Siyob river, linked by tradition to the prophet Daniel; the tomb is about 18 metres long. Muslims, Jews and Christians all come here, and a spring below is believed to heal.", "Obi Rahmat neighbourhood, Samarkand"],
    ["Мавзолей Ходжа Даниёр", "Самарканд", "Длинный мавзолей у реки Сиаб, по преданию связанный с пророком Даниилом; гробница длиной около 18 метров. Его посещают мусульмане, иудеи и христиане; внизу источник, который считают целебным.", "махалля Оби Рахмат, Самарканд"]),

  // ---- Bukhara ----
  P("kalon", "buxoro", "architecture", [39.77583, 64.41417], "Kalyan_Minaret,_Bukhara_(Минарет_Калян_в_Бухаре,_Minorai_Kalon).jpg", { site: "kalon", years: "1127" },
    ["Kalon minorasi va Poyi Kalon", "Buxoro", "1127-yilda qurilgan, qariyb 46 metrlik minora. Yonida Kalon masjidi va Mir Arab madrasasi bilan birga Poyi Kalon majmuasini tashkil qiladi. Kechqurun yoritilganda ayniqsa chiroyli.", "Poyi Kalon, Buxoro tarixiy markazi"],
    ["Kalyan Minaret and Po-i-Kalyan", "Bukhara", "A minaret about 46 metres tall, built in 1127. With the Kalyan Mosque and the Mir-i-Arab Madrasa it forms the Po-i-Kalyan ensemble, especially beautiful when lit at night.", "Po-i-Kalyan, historic centre of Bukhara"],
    ["Минарет Калян и Пои-Калян", "Бухара", "Минарет высотой около 46 метров, построенный в 1127 году. Вместе с мечетью Калян и медресе Мири-Араб образует ансамбль Пои-Калян, особенно красивый вечером в подсветке.", "Пои-Калян, исторический центр Бухары"]),
  P("somoniylar", "buxoro", "religious", [39.77694, 64.40056], "UZ_Bukhara_Samanid-mausoleum.jpg", { site: "somoniylar", years: "892–943" },
    ["Somoniylar maqbarasi", "Buxoro", "Markaziy Osiyodagi eng qadimgi saqlanib qolgan islomiy binolardan biri. G‘ishtlar shunday terilganki, kun davomida soyalar naqshni o‘zgartiradi. Somoniylar bog‘ida joylashgan.", "Somoniylar bog‘i, Buxoro"],
    ["Samanid Mausoleum", "Bukhara", "One of the oldest Islamic buildings left in Central Asia. Its bricks are laid so that the pattern changes with the shadows through the day. It stands in Samanid Park.", "Samanid Park, Bukhara"],
    ["Мавзолей Саманидов", "Бухара", "Одно из древнейших сохранившихся исламских зданий Центральной Азии. Кирпич уложен так, что узор меняется вместе с тенями в течение дня. Стоит в парке Саманидов.", "парк Саманидов, Бухара"]),
  P("chorminor", "buxoro", "architecture", [39.77483, 64.42738], "Chor_Minor_mosque_(Чор-Минор,_Бухара).jpg", { site: "chorminor", years: "1807" },
    ["Chor Minor", "Buxoro", "To‘rtta feruza gumbazli minorali kichik darvozaxona, 1807-yilda boy savdogar Xalif Niyozqul qurdirgan. Har bir minoraning bezagi boshqacha. Tor ko‘chalar orasida joylashgan.", "Chor Minor ko‘chasi, 90, Buxoro"],
    ["Chor Minor", "Bukhara", "A small gatehouse with four turquoise-domed towers, built in 1807 by the rich merchant Khalif Niyazkul. Each tower is decorated differently. It hides among narrow lanes.", "90 Chor Minor Street, Bukhara"],
    ["Чор-Минор", "Бухара", "Небольшие ворота с четырьмя башнями под бирюзовыми куполами, построенные в 1807 году богатым купцом Халифом Ниязкулом. Каждая башня украшена по-своему. Прячется среди узких улочек.", "улица Чор-Минор, 90, Бухара"]),
  P("ark", "buxoro", "architecture", [39.77789, 64.41109], "Ark_of_Bukhara_2023.9.jpg", { years: ["V asr – XX asr", "5th–20th century", "V–XX века"] },
    ["Ark qal’asi", "Buxoro", "Buxoro amirlarining qal’asi, 1920-yilgacha shahar hokimiyati shu yerda edi. Baland devorlar ichida taxt zali, masjid va bir nechta muzey bor. Kirish Registon maydoni tomondan.", "Registon maydoni, Buxoro"],
    ["Ark of Bukhara", "Bukhara", "The fortress of the emirs of Bukhara, the seat of power until 1920. Inside its high walls are a throne hall, a mosque and several museums. The entrance faces Registan Square.", "Registan Square, Bukhara"],
    ["Крепость Арк", "Бухара", "Крепость бухарских эмиров, где до 1920 года находилась власть. За высокими стенами — тронный зал, мечеть и несколько музеев. Вход со стороны площади Регистан.", "площадь Регистан, Бухара"]),
  P("labihovuz", "buxoro", "architecture", [39.77239, 64.42079], "Nadir_Divan-Beghi_Madrassah.JPG", { years: ["1620-yillar", "1620s", "1620-е годы"] },
    ["Labi Hovuz", "Buxoro", "Qadimgi tut daraxtlari soyasidagi hovuz atrofidagi majmua: Ko‘kaldosh va Nodir Devonbegi madrasalari hamda xonaqohi. Kechqurun choyxonalari bilan eski shaharning eng jonli joyi.", "Bahouddin Naqshband ko‘chasi, Buxoro"],
    ["Lyab-i Hauz", "Bukhara", "An ensemble round a pool in the shade of old mulberry trees: the Kukeldash and Nadir Divan-Begi madrasas and a khanaka. With its teahouses it is the liveliest corner of the old town in the evening.", "Bahouddin Naqshband Street, Bukhara"],
    ["Ляби-Хауз", "Бухара", "Ансамбль вокруг пруда в тени старых шелковиц: медресе Кукельдаш и Надир Диван-беги и ханака. С чайханами — самое оживлённое место старого города по вечерам.", "улица Бахауддина Накшбанда, Бухара"]),
  P("bolohovuz", "buxoro", "religious", [39.7776, 64.4074], "La_mosquée_Bolo-Khaouz_(Boukhara,_Ouzbékistan)_(5684790316).jpg", { years: "1712" },
    ["Bolo Hovuz masjidi", "Buxoro", "Arkning ro‘parasidagi masjid, ingichka yog‘och ustunli baland ayvoni bilan mashhur. Ustunlar oldidagi hovuzda aks etadi. Amirlar juma namozini shu yerda o‘qigan.", "Ark qal’asining ro‘parasi, Buxoro"],
    ["Bolo Hauz Mosque", "Bukhara", "The mosque facing the Ark, known for its tall porch on slender carved wooden columns that are mirrored in the pool in front. The emirs came here for Friday prayers.", "Opposite the Ark, Bukhara"],
    ["Мечеть Боло-Хауз", "Бухара", "Мечеть напротив Арка, известная высоким айваном на тонких резных деревянных колоннах, которые отражаются в пруду. Сюда эмиры приходили на пятничную молитву.", "напротив Арка, Бухара"]),
  P("chashmaayub", "buxoro", "religious", [39.77806, 64.40222], "Chashma-Ayub_Mausoleum.jpg", { years: ["XII–XVI asr", "12th–16th century", "XII–XVI века"] },
    ["Chashmai Ayub", "Buxoro", "Buloq ustiga qurilgan, konussimon gumbazli maqbara. Rivoyatga ko‘ra, Ayub payg‘ambar shu yerda hassasini yerga urganida buloq otilib chiqqan. Ichida suv muzeyi bor.", "Somoniylar bog‘i yonida, Buxoro"],
    ["Chashma-Ayub", "Bukhara", "A mausoleum with a conical dome built over a spring. Legend says the spring burst out where the prophet Job struck the ground with his staff. Inside is a small museum of water.", "Next to Samanid Park, Bukhara"],
    ["Чашма-Аюб", "Бухара", "Мавзолей с коническим куполом над источником. По легенде, родник забил там, где пророк Аюб ударил посохом о землю. Внутри небольшой музей воды.", "рядом с парком Саманидов, Бухара"]),
  P("magokiattori", "buxoro", "religious", [39.7732, 64.41836], "Magʻoki_attori_masjidi_(Мечеть_Магоки-Аттари,_Бухара,_Magok-i-Attari_Mosque).jpg", { years: ["XII asr", "12th century", "XII век"] },
    ["Mag‘oki Attori masjidi", "Buxoro", "Hozirgi ko‘cha sathidan pastda turgan qadimiy masjid: asrlar davomida atrofidagi yer ko‘tarilgan. XII asrga oid janubiy peshtoqi juda nozik g‘isht naqshlari bilan bezatilgan. Ichida gilam muzeyi.", "Gavkushon ko‘chasi, Buxoro"],
    ["Magok-i-Attari Mosque", "Bukhara", "An old mosque standing below today's street level, as the ground rose around it over the centuries. Its 12th-century south portal has very fine brick and carved decoration. Inside is a carpet museum.", "Gavkushon Street, Bukhara"],
    ["Мечеть Магоки-Аттари", "Бухара", "Древняя мечеть ниже уровня нынешней улицы: за века земля вокруг поднялась. Южный портал XII века украшен тончайшим кирпичным и резным декором. Внутри музей ковров.", "улица Гавкушон, Бухара"]),
  P("sitoraimohixosa", "buxoro", "architecture", [39.81, 64.4385], "Harem_of_Sitorai_Mokhi-Khosa_Palace_01.jpg", { years: "1912–1918" },
    ["Sitorai Mohi Xosa saroyi", "Buxoro", "So‘nggi Buxoro amirining yozgi saroyi: Yevropa va o‘zbek uslublari aralashgan. Oq zalning ganch bezaklari, haram hovuzi va tovuslar yuradigan bog‘ mashhur.", "Buxoro shahridan taxminan 4 km shimolda"],
    ["Sitorai Mohi-Hosa Palace", "Bukhara", "The summer palace of the last emir of Bukhara, mixing European and Uzbek styles. Known for the carved plaster of its White Hall, the harem pool and a garden where peacocks walk.", "About 4 km north of Bukhara"],
    ["Дворец Ситораи Мохи-Хоса", "Бухара", "Летний дворец последнего бухарского эмира, где смешаны европейский и узбекский стили. Известен резным ганчем Белого зала, прудом гарема и садом с павлинами.", "примерно в 4 км к северу от Бухары"]),
  P("chorbakr", "buxoro", "religious", [39.76679, 64.33531], "Чор-Бакр.jpg", { years: ["XVI asr", "16th century", "XVI век"] },
    ["Chor Bakr majmuasi", "Buxoro tumani", "Shahar chetidagi «o‘liklar shahri»: masjid, xonaqoh, madrasa va oilaviy maqbaralar hovlilari. Juybor shayxlari sulolasi bilan bog‘liq. Sokin, kam odamli joy.", "Chorbakr qishlog‘i, Buxoro tumani"],
    ["Chor-Bakr", "Bukhara district", "A 'city of the dead' just outside Bukhara: a mosque, khanaka, madrasa and courtyards of family tombs, linked to the Juybari sheikhs. Quiet and rarely crowded.", "Chorbakr village, Bukhara district"],
    ["Чор-Бакр", "Бухарский район", "«Город мёртвых» за Бухарой: мечеть, ханака, медресе и дворики семейных усыпальниц, связанные с шейхами Джуйбари. Тихое и малолюдное место.", "кишлак Чорбакр, Бухарский район"]),

  // ---- Navoi ----
  P("rabotimalik", "navoiy", "ancient", [40.12308, 65.14818], "Rabat-i_Malik_caravanserai_2_(cropped_and_retouched).jpg", { years: ["XI asr", "11th century", "XI век"] },
    ["Raboti Malik", "Navoiy", "Buyuk Ipak yo‘lidagi karvonsaroy: XI asrga oid ulkan peshtoq saqlanib qolgan. Yo‘lning narigi tomonida karvonlarni suv bilan ta’minlagan gumbazli sardoba bor.", "M37 yo‘li, Malik qishlog‘i, Navoiy viloyati"],
    ["Rabati Malik", "Navoi", "A Silk Road caravanserai whose great 11th-century portal still stands. Across the road is a domed sardoba, the cistern that gave caravans water.", "M37 road, Malik village, Navoi Region"],
    ["Работи-Малик", "Навои", "Караван-сарай Великого шёлкового пути, от которого сохранился огромный портал XI века. Через дорогу — купольная сардоба, водохранилище для караванов.", "трасса М37, посёлок Малик, Навоийская область"]),
  P("nurota", "navoiy", "religious", [40.565, 65.685], "Ancient_irrigation_system_in_Nurata.jpg", {},
    ["Nurota: Chashma va qal’a", "Nurota", "Muqaddas Chashma bulog‘i, uning baliqlari bilan hovuz va Juma masjidi. Tepada Iskandar Zulqarnaynga nisbat beriladigan qadimiy qal’a qoldiqlari. Tog‘ etagidagi kichik shahar.", "Nurota shahri, Navoiy viloyati"],
    ["Nurata: the spring and the fortress", "Nurata", "The holy Chashma spring with its pool of fish and a Friday mosque. Above it are the ruins of an ancient fortress attributed to Alexander the Great. A small town at the foot of the mountains.", "Nurata town, Navoi Region"],
    ["Нурата: источник и крепость", "Нурата", "Священный источник Чашма с прудом, полным рыбы, и пятничная мечеть. Над ними — руины древней крепости, которую связывают с Александром Македонским. Небольшой город у подножия гор.", "город Нурата, Навоийская область"]),
  P("sarmishsoy", "navoiy", "ancient", [40.31107, 65.63979], "Sarmishsoy_rasmlari_366.jpg", {},
    ["Sarmishsoy petrogliflari", "Navoiy", "Tog‘ darasidagi qoyalarga o‘yilgan minglab qadimiy suratlar: hayvonlar, ovchilar va ramzlar. Eng qadimgilari bir necha ming yillik. Yaxshi poyabzal va suv oling.", "Nurota tumani, Navoiy shahridan taxminan 40 km"],
    ["Sarmishsay petroglyphs", "Navoi", "Thousands of ancient drawings cut into the rocks of a mountain gorge: animals, hunters and signs, the oldest several thousand years old. Bring good shoes and water.", "Nurata district, about 40 km from Navoi"],
    ["Петроглифы Сармышсая", "Навои", "Тысячи древних рисунков на скалах горного ущелья: животные, охотники и знаки; самым древним несколько тысяч лет. Возьмите удобную обувь и воду.", "Нуратинский район, примерно в 40 км от Навои"]),
  P("aydarkol", "navoiy", "nature", [40.91667, 66.8], "Aydar_Lake.jpg", {},
    ["Aydarko‘l", "Navoiy va Jizzax", "Qizilqum cho‘lidagi katta ko‘l. Atrofidagi o‘tovli lagerlarda tunab, tuyada sayr qilish, ko‘lda cho‘milish va cho‘l yulduzlarini ko‘rish mumkin.", "Nurota tumani, Navoiy viloyati"],
    ["Aydar Lake", "Navoi and Jizzakh", "A large lake in the Kyzylkum desert. Stay in a yurt camp nearby, ride a camel, swim in the lake and watch the desert stars.", "Nurata district, Navoi Region"],
    ["Озеро Айдаркуль", "Навои и Джизак", "Большое озеро в пустыне Кызылкум. Ночёвка в юртовом лагере, прогулка на верблюде, купание и звёздное небо пустыни.", "Нуратинский район, Навоийская область"]),

  // ---- Khorezm ----
  P("ichonqala", "xorazm", "architecture", [41.37833, 60.36389], "Islam_Khodja_Madrasa_01.jpg", { years: ["XVII–XX asr", "17th–20th century", "XVII–XX века"] },
    ["Ichon qal’a", "Xiva", "Devor bilan o‘ralgan ichki shahar: madrasalar, masjidlar, saroylar va minoralar bir-biriga yaqin. Islomxo‘ja minorasi — Xivadagi eng balandi. 1990-yilda YUNESKO ro‘yxatiga kiritilgan; yayov aylanib chiqiladi.", "Ichon qal’a, Xiva"],
    ["Itchan Kala", "Khiva", "The walled inner town, packed with madrasas, mosques, palaces and minarets; the Islam Khoja minaret is the tallest in Khiva. A UNESCO site since 1990, best explored on foot.", "Itchan Kala, Khiva"],
    ["Ичан-Кала", "Хива", "Окружённый стеной внутренний город: медресе, мечети, дворцы и минареты стоят тесно друг к другу; минарет Ислам-Ходжа — самый высокий в Хиве. Объект ЮНЕСКО с 1990 года, обходится пешком.", "Ичан-Кала, Хива"]),
  P("kaltaminor", "xorazm", "architecture", [41.37835, 60.35798], "Kalta_Minor_01.jpg", { site: "kaltaminor", years: "1851–1855" },
    ["Kalta minor", "Xiva", "Butunlay feruza va moviy koshin bilan qoplangan keng, kalta minora. U eng baland minora bo‘lishi kerak edi, ammo Muhammad Aminxon vafotidan keyin qurilish to‘xtagan.", "Polvon Qori ko‘chasi, Ichon qal’a, Xiva"],
    ["Kalta Minor", "Khiva", "A wide, short minaret covered all over in turquoise and blue tile. It was meant to be the tallest minaret of all, but work stopped after Muhammad Amin Khan died.", "Palvon Kari Street, Itchan Kala, Khiva"],
    ["Кальта-Минор", "Хива", "Широкий невысокий минарет, целиком покрытый бирюзовыми и синими изразцами. Он должен был стать самым высоким, но после смерти Мухаммад Амин-хана стройку остановили.", "улица Палван-Кари, Ичан-Кала, Хива"]),
  P("konyaark", "xorazm", "architecture", [41.37888, 60.35822], "Konya_Ark_towers_(Цитадель_Куня-Арк,_Koʻhna_ark),_Itchan_Kala,_Khiva.jpg", { years: ["XVII–XIX asr", "17th–19th century", "XVII–XIX века"] },
    ["Ko‘hna Ark", "Xiva", "Xiva xonlarining qal’asi: qabulxona, masjid, zarbxona va haram. Oq Shixboboy minorasidan butun Ichon qal’aning ko‘rinishi ochiladi, ayniqsa quyosh botganda.", "Ichon qal’a, g‘arbiy darvoza yonida, Xiva"],
    ["Kunya-Ark", "Khiva", "The citadel of the khans of Khiva: a reception hall, mosque, mint and harem. The Ak Sheikh Bobo watchtower gives a view over all of Itchan Kala, best at sunset.", "Itchan Kala, by the west gate, Khiva"],
    ["Куня-Арк", "Хива", "Цитадель хивинских ханов: приёмный зал, мечеть, монетный двор и гарем. С бастиона Ак-Шейх-Бобо открывается вид на всю Ичан-Калу, лучше всего на закате.", "Ичан-Кала, у западных ворот, Хива"]),
  P("jumamasjid", "xorazm", "religious", [41.37751, 60.35994], "Juma_Mosque_20140927_Uzbekistan_0284_Khiva_(15638472913).jpg", { years: ["X–XVIII asr", "10th–18th century", "X–XVIII века"] },
    ["Juma masjidi", "Xiva", "Gumbazsiz, peshtoqsiz masjid: tom 200 dan ortiq o‘yma yog‘och ustunlarga tayanadi. Ba’zi ustunlar ming yilga yaqin qadimiy. Ichkari tepadagi tuynuklardan tushadigan yorug‘lik bilan sokin.", "Ichon qal’a, Xiva"],
    ["Juma Mosque", "Khiva", "A mosque with no dome or portal: its roof rests on more than 200 carved wooden columns, some nearly a thousand years old. Light falls quietly through openings in the roof.", "Itchan Kala, Khiva"],
    ["Джума-мечеть", "Хива", "Мечеть без купола и портала: крыша держится на более чем 200 резных деревянных колоннах, некоторым почти тысяча лет. Свет тихо падает через проёмы в кровле.", "Ичан-Кала, Хива"]),
  P("toshhovli", "xorazm", "architecture", [41.37821, 60.36163], "Room_in_Tach_Khaouli.jpg", { years: "1830–1838" },
    ["Tosh hovli saroyi", "Xiva", "Olloqulixon saroyi: 150 dan ortiq xona, uchta hovli. Haram hovlisining ayvonlari moviy-oq majolika koshinlar va bo‘yalgan shiftlar bilan bezatilgan.", "Ichon qal’a, sharqiy darvoza yonida, Xiva"],
    ["Tash Hauli Palace", "Khiva", "The palace of Allakuli Khan, with more than 150 rooms round three courtyards. The porches of the harem court are covered in blue-and-white majolica tile and painted ceilings.", "Itchan Kala, by the east gate, Khiva"],
    ["Дворец Таш-Хаули", "Хива", "Дворец Аллакули-хана: более 150 комнат вокруг трёх дворов. Айваны гаремного двора покрыты сине-белой майоликой и расписными потолками.", "Ичан-Кала, у восточных ворот, Хива"]),
  P("pahlavonmahmud", "xorazm", "religious", [41.37698, 60.35936], "Le_mausolée_Pakhlavan_Makhmoud_(Khiva,_Ouzbékistan)_(5597527446).jpg", { years: ["XIV–XIX asr", "14th–19th century", "XIV–XIX века"] },
    ["Pahlavon Mahmud maqbarasi", "Xiva", "Xivaning homiysi hisoblangan shoir, kurashchi va mo‘ynado‘z Pahlavon Mahmud maqbarasi. Feruza gumbazi shaharning eng chiroylisi; ichki xonalari koshin bilan to‘liq qoplangan.", "Pahlavon Mahmud ko‘chasi, Ichon qal’a, Xiva"],
    ["Pahlavon Mahmud Mausoleum", "Khiva", "The tomb of Pahlavon Mahmud, poet, wrestler and furrier, the patron saint of Khiva. Its turquoise dome is the finest in the town, and the inner rooms are covered entirely in tile.", "Pahlavon Mahmud Street, Itchan Kala, Khiva"],
    ["Мавзолей Пахлавана Махмуда", "Хива", "Усыпальница Пахлавана Махмуда — поэта, борца и скорняка, покровителя Хивы. Его бирюзовый купол — самый красивый в городе, внутренние помещения целиком в изразцах.", "улица Пахлавана Махмуда, Ичан-Кала, Хива"]),

  // ---- Karakalpakstan ----
  P("savitskiy", "qoraqalpogiston", "museum", [42.46545, 59.61308], "The_Karakalpakstan_State_Museum_of_Art_named_after_I.V._Savitsky.jpg", { years: "1966" },
    ["Savitskiy nomidagi san’at muzeyi", "Nukus", "Igor Savitskiy to‘plagan, sovet davrida taqiqlangan rus avangard rassomlari asarlari dunyodagi eng katta to‘plamlaridan biri. Qoraqalpoq zargarlik va kiyimlari ham bor.", "Ipak yo‘li ko‘chasi, Nukus"],
    ["Savitsky Museum of Art", "Nukus", "One of the world's largest collections of Russian avant-garde art banned in Soviet times, gathered by Igor Savitsky, alongside Karakalpak jewellery and costume.", "Ipak Yuli Street, Nukus"],
    ["Музей искусств имени Савицкого", "Нукус", "Одно из крупнейших в мире собраний запрещённого в советское время русского авангарда, собранное Игорем Савицким, а также каракалпакские украшения и костюмы.", "улица Ипак Йули, Нукус"]),
  P("moynoq", "qoraqalpogiston", "nature", [43.76667, 59.03333], "Moynaq.jpg", {},
    ["Mo‘ynoq: kemalar qabristoni", "Mo‘ynoq", "Bir paytlar Orol dengizi bo‘yidagi baliqchilar porti edi; dengiz chekingach, kemalar qum ustida qoldi. Kichik muzey Orol fojiasi haqida hikoya qiladi. Dengiz hozir 100 km dan ortiq uzoqda.", "Mo‘ynoq shahri, Qoraqalpog‘iston"],
    ["Moynaq ship graveyard", "Moynaq", "Once a fishing port on the Aral Sea; when the sea drew back, its ships were left on the sand. A small museum tells the story of the Aral disaster. The shore is now more than 100 km away.", "Moynaq town, Karakalpakstan"],
    ["Муйнак: кладбище кораблей", "Муйнак", "Когда-то рыбацкий порт на Аральском море; когда море отступило, корабли остались на песке. Небольшой музей рассказывает о трагедии Арала. Берег теперь дальше 100 км.", "город Муйнак, Каракалпакстан"]),
  P("ayozqala", "qoraqalpogiston", "ancient", [42.01404, 61.02817], "Ayaz-Kala-2.jpg", { years: ["mil. avv. IV asr – milodiy VII asr", "4th century BC – 7th century AD", "IV век до н. э. – VII век н. э."] },
    ["Ayozqal’a", "Ellikqal’a", "Qadimgi Xorazmning cho‘ldagi qal’alari: tepalikdagi xom g‘ishtli devorlar va minoralar. Pastdagi o‘tovli lagerda tunab, quyosh chiqishini qal’a ustida kutish mumkin.", "Ellikqal’a tumani, Qoraqalpog‘iston"],
    ["Ayaz Kala", "Ellikkala", "Desert fortresses of ancient Khorezm: mud-brick walls and towers on a hill. Stay at the yurt camp below and watch the sunrise from the walls.", "Ellikkala district, Karakalpakstan"],
    ["Аяз-Кала", "Элликкала", "Пустынные крепости древнего Хорезма: сырцовые стены и башни на холме. Можно переночевать в юртовом лагере внизу и встретить рассвет на стенах.", "Элликкалинский район, Каракалпакстан"]),
  P("tuproqqala", "qoraqalpogiston", "ancient", [41.92728, 60.823], "Toprak-Kala_01.jpg", { years: ["I–IV asr", "1st–4th century", "I–IV века"] },
    ["Tuproqqal’a", "Ellikqal’a", "Qadimgi Xorazm shohlarining saroy shahri. Arxeologlar bu yerda devoriy suratlar va hujjatlar topgan. Baland qal’a qoldiqlari cho‘l ustida ko‘tarilib turadi.", "Ellikqal’a tumani, Qoraqalpog‘iston"],
    ["Toprak Kala", "Ellikkala", "A palace city of the ancient kings of Khorezm, where archaeologists found wall paintings and written documents. The ruins of its high citadel rise over the desert.", "Ellikkala district, Karakalpakstan"],
    ["Топрак-Кала", "Элликкала", "Дворцовый город древних хорезмийских царей: археологи нашли здесь настенные росписи и документы. Руины высокой цитадели поднимаются над пустыней.", "Элликкалинский район, Каракалпакстан"]),

  // ---- Kashkadarya ----
  P("oqsaroy", "qashqadaryo", "architecture", [39.06066, 66.82968], "Ak_Serai_Palace,_Shakhrisabz_(490496).jpg", { years: "1380–1404" },
    ["Oqsaroy", "Shahrisabz", "Amir Temur o‘z ona shahrida qurdirgan saroydan ulkan peshtoqning ikki ustuni qolgan. Saqlangan qismi ham 38 metrga yaqin. Oldida Amir Temur haykali turadi.", "Shahrisabz tarixiy markazi"],
    ["Ak-Saray Palace", "Shahrisabz", "Of the palace Amir Timur built in his home town, two piers of the giant portal remain, and even these are close to 38 metres tall. A statue of Amir Timur stands in front.", "Historic centre of Shahrisabz"],
    ["Дворец Ак-Сарай", "Шахрисабз", "От дворца, построенного Амиром Темуром в родном городе, остались два пилона гигантского портала, но и они высотой почти 38 метров. Перед ними памятник Амиру Темуру.", "исторический центр Шахрисабза"]),
  P("dorutilovat", "qashqadaryo", "religious", [39.04967, 66.82756], "Dorut_Tilavat_complex_in_general_-_4_general_view_of_the_2_mausoleums.JPG", { years: ["XIV–XV asr", "14th–15th century", "XIV–XV века"] },
    ["Dor ut-Tilovat majmuasi", "Shahrisabz", "Ko‘k Gumbaz masjidi va ikki maqbara: shayx Shamsiddin Kulol (Amir Temur otasining ustozi) va Gumbazi Sayyidon. Ko‘k Gumbazni Ulug‘bek qurdirgan.", "Hovuz Mardon ko‘chasi, Shahrisabz"],
    ["Dorut Tilovat", "Shahrisabz", "The Kok Gumbaz Mosque, built by Ulugh Beg, and two mausoleums: that of Sheikh Shamsiddin Kulol, teacher of Amir Timur's father, and the Gumbazi Sayyidon.", "Hovuz Mardon Street, Shahrisabz"],
    ["Дорут-Тиловат", "Шахрисабз", "Мечеть Кок-Гумбаз, построенная Улугбеком, и два мавзолея: шейха Шамсиддина Кулола, наставника отца Амира Темура, и Гумбази-Сайидан.", "улица Хауз-Мардон, Шахрисабз"]),

  // ---- Surkhandarya ----
  P("fayoztepa", "surxondaryo", "ancient", [37.28657, 67.19194], "Fayaz_Tepe,_Stupa.jpg", { years: ["I–III asr", "1st–3rd century", "I–III века"] },
    ["Fayoztepa", "Termiz", "Qadimgi Termizdagi buddaviylik monastiri: stupa, ibodatxona va rohiblar hujralari. Bu yerdan topilgan, rohiblar qurshovidagi Budda haykali Toshkentdagi tarix muzeyida.", "Termiz tumani, Olmaota–Termiz yo‘li bo‘yida"],
    ["Fayaz Tepe", "Termez", "A Buddhist monastery of ancient Termez: a stupa, a sanctuary and monks' cells. The famous Buddha with monks found here is now in the history museum in Tashkent.", "Termez district, by the Almaty–Termez road"],
    ["Фаёз-тепа", "Термез", "Буддийский монастырь древнего Термеза: ступа, святилище и кельи монахов. Знаменитая скульптура Будды с монахами отсюда хранится в Музее истории в Ташкенте.", "Термезский район, у дороги Алматы–Термез"]),
  P("sultonsaodat", "surxondaryo", "religious", [37.26778, 67.31081], "Termez_Sultan-Saodat.jpg", { years: ["X–XVII asr", "10th–17th century", "X–XVII века"] },
    ["Sulton Saodat majmuasi", "Termiz", "Termiz sayyidlari sulolasining oilaviy maqbaralari, sakkiz asr davomida yonma-yon qurilgan. Pishiq g‘ishtli gumbazlar va peshtoqlar uzun hovli atrofida joylashgan.", "Termiz tumani, Surxondaryo viloyati"],
    ["Sultan Saodat", "Termez", "Family mausoleums of the Termez sayyids, built side by side over eight centuries. Domes and portals of baked brick line a long courtyard.", "Termez district, Surkhandarya Region"],
    ["Султан-Саодат", "Термез", "Семейные мавзолеи термезских сеййидов, строившиеся рядом восемь веков. Купола и порталы из жжёного кирпича стоят вдоль длинного двора.", "Термезский район, Сурхандарьинская область"]),
  P("termizmuzey", "surxondaryo", "museum", [37.24427, 67.28265], "Termez_Archaeological_Museum,_Termez,_Uzbekistan.jpg", { years: "2002" },
    ["Termiz arxeologiya muzeyi", "Termiz", "Surxondaryo topilmalari: baqtriya va kushon davri haykallari, buddaviylik buyumlari, tangalar va qadimiy shaharlar maketlari. Atrofdagi yodgorliklarni ko‘rishdan oldin kiring.", "At-Termiziy ko‘chasi, 29A, Termiz"],
    ["Termez Archaeological Museum", "Termez", "Finds from Surkhandarya: Bactrian and Kushan sculpture, Buddhist pieces, coins and models of ancient cities. A good first stop before the sites around the city.", "29A At-Termiziy Street, Termez"],
    ["Археологический музей Термеза", "Термез", "Находки Сурхандарьи: бактрийская и кушанская скульптура, буддийские предметы, монеты и макеты древних городов. Хорошо зайти перед поездкой по памятникам вокруг.", "улица Ат-Термизи, 29А, Термез"]),

  // ---- Fergana valley ----
  P("xudoyorxon", "fargona", "architecture", [40.53865, 70.93805], "Khudayar_Khan_Palace,_Kokand,_Uzbekistan_(Дворец_Худояр-хана,_Коканд,_Узбекистан).jpg", { years: "1871" },
    ["Xudoyorxon saroyi", "Qo‘qon", "Qo‘qon xoni Xudoyorxon saroyi: koshinli uzun old devor, hovlilar va bo‘yalgan zallar. Hozir o‘lkashunoslik muzeyi.", "Istiqlol ko‘chasi, 2, Qo‘qon"],
    ["Khudayar Khan Palace", "Kokand", "The palace of Khudayar, khan of Kokand: a long tiled façade, courtyards and painted halls. It is now a regional museum.", "2 Istiqlol Street, Kokand"],
    ["Дворец Худояр-хана", "Коканд", "Дворец кокандского хана Худояра: длинный изразцовый фасад, дворы и расписные залы. Сейчас краеведческий музей.", "улица Истиклол, 2, Коканд"]),
  P("yodgorlik", "fargona", "craft", [40.47636, 71.71783], "Yodgorlik fabrikasi 2.jpg", {},
    ["«Yodgorlik» ipak fabrikasi", "Marg‘ilon", "Atlas va adras qo‘lda to‘qiladigan ustaxona: pillani chuvishdan tortib, iplarni bog‘lab bo‘yash va dastgohda to‘qishgacha hamma bosqichni ko‘rasiz. Do‘konida mato va gilamlar bor.", "Imom Zahriddin ko‘chasi, Marg‘ilon"],
    ["Yodgorlik Silk Factory", "Margilan", "A workshop where atlas and adras silk is still made by hand: see every step from unwinding cocoons to tie-dyeing the threads and weaving on the loom. The shop sells fabric and carpets.", "Imom Zahriddin Street, Margilan"],
    ["Шёлковая фабрика «Ёдгорлик»", "Маргилан", "Мастерская, где атлас и адрас по-прежнему делают вручную: от размотки коконов до перевязки и окраски нитей и ткачества. В магазине ткани и ковры.", "улица Имом Захриддин, Маргилан"]),

  // ---- Jizzakh ----
  P("zomin", "jizzax", "nature", [39.613, 68.501], "Landscape of the Zaamin National Park.jpg", {},
    ["Zomin milliy bog‘i", "Zomin", "Turkiston tizmasidagi archazor tog‘lar, salqin havo va daryolar. Sanatoriylar, piyoda yo‘llar va otda sayr. Yozda shahar issig‘idan qochish uchun yaxshi joy.", "Zomin tumani, Jizzax viloyati"],
    ["Zaamin National Park", "Zaamin", "Juniper-covered mountains of the Turkestan Range, with cool air and rivers, sanatoriums, walking trails and horse riding. A good escape from the summer heat.", "Zaamin district, Jizzakh Region"],
    ["Зааминский национальный парк", "Заамин", "Горы Туркестанского хребта, покрытые арчой, прохладный воздух и реки; санатории, пешие тропы и конные прогулки. Хорошее место, чтобы спрятаться от летней жары.", "Зааминский район, Джизакская область"]),
];

/** Every place, region by region; the hand-picked highlights of each region come first. */
export const PLACES = [CORE, toshkent, samarqand, buxoro, xorazm, qoraqalpogiston, navoiy, qashqadaryo, surxondaryo, fargona, andijon, namangan, jizzax, sirdaryo].flat()
  .sort((a, b) => REGION_ORDER.indexOf(a.region) - REGION_ORDER.indexOf(b.region));
