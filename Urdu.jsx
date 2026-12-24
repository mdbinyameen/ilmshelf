import React, { useEffect, useMemo, useSyncExternalStore } from "react";
import { setStorage } from "./app-storage.js";
import { readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { romanPieces, toRoman } from "./urdu-roman.js";

// One choice for the whole app: Urdu letters, or the same words in Roman letters.
const key = "nur.urdu";
const listeners = new Set();
let chosen, words, loading;
const current = () => (chosen ??= readProfilePreference(scoped, key, "Urdu") === "Roman" ? "Roman" : "Urdu");
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => (listeners.add(listener), () => listeners.delete(listener));

function chooseUrdu(script) {
  chosen = script;
  setStorage(scoped(key), JSON.stringify(script)).catch(() => window.dispatchEvent(new Event("ilmshelfStorageError")));
  changed();
}
function loadWords() {
  loading ??= fetch("/roman-words.json").then((response) => {
    if (!response.ok) throw new Error("Roman Urdu words are unavailable.");
    return response.json();
  }).then((list) => { words = list; changed(); }).catch(() => { loading = undefined; });
}
/** The chosen script, and the word list once Roman Urdu can be shown. */
export function useUrdu() {
  const script = useSyncExternalStore(subscribe, current);
  const list = useSyncExternalStore(subscribe, () => words);
  useEffect(() => { if (script === "Roman") loadWords(); }, [script]);
  return { script, words: script === "Roman" ? list : undefined };
}
/** For text that leaves the page, such as sharing. */
export const urduText = (text) => (current() === "Roman" && words ? toRoman(text, words) : text);

export function UrduWords({ text, words }) {
  const pieces = useMemo(() => romanPieces(text, words), [text, words]);
  return pieces.map(([value, arabic], i) => (arabic ? <bdi key={i} className="quotedArabic" lang="ar">{value}</bdi> : value));
}
export function Urdu({ as: Tag = "p", children, ...rest }) {
  const { words } = useUrdu();
  if (!words || typeof children !== "string") return <Tag lang="ur" dir="rtl" {...rest}>{children}</Tag>;
  return <Tag lang="ur-Latn" dir="ltr" {...rest}><UrduWords text={children} words={words} /></Tag>;
}
export function UrduChoice() {
  const { script } = useUrdu();
  return (
    <section>
      <h2>Urdu</h2>
      <div className="themes">
        {[["Urdu", "اردو"], ["Roman", "Roman Urdu"]].map(([id, label]) => (
          <button key={id} lang={id === "Urdu" ? "ur" : undefined} aria-label={id === "Urdu" ? "Urdu letters" : "Roman Urdu"} aria-pressed={script === id} onClick={() => chooseUrdu(id)}>{label}</button>
        ))}
      </div>
      <p className="urduNote">Roman Urdu writes the same Urdu words in English letters, in the Quran, hadith, tafsir and duas. The app does this itself, so some names and rare words may be misspelled. Scanned pages stay as they are.</p>
    </section>
  );
}
