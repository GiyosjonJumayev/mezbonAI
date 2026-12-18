// Words for promo videos without AI: city names and short, neutral phrases in ten languages. They invite; they never
// state a fact about the business (no "best", no breakfast, no view), because nobody told us one.
import { LANGS } from "./i18n.mjs";

const T = (...v) => Object.fromEntries(LANGS.map((l, i) => [l, v[i]])); // uz en ru zh ko ja tr ar de fr
export const PROMO_KINDS = ["stay", "tour", "craft", "food"];
export const MAX_LINES = 6;

export const COUNTRY = T("O‘zbekiston", "Uzbekistan", "Узбекистан", "乌兹别克斯坦", "우즈베키스탄", "ウズベキスタン", "Özbekistan", "أوزبكستان", "Usbekistan", "Ouzbékistan");
export const CITIES = {
  samarqand: T("Samarqand", "Samarkand", "Самарканд", "撒马尔罕", "사마르칸트", "サマルカンド", "Semerkant", "سمرقند", "Samarkand", "Samarcande"),
  buxoro: T("Buxoro", "Bukhara", "Бухара", "布哈拉", "부하라", "ブハラ", "Buhara", "بخارى", "Buchara", "Boukhara"),
  xiva: T("Xiva", "Khiva", "Хива", "希瓦", "히바", "ヒヴァ", "Hive", "خيوة", "Chiwa", "Khiva"),
  toshkent: T("Toshkent", "Tashkent", "Ташкент", "塔什干", "타슈켄트", "タシュケント", "Taşkent", "طشقند", "Taschkent", "Tachkent"),
  shahrisabz: T("Shahrisabz", "Shahrisabz", "Шахрисабз", "沙赫里萨布兹", "샤흐리사브스", "シャフリサブス", "Şehrisebz", "شهرسبز", "Schahrisabs", "Chakhrisabz"),
  fargona: T("Farg‘ona", "Fergana", "Фергана", "费尔干纳", "페르가나", "フェルガナ", "Fergana", "فرغانة", "Fergana", "Ferghana"),
  margilon: T("Marg‘ilon", "Margilan", "Маргилан", "马尔吉兰", "마르길란", "マルギラン", "Margilan", "مرغيلان", "Margilan", "Marguilan"),
  rishton: T("Rishton", "Rishtan", "Риштан", "里什坦", "리슈탄", "リシタン", "Riştan", "ريشتان", "Rischtan", "Richtan"),
  qoqon: T("Qo‘qon", "Kokand", "Коканд", "浩罕", "코칸트", "コーカンド", "Hokand", "قوقند", "Kokand", "Kokand"),
  nukus: T("Nukus", "Nukus", "Нукус", "努库斯", "누쿠스", "ヌクス", "Nukus", "نوكوس", "Nukus", "Noukous"),
  termiz: T("Termiz", "Termez", "Термез", "铁尔梅兹", "테르메즈", "テルメズ", "Termez", "ترمذ", "Termes", "Termez"),
};
const CTA = T("Hoziroq bron qiling", "Book your visit", "Забронируйте визит", "立即预订", "지금 예약하세요", "今すぐ予約", "Hemen rezervasyon yapın", "احجزوا زيارتكم", "Jetzt buchen", "Réservez votre visite");
/** A traveller's own video of a visit: the same neutral words, said by the guest. */
export const MEMORY = "memory";
const MEMORY_CTA = T("SilkRoad’da toping", "Find it on SilkRoad", "Ищите на SilkRoad", "在 SilkRoad 上找到它", "SilkRoad에서 찾아보세요", "SilkRoadで見つけよう", "SilkRoad'da bulun", "تجدونها على SilkRoad", "Auf SilkRoad finden", "À retrouver sur SilkRoad");
const HOOK = {
  memory: T("{city}dagi kunim", "My day in {city}", "Мой день: {city}", "我在{city}的一天", "{city}에서의 하루", "{city}で過ごした一日", "{city} günlüğüm", "يومي في {city}", "Mein Tag in {city}", "Ma journée à {city}"),
  stay: T("{city}dagi uyingiz", "Your home in {city}", "Ваш дом — {city}", "您在{city}的家", "{city}의 내 집", "{city}のわが家", "{city}: eviniz gibi", "بيتك في {city}", "Ihr Zuhause in {city}", "Votre maison à {city}"),
  tour: T("{city}ni his eting", "Walk into {city}", "{city}: шаг в историю", "走进{city}", "{city} 속으로", "{city}を歩く", "{city} sizi çağırıyor", "{city} تناديكم", "Hinein in {city}", "Entrez dans {city}"),
  craft: T("{city}: o‘z qo‘lingiz bilan", "Make it by hand in {city}", "{city}: сделайте своими руками", "在{city}亲手制作", "{city}에서 직접 만들기", "{city}で手づくり体験", "{city}: kendi ellerinizle", "اصنعوها بأيديكم في {city}", "Selbst gemacht in {city}", "Fait de vos mains à {city}"),
  food: T("{city} ta’mi", "The taste of {city}", "{city} на вкус", "{city}的味道", "{city}의 맛", "{city}の味", "{city} lezzeti", "مذاق {city}", "Der Geschmack von {city}", "Le goût de {city}"),
};
const LINES = {
  memory: [
    T("Oiladek kutib olishdi", "Welcomed like family", "Встретили как родных", "像家人一样被欢迎", "가족처럼 맞아 주었어요", "家族のように迎えてくれた", "Aileden biri gibi karşılandım", "استقبلونا كأننا من العائلة", "Wie Familie empfangen", "Accueillis comme en famille"),
    T("Yangi narsa o‘rgandim", "Learned something new", "Столько нового", "学到了新东西", "새로운 것을 배웠어요", "新しいことを学んだ", "Yeni bir şey öğrendim", "تعلّمت شيئًا جديدًا", "Etwas Neues gelernt", "Appris quelque chose de nouveau"),
    T("Esda qoladigan lahzalar", "Moments to remember", "Моменты, которые запомнятся", "难忘的瞬间", "잊지 못할 순간들", "忘れられない瞬間", "Unutulmaz anlar", "لحظات لا تُنسى", "Momente zum Erinnern", "Des moments inoubliables"),
    T("Yana qaytaman", "I will come back", "Я ещё вернусь", "我还会再来", "꼭 다시 올게요", "また来たい", "Yine geleceğim", "سأعود مجددًا", "Ich komme wieder", "Je reviendrai"),
  ],
  stay: [
    T("Eshigimiz siz uchun ochiq", "Our door is open", "Наши двери открыты", "我们敞开大门欢迎您", "문을 열고 기다립니다", "扉を開けてお待ちしています", "Kapımız size açık", "بابنا مفتوح لكم", "Unsere Tür steht offen", "Notre porte est ouverte"),
    T("Yo‘ldan keyin dam oling", "Rest after the road", "Отдохните с дороги", "旅途之后，好好休息", "긴 여정 뒤의 휴식", "旅の疲れを癒やして", "Yolun ardından dinlenin", "استريحوا بعد الطريق", "Ausruhen nach der Reise", "Reposez-vous après la route"),
    T("Shaharni shu yerdan kashf eting", "Explore the city from here", "Откройте город отсюда", "从这里探索城市", "이곳에서 도시를 둘러보세요", "ここから街めぐりへ", "Şehri buradan keşfedin", "اكتشفوا المدينة من هنا", "Von hier aus die Stadt entdecken", "Découvrez la ville d’ici"),
    T("Sizni kutamiz", "We look forward to you", "Ждём вас", "期待您的到来", "여러분을 기다립니다", "お待ちしています", "Sizi bekliyoruz", "ننتظركم", "Wir freuen uns auf Sie", "Nous vous attendons"),
  ],
  tour: [
    T("Har bir ko‘chaning o‘z hikoyasi bor", "Every street has a story", "У каждой улицы своя история", "每条街都有故事", "골목마다 이야기가 있습니다", "どの通りにも物語がある", "Her sokağın bir hikâyesi var", "لكل شارع حكاية", "Jede Straße erzählt eine Geschichte", "Chaque rue a son histoire"),
    T("Mahalliy hamroh bilan", "With a local by your side", "Вместе с местными", "有当地人同行", "현지인과 함께", "地元の人と一緒に", "Yerel biriyle birlikte", "برفقة أهل البلد", "Mit Einheimischen unterwegs", "Avec quelqu’un d’ici"),
    T("To‘xtang va tomosha qiling", "Stop and look closer", "Остановитесь и присмотритесь", "停下脚步，细细欣赏", "잠시 멈춰 자세히 보세요", "立ち止まって、じっくりと", "Durun ve yakından bakın", "توقفوا وتأملوا", "Innehalten und genauer hinsehen", "Arrêtez-vous, regardez de près"),
    T("Xotiralar bilan qayting", "Go home with memories", "Увезите воспоминания домой", "带着回忆回家", "추억을 안고 돌아가세요", "思い出を持ち帰る", "Anılarla dönün", "عودوا بأجمل الذكريات", "Mit Erinnerungen nach Hause", "Rentrez avec des souvenirs"),
  ],
  craft: [
    T("Usta bilan tanishing", "Meet the maker", "Познакомьтесь с мастером", "认识匠人", "장인을 만나보세요", "職人に会う", "Ustayla tanışın", "تعرّفوا على الحِرَفي", "Den Meister kennenlernen", "Rencontrez l’artisan"),
    T("Qanday yasalishini ko‘ring", "See how it is made", "Посмотрите, как это делается", "看它如何诞生", "만드는 과정을 보세요", "つくる過程を見る", "Nasıl yapıldığını görün", "شاهدوا كيف تُصنع", "Sehen, wie es entsteht", "Voyez comment c’est fait"),
    T("O‘zingiz sinab ko‘ring", "Try it yourself", "Попробуйте сами", "亲自试一试", "직접 해보세요", "自分でやってみる", "Kendiniz deneyin", "جرّبوا بأنفسكم", "Selbst ausprobieren", "Essayez vous-même"),
    T("Qo‘l mehnati, jonli an’ana", "Handwork, a living tradition", "Ручная работа, живая традиция", "手工技艺，活的传统", "손으로 이어온 전통", "手仕事、生きた伝統", "El emeği, yaşayan gelenek", "عمل يدوي وتقليد حي", "Handarbeit, lebendige Tradition", "Le fait main, tradition vivante"),
  ],
  food: [
    T("Birga pishiramiz", "We cook together", "Готовим вместе", "一起下厨", "함께 요리해요", "一緒に料理する", "Birlikte pişiriyoruz", "نطبخ معًا", "Wir kochen zusammen", "On cuisine ensemble"),
    T("Bitta dasturxon atrofida", "Around one table", "За одним столом", "围坐一桌", "한 식탁에 둘러앉아", "ひとつの食卓を囲んで", "Aynı sofranın etrafında", "حول مائدة واحدة", "Rund um einen Tisch", "Autour d’une même table"),
    T("Retseptini o‘rganing", "Learn the recipe", "Узнайте рецепт", "学习食谱", "레시피를 배워보세요", "レシピを学ぶ", "Tarifini öğrenin", "تعلّموا الوصفة", "Das Rezept lernen", "Apprenez la recette"),
    T("Yoqimli ishtaha!", "Enjoy your meal", "Приятного аппетита", "请慢用", "맛있게 드세요", "召し上がれ", "Afiyet olsun", "بالهناء والشفاء", "Guten Appetit", "Bon appétit"),
  ],
};
const tag = (s) => `#${s.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]/gu, "")}`;
/** The city as `lang` writes it; a town we do not know stays as it was typed. */
export const cityName = (city, lang) => (Object.hasOwn(CITIES, city) ? CITIES[city][lang] : city);
export const hashtags = (city, lang) => [...new Set([tag(cityName(city, lang)), tag(COUNTRY[lang]), tag(cityName(city, "en")), "#Uzbekistan", "#SilkRoad"])];

export function templatePromo({ kind, city, name, lines, langs }) {
  return Object.fromEntries(langs.map((l) => {
    const hook = HOOK[kind][l].replace("{city}", cityName(city, l)), said = LINES[kind].slice(0, lines).map((x) => x[l]);
    return [l, { hook, lines: Array.from({ length: lines }, (_, i) => said[i] ?? ""), cta: (kind === MEMORY ? MEMORY_CTA : CTA)[l], caption: [hook, name, said.slice(0, 2).join(". "), (kind === MEMORY ? MEMORY_CTA : CTA)[l]].filter(Boolean).join("\n"), hashtags: hashtags(city, l) }];
  }));
}
