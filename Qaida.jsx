import React from "react";
import { BookOpen } from "lucide-react";
import LessonSteps, { T } from "./LessonSteps.jsx";
import { qaida } from "./qaida.js";

export default function Qaida({ rows, openVerse }) {
  return (
    <LessonSteps steps={qaida} store="quran.qaida" title="Learn to read the Quran" intro="%1 steps, from single letters to Al-Fatihah." nextLabel="I can read this. Next step"
      advice="The letters need to be heard. Read along with a teacher or a reciter you trust, and let them correct you. No teacher has reviewed these steps yet.">
      {({ fatihah }) => fatihah && <>
        <T as="h3">Al-Fatihah</T>
        {(rows[0] || []).map(([arabic], i) => <p className="lessonArabic" lang="ar" dir="rtl" key={i}>{arabic} ﴿{(i + 1).toLocaleString("ar-EG")}﴾</p>)}
        <button onClick={() => openVerse(1, 1)}><BookOpen size={17} /> <T>Open in the Quran</T></button>
      </>}
    </LessonSteps>
  );
}
