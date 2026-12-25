import test from "node:test";
import assert from "node:assert/strict";
import { pieces, split } from "./paper-chunks.js";

test("long chapters open in pieces without losing an entry", () => {
  const list = pieces([["One", 1], ["Two", 5]], 200, 80);
  assert.deepEqual(list.map(({ from, to }) => [from, to]), [[1, 4], [5, 84], [85, 164], [165, 200]]);
  assert.deepEqual(list.map(({ more }) => more), [false, false, true, true]);
});
test("text is laid out in parts that keep every block in order", () => {
  const list = Array.from({ length: 9 }, (_, i) => ({ text: "x".repeat(i === 4 ? 50 : 10), i }));
  const parts = split(list, 30);
  assert.deepEqual(parts.flat(), list);
  assert.ok(parts.every((part) => part.length === 1 || part.reduce((sum, { text }) => sum + text.length, 0) <= 30));
});
