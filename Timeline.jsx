import React from "react";
import { ChevronRight, Clock3 } from "lucide-react";

export default function Timeline({ title, description, events, open }) {
  return (
    <section className="interactiveTimeline" aria-labelledby="timeline-title">
      <div className="timelineHeading">
        <Clock3 size={22} />
        <div>
          <h2 id="timeline-title">{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      <div className="timelineRail">
        {events.map((event, index) => (
          <button className="timelineEvent" key={event.id} onClick={() => open(event.place)}>
            <span className="timelineMarker">{index + 1}</span>
            <span className="timelineCopy">
              <strong>{event.title}</strong>
              <small>{event.reference}</small>
              <span>{event.text}</span>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
    </section>
  );
}
