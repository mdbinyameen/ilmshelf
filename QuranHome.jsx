import GlassBar from "./GlassBar.jsx";
import React, { useState } from "react";
import { Bookmark, BookOpen, ChevronRight, GraduationCap, LayoutGrid, List } from "lucide-react";
import names from "./tools/surah-names.json";
import { modes } from "./learning-modes.js";
import { fold } from "./text-normalization.js";

const arabicNames = "الفاتحة البقرة آل_عمران النساء المائدة الأنعام الأعراف الأنفال التوبة يونس هود يوسف الرعد إبراهيم الحجر النحل الإسراء الكهف مريم طه الأنبياء الحج المؤمنون النور الفرقان الشعراء النمل القصص العنكبوت الروم لقمان السجدة الأحزاب سبأ فاطر يس الصافات ص الزمر غافر فصلت الشورى الزخرف الدخان الجاثية الأحقاف محمد الفتح الحجرات ق الذاريات الطور النجم القمر الرحمن الواقعة الحديد المجادلة الحشر الممتحنة الصف الجمعة المنافقون التغابن الطلاق التحريم الملك القلم الحاقة المعارج نوح الجن المزمل المدثر القيامة الإنسان المرسلات النبأ النازعات عبس التكوير الانفطار المطففين الانشقاق البروج الطارق الأعلى الغاشية الفجر البلد الشمس الليل الضحى الشرح التين العلق القدر البينة الزلزلة العاديات القارعة التكاثر العصر الهمزة الفيل قريش الماعون الكوثر الكافرون النصر المسد الإخلاص الفلق الناس"
  .split(" ").map((name) => name.replace("_", " "));
const juz = "1:1 2:142 2:253 3:93 4:24 4:148 5:82 6:111 7:88 8:41 9:93 11:6 12:53 15:1 17:1 18:75 21:1 23:1 25:21 27:56 29:46 33:31 36:28 39:32 41:47 46:1 51:31 58:1 67:1 78:1"
  .split(" ").map((ref) => ref.split(":").map(Number));
export { arabicNames };

/** The surahs in a juz: [surah, first ayah]. */
export function juzSurahs(i) {
  const [from, ayah] = juz[i];
  const [to, before] = juz[i + 1] || [114, 2];
  const last = before === 1 ? to - 1 : to;
  return Array.from({ length: last - from + 1 }, (_, j) => [from + j, j ? 1 : ayah]);
}

// Back from a lesson returns to the list of lessons.
let firstTab = "Surah";
/** Choose where to read. How the page looks is chosen once, inside the reader. */
export default function QuranHome({ rows, last, pins, open, openLearning, query, setQuery, search, jump, results }) {
  const [tab, show] = useState(firstTab);
  firstTab = "Surah";
  const go = (at, ayah = 1) => open({ id: "quran", vi: 0, at, ayah });
  // Searching looks through the surahs, whichever list was open.
  const view = query.trim() ? "Surah" : tab;
  const place = last?.id === "quran" && last.at && last;
  const saved = pins.filter((pin) => pin.id === "quran" && pin.ayah);
  const surahs = names.map((name, i) => [name, i]).filter(([name, i]) =>
    fold(`${i + 1} ${name} ${arabicNames[i]}`).includes(fold(query)));
  return (
    <div className="quranHome">
      <h1>Quran</h1>
      <button className="quranContinue" onClick={() => place ? open(place) : go(1)}>
        <BookOpen size={26} />
        <span>
          {place ? "Continue reading" : "Start reading"}
          <b>{place ? `${names[place.at - 1]} · Ayah ${place.ayah}` : names[0]}</b>
        </span>
        <span className="quranContinueArabic" lang="ar" dir="rtl">{arabicNames[(place?.at || 1) - 1]}</span>
      </button>
      {search}
      {jump}
      <GlassBar className="glassTabs withIcons" role="group" aria-label="Browse the Quran" chosen={["Surah", "Juz (Para)", "Learn", "Saved"].indexOf(view)}>
        {[["Surah", List], ["Juz (Para)", LayoutGrid], ["Learn", GraduationCap], ["Saved", Bookmark]].map(([label, Icon]) => (
          <button key={label} aria-pressed={view === label} onClick={() => { show(label); setQuery(""); }}>
            <Icon size={20} /> {label}
          </button>
        ))}
      </GlassBar>
      {view === "Surah" ? (
        <div className="surahGrid">
          {surahs.map(([name, i]) => (
            <button className="chapter surahRow" key={name} onClick={() => go(i + 1)}>
              <span className="surahNumber">{i + 1}</span>
              <span className="surahName">{name}{rows[i] && <small>{rows[i].length} ayahs</small>}</span>
              <span lang="ar" dir="rtl">{arabicNames[i]}</span>
            </button>
          ))}
        </div>
      ) : view === "Juz (Para)" ? (
        <div className="surahGrid">
          {juz.map(([at, ayah], i) => {
            const surahs = juzSurahs(i);
            return (
              <div className="juzPart" key={i}>
                <button className="chapter surahRow" aria-label={`Juz ${i + 1}`} onClick={() => go(at, ayah)}>
                  <span className="surahNumber">{i + 1}</span>
                  <span className="surahName">Juz {i + 1}<small>From {names[at - 1]} {at}:{ayah}</small></span>
                  <span lang="ar" dir="rtl">{rows[at - 1]?.[ayah - 1][0].replace(/۞/g, "").split(" ").filter((word) => /[ء-ي]/.test(word)).slice(0, 2).join(" ")}</span>
                </button>
                {surahs.length > 1 && (
                  <div className="juzSurahs">
                    {surahs.map(([n, first]) => <button key={n} onClick={() => go(n, first)}>{n}. {names[n - 1]}</button>)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : view === "Learn" ? (
        <div className="surahGrid">
          {modes.map(([id, title, text]) => (
            <button className="chapter learnRow" key={id} onClick={() => { firstTab = "Learn"; openLearning(id); }}>
              <span><b>{title}</b><small>{text}</small></span><ChevronRight size={18} />
            </button>
          ))}
        </div>
      ) : saved.length ? (
        saved.map((pin) => (
          <button className="chapter" key={pin.at + ":" + pin.ayah} onClick={() => open(pin)}>
            <Bookmark size={18} /><span>{names[pin.at - 1]} · Ayah {pin.ayah}</span><ChevronRight size={16} />
          </button>
        ))
      ) : <p>Tap the bookmark on any ayah to keep it here.</p>}
      {results}
    </div>
  );
}
