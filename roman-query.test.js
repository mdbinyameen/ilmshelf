import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { loadFilesWith } from "./packaged-file.js";
import { repair } from "./smart-rank.js";

const file = (path) => new URL("./public/" + path, import.meta.url);
const installed = existsSync(file("research/bounds.bin"));

test("Roman Urdu is read in Urdu letters, however it is spelled", { skip: !installed && "library not built" }, async () => {
  loadFilesWith(async (path) => new Response(readFileSync(file(path.slice(1)))));
  const read = async (key) => JSON.parse(gunzipSync(readFileSync(file("research/" + key + ".bin"))));
  for (const [typed, urdu] of [
    ["roze mein biwi ko bosa dena", "روزے میں بیوی کو بوسہ دینا"],
    ["bachon ke huqooq", "بچوں کے حقوق"], ["bachchon ke haqooq", "بچوں کے حقوق"],
    ["qabron ki ziyarat", "قبروں کی زیارت"], ["qabro ki ziarat", "قبروں کی زیارت"],
  ]) assert.equal(await repair(typed, read), urdu);
  for (const english of ["can I pray while sitting", "who should I marry", "raising daughters", "is horse meat halal", "charity on behalf of the dead"])
    assert.equal(await repair(english, read), english);
});
