// Runs after a build. A restored build cache can bring back page pictures of
// books that were removed from the catalog. They must never ship.
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";

export function removeUnlistedBooks(folder) {
  if (!existsSync(folder)) return [];
  const listed = ["catalog.json", "editions.json"].map((name) => {
    try { return readFileSync(folder + "/" + name, "utf8"); } catch { return ""; }
  }).join("");
  const unlisted = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !listed.includes(entry.name)).map(({ name }) => name);
  for (const name of unlisted) rmSync(folder + "/" + name, { recursive: true });
  return unlisted;
}
if (import.meta.url === "file://" + process.argv[1]) {
  const removed = removeUnlistedBooks("dist/books");
  if (removed.length) console.log("Left out books that are not in the catalog: " + removed.join(", "));
}
