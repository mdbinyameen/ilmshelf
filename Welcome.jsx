import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { currentPlace, placeProblem } from "./location.js";
import { MapPin } from "lucide-react";
import LibraryDownloads from "./LibraryDownloads.jsx";
import { writeStorage } from "./app-storage.js";
import { refreshPrayerReminders } from "./prayer-reminders.js";
import { readPrayers, readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { FirstLanguage, SecondLanguage, useTranslationsKey } from "./QuranTranslation.jsx";
import { mainTranslation, secondTranslation } from "./translations.js";
import { quranMarks } from "./quran-marks.js";
import { mokhtasarIn } from "./mokhtasar.js";
import { ScriptButtons, useUrdu } from "./Urdu.jsx";
import { UsageChoice } from "./UsageChoice.jsx";
import RestoreBackup from "./RestoreBackup.jsx";
import "./welcome.css";

const Permissions = lazy(() => import("./Permissions.jsx"));

// The same setting and limits as A− and A+ in the reader.
const sizes = [["Small", 0.85], ["Normal", 1], ["Large", 1.3], ["Largest", 1.6]];
const save = (values) => writeStorage(Object.fromEntries(
  Object.entries(values).map(([key, value]) => [scoped(key), JSON.stringify(value)]),
)).catch(() => {}); // app-storage.js reports a failed save

/** Shown once after a new install. Every answer is optional and can be changed later. */
export default function Welcome({ mode, setMode, done, onRestore }) {
  const [place, setPlace] = useState(""), [size, setSize] = useState(() => readProfilePreference(scoped, "nur.size", 1));
  const chosen = useTranslationsKey(), { script } = useUrdu(), first = useRef(chosen + script);
  const languages = [mainTranslation(), secondTranslation()].filter(Boolean).map(({ lang }) => lang);
  const urdu = languages.includes("ur"), english = languages.includes("en");
  // Hadith and lessons are in English and Urdu, and so are the two long tafsirs. Those who read Urdu and not English get the Urdu ones.
  useEffect(() => {
    if (first.current === chosen + script) return;
    first.current = "";
    save({
      "nur.quranOptions": ["ayah", "english", ...(languages[1] ? ["urdu"] : [])],
      "nur.language": urdu ? (english ? "Both" : "Urdu") : "English",
      "nur.lessonLanguage": urdu && !english ? script : "English",
      "nur.tafsir": english ? "ibn" : urdu ? "text-tafheem" : languages.some(mokhtasarIn) ? "none" : "ibn",
    });
  }, [chosen, script]);
  async function locate() {
    setPlace("Finding location…");
    try {
      const coords = await currentPlace();
      await save({ prayers: { ...readPrayers(scoped), coords } });
      setPlace("Location saved on this device");
    } catch (error) {
      setPlace(placeProblem(error) + " You can also set it later in Prayers.");
    }
  }
  // The row says "Prayer reminders", so allowing it turns them on.
  function remind(name) {
    if (name === "Notifications") save({ prayers: { ...readPrayers(scoped), reminders: true } });
  }
  function start() {
    refreshPrayerReminders(() => readPrayers(scoped)).catch(() => {}); // tried again each time the app opens
    done();
  }
  return (
    <main className="welcome">
      <header>
        <h1>Assalamu alaikum</h1>
        <p>Set up IlmShelf. You can change all of this later.</p>
      </header>
      <section>
        <details className="welcomeRestore">
          <summary>Used IlmShelf before? Restore a backup</summary>
          <p>Choose your backup file, then enter its passphrase. It brings back your profiles, bookmarks, prayer log and settings.</p>
          <RestoreBackup onRestore={onRestore} />
        </details>
      </section>
      <section>
        <h2>I want to read in</h2>
        <div className="translationChoice">
          <label>First language <FirstLanguage label="First language" /></label>
          <label>Second language <SecondLanguage label="Second language" /></label>
        </div>
        {urdu && <ScriptButtons />}
        <p>The Quran is always shown in Arabic too. It can be read in 15 languages, and so can the selected hadith. A short tafsir is in 12 languages. Other books are in English and Urdu.</p>
      </section>
      <section>
        <h2 id="welcome-theme">Theme</h2>
        <div className="themes" role="group" aria-labelledby="welcome-theme">
          {["System", "Light", "Dark"].map((name) => (
            <button key={name} aria-pressed={name === mode} onClick={() => setMode(name)}>{name}</button>
          ))}
        </div>
      </section>
      <section>
        <h2 id="welcome-size">Reading text size</h2>
        <div className="themes sizes" role="group" aria-labelledby="welcome-size">
          {sizes.map(([name, value]) => (
            <button key={name} aria-pressed={value === size} onClick={() => { setSize(value); save({ "nur.size": value }); }}>{name}</button>
          ))}
        </div>
        <div className="sizeSample" style={{ "--scale": size }}>
          <p lang="ar" dir="rtl">{quranMarks("بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ")}</p>
          <p lang="en">Books will open at this size.</p>
        </div>
        <p>You can also change it with A− and A+ while you read.</p>
      </section>
      <section>
        <h2>Prayer times and Qibla</h2>
        <button className="welcomePlace" onClick={locate}><MapPin size={19} /> Use my location</button>
        <p role="status">{place || "They are worked out on this device."}</p>
      </section>
      <Suspense><Permissions without={["Location"]} onAllow={remind} /></Suspense>
      <section>
        <h2>Your offline library</h2>
        <p>The Quran, every book and Smart search are ready now. Full search arrives by itself, and you do not need to wait here.</p>
        <LibraryDownloads />
        <p>Bookmarks, settings and your prayer log stay on this device.</p>
      </section>
      <UsageChoice />
      <button className="welcomeStart" onClick={start}>Start reading</button>
    </main>
  );
}
