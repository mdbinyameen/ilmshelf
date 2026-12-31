import React, { useState } from "react";
import { CapacitorHttp } from "@capacitor/core";
import { CalendarClock, ExternalLink, Globe, MapPin } from "lucide-react";
import { findEvents, isComing, socialLink, webLink } from "./mosque.js";

const fields = [
  ["website", "Website", webLink],
  ["events", "Events page", webLink],
  ["facebook", "Facebook page", (value) => socialLink("facebook.com", value)],
  ["instagram", "Instagram page", (value) => socialLink("instagram.com", value)],
];
export const mapLink = ({ lat, lon }) => `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
const Icon = { events: CalendarClock, website: Globe };
const get = async (url) => {
  const { status, data } = await CapacitorHttp.get({ url, responseType: "text", connectTimeout: 10000, readTimeout: 15000, headers: { "User-Agent": "IlmShelf/1.0 (app.nur.daily)" } });
  return { status, text: String(data ?? "").slice(0, 4_000_000) };
};
const when = ({ start, allDay }) => new Date(start).toLocaleString("en-GB", {
  weekday: "short", day: "numeric", month: "short", ...(allDay ? {} : { hour: "2-digit", minute: "2-digit" }),
});
const words = {
  none: "The mosque’s calendar has no upcoming events that the app can read.",
  missing: "This mosque’s website has no calendar that the app can read. Look at its pages above.",
  refused: "This website asks apps not to read it. Look at its pages above.",
  failed: "The app could not open the website. Check your connection and the address, or use the buttons above.",
};

function Edit({ mosque, save, close }) {
  const [values, set] = useState({ name: "", website: "", events: "", facebook: "", instagram: "", ...mosque });
  const [wrong, setWrong] = useState("");
  function submit(event) {
    event.preventDefault();
    const next = { ...mosque, name: values.name.trim().slice(0, 100) };
    if (!next.name) return setWrong("Enter the mosque’s name.");
    for (const [key, label, clean] of fields) {
      next[key] = clean(values[key]);
      if (values[key].trim() && !next[key]) return setWrong(`${label}: this address is not right.`);
    }
    // Events belong to the pages they were read from.
    if (next.website !== mosque?.website || next.events !== mosque?.events) delete next.found;
    if (save(next) !== false) close();
  }
  return (
    <form className="mosqueForm" onSubmit={submit}>
      <label>Mosque name<input value={values.name} onChange={(e) => set({ ...values, name: e.target.value })} /></label>
      {fields.map(([key, label]) => (
        <label key={key}>{label}
          <input inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={values[key]} onChange={(e) => set({ ...values, [key]: e.target.value })} />
        </label>
      ))}
      {wrong && <p role="alert">{wrong}</p>}
      <button className="action">Save mosque</button>
      <button type="button" onClick={close}>Cancel</button>
    </form>
  );
}

/** `update` changes the prayer settings of the open profile. `native` is false in a browser, which cannot read other sites. */
export default function MyMosque({ mosque, update, native, hasPlace }) {
  const [editing, setEditing] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const save = (next) => update({ mosque: next });
  async function check() {
    setBusy(true);
    setFailed(false);
    try {
      const found = { ...(await findEvents(mosque, get)), checked: Date.now() };
      // The reader may have changed the mosque while the site was opening.
      update((now) => now.mosque === mosque ? { mosque: { ...mosque, found } } : {});
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }
  if (editing) return <div className="panel myMosque"><b>My mosque</b><Edit mosque={mosque} save={save} close={() => setEditing(false)} /></div>;
  if (!mosque) return (
    <div className="panel myMosque">
      <b>My mosque</b>
      <p>{hasPlace ? "Search below and save your mosque" : "Set your location above to search, or add your mosque by hand"}, to keep its pages and events here.</p>
      <button onClick={() => setEditing(true)}>Add it by hand</button>
    </div>
  );
  const { found } = mosque, events = (found?.events ?? []).filter((event) => isComing(event));
  const state = failed ? "failed" : found && !events.length ? (found.state === "events" ? "none" : found.state) : "";
  return (
    <div className="panel myMosque">
      <b>{mosque.name}</b>
      {mosque.address && <p>{mosque.address}</p>}
      <div className="mosqueLinks">
        {["events", "website", "facebook", "instagram"].filter((key) => mosque[key]).map((key) => {
          const Mark = Icon[key] ?? ExternalLink;
          return <a key={key} href={mosque[key]} target="_blank" rel="noreferrer"><Mark size={17} aria-hidden="true" /> {{ events: "Events", website: "Website", facebook: "Facebook", instagram: "Instagram" }[key]}</a>;
        })}
        {Number.isFinite(mosque.lat) && <a href={mapLink(mosque)} target="_blank" rel="noreferrer"><MapPin size={17} aria-hidden="true" /> Map</a>}
      </div>
      {events.length > 0 && <ul className="mosqueEvents">
        {events.map((event, i) => <li key={i}><b>{event.title}</b><span>{when(event)}{event.where && ", " + event.where}</span></li>)}
      </ul>}
      {state && <p role="status">{words[state]}</p>}
      {found?.repeats > 0 && <p>Its calendar also has {found.repeats} repeating {found.repeats === 1 ? "event" : "events"}, which the app does not show. See the mosque’s own pages.</p>}
      {found?.source && <p>From the calendar at {found.source}, checked {new Date(found.checked).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}. Ask the mosque before you go.</p>}
      {native && (mosque.website || mosque.events) && <>
        <button className="action" disabled={busy} onClick={check}>{busy ? "Checking…" : "Check for events"}</button>
        <p>This opens the mosque’s website, and a calendar it links to. They can see your internet address.</p>
      </>}
      {!mosque.website && !mosque.events && <p>The map has no website for this mosque. Add it if you know it.</p>}
      <div className="mosqueLinks">
        <button onClick={() => setEditing(true)}>Edit</button>
        <button onClick={() => save(undefined)}>Remove</button>
      </div>
      <p>Prayer times in this app are calculated. They are not this mosque’s jama’at times.</p>
    </div>
  );
}
