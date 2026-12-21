import {
  digital,
  quran,
  unpack,
  volumeDb,
  versePlace,
} from "./library-data.js";
import { fold } from "./database.js";
import { bookSearch } from "./hybrid-search.js";
// Match normalized text but display the original script and diacritics.
function excerpt(text, pos) {
  let lo = 0,
    hi = text.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fold(text.slice(0, mid)).length < pos) lo = mid + 1;
    else hi = mid;
  }
  return text.slice(Math.max(0, lo - 30), lo + 86).trim();
}
let latest;
self.onmessage = async ({ data: { books, query, request } }) => {
  latest = request;
  const post = (data) => {
    if (request === latest) self.postMessage({ ...data, request });
  };
  try {
    const result = await bookSearch(books, query);
    const term = fold(query);
    const classics = [];
    for (const book of books.filter((book) => book.vols[0]?.classic)) {
      if (request !== latest) return;
      const volume = book.vols[0];
      const db = await volumeDb(book, volume);
      try {
        for (const [at, page] of db.exec("SELECT page,text FROM readings")[0]
          .values) {
          const match = fold(page).indexOf(term);
          if (match < 0) continue;
          classics.push({
            id: book.id,
            title: book.title,
            vi: 0,
            at,
            volume: volume.name,
            label: "Page " + at,
            match: "Exact phrase",
            preview: excerpt(page, match),
          });
          if (classics.length >= 8) break;
        }
      } finally {
        db.close();
      }
      if (classics.length >= 8) break;
    }
    post({
      hybrid: true,
      done: true,
      ...result,
      results: [...classics, ...result.results],
    });
    return;
  } catch (error) {
    console.warn("Offline hybrid book search fell back to exact text", error);
    // Pre-existing local installs can still search the individual book files.
  }
  const q = fold(query);
  try {
    for (const book of books) {
      if (request !== latest) return;
      let hits = [],
        total = 0;
      function check(text, label, vi, at, ayah) {
        const pos = fold(text).indexOf(q);
        if (pos < 0) return;
        total++;
        if (hits.length < 25)
          hits.push({
            id: book.id,
            vi,
            at,
            ayah,
            label,
            preview:
              book.kind === "scan" ||
              (book.kind === "tafsir" && book.vols[vi].lang === "ur")
                ? "Open original Urdu page"
                : excerpt(text, pos),
          });
      }
      if (book.kind === "quran") {
        const rows = await quran();
        rows.forEach((chapter, j) =>
          chapter.forEach((verse, k) =>
            check(verse.join(" "), j + 1 + ":" + (k + 1), 0, j + 1, k + 1),
          ),
        );
      } else if (book.kind === "digital") {
        for (let n = 1; n <= 114; n++)
          for (const g of await digital(n)) {
            check(
              g.text,
              n + ":" + g.first,
              versePlace(book, n, g.first).vi,
              n,
              g.first,
            );
          }
      } else if (book.kind === "facsimile") {
        const rows = await unpack("/books/" + book.id + ".bin");
        rows.forEach((s, k) => check(s, "Page " + (k + 1), 0, k + 1));
      } else
        for (const [vi, v] of book.vols.entries()) {
          const db = await volumeDb(book, v);
          try {
            const stmt = db.prepare(
              ["tafsir", "imported"].includes(book.kind)
                ? "SELECT page,page,text,null FROM readings"
                : "SELECT rowid,number,urdu,arabic FROM readings",
            );
            try {
              while (stmt.step()) {
                const [at, number, s, a] = stmt.get();
                check(
                  [s, a].join(" "),
                  v.name +
                    " · " +
                    (book.original
                      ? "Section "
                      : book.kind === "numbered"
                        ? "Hadith "
                        : "Page ") +
                    number,
                  vi,
                  at,
                );
              }
            } finally {
              stmt.free();
            }
          } finally {
            db.close();
          }
        }
      post({ title: book.title, total, hits });
    }
    post({ done: true });
  } catch (e) {
    post({ error: String(e) });
  }
};
