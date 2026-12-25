import test from "node:test";
import assert from "node:assert/strict";
import { brightness, cleanPage } from "./picture.js";

const width = 200, height = 120, isInk = (x, y) => y > 50 && y < 60 && x > 40 && x < 160;
/** A grainy page with one dark bar on it. The left side can be in shadow. */
function page(light, grain, shadow = false) {
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const value = (isInk(x, y) ? 25 : 235) * light * (shadow && x < 100 ? 0.4 : 1) + random() * grain;
    data.fill(value, (y * width + x) * 4, (y * width + x) * 4 + 3);
  }
  return data;
}
const share = (data, wanted) => {
  let right = 0, all = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (isInk(x, y) !== wanted || Math.abs(y - 50) < 4 || Math.abs(y - 60) < 4 || (shadowEdge(x))) continue;
    all++;
    right += wanted ? data[(y * width + x) * 4] < 110 : data[(y * width + x) * 4] > 200;
  }
  return right / all;
};
const shadowEdge = (x) => (x > 70 && x < 130) || Math.abs(x - 40) < 4 || Math.abs(x - 160) < 4;

for (const [name, light, grain, shadow] of [["bright", 1, 4], ["dark", 0.14, 14], ["shadowed", 0.7, 8, true]])
  test(`a ${name} page becomes dark ink on white paper`, () => {
    const data = page(light, grain, shadow);
    cleanPage(data, width, height, 2);
    assert.ok(share(data, true) > 0.95, "ink " + share(data, true));
    assert.ok(share(data, false) > 0.95, "paper " + share(data, false));
  });
test("darkness is noticed", () => {
  assert.ok(brightness(page(1, 4)) > 150);
  assert.ok(brightness(page(0.14, 4)) < 50);
});
