import { Urdu } from "./Urdu.jsx";
import ReportReading from "./ReportReading.jsx";
import { unpack } from "./library-data";
import { useSpreadWidth, usePageTurn } from "./page-turn";
import { Translation } from "./Learning";
import { PaperBook } from "./PaperReader.jsx";
import { paperSource } from "./paper-source.js";
import ScanPage from "./ScanPage.jsx";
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
    [kind, setKind] = useState("numbered"),
    [id, setId] = useState(initialBook);
  const [db, setDb] = useState(null),
    [error, setError] = useState(false),
    [query, setQuery] = useState(initialNumber),
    [results, setResults] = useState([]),
    [pos, setPos] = useState(0);
  const [paper, setPaper] = useState(null);
  const wide = useSpreadWidth();
  const gestures = usePageTurn();
  const reader = useRef(null);
  const alternate = id === "muslim-en";
  const book = catalog.find((x) => x.id === id);
  const scans = kind === "scan",
    options = catalog.filter((x) => x.kind === kind && x.id !== "muslim-en");
  const unit = scans ? "PDF page" : "Hadith";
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
  const spread = scans && wide;
  function turn(delta) {
    const target = Number(number) + delta * (spread ? 2 : 1);
    if (target > book.count || (target < 1 && Number(number) === 1)) return;
    setQuery(String(Math.max(1, target)));
    reader.current
      .querySelector(".archivePages")
      ?.scrollIntoView({ block: "start" });
  }
  function move(delta) {
    if (!direct && !(scans && !query) && !results[pos + delta]) return;
    if (scans && (!query || direct)) return turn(delta);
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
          <div className="modes">
            {["numbered", "scan"].map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => {
                  if (kind !== k) {
                    setKind(k);
                    select(catalog.find((x) => x.kind === k).id);
                  }
                }}
              >
                {k === "scan" ? "Archive scans" : "Numbered texts"}
              </button>
            ))}
          </div>
          <label className="book-label">
            {options.length} {scans ? "volumes" : "collections"} ·{" "}
            {options.reduce((n, b) => n + b.count, 0).toLocaleString("en")}{" "}
            {scans ? "pages" : "entries"}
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
                  : scans
                    ? "Page number or Urdu"
                    : "Number, Urdu or Arabic"
              }
            />
          </label>
          <div className="provenance">
            {alternate
              ? "Hadith JSON · English and Arabic · Begins with the Book of Faith"
              : scans
                ? "Original printed pages · Search uses unverified OCR."
                : "Hadith API · Separate Arabic, English and Urdu editions. Numbering may differ from the scans. Some translations are missing."}
          </div>
          {!db ? (
            <p>Opening volume…</p>
          ) : !row ? (
            <p>No matching entries in this volume.</p>
          ) : (
            <>
              {!scans && !alternate && (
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
                    {unit} {number}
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
                    scans && (direct || !query)
                      ? Number(number) + (spread ? 1 : 0) >= book.count
                      : direct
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
                {scans ? (
                  <>
                    <div
                      className={
                        spread ? "archivePages readingSpread" : "archivePages"
                      }
                      dir="rtl"
                    >
                      <ScanPage
                        volume={book}
                        title={book.title}
                        page={number}
                        goTo={(page) => setQuery(String(page))}
                        key={book.id + ":" + number}
                      />
                      {spread && Number(number) < book.count && (
                        <ScanPage
                          volume={book}
                          title={book.title}
                          second
                          page={Number(number) + 1}
                          key={book.id + ":" + (Number(number) + 1)}
                        />
                      )}
                    </div>
                  </>
                ) : (
                  <a
                    className="source"
                    href={editionURL}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Edition files
                    <ArrowUpRight size={15} />
                  </a>
                )}
                {arabic && (
                  <p lang="ar" dir="rtl">
                    {arabic}
                  </p>
                )}
                {alternate && <p lang="en">{urdu}</p>}
                {!scans && !alternate && (
                  <Translation book={id} number={number} jump={nextEnglish} />
                )}
                {!scans &&
                  !alternate &&
                  (urdu?.trim() ? (
                    <Urdu>{urdu}</Urdu>
                  ) : (
                    <p>Urdu translation unavailable.</p>
                  ))}
                <ReportReading reference={book.title + " · " + unit + " " + number} source={scans ? undefined : editionURL} />
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
