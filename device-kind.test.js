import test from "node:test";
import assert from "node:assert/strict";
import { audioKind, glassesKind, watchKind } from "./device-kind.js";

test("devices are drawn in their own shape", () => {
  for (const [name, kind] of [["WH-1000XM6", "headphones"], ["AirPods Max", "headphones"], ["Bose QuietComfort Ultra Headphones", "headphones"],
    ["Bose QuietComfort Ultra Earbuds", "stems"], ["AirPods Pro", "stems"], ["Galaxy Buds3 Pro", "stems"], ["Galaxy Buds2 Pro", "buds"], ["Pixel Buds Pro 2", "buds"], ["WF-1000XM5", "buds"], ["", "stems"]])
    assert.equal(audioKind(name), kind, name);
  assert.equal(watchKind("Galaxy Watch Ultra (1A2B)"), "cushion");
  assert.equal(watchKind("Pixel Watch 4"), "round");
  assert.equal(watchKind("", true), "apple");
  assert.equal(glassesKind("Galaxy XR"), "headset");
  assert.equal(glassesKind("XREAL One"), "glasses");
});
