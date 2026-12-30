import React, { useEffect, useState } from "react";
import { allowCorrections, canCorrect, checkCorrections, correctionState } from "./corrections.js";

/** When the texts were last checked, and the choice to check them. */
export default function Corrections() {
  const [state, setState] = useState(null), [status, say] = useState("");
  const read = () => correctionState().then(setState, () => {});
  useEffect(() => { if (canCorrect) read(); }, []);
  if (!canCorrect || !state) return null;
  async function check() {
    say("Checking…");
    const before = state.list?.version;
    try {
      await checkCorrections(true);
      say((await correctionState()).list.version === before ? "Your texts are up to date." : "Checked. New corrections show when you next start IlmShelf.");
    } catch { say("The check did not work. Your texts still work offline. Try again with internet."); }
    read();
  }
  return (
    <section>
      <h2 id="corrections">Text corrections</h2>
      <p>If we find a mistake in a text, IlmShelf can correct or hide it before the next update. It looks once a day, when you have internet, and sends nothing about you or what you read.</p>
      <p>{state.checked ? "Last checked on " + new Date(state.checked).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) + "." : "Not checked yet."}</p>
      <div className="themes" role="group" aria-labelledby="corrections">
        {[["Every day", true], ["Off", false]].map(([label, on]) => (
          <button key={label} aria-pressed={!state.off === on} onClick={() => allowCorrections(on).then(read)}>{label}</button>
        ))}
      </div>
      <button className="start" onClick={check}>Check now</button>
      <p role="status">{status}</p>
    </section>
  );
}
