// Reads the compact search index. tools/search_format.py describes and writes the same files.
const decoder = new TextDecoder();

/** Finds words in one shard. Gives [passage, frequency, passage, frequency, …] for each, or nothing. */
export function findTerms(data, wanted) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const text = view.getUint32(0, true), size = view.getUint32(4, true);
  const words = decoder.decode(data.subarray(8, 8 + text)).split("\n");
  const places = new Map(), starts = [];
  let at = 8 + text;
  const number = () => {
    let value = 0, shift = 0, byte;
    do { byte = data[at++]; value |= (byte & 127) << shift; shift += 7; } while (byte > 127);
    return value;
  };
  const slots = new Map(wanted.map((word) => [words.indexOf(word), word]));
  slots.delete(-1);
  let slot = 0;
  for (let i = 0, left = slots.size; left && i < words.length; i++) {
    const count = number(), word = slots.get(i);
    if (word === undefined) {
      for (let n = 0; n < count; n++) while (data[at++] > 127);
    } else {
      const posting = new Array(2 * count);
      for (let n = 0, id = 0; n < count; n++) { posting[2 * n] = id += number(); posting[2 * n + 1] = 1; }
      places.set(word, posting);
      starts.push([slot, slot + count, posting]);
      left--;
    }
    slot += count;
  }
  at = 8 + text + size;
  slot = 0;
  for (const [from, to, posting] of starts) {
    while (at < data.length) {
      const before = at;
      const next = slot + number(), frequency = number();
      if (next >= to) { at = before; break; }
      slot = next;
      if (slot >= from) posting[2 * (slot - from) + 1] = frequency;
    }
  }
  return places;
}

/** For each byte of a passage, what its two numbers add to the score of this question. */
export function scoreTable(vector, steps) {
  const table = new Float32Array(vector.length / 2 * 256);
  for (let k = 0; k < vector.length; k += 2)
    for (let byte = 0; byte < 256; byte++)
      table[k * 128 + byte] = ((byte & 15) - 7) * steps[k] * vector[k] + ((byte >> 4) - 7) * steps[k + 1] * vector[k + 1];
  return table;
}
export function scoreOf(codes, table, id, width) {
  let score = 0;
  for (let k = 0, at = id * width; k < width; k++) score += table[k * 256 + codes[at + k]];
  return score;
}
