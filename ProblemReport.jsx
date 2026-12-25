import React, { useEffect, useState } from "react";
import { Bug, Share2 } from "lucide-react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { readPreference } from "./preferences.js";
import { readProblems, reportText } from "./problem-log.js";

const Native = registerPlugin("ProblemReport");
const support = "bmtechstudios@gmail.com";
const android = () => Capacitor.getPlatform() === "android";

/** Lets the reader look at a report and choose where to send it. Nothing is sent by itself. */
export default function ProblemReport() {
  const [note, setNote] = useState("");
  const [native, setNative] = useState({});
  const [movements, setMovements] = useState(true);
  const [status, setStatus] = useState("");
  useEffect(() => { if (android()) Native.read().then(setNative, () => {}); }, []);
  const text = reportText({
    note, native, problems: readProblems(),
    reports: readPreference("nur.deviceWatchReports", [], Array.isArray),
    place: "IlmShelf on " + navigator.userAgent,
  });
  async function share() {
    setStatus("");
    try {
      if (android()) {
        await Native.save({ text, prayer: Boolean(native.prayer && movements) });
        await Native.share({ email: support });
        await Native.forgetCrash();
      } else if ((await Share.canShare()).value) await Share.share({ title: "IlmShelf problem report", text });
      else { await navigator.clipboard.writeText(text); setStatus("Report copied."); }
    } catch (error) {
      if (!/cancel/i.test(error.message)) setStatus(/watch/i.test(error.message)
        ? "Your watch is not connected. Connect it, or untick the prayer movements." : "The report could not be shared. Try again.");
    }
  }
  return (
    <section className="problemReport">
      <h2><Bug size={19} aria-hidden="true" /> Report a problem</h2>
      <p>Nothing is sent by itself. You see the report first, then send it to <a href={"mailto:" + support}>{support}</a>.</p>
      <textarea aria-label="What went wrong?" placeholder="What went wrong?" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      {native.prayer && (
        <label><input type="checkbox" checked={movements} onChange={(e) => setMovements(e.target.checked)} /> Include wrist movements of my last prayer, to fix wrong counts</label>
      )}
      <details><summary>See the report</summary><pre tabIndex={0}>{text}</pre></details>
      <p>It has no location, searches, bookmarks, profile names or prayer names.</p>
      <button onClick={share}><Share2 size={17} aria-hidden="true" /> Share report</button>
      <p role="status">{status}</p>
    </section>
  );
}

/** After a crash, offers a report once. */
export function CrashNotice({ open }) {
  const [crashed, setCrashed] = useState(false);
  useEffect(() => { if (android()) Native.read().then(({ crash }) => setCrashed(Boolean(crash)), () => {}); }, []);
  if (!crashed) return null;
  return (
    <aside className="crashNotice" role="status">
      <p>IlmShelf closed unexpectedly last time.</p>
      <button onClick={() => { setCrashed(false); open(); }}>See report</button>
      <button onClick={() => { setCrashed(false); Native.forgetCrash().catch(() => {}); }}>Dismiss</button>
    </aside>
  );
}
