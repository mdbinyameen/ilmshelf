import { UrduChoice } from "./Urdu.jsx";
import { TranslationChoice } from "./QuranTranslation.jsx";
import React, { lazy, Suspense, useState } from "react";
import { Check, CircleUserRound, Trash2 } from "lucide-react";
import ProblemReport from "./ProblemReport.jsx";
import TouchChoice from "./TouchChoice.jsx";
import { UsageChoice } from "./UsageChoice.jsx";
import Corrections from "./Corrections.jsx";
import ProfileData from "./ProfileData.jsx";
import { active, profiles } from "./profiles.js";

const Permissions = lazy(() => import("./Permissions.jsx"));

export default function Profiles({ mode, setMode, glass, setGlass, useProfile, deleteProfile, onRestore }) {
  const [profileName, setProfileName] = useState("");
  const people = profiles();
  const [yourName, setYourName] = useState(people[active] === "Me" ? "" : people[active]);
  const taken = (name) => Object.values(people).includes(name.trim());
  return (
    <main className="library profilesPage">
      <h1>Profiles</h1>
      <section>
        <form className="nameForm" onSubmit={(e) => { e.preventDefault(); useProfile(active, yourName.trim()); }}>
          <h2>Your name</h2>
          <label className="search">
            <CircleUserRound size={20} />
            <input aria-label="Your name" placeholder="Shown in the greeting on Today" value={yourName} onChange={(e) => setYourName(e.target.value)} maxLength={20} autoComplete="off" />
          </label>
          <div className="profileActions">
            <button disabled={!yourName.trim() || taken(yourName)}>Save name</button>
          </div>
        </form>
        {Object.keys(people).length > 1 && <>
        <h2>Who’s reading?</h2>
        <div className="people">
          {Object.entries(people).map(([id, name]) => (
            <button
              key={id}
              disabled={id === active}
              onClick={() => useProfile(id)}
            >
              <span className="initial">{Array.from(name)[0]}</span>
              <span dir="auto">{name}</span>
              {id === active && (
                <small>
                  <Check size={15} /> Current
                </small>
              )}
            </button>
          ))}
        </div>
        </>}
        <h2>Add another person</h2>
        <label className="search">
          <CircleUserRound size={20} />
          <input
            aria-label="Profile name"
            placeholder="Their name"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            maxLength={20}
          />
        </label>
        <div className="profileActions">
          <button disabled={!profileName.trim() || taken(profileName)} onClick={() => useProfile(crypto.randomUUID(), profileName.trim())}>Add profile</button>
        </div>
        {active !== "default" && (
          <button className="deleteProfile" onClick={deleteProfile}><Trash2 size={18} /> Delete this profile</button>
        )}
      </section>
      <ProfileData onRestore={onRestore} />
      <section>
        <h2>Theme</h2>
        <div className="themes">
          {["System", "Light", "Dark"].map((m) => (
            <button
              key={m}
              aria-pressed={m === mode}
              onClick={() => setMode(m)}
            >
              {m}
            </button>
          ))}
        </div>
        <h2>Glass bars</h2>
        <div className="themes">
          {["Frosted", "Clear"].map((kind) => (
            <button key={kind} aria-pressed={kind === glass} onClick={() => setGlass(kind)}>{kind}</button>
          ))}
        </div>
        <p className="urduNote">Frosted is easier to read. Clear shows more of the page behind the top and bottom bars.</p>
      </section>
      <TouchChoice />
      <TranslationChoice />
      <UrduChoice />
      <Corrections />
      <Suspense><Permissions /></Suspense>
      <UsageChoice />
      <ProblemReport />
    </main>
  );
}
