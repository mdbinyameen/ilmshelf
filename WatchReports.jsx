import { setStorage, writeStorage } from "./app-storage.js";
import React, { useEffect, useState } from "react";

import { Activity, RefreshCw } from "lucide-react";
import { readPreference } from "./preferences.js";
const positions = [
  "Qiyam · standing",
  "Ruku · bowing",
  "I‘tidal · standing after bow",
  "First sujood",
  "Jalsa · sitting",
  "Second or extra sujood",
  "Sitting or rising after a pair",
];
const isReport = (report) => report && typeof report.id === "string" && Number.isFinite(report.start);
const isReportList = (value) => Array.isArray(value) && value.every(isReport);

export default function WatchReports({ bridge }) {
  const key = "nur.deviceWatchReports";
  const [reports, setReports] = useState(() =>
    readPreference(key, [], isReportList),
  );
  const [status, setStatus] = useState("");
  const hiddenBeforeKey = "nur.deviceWatchReportsHiddenBefore";

  async function sync() {
    try {
      const result = await bridge.watchReports();
      const saved = readPreference(key, [], isReportList);
      const updated = new Map(saved.map((report) => [report.id, report]));
      for (const report of result.reports) {
        if (isReport(report)) {
          updated.set(report.id, report);
        }
      }
      const cutoff = readPreference(hiddenBeforeKey, 0, Number.isFinite);
      const recent = [...updated.values()]
        .filter((report) => report.start > cutoff)
        .sort((a, b) => b.start - a.start)
        .slice(0, 200);
      if (JSON.stringify(recent) !== JSON.stringify(saved)) await setStorage(key, JSON.stringify(recent));
      setReports(recent);
      setStatus("");
    } catch {
      setStatus("Watch reports unavailable. Check your watch connection.");
    }
  }

  useEffect(() => {
    sync();
    const timer = setInterval(() => {
      if (!document.hidden) sync();
    }, 8000);
    return () => clearInterval(timer);
  }, [key]);

  return (
    <section className="panel watchReports">
      <h2>
        <Activity size={19} /> Watch reports
      </h2>
      <p>These estimated reports come from the paired watch and are shared across IlmShelf profiles on this phone.</p>
      <button onClick={sync}>
        <RefreshCw size={16} />
        Refresh reports
      </button>
      {reports.length > 0 && (
        <button onClick={async () => {
          if (!window.confirm("Clear watch reports from this phone? Reports on the watch will stay there.")) return;
          try {
            await writeStorage({ [hiddenBeforeKey]: JSON.stringify(Date.now()), [key]: null });
            setReports([]);
            setStatus("Watch reports cleared from this phone.");
          } catch {
            setStatus("Could not clear watch reports. Try again.");
          }
        }}>Clear phone reports</button>
      )}
      {status && <p role="status">{status}</p>}
      {!reports.length && (
        <p>Finished sessions from your paired watch will appear here.</p>
      )}
      {reports.map(
        ({
          id,
          name,
          prayer,
          start,
          seconds,
          manual,
          interrupted,
          extraSujood,
          uncertainRakats,
          rakats,
          bows,
          sujood,
          positions: durations,
          samples,
          stableSamples,
        }) => (
          <article key={id}>
            <h3>{[prayer, name].filter(Boolean).join(" · ") || "Prayer session"}</h3>
            <p>
              {new Date(start).toLocaleString()} · {Math.floor(seconds / 60)}m{" "}
              {seconds % 60}s
            </p>
            <strong>
              {rakats} rakats · {bows} Ruku · {sujood} sujood
            </strong>
            {Array.isArray(durations) && (
              <details>
                <summary>Time by position · {seconds}s total</summary>
                <p>
                  Estimated across all rakats. Movement and gaps can leave some
                  time unassigned.
                </p>
                {positions.map((label, i) => (
                  <div className="line" key={label}>
                    <span>{label}</span>
                    <b>{durations[i]}s</b>
                  </div>
                ))}
                {Number.isFinite(stableSamples) && Number.isFinite(samples) && (
                  <small>{stableSamples} steady readings out of {samples}</small>
                )}
              </details>
            )}
            {extraSujood > 0 && <p>Extra sujood · {extraSujood}</p>}
            {uncertainRakats > 0 && <p>Uncertain rakats · {uncertainRakats}. Check this count.</p>}
            <p>
              {manual ? "Manual start" : "Automatic start"}
              {interrupted ? " · Sensor interrupted" : ""}
            </p>
          </article>
        ),
      )}
    </section>
  );
}
