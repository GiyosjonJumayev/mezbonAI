// Historic sites with a schematic 3D model, a virtual tour and an audio guide.
// Texts are written by hand in Uzbek, English and Russian; other languages are translated by AI once and kept.
// Numbers are rounded on purpose ("about 46 m"): sources differ, and a guide should not sound more precise than history.
// A camera stop is [yaw°, pitch°, distance m, target x, target y, target z]; yaw 0 looks from the south (+z).

export const SITES = [
  {
    id: "kalon", region: "buxoro", geo: [39.7759, 64.4146], years: "1127", height: 46,
    stops: [{ cam: [30, 6, 34, 0, 6, 0] }, { cam: [60, 10, 52, 0, 22, 0] }, { cam: [20, 4, 24, 0, 41, 0] }, { cam: [-30, 14, 100, 0, 20, 0] }],
    i18n: {
      uz: {
        name: "Kalon minorasi", city: "Buxoro", era: "1127 · Qoraxoniylar",
        summary: "Qoraxoniy hukmdor Arslonxon davrida, 1127-yilda qurilgan Kalon minorasi Buxoro ustida qariyb 46 metrga ko‘tariladi. Asrlar davomida u azon aytiladigan joy, cho‘lda karvonlarga mayoq va qo‘riqchi minora bo‘lgan.",
        stops: [
          { title: "Poydevor", text: "Minora juda chuqur poydevorga o‘rnatilgan. Rivoyatlarga ko‘ra, qorishmasiga tuya suti va tuxum qo‘shilgan. Pastda uning eni qariyb 9 metr, yuqoriga qarab ingichkalashib boradi." },
          { title: "G‘isht naqshlari", text: "Bu yerda koshin deyarli yo‘q: bezakning o‘zi pishiq g‘ishtdan. G‘ishtlar o‘ndan ortiq turli naqshli belbog‘ bo‘lib terilgan, har biri kun davomida quyoshda boshqacha ko‘rinadi." },
          { title: "Fonus", text: "Tepada o‘n olti ravoqli aylana fonus muqarnas (sharafa) kamar ustida turadi. Shu yerdagi ingichka moviy koshin belbog‘i O‘rta Osiyodagi eng qadimgi sirli koshinlardan biri hisoblanadi." },
          { title: "Omon qolgan minora", text: "1220-yilda Chingizxon Buxoroni egallaganda shaharning katta qismi vayron bo‘ldi, ammo rivoyatga ko‘ra minora saqlab qolingan. «O‘lim minorasi» degan nomi esa keyingi davrlardagi qatl haqidagi hikoyalardan qolgan." },
        ],
        facts: ["Balandligi qariyb 46 metr.", "Ichida qariyb 105 pog‘onali aylanma zina bor.", "Kalon masjidi va Mir Arab madrasasi bilan birga Poyi Kalon majmuasini tashkil etadi.", "Buxoro tarixiy markazi 1993-yildan YUNESKO Butunjahon merosi ro‘yxatida."],
      },
      en: {
        name: "Kalon Minaret", city: "Bukhara", era: "1127 · Karakhanids",
        summary: "Built in 1127 under the Karakhanid ruler Arslan Khan, the Kalon Minaret rises about 46 metres over Bukhara. For centuries it was where the call to prayer was given, a beacon for caravans in the desert and a watchtower.",
        stops: [
          { title: "The foundation", text: "The tower stands on a very deep foundation. Legend says its mortar was mixed with camel's milk and eggs. At the bottom it is about 9 metres across and it narrows as it rises." },
          { title: "Bands of brick", text: "There is almost no tile here: the decoration is the baked brick itself, laid in more than ten patterned bands. Each band looks different as the sun moves during the day." },
          { title: "The lantern", text: "At the top, a round lantern with sixteen arches sits on a cornice of muqarnas. A thin band of blue glazed tile here is among the earliest glazed tilework in Central Asia." },
          { title: "The tower that survived", text: "When Genghis Khan took Bukhara in 1220, much of the city was destroyed, but legend says the minaret was spared. Its other name, the Tower of Death, comes from later stories of executions." },
        ],
        facts: ["About 46 metres tall.", "A spiral staircase of about 105 steps runs inside.", "Together with the Kalon Mosque and the Mir-i-Arab Madrasa it forms the Poi Kalon ensemble.", "The historic centre of Bukhara has been on the UNESCO World Heritage List since 1993."],
      },
      ru: {
        name: "Минарет Калян", city: "Бухара", era: "1127 · Караханиды",
        summary: "Минарет Калян, построенный в 1127 году при караханидском правителе Арслан-хане, поднимается над Бухарой почти на 46 метров. Веками с него звучал призыв к молитве, он служил маяком для караванов в пустыне и сторожевой башней.",
        stops: [
          { title: "Фундамент", text: "Башня стоит на очень глубоком фундаменте. По преданию, в раствор добавляли верблюжье молоко и яйца. Внизу её диаметр около 9 метров, кверху она сужается." },
          { title: "Кирпичные пояса", text: "Изразцов здесь почти нет: украшение — сам обожжённый кирпич, выложенный более чем десятью узорными поясами. В течение дня каждый пояс выглядит по-своему." },
          { title: "Фонарь", text: "Наверху — круглый фонарь с шестнадцатью арками на карнизе из мукарнасов. Тонкий пояс синих глазурованных изразцов здесь — одна из самых ранних глазурей в Средней Азии." },
          { title: "Башня, которая уцелела", text: "Когда в 1220 году Чингисхан взял Бухару, большая часть города была разрушена, но, по легенде, минарет пощадили. Второе название — «Башня смерти» — пошло от более поздних рассказов о казнях." },
        ],
        facts: ["Высота около 46 метров.", "Внутри винтовая лестница примерно из 105 ступеней.", "Вместе с мечетью Калян и медресе Мири-Араб образует ансамбль Пои-Калян.", "Исторический центр Бухары — объект Всемирного наследия ЮНЕСКО с 1993 года."],
      },
    },
  },
  {
    id: "somoniylar", region: "buxoro", geo: [39.7769, 64.4006], years: "892–943", height: 14,
    stops: [{ cam: [35, 12, 34, 0, 6, 0] }, { cam: [0, 3, 16, 0, 4, 0] }, { cam: [45, 22, 22, 0, 10, 0] }, { cam: [-40, 28, 44, 0, 5, 0] }],
    i18n: {
      uz: {
        name: "Somoniylar maqbarasi", city: "Buxoro", era: "IX–X asrlar · Somoniylar",
        summary: "O‘rta Osiyo islom me’morchiligining saqlanib qolgan eng qadimgi binolaridan biri — Somoniylar sulolasining oilaviy maqbarasi Buxoroda IX–X asrlar bo‘sag‘asida qurilgan. Savatdek to‘qilgan g‘isht devorlari har soatda boshqacha naqsh beradi.",
        stops: [
          { title: "Mukammal kub", text: "Bino deyarli kub shaklida, har tomoni qariyb 10 metr, ustida yarim sharsimon gumbaz. Qadimgi talqinga ko‘ra, pastdagi kub — yer, tepadagi gumbaz — osmon." },
          { title: "To‘qilgan g‘isht", text: "Barcha yuzalar bir xil kichik pishiq g‘ishtdan: yotqizib, tik qo‘yib va qiya terilgan. Chuqurchalardagi soyalar devorni to‘qima naqshga aylantiradi." },
          { title: "Ravoqlar qatori va kichik gumbazlar", text: "Asosiy gumbaz ostidan kichik ravoqli darchalar qatori o‘tadi, burchaklarda to‘rtta kichik gumbaz bor. To‘rt devorning har birida bir xil ravoqli kirish joyi." },
          { title: "Tuproq asragan bino", text: "Asrlar davomida maqbara tuproq va qum qatlamlari ostida qolib, ular uni saqlab qolgan. U 1930-yillarda ochilgan va o‘shandan beri ehtiyotkorlik bilan ta’mirlanadi." },
        ],
        facts: ["Taxminan 892–943-yillar orasida qurilgan.", "Devorlarining qalinligi qariyb 2 metr.", "Koshin ishlatilmagan, faqat g‘isht.", "An’anaga ko‘ra, Ismoil Somoniy nomi bilan bog‘lanadi."],
      },
      en: {
        name: "Samanid Mausoleum", city: "Bukhara", era: "9th–10th century · Samanids",
        summary: "One of the oldest surviving buildings of Islamic Central Asia, the family tomb of the Samanid dynasty was built in Bukhara around the turn of the 10th century. Its brick walls, woven like a basket, show a different pattern every hour.",
        stops: [
          { title: "A near-perfect cube", text: "The building is almost a cube, about 10 metres on each side, under a hemispherical dome. In an old reading of its symbolism, the cube is the earth and the dome the sky." },
          { title: "Woven brick", text: "Every surface is made of the same small baked bricks, laid flat, on end and on the diagonal. The shadows in the recesses turn the walls into a woven pattern." },
          { title: "Gallery and small domes", text: "A row of small arched openings runs below the main dome, and four small domes sit at the corners. Each of the four walls has the same arched entrance." },
          { title: "Saved by the earth", text: "For centuries the mausoleum lay under layers of earth and sand, which protected it. It was uncovered in the 1930s and has been carefully restored since." },
        ],
        facts: ["Built roughly between 892 and 943.", "The walls are almost 2 metres thick.", "No tile at all, only brick.", "By tradition it is linked with Ismail Samani."],
      },
      ru: {
        name: "Мавзолей Саманидов", city: "Бухара", era: "IX–X века · Саманиды",
        summary: "Одно из старейших сохранившихся зданий исламской Средней Азии — семейная усыпальница династии Саманидов — построено в Бухаре на рубеже IX и X веков. Кирпичные стены, сплетённые как корзина, каждый час дают новый узор.",
        stops: [
          { title: "Почти идеальный куб", text: "Здание почти кубическое, около 10 метров с каждой стороны, под полусферическим куполом. По старому толкованию, куб — это земля, а купол — небо." },
          { title: "Плетёный кирпич", text: "Все поверхности сложены из одинакового маленького обожжённого кирпича — плашмя, на ребро и по диагонали. Тени в углублениях превращают стены в плетёный узор." },
          { title: "Галерея и малые купола", text: "Под главным куполом идёт ряд небольших арочных проёмов, а по углам стоят четыре малых купола. В каждой из четырёх стен — одинаковый арочный вход." },
          { title: "Спасённый землёй", text: "Веками мавзолей был скрыт под слоями земли и песка, которые его и сберегли. Его раскопали в 1930-х годах и с тех пор бережно реставрируют." },
        ],
        facts: ["Построен примерно между 892 и 943 годами.", "Толщина стен почти 2 метра.", "Никаких изразцов, только кирпич.", "По традиции связан с именем Исмаила Самани."],
      },
    },
  },
  {
    id: "chorminor", region: "buxoro", geo: [39.7757, 64.4226], years: "1807", height: null,
    stops: [{ cam: [30, 10, 42, 0, 7, 0] }, { cam: [0, 5, 27, 0, 9, 0] }, { cam: [50, 16, 24, 0, 13, 0] }, { cam: [-30, 20, 46, 0, 6, 0] }],
    i18n: {
      uz: {
        name: "Chor Minor", city: "Buxoro", era: "1807 · Buxoro amirligi",
        summary: "Chor Minor — «to‘rt minora» — 1807-yilda boy savdogar Xalif Niyozqul tomonidan deyarli yo‘qolib ketgan madrasaning darvozaxonasi sifatida qurilgan. Feruza gumbazli to‘rt minorasi uni Buxoroning eng ko‘p suratga olinadigan binolaridan biriga aylantirgan.",
        stops: [
          { title: "Masjid emas, darvozaxona", text: "Kichik masjidga o‘xshasa-da, bino madrasaga kirish joyi bo‘lgan. Minoralar orasidagi gumbazli xona kirish yo‘lagi edi; ortidagi madrasaning deyarli hech narsasi qolmagan." },
          { title: "To‘rt minora", text: "To‘rt minora azon uchun emas, bezak uchun qurilgan. Har biri biroz boshqacha bezatilgan va har birining tepasida feruza gumbaz bor." },
          { title: "Rivoyatlar", text: "Bir rivoyatga ko‘ra, to‘rt minora quruvchining to‘rt qiziga atalgan; boshqasiga ko‘ra, ularning turli bezaklari to‘rt dinni anglatadi. Ikkalasi ham hujjat bilan tasdiqlanmagan." },
          { title: "Yana tiklangan", text: "1995-yilda minoralardan biri qulab tushgan. U keyin qayta tiklangan, shuning uchun bugun to‘rttalasi ham yana turibdi." },
        ],
        facts: ["1807-yilda qurilgan.", "Quruvchisi Xalif Niyozqul savdogar bo‘lgan.", "To‘rt minoraning har birida feruza gumbaz bor.", "Labi Hovuzdan shimoli-sharqdagi tinch mahallada joylashgan."],
      },
      en: {
        name: "Chor Minor", city: "Bukhara", era: "1807 · Emirate of Bukhara",
        summary: "Chor Minor, four minarets, was built in 1807 by Khalif Niyaz-kul, a wealthy merchant, as the gatehouse of a madrasa that has almost disappeared. Its four towers with turquoise domes make it one of the most photographed buildings in Bukhara.",
        stops: [
          { title: "A gatehouse, not a mosque", text: "Although it looks like a small mosque, the building was the entrance to a madrasa. The domed room between the towers was the passage in; almost nothing is left of the madrasa behind it." },
          { title: "Four towers", text: "The four towers were built for decoration, not for the call to prayer. Each is decorated a little differently, and each is crowned with a turquoise dome." },
          { title: "Legends", text: "One legend says the four towers stand for the builder's four daughters; another says their different decorations reflect four religions. Neither is documented." },
          { title: "Rebuilt", text: "In 1995 one of the towers collapsed. It was rebuilt afterwards, so today all four stand again." },
        ],
        facts: ["Built in 1807.", "Its builder, Khalif Niyaz-kul, was a merchant.", "Each of the four towers has a turquoise dome.", "It stands in a quiet neighbourhood north-east of Lyabi-Hauz."],
      },
      ru: {
        name: "Чор-Минор", city: "Бухара", era: "1807 · Бухарский эмират",
        summary: "Чор-Минор — «четыре минарета» — построен в 1807 году богатым купцом Халифом Ниязкулом как входные ворота медресе, от которого почти ничего не осталось. Четыре башни с бирюзовыми куполами сделали его одним из самых фотографируемых зданий Бухары.",
        stops: [
          { title: "Не мечеть, а ворота", text: "Хотя здание похоже на маленькую мечеть, это был вход в медресе. Купольное помещение между башнями служило проходом; от медресе за ним почти ничего не осталось." },
          { title: "Четыре башни", text: "Четыре башни построены для красоты, а не для призыва к молитве. Каждая украшена немного по-своему, и каждую венчает бирюзовый купол." },
          { title: "Легенды", text: "По одной легенде, четыре башни посвящены четырём дочерям строителя, по другой — их разные украшения отражают четыре религии. Ни то ни другое не подтверждено документами." },
          { title: "Восстановлен", text: "В 1995 году одна из башен обрушилась. Позже её восстановили, и сегодня снова стоят все четыре." },
        ],
        facts: ["Построен в 1807 году.", "Строитель, Халиф Ниязкул, был купцом.", "Каждую из четырёх башен венчает бирюзовый купол.", "Стоит в тихом квартале к северо-востоку от Ляби-Хауза."],
      },
    },
  },
  {
    id: "kaltaminor", region: "xorazm", geo: [41.3786, 60.3589], years: "1851–1855", height: 29,
    variants: ["now", "then"],
    stops: [{ cam: [30, 10, 60, 0, 14, 0] }, { cam: [0, 5, 30, 0, 10, 0] }, { cam: [20, 10, 150, 0, 35, 0], v: "then" }, { cam: [-50, 18, 85, 8, 10, 0] }],
    i18n: {
      uz: {
        name: "Kalta minor", city: "Xiva", era: "1851–1855 · Xiva xonligi",
        summary: "Muhammad Aminxon 1851-yilda bu minorani islom olamidagi eng baland minora bo‘lsin deb boshlagan. 1855-yilda xon halok bo‘lgach, qurilish to‘xtab qoldi: past va keng, butunlay sirli koshin bilan qoplangan minora — «Kalta minor» paydo bo‘ldi.",
        variants: { now: "Bugun (qariyb 29 m)", then: "Rejadagidek (rekonstruksiya, qariyb 70 m)" },
        stops: [
          { title: "Tugallanmagan ulkan minora", text: "Minoraning balandligi qariyb 29 metr, lekin poydevordagi eni qariyb 14 metr. U shunchalik keng, chunki ancha balandroq bo‘lishi rejalashtirilgan edi." },
          { title: "Butunlay koshinda", text: "Odatdan tashqari, u pastdan tepagacha feruza, moviy, yashil va oq belbog‘li sirli koshin va majolika bilan qoplangan." },
          { title: "Qanchalik baland bo‘lishi kerak edi", text: "Rivoyatga ko‘ra, xon uning tepasidan qariyb 400 km uzoqdagi Buxoroni ko‘rmoqchi bo‘lgan. Rejadagi balandlik 70–80 metr deb taxmin qilinadi; «Rejadagidek» modeli qariyb 70 metrni ko‘rsatadi. Bu chizmalar emas, nisbatlar va rivoyat asosidagi rekonstruksiya." },
          { title: "Ichan Qal’a", text: "Minora Xivaning devor bilan o‘ralgan ichki shahri — Ichan Qal’aning kirishida, Muhammad Aminxon madrasasi yonida turadi. Ichan Qal’a 1990-yilda O‘zbekistondan YUNESKO Butunjahon merosi ro‘yxatiga birinchi bo‘lib kiritilgan." },
        ],
        facts: ["Balandligi qariyb 29 metr, poydevordagi eni qariyb 14 metr.", "Qurilish 1855-yilda to‘xtagan.", "Yonidagi Muhammad Aminxon madrasasi bugun mehmonxona.", "Ichan Qal’a — 1990-yildan YUNESKO merosi."],
      },
      en: {
        name: "Kalta Minor", city: "Khiva", era: "1851–1855 · Khanate of Khiva",
        summary: "Muhammad Amin Khan began this minaret in 1851, meaning it to be the tallest in the Islamic world. Work stopped when the khan was killed in 1855, leaving a short, wide tower covered entirely in glazed tile: Kalta Minor, the short minaret.",
        variants: { now: "Today (about 29 m)", then: "As planned (reconstruction, about 70 m)" },
        stops: [
          { title: "An unfinished giant", text: "The tower is about 29 metres tall but about 14 metres wide at its base. It is so wide because it was planned to rise much higher." },
          { title: "Clad in tile", text: "Unusually, it is covered from bottom to top in glazed tile and majolica, in bands of turquoise, blue, green and white." },
          { title: "How tall it was meant to be", text: "Legend says the khan wanted to see Bukhara, about 400 km away, from the top. The planned height is estimated at 70 to 80 metres; the As planned model shows about 70 metres. It is a reconstruction from proportions and legend, not from drawings." },
          { title: "Itchan Kala", text: "The tower stands at the entrance to Itchan Kala, the walled inner town of Khiva, next to the Muhammad Amin Khan Madrasa. In 1990 Itchan Kala became the first place in Uzbekistan on the UNESCO World Heritage List." },
        ],
        facts: ["About 29 metres tall and about 14 metres wide at the base.", "Construction stopped in 1855.", "The Muhammad Amin Khan Madrasa next to it is now a hotel.", "Itchan Kala has been a UNESCO World Heritage Site since 1990."],
      },
      ru: {
        name: "Кальта-Минор", city: "Хива", era: "1851–1855 · Хивинское ханство",
        summary: "Мухаммад Амин-хан начал строить этот минарет в 1851 году, чтобы он стал самым высоким в исламском мире. Когда в 1855 году хан погиб, работы остановились, и остался низкий широкий минарет, целиком покрытый глазурью, — Кальта-Минор, «короткий минарет».",
        variants: { now: "Сегодня (около 29 м)", then: "По замыслу (реконструкция, около 70 м)" },
        stops: [
          { title: "Недостроенный великан", text: "Высота башни около 29 метров, а ширина у основания — около 14 метров. Она такая широкая потому, что должна была подняться гораздо выше." },
          { title: "Весь в изразцах", text: "Необычно, что он сверху донизу покрыт глазурованными изразцами и майоликой — поясами бирюзового, синего, зелёного и белого цвета." },
          { title: "Каким высоким он должен был быть", text: "По легенде, хан хотел видеть с вершины Бухару, до которой около 400 км. Задуманную высоту оценивают в 70–80 метров; модель «По замыслу» показывает около 70 метров. Это реконструкция по пропорциям и легенде, а не по чертежам." },
          { title: "Ичан-Кала", text: "Минарет стоит у входа в Ичан-Калу — внутренний город Хивы за стенами, рядом с медресе Мухаммад Амин-хана. В 1990 году Ичан-Кала первой в Узбекистане вошла в список Всемирного наследия ЮНЕСКО." },
        ],
        facts: ["Высота около 29 метров, ширина у основания около 14 метров.", "Строительство остановилось в 1855 году.", "Соседнее медресе Мухаммад Амин-хана сегодня — гостиница.", "Ичан-Кала — объект наследия ЮНЕСКО с 1990 года."],
      },
    },
  },
  {
    id: "guramir", region: "samarqand", geo: [39.6487, 66.969], years: "1403–1404", height: 35,
    stops: [{ cam: [0, 6, 62, 0, 14, 4] }, { cam: [40, 16, 38, 0, 27, 0] }, { cam: [70, 4, 30, 0, 18, 0] }, { cam: [-35, 18, 78, 0, 14, 0] }],
    i18n: {
      uz: {
        name: "Go‘ri Amir maqbarasi", city: "Samarqand", era: "1403–1404 · Temuriylar",
        summary: "Feruza qovurg‘ali gumbazli bu maqbarada Amir Temur, uning o‘g‘illari Shohrux va Mironshoh hamda nabirasi Mirzo Ulug‘bek dafn etilgan. Uning shakli keyingi temuriy va boburiy maqbaralar uchun namuna bo‘lgan.",
        stops: [
          { title: "Nabira uchun qurilgan", text: "Temur bu binoni 1403-yilda o‘sha yili vafot etgan suyukli nabirasi va vorisi Muhammad Sulton uchun qurdirgan. 1405-yilda Temurning o‘zi ham shu yerga dafn etilgan." },
          { title: "Qovurg‘ali gumbaz", text: "Qovun shaklidagi gumbazda 64 ta qovurg‘a bor, ular feruza va moviy koshin bilan qoplangan. Gumbaz ostidagi baraban undan ingichkaroq, shuning uchun gumbaz osmonda suzayotgandek ko‘rinadi." },
          { title: "Barabandagi yozuv", text: "Baland baraban atrofida oq va moviy g‘ishtdan terilgan yirik geometrik kufiy yozuv belbog‘i aylanib o‘tadi. Uni uzoqdan ham o‘qish mumkin bo‘lgan." },
          { title: "Ichkarida", text: "Ichkarida qabr toshlari oltin, oniks va moviy bezakli zalda turadi; asl qabrlar pastdagi sag‘anada. Temurning qabr toshi to‘q yashil nefrit bo‘lagidan." },
        ],
        facts: ["1403–1404-yillarda qurilgan.", "Gumbazda 64 ta qovurg‘a bor.", "Temurning qabr toshi — to‘q yashil nefrit.", "Ichkarisi XX asrda ta’mirlangan, kechqurun chiroqlar bilan yoritiladi."],
      },
      en: {
        name: "Gur-e-Amir Mausoleum", city: "Samarkand", era: "1403–1404 · Timurids",
        summary: "Under its turquoise ribbed dome lie Amir Timur, his sons Shahrukh and Miranshah and his grandson Ulugh Beg. Its form became a model for later Timurid and Mughal tombs.",
        stops: [
          { title: "Built for a grandson", text: "Timur ordered the building in 1403 for his beloved grandson and heir Muhammad Sultan, who died that year. Timur himself was buried here in 1405." },
          { title: "The ribbed dome", text: "The melon-shaped dome has 64 ribs faced with turquoise and blue tile. The drum beneath it is narrower, so the dome seems to float." },
          { title: "Letters on the drum", text: "Around the tall drum runs a band of large geometric Kufic script in white and blue brick, made to be read from far away." },
          { title: "Inside", text: "Inside, the tombstones stand in a hall of gold, onyx and blue; the real graves are in the crypt below. Timur's tombstone is a block of dark green jade." },
        ],
        facts: ["Built in 1403–1404.", "The dome has 64 ribs.", "Timur's tombstone is dark green jade.", "The interior was restored in the 20th century and is lit in the evening."],
      },
      ru: {
        name: "Мавзолей Гур-Эмир", city: "Самарканд", era: "1403–1404 · Тимуриды",
        summary: "Под бирюзовым ребристым куполом покоятся Амир Тимур, его сыновья Шахрух и Мираншах и внук Улугбек. Форма мавзолея стала образцом для поздних тимуридских и могольских гробниц.",
        stops: [
          { title: "Построен для внука", text: "Тимур приказал возвести здание в 1403 году для любимого внука и наследника Мухаммад-Султана, умершего в том же году. В 1405 году здесь похоронили и самого Тимура." },
          { title: "Ребристый купол", text: "Дынеобразный купол имеет 64 ребра, облицованных бирюзовыми и синими изразцами. Барабан под ним уже купола, и кажется, что купол парит." },
          { title: "Надпись на барабане", text: "Вокруг высокого барабана идёт пояс крупного геометрического куфического письма из белого и синего кирпича — его можно прочесть издалека." },
          { title: "Внутри", text: "Внутри надгробия стоят в зале с золотом, ониксом и синевой; настоящие могилы — в склепе ниже. Надгробие Тимура — глыба тёмно-зелёного нефрита." },
        ],
        facts: ["Построен в 1403–1404 годах.", "У купола 64 ребра.", "Надгробие Тимура — тёмно-зелёный нефрит.", "Интерьер отреставрирован в XX веке, вечером здание подсвечивают."],
      },
    },
  },
  {
    id: "bibixonim", region: "samarqand", geo: [39.6609, 66.9792], years: "1399–1404", height: 40,
    variants: ["now", "then"],
    stops: [{ cam: [0, 8, 125, 0, 18, 30] }, { cam: [20, 18, 85, 0, 26, -50] }, { cam: [0, 38, 110, 0, 0, 0] }, { cam: [25, 15, 170, 0, 15, -5], v: "then" }],
    i18n: {
      uz: {
        name: "Bibixonim masjidi", city: "Samarqand", era: "1399–1404 · Temuriylar",
        summary: "Amir Temur bu masjidni 1399-yilda, Hindiston yurishidan keyin, saltanatining eng ulug‘ masjidi bo‘lsin deb boshlagan. Shoshilib qurilgani uchun u bir necha o‘n yil ichida yemirila boshlagan, 1897-yilgi zilzila esa uning katta qismini qulatgan. Bugun ko‘rganingizning ko‘p qismi 1970-yillardan beri tiklangan.",
        variants: { now: "Bugun (tiklangan)", then: "Taxminan 1900-yil (ta’mirdan oldin, sxematik)" },
        stops: [
          { title: "Peshtoq", text: "Kirish peshtoqi o‘z davrining eng kattalaridan biri bo‘lib, balandligi qariyb 35 metr. Ikki tomonidagi minoralar uni yanada baland ko‘rsatadi." },
          { title: "Asosiy gumbaz", text: "Hovlining narigi tomonida asosiy namozxona turadi, uning feruza gumbazi qariyb 40 metr balandlikda. Hovlining ikki yonida kichikroq gumbazli masjidlar bor." },
          { title: "Hovli", text: "Hovli marmar bilan qoplangan, o‘rtasida Ulug‘bek sovg‘a qilgan ulkan marmar lavh — Qur’on qo‘yiladigan taglik turadi." },
          { title: "Vayrona va tiklanish", text: "«Taxminan 1900-yil» modeli masjidni eski suratlardagidek ko‘rsatadi: asosiy gumbaz qisman qulagan, peshtoq ravog‘i yo‘q. Model sxematik, aniq o‘lchamlar emas." },
        ],
        facts: ["Qurilishi 1399-yilda boshlangan.", "1897-yilgi zilzila katta zarar yetkazgan.", "Tiklash ishlari 1970-yillarda boshlangan.", "Masjid Temurning bosh xotini Saroy Mulkxonim (Bibixonim) nomi bilan ataladi."],
      },
      en: {
        name: "Bibi-Khanym Mosque", city: "Samarkand", era: "1399–1404 · Timurids",
        summary: "Amir Timur began this mosque in 1399, after his campaign in India, to be the greatest mosque of his empire. Built in a hurry, it began to crumble within decades, and an earthquake in 1897 brought much of it down. Most of what you see today has been restored since the 1970s.",
        variants: { now: "Today (restored)", then: "Around 1900 (before restoration, schematic)" },
        stops: [
          { title: "The portal", text: "The entrance portal was one of the largest of its time, about 35 metres high. The minarets on both sides make it look even taller." },
          { title: "The main dome", text: "Across the courtyard stands the main prayer hall, its turquoise dome nearly 40 metres high. Smaller domed mosques face each other on the two sides of the courtyard." },
          { title: "The courtyard", text: "The courtyard is paved with marble. In its centre stands a huge marble lectern for the Quran, a gift from Ulugh Beg." },
          { title: "Ruin and restoration", text: "The Around 1900 model shows the mosque as old photographs do: the main dome partly fallen and the portal arch gone. The model is schematic, not exact measurements." },
        ],
        facts: ["Construction began in 1399.", "The earthquake of 1897 caused heavy damage.", "Restoration began in the 1970s.", "The mosque is named after Timur's chief wife, Saray Mulk Khanum (Bibi-Khanym)."],
      },
      ru: {
        name: "Мечеть Биби-Ханым", city: "Самарканд", era: "1399–1404 · Тимуриды",
        summary: "Амир Тимур начал строить эту мечеть в 1399 году, после индийского похода, как величайшую мечеть своей империи. Построенная в спешке, она начала разрушаться уже через несколько десятилетий, а землетрясение 1897 года обрушило большую её часть. Почти всё, что вы видите сегодня, восстановлено с 1970-х годов.",
        variants: { now: "Сегодня (восстановлена)", then: "Около 1900 года (до реставрации, схематично)" },
        stops: [
          { title: "Портал", text: "Входной портал был одним из крупнейших в своё время — около 35 метров высотой. Минареты по сторонам делают его ещё выше." },
          { title: "Главный купол", text: "За двором стоит главный молельный зал с бирюзовым куполом высотой почти 40 метров. По сторонам двора друг напротив друга стоят меньшие купольные мечети." },
          { title: "Двор", text: "Двор вымощен мрамором. В центре стоит огромная мраморная подставка для Корана — подарок Улугбека." },
          { title: "Руины и восстановление", text: "Модель «Около 1900 года» показывает мечеть такой, как на старых фотографиях: главный купол частично обрушен, арки портала нет. Модель схематична, это не точные размеры." },
        ],
        facts: ["Строительство началось в 1399 году.", "Землетрясение 1897 года нанесло большой ущерб.", "Реставрация началась в 1970-х годах.", "Мечеть названа в честь старшей жены Тимура Сарай-Мульк-ханым (Биби-Ханым)."],
      },
    },
  },
  {
    id: "registon", region: "samarqand", geo: [39.6547, 66.9758], years: "1417–1660", height: 33,
    variants: ["now", "then"],
    stops: [{ cam: [90, 8, 85, -45, 14, 0] }, { cam: [-90, 8, 85, 45, 14, 0] }, { cam: [0, 8, 95, 0, 12, -45] }, { cam: [0, 32, 185, 0, 5, 0] }, { cam: [35, 25, 150, -30, 8, 0], v: "then" }],
    i18n: {
      uz: {
        name: "Registon maydoni", city: "Samarqand", era: "1417–1660",
        summary: "Registon — «qumli joy» — Samarqandning bosh maydoni bo‘lgan. Unga uchta madrasa qaragan: Ulug‘bek madrasasi (1417–1420), Sherdor (1619–1636) va Tillakori (1646–1660).",
        variants: { now: "Bugun", then: "1420-yil (faqat Ulug‘bek madrasasi, sxematik)" },
        stops: [
          { title: "Ulug‘bek madrasasi", text: "Uchalasidan eng qadimgisi. Uni olim-hukmdor Mirzo Ulug‘bek qurdirgan va o‘zi ham shu yerda dars bergan. Peshtoqdagi yulduzli naqshlar uning astronomiyaga qiziqishini eslatadi." },
          { title: "Sherdor madrasasi", text: "Ikki asr o‘tib, Yalangto‘sh Bahodir uning qarshisiga Sherdor madrasasini qurdirgan. Peshtoqidagi tasvir mashhur: kiyiklarni quvayotgan ikki sher, ularning yelkasida inson yuzli quyosh." },
          { title: "Tillakori madrasasi", text: "«Tilla bilan bezatilgan» madrasa shaharning jome masjidi vazifasini ham bajargan. Uning namozxonasi oltin varaqlar bilan boy bezatilgan." },
          { title: "Butun maydon", text: "Maydonning uch tomoni madrasalar bilan yopilgan, to‘rtinchi tomoni ochiq. Kechqurun binolar chiroqlar bilan yoritiladi." },
          { title: "1420-yildagi maydon", text: "1420-yil modelida faqat Ulug‘bek madrasasi bor. Sherdor o‘rnida Ulug‘bek qurdirgan xonaqoh bo‘lgan, u keyinchalik vayron bo‘lgan. Boshqa binolarning aniq shakli ma’lum emas, shuning uchun ular ko‘rsatilmagan." },
        ],
        facts: ["Ulug‘bek madrasasi 1417–1420-yillarda qurilgan.", "Sherdor 1619–1636-yillarda, Tillakori 1646–1660-yillarda qurilgan.", "Samarqand 2001-yildan YUNESKO Butunjahon merosi ro‘yxatida.", "Madrasalar hovlisida hunarmandlar ustaxonalari bor."],
      },
      en: {
        name: "Registan Square", city: "Samarkand", era: "1417–1660",
        summary: "Registan, the sandy place, was the main square of Samarkand. Three madrasas face it: the Ulugh Beg Madrasa (1417–1420), Sher-Dor (1619–1636) and Tilya-Kori (1646–1660).",
        variants: { now: "Today", then: "1420 (only the Ulugh Beg Madrasa, schematic)" },
        stops: [
          { title: "Ulugh Beg Madrasa", text: "The oldest of the three. It was built by the scholar-ruler Ulugh Beg, who also taught here. The star patterns on its portal recall his love of astronomy." },
          { title: "Sher-Dor Madrasa", text: "Two centuries later, Yalangtush Bahadur built Sher-Dor opposite it. Its portal is famous: two lions chasing deer, with a sun with a human face on their backs." },
          { title: "Tilya-Kori Madrasa", text: "The gilded madrasa also served as the city's main Friday mosque. Its prayer hall is richly decorated with gold leaf." },
          { title: "The whole square", text: "Madrasas close three sides of the square; the fourth side is open. In the evening the buildings are lit up." },
          { title: "The square in 1420", text: "The 1420 model shows only the Ulugh Beg Madrasa. Where Sher-Dor stands, Ulugh Beg built a khanqah, a Sufi lodge, which later fell into ruin. The exact shapes of the other buildings are not known, so they are left out." },
        ],
        facts: ["The Ulugh Beg Madrasa was built in 1417–1420.", "Sher-Dor was built in 1619–1636 and Tilya-Kori in 1646–1660.", "Samarkand has been on the UNESCO World Heritage List since 2001.", "Craft workshops now fill the madrasa courtyards."],
      },
      ru: {
        name: "Площадь Регистан", city: "Самарканд", era: "1417–1660",
        summary: "Регистан — «песчаное место» — был главной площадью Самарканда. На неё смотрят три медресе: Улугбека (1417–1420), Шердор (1619–1636) и Тилля-Кари (1646–1660).",
        variants: { now: "Сегодня", then: "1420 год (только медресе Улугбека, схематично)" },
        stops: [
          { title: "Медресе Улугбека", text: "Самое старое из трёх. Его построил учёный-правитель Улугбек, который и сам здесь преподавал. Звёздные узоры на портале напоминают о его любви к астрономии." },
          { title: "Медресе Шердор", text: "Два века спустя Ялангтуш Бахадур построил напротив медресе Шердор. Его портал знаменит: два льва преследуют ланей, а на их спинах — солнце с человеческим лицом." },
          { title: "Медресе Тилля-Кари", text: "«Позолоченное» медресе служило и главной пятничной мечетью города. Его молельный зал богато украшен сусальным золотом." },
          { title: "Вся площадь", text: "Медресе закрывают площадь с трёх сторон, четвёртая открыта. Вечером здания подсвечивают." },
          { title: "Площадь в 1420 году", text: "Модель «1420 год» показывает только медресе Улугбека. На месте Шердора Улугбек построил ханаку — обитель суфиев, позже пришедшую в упадок. Точная форма других зданий неизвестна, поэтому они не показаны." },
        ],
        facts: ["Медресе Улугбека построено в 1417–1420 годах.", "Шердор построен в 1619–1636, Тилля-Кари — в 1646–1660 годах.", "Самарканд — в списке Всемирного наследия ЮНЕСКО с 2001 года.", "Во дворах медресе сегодня работают мастерские ремесленников."],
      },
    },
  },
];

export const SITE_IDS = SITES.map((s) => s.id);
export const HAND_LANGS = ["uz", "en", "ru"];
