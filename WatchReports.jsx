import React, { useEffect, useState } from "react";

import { Activity, RefreshCw } from "lucide-react";
const positions = [
  "Qiyam · standing",
  "Ruku · bowing",
  "I‘tidal · standing after bow",
  "First sujood",
  "Jalsa · sitting",
  "Second or extra sujood",
  "Sitting or rising after a pair",
];
export default function WatchReports({ bridge }) {
  const key = "nur.deviceWatchReports";
  const [reports, setReports] = useState(() =>
    JSON.parse(localStorage.getItem(key) || "[]"),
  );
  const [status, setStatus] = useState("");

  async function sync() {
    try {
      const result = await bridge.watchReports();
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      const updated = new Map(saved.map((report) => [report.id, report]));
      for (const report of result.reports) {
        if (typeof report.id === "string" && Number.isFinite(report.start)) {
          updated.set(report.id, report);
        }
      }
      const recent = [...updated.values()]
        .sort((a, b) => b.start - a.start)
        .slice(0, 200);
      localStorage.setItem(key, JSON.stringify(recent));
      setReports(recent);
      setStatus("");
    } catch {
      setStatus("Watch reports unavailable. Check your Wear OS connection.");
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
      <p>Review estimated counts from the watch paired with this phone.</p>
      <button onClick={sync}>
        <RefreshCw size={16} />
        Refresh reports
      </button>
      {status && <p role="status">{status}</p>}
      {!reports.length && (
        <p>Finished sessions from your paired watch will appear here.</p>
      )}
      {reports.map(
        ({
          id,
          name,
          start,
          seconds,
          manual,
          interrupted,
          extraSujood,
          rakats,
          bows,
          sujood,
          positions: durations,
          samples,
          stableSamples,
        }) => (
          <article key={id}>
            <h3>{name || "Prayer session"}</h3>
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
                <small>
                  {stableSamples} steady readings out of {samples}
                </small>
              </details>
            )}
            {extraSujood > 0 && <p>Extra sujood · {extraSujood}</p>}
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
