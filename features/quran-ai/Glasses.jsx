import { Urdu } from "../../Urdu.jsx";
import React, { useEffect, useState } from "react";
import { Camera, Glasses as GlassesIcon, Mic, Square, X } from "lucide-react";
import names from "../../tools/surah-names.json";
import { canSeeDevices, openDeviceSettings, useAwake } from "./devices.js";

/** Black shows as clear glass in mirror glasses, so only the words are visible. */
export function GlassesView({ verse, settings, status, listening, toggleListening, canListen, reading, toggleCamera, canRead, close, children }) {
  const [controls, show] = useState(true);
  useAwake(true);
  useEffect(() => {
    if (!controls) return;
    const timer = setTimeout(() => show(false), 6000);
    return () => clearTimeout(timer);
  }, [controls]);
  return (
    <div className="glassesView" data-place={settings.place} style={{ "--glasses": settings.size }} role="dialog" aria-label="Glasses view" onClick={() => show(true)}>
      {verse ? (
        <div className="glassesWords">
          {settings.arabic && <div lang="ar" dir="rtl">{verse.arabic}</div>}
          {settings.language === "Urdu" ? <Urdu as="div">{verse.urdu}</Urdu> : <div lang="en">{verse.english}</div>}
          <small>{names[verse.surah - 1]} {verse.surah}:{verse.ayah}</small>
        </div>
      ) : <div className="glassesWords"><small>{listening || reading ? status : "Start the camera or listen to a recitation. The translation shows here."}</small></div>}
      {children}
      {controls && (
        <div className="glassesControls">
          {canListen && <button onClick={toggleListening}>{listening ? <Square size={20} /> : <Mic size={20} />} {listening ? "Stop listening" : "Listen"}</button>}
          {canRead && <button onClick={toggleCamera}>{reading ? <Square size={20} /> : <Camera size={20} />} {reading ? "Stop camera" : "Camera"}</button>}
          <button onClick={close}><X size={20} /> Close</button>
          <span role="status">{status}</span>
        </div>
      )}
    </div>
  );
}

export function GlassesSettings({ settings, change, devices, openView, openStore }) {
  const xr = document.documentElement.dataset.xr === "true";
  const [kind, choose] = useState(xr ? "xr" : "mirror");
  const [message, setMessage] = useState("");
  return (
    <>
      <div className="lensKinds" role="group" aria-label="Type of glasses">
        <button aria-pressed={kind === "mirror"} onClick={() => choose("mirror")}><b>Mirror glasses</b>They show your phone’s screen</button>
        <button aria-pressed={kind === "xr"} onClick={() => choose("xr")}><b>XR glasses</b>They run Android XR apps</button>
      </div>
      {kind === "mirror" ? (
        <>
          <div className="lensDevice" data-on={Boolean(devices?.display)}>
            <GlassesIcon size={26} />
            <span>
              <b>{devices?.display ? "Display connected" : devices ? "No display found" : "Connect your glasses"}</b>
              {devices?.display || "Plug the glasses into the phone, or connect them with screen casting."}
            </span>
          </div>
          {canSeeDevices() && <button className="lensButton" onClick={() => openDeviceSettings("display").catch((error) => setMessage(error.message))}>Open screen casting</button>}
          <label>Text size
            <select value={settings.size} onChange={(e) => change({ size: Number(e.target.value) })}>
              <option value={0.8}>Small</option><option value={1}>Medium</option><option value={1.35}>Large</option><option value={1.75}>Very large</option>
            </select>
          </label>
          <label>Words at the
            <select value={settings.place} onChange={(e) => change({ place: e.target.value })}>
              <option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option>
            </select>
          </label>
          <label className="lensSwitch">Show the Arabic too
            <input type="checkbox" checked={settings.arabic} onChange={(e) => change({ arabic: e.target.checked })} />
          </label>
          <button className="lensButton main" onClick={openView}><GlassesIcon size={20} /> Open glasses view</button>
          <small>The background is black, which looks clear in most mirror glasses. Keep IlmShelf open on the phone. The camera used is the phone’s, not the glasses’.</small>
        </>
      ) : (
        <>
          <div className="lensDevice" data-on={xr}>
            <GlassesIcon size={26} />
            <span>
              <b>{xr ? "Running on Android XR" : "Install IlmShelf on your glasses"}</b>
              {xr ? "The spatial layout is on." : "On Google Play, open the device list next to Install and select your XR glasses or headset."}
            </span>
          </div>
          {!xr && canSeeDevices() && <button className="lensButton main" onClick={() => openStore().catch(() => setMessage("Couldn’t open Google Play."))}>Open Google Play</button>}
          <label>Window
            <select value={settings.window} onChange={(e) => change({ window: e.target.value })}>
              <option value="glass">Clear glass</option><option value="solid">Solid, easier to read</option>
            </select>
          </label>
          <small>{xr ? "Saved on these glasses." : "This is saved on this device. Set it again in IlmShelf on the glasses."} Not yet tested on real XR glasses.</small>
        </>
      )}
      <p role="status">{message}</p>
    </>
  );
}
