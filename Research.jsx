import { Parallel } from "./Learning";
import React, { useState, useEffect, useRef } from "react";
import { ArrowLeft, Search } from "lucide-react";
const lang = (t) =>
  /[\u0600-\u06ff]/.test(t) ? (/[ٹڈڑںےہ]/.test(t) ? "ur" : "ar") : "en";
export default function Research({
  exit,
  initial = "All",
  back = "Explore",
  query = "",
  focusHeading = false,
  openBooks,
}) {
  const [q, set] = useState(query),
    [data, show] = useState(null),
    [choice, filter] = useState(initial),
    [offset, page] = useState(0),
    [retry, again] = useState(0);
  const heading = useRef(null);
  useEffect(() => {
    if (focusHeading) heading.current?.focus();
  }, [focusHeading]);
  const worker = useRef(),
    serial = useRef(0);
  useEffect(() => {
    const w = new Worker(new URL("./research-worker.js", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    w.onmessage = (e) => {
      if (e.data.request === serial.current) show(e.data);
    };
    w.onerror = () => show({ error: true });
    return () => w.terminate();
  }, [retry]);
  useEffect(() => {
    const request = ++serial.current;
    show(null);
    if (!q.trim()) return;
    const t = setTimeout(
      () =>
        worker.current.postMessage({
          query: q,
          request,
          offset,
        }),
      300,
    );
    return () => clearTimeout(t);
  }, [q, offset, retry, choice]);
  const rows =
    data?.results?.filter((x) => choice === "All" || x.key === choice) || [];
  const reveal = (id) => {
    const element = document.getElementById("source-" + id);
    if (!element) return;
    element.open = true;
    element.scrollIntoView({ block: "start" });
    element.querySelector("summary").focus({ preventScroll: true });
  };
  const search = (text) => {
    page(0);
    set(text);
  };
  return (
    <main className="library research">
      {back && (
        <button onClick={exit}>
          <ArrowLeft size={16} />
          {back}
        </button>
      )}
      <h1 ref={heading} tabIndex={-1}>
        Smart search
      </h1>
      <label className="search">
        <Search size={18} />
        <input
          dir="auto"
          type="search"
          aria-label="Search the library"
          placeholder="Search the library"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {openBooks && q.trim() && (
        <button className="start" onClick={() => openBooks(q.trim())}>
          Search book pages offline
        </button>
      )}
      <div className="filters">
          {["All", "Quran", "Hadith", "Tafsir"].map((x) => (
            <button
              key={x}
              aria-pressed={choice === x}
              className={choice === x ? "active" : ""}
              onClick={() => {
                filter(x);
                page(0);
              }}
            >
              {x}
            </button>
          ))}
      </div>
      {!q.trim() ? (
        <>
          <p>
            Ask a question in English, Urdu, Roman Urdu or Arabic. Answers are quoted from the Quran, Hadith and Tafsir on this device.
          </p>
          {[
            "Can I shorten my prayers while travelling?",
            "How should I treat my parents?",
            "What should I do when I feel sad?",
            "سفر میں نماز قصر",
          ].map((s) => (
            <button key={s} className="item" onClick={() => search(s)}>
              <Search size={17} />
              <span>{s}</span>
            </button>
          ))}
        </>
      ) : !data ? (
        <p aria-live="polite">Searching offline…</p>
      ) : data.error ? (
        <button onClick={() => again(retry + 1)}>
          Unable to search · Retry
        </button>
      ) : !rows.length ? (
        <p role="status">No matches. Try fewer keywords or a different language.</p>
      ) : (
        <>
          {data.answer && choice === "All" && (
            <section className="digest answer" aria-live="polite" aria-busy={Boolean(data.refining)}>
              <h2>{data.answer.points.length ? data.topic || "What the sources say" : data.refining ? "Reading the sources…" : "No direct answer found"}</h2>
              {!data.answer.points.length && (
                <p className="answerNote">No passage here answers this directly. The closest matches are below.</p>
              )}
              <ol>
                {data.answer.points.map((point) => (
                  <li key={point.id} className={"answerPoint " + point.kind.toLowerCase()}>
                    <blockquote dir="auto" lang={lang(point.quote)}>{point.quote.replace(/\[\d+\]/g, "").replace(/([:;])(?=[A-Z"])/g, "$1 ")}</blockquote>
                    <button className="citation" onClick={() => reveal(point.id)}>
                      {point.source}
                      {point.grade && <span className="grade">{point.grade}</span>}
                    </button>
                  </li>
                ))}
              </ol>
              {data.answer.points.length > 0 && <small>
                These are exact quotations, not a fatwa. Open a source to read it in full, and ask a scholar about your own situation.
              </small>}
            </section>
          )}
          <div className="sources">
            {rows.map(
              ({ key, total, rows }) =>
                rows.length > 0 && (
                  <div key={key}>
                    <h3>
                      {key}
                    </h3>
                    {rows.map((r) => (
                      <details key={r.id} id={"source-" + r.id}>
                        <summary>
                          <small>{r.source}{r.grade && <span className={"grade" + (/weak/.test(r.grade) ? " weak" : "")}>{r.grade}</span>}</small>
                          <span dir="auto" lang={lang(r.preview)}>{r.preview.replace(/\[\d+\]/g, "")}</span>
                        </summary>
                        <p className="sourceTitle" dir="auto">{r.title}</p>
                        {r.info && <p dir="auto">{r.info}</p>}
                        {key === "Tafsir" && <Parallel source={r.source} />}
                        {r.body.split(/\n\s*\n/).map((text, i) => (
                          <p key={i} dir="auto" lang={lang(text)}>
                            {text}
                          </p>
                        ))}
                        {r.url && (
                          <a href={r.url} target="_blank" rel="noreferrer">
                            Original source ↗
                          </a>
                        )}
                      </details>
                    ))}
                  </div>
                ),
            )}
            <div className="paging">
              <button disabled={!offset} onClick={() => page(offset - 12)}>
                Previous
              </button>
              <small>Page {offset / 12 + 1}</small>
              <button
                disabled={!rows.some((x) => x.total > offset + 12)}
                onClick={() => page(offset + 12)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
