import React, { useSyncExternalStore } from "react";
import { setStorage } from "./app-storage.js";
import { readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { credit, editions, inLanguage, mainTranslation, secondTranslation, setTranslations, subscribeTranslations, translationsKey } from "./translations.js";
import { Urdu } from "./Urdu.jsx";
import Wheel from "./Wheel.jsx";

const key = "nur.translations";
export const readTranslations = () => setTranslations(readProfilePreference(scoped, key, {}));
/** `change` holds the key of the first or the second translation. Choosing the other one's language swaps them. */
export function chooseTranslation(change) {
  const now = { main: mainTranslation().key, second: secondTranslation()?.key ?? "" }, next = { ...now, ...change };
  if (next.main === next.second) Object.assign(next, "main" in change ? { second: now.main } : { main: now.second || now.main, second: now.second ? now.main : "" });
  setTranslations(next);
  setStorage(scoped(key), JSON.stringify(next)).catch(() => window.dispatchEvent(new Event("ilmshelfStorageError")));
}
/** Draws again when the reader chooses another translation. */
export const useTranslationsKey = () => useSyncExternalStore(subscribeTranslations, translationsKey);

/** Words of a translation, in its own language and direction. Urdu follows the reader's choice of script. */
export function Translated({ edition, as: Tag = "p", children, ...rest }) {
  return edition.lang === "ur" ? <Urdu as={Tag} {...rest}>{children}</Urdu> : <Tag {...inLanguage(edition)} {...rest}>{children}</Tag>;
}
export const Meaning = (props) => <Translated edition={mainTranslation()} {...props} />;
/** Nothing, when the reader wants one translation only. */
export const SecondMeaning = (props) => secondTranslation() ? <Translated edition={secondTranslation()} {...props} /> : null;

const choices = editions.map(({ key: id, name, language, by }) => (
  <option key={id} value={id} data-note={(name === language ? "" : language + " · ") + by}>{name}</option>
));
export function FirstLanguage({ label = "Quran translation" }) {
  useTranslationsKey();
  return <Wheel aria-label={label} value={mainTranslation().key} onChange={(e) => chooseTranslation({ main: e.target.value })}>{choices}</Wheel>;
}
export function SecondLanguage({ label = "Second translation" }) {
  useTranslationsKey();
  return (
    <Wheel aria-label={label} value={secondTranslation()?.key ?? ""} onChange={(e) => chooseTranslation({ second: e.target.value })}>
      <option value="">None</option>
      {choices}
    </Wheel>
  );
}
export function TranslationChoice() {
  useTranslationsKey();
  const second = secondTranslation();
  return (
    <section className="translationChoice">
      <h2>Quran translation</h2>
      <label>First language <FirstLanguage /></label>
      <label>Second language <SecondLanguage /></label>
      <p className="urduNote">Used wherever the app shows a verse: reading, Today, Quran Lens, live translation, search, stories, learning and sharing. Selected hadith follow the first language, and Tafsir adds a short one in your language where there is one. Other hadith and word meanings stay in English and Urdu.</p>
      <p className="urduNote">{credit(mainTranslation())}. {second && credit(second) + ". "}A translation gives a meaning of the Quran and is not the Quran itself. The publisher’s notes are not shown.</p>
    </section>
  );
}
