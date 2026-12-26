import React, { lazy, Suspense, useState } from "react";
import { currentPlace, placeProblem } from "./location.js";
import { MapPin } from "lucide-react";
import LibraryDownloads from "./LibraryDownloads.jsx";
import { writeStorage } from "./app-storage.js";
import { readPrayers } from "./preferences.js";
import { scoped } from "./profiles.js";
import { chooseUrdu } from "./Urdu.jsx";
import RestoreBackup from "./RestoreBackup.jsx";
import "./welcome.css";

const Permissions = lazy(() => import("./Permissions.jsx"));

// What each answer sets: the Quran's languages, a book's language, and the lessons.
const reading = {
  Both: { label: "English + اردو", quran: ["ayah", "english", "urdu"], book: "Both", lessons: "English" },
  English: { label: "English", quran: ["ayah", "english"], book: "English", lessons: "English" },
  Urdu: { label: "اردو", quran: ["ayah", "urdu"], book: "Urdu", lessons: "Urdu", urdu: "Urdu", tafsir: "text-tafheem" },
  Roman: { label: "Roman Urdu", quran: ["ayah", "urdu"], book: "Urdu", lessons: "Roman", urdu: "Roman", tafsir: "text-tafheem" },
};
const names = { Both: "English and Urdu", Urdu: "Urdu" };
const save = (values) => writeStorage(Object.fromEntries(
  Object.entries(values).map(([key, value]) => [scoped(key), JSON.stringify(value)]),
)).catch(() => {}); // app-storage.js reports a failed save

/** Shown once after a new install. Every answer is optional and can be changed later. */
export default function Welcome({ mode, setMode, done, onRestore }) {
  const [language, setLanguage] = useState("Both");
  const [place, setPlace] = useState("");
  function choose(id) {
    const { quran, book, lessons, urdu = "Urdu", tafsir = "ibn" } = reading[id];
    setLanguage(id);
    chooseUrdu(urdu);
    save({ "nur.quranOptions": quran, "nur.language": book, "nur.lessonLanguage": lessons, "nur.tafsir": tafsir });
  }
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
        <h2 id="welcome-language">I want to read in</h2>
        <div className="welcomeLanguages" role="group" aria-labelledby="welcome-language">
          {Object.entries(reading).map(([id, { label }]) => (
            <button key={id} aria-label={names[id]} aria-pressed={id === language} onClick={() => choose(id)}>{label}</button>
          ))}
        </div>
        <p>The Quran is always shown in Arabic too.</p>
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
        <h2>Prayer times and Qibla</h2>
        <button className="welcomePlace" onClick={locate}><MapPin size={19} /> Use my location</button>
        <p role="status">{place || "They are worked out on this device."}</p>
      </section>
      <Suspense><Permissions without={["Location"]} /></Suspense>
      <section>
        <h2>Your offline library</h2>
        <p>The Quran, every book and Smart search are ready now. Full search arrives by itself, and you do not need to wait here.</p>
        <LibraryDownloads />
        <p>Bookmarks, settings and your prayer log stay on this device.</p>
      </section>
      <button className="welcomeStart" onClick={done}>Start reading</button>
    </main>
  );
}
