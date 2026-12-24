import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { lessons, planEnd, schedule, shows } from "./course.js";
import { prophets, seerah } from "./prophets.js";

test("lessons are complete and every quiz has one right answer", () => {
  assert.equal(lessons.length, 24);
  for (const lesson of lessons) {
    assert.ok(lesson.goal && lesson.rule && lesson.text.length >= 3 && lesson.table.length + lesson.words.length > 5, lesson.title);
    for (const question of lesson.questions) {
      assert.equal(question.length, 4, question[0]);
      assert.equal(new Set(question.slice(1)).size, 3, question[0]);
    }
  }
});

test("the plan and review spacing move forward", () => {
  const from = new Date(2026, 0, 1);
  assert.equal(planEnd(0, 3, from).getTime(), new Date(2026, 1, 26).getTime());
  assert.equal(planEnd(24, 3, from).getTime(), from.getTime());
  let card = schedule(undefined, true, 0);
  assert.equal(card.gap, 1);
  card = schedule(card, true, 0);
  assert.equal(card.due, 2 * 86400000);
  assert.ok(schedule(card, false, 0).due < 86400000 / 24);
});

test("the timelines name the 25 prophets and 20 events with valid verses", { skip: !existsSync("public/quran/verses.json") }, () => {
  const verses = JSON.parse(readFileSync("public/quran/verses.json", "utf8"));
  assert.equal(new Set(prophets.map((p) => p.id)).size, 25);
  const refs = [...prophets.flatMap((p) => p.chapters.map((c) => c.ref)), ...seerah.map((e) => e.ref), ...lessons.flatMap((l) => l.verses.map((v) => v[0]))];
  for (const ref of refs) {
    const [s, a] = ref.split(":");
    assert.ok(verses[s - 1]?.[a - 1], ref);
  }
});

test("each lesson verse contains a word that shows the lesson", { skip: !existsSync("public/study/word-notes.bin") }, () => {
  const read = (name) => JSON.parse(gunzipSync(readFileSync(`public/study/${name}.bin`)));
  const notes = read("word-notes");
  for (const lesson of lessons) for (const [ref] of lesson.verses) {
    const [s, a] = ref.split(":").map(Number);
    const words = read(s)[a - 1][1];
    assert.ok(words.some((word, i) => shows(lesson.rule, [...word, notes[s - 1]?.[a - 1]?.[i]?.[1] || ""])), lesson.title + " " + ref);
  }
});
