import { Capacitor, registerPlugin } from "@capacitor/core";

const Native = registerPlugin("QuranVoice");
const native = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("QuranVoice");
const locales = { English: "en", Urdu: "ur" };

export async function voiceSupport() {
  if (native()) return Native.support();
  return { listen: false, speak: !!globalThis.speechSynthesis };
}

/** Tells the speech service which words are likely next. A service that cannot use them ignores them. */
export const expectWords = (words) => { if (native()) Native.expect({ words }).catch(() => {}); };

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

// The system plays this through connected earbuds, headphones or the speaker.
export async function speak(text, language, rate = 1) {
  const locale = locales[language];
  if (!locale || !text?.trim()) throw new Error("No translation to play.");
  if (native()) return Native.speak({ text, language: locale, rate });
  const voice = globalThis.speechSynthesis?.getVoices().find((v) => v.lang.toLowerCase().startsWith(locale));
  if (!voice) throw new Error(`This device has no ${language} voice installed.`);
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
