import test from "node:test";
import assert from "node:assert/strict";
import { printedArea } from "./page-trim.js";

const page = (left, top, right, bottom, width = 100, height = 140) =>
  Uint8Array.from({ length: width * height }, (_, i) => {
    const x = i % width, y = Math.floor(i / width);
    return x >= left && x < right && y >= top && y < bottom && (x + y) % 2 ? 30 : 235;
  });

test("empty margins are found around the printed text", () => {
  const area = printedArea(page(20, 28, 80, 112), 100, 140);
  assert.ok(Math.abs(area.x - 0.182) < 0.01 && Math.abs(area.right - 0.818) < 0.01);
  assert.ok(Math.abs(area.y - 0.182) < 0.01 && Math.abs(area.bottom - 0.818) < 0.01);
});
test("a blank or nearly empty page stays whole", () => {
  assert.equal(printedArea(page(0, 0, 0, 0), 100, 140), null);
  assert.equal(printedArea(page(40, 60, 60, 80), 100, 140), null);
});
