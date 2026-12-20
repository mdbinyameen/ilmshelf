import { readFileSync, existsSync } from "node:fs";
for (const name of ["hadith", "tafsir"]) {
  const folder = "public/" + name + "/";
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
  "books/catalog.json",
  "books/editions.json",
  "research/bounds.bin",
  "research/daily.bin",
  "research/invocations.bin",
  "research/headings.bin",
  "books/urdu.bin",
  "books/english.bin",
  "quran/verses.json",
  "quran/ur/1048.webp",
  "quran/en/1028.png",
  "tafsir/text/114.bin",
]) {
  if (!existsSync("public/" + name))
    throw Error("Missing " + name + ". Run npm run library before building.");
}
