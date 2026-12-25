import test from "node:test";
import assert from "node:assert/strict";
import { findWriting } from "./layout.js";

test("two framed pages with ruled lines are found apart, and frames and rules are erased", () => {
  const width = 600, height = 420, data = new Uint8ClampedArray(width * height * 4).fill(255);
  const ink = (x, y, w, h) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) data.fill(0, (b * width + a) * 4, (b * width + a) * 4 + 3); };
  for (const page of [20, 320]) {
    ink(page, 30, 260, 3); ink(page, 380, 260, 3); ink(page, 30, 3, 353); ink(page + 257, 30, 3, 353);
    for (let line = 0; line < 8; line++) {
      ink(page, 70 + line * 42, 260, 2);
      for (let letter = 0; letter < 8; letter++) ink(page + 24 + (line % 2) * 13 + letter * 26, 45 + line * 42, 16, 15);
    }
  }
  const blocks = findWriting(data, width, height);
  assert.equal(blocks.length, 2);
  const [left, right] = blocks.sort((a, b) => a.x - b.x);
  assert.ok(left.x + left.width <= 300 && right.x >= 290);
  assert.equal(left.slope, 0);
  assert.equal(data[(200 * width + 21) * 4], 255, "frame");
  assert.equal(data[(71 * width + 25) * 4], 255, "ruling line");
  assert.equal(data[(50 * width + 50) * 4], 0, "letters stay");
});

test("an empty picture has no writing", () => {
  assert.deepEqual(findWriting(new Uint8ClampedArray(100 * 100 * 4).fill(255), 100, 100), []);
});
