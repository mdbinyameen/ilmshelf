import { Capacitor, registerPlugin } from "@capacitor/core";
import { translationFor } from "../../translations.js";

const Native = registerPlugin("QuranVoice");
const native = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("QuranVoice");
// Apple devices listen through the same plugin, but speak with the voices of the web view.
const hears = () => native() || (Capacitor.getPlatform() === "ios" && Capacitor.isPluginAvailable("QuranVoice"));
const localeOf = (language) => translationFor(language).lang;

export async function voiceSupport() {
  if (native()) return Native.support();
  return { listen: hears() && (await Native.support()).listen, speak: !!globalThis.speechSynthesis };
}

/** Tells the speech service which words are likely next. A service that cannot use them ignores them. */
export const expectWords = (words) => { if (hears()) Native.expect({ words }).catch(() => {}); };

// Calls onText(texts, finished) while a phrase is being recited and once at its end.
// `texts` holds up to five guesses at the same words, best first.
// Returns a function that stops listening.
export async function listen({ onText, onState, mic = "phone" }) {
  const handles = await Promise.all([
    Native.addListener("heard", ({ texts, finished }) => onText(texts, finished)),
    Native.addListener("listening", ({ active, message }) => onState(active, message)),
  ]);
  const release = () => handles.forEach((handle) => handle.remove());
  try {
    const { mic: used } = await Native.listen({ mic });
    if (mic === "worn" && used === "phone") onState(true, "No microphone was found on your glasses or earbuds. Using the phone’s.");
  } catch (error) {
    release();
    throw error;
  }
  return async () => { release(); await Native.stopListening(); };
}

/** The voices for a language on this device, named by region, such as "United Kingdom 2". They work offline. */
export async function voiceChoices(language) {
  const locale = localeOf(language);
  if (!native()) return (globalThis.speechSynthesis?.getVoices() ?? [])
    .filter((v) => v.localService && v.lang.toLowerCase().startsWith(locale)).map((v) => ({ id: v.name, label: v.name }));
  const { voices } = await Native.voices({ language: locale }), regions = new Intl.DisplayNames(["en"], { type: "region" }), seen = {};
  return voices.map(({ name, region }) => ({ id: name, place: region ? regions.of(region) : translationFor(language).language }))
    .sort((a, b) => a.place.localeCompare(b.place) || a.id.localeCompare(b.id))
    .map(({ id, place }) => ({ id, label: `${place} ${seen[place] = (seen[place] ?? 0) + 1}` }));
}

/** Opens the phone's text-to-speech settings, where more voices can be installed. */
export const canAddVoices = native;
export const openVoiceSettings = () => Native.voiceSettings();

// The system plays this through connected earbuds, headphones or the speaker.
export async function speak(text, language, rate = 1, chosen = "") {
  const locale = localeOf(language);
  if (!text?.trim()) throw new Error("No translation to play.");
  if (native()) return Native.speak({ text, language: locale, rate, voice: chosen });
  const voices = (globalThis.speechSynthesis?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith(locale));
  const voice = voices.find((v) => v.name === chosen) ?? voices[0];
  if (!voice) throw new Error(`This device has no ${translationFor(language).language} voice installed.`);
  speechSynthesis.cancel();
  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    utterance.onend = resolve;
    utterance.onerror = (e) => (["canceled", "interrupted"].includes(e.error) ? resolve() : reject(new Error(e.error)));
    speechSynthesis.speak(utterance);
  });
}

export function silence() {
  if (native()) return Native.silence();
  globalThis.speechSynthesis?.cancel();
}
