let load = (path, signal) => fetch(path, { signal });

/** Lets a program without a browser read the packaged files its own way. */
export const loadFilesWith = (loader) => { load = loader; };

export async function get(path, signal) {
  const result = await load(path, signal);
  if (!result.ok) throw Error("Reading failed");
  return result;
}
