import { Parallel } from "./Learning";
import Directory from "./Directory.jsx";
import React, { useState, useEffect, useRef } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { islamQAInfoURL } from "./research-sources";
import { answerQuestion } from "./local-answer.js";
const languageName = (text) => /[\u0600-\u06ff]/.test(text) ? (/[ٹڈڑںےہ]/.test(text) ? "Urdu" : "Arabic") : "English";
const buildSummary = (query, rows) => {
  const snippets = rows.flatMap(({ rows: items }) => items.slice(0, 2).map((r) => r.preview)).filter(Boolean);
  if (!snippets.length) return "";
  const clean = snippets.map((x) => x.replace(/\s+/g, " ").trim()).join(" ");
  const excerpt = clean.length > 360 ? clean.slice(0, 360).replace(/\s+\S*$/, "") + "…" : clean;
  return "Offline summary for \"" + query + "\" (" + languageName(query) + "). The matching passages focus on " + excerpt;
};
const lang = (t) =>
  /[\u0600-\u06ff]/.test(t) ? (/[ٹڈڑںےہ]/.test(t) ? "ur" : "ar") : "en";
export default function Research({
  exit,
  initial = "All",
  back = "Explore",
  query = "",
  focusHeading = false,
  openBooks,
  quranRows,
  studyPool,
  cards = [],
  openReference,
}) {
  const [directory, browse] = useState(false),
    [institution, select] = useState("");
  const [q, set] = useState(query),
    [data, show] = useState(null),
    [choice, filter] = useState(initial),
    [offset, page] = useState(0),
    [retry, again] = useState(0);
  const heading = useRef(null);
  const rows = data?.results?.filter((x) => choice === "All" || x.key === choice) || [];
  const localAnswer = answerQuestion(q, { quranRows, studyPool, cards, matches: rows });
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
    if (!q.trim() && choice !== "Fatwa") return;
    const t = setTimeout(
      () =>
        worker.current.postMessage({
          query: q,
          request,
          offset,
          institution,
          browseFatwas: choice === "Fatwa",
        }),
      300,
    );
    return () => clearTimeout(t);
  }, [q, offset, retry, institution, choice]);
  const search = (text) => {
    page(0);
    set(text);
  };
  if (directory) return <Directory initial={q} back={() => browse(false)} />;
  return (
    <main className="library research">
      {back && (
        <button onClick={exit}>
          <ArrowLeft size={16} />
          {back}
        </button>
      )}
      <h1 ref={heading} tabIndex={-1}>
        {initial === "Fatwa" ? "Fatwas" : "Smart search"}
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
      {initial !== "Fatwa" && openBooks && q.trim() && (
        <button className="start" onClick={() => openBooks(q.trim())}>
          Search book pages offline
        </button>
      )}
      {initial !== "Fatwa" && (
        <div className="filters">
          {["All", "Quran", "Hadith", "Tafsir", "Fatwa"].map((x) => (
            <button
              key={x}
              aria-pressed={choice === x}
              className={choice === x ? "active" : ""}
              onClick={() => {
                filter(x);
                select("");
                page(0);
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      {choice === "Fatwa" && (
        <p className="externalNotice">
          Fatwa answers are opened from their original publisher websites.
          IlmShelf does not copy or index fatwa answers for offline use.
        </p>
      )}
      {!q.trim() && choice !== "Fatwa" ? (
        <>
          <p>
            Search Quran, Hadith, Tafsir and fatwas offline.
          </p>
          {[
            "Fasting in Ramadan",
            "Prayer while travelling",
            "Zakat",
            "طلب العلم",
          ].map((s) => (
            <button key={s} className="item" onClick={() => search(s)}>
              <Search size={17} />
              <span>{s}</span>
            </button>
          ))}
          <h2>External references</h2>
          <p>
            Read a complete answer on the original publisher website. For
            personal rulings, ask a qualified Sunni scholar.
          </p>
          <p className="credits">
            <a href="https://islamqa.org/">IslamQA.org scholar directory</a>
            <br />
            <a href="https://www.dar-alifta.org/">Dar al-Ifta Egypt</a>
          </p>
        </>
      ) : !data ? (
        <p aria-live="polite">Searching offline…</p>
      ) : data.error ? (
        <button onClick={() => again(retry + 1)}>
          Unable to search · Retry
        </button>
      ) : !rows.length && !localAnswer ? (
        <>
          <p role="status">No verified answer or matching passage was found in the local library.</p>
          <small>IlmShelf does not invent answers or use an online model. Try a Quran reference, a surah name, or a topic present in the downloaded library.</small>
        </>
      ) : (
        <>
          {localAnswer && <div className="digest localAnswer" aria-label="Verified local answer">
            <h2>{localAnswer.extractive ? "Matching local passage" : "Answer from this device"}</h2>
            {localAnswer.arabic && <p className="arabic" dir="rtl">{localAnswer.arabic}</p>}
            <p className="answerSummary">{localAnswer.answer}</p>
            <div className="answerCitations">
              {localAnswer.citations.map((citation) => citation.ref && openReference ? (
                <button key={citation.label} className="citation" onClick={() => openReference(citation.ref)}>{citation.label} ↗</button>
              ) : citation.resultId ? (
                <button key={citation.label} className="citation" onClick={() => {
                  const element = document.getElementById("source-" + citation.resultId);
                  element?.setAttribute("open", "");
                  element?.scrollIntoView({ block: "start" });
                }}>{citation.label} ↗</button>
              ) : (
                <a key={citation.label} className="citation" href={citation.href} target="_blank" rel="noreferrer">{citation.label} ↗</a>
              ))}
            </div>
            <small>Derived from the packaged local library. No generated or online answer was used.</small>
          </div>}
          {rows.length > 0 && <div className="digest">
            <h2>{q.trim() ? "Matching local passages" : "Collection preview"}</h2>
            <p className="answerSummary">{q.trim() ? buildSummary(q, rows) : "Browse the local collection by topic and source."}</p>
            <small>
              These are matching offline excerpts, not a generated ruling. Read the full context and consult a qualified scholar for personal rulings.
            </small>
            {rows.map(
              ({ key, related, rows: [r] }) =>
                r && (
                  <div key={key}>
                    <button
                      className="citation"
                      onClick={() => {
                        const element = document.getElementById(
                          "source-" + r.id,
                        );
                        element.open = true;
                        element.scrollIntoView({ block: "start" });
                        element
                          .querySelector("summary")
                          .focus({ preventScroll: true });
                      }}
                    >
                      {key === "Quran" ? "" : key + " · "}
                      {r.source} ↘ {related ? " · Partial match" : ""}
                    </button>
                    <p dir="auto" lang={lang(r.preview)}>
                      {r.preview}
                    </p>
                  </div>
                ),
            )}
          </div>}
          <div className="sources">
            {rows.map(
              ({ key, total, rows }) =>
                rows.length > 0 && (
                  <div key={key}>
                    <h3>
                      {key} · {total} {total === 1 ? "match" : "matches"}
                    </h3>
                    {rows.map((r) => (
                      <details key={r.id} id={"source-" + r.id}>
                        <summary>
                          <small>{r.source}</small>
                          <span dir="auto">{r.title}</span>
                        </summary>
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
      {["Fatwa", "All"].includes(choice) && (
        <div className="researchLinks">
          <button className="directoryLink" onClick={() => browse(true)}>
            IslamQA.org · Deoband and 266 scholars →
          </button>
          <p>
            <a href={islamQAInfoURL} target="_blank" rel="noreferrer">
              Search IslamQA.info online ↗
            </a>
            <br />
            <small>Internet required.</small>
          </p>
        </div>
      )}
    </main>
  );
}
