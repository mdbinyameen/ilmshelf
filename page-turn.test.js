import assert from "node:assert/strict";
import test from "node:test";
import { sheetAngle } from "./page-turn.js";

test("the turning sheet starts and lands flat, never dips through the page, and bends the right way", () => {
  for (let at = 0; at <= 1; at += 0.1) {
    assert.equal(Math.round(sheetAngle(at, 0)), 0);
    assert.equal(Math.round(sheetAngle(at, 1)), 180);
    for (let time = 0; time <= 1; time += 0.02) assert.ok(sheetAngle(at, time) > -1 && sheetAngle(at, time) < 181, `${at} ${time}`);
  }
  assert.ok(sheetAngle(1, 0.3) > sheetAngle(0, 0.3) + 40, "the loose edge is lifted first");
  assert.ok(sheetAngle(1, 0.7) < sheetAngle(0, 0.7) - 40, "the loose edge lands last");
});
