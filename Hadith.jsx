import { Urdu } from "./Urdu.jsx";
import SelectedHadith from "./SelectedHadith.jsx";
import ReportReading from "./ReportReading.jsx";
import { unpack } from "./library-data";
import { usePageTurn } from "./page-turn";
import { Translation } from "./Learning";
import { BookButton, PaperBook } from "./PaperReader.jsx";
import { paperSource } from "./paper-source.js";
import React, { useEffect, useState, useRef } from "react";
import {
  Search,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { duaBooks } from "./duas.js";
import { gradeLine } from "./hadith-grade.js";
import GlassBar from "./GlassBar.jsx";
import { get, fold, loadBook } from "./database.js";
/** Row numbers of the entries that match, in book order. */
function find(db, query) {
  const q = fold(query);
  if (!q) return db.exec("SELECT rowid FROM readings ORDER BY rowid")[0].values.flat();
  if (/^\d+(\.\d+)?$/.test(q))
    return db.exec("SELECT rowid FROM readings WHERE number = ?", [q])[0]?.values.flat() || [];
  const matches = [];
  const stmt = db.prepare("SELECT rowid,* FROM readings ORDER BY rowid");
  try {
    while (stmt.step()) {
      const [row, , ur, ar] = stmt.get();
      if (fold(ur).includes(q) || (ar && fold(ar).includes(q))) matches.push(row);
    }
  } finally {
    stmt.free();
  }
  return matches;
}
export default function Hadith({ place }) {
  const [selected, setSelected] = useState(place?.[0] === "selected");
  const parts = (
    <GlassBar className="glassTabs short" role="group" aria-label="Hadith" chosen={selected ? 1 : 0}>
      <button aria-pressed={!selected} onClick={() => setSelected(false)}>Six collections</button>
      <button aria-pressed={selected} onClick={() => setSelected(true)}>Selected, explained</button>
    </GlassBar>
  );
  const own = place?.[0] === "selected";
  return selected ? <SelectedHadith start={own ? place[1] : ""} language={own ? place[2] : ""}>{parts}</SelectedHadith>
    : <Collections place={own ? undefined : place}>{parts}</Collections>;
}
function Collections({ place: [initialBook, initialNumber] = ["bukhari", ""], children }) {
  const [catalog, setCatalog] = useState([]),
    [chosen, setChosen] = useState(initialBook);
  // The last open book stays on the page until the chosen one is ready.
  const [{ id, db, english, grades }, setVolume] = useState({ id: initialBook, db: null }),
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
    async function load() {
      const [connection, english, grades] = await Promise.all([
        loadBook(chosen === "muslim-en" ? "/study/muslim-en.bin" : "/hadith/" + chosen + ".bin", ctrl.signal),
        chosen === "muslim-en" ? null : unpack("/research/eng-" + chosen + ".bin").catch(() => null),
        /^(bukhari|muslim)/.test(chosen) ? {} : unpack("/research/grades-" + chosen + ".bin").catch(() => null),
      ]);
      if (ctrl.signal.aborted) {
        connection?.close();
        return;
      }
      const start = db || chosen !== initialBook ? "" : query;
      setVolume({ id: chosen, db: connection, english, grades });
      setQuery(start);
      setResults(find(connection, start));
      setPos(0);
    }
    load().catch(() => {
      if (!ctrl.signal.aborted) setError(true);
    });
    return () => ctrl.abort();
  }, [chosen, !book]);
  useEffect(() => () => db?.close(), [db]);
  useEffect(() => {
    if (!db) return;
    const delay = setTimeout(
      () => {
        setResults(find(db, query));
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
  function nextEnglish() {
    const rows =
      db.exec("SELECT number FROM readings WHERE rowid>? ORDER BY rowid", [
        row,
      ])[0]?.values || [];
    const next = rows.find(([n]) => english?.[n]?.trim());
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
      <div className="hadithHead">
        <h1>Hadith library</h1>
        {db && row && !alternate && (
          <BookButton onClick={async () => {
            const list = await get("/books/catalog.json").then((response) => response.json());
            const source = list.find((each) => each.id === id);
            setPaper({ source: paperSource(source), start: { id, vi: 0, at: row }, at: row });
          }} />
        )}
      </div>
      {children}
      {error ? (
        <p role="alert">
          The database couldn’t be opened. Check that the library is included in
          this build.
        </p>
      ) : !book ? (
        <p>Opening library…</p>
      ) : (
        <>
          <GlassBar className="glassTabs collections" role="group" aria-label="Collection" chosen={options.findIndex((x) => x.id === (chosen === "muslim-en" ? "muslim" : chosen))}>
            {options.map((x) => (
              <button key={x.id} aria-pressed={x.id === (chosen === "muslim-en" ? "muslim" : chosen)} aria-label={x.title} onClick={() => setChosen(x.id)}>
                {duaBooks[x.id][0]}
              </button>
            ))}
          </GlassBar>
          {(id === "muslim" || alternate) && (
            <>
              <GlassBar className="glassTabs short" role="group" aria-label="Edition" chosen={chosen === "muslim-en" ? 1 : 0}>
                <button
                  aria-pressed={chosen !== "muslim-en"}
                  onClick={() => setChosen("muslim")}
                >
                  Urdu edition
                </button>
                <button
                  aria-pressed={chosen === "muslim-en"}
                  onClick={() => setChosen("muslim-en")}
                >
                  English edition
                </button>
              </GlassBar>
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
          {!db ? (
            <p>Opening volume…</p>
          ) : !row ? (
            <p>No matching entries in this volume.</p>
          ) : (
            <>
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
                {arabic ? (
                  <p lang="ar" dir="rtl">
                    {arabic}
                  </p>
                ) : (
                  <small>No separate Arabic in this edition. It may be printed with the hadith before or after.</small>
                )}
                {alternate && <p lang="en">{urdu}</p>}
                {!alternate && (
                  <Translation book={id} number={number} rows={english} jump={nextEnglish} />
                )}
                {!alternate &&
                  (urdu?.trim() ? (
                    <Urdu>{urdu}</Urdu>
                  ) : (
                    <p>Urdu translation unavailable.</p>
                  ))}
                <p className="hadithGrade">{grades ? gradeLine(book.title, grades[number]) : "The grading could not be opened."}</p>
                <ReportReading reference={book.title + " · Hadith " + number} source={editionURL} />
              </div>
              <div className="provenance">
                {alternate
                  ? "Hadith JSON · English and Arabic · Begins with the Book of Faith"
                  : "Hadith API · Separate Arabic, English and Urdu editions. Numbering may differ from printed books. Some translations are missing."}{" "}
                <a href={editionURL} target="_blank" rel="noreferrer">Edition files ↗</a>
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
