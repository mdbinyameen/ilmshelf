import test from "node:test";
import assert from "node:assert/strict";
import { createNeedle, direction } from "./compass.js";

test("a still phone keeps a still needle", () => {
  const needle = createNeedle();
  needle(100);
  const shown = Array.from({ length: 60 }, (_, i) => needle(100 + (i % 2 ? 5 : -5)));
  assert.ok(Math.max(...shown) - Math.min(...shown) < 2);
});
test("one wild reading is ignored and a real turn is followed", () => {
  const needle = createNeedle();
  needle(10);
  assert.equal(needle(190), 10);
  assert.ok(Math.abs(needle(11) - 10) < 1);
  let last;
  for (let i = 0; i < 40; i++) last = needle(120);
  assert.ok(Math.abs(last - 120) < 3);
});
test("north is crossed the short way", () => {
  const needle = createNeedle();
  needle(358);
  for (let i = 0; i < 40; i++) { const at = needle(4); assert.ok(at >= 357 || at <= 5); }
});
test("the words do not flicker near a limit", () => {
  assert.equal(direction(4, "right"), "facing");
  assert.equal(direction(8, "facing"), "facing");
  assert.equal(direction(8, "right"), "right");
  assert.equal(direction(-178, "right"), "right");
  assert.equal(direction(-90, "right"), "left");
});
