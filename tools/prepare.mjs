import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const publicDir = process.env.NIBRAS_PUBLIC_DIR || "public";
for (const name of ["hadith", "tafsir"]) {
  const folder = publicDir + "/" + name + "/";
  const catalog = folder + "catalog.json";
  if (
    !existsSync(catalog) ||
    JSON.parse(readFileSync(catalog)).some(
      (x) => !existsSync(folder + x.id + ".bin"),
    )
  ) {
    console.log(
      "The library is missing. Run npm run library to download and index the source volumes before building.",
    );
    process.exit(1);
  }
}
for (const name of [
  "privacy.html",
  "sources.html",
  "books/catalog.json",
  "books/editions.json",
  "research/bounds.bin",
  "research/daily.bin",
  "research/invocations.bin",
  "research/headings.bin",
  "books/urdu.bin",
  "quran/verses.json",
  "quran/ur/1048.webp",
  "tafsir/text/114.bin",
]) {
  if (!existsSync(publicDir + "/" + name))
    throw Error("Missing " + name + ". Run npm run library before building.");
}

// Reject old generated libraries rather than silently packaging copied answers.
const sourcePolicy = publicDir + "/research/source-policy.bin";
const policy = existsSync(sourcePolicy)
  ? JSON.parse(gunzipSync(readFileSync(sourcePolicy)))
  : null;
if (policy?.version !== 2 || policy?.islamqaInfo !== "external-link-only") {
  console.error(
    "Stale research library. Run python3 tools/research_packets.py migrate " +
      publicDir +
      "/research, or rebuild the library.",
  );
  process.exit(1);
}
