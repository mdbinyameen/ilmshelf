export function versePlace(book, n, a) {
  const vi = book.vols.findIndex((v) =>
    v.chapters.some(
      ([, c, start = 1, end = 999]) => n === c && a >= start && a <= end,
    ),
  );
  return { id: book.id, vi, at: n, ayah: a };
}
