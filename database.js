import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { get, unzip } from "./packaged-file.js";
import { correctedBook } from "./corrections.js";

let engine;
export { get };
export { fold } from "./text-normalization.js";
export async function loadBook(path, signal) {
  engine ??= fetch(wasm)
    .then((r) => r.arrayBuffer())
    .then((wasmBinary) => initSqlJs({ wasmBinary }));
  const [SQL, body] = await Promise.all([
    engine,
    get(path, signal).then(unzip),
  ]);
  if (signal?.aborted) return;
  return correctedBook(path, new SQL.Database(body));
}
