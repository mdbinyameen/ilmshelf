import test from "node:test";
import assert from "node:assert/strict";
import { createMatcher, normalizeArabic } from "./core.js";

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
