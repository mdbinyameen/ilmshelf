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
