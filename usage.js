// Anonymous usage counts, on unless the reader says no, and never before the reader has seen the choice. Android only, and only in builds with a Firebase project.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { readStorage, setStorage } from "./app-storage.js";
import { mainTranslation, secondTranslation } from "./translations.js";

const key = "nur.usage";
const Native = registerPlugin("UsageCounts");
const tabs = { 0: "today", 2: "saved", 3: "hadith", 4: "books", 5: "prayers", 6: "duas", 8: "quran", 9: "watch", 11: "learn", 12: "lens", 13: "stories", 14: "tasbeeh", profiles: "profiles", search: "search" };
let known, can = false, tab;

/** Whether this build can count at all. */
export const canCount = () => (known ??= Capacitor.getPlatform() === "android"
  ? Native.state().then(({ available }) => (can = available === true), () => false) : Promise.resolve(false));
/** "on", "off", or null when the reader has not answered. */
export const usageChoice = () => { const saved = readStorage(key); return saved === "on" || saved === "off" ? saved : null; };

/** Everything IlmShelf itself sends: a section of the app, and the translations in use. */
export const usageCounts = (section) => ({ tab: tabs[section], translation: mainTranslation().key, second: secondTranslation()?.key ?? "none" });

async function send() {
  if (usageChoice() !== "on" || !tabs[tab] || !(await canCount()) || usageChoice() !== "on") return;
  await Native.count(usageCounts(tab)).catch(() => {}); // a missed count is never the reader's problem
}
export function countTab(section) { tab = section; return send(); }

export async function chooseUsage(on) {
  const saved = setStorage(key, on ? "on" : "off");
  if (on) await send();
  else await Native.stop().catch(() => {});
  await saved;
}
/** The first setup shows Yes selected, so leaving it without an answer means yes. */
export function finishSetup() { if (can && !usageChoice()) chooseUsage(true).catch(() => {}); }
/** The notice was on screen. Without an answer, counting starts at the next start. */
export function noticeSeen() { if (can && !usageChoice()) setStorage(key, "seen").catch(() => {}); }
/** At each start: without a yes, anything an earlier yes left behind is switched off. */
export async function keepUsageChoice() {
  if (readStorage(key) === "seen") setStorage(key, "on").catch(() => {});
  if (usageChoice() !== "on" && await canCount()) await Native.stop().catch(() => {});
}
