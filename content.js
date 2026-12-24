import records from "./history.json" with { type: "json" };
export const types = ["Ayah", "Hadith", "Fact", "History", "Quiz"];
export const labels = [
  "Ayah of the day",
  "Hadith of the day",
  "Islamic fact",
  "Today in history",
  "Daily quiz",
];
const ayat = [
  [
    "94:5",
    "Ash-Sharh",
    "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا",
    "For indeed, with hardship comes ease.",
  ],
  [
    "93:11",
    "Ad-Duha",
    "وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ",
    "And speak of the blessing of your Lord.",
  ],
  [
    "96:1",
    "Al-‘Alaq",
    "اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ",
    "Read in the name of your Lord who created.",
  ],
  [
    "55:13",
    "Ar-Rahman",
    "فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ",
    "Which of your Lord’s blessings will you both deny?",
  ],
  ["112:1", "Al-Ikhlas", "قُلْ هُوَ اللَّهُ أَحَدٌ", "Say, He is Allah, the One."],
  [
    "53:39",
    "An-Najm",
    "وَأَنْ لَيْسَ لِلْإِنْسَانِ إِلَّا مَا سَعَىٰ",
    "And each person will have only what they strive for.",
  ],
  [
    "97:3",
    "Al-Qadr",
    "لَيْلَةُ الْقَدْرِ خَيْرٌ مِنْ أَلْفِ شَهْرٍ",
    "The Night of Decree is better than a thousand months.",
  ],
  [
    "2:152",
    "Al-Baqarah",
    "فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ",
    "Remember Me and I will remember you. Give thanks to Me and do not be ungrateful to Me.",
  ],
  [
    "93:5",
    "Ad-Duha",
    "وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ",
    "Your Lord will surely give to you until you are content.",
  ],
  ["89:27", "Al-Fajr", "يَا أَيَّتُهَا النَّفْسُ الْمُطْمَئِنَّةُ", "O soul at peace!"],
  ["112:2", "Al-Ikhlas", "اللَّهُ الصَّمَدُ", "Allah, the One on whom all depend."],
  [
    "94:6",
    "Ash-Sharh",
    "إِنَّ مَعَ الْعُسْرِ يُسْرًا",
    "Indeed, with hardship comes ease.",
  ],
  [
    "20:114",
    "Ta-Ha",
    "وَقُلْ رَبِّ زِدْنِي عِلْمًا",
    "And say, “My Lord, increase me in knowledge.”",
    true,
  ],
  [
    "13:28",
    "Ar-Ra‘d",
    "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ",
    "Surely, hearts find peace in the remembrance of Allah.",
    true,
  ],
].map(([ref, name, ar, text, excerpt]) => ({
  ar,
  text,
  excerpt,
  source: "Surah " + name + " · " + ref,
  url: "https://quran.com/" + ref.replace(":", "/"),
}));
const hadith = [
  [
    6114,
    "True strength",
    "The Prophet ﷺ taught that true strength lies in controlling yourself when you feel angry.",
  ],
  [
    1,
    "Begin with intention",
    "The Prophet ﷺ taught that the reward for our actions depends on what we intended.",
  ],
  [
    6018,
    "Words and hospitality",
    "The Prophet ﷺ encouraged believers to speak well or remain silent, honour their guests and avoid hurting their neighbours.",
  ],
  [
    2594,
    "A gentle approach",
    "The Prophet ﷺ taught that gentleness beautifies whatever it touches, and its absence leaves a flaw.",
  ],
  [
    5027,
    "Passing on knowledge",
    "The Prophet ﷺ described those who learn the Quran and teach it as the best among us.",
  ],
  [
    13,
    "Wanting good for others",
    "The Prophet ﷺ linked faith to wishing for your brother the same good you wish for yourself.",
  ],
  [
    69,
    "Make learning easier",
    "The Prophet ﷺ encouraged people to make things easy and to give glad tidings that draw people closer.",
  ],
  [
    2989,
    "Charity on the road",
    "The Prophet ﷺ counted a kind word, a step towards prayer and clearing harm from a path as acts of charity.",
  ],
  [
    6011,
    "Like a single body",
    "The Prophet ﷺ compared believers in their mutual care to a body. When one part hurts, the whole body feels it.",
  ],
  [
    6464,
    "Small, steady deeds",
    "The Prophet ﷺ taught that Allah loves deeds done consistently, even when they are small.",
  ],
  [
    2363,
    "Water for a thirsty dog",
    "The Prophet ﷺ told of a man who drew water for a thirsty dog. Allah appreciated his kindness and forgave him.",
  ],
  [
    10,
    "Safety in words and deeds",
    "The Prophet ﷺ described a Muslim as someone from whose tongue and hands other Muslims are safe.",
  ],
  [
    6094,
    "A habit of honesty",
    "The Prophet ﷺ taught that truthfulness leads to righteousness, and righteousness leads to Paradise.",
  ],
  [
    8,
    "The five pillars",
    "The Prophet ﷺ described Islam as built on testimony of faith, prayer, zakat, pilgrimage and fasting in Ramadan.",
  ],
].map(([n, title, text]) => ({
  title,
  text,
  source: n === 2594 ? "Sahih Muslim 2594a" : "Sahih al-Bukhari " + n,
  // The packaged Muslim edition numbers this narration 6602.
  place: n === 2594 ? ["muslim", "6602"] : ["bukhari", String(n)],
  url: "https://sunnah.com/" + (n === 2594 ? "muslim:2594a" : "bukhari:" + n),
}));
const lessons = [
  [
    "97:3",
    "A night beyond a lifetime",
    "The Quran describes Laylat al-Qadr as better than a thousand months. That is more than 83 years.",
    "How many months does Surah Al-Qadr mention?",
    "1,000",
    "100",
    "500",
  ],
  [
    "2:185",
    "The month of revelation",
    "The Quran identifies Ramadan as the month in which the Quran was sent down as guidance for humanity.",
    "In which month was the Quran sent down?",
    "Ramadan",
    "Muharram",
    "Shawwal",
  ],
  [
    "9:36",
    "Four sacred months",
    "The Quran describes a year of twelve months, four of which are sacred.",
    "How many months are sacred?",
    "Four",
    "Two",
    "Six",
  ],
  [
    "2:144",
    "The direction of prayer",
    "The Quran instructs believers to face Al-Masjid al-Haram, the Sacred Mosque in Makkah, in prayer.",
    "Which mosque do Muslims face in prayer?",
    "Al-Masjid al-Haram",
    "Al-Masjid an-Nabawi",
    "Al-Aqsa",
  ],
  [
    "19:16",
    "A chapter named Maryam",
    "The nineteenth surah bears Maryam’s name. Verse 16 begins her story with her withdrawal to a place in the east.",
    "Which surah is named after the mother of Isa?",
    "Maryam",
    "An-Nisa",
    "Al-Ma’idah",
  ],
  [
    "27:18",
    "A warning in the valley",
    "Surah An-Naml describes an ant warning the colony to take shelter as Sulayman and his army approached.",
    "Which prophet approached the valley of ants?",
    "Sulayman",
    "Nuh",
    "Musa",
  ],
  [
    "16:68",
    "Homes in the mountains",
    "Surah An-Nahl describes Allah inspiring bees to make homes in mountains, trees and structures people build.",
    "Which creature gives Surah An-Nahl its name?",
    "The bee",
    "The spider",
    "The ant",
  ],
  [
    "12:4",
    "A dream of eleven stars",
    "Yusuf told his father of a dream in which eleven stars, the sun and the moon bowed before him.",
    "How many stars did Yusuf see in his dream?",
    "Eleven",
    "Seven",
    "Twelve",
  ],
  [
    "18:25",
    "The sleepers of the cave",
    "Surah Al-Kahf describes the companions staying in the cave for three hundred years plus nine.",
    "Which surah tells the story of the people of the cave?",
    "Al-Kahf",
    "Al-Fajr",
    "Al-Fil",
  ],
  [
    "2:158",
    "Two landmarks of pilgrimage",
    "The Quran names Safa and Marwah among the symbols of Allah. Pilgrims walk between them during sa‘i.",
    "Between which landmarks do pilgrims perform sa‘i?",
    "Safa and Marwah",
    "Mina and Arafat",
    "Uhud and Hira",
  ],
  [
    "17:1",
    "The night journey",
    "The opening verse of Al-Isra describes a night journey from the Sacred Mosque to the Farthest Mosque.",
    "Where did the night journey from Makkah lead?",
    "Al-Aqsa",
    "Mount Uhud",
    "Quba Mosque",
  ],
  [
    "2:260",
    "Ibrahim and the birds",
    "When Ibrahim asked how Allah brings the dead to life, Allah instructed him to take four birds.",
    "How many birds was Ibrahim told to take?",
    "Four",
    "Three",
    "Seven",
  ],
  [
    "20:114",
    "A prayer for knowledge",
    "Surah Ta-Ha teaches a short prayer asking Allah to increase one’s knowledge.",
    "What does the prayer “Rabbi zidni ilma” ask for?",
    "More knowledge",
    "More time",
    "More wealth",
  ],
  [
    "5:6",
    "Preparing for prayer",
    "The Quran describes washing the face and arms, wiping the head and washing the feet when preparing for prayer.",
    "Which surah describes ablution in verse six?",
    "Al-Ma’idah",
    "Al-Fatihah",
    "Al-Ikhlas",
  ],
];
const facts = lessons.map(([ref, title, text]) => ({
  title,
  text,
  source: "Quran " + ref,
  url: "https://quran.com/" + ref.replace(":", "/"),
}));
const quizzes = lessons.map(([ref, t, text, title, answer, b, c], i) => {
  const choices = [answer, b, c];
  choices.unshift(...choices.splice(3 - ((i + 1) % 3)));
  return { ...facts[i], title, choices, answer };
});
const history = [
  {
    year: 622,
    title: "The Hijrah",
    text: "Prophet Muhammad ﷺ and his followers migrated from Makkah to Madinah. This year marks the beginning of the Islamic calendar.",
    source: "The Metropolitan Museum of Art",
    url: "https://www.metmuseum.org/toah/ht/06/wap.html",
  },
  {
    year: 762,
    title: "The round city of Baghdad",
    text: "The Abbasids established Baghdad as their capital. Its circular plan gave the city one of its best-known names.",
    source: "The Metropolitan Museum of Art",
    url: "https://artistproject.metmuseum.org/toah/ht/06/wam.html",
  },
  {
    day: "12/20",
    year: 1522,
    title: "Negotiations at Rhodes",
    text: "After months of siege, leaders of the Knights Hospitaller met Ottoman Sultan Suleiman to discuss surrender on the island of Rhodes.",
    source: "Siege of Rhodes · PDF",
    url: "https://www.stmoderna.it/uploads/pubblicazioni/1066/UnOspitalierobozza4.pdf#page=91",
  },
  ...records.map(([day, year, text]) => ({
    day,
    year,
    text,
    credit: true,
    source: "Wikipedia · On this day",
    url:
      "https://en.wikipedia.org/wiki/" +
      new Date(2024, day.split("/")[0] - 1, 1).toLocaleString("en", {
        month: "long",
      }) +
      "_" +
      day.split("/")[1],
  })),
];
export const groups = [ayat, hadith, facts, history, quizzes].map(
  (list, type) =>
    list.map((card, i) => ({
      ...card,
      type,
      id: type + "-" + (type === 3 ? card.year + "-" + card.day : i),
    })),
);
export const dayNumber = (d) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
export function daily(d) {
  const n = dayNumber(d) - dayNumber(new Date(2026, 11, 20));
  const pick = (list, k) =>
    list[((k % list.length) + list.length) % list.length];
  return groups.map((list, i) => {
    if (i !== 3) return pick(list, n + [0, 3, 5, 0, 2][i]);
    const exact = list.filter(
      (x) => x.day === d.getMonth() + 1 + "/" + d.getDate(),
    );
    return exact.length
      ? pick(exact, d.getFullYear())
      : { ...pick(list, n), fallback: true };
  });
}
