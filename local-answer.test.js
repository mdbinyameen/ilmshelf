import test from "node:test";
import assert from "node:assert/strict";
import { answerQuestion } from "./local-answer.js";

const quranRows = Array.from({ length: 114 }, (_, i) =>
  Array.from({ length: i === 1 ? 286 : 1 }, () => ["Arabic", "Meaning"]),
);

test("answers Quran counts from the supplied local edition", () => {
  const result = answerQuestion("How many ayahs are in Al-Baqarah?", { quranRows });
  assert.equal(result.answer, "Surah Al-Baqarah has 286 numbered ayahs in this local edition.");
  assert.equal(result.citations[0].href, "quran/2:1");
});

test("uses local study facts for named prophets", () => {
  const result = answerQuestion("How many prophets?", {
    quranRows,
    studyPool: {
      facts: [{
        title: "Prophets by name",
        text: "The traditional list includes 25 named prophets. Quran 4:164 also mentions messengers whose stories were not related.",
        source: "Quran study notes",
        ref: "4:164",
      }],
    },
  });
  assert.match(result.answer, /25 named prophets/);
  assert.equal(result.citations[0].ref, "4:164");
});

test("does not invent an answer without a local match", () => {
  assert.equal(answerQuestion("What is the unseen future?", { quranRows }), null);
});
