import test from "node:test";
import assert from "node:assert/strict";
import { reciteStep as step } from "./recite.js";

const reciteStep = (...given) => { const { at, missed } = step(...given); return { at, missed }; };

const words = "ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ مَٰلِكِ يَوۡمِ ٱلدِّينِ إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ".split(" ");
test("words are shown as they are said, on into the next ayah", () => {
  assert.deepEqual(reciteStep(words, 0, "الحمد"), { at: 1, missed: [] });
  assert.deepEqual(reciteStep(words, 0, "الحمد لله رب العالمين الرحمن"), { at: 5, missed: [] });
  // The next phrase starts where the last one ended. Letters that sound alike are forgiven.
  assert.deepEqual(reciteStep(words, 6, ["كلام اخر", "مالك يوم الضين"]), { at: 9, missed: [] });
});
test("a word that was left out is marked, and other speech shows nothing", () => {
  assert.deepEqual(reciteStep(words, 0, "الحمد لله العالمين"), { at: 4, missed: [2] });
  assert.equal(reciteStep(words, 0, "ذهبت الى السوق صباحا").at, 0);
});
test("words that the Quran joins and speech services write apart still match", () => {
  const joined = "يَٰٓأَيُّهَا ٱلنَّاسُ ٱعۡبُدُواْ رَبَّكُمُ".split(" ");
  assert.equal(reciteStep(joined, 0, "يا ايها الناس اعبدوا ربكم").at, 4);
});
test("words that do not fit are counted, so the reader can be told", () => {
  assert.equal(step(words, 0, "ذهبت الى السوق").rest, 3);
  assert.equal(step(words, 0, "الحمد لله رب").rest, 0);
  assert.equal(step(words, 0, "الحمد لله ذهبت الى السوق").rest, 3);
});
