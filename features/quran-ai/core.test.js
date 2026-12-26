import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { createFollower, createMatcher, matchReading, normalizeArabic, speakNext } from "./core.js";

const verse = (arabic, surah, ayah) => ({ arabic, surah, ayah });
const verses = [
  verse("قُلۡ هُوَ ٱللَّهُ أَحَدٌ", 112, 1),
  verse("ٱللَّهُ ٱلصَّمَدُ", 112, 2),
  verse("ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ", 1, 2),
  verse("ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ", 1, 3),
  verse("مَٰلِكِ يَوۡمِ ٱلدِّينِ", 1, 4),
  verse("فَبِأَيِّ ءَالَآءِ رَبِّكُمَا تُكَذِّبَانِ", 55, 13),
  verse("فَبِأَيِّ ءَالَآءِ رَبِّكُمَا تُكَذِّبَانِ", 55, 16),
  verse("وَأَقِيمُواْ ٱلصَّلَوٰةَ وَءَاتُواْ ٱلزَّكَوٰةَ وَٱرۡكَعُواْ مَعَ ٱلرَّٰكِعِينَ", 2, 43),
];
const match = createMatcher(verses);

test("everyday spelling finds the Uthmani verse", () => {
  assert.equal(match("قل هو الله احد").verse, verses[0]);
  assert.equal(match("الحمد لله رب العالمين").verse, verses[2]);
  assert.equal(match("مالك يوم الدين").verse, verses[4]);
  assert.equal(match("واقيموا الصلاة واتوا الزكاة واركعوا مع الراكعين").verse, verses[7]);
});
test("part of a verse is enough when it is distinctive", () =>
  assert.equal(match("واركعوا مع الراكعين").verse, verses[7]));
test("repeated verses are never guessed", () => {
  const found = match("فبأي آلاء ربكما تكذبان");
  assert.equal(found.status, "ambiguous");
  assert.equal(found.verse, null);
  assert.deepEqual(found.candidates, [verses[5], verses[6]]);
});
test("unrelated, short and non-Arabic input is not matched", () => {
  for (const text of ["hello", "", "ما", "ذهبت الى السوق لشراء الخبز والحليب صباحا"])
    assert.equal(match(text).status, "unknown", text);
});
test("marks are removed before matching", () => assert.equal(normalizeArabic("قُلۡ هُوَ"), "قل هو"));
test("a picture with noise lines still gives the right verse", () => {
  const found = matchReading(match, "م سم صض مور الر 2\nواركعوا مع الراكعين\n713 ٍِ 22 ءد");
  assert.equal(found.verse, verses[7]);
});
test("two verses in one picture are offered, not guessed", () => {
  const found = matchReading(match, "الحمد لله رب العالمين\nمالك يوم الدين");
  assert.equal(found.verse, null);
  assert.deepEqual(new Set(found.candidates), new Set([verses[2], verses[4]]));
});
test("noise alone finds nothing", () => assert.equal(matchReading(match, "سس ضضض ططظ\n12 غغ ثثث").verse, null));
test("a scrap of letters from a longer verse is not enough", () =>
  assert.equal(matchReading(match, "ءاتوا الزك").verse, null));

const library = new URL("../../public/quran/verses.json", import.meta.url);
const built = existsSync(library);
const quran = (built ? JSON.parse(readFileSync(library)) : [])
  .flatMap((chapter, i) => chapter.map(([arabic], j) => verse(arabic, i + 1, j + 1)));
const matchAll = createMatcher(quran);
test("random letters are hardly ever taken for a verse", { skip: !built && "library not built" }, () => {
  let seed = 7;
  const random = (n) => (seed = (seed * 16807) % 2147483647) % n;
  const letters = [...normalizeArabic(quran.map(({ arabic }) => arabic).join(""))].filter((c) => c !== " ");
  const some = (n, make, gap) => Array.from({ length: 1 + random(n) }, make).join(gap);
  const noise = () => some(5, () => some(5, () => some(5, () => letters[random(letters.length)], ""), " "), "\n");
  const found = Array.from({ length: 300 }, () => matchReading(matchAll, noise()));
  assert.equal(found.filter(({ verse }) => verse).length, 0);
  assert.ok(found.filter(({ candidates }) => candidates.length).length < 20);
});
// Speech results grow word by word, in everyday spelling.
const recite = (surah, from, to, follow = createFollower(matchAll)) => {
  const words = [], order = [];
  for (const { arabic } of quran.filter((v) => v.surah === surah && v.ayah >= from && v.ayah <= to))
    for (const word of normalizeArabic(arabic).split(" ")) {
      words.push(word);
      const found = follow(words.join(" "));
      const name = found && found.surah + ":" + found.ayah;
      if (name && name !== order.at(-1)) order.push(name);
    }
  return order;
};
const span = (surah, from, to) => Array.from({ length: to - from + 1 }, (_, i) => surah + ":" + (from + i));

test("a recitation is followed verse by verse before it ends", { skip: !built && "library not built" }, () => {
  assert.deepEqual(recite(1, 2, 7), span(1, 2, 7));
  assert.deepEqual(recite(2, 255, 257), span(2, 255, 257));
  assert.deepEqual(recite(67, 1, 6), span(67, 1, 6));
});
test("repeated verses are followed in their place", { skip: !built && "library not built" }, () => assert.deepEqual(recite(55, 10, 18), span(55, 10, 18)));
test("a long verse is found while it is still being recited", { skip: !built && "library not built" }, () => {
  const follow = createFollower(matchAll), words = normalizeArabic(quran.find((v) => v.surah === 2 && v.ayah === 255).arabic).split(" ");
  const at = words.findIndex((_, i) => follow(words.slice(0, i + 1).join(" ")));
  assert.ok(at > 0 && at < words.length / 2, "found after " + (at + 1) + " of " + words.length + " words");
});
test("ordinary speech is not taken for a verse", { skip: !built && "library not built" }, () => {
  const follow = createFollower(matchAll);
  const words = "ذهبت الى السوق لشراء الخبز والحليب صباحا ثم رجعت الى البيت".split(" ");
  words.forEach((_, i) => assert.equal(follow(words.slice(0, i + 1).join(" ")), null));
});
test("a lower guess helps with the next verse, but cannot jump elsewhere alone", { skip: !built && "library not built" }, () => {
  const sound = createMatcher(quran, true), follow = createFollower(matchAll, sound);
  assert.equal(follow(["الحمد لله رب العالمين"], true).ayah, 2);
  assert.equal(follow(["كلام غير واضح", "الرحمن الرحيم"], true).ayah, 3);
  // Letters that sound alike are forgiven for the verse that is due.
  assert.equal(follow(["مالك يوم الضين"], true).ayah, 4);
  // Part of a verse from somewhere else needs the best guess, or two guesses, and then a second result.
  const heard = (words, agree) => follow([agree ? words : "كلام غير واضح هنا", words]);
  assert.equal(heard("تبارك الذي بيده الملك وهو"), null);
  assert.equal(heard("تبارك الذي بيده الملك وهو على"), null);
  assert.equal(heard("تبارك الذي بيده الملك وهو على كل", true), null);
  assert.equal(heard("تبارك الذي بيده الملك وهو على كل شيء", true).surah, 67);
});

test("ayahs missed while a translation plays do not stop the next ones", { skip: !built && "library not built" }, () => {
  const follow = createFollower(matchAll), text = (ayah) => quran.find((v) => v.surah === 78 && v.ayah === ayah).arabic;
  // The first ayah was found in another way, such as a tap. A short next one is then enough.
  follow.from(quran.find((v) => v.surah === 78 && v.ayah === 1));
  assert.equal(follow(text(2)).ayah, 2);
  // Ayahs 3 and 4 were recited while the microphone waited.
  assert.equal(follow(text(5), true).ayah, 5);
  assert.equal(follow(text(6), true).ayah, 6);
});

test("the place is found again after many short ayahs passed during a translation", { skip: !built && "library not built" }, () => {
  for (const [surah, before, after] of [[78, 2, 9], [77, 1, 8], [87, 1, 6], [80, 3, 11], [91, 1, 7]]) {
    const follow = createFollower(matchAll, createMatcher(quran, true)), at = (ayah) => quran.find((v) => v.surah === surah && v.ayah === ayah);
    follow.from(at(before));
    assert.equal(follow(normalizeArabic(at(after).arabic), true), at(after), surah + ":" + after);
  }
});
test("no ayah is left out of the translation, unless too much is waiting", () => {
  const text = (verse) => verse.english, verses = [1, 2, 3, 4, 5].map((ayah) => ({ surah: 112, ayah, english: "x".repeat(ayah === 5 ? 90 : 10) }));
  const ayahs = (list) => list.map(({ ayah }) => ayah);
  assert.deepEqual(ayahs(speakNext([verses[1]], verses, 1, 2, text)), [2, 3]);
  assert.deepEqual(ayahs(speakNext([], verses, 0, 3, text)), [2, 3, 4]);
  assert.deepEqual(ayahs(speakNext([], verses, 3, 0, text)), [1]);
  assert.deepEqual(ayahs(speakNext([verses[1], verses[2]], verses, 2, 4, text, 100)), [4, 5]);
  assert.deepEqual(ayahs(speakNext([], verses, 3, 4, text, 50)), [5]);
});
