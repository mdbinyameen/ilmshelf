import React, { useEffect, useState } from "react";
import { openTouchSettings, touchBlocked } from "./haptics.js";

/** Says so when the phone itself stops the vibrations, because the app's own switch cannot change that. */
export default function TouchBlocked() {
  const [why, set] = useState("");
  useEffect(() => {
    const check = () => { if (!document.hidden) touchBlocked().then(set); };
    check();
    document.addEventListener("visibilitychange", check); // back from the phone's settings
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  if (!why) return null;
  return (
    <div role="status">
      <p><b>{why === "battery" ? "Your phone is saving battery, so it does not vibrate." : "Touch feedback is off in your phone’s settings, so you will not feel anything."}</b></p>
      {why === "setting" && <button onClick={() => openTouchSettings().catch(() => {})}>Open phone settings</button>}
    </div>
  );
}
