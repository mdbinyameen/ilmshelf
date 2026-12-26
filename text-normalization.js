export function fold(s) {
  return s
    .normalize("NFKD")
    .replace(/[\u0640\u064b-\u065f\u0670\u08f0-\u08f2\u200b-\u200f]/g, "")
    .replace(/ٱ/g, "ا")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ه/g, "ہ")
    .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Normalizing drops or widens some characters, so find the same place in the shown text. */
export function originalIndex(text, normalized, index) {
  if (normalized.length === text.length) return index;
  let low = 0, high = text.length;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (fold(text.slice(0, middle)).length <= index) low = middle;
    else high = middle - 1;
  }
  return low;
}
