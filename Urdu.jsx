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

export function chooseUrdu(script) {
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
/** The word list for text that is always shown in Roman Urdu. */
export function useRomanWords(on) {
  const list = useSyncExternalStore(subscribe, () => words);
  useEffect(() => { if (on) loadWords(); }, [on]);
  return on ? list : undefined;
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

/** Words of a translation for a shared picture, with their language. */
export function wordsToShare(text, { lang }) {
  const words = lang === "ur" ? urduText(text) : text;
  return { text: words, lang: lang === "ur" && !/[\u0621-\u064a]/.test(words) ? "en" : lang };
}

/** `joined` text carries on a sentence, so it does not start with a capital letter. */
export function UrduWords({ text, words, joined }) {
  const pieces = useMemo(() => {
    const list = romanPieces(text, words);
    if (joined && list[0]) list[0] = [list[0][0].replace(/^\s*[A-Z]/, (start) => start.toLowerCase()), list[0][1]];
    return list;
  }, [text, words, joined]);
  return pieces.map(([value, arabic], i) => (arabic ? <bdi key={i} className="quotedArabic" lang="ar">{value}</bdi> : value));
}
export function Urdu({ as: Tag = "p", children, ...rest }) {
  const { words } = useUrdu();
  if (!words) return <Tag lang="ur" dir="rtl" {...rest}>{children}</Tag>;
  return <Tag lang="ur-Latn" dir="ltr" {...rest}>{React.Children.map(children, (part) => typeof part === "string" && part.trim() ? <UrduWords text={part} words={words} /> : part)}</Tag>;
}
export function ScriptButtons() {
  const { script } = useUrdu();
  return (
      <div className="themes" role="group" aria-label="Urdu script">
        {[["Urdu", "اردو"], ["Roman", "Roman Urdu"]].map(([id, label]) => (
          <button key={id} lang={id === "Urdu" ? "ur" : undefined} aria-label={id === "Urdu" ? "Urdu letters" : "Roman Urdu"} aria-pressed={script === id} onClick={() => chooseUrdu(id)}>{label}</button>
        ))}
      </div>
  );
}
export function UrduChoice() {
  return (
    <section>
      <h2>Urdu</h2>
      <ScriptButtons />
      <p className="urduNote">Roman Urdu writes the same Urdu words in English letters, in the Quran, hadith, tafsir and duas. The app does this itself, so some names and rare words may be misspelled. Scanned pages stay as they are.</p>
    </section>
  );
}
