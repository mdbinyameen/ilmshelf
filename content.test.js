import test from "node:test";
import assert from "node:assert/strict";
import { daily, groups } from "./content.js";
test("stable card IDs, HTTPS sources and one correct choice", () => {
  const all = groups.flat();
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  for (const c of all) assert.equal(new URL(c.url).protocol, "https:");
  for (const c of groups[4]) {
    assert.equal(new Set(c.choices).size, 3);
    assert.ok(c.choices.includes(c.answer));
  }
});
test("calendar, including leap day, never claims a fallback as an anniversary", () => {
  for (let i = 0; i < 366; i++) {
    const d = new Date(2024, 0, 1 + i);
    const list = daily(d);
    assert.deepEqual(
      list.map((x) => x.type),
      [0, 1, 2, 3, 4],
    );
    const key = d.getMonth() + 1 + "/" + d.getDate();
    const c = list[3];
    if (groups[3].some((e) => e.day === key)) {
      assert.equal(c.day, key);
      assert.ok(!c.fallback);
    } else assert.equal(c.fallback, true);
    assert.notEqual(list[2].url, list[4].url);
  }
});
