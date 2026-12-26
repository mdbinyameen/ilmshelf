import test from "node:test";
import assert from "node:assert/strict";
import { daily, groups } from "./content.js";
const generatedAssets = { skip: process.env.ILMSHELF_CORE_TESTS === "1" && "Requires the generated library" };
test("stable card IDs, HTTPS sources and one correct choice", () => {
  const all = groups.flat();
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  for (const c of all) assert.equal(new URL(c.url).protocol, "https:");
  for (const c of groups[4]) {
    assert.equal(new Set(c.choices).size, 3);
    assert.ok(c.choices.includes(c.answer));
  }
});
test("calendar, including leap day, never claims a fallback as an anniversary", () => {
  for (let i = 0; i < 366; i++) {
    const d = new Date(2024, 0, 1 + i);
    const list = daily(d);
    assert.deepEqual(
      list.map((x) => x.type),
      [0, 1, 2, 3, 4],
    );
    const key = d.getMonth() + 1 + "/" + d.getDate();
    const c = list[3];
    if (groups[3].some((e) => e.day === key)) {
      assert.equal(c.day, key);
      assert.ok(!c.fallback);
    } else assert.equal(c.fallback, true);
    assert.notEqual(list[2].url, list[4].url);
  }
});

import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { currentPlace, versePlace } from "./verse-place.js";
test("saved places in removed books open the digital edition", () => {
  const place = { id: "bukhari", vi: 0, at: 9 };
  assert.equal(currentPlace(place), place);
  assert.deepEqual(currentPlace({ id: "tafheem", vi: 3, at: 80 }), { id: "text-tafheem", vi: 3 });
  assert.deepEqual(currentPlace({ id: "archive6", vi: 2, at: 5 }), { id: "bukhari", vi: 0 });
  assert.equal(currentPlace({ id: "english", vi: 0, at: 5 }), undefined);
  assert.equal(currentPlace(null), null);
});
test("all verses have Arabic, both translations and a matching digital commentary group", generatedAssets, () => {
  const read = (p) => JSON.parse(readFileSync(p));
  const chapters = read("public/quran/verses.json"),
    books = read("public/books/catalog.json"),
    ibn = books.find((b) => b.id === "ibn");
  assert.equal(chapters.length, 114);
  assert.equal(chapters.flat().length, 6236);
  for (const [i, chapter] of chapters.entries()) {
    const groups = JSON.parse(
      gunzipSync(readFileSync("public/tafsir/text/" + (i + 1) + ".bin")),
    );
    chapter.forEach((row, j) => {
      assert.ok(row.length === 3 && row.every((t) => t.trim()));
      assert.ok(versePlace(ibn, i + 1, j + 1).vi >= 0);
      assert.equal(
        groups.filter(
          (g) => g.first <= j + 1 && g.last >= j + 1 && g.text.trim(),
        ).length,
        1,
      );
    });
  }
  for (const b of books.filter((x) => x.kind === "facsimile" && x.id !== "urdu")) {
    const v = b.vols[0];
    assert.equal(v.chapters.length, 114);
    for (let i = 1; i <= v.count; i++)
      assert.ok(
        existsSync(
          "public/quran/" +
            (b.id === "urdu" ? "ur/" + i + ".webp" : "en/" + i + ".png"),
        ),
      );
  }
});

import { scene } from "./scenes.js";
test("all deck cards have packaged art and each ayah and hadith has a distinct scene", () => {
  for (const card of groups.flat())
    assert.ok(existsSync("public/scenes/" + scene(card) + ".webp"), card.id);
  for (const group of groups.slice(0, 2))
    assert.equal(new Set(group.map(scene)).size, group.length);
});
import { feed, anniversaries, verseCards } from "./feed.js";
test("continued deck keeps exact history separate and uses the full Quran after curated cards", generatedAssets, () => {
  const date = new Date(2026, 11, 20);
  const verses = verseCards(
    JSON.parse(readFileSync("public/quran/verses.json")),
  );
  const cards = feed(date, 850, verses);
  assert.deepEqual(cards.slice(0, 5), daily(date));
  assert.equal(cards.length, 850);
  assert.equal(new Set(cards.slice(0, 70).map((c) => c.id)).size, 70);
  assert.ok(anniversaries(date).some((c) => c.year === 1522));
  assert.ok(cards.some((c) => c.id.startsWith("verse-")));
  for (const card of cards.filter((c) => c.type === 3 && !c.fallback))
    assert.equal(card.day, "12/20");
});

import { studyCards } from "./quran-study.js";
test("Quran study bank has thousands of distinct, cited questions and real illustrations", generatedAssets, () => {
  const rows = JSON.parse(readFileSync("public/quran/verses.json"));
  const { quizzes, facts } = studyCards(rows);
  assert.ok(quizzes.length > 5000);
  assert.equal(
    new Set(quizzes.map((question) => question.id)).size,
    quizzes.length,
  );
  assert.equal(
    new Set(quizzes.map((question) => question.title)).size,
    quizzes.length,
  );
  for (const card of [...quizzes, ...facts]) {
    assert.ok(existsSync("public/scenes/" + scene(card) + ".webp"));
    if (card.ref) {
      const [chapter, verse] = card.ref.split(":").map(Number);
      assert.ok(rows[chapter - 1][verse - 1]);
    }
    if (card.choices) {
      assert.equal(new Set(card.choices).size, 3);
      assert.ok(card.choices.includes(card.answer));
    }
  }
});

import { withoutNoteMarks } from "./verse-text.js";
test("translation note markers are hidden without touching bracketed words", () => {
  assert.equal(withoutNoteMarks("the One[1];"), "the One;");
  assert.equal(withoutNoteMarks("ایک [2] ہے۔[10]"), "ایک ہے۔");
  assert.equal(withoutNoteMarks("recite [the Quran] 7:1"), "recite [the Quran] 7:1");
});

test("every hadith card opens an entry that exists in its own collection", generatedAssets, async () => {
  const { gunzipSync } = await import("node:zlib");
  const { readFileSync } = await import("node:fs");
  const book = (id) => JSON.parse(gunzipSync(readFileSync("public/research/eng-" + id + ".bin")));
  const books = { bukhari: book("bukhari"), muslim: book("muslim") };
  for (const card of groups[1]) {
    const [id, number] = card.place;
    assert.match(card.source, id === "muslim" ? /Muslim/ : /Bukhari/);
    assert.ok(books[id][number]?.trim(), card.source);
  }
});
