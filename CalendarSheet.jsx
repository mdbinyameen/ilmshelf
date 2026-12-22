import React from "react";
import { X } from "lucide-react";
import { Calendar } from "./Prayer.jsx";

export default function CalendarSheet({ sheet, selected, selectedISO, changeDate, selectDate, logs, events }) {
  return (
    <dialog
      ref={sheet}
      className="daySheet"
      aria-labelledby="dayTitle"
      onClick={(e) => {
        if (e.target === sheet.current) sheet.current.close();
      }}
    >
      <div>
        <div className="sheetHead">
          <h2 id="dayTitle">Hijri calendar</h2>
          <button aria-label="Close" onClick={() => sheet.current.close()}>
            <X />
          </button>
        </div>
        <div className="chooseDate">
          <input
            aria-label="Choose deck date"
            type="date"
            value={selectedISO}
            onChange={(e) => changeDate(e.target.value)}
          />
          <button
            onClick={() => selectDate(null)}
          >
            Today
          </button>
        </div>
        <div className="prayers hijriPanel">
          <Calendar
            date={selected}
            change={selectDate}
            logs={logs}
          />
        </div>{" "}
        <h3>
          On this day · {selected.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}
        </h3>
        {events.length ? (
          events.map((c) => (
            <div key={c.id} className="event">
              <b>
                {c.year} {c.title}
              </b>
              <p>{c.text}</p>
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.source} ↗
              </a>
              {c.credit && (
                <small>
                  Wikipedia contributors ·{" "}
                  <a href="https://creativecommons.org/licenses/by-sa/4.0/">
                    CC BY-SA 4.0
                  </a>
                </small>
              )}
            </div>
          ))
        ) : (
          <p>No recorded events for this date in the library.</p>
        )}
      </div>
    </dialog>
  );
}
