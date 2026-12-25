import { gunzipSync } from "fflate";

let load = (path, signal) => fetch(path, { signal });

/** Lets a program without a browser read the packaged files its own way. */
export const loadFilesWith = (loader) => { load = loader; };

export async function get(path, signal) {
  const result = await load(path, signal);
  if (!result.ok) throw Error("Reading failed");
  return result;
}

/** Unpacks a gzip file. The browser's own unpacker is about twice as fast, but older phones do not have it. */
export async function unzip(response) {
  const packed = new Uint8Array(await response.arrayBuffer());
  if (typeof DecompressionStream === "undefined") return gunzipSync(packed);
  const plain = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(plain).arrayBuffer());
}
