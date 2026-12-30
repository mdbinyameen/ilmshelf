import React, { useState } from "react";
import { canFeel, chooseFeel, feel, feels } from "./haptics.js";
import TouchBlocked from "./TouchBlocked.jsx";
import { headset } from "./xr.js";

export default function TouchChoice() {
  const [on, set] = useState(feels);
  if (!canFeel() || headset()) return null;
  // app-storage.js reports a failed save
  const choose = (next) => { set(next); chooseFeel(next).catch(() => {}); if (next) feel("done"); };
  return (
    <section>
      <h2 id="touch-choice">Touch feedback</h2>
      <p>Small vibrations when you change a tab, turn a page, move to the next card or face the Qibla. Your phone’s own touch feedback setting must be on too.</p>
      <div className="themes" role="group" aria-labelledby="touch-choice">
        <button aria-pressed={on} onClick={() => choose(true)}>On</button>
        <button aria-pressed={!on} onClick={() => choose(false)}>Off</button>
      </div>
      {on && <TouchBlocked />}
    </section>
  );
}
