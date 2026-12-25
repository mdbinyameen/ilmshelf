// Recent errors in the app's own screens, kept on this device for a report the reader may share.
const key = "nur.problems", most = 40;

export function readProblems(storage = localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(key));
    return Array.isArray(saved) ? saved.filter((line) => typeof line === "string") : [];
  } catch { return []; }
}

/** Addresses can hold a search or a place, so only the part before the question mark is kept. */
export const clean = (text) => String(text).replace(/([a-z]+:\/\/[^\s?#)]*)[?#][^\s)]*/gi, "$1")
  .replace(/-?\d{1,3}\.\d{3,}/g, "[number]").slice(0, 900);

export function noteProblem(kind, error, storage = localStorage) {
  const detail = error?.stack ? `${error.message}\n${error.stack.split("\n").slice(0, 7).join("\n")}` : error?.message ?? error;
  const last = readProblems(storage), line = `${kind}: ${clean(detail)}`;
  if (last.at(-1)?.endsWith(line)) return; // an error that repeats many times a second
  try { storage.setItem(key, JSON.stringify([...last, `${new Date().toISOString()} ${line}`].slice(-most))); } catch {}
}

export function watchProblems() {
  window.addEventListener("error", (event) => noteProblem("Error", event.error || event.message));
  window.addEventListener("unhandledrejection", (event) => noteProblem("Unfinished task", event.reason));
}

const shown = ["rakats", "bows", "sujood", "extraSujood", "uncertainRakats", "manual", "interrupted", "seconds", "positions", "steps"];

/** The whole report as text, exactly as the reader sees it before sharing. */
export function reportText({ note, native = {}, reports = [], problems = [], place = "" }) {
  const part = (title, text) => text?.trim() ? `${title}\n${text.trim()}` : "";
  return [
    part("What went wrong", note),
    part("App", native.device || place),
    part("Last crash", native.crash),
    part("Recent stops", native.stops),
    part("Errors", problems.join("\n")),
    part("Listening", native.voice),
    part("Last counts from the watch", reports.slice(0, 3).map((report) =>
      shown.filter((name) => report[name] !== undefined).map((name) => `${name} ${JSON.stringify(report[name])}`).join(", ")).join("\n")),
    part("Watch", native.watch),
  ].filter(Boolean).join("\n\n");
}
