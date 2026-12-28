import { UrduWords, useUrdu } from "./Urdu.jsx";
import { inLanguage, mainTranslation, secondTranslation } from "./translations.js";
import React, { useEffect, useState } from "react";
import { Bookmark, BookOpenText, Languages, Share2, X } from "lucide-react";
import names from "./tools/surah-names.json";
import { arabicNames } from "./QuranHome.jsx";
import { unpack } from "./library-data";
import { studyLikeVerse } from "./quran-marks.js";
import { coloured } from "./VerseStudy.jsx";

const digits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);

/** Tajweed colours on the text of `rows`, the ayahs of a surah, or null until they are needed and loaded. */
export function useTajweed(at, on, rows) {
  const [colours, set] = useState(null);
  useEffect(() => {
    if (!on) return;
    const ctrl = new AbortController();
    unpack("/study/" + at + ".bin", ctrl.signal).then((study) => set(study.map((ayah, i) => studyLikeVerse(ayah, rows[i][0])))).catch(() => {});
    return () => ctrl.abort();
  }, [on, at, rows]);
  return on ? colours : null;
}

/** Ayahs grouped into passages of a few lines, so a translation stays near its Arabic. */
export function passages(rows) {
  const groups = [];
  let length = Infinity;
  rows.forEach(([arabic], i) => {
    if (length > 420) {
      groups.push([]);
      length = 0;
    }
    groups.at(-1).push(i);
    length += arabic.length;
  });
  return groups;
}

/** A whole surah as running text. Only the first language carries `data-ayah`. */
export function SurahText({ rows, basmala, at, options, colours, picked, opened, pick }) {
  const { words } = useUrdu();
  const own = (name, column, edition) => edition && options.includes(name)
    ? [[name, column, edition.lang === "ur" && words ? { lang: "ur-Latn", dir: "ltr" } : inLanguage(edition)]] : [];
  const shown = [["arabic", 0, { lang: "ar", dir: "rtl" }], ...own("english", 1, mainTranslation()), ...own("urdu", 2, secondTranslation())];
  const ayah = (i, column, lead, lang) => {
    const n = i + 1;
    const text = !column && colours?.[i]?.[0]?.length ? coloured(colours[i][0]) : lang === "ur-Latn" ? <UrduWords text={rows[i][column]} words={words} /> : rows[i][column];
    return (
      <span
        key={n}
        data-ayah={lead ? n : undefined}
        role={lead ? "button" : undefined}
        tabIndex={lead ? -1 : undefined}
        aria-label={lead ? `Ayah ${at}:${n}` : undefined}
        aria-current={opened === n ? "true" : undefined}
        className={"bookAyah" + (picked === n ? " picked" : "")}
        onClick={() => pick(picked === n ? null : n)}
      >
        {!["ar", "ur"].includes(lang) ? <><sup className="ayahNumber">{n}</sup>{text} </> : <>{text} <span className="ayahMark" aria-hidden="true">﴿{digits(n)}﴾</span> </>}
      </span>
    );
  };
  return (
    <>
      <div className="bookSurah">
        <div className="surahBand">
          <b lang="ar">سورة {arabicNames[at - 1]}</b>
          <small dir="ltr">{at}. {names[at - 1]}</small>
        </div>
        {at !== 1 && at !== 9 && <p lang="ar">{basmala}</p>}
      </div>
      {(shown.length > 1 ? passages(rows) : [rows.map((_, i) => i)]).map((group) => (
        <div className="passage" key={group[0]}>
          {shown.map(([name, column, language], lead) => (
            <p key={name} className="bookText" {...language}>
              {group.map((i) => ayah(i, column, !lead, language.lang))}
            </p>
          ))}
        </div>
      ))}
    </>
  );
}

export function AyahBar({ at, picked, close, isMarked, bookmark, share, study }) {
  const place = { id: "quran", vi: 0, at, ayah: picked };
  return (
    <div className="ayahBar" role="group" aria-label={`Ayah ${at}:${picked} actions`}>
      <b>{at}:{picked}</b>
      <button aria-label={`Bookmark ayah ${at}:${picked}`} aria-pressed={isMarked(place)} onClick={() => bookmark(place)}>
        <Bookmark size={20} fill={isMarked(place) ? "currentColor" : "none"} />Save
      </button>
      <button aria-label={`Share ayah ${at}:${picked}`} onClick={() => share(picked)}><Share2 size={20} />Share</button>
      <button onClick={() => study(picked, "Tafsir")}><BookOpenText size={20} />Tafsir</button>
      <button onClick={() => study(picked, "Words")}><Languages size={20} />Words</button>
      <button aria-label="Close ayah actions" onClick={close}><X size={20} /></button>
    </div>
  );
}
