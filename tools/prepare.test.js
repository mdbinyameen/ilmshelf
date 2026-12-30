import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

test("prebuild checks only the selected public tree, including its policy and privacy page", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "ilmshelf-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const dir = join(cwd, "custom");
  function put(name, data = "fixture") {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }
  function check() {
    return spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./prepare.mjs", import.meta.url))],
      {
        cwd,
        encoding: "utf8",
        env: { ...process.env, NIBRAS_PUBLIC_DIR: dir },
      },
    );
  }
  for (const name of ["hadith", "tafsir"]) {
    put(name + "/catalog.json", '[{"id":"one"}]');
    put(name + "/one.bin");
  }
  for (const name of [
    "books/catalog.json",
    "books/editions.json",
    "books/urdu.bin",
    "research/bounds.bin",
    "research/daily.bin",
    "research/invocations.bin",
    "research/headings.bin",
    "quran/verses.json",
    "hadith/selected/ar.bin",
    "hadith/selected/topics.bin",
    ...JSON.parse(readFileSync(new URL("./translations.json", import.meta.url))).map(({ key }) => "quran/translations/" + key + ".bin"),
    "quran/ur/1048.webp",
    "tafsir/text/114.bin",
    ...JSON.parse(readFileSync(new URL("./mokhtasar.json", import.meta.url))).map(({ lang }) => "tafsir/mokhtasar/" + lang + ".bin"),
  ])
    put(name);
  assert.match(check().stderr, /Missing privacy.html/);
  put("privacy.html");
  put("sources.html");
  assert.match(check().stderr, /Stale research library/);
  put(
    "research/source-policy.bin",
    gzipSync('{"version":2,"islamqaInfo":"external-link-only"}'),
  );
  const result = check();
  assert.equal(result.status, 0, result.stderr);
});
