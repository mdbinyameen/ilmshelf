import { setStorage, writeStorage } from "./app-storage.js";
import React, { useEffect, useState } from "react";

import { Activity, ChevronRight, RefreshCw } from "lucide-react";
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

/** Reports are already newest first, so the days are too. */
function byDay(reports) {
  const days = new Map(), dayOf = (time) => new Date(time).toDateString();
  const names = { [dayOf(Date.now())]: "Today", [dayOf(new Date().setDate(new Date().getDate() - 1))]: "Yesterday" };
  for (const report of reports) {
    const name = names[dayOf(report.start)] || new Date(report.start).toLocaleDateString([], { weekday: "short", day: "numeric", month: "long", year: "numeric" });
    days.set(name, [...(days.get(name) || []), report]);
  }
  return [...days];
}

function Report({ name, prayer, start, seconds, manual, interrupted, extraSujood, uncertainRakats, rakats, times, bows, sujood, positions: durations, samples, stableSamples }) {
  return (
    <details className="report">
      <summary>
        <b>{[prayer, name].filter(Boolean).join(" · ") || "Prayer session"}</b>
        <small>{new Date(start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {Math.floor(seconds / 60)}m {seconds % 60}s</small>
        <span>{rakats} rakats · {bows} Ruku · {sujood} sujood</span>
        {uncertainRakats > 0 && <em>Uncertain rakats · {uncertainRakats}. Check this count.</em>}
      </summary>
      {extraSujood > 0 && <p>Extra sujood · {extraSujood}</p>}
      <p>{manual ? "Manual start" : "Automatic start"}{interrupted ? " · Sensor interrupted" : ""}</p>
      {Array.isArray(durations) && (
        <>
          <p>How many times you were in each position, and the estimated time. Movement and gaps can leave some time unassigned.</p>
          {positions.map((label, i) => (
            <div className="line" key={label}>
              <span>{label}</span>
              <b>{Array.isArray(times) && `${times[i]}× · `}{durations[i]}s</b>
            </div>
          ))}
          {Number.isFinite(stableSamples) && Number.isFinite(samples) && (
            <small>{stableSamples} steady readings out of {samples}</small>
          )}
        </>
      )}
    </details>
  );
}

const key = "nur.deviceWatchReports";
const hiddenBeforeKey = "nur.deviceWatchReportsHiddenBefore";

/** Adds the counts waiting from the watch to the ones saved on this phone, newest first. */
export async function loadWatchReports(bridge) {
  const result = await bridge.watchReports();
  const saved = readPreference(key, [], isReportList);
  const updated = new Map(saved.map((report) => [report.id, report]));
  for (const report of result.reports) if (isReport(report)) updated.set(report.id, report);
  const cutoff = readPreference(hiddenBeforeKey, 0, Number.isFinite);
  const recent = [...updated.values()]
    .filter((report) => report.start > cutoff)
    .sort((a, b) => b.start - a.start)
    .slice(0, 200);
  if (JSON.stringify(recent) !== JSON.stringify(saved)) await setStorage(key, JSON.stringify(recent));
  return recent;
}

export default function WatchReports({ bridge }) {
  const [reports, setReports] = useState(() =>
    readPreference(key, [], isReportList),
  );
  const [status, setStatus] = useState("");
  const [older, showOlder] = useState(false);

  async function sync() {
    try {
      setReports(await loadWatchReports(bridge));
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
      {byDay(reports).slice(0, older ? undefined : 7).map(([name, list], i) => (
        <details className="reportDay" key={name} open={i === 0}>
          <summary><b>{name}</b><small>{list.length} {list.length === 1 ? "report" : "reports"}</small><ChevronRight size={17} /></summary>
          {list.map((report) => <Report key={report.id} {...report} />)}
        </details>
      ))}
      {!older && byDay(reports).length > 7 && <button onClick={() => showOlder(true)}>Show older days</button>}
    </section>
  );
}
