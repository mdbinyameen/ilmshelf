import React, { useEffect, useRef, useState } from "react";
import { canCount, chooseUsage, noticeSeen, usageChoice } from "./usage.js";

function useUsage() {
  const [can, setCan] = useState(false), [choice, setChoice] = useState(usageChoice);
  useEffect(() => { canCount().then(setCan); }, []);
  // app-storage.js reports a failed save
  return [can, choice, (on) => { setChoice(on ? "on" : "off"); chooseUsage(on).catch(() => {}); }];
}
const What = () => (
  <p>This is on unless you choose No. Google Analytics tells us which sections people open and which translations they use. Google also gets a random ID, your phone model and language, and a rough location. It never gets your searches, what you read, your prayers, pictures, sound or name. On a child’s device, choose No. <a href="./privacy.html#usage">Privacy policy</a></p>
);

/** In the first setup and in Profiles. Yes is selected until the reader chooses No. */
export function UsageChoice() {
  const [can, choice, choose] = useUsage();
  if (!can) return null;
  return (
    <section>
      <h2 id="usage-choice">Share anonymous usage?</h2>
      <What />
      <div className="themes" role="group" aria-labelledby="usage-choice">
        <button aria-pressed={choice !== "off"} onClick={() => choose(true)}>Yes</button>
        <button aria-pressed={choice === "off"} onClick={() => choose(false)}>No</button>
      </div>
    </section>
  );
}

/** Tells those who set up IlmShelf before this choice existed, once. */
export function UsageNotice() {
  const [can, choice, choose] = useUsage(), box = useRef(null), show = can && !choice;
  useEffect(() => {
    if (!show) return;
    // The crash notice can cover this one, so it counts as seen only when it is on screen.
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) noticeSeen(); });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, [show]);
  if (!show) return null;
  return (
    <aside ref={box} className="crashNotice usageNotice" aria-labelledby="usage-ask">
      <p id="usage-ask"><b>Share anonymous usage to help improve IlmShelf?</b></p>
      <What />
      <button onClick={() => choose(true)}>Yes</button>
      <button onClick={() => choose(false)}>No</button>
    </aside>
  );
}
