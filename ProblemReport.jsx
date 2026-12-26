import React, { useEffect, useState } from "react";
import { Bug, ExternalLink, Share2 } from "lucide-react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { readPreference } from "./preferences.js";
import { loadWatchReports } from "./WatchReports.jsx";
import { readProblems, reportText } from "./problem-log.js";

const Native = registerPlugin("ProblemReport"), Watch = registerPlugin("PrayerBridge");
export const support = "bmtechstudios@gmail.com";
const android = () => Capacitor.getPlatform() === "android";

/** A GitHub form with the reader's words filled in. The full report stays out of it, because the page is public. */
export const publicForm = (kind, what, device) => "https://github.com/mdbinyameen/ilmshelf/issues/new?" +
  new URLSearchParams({ template: kind + ".yml", what, ...(kind === "bug" && device && { device }) });

/** Lets the reader look at a report and choose where to send it. Nothing is sent by itself. */
export default function ProblemReport() {
  const [note, setNote] = useState("");
  const [kind, setKind] = useState("bug");
  const [native, setNative] = useState({});
  const [movements, setMovements] = useState(true);
  const [status, setStatus] = useState("");
  const [reports, setReports] = useState(() => readPreference("nur.deviceWatchReports", [], Array.isArray));
  useEffect(() => {
    if (!android()) return;
    Native.read().then(setNative, () => {});
    loadWatchReports(Watch).then(setReports, () => {});
  }, []);
  const text = reportText({
    note, native, problems: readProblems(),
    reports,
    place: "IlmShelf on " + navigator.userAgent,
  });
  async function share() {
    setStatus("");
    try {
      if (android()) {
        await Native.save({ text, prayer: Boolean(native.prayer && movements) });
        await Native.share({ email: support });
      } else if ((await Share.canShare()).value) await Share.share({ title: "IlmShelf problem report", text });
      else { await navigator.clipboard.writeText(text); setStatus("Report copied."); }
    } catch (error) {
      if (!/cancel/i.test(error.message)) setStatus(/watch/i.test(error.message)
        ? "Your watch is not connected. Connect it, or untick the prayer movements." : "The report could not be shared. Try again.");
    }
  }
  const ask = kind === "bug" ? "What went wrong?" : "What would help you?";
  return (
    <section className="problemReport">
      <h2><Bug size={19} aria-hidden="true" /> Report a bug or suggest a feature</h2>
      <p>Nothing is sent by itself. You see everything first.</p>
      <label><input type="radio" name="reportKind" checked={kind === "bug"} onChange={() => setKind("bug")} /> Something is wrong</label>
      <label><input type="radio" name="reportKind" checked={kind === "feature"} onChange={() => setKind("feature")} /> I have an idea</label>
      <textarea aria-label={ask} placeholder={ask} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      <p>On GitHub, anyone can read your report, and you can follow the fix. You need a free GitHub account. {kind === "bug" && "The form gets your words, the app version and the device model, but not your wrist movements. Those go only with Send privately."}</p>
      <a className="action" href={publicForm(kind, note, native.device)} target="_blank" rel="noreferrer"><ExternalLink size={17} aria-hidden="true" /> Report on GitHub</a>
      <p>Or send it privately to <a href={"mailto:" + support}>{support}</a>, with the details below.</p>
      {native.prayer && (
        <label><input type="checkbox" checked={movements} onChange={(e) => setMovements(e.target.checked)} /> Include wrist movements of my last prayer, to fix wrong counts</label>
      )}
      <details><summary>See the report</summary><pre tabIndex={0}>{text}</pre></details>
      <p>It has no location, searches, bookmarks, profile names or prayer names.</p>
      <button onClick={share}><Share2 size={17} aria-hidden="true" /> Send privately</button>
      <p role="status">{status}</p>
    </section>
  );
}

/** After a crash, offers a report once. */
export function CrashNotice({ open }) {
  const [crashed, setCrashed] = useState(false);
  useEffect(() => { if (android()) Native.read().then(({ newCrash }) => setCrashed(Boolean(newCrash)), () => {}); }, []);
  if (!crashed) return null;
  const close = () => { setCrashed(false); Native.crashSeen().catch(() => {}); };
  return (
    <aside className="crashNotice" role="status">
      <p>IlmShelf closed unexpectedly last time.</p>
      <button onClick={() => { close(); open(); }}>See report</button>
      <button onClick={close}>Dismiss</button>
    </aside>
  );
}
