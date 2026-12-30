import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const publicDir = process.env.NIBRAS_PUBLIC_DIR || "public";
const folder = publicDir + "/hadith/";
const catalog = folder + "catalog.json";
if (
  !existsSync(catalog) ||
  JSON.parse(readFileSync(catalog)).some((x) => !existsSync(folder + x.id + ".bin"))
) {
  console.log("The library is missing. Run npm run library to build it first.");
  process.exit(1);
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
  "quran/verses.json",
  "hadith/selected/ar.bin",
  "hadith/selected/topics.bin",
  ...JSON.parse(readFileSync(new URL("./translations.json", import.meta.url))).map(({ key }) => key).filter((key) => !["english_rwwad", "urdu_junagarhi"].includes(key)).map((key) => "quran/translations/" + key + ".bin"),
  "tafsir/text/114.bin",
  ...JSON.parse(readFileSync(new URL("./mokhtasar.json", import.meta.url))).map(({ lang }) => "tafsir/mokhtasar/" + lang + ".bin"),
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
