import React, { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { extraNames } from "./prayer.js";
import { readPrayers } from "./preferences.js";
import { scoped } from "./profiles.js";
import {
  exactTimes,
  refreshPrayerReminders,
  requestPrayerReminderPermission,
  supportsPrayerReminders,
} from "./prayer-reminders.js";

export default function PrayerReminderSettings({ enabled, extra = [], hasLocation, update }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (supportsPrayerReminders) exactTimes().then((state) => setLate(state !== "granted"), () => {});
  }, []);
  if (!supportsPrayerReminders) return null;

  async function change(turnOn) {
    setBusy(true);
    setStatus("");
    try {
      if (turnOn && !(await requestPrayerReminderPermission())) {
        setStatus("Allow notifications for IlmShelf in your phone settings.");
        return;
      }
      if (!(await update({ reminders: turnOn }))) {
        setStatus("Could not save your reminder setting.");
        return;
      }
      const count = await refreshPrayerReminders(() => readPrayers(scoped));
      setStatus(turnOn
        ? count ? "Prayer reminders scheduled." : "Set a valid location to schedule reminders."
        : "Prayer reminders turned off.");
    } catch {
      setStatus("Could not update prayer reminders. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onTime() {
    setBusy(true);
    try {
      const allowed = await exactTimes(true) === "granted";
      setLate(!allowed);
      await refreshPrayerReminders(() => readPrayers(scoped));
      setStatus(allowed ? "Reminders will come on time." : "Reminders may still be late.");
    } catch {
      setStatus("Could not update prayer reminders. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(name, on) {
    setBusy(true);
    try {
      if (!(await update({ extraReminders: extraNames.filter((each) => each === name ? on : extra.includes(each)) }))) throw new Error();
      await refreshPrayerReminders(() => readPrayers(scoped));
      setStatus(name + (on ? " reminder on." : " reminder off."));
    } catch {
      setStatus("Could not update prayer reminders. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <b><Bell size={18} /> Phone reminders</b>
      <p>Get a reminder at each available prayer time. IlmShelf sets the coming days each time you open the app.</p>
      <button disabled={busy || (!enabled && !hasLocation)} onClick={() => change(!enabled)}>
        {enabled ? "Turn off prayer reminders" : "Turn on prayer reminders"}
      </button>
      {enabled && <button disabled={busy} onClick={() => change(true)}>Refresh reminders</button>}
      {enabled && late && (
        <>
          <p>Android may hold a reminder for up to an hour. To get it on time, allow “Alarms &amp; reminders” for IlmShelf.</p>
          <button disabled={busy} onClick={onTime}>Get reminders on time</button>
        </>
      )}
      {enabled && extraNames.map((name) => (
        <label key={name}>
          <input type="checkbox" disabled={busy} checked={extra.includes(name)} onChange={(e) => choose(name, e.target.checked)} /> {name}
        </label>
      ))}
      {!hasLocation && <small>Set your location to schedule reminders.</small>}
      {status && <small role="status">{status}</small>}
    </section>
  );
}
