import React, { useEffect, useState } from "react";
import { canCount, chooseUsage, usageChoice } from "./usage.js";

function useUsage() {
  const [can, setCan] = useState(false), [choice, setChoice] = useState(usageChoice);
  useEffect(() => { canCount().then(setCan); }, []);
  // app-storage.js reports a failed save
  return [can, choice, (on) => { setChoice(on ? "on" : "off"); chooseUsage(on).catch(() => {}); }];
}
const What = () => (
  <p>If you say yes, Google Analytics tells us which sections people open and which translations they use. Google also gets a random ID, your phone model and language, and a rough location. It never gets your searches, what you read, your prayers, pictures, sound or name. On a child’s device, choose No. <a href="./privacy.html#usage">Privacy policy</a></p>
);

/** In the first setup and in Profiles. Nothing is chosen until the reader chooses. */
export function UsageChoice() {
  const [can, choice, choose] = useUsage();
  if (!can) return null;
  return (
    <section>
      <h2 id="usage-choice">Share anonymous usage?</h2>
      <What />
      <div className="themes" role="group" aria-labelledby="usage-choice">
        <button aria-pressed={choice === "on"} onClick={() => choose(true)}>Yes</button>
        <button aria-pressed={choice === "off"} onClick={() => choose(false)}>No</button>
      </div>
    </section>
  );
}

/** Asks those who set up IlmShelf before this question existed, once. */
export function UsageNotice() {
  const [can, choice, choose] = useUsage();
  if (!can || choice) return null;
  return (
    <aside className="crashNotice usageNotice" aria-labelledby="usage-ask">
      <p id="usage-ask"><b>Share anonymous usage to help improve IlmShelf?</b></p>
      <What />
      <button onClick={() => choose(true)}>Yes</button>
      <button onClick={() => choose(false)}>No</button>
    </aside>
  );
}
