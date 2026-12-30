// Writes public/licenses/software.html: the licence texts of the npm packages and fonts inside the app.
// Run after changing a dependency: node tools/notices.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url), json = (path) => JSON.parse(readFileSync(new URL(path, root)));
const safe = (text) => text.replace(/[&<>]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[sign]);

export function notices() {
  const installed = json("package-lock.json").packages, found = new Set(), waiting = Object.keys(json("package.json").dependencies);
  while (waiting.length) {
    const name = waiting.pop();
    if (found.has(name) || !installed["node_modules/" + name]) continue;
    found.add(name);
    waiting.push(...Object.keys(installed["node_modules/" + name].dependencies ?? {}));
  }
  const parts = [...found].sort().map((name) => {
    const folder = `node_modules/${name}/`, { version, license, author } = json(folder + "package.json");
    const files = readdirSync(new URL(folder, root)).filter((file) => /^(licen[cs]e|notice|copying)/i.test(file)).sort();
    const by = typeof author === "string" ? author : author?.name;
    const text = files.map((file) => readFileSync(new URL(folder + file, root), "utf8").trim()).join("\n\n")
      || `The package has no licence file. It says its licence is ${license}${by ? ", by " + by.replace(/\s*<.*?>/, "") : ""}.`;
    return `<details><summary>${safe(name)} ${version} (${safe(license)})</summary><pre>${safe(text)}</pre></details>`;
  });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>IlmShelf software licences</title><style>:root{color-scheme:light dark}body{font:1rem/1.6 system-ui;max-width:48rem;margin:2rem auto;padding:0 1rem}summary{padding:.5rem 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:.8rem}</style></head><body><main><h1>Software and font licences</h1>
<p>These packages are part of the app. This page is made from the licence files that they ship. The Android and Apple libraries are not listed here: AndroidX, Jetpack Compose and Guava use the Apache License 2.0, and Google Play services and Play asset delivery have Google’s own terms.</p>
${parts.join("\n")}
<p><a href="../sources.html">Back to sources and licences</a></p></main><script>window.addEventListener("nibrasBack",event=>{event.preventDefault();location.replace("../sources.html");});</script></body></html>
`;
}

export const page = new URL("public/licenses/software.html", root);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!existsSync(new URL("./", page))) mkdirSync(new URL("./", page), { recursive: true });
  writeFileSync(page, notices());
}
