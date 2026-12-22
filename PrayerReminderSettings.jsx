import React, { useState } from "react";
import { Bell } from "lucide-react";
import { readPrayers } from "./preferences.js";
import { scoped } from "./profiles.js";
import {
  refreshPrayerReminders,
  requestPrayerReminderPermission,
  supportsPrayerReminders,
} from "./prayer-reminders.js";

export default function PrayerReminderSettings({ enabled, hasLocation, update }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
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

  return (
    <section className="panel">
      <b><Bell size={18} /> Phone reminders</b>
      <p>Get a reminder at each available prayer time. IlmShelf refreshes the next 10 days when you open the app. Android may deliver reminders a little late.</p>
      <button disabled={busy || (!enabled && !hasLocation)} onClick={() => change(!enabled)}>
        {enabled ? "Turn off prayer reminders" : "Turn on prayer reminders"}
      </button>
      {enabled && <button disabled={busy} onClick={() => change(true)}>Refresh reminders</button>}
      {!hasLocation && <small>Set your location to schedule reminders.</small>}
      {status && <small role="status">{status}</small>}
    </section>
  );
}
