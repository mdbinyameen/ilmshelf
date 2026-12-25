import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { gunzipSync } from "fflate";
import { get } from "./packaged-file.js";

let engine;
export { get };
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
