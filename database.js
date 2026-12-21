import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { gunzipSync } from "fflate";

let engine;
export async function get(path, signal) {
  const result = await fetch(path, { signal });
  if (!result.ok) throw Error("Reading failed");
  return result;
}
export { fold } from "./text-normalization.js";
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
