import links from "./tafsir-links.json";
import React, { useEffect, useState, useRef } from "react";
import {
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  ArrowUpRight,
  Search,
} from "lucide-react";
import { get, fold, loadBook } from "./database.js";

export default function Tafsir({ reference, start, back }) {
  const [list, setList] = useState([]),
    [id, setId] = useState("en1"),
    [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    get("/tafsir/catalog.json", controller.signal)
      .then((r) => r.json())
      .then((data) => {
        setId(
          data.find(
            (b) => b.lang === "en" && start >= b.first && start <= b.last,
          )?.id || "en1",
        );
        setList(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [start]);
  const book = list.find((x) => x.id === id);
  return (
    <main className="library hadith tafsir">
      {reference && (
        <button onClick={back}>
          <ArrowLeft size={18} />
          Back to ayah {reference}
        </button>
      )}
      <h1>Tafsir library</h1>
      {error ? (
        <p role="alert">Couldn’t load the tafsir catalog.</p>
      ) : !book ? (
        <p>Opening library…</p>
      ) : (
        <>
          <div className="modes">
            {["en", "ur"].map((l) => (
              <button
                key={l}
                aria-pressed={l === book.lang}
                onClick={() => {
                  if (l !== book.lang) setId(l + "1");
                }}
              >
                {l === "en" ? "Ibn Kathir · EN" : "Tafheem · UR"}
              </button>
            ))}
          </div>
          <label className="book-label">
            {book.title} · {book.lang === "en" ? "English" : "Urdu"}
            <select
              aria-label="Tafsir volume"
              value={id}
              onChange={(e) => setId(e.target.value)}
            >
              {list
                .filter((x) => x.lang === book.lang)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    Volume {x.volume} · PDF pages {x.first}–{x.last}
                  </option>
                ))}
            </select>
          </label>
          <Volume
            key={book.id}
            book={book}
            start={
              book.lang === "en" && start >= book.first && start <= book.last
                ? start
                : book.first
            }
          />
        </>
      )}
    </main>
  );
}

function Volume({ book, start }) {
  const [db, setDb] = useState(null),
    [query, setQuery] = useState(""),
    [current, setCurrent] = useState(start),
    [hits, setHits] = useState(null),
    [failed, setFailed] = useState(false);
  const container = useRef(null);
  useEffect(() => {
    let conn;
    const ctrl = new AbortController();
    loadBook("/tafsir/" + book.id + ".bin", ctrl.signal)
      .then((c) => {
        if (ctrl.signal.aborted) {
          c?.close();
          return;
        }
        conn = c;
        setDb(c);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => {
      ctrl.abort();
      conn?.close();
    };
  }, [book]);
  useEffect(() => {
    if (!db) return;
    const timer = setTimeout(() => {
      const q = fold(query);
      if (!q) {
        setHits(null);
        return;
      }
      if (/^\d+$/.test(q)) {
        const n = Number(q);
        setHits(n >= book.first && n <= book.last ? null : []);
        if (n >= book.first && n <= book.last) setCurrent(n);
        return;
      }
      const rows = [];
      const sql = db.prepare("SELECT page,text FROM readings ORDER BY page");
      try {
        while (sql.step()) {
          const [n, text] = sql.get();
          if (fold(text).includes(q)) rows.push(n);
        }
      } finally {
        sql.free();
      }
      setHits(rows);
      if (rows.length) setCurrent(rows[0]);
    }, 220);
    return () => clearTimeout(timer);
  }, [db, query, book]);
  const [text, method] =
    db?.exec("SELECT text,ocr FROM readings WHERE page=?", [current])[0]
      ?.values[0] || [];
  const pos = hits?.indexOf(current);
  function move(by) {
    if (hits) setCurrent(hits[pos + by]);
    else {
      setQuery("");
      setCurrent(current + by);
    }
    container.current.closest("main").scrollTop = 0;
  }
  return (
    <div ref={container}>
      <label className="search">
        <Search size={18} />
        <input
          type="search"
          dir="auto"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Page or words in this volume"
        />
      </label>
      <div className="provenance">
        Scanned text can contain errors. Check the original page before quoting.
      </div>
      {failed ? (
        <p role="alert">Couldn’t open this volume.</p>
      ) : !db ? (
        <p>Opening volume…</p>
      ) : hits?.length === 0 ? (
        <p>No match in this volume.</p>
      ) : (
        <>
          <div className="paging">
            <button
              aria-label="Previous page"
              disabled={hits ? pos <= 0 : current <= book.first}
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </button>
            <div>
              <b>PDF page {current}</b>
              <small>
                {hits ? pos + 1 + " of " + hits.length + " matches" : method}
              </small>
            </div>
            <button
              aria-label="Next page"
              disabled={hits ? pos === hits.length - 1 : current >= book.last}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <a
            className="source"
            href={book.url + "/page/n" + (current - 1) + "/mode/1up"}
            target="_blank"
            rel="noreferrer"
          >
            View original scan
            <ArrowUpRight size={15} />
          </a>
          {(method === "Scan only" ||
            current === book.first ||
            (book.lang === "en" && Object.values(links).includes(current))) && (
            <details
              className="offlineScan"
              key={current}
              open={current === start || !text}
            >
              <summary>Original page · offline</summary>
              <img
                src={
                  "/tafsir/scans/" +
                  (book.lang === "ur"
                    ? book.id + (current === 1 ? "" : "-" + current)
                    : current) +
                  ".jpg"
                }
                alt={book.title + " PDF page " + current}
              />
            </details>
          )}
          {text ? (
            <p lang={book.lang} dir={book.lang === "ur" ? "rtl" : undefined}>
              {text}
            </p>
          ) : (
            <p>This page is available as a scan.</p>
          )}
        </>
      )}
    </div>
  );
}
