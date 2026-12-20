import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { gunzipSync } from "fflate";

let engine;
export async function get(path, signal) {
  const result = await fetch(path, { signal });
  if (!result.ok) throw Error("Reading failed");
  return result;
}
export function fold(s) {
  return s
    .normalize("NFKD")
    .replace(/[\u0640\u064b-\u065f\u0670\u200b-\u200f]/g, "")
    .replace(/ٱ/g, "ا")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ه/g, "ہ")
    .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
export async function loadBook(path, signal) {
  engine ??= fetch(wasm)
    .then((r) => r.arrayBuffer())
    .then((wasmBinary) => initSqlJs({ wasmBinary }));
  const [SQL, body] = await Promise.all([
    engine,
    get(path, signal).then((r) => r.arrayBuffer()),
  ]);
  if (signal?.aborted) return;
  return new SQL.Database(gunzipSync(new Uint8Array(body)));
}
