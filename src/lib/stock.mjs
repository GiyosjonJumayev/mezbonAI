// Real photos for the sample offers of a demonstration, from Wikimedia Commons, fetched and kept by the server like
// the photos of places (see http/sights.mjs) and always shown with their author and licence. Chosen by eye: crafts,
// food and roads of Uzbekistan as they are, nothing generated. Photos that show a named, real craftsperson's own
// workshop are left out, so no sample provider looks like that person.
// A listing refers to one of them as "@id" in its photos; a place's photo can be used the same way ("@registon").

export const STOCK = {
  xcarpet1: "Silk Carpet Workshop, Khiva (480769).jpg",
  xcarpet2: "Silk Carpet Weavers (3968809028).jpg",
  xcarpet3: "Silk Carpet under Construction - Yodgorlik (Souvenir) Silk Factory - Margilon - Uzbekistan (7551505388).jpg",
  xbread1: "An Uzbek woman baking bread in a tandoor1.jpg",
  xbread2: "An Uzbek woman baking bread in a tandoor.jpg",
  xbread3: "Baking bread in a tandoor.jpg",
  xbread4: "Tandir nonlarini ko‘rsatayotgan novvoy.jpg",
  xbread5: "Tandirda non pishirish jarayoni.jpg",
  xplov1: "Plov with lamb and carrots in ceramic bowl.jpg",
  xplov2: "Plov.jpg",
  xplov3: "10 kg plov at wedding ceremony.jpg",
  xplov4: "Palov ko‘tarayotgan xizmatchi.jpg",
  xplov5: "Central Asian Plov Centre in Tashkent.jpg",
  xikat1: "Woman Weaving Silk - Yodgorlik (Souvenir) Silk Factory - Margilon - Uzbekistan (7551467370).jpg",
  xikat2: "Man Threading Yellow Silk - Yodgorlik (Souvenir) Silk Factory - Margilon - Uzbekistan (7551268154).jpg",
  xikat3: "Bolts of Silk on Display - Yodgorlik (Souvenir) Silk Factory - Margilon - Uzbekistan (7553441596).jpg",
  xikat4: "Silk Cocoons in Hand - Yodgorlik (Souvenir) Silk Factory - Margilon - Uzbekistan (7551221394).jpg",
  xikat5: "Woman Spinning Silk Thread - Yodgorlik (Souvenir) Silk Factory - Margilon - Uzbekistan (7551147726).jpg",
  xsuzani1: "Guijdouvan-Atelier de broderie (1).jpg",
  xsuzani2: "Boukhara-Brodeur de suzani (1).jpg",
  xsuzani3: "Boukhara-Broderie suzani en cours.jpg",
  xsuzani4: "Boukhara-Suzani (1).jpg",
  xsuzani5: "Guijdouvan-Atelier de broderie (2).jpg",
  xcopper1: "Бухара, кукельдаш, ремесленник (3).jpg",
  xcopper2: "Бухара, кукельдаш, ремесленник (4).jpg",
  xcopper3: "Boukhara-Graveur.jpg",
  xwood1: "Artisanat et tourisme (Khiva, Ouzbékistan) (5606264361).jpg",
  xwood2: "Djouma mosque column detail 5.JPG",
  xpot1: "Rishton kulolchilik sanʼati.jpg",
  xpot2: "Rishton Ceramics ac (1).jpg",
  xpot3: "Rishton Ceramics ac (2).jpg",
  xpot4: "Rishton Ceramics ac (3).jpg",
  xpot5: "Rishton-Keramik.JPG",
  xpot6: "Lagan2024.jpg",
  xrishton: "Риштан. Риштанская улица (3).jpg",
  xroad1: "M39 Highway in Uzbekistan near Jomboy.jpg",
  xroad2: "Шоссе Ташкент - Денау 01.JPG",
};

/**
 * Photos for a sample offer by its kind and region; offers of the same kind take turns, so three potters in one
 * town do not show the same plate. The first photo is the cover.
 */
const SETS = {
  carpet: [["xcarpet1", "xcarpet2", "xcarpet3"]],
  bread: [["xbread1", "xbread2", "xbread3", "xbread4"]],
  "cooking:buxoro": [["xplov1", "xplov2", "xbread3"]],
  "cooking:samarqand": [["xplov3", "xplov4", "xbread5"]],
  cooking: [["xplov5", "xbread4", "xplov2"]],
  ikat: [["xikat1", "xikat2", "xikat3", "xikat4", "xikat5"]],
  embroidery: [["xsuzani1", "xsuzani2", "xsuzani3", "xsuzani4", "xsuzani5"]],
  metal: [["xcopper1", "xcopper3", "xcopper2"]],
  wood: [["xwood1", "xwood2", "jumamasjid"]],
  pottery: [["xpot1", "xpot2", "xpot3", "xpot4"], ["xpot6", "xpot3", "xpot5"], ["xpot4", "xpot1", "xpot6"], ["xpot5", "xpot2", "xpot4"]],
  village: [["xrishton", "xbread2", "xpot2"]],
  ticket: [["registon", "shohizinda", "guramir"]],
  "tour:buxoro": [["kalon", "labihovuz", "chorminor"]],
  "tour:xorazm": [["ichonqala", "kaltaminor", "konyaark"]],
  tour: [["registon", "shohizinda", "bibixonim"]],
  transfer: [["xroad1", "xroad2", "kalon"]],
};
export function stockFor(category, region, turn = 0) {
  const sets = SETS[`${category}:${region}`] ?? SETS[category];
  return sets ? sets[turn % sets.length].map((id) => `@${id}`) : [];
}
