import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { feelings, notes } from "./heart.js";

const verses = new URL("./public/quran/verses.json", import.meta.url);
const built = existsSync(verses);

test("every feeling has a picture and ayahs that exist", { skip: !built && "library not built" }, () => {
  const rows = JSON.parse(readFileSync(verses));
  const used = new Set(feelings.flatMap(({ refs }) => refs));
  for (const ref of used) {
    const [surah, ayah] = ref.split(":");
    assert.ok(rows[surah - 1]?.[ayah - 1]?.[1], ref);
  }
  for (const ref of Object.keys(notes)) assert.ok(used.has(ref), ref);
  for (const { art, name } of feelings) assert.ok(existsSync(new URL(`./public/scenes/${art}.webp`, import.meta.url)), name);
});
