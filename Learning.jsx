import { Urdu } from "./Urdu.jsx";
import { isExternalOnlyResearchSource } from "./research-sources";
import React, { useEffect, useState } from "react";
import { digital, unpack } from "./library-data";
import { loadBook } from "./database";
import { duaBooks, duaReports } from "./duas.js";
import { mainTranslation } from "./translations.js";
export const prayers = [
  [2, 127, "Acceptance"],
  [2, 128, "Submission"],
  [2, 201, "Good in both worlds"],
  [2, 250, "Courage"],
  [2, 285, "Seeking pardon"],
  [2, 286, "Mercy and strength"],
  [3, 8, "Steadfast hearts"],
  [3, 9, "Day of gathering"],
  [3, 16, "Forgive our sins"],
  [3, 38, "Good offspring"],
  [3, 53, "Witnessing faith"],
  [3, 147, "Strength and forgiveness"],
  [3, 191, "Reflection"],
  [3, 192, "Protection from disgrace"],
  [3, 193, "Dying with the righteous"],
  [3, 194, "The promised reward"],
  [4, 75, "Relief from oppression"],
  [5, 83, "Faith"],
  [5, 114, "Isa asks for the table"],
  [7, 23, "Forgiveness"],
  [7, 47, "Said in the Hereafter, on seeing the Fire"],
  [7, 89, "A just decision"],
  [7, 126, "Patience"],
  [7, 151, "Mercy for siblings"],
  [7, 156, "Goodness and mercy"],
  [10, 85, "Trust in Allah"],
  [10, 86, "Deliverance"],
  [11, 47, "Protection from ignorance"],
  [12, 101, "A good ending"],
  [14, 35, "Security"],
  [14, 40, "Prayer"],
  [14, 41, "Parents and believers"],
  [17, 24, "Mercy for parents"],
  [17, 80, "Truth and support"],
  [18, 10, "Guidance"],
  [18, 24, "Right direction"],
  [20, 25, "Ease of heart"],
  [20, 26, "Ease in work"],
  [20, 27, "Clear speech"],
  [20, 114, "Knowledge"],
  [21, 83, "In illness"],
  [21, 87, "In distress"],
  [21, 89, "Longing for a child"],
  [23, 29, "A blessed landing"],
  [23, 97, "Refuge from whispers"],
  [23, 98, "Seeking refuge"],
  [23, 109, "Faith and mercy"],
  [23, 118, "Pardon and mercy"],
  [25, 65, "Protection from punishment"],
  [25, 74, "Family"],
  [26, 83, "Wisdom"],
  [26, 84, "A good legacy"],
  [26, 85, "Paradise"],
  [26, 87, "Resurrection"],
  [27, 19, "Gratitude"],
  [28, 16, "Repentance"],
  [28, 21, "Safety from oppression"],
  [28, 24, "Provision"],
  [29, 30, "Help against corruption"],
  [37, 100, "Righteous children"],
  [38, 35, "Sulayman asks for pardon and a kingdom"],
  [40, 7, "Angels praying for believers"],
  [40, 8, "Angels ask for reunion in Paradise"],
  [40, 9, "Angels ask for protection from evil"],
  [46, 15, "Gratitude and family"],
  [59, 10, "Love for believers"],
  [60, 4, "Reliance"],
  [60, 5, "A prayer for protection"],
  [66, 8, "Light and forgiveness"],
  [66, 11, "A home in Paradise"],
  [71, 28, "Parents and guests"],
];
export function duaCards(rows) {
  return prayers.map(([s, v, title]) => {
    const [ar, text, ur] = rows[s - 1][v - 1];
    return {
      type: 5,
      id: "dua-" + s + ":" + v,
      title,
      ar,
      text,
      lang: mainTranslation().lang,
      rtl: mainTranslation().rtl,
      ur,
      source: "Quran " + s + ":" + v,
      url: "https://quran.com/" + s + "/" + v,
    };
  });
}
const english = {};
/** Supplication reports of the chosen collections, loaded once. */
export const loadDuas = (books) => Promise.all(books.map((book) =>
  (english[book] ??= unpack("/research/eng-" + book + ".bin")
    .then((text) => duaReports(book, text))
    .catch((error) => { delete english[book]; throw error; })))).then((lists) => lists.flat());

const originals = {};
export function Originals({ book, number, urdu = true }) {
  const [text, set] = useState(null);
  useEffect(() => {
    let active = true;
    (originals[book] ??= loadBook("/hadith/" + book + ".bin").catch((error) => { delete originals[book]; throw error; }))
      .then((db) => active && set(db.exec("SELECT arabic,urdu FROM readings WHERE number=?", [number])[0]?.values[0] || []))
      .catch(() => active && set([]));
    return () => { active = false; };
  }, [book, number]);
  if (!text) return <small>Opening the Arabic…</small>;
  return (
    <>
      {text[0] ? <p dir="rtl" lang="ar">{text[0]}</p> : <small>The Arabic is not available for this report.</small>}
      {urdu && text[1] && <Urdu>{text[1]}</Urdu>}
    </>
  );
}

export function HadithDuas({ book, openHadith }) {
  const [reports, set] = useState([]);
  const [query, search] = useState("");
  const [opened, open] = useState(null);
  const [limit, extend] = useState(40);
  useEffect(() => {
    let active = true;
    set([]);
    extend(40);
    loadDuas(book ? [book] : Object.keys(duaBooks)).then((list) => active && set(list)).catch(() => active && set(null));
    return () => { active = false; };
  }, [book]);
  const found = reports?.filter((report) => (report.source + " " + report.text).toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="hadithDuas">
      <label className="search">
        <input type="search" aria-label="Search duas" placeholder="Search: morning, sleep, travel, forgive…" value={query}
          onChange={(e) => { search(e.target.value); extend(40); }} />
      </label>
      {!found ? <p>These duas could not be loaded.</p>
        : !reports.length ? <p>Opening the duas…</p>
        : !found.length ? <p>No dua matches that.</p>
        : <small>{found.length} reports. Each shows who graded it, also where they differ. Those that al-Albani or most of them graded weak are left out.</small>}
      {found?.slice(0, limit).map((report) => (
        <details key={report.id} className="panel" onToggle={(e) => e.currentTarget.open && open(report.id)}>
          <summary><b>{report.source} · {report.grade}</b>{report.text.replace(/^[^:]{0,90}:\s*/, "").slice(0, 110)}…</summary>
          {opened === report.id && <Originals book={report.book} number={report.number} />}
          <p>{report.text}</p>
          <button onClick={() => openHadith(report.place)}>Open in {duaBooks[report.book][1]}</button>
        </details>
      ))}
      {found?.length > limit && <button className="start" onClick={() => extend(limit + 40)}>Show more</button>}
    </div>
  );
}
const muslimIntro = {
  1: "Imam Muslim explains that anyone able to distinguish sound reports from weak ones and trustworthy narrators from suspect ones should transmit reports of known reliability. He cites the command to verify news and to seek honest witnesses. He then relates through Samurah ibn Jundub and al-Mughirah ibn Shu‘bah the warning that whoever transmits a report attributed to the Prophet while believing it false is among the liars.",
  2: "Rib‘i ibn Hirash heard Ali say in a sermon that the Messenger of Allah warned against falsely attributing words to him. Whoever does so will enter the Fire.",
};
/** `rows` is the book's English text when the page has it already. */
export function Translation({ book, number, verse, urdu, rows, jump }) {
  const [s, v] = String(verse).split(":");
  const [entry, set] = useState(null);
  const key = [book, number, verse, urdu].join("/");
  useEffect(() => {
    if (rows) return;
    let active = true;
    const work = verse
      ? urdu
        ? unpack("/research/ur-" + s + ".bin").then((x) => x[v])
        : digital(s).then(
            (rows) => rows.find((x) => x.first <= +v && x.last >= +v)?.text,
          )
      : unpack("/research/eng-" + book + ".bin").then((x) => x[number]);
    work
      .then((value) => {
        if (active) set({ key, value });
      })
      .catch(() => {
        if (active) set({ key });
      });
    return () => {
      active = false;
    };
  }, [key, !rows]);
  const value = rows ? rows[number] : entry?.key === key ? entry.value : "Loading…";
  const rendering = book === "muslim" && !value && muslimIntro[number];
  const label = rendering
    ? "English summary from Urdu · IlmShelf"
    : verse
      ? urdu
        ? "Tafheem · Urdu · " + verse
        : "Ibn Kathir · English · " + verse
      : "English · Hadith API";
  const content = urdu && value ? <Urdu style={{ whiteSpace: "pre-line" }}>{value}</Urdu> : (
    <p
      dir="auto"
      lang="en"
      style={{ whiteSpace: "pre-line" }}
    >
      {value || rendering || "No English text in this edition."}
    </p>
  );
  return verse ? (
    <details className="parallel">
      <summary>{label}</summary>
      <small>
        Separate commentary on the same ayah. Tafheem notes may be incomplete.
      </small>
      {content}
    </details>
  ) : (
    <>
      <small>{label}</small>
      {content}
      {!value && !rendering && jump && book === "muslim" && (
        <button className="source" onClick={jump}>
          Next entry with English →
        </button>
      )}
    </>
  );
}
export function Parallel({ source }) {
  const ref = source.match(/^(Ibn Kathir|Tafheem ul Quran) · (\d+:\d+)/);
  return ref ? (
    <Translation verse={ref[2]} urdu={ref[1] === "Ibn Kathir"} />
  ) : null;
}
export function Answer({ id }) {
  const [row, set] = useState(null);
  return (
    <details
      className="parallel"
      onToggle={(e) => {
        if (e.currentTarget.open && !row)
          unpack("/research/" + Math.floor(id / 64) + ".bin")
            .then((batch) => {
              const answer = batch[id % 64];
              set(
                answer && !isExternalOnlyResearchSource(answer[1], answer[5])
                  ? answer
                  : false,
              );
            })
            .catch(() => set(false));
      }}
    >
      <summary>Read the full answer</summary>
      <p style={{ whiteSpace: "pre-line", textAlign: "start" }} dir="auto">
        {row === false ? "Unable to open answer" : row ? row[3] : "Opening…"}
      </p>
    </details>
  );
}
