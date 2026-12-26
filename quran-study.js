import names from "./tools/surah-names.json" with { type: "json" };

const stories = [
  [
    "Adam",
    "2:31",
    "Allah taught Adam the names before asking the angels about them.",
    "Who was taught the names?",
    "Nuh",
    "Musa",
  ],
  [
    "Nuh",
    "11:40",
    "When the flood came, Nuh was commanded to carry pairs aboard the ark along with those who believed.",
    "Who received instructions about the ark?",
    "Yusuf",
    "Hud",
  ],
  [
    "Ibrahim",
    "2:127",
    "While raising the foundations of the House with Ismail, Ibrahim asked Allah to accept their work.",
    "Who raised the foundations with Ismail?",
    "Dawud",
    "Isa",
  ],
  [
    "Yusuf",
    "12:47",
    "Interpreting the king’s dream, Yusuf advised keeping grain in its ears to prepare for the lean years.",
    "Who advised storing grain after seven years of sowing?",
    "Musa",
    "Yunus",
  ],
  [
    "Musa",
    "26:63",
    "As Pharaoh’s forces drew near, Allah told Musa to strike the sea with his staff. The waters parted.",
    "Who struck the sea with his staff?",
    "Harun",
    "Ayyub",
  ],
  [
    "Sulayman",
    "27:18",
    "An ant warned its colony to enter their homes as Sulayman and his army approached. He smiled and prayed in gratitude.",
    "Which prophet heard the ant’s warning?",
    "Ibrahim",
    "Zakariyya",
  ],
  [
    "Yunus",
    "21:87",
    "In darkness, the prophet known as the Man of the Fish called on Allah and acknowledged his wrongdoing.",
    "Who is called the Man of the Fish?",
    "Yusuf",
    "Dawud",
  ],
  [
    "Ayyub",
    "21:83",
    "Ayyub spoke of his suffering and called upon Allah’s mercy. The next verse describes the relief he received.",
    "Who appealed for mercy during his affliction in 21:83?",
    "Ismail",
    "Nuh",
  ],
  [
    "Zakariyya",
    "19:7",
    "After Zakariyya prayed for an heir in old age, he received news of a son named Yahya.",
    "Who received the news of Yahya’s birth?",
    "Yunus",
    "Musa",
  ],
  [
    "Isa",
    "19:30",
    "When Maryam pointed to her child, Isa spoke from the cradle and identified himself as a servant of Allah.",
    "Who spoke from the cradle in Surah Maryam?",
    "Yahya",
    "Ibrahim",
  ],
];

// Ayahs on war, punishment, marriage law and the Fire need their context or a tafsir, so they are not shown on their own or asked about in a quiz.
export const AYAH_NEEDS_CONTEXT = /kill|slay|slain|fight|fought|strike|struck|smite|captive|jiz|tax|amputat|cut off|crucif|lash|flog|adulter|fornic|tilth|menstruat|divorc|intercourse|concubin|slave|right hands? possess|wives|polythe|disbeliev|den(?:y|ied|iers)|hypocrit|jew|christian|people of the book|children of israel|apost|curse|punish|torment|hell|\bfire\b|blaz|destroy|enem|allies|war\b|battle|sword|blood|retaliat|retribution|hit them|beat them|caretakers of women|in charge of women/i;

export function studyCards(rows) {
  const facts = [],
    quizzes = [];
  const index = "https://quran.com/surahs";
  function add(key, title, text, question, answer, b, c, source, url, ref) {
    const info = { text, source, url, ref };
    if (title) facts.push({ ...info, type: 2, title, id: "fact-" + key });
    const choices = [String(b), String(c)];
    let seed = 0;
    for (const char of key) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
    choices.splice(seed % 3, 0, String(answer));
    quizzes.push({
      ...info,
      type: 4,
      id: "quiz-" + key,
      title: question,
      answer: String(answer),
      choices,
    });
  }
  for (const [name, ref, text, q, b, c] of stories)
    add(
      name,
      "The story of " + name,
      text,
      q,
      name,
      b,
      c,
      "Quran " + ref,
      "https://quran.com/" + ref.replace(":", "/"),
      ref,
    );
  for (const [key, title, q, a, b, c, text] of [
    [
      "chapters",
      "The Quran’s chapters",
      "How many surahs are in the Quran?",
      114,
      110,
      120,
      "The 114 surahs begin with Al-Fatihah and end with An-Nas.",
    ],
    [
      "verses",
      "Counting ayahs",
      "How many numbered ayahs are in this edition?",
      6236,
      6234,
      6240,
      "This edition follows the Kufan count of 6,236 ayahs. Verse divisions vary by counting tradition.",
    ],
    [
      "animals",
      "Animals in surah titles",
      "How many surahs have animal titles, including cattle and insects?",
      6,
      5,
      8,
      "The six are the Cow, Cattle, Bee, Ants, Spider and Elephant. This counts titles, not every species mentioned.",
    ],
    [
      "makki",
      "Makki surahs",
      "In the common classification, how many surahs are Makki?",
      86,
      28,
      80,
      "A common classification places 86 surahs before the Hijrah. Some classifications differ.",
    ],
    [
      "madani",
      "Madani surahs",
      "How many surahs are Madani in the commonly used classification?",
      28,
      26,
      30,
      "The common count is 28 Madani surahs. Madani refers to the period after the Hijrah.",
    ],
    [
      "prophets",
      "Prophets by name",
      "How many prophets are traditionally counted by name in the Quran?",
      25,
      24,
      28,
      "The traditional list includes 25 named prophets. Quran 4:164 also mentions messengers whose stories were not related.",
    ],
  ])
    add(key, title, text, q, a, b, c, key === "prophets" ? "Quran 4:164" : "Surahs of the Quran", key === "prophets" ? "https://quran.com/4/164" : index, key === "prophets" ? "4:164" : undefined);
  const seen = new Set();
  const excerpts = new Map();
  rows.forEach((chapter, i) =>
    chapter.forEach(([, text]) => {
      const words = text.trim().split(/\s+/);
      for (let start = 0; start + 8 <= words.length; start++) {
        const prefix = words.slice(start, start + 8).join(" ");
        const prior = excerpts.get(prefix);
        excerpts.set(prefix, prior === undefined || prior === i ? i : -1);
      }
    }),
  );
  rows.forEach((chapter, i) => {
    const name = names[i],
      n = chapter.length;
    add(
      "length-" + i,
      name + " in the Quran",
      "Surah " +
        (i + 1) +
        ", " +
        name +
        ", has " +
        n +
        " numbered ayahs in this edition.",
      "How many ayahs are in " + name + "?",
      n,
      n + 2,
      n > 4 ? n - 2 : n + 1,
      "Quran · " + name,
      index,
      i + 1 + ":1",
    );
    chapter.forEach(([, english], j) => {
      const words = english.trim().split(/\s+/);
      if (words.length < 8 || AYAH_NEEDS_CONTEXT.test(english)) return;
      const quote = words.slice(0, 15).join(" ");
      if (excerpts.get(words.slice(0, 8).join(" ")) !== i || seen.has(quote))
        return;
      seen.add(quote);
      const ref = i + 1 + ":" + (j + 1);
      if (j % 3 === 1 && words.length >= 14) {
        const next = words.slice(8, 12).join(" ");
        const options = [
          ...new Set(
            [1, 2, 3, 4]
              .filter((step) => !AYAH_NEEDS_CONTEXT.test(chapter[(j + step) % n][1]))
              .map((step) =>
                chapter[(j + step) % n][1]
                  .trim()
                  .split(/\s+/)
                  .slice(8, 12)
                  .join(" "),
              )
              .filter(
                (value) => value !== next && value.split(" ").length === 4,
              ),
          ),
        ];
        if (options.length >= 2) {
          add(
            "next-" + ref,
            null,
            "In this translation the passage continues with “" + next + "”.",
            "What follows “" +
              words.slice(0, 8).join(" ") +
              "” in " +
              name +
              " " +
              ref +
              "?",
            next,
            options[0],
            options[1],
            "Quran " + ref,
            "https://quran.com/" + ref.replace(":", "/"),
            ref,
          );
          return;
        }
      }
      const others = names.filter((_, k) => k !== i);
      const pos = (j * 17 + i) % others.length;
      add(
        ref,
        null,
        "Read " + name + " " + ref + " with the surrounding ayahs for context.",
        "Which surah contains “" +
          quote +
          (words.length > 15 ? "…" : "") +
          "”?",
        name,
        others[pos],
        others[(pos + 1) % others.length],
        "Quran " + ref,
        "https://quran.com/" + ref.replace(":", "/"),
        ref,
      );
    });
  });
  // Distribute narrative and topic cards between chapter facts.
  const topics = facts.splice(0, stories.length + 6);
  topics.forEach((fact, i) => facts.splice(i * 8, 0, fact));
  // Stable shuffle keeps different surahs together in the same study session.
  let seed = 2026;
  for (let i = quizzes.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [quizzes[i], quizzes[j]] = [quizzes[j], quizzes[i]];
  }
  return { facts, quizzes };
}
