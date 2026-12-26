import excludedEditions from "./excluded-editions.json" with { type: "json" };

// Books that left the library, and the digital edition that takes their place.
const moved = {
  tafheem: "text-tafheem", printed: "ibn",
  archive0: "text-archive0", archive1: "bukhari", archive2: "text-archive2", archive3: "tirmidhi",
  archive4: "text-archive4", archive5: "text-archive5", archive6: "bukhari", archive7: "muslim",
  archive8: "muslim", archive9: "abudawud", archive10: "ibnmajah", archive11: "nasai",
};
/** A saved place in a book that left the library opens the contents of its digital edition. Page numbers do not carry over. */
export function currentPlace(place) {
  if (!place || !excludedEditions.includes(place.id)) return place;
  const id = moved[place.id];
  return id && { id, vi: ["tafheem", "printed"].includes(place.id) ? place.vi || 0 : 0 };
}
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
