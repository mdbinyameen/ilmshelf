export function versePlace(book, n, a) {
  // Tafheem has one row per ayah, and its chapters are titled "2. Al-Baqarah".
  if (book.original === "tafheem") {
    const surah = (v) => v.chapters.find(([title]) => parseInt(title) === n);
    const vi = book.vols.findIndex(surah);
    return { id: book.id, vi, at: surah(book.vols[vi])[1] + a - 1 };
  }
  const vi = book.vols.findIndex((v) =>
    v.chapters.some(
      ([, c, start = 1, end = 999]) => n === c && a >= start && a <= end,
    ),
  );
  return { id: book.id, vi, at: n, ayah: a };
}
