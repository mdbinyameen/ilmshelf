import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { applyFixes, openList } from "./corrections.js";
import { check, newKey, sign } from "./tools/sign-corrections.mjs";

test("only a list signed with our key, and complete, is accepted", async () => {
  const { privateKey, publicKey } = await newKey(), other = await newKey();
  const list = { version: 3, fixes: [{ was: "these are the wrong words", now: "" }] }, signed = await sign(list, privateKey);
  assert.deepEqual(await openList(signed, publicKey), list);
  await assert.rejects(openList(signed.replace("wrong", "right"), publicKey), /signature/);
  await assert.rejects(openList(await sign(list, other.privateKey), publicKey), /signature/);
  await assert.rejects(openList("<html>Not found</html>", publicKey));
  for (const bad of [{ version: 0, fixes: [] }, { version: 1 }, { version: 1, fixes: [{ was: "short", now: "" }] }, { version: 1, fixes: [{ was: "", now: "", in: "/a" }] }])
    await assert.rejects(openList(await sign(bad, privateKey), publicKey), /complete/);
});
test("a correction reaches every copy and nothing else", () => {
  const data = [["one wrong text here", 5, null], { 7: "wrong text wrong text", 8: "right" }];
  assert.deepEqual(applyFixes(data, [{ was: "wrong text", now: "$& text" }]), [["one $& text here", 5, null], { 7: "$& text $& text", 8: "right" }]);
});
test("the signing tool protects the Quran and finds each text", { skip: !existsSync(new URL("./public/quran/verses.json", import.meta.url)) && "library not built" }, () => {
  const [[[ayah]]] = JSON.parse(readFileSync(new URL("./public/quran/verses.json", import.meta.url)));
  assert.throws(() => check([{ was: ayah.slice(0, 20), now: "" }]), /Quran/);
  assert.throws(() => check([{ was: "these words are in no book of ours", now: "" }]), /Not found/);
});
