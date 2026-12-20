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
