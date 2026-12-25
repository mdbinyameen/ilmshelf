import { Urdu } from "./Urdu.jsx";
import ReportReading from "./ReportReading.jsx";
import { unpack } from "./library-data";
import { usePageTurn } from "./page-turn";
import { Translation } from "./Learning";
import { PaperBook } from "./PaperReader.jsx";
import { paperSource } from "./paper-source.js";
import React, { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  Search,
  ChevronRight,
  ChevronLeft,
  BookOpenText,
} from "lucide-react";
import { get, fold, loadBook } from "./database.js";
export default function Hadith({ place: [initialBook, initialNumber] = ["bukhari", ""] }) {
  const [catalog, setCatalog] = useState([]),
    [id, setId] = useState(initialBook);
  const [db, setDb] = useState(null),
    [error, setError] = useState(false),
    [query, setQuery] = useState(initialNumber),
    [results, setResults] = useState([]),
    [pos, setPos] = useState(0);
  const [paper, setPaper] = useState(null);
  const gestures = usePageTurn();
  const reader = useRef(null);
  const alternate = id === "muslim-en";
  const book = catalog.find((x) => x.id === id);
  // Printed volumes are in Books.
  const options = catalog.filter((x) => x.kind === "numbered" && x.id !== "muslim-en");
  useEffect(() => {
    const ctrl = new AbortController();
    get("/hadith/catalog.json", ctrl.signal)
      .then((r) => r.json())
      .then((list) =>
        setCatalog([
          ...list,
          {
            id: "muslim-en",
            title: "Sahih Muslim · English",
            kind: "numbered",
            count: 7458,
          },
        ]),
      )
      .catch(() => {
        if (!ctrl.signal.aborted) setError(true);
      });
    return () => ctrl.abort();
  }, []);
  useEffect(() => {
    if (!book) return;
    const ctrl = new AbortController();
    let connection;
    async function load() {
      connection = await loadBook(
        alternate ? "/study/muslim-en.bin" : "/hadith/" + book.id + ".bin",
        ctrl.signal,
      );
      if (ctrl.signal.aborted) {
        connection?.close();
        return;
      }
      setDb(connection);
    }
    load().catch(() => {
      if (!ctrl.signal.aborted) setError(true);
    });
    return () => {
      ctrl.abort();
      connection?.close();
    };
  }, [book]);
  function select(value) {
    if (id === value) return;
    setDb(null);
    setError(false);
    setQuery("");
    setResults([]);
    setPos(0);
    setId(value);
  }
  useEffect(() => {
    if (!db) return;
    const delay = setTimeout(
      () => {
        const q = fold(query);
        let matches = [];
        if (!q)
          matches = db
            .exec("SELECT rowid FROM readings ORDER BY rowid")[0]
            .values.flat();
        else if (/^\d+(\.\d+)?$/.test(q))
          matches =
            db
              .exec("SELECT rowid FROM readings WHERE number = ?", [q])[0]
              ?.values.flat() || [];
        else {
          const stmt = db.prepare(
            "SELECT rowid,* FROM readings ORDER BY rowid",
          );
          try {
            while (stmt.step()) {
              const [row, , ur, ar] = stmt.get();
              if (fold(ur).includes(q) || (ar && fold(ar).includes(q)))
                matches.push(row);
            }
          } finally {
            stmt.free();
          }
        }
        setResults(matches);
        setPos(0);
      },
      query ? 280 : 0,
    );
    return () => clearTimeout(delay);
  }, [db, query]);
  const row = results[pos];
  const [number, urdu, arabic] =
    db && row
      ? db.exec("SELECT * FROM readings WHERE rowid=?", [row])[0].values[0]
      : [];
  async function nextEnglish() {
    const rows =
      db.exec("SELECT number FROM readings WHERE rowid>? ORDER BY rowid", [
        row,
      ])[0]?.values || [];
    const english = await unpack("/research/eng-muslim.bin");
    const next = rows.find(([n]) => english[n]?.trim());
    if (next && reader.current) {
      setQuery(next[0]);
      reader.current.scrollTop = 0;
    }
  }
  function move(delta) {
    if (!direct && !results[pos + delta]) return;
    if (fold(query) && /^\d+(\.\d+)?$/.test(fold(query))) {
      const next = db.exec("SELECT number FROM readings WHERE rowid=?", [
        row + delta,
      ])[0]?.values[0][0];
      if (next) setQuery(next);
    } else setPos(pos + delta);
    reader.current.scrollTop = 0;
  }
  const editionURL = alternate
    ? "https://github.com/AhmedBaset/hadith-json"
    : "https://github.com/fawazahmed0/hadith-api/tree/1/editions";
  const direct = /^\d+(\.\d+)?$/.test(fold(query));
  return (
    <main className="library hadith" ref={reader}>
      <h1>Hadith library</h1>
      {error ? (
        <p role="alert">
          The database couldn’t be opened. Check that the library is included in
          this build.
        </p>
      ) : !book ? (
        <p>Opening library…</p>
      ) : (
        <>
          <label className="book-label">
            {options.length} collections ·{" "}
            {options.reduce((n, b) => n + b.count, 0).toLocaleString("en")}{" "}
            entries
            <select
              aria-label="Choose volume"
              value={alternate ? "muslim" : id}
              onChange={(e) => select(e.target.value)}
            >
              {options.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          {(id === "muslim" || alternate) && (
            <>
              <div className="modes">
                <button
                  aria-pressed={!alternate}
                  onClick={() => select("muslim")}
                >
                  Urdu edition
                </button>
                <button
                  aria-pressed={alternate}
                  onClick={() => select("muslim-en")}
                >
                  English edition
                </button>
              </div>
              <small>
                Each edition uses its own numbering. Switching opens its first
                entry.
              </small>
            </>
          )}
          <label className="search">
            <Search size={18} />
            <input
              dir="auto"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                alternate
                  ? "Number, English or Arabic"
                  : "Number, Urdu or Arabic"
              }
            />
          </label>
          <div className="provenance">
            {alternate
              ? "Hadith JSON · English and Arabic · Begins with the Book of Faith"
              : "Hadith API · Separate Arabic, English and Urdu editions. Numbering may differ from printed books. Some translations are missing."}
          </div>
          {!db ? (
            <p>Opening volume…</p>
          ) : !row ? (
            <p>No matching entries in this volume.</p>
          ) : (
            <>
              {!alternate && (
                <button className="readOnPaper" onClick={async () => {
                  const list = await get("/books/catalog.json").then((response) => response.json());
                  const source = list.find((each) => each.id === id);
                  setPaper({ source: paperSource(source), start: { id, vi: 0, at: row }, at: row });
                }}><BookOpenText size={19} /> Read on paper</button>
              )}
              {paper && (
                <PaperBook title={book.title} source={paper.source} start={paper.start} onPlace={({ at }) => { paper.at = at; }}
                  close={() => { setPaper(null); if (paper.at !== row) setQuery(db.exec("SELECT number FROM readings WHERE rowid=?", [paper.at])[0].values[0][0]); }} />
              )}
              <div className="paging">
                <button
                  aria-label="Previous entry"
                  disabled={direct ? row === 1 : pos === 0}
                  onClick={() => move(-1)}
                >
                  <ChevronLeft />
                </button>
                <div>
                  <b>
                    Hadith {number}
                  </b>
                  <small>
                    {direct
                      ? book.count.toLocaleString("en") + " entries"
                      : pos +
                        1 +
                        " of " +
                        results.length.toLocaleString("en") +
                        (query ? " matches" : "")}
                  </small>
                </div>
                <button
                  aria-label="Next entry"
                  disabled={
                    direct
                      ? row === book.count
                      : pos === results.length - 1
                  }
                  onClick={() => move(1)}
                >
                  <ChevronRight />
                </button>
              </div>
              <div
                className="pageSurface hadithPageSurface"
                {...gestures(move, true)}
              >
                  <a
                    className="source"
                    href={editionURL}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Edition files
                    <ArrowUpRight size={15} />
                  </a>
                {arabic && (
                  <p lang="ar" dir="rtl">
                    {arabic}
                  </p>
                )}
                {alternate && <p lang="en">{urdu}</p>}
                {!alternate && (
                  <Translation book={id} number={number} jump={nextEnglish} />
                )}
                {!alternate &&
                  (urdu?.trim() ? (
                    <Urdu>{urdu}</Urdu>
                  ) : (
                    <p>Urdu translation unavailable.</p>
                  ))}
                <ReportReading reference={book.title + " · Hadith " + number} source={editionURL} />
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
