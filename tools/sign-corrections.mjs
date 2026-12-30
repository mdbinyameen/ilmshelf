// Checks and signs tools/live-corrections.json, the list that installed apps fetch once a day. See docs/content-review.md.
//   node tools/sign-corrections.mjs key          makes the signing key, once
//   node tools/sign-corrections.mjs FILE         writes the signed list to FILE
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { applyFixes, openList } from "../corrections.js";
import { key } from "../corrections-key.js";

const secret = process.env.ILMSHELF_CORRECTIONS_KEY || join(homedir(), ".ilmshelf/corrections-private.txt");
const algorithm = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" }, base64 = (data) => Buffer.from(data).toString("base64");
const root = new URL("../", import.meta.url);

export async function sign(list, privateKey) {
  const text = JSON.stringify(list), known = await crypto.subtle.importKey("pkcs8", Buffer.from(privateKey, "base64"), algorithm, false, ["sign"]);
  return JSON.stringify({ list: text, signature: base64(await crypto.subtle.sign(algorithm, known, new TextEncoder().encode(text))) });
}
export async function newKey() {
  const pair = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  return { privateKey: base64(await crypto.subtle.exportKey("pkcs8", pair.privateKey)), publicKey: base64(await crypto.subtle.exportKey("spki", pair.publicKey)) };
}

/** Every packed file as [path, text], unpacked. A book is a database, whose texts are stored in UTF-8. */
function* library() {
  for (const folder of ["quran", "quran/translations", "hadith", "hadith/selected", "tafsir/text", "tafsir/mokhtasar", "classics", "research", "study"]) {
    const place = new URL(`public/${folder}/`, root);
    if (!existsSync(place)) throw Error(`public/${folder} is missing. Build the library first.`);
    for (const name of readdirSync(place).filter((name) => /\.(bin|json)$/.test(name))) {
      const packed = readFileSync(new URL(name, place));
      yield [`/${folder}/${name}`, packed[0] === 0x1f ? gunzipSync(packed) : packed];
    }
  }
}
/** Refuses a correction that is found nowhere, or that would change the Arabic of the Quran. */
export function check(fixes) {
  const places = fixes.map(() => []), arabic = JSON.parse(readFileSync(new URL("public/quran/verses.json", root))).map((chapter) => chapter.map(([text]) => text));
  const forQuran = fixes.filter((fix) => !fix.in || fix.in === "/quran/verses.json");
  if (JSON.stringify(applyFixes(arabic, forQuran)) !== JSON.stringify(arabic)) throw Error("A correction would change the Arabic text of the Quran.");
  for (const [path, data] of fixes.length ? library() : []) {
    const text = data.toString("utf8"), json = /^[[{"]/.test(text) && JSON.stringify(JSON.parse(text));
    fixes.forEach((fix, i) => {
      if ((!fix.in || fix.in === path) && (json ? json.includes(JSON.stringify(fix.was).slice(1, -1)) : text.includes(fix.was))) places[i].push(path);
    });
  }
  fixes.forEach((fix, i) => { if (!places[i].length) throw Error("Not found in the library: " + fix.was.slice(0, 80)); });
  return places;
}

if (process.argv[1]?.endsWith("sign-corrections.mjs")) {
  const [what] = process.argv.slice(2);
  if (what === "key") {
    if (existsSync(secret)) throw Error(`There is already a key at ${secret}. Installed apps trust only that one.`);
    const { privateKey, publicKey } = await newKey();
    mkdirSync(join(secret, ".."), { recursive: true, mode: 0o700 });
    writeFileSync(secret, privateKey + "\n", { mode: 0o600, flag: "wx" });
    writeFileSync(new URL("corrections-key.js", root), readFileSync(new URL("corrections-key.js", root), "utf8").replace(/key = ".*"/, `key = "${publicKey}"`));
    console.log(`The private key is in ${secret}. Keep a safe copy of it and never share it. corrections-key.js has the public key.`);
  } else if (what) {
    const { version, fixes } = JSON.parse(readFileSync(new URL("tools/live-corrections.json", root)));
    check(fixes).forEach((paths, i) => console.log(`${fixes[i].was.slice(0, 60)}… in ${paths.length} files: ${paths.slice(0, 4).join(", ")}`));
    const signed = await sign({ version, fixes: fixes.map(({ was, now, in: place }) => ({ was, now, ...(place && { in: place }) })) }, readFileSync(secret, "utf8").trim());
    await openList(signed, key); // as the app will
    writeFileSync(what, signed);
    console.log(`Version ${version} with ${fixes.length} corrections is signed in ${what}. Nothing was published.`);
  } else console.log("Use: node tools/sign-corrections.mjs key | FILE");
}
