import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { notices, page } from "./tools/notices.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
test("the app and THIRD_PARTY_NOTICES.md say the same about every source", () => {
  const rows = [...read("./THIRD_PARTY_NOTICES.md").matchAll(/^\| ([^|]+) \| \[([^\]]+)\]\(([^)]+)\) \| \*\*([^*]+)\*\* \| ([^|]+) \| ([^|]+) \|$/gm)];
  assert.ok(rows.length >= 15);
  for (const [, content, source, url, status, says, own] of rows)
    assert.ok(read("./public/sources.html").includes(`<tr><td>${content}</td><td><a href="${url}">${source}</a></td><td><b>${status}</b></td><td>${says}</td><td>${own}</td></tr>`), content);
});
test("the software licences page matches the installed packages", () =>
  assert.equal(readFileSync(page, "utf8"), notices(), "Run node tools/notices.mjs"));
