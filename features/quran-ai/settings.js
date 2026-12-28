import { setStorage } from "../../app-storage.js";
import { readProfilePreference } from "../../preferences.js";
import { scoped } from "../../profiles.js";
import { secondTranslation } from "../../translations.js";

const key = "quran.lens";
const defaults = {
  language: "English", automatic: false, earbudsOnly: true, rate: 1, mic: "phone", voiceEnglish: "", voiceUrdu: "", glassesVoice: true,
  size: 1, place: "middle", arabic: true, window: "glass",
};
const allowed = {
  language: ["English", "Urdu"], rate: [0.8, 1, 1.2], mic: ["phone", "worn"], size: [0.8, 1, 1.35, 1.75],
  place: ["top", "middle", "bottom"], window: ["glass", "solid"],
};
export function readLensSettings() {
  const saved = { ...readProfilePreference(scoped, key, {}) };
  if (!secondTranslation()) saved.language = "English"; // the first translation
  return Object.fromEntries(Object.entries(defaults).map(([name, fallback]) =>
    [name, (allowed[name] ? allowed[name].includes(saved[name]) : typeof saved[name] === typeof fallback) ? saved[name] : fallback]));
}
export function applyLensWindow() {
  document.documentElement.dataset.xrWindow = readLensSettings().window;
}
export function saveLensSettings(settings) {
  setStorage(scoped(key), JSON.stringify(settings)).then(applyLensWindow)
    .catch(() => window.dispatchEvent(new Event("ilmshelfStorageError")));
}
