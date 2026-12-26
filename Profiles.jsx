import { UrduChoice } from "./Urdu.jsx";
import React, { lazy, Suspense, useState } from "react";
import { Check, CircleUserRound, Trash2 } from "lucide-react";
import ProblemReport from "./ProblemReport.jsx";
import ProfileData from "./ProfileData.jsx";
import { active, profiles } from "./profiles.js";

const Permissions = lazy(() => import("./Permissions.jsx"));

export default function Profiles({ mode, setMode, glass, setGlass, useProfile, deleteProfile, onRestore }) {
  const [profileName, setProfileName] = useState("");
  return (
    <main className="library profilesPage">
      <h1>Profiles</h1>
      <section>
        <h2>Who’s reading?</h2>
        <div className="people">
          {Object.entries(profiles()).map(([id, name]) => (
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
        <h2>Manage profiles</h2>
        <label className="search">
          <CircleUserRound size={20} />
          <input
            aria-label="Profile name"
            placeholder="Enter a name"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            maxLength={20}
          />
        </label>
        <div className="profileActions">
          {["Add profile", "Rename profile"].map((label, i) => (
            <button
              key={label}
              disabled={
                !profileName.trim() ||
                Object.values(profiles()).includes(profileName.trim())
              }
              onClick={() =>
                useProfile(
                  i ? active : crypto.randomUUID(),
                  profileName.trim(),
                )
              }
            >
              {label}
            </button>
          ))}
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
      <UrduChoice />
      <Suspense><Permissions /></Suspense>
      <ProblemReport />
    </main>
  );
}
