/** Long chapters open in pieces, so turning a page stays quick. */
export function pieces(chapters, last, most = 80) {
  const starts = [...new Map(chapters.map(([title, start]) => [start, title]))].sort(([a], [b]) => a - b);
  return starts.flatMap(([start, title], i) => {
    const end = (starts[i + 1]?.[0] ?? last + 1) - 1, list = [];
    for (let from = start; from <= end; from += most) list.push({ title, from, to: Math.min(end, from + most - 1), more: from > start });
    return list;
  });
}
/** Blocks in parts of at most `most` characters, each part small enough to lay out at once. */
export function split(list, most = 26000) {
  const parts = [];
  let length = Infinity;
  for (const block of list) {
    if (length + block.text.length > most) { parts.push([]); length = 0; }
    parts.at(-1).push(block);
    length += block.text.length;
  }
  return parts;
}
