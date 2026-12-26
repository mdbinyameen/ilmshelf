import React from "react";
import { askedPrayers } from "./prayer-question.js";
import { daySky, names } from "./prayer.js";
import { readPrayers } from "./preferences.js";
import { scoped } from "./profiles.js";
import { prayerNow } from "./TodayIntro.jsx";

const clock = (time) => new Date(time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Today's calculated times for the prayers a question names. It states times only, never a ruling. */
export default function PrayerTimesNow({ query, now = new Date() }) {
  const asked = askedPrayers(query);
  if (!asked) return null;
  const day = prayerNow(readPrayers(scoped), now);
  if (!day.at) return <section className="digest answer"><h2>Prayer times today</h2><p>Add your location in Prayers to see the times where you are.</p></section>;
  const { ends } = daySky(day.times, day.sunrise, day.nextFajr, now);
  const late = now >= day.times[4];
  const list = asked === "next" ? [day.next] : asked;
  return (
    <section className="digest answer timesNow">
      <h2>{asked === "next" ? "Next prayer" : "Prayer times today"}</h2>
      <ul>
        {list.map((i) => asked === "next" && late
          ? <li key={i}><b>Fajr</b> {clock(day.nextFajr)} tomorrow</li>
          : <li key={i}><b>{names[i]}</b> {clock(day.times[i])} to {clock(ends[i])}
            {i === 0 && " (sunrise)"}
            {i === 4 && <> (Fajr). Half of the night is at {clock((+day.times[3] + +day.nextFajr) / 2)}</>}</li>)}
      </ul>
      <small>Calculated for your saved location. Follow your local mosque where it differs.</small>
    </section>
  );
}
