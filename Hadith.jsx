import React, { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  Search,
  ChevronRight,
  ChevronLeft,
  BookOpen,
} from "lucide-react";
import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { gunzipSync } from "fflate";

let engine;
async function get(path, signal) {
  const result = await fetch(path, { signal });
  if (!result.ok) throw Error("Reading failed");
  return result;
}
function fold(s) {
  return s
    .normalize("NFKD")
    .replace(/[\u0640\u064b-\u065f\u0670\u200b-\u200f]/g, "")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ه/g, "ہ")
    .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
export default function Hadith() {
  const [catalog, setCatalog] = useState([]),
    [kind, setKind] = useState("numbered"),
    [id, setId] = useState("bukhari");
  const [db, setDb] = useState(null),
    [error, setError] = useState(false),
    [query, setQuery] = useState(""),
    [results, setResults] = useState([]),
    [pos, setPos] = useState(0);
  const reader = useRef(null);
  const book = catalog.find((x) => x.id === id);
  const scans = kind === "scan",
    options = catalog.filter((x) => x.kind === kind);
  const unit = scans ? "PDF page" : "Hadith";
  useEffect(() => {
    const ctrl = new AbortController();
    get("/hadith/catalog.json", ctrl.signal)
      .then((r) => r.json())
      .then(setCatalog)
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
      engine ??= fetch(wasm)
        .then((r) => r.arrayBuffer())
        .then((wasmBinary) => initSqlJs({ wasmBinary }));
      const [SQL, body] = await Promise.all([
        engine,
        get("/hadith/" + book.id + ".bin", ctrl.signal).then((r) =>
          r.arrayBuffer(),
        ),
      ]);
      if (ctrl.signal.aborted) return;
      connection = new SQL.Database(gunzipSync(new Uint8Array(body)));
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
            "SELECT rowid,urdu,arabic FROM readings ORDER BY rowid",
          );
          try {
            while (stmt.step()) {
              const [row, ur, ar] = stmt.get();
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
      ? db.exec("SELECT number,urdu,arabic FROM readings WHERE rowid=?", [
          row,
        ])[0].values[0]
      : [];
  function move(delta) {
    if (fold(query) && /^\d+(\.\d+)?$/.test(fold(query))) {
      const next = db.exec("SELECT number FROM readings WHERE rowid=?", [
        row + delta,
      ])[0]?.values[0][0];
      if (next) setQuery(next);
    } else setPos(pos + delta);
    reader.current.scrollTop = 0;
  }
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
              value={id}
              onChange={(e) => select(e.target.value)}
            >
              {options.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          <label className="search">
            <Search size={18} />
            <input
              dir="auto"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                scans ? "Page number or Urdu" : "Number, Urdu or Arabic"
              }
            />
          </label>
          <div className="provenance">
            {scans
              ? "Internet Archive · Uncorrected Urdu OCR. Check the scan before quoting. Page numbers refer to the PDF."
              : "Hadith API · Separate Arabic and Urdu editions. Numbering may differ from the scans. Some translations are missing."}
          </div>
          {!db ? (
            <p>Opening volume…</p>
          ) : !row ? (
            <p>No matching entries in this volume.</p>
          ) : (
            <>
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
                    direct ? row === book.count : pos === results.length - 1
                  }
                  onClick={() => move(1)}
                >
                  <ChevronRight />
                </button>
              </div>
              {scans ? (
                <a
                  target="_blank"
                  rel="noreferrer"
                  className="source"
                  href={
                    book.url + "/page/n" + (Number(number) - 1) + "/mode/1up"
                  }
                >
                  <BookOpen size={17} />
                  View original scan
                  <ArrowUpRight size={15} />
                </a>
              ) : (
                <a
                  className="source"
                  href="https://github.com/fawazahmed0/hadith-api/tree/1/editions"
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
              {urdu?.trim() ? (
                <p lang="ur" dir="rtl">
                  {urdu}
                </p>
              ) : (
                <p>
                  {scans
                    ? "No readable OCR on this page. Open the original scan."
                    : "Urdu translation unavailable."}
                </p>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
