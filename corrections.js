// Corrections to the packed texts, fetched at most once a day, so that a mistake does not wait for an app update.
// The list is signed. Workers read it too. A new list is used from the next start.
import { key } from "./corrections-key.js";

export const address = "https://mdbinyameen.github.io/ilmshelf/corrections.json";
const hour = 3600000, day = 24 * hour, largest = 1_000_000;

let opening;
const database = () => (opening ??= new Promise((resolve, reject) => {
  const request = indexedDB.open("ilmshelf-corrections", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("state");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => { opening = undefined; reject(request.error); };
}));
async function run(mode, work) {
  const change = (await database()).transaction("state", mode), result = work(change.objectStore("state"));
  return new Promise((resolve, reject) => {
    change.oncomplete = () => resolve(result.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
}
/** { list, checked, tried, off }. `checked` is the last time that the list was read and its signature was right. */
export const correctionState = async () => (await run("readonly", (store) => store.get("now"))) ?? {};
/** Changes only the named parts, in one step, so that two tasks cannot undo each other. */
const change = (parts) => run("readwrite", (store) => {
  const read = store.get("now");
  read.onsuccess = () => store.put({ ...read.result, ...parts }, "now");
  return read;
});
export const canCorrect = Boolean(key);
export const allowCorrections = (on) => change({ off: !on });

const bytes = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
/** The list inside a signed file. Throws when the signature or the shape is wrong. */
export async function openList(text, publicKey = key) {
  const { list, signature } = JSON.parse(text), algorithm = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };
  const known = await crypto.subtle.importKey("spki", bytes(publicKey), algorithm, false, ["verify"]);
  if (!await crypto.subtle.verify(algorithm, known, bytes(signature), new TextEncoder().encode(list))) throw Error("The signature is wrong");
  const { version, fixes } = JSON.parse(list);
  // A short text could occur in other places, so it must name its file.
  if (!(Number.isInteger(version) && version > 0 && Array.isArray(fixes) && fixes.every((fix) =>
    typeof fix.was === "string" && fix.was && typeof fix.now === "string" && (fix.in === undefined ? fix.was.length >= 12 : typeof fix.in === "string" && fix.in.startsWith("/")))))
    throw Error("The list is not complete");
  return { version, fixes };
}

let checking;
/** Looks for a new list when a day has passed. `now` skips the wait. Resolves to true when the texts were checked. */
export function checkCorrections(asked = false) {
  return (checking ??= check(asked).finally(() => { checking = undefined; }));
}
async function check(asked) {
  if (!canCorrect) return false;
  const saved = await correctionState(), since = (time) => Math.abs(Date.now() - (time ?? 0));
  if (!asked && (saved.off || since(saved.checked) < day || since(saved.tried) < hour)) return false;
  await change({ tried: Date.now() });
  const reply = await fetch(address, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000) });
  if (!reply.ok) throw Error("No list");
  const text = await reply.text();
  if (text.length > largest) throw Error("The list is too long");
  const list = await openList(text);
  if (list.version < (saved.list?.version ?? 0)) throw Error("The list is older than ours");
  await change({ list, checked: Date.now() });
  return true;
}

let loading;
const fixesFor = async (path) => (await (loading ??= typeof indexedDB === "undefined" ? Promise.resolve([])
  : correctionState().then(({ list }) => list?.fixes ?? [], () => []))).filter((fix) => !fix.in || fix.in === path);

export const applyFixes = (data, fixes) => typeof data === "string"
  ? fixes.reduce((text, { was, now }) => text.includes(was) ? text.replaceAll(was, () => now) : text, data)
  : Array.isArray(data) ? data.map((item) => applyFixes(item, fixes))
  : data && typeof data === "object" ? Object.fromEntries(Object.entries(data).map(([name, item]) => [name, applyFixes(item, fixes)])) : data;

/** The unpacked file with every correction in it. */
export async function corrected(path, data) {
  const fixes = await fixesFor(path);
  return fixes.length ? applyFixes(data, fixes) : data;
}
/** The same for a book, which is a small database. */
export async function correctedBook(path, book) {
  const fixes = await fixesFor(path);
  if (!fixes.length) return book;
  const columns = book.exec("PRAGMA table_info(readings)")[0].values.map(([, name]) => name).filter((name) => ["text", "arabic", "urdu", "english"].includes(name));
  for (const { was, now } of fixes) for (const column of columns)
    book.run(`UPDATE readings SET ${column} = replace(${column}, ?, ?) WHERE instr(${column}, ?)`, [was, now, was]);
  return book;
}
