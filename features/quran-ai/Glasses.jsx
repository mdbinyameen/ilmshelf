import Wheel from "../../Wheel.jsx";
import { Translated } from "../../QuranTranslation.jsx";
import { translationFor } from "../../translations.js";
import React, { useEffect, useState } from "react";
import { Camera, Glasses as GlassesIcon, Mic, Square, Volume2, VolumeX, X } from "lucide-react";
import DeviceCard, { GlassesArt } from "../../DeviceArt.jsx";
import { glassesKind } from "../../device-kind.js";
import names from "../../tools/surah-names.json";
import { headset } from "../../xr.js";
import { canSeeDevices, openDeviceSettings, useAwake } from "./devices.js";

/** Black shows as clear glass in mirror glasses, so only the words are visible. */
export function GlassesView({ verse, settings, status, listening, toggleListening, canListen, reading, toggleCamera, canRead, canSpeak, toggleVoice, close, children }) {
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
          <Translated as="div" edition={translationFor(settings.language)}>{settings.language === "Urdu" ? verse.urdu : verse.english}</Translated>
          <small>{names[verse.surah - 1]} {verse.surah}:{verse.ayah}</small>
        </div>
      ) : <div className="glassesWords"><small>{listening || reading ? status : "Start the camera or listen to a recitation. The translation shows here."}</small></div>}
      {children}
      {controls && (
        <div className="glassesControls">
          {canListen && <button onClick={toggleListening}>{listening ? <Square size={20} /> : <Mic size={20} />} {listening ? "Stop listening" : "Listen"}</button>}
          {canRead && headset() !== "vision" && <button onClick={toggleCamera}>{reading ? <Square size={20} /> : <Camera size={20} />} {reading ? "Stop camera" : "Camera"}</button>}
          {canSpeak && <button aria-pressed={settings.glassesVoice} onClick={toggleVoice}>{settings.glassesVoice ? <Volume2 size={20} /> : <VolumeX size={20} />} {settings.glassesVoice ? "Voice on" : "Voice off"}</button>}
          <button onClick={close}><X size={20} /> Close</button>
          <span role="status">{status}</span>
        </div>
      )}
    </div>
  );
}

/** Which microphone hears the recitation. */
export const MicChoice = ({ settings, change }) => (
  <label>Listen through
    <Wheel value={settings.mic} onChange={(e) => change({ mic: e.target.value })}>
      <option value="phone">Phone microphone</option><option value="worn">Glasses or earbuds microphone</option>
    </Wheel>
    <small>To hear another person, the phone placed near them is best. Earbuds mostly pick up your own voice.</small>
  </label>
);

export function GlassesSettings({ settings, change, devices, verse, openView, openStore, canListen, canSpeak }) {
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
          <DeviceCard on={devices?.display} art={<GlassesArt kind={glassesKind(devices?.display)} verse={verse} />}
            title={devices?.display || (devices ? "No display found" : "Connect your glasses")}>
            {devices?.display ? "Display connected" : "Plug the glasses into the phone, or connect them with screen casting."}
          </DeviceCard>
          {canSeeDevices() && <button className="lensButton" onClick={() => openDeviceSettings("display").catch((error) => setMessage(error.message))}>Open screen casting</button>}
          <label>Text size
            <Wheel value={settings.size} onChange={(e) => change({ size: Number(e.target.value) })}>
              <option value={0.8}>Small</option><option value={1}>Medium</option><option value={1.35}>Large</option><option value={1.75}>Very large</option>
            </Wheel>
          </label>
          <label>Words at the
            <Wheel value={settings.place} onChange={(e) => change({ place: e.target.value })}>
              <option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option>
            </Wheel>
          </label>
          <label className="lensSwitch">Show the Arabic too
            <input type="checkbox" checked={settings.arabic} onChange={(e) => change({ arabic: e.target.checked })} />
          </label>
          {canSpeak && (
            <label className="lensSwitch">Speak the translation
              <input type="checkbox" checked={settings.glassesVoice} onChange={(e) => change({ glassesVoice: e.target.checked })} />
            </label>
          )}
          {canListen && canSeeDevices() && <MicChoice {...{ settings, change }} />}
          <button className="lensButton main" onClick={openView}><GlassesIcon size={20} /> Open glasses view</button>
          <small>The background is black, which looks clear in most mirror glasses. Keep IlmShelf open on the phone. The camera used is the phone’s, not the glasses’. Glasses with a speaker are heard like earbuds. Their own microphone needs Android 13 or later, and not every speech service supports it.</small>
        </>
      ) : (
        <>
          <DeviceCard on={xr} art={<GlassesArt kind="headset" verse={verse} />} title={xr ? "Running on Android XR" : "Install IlmShelf on your glasses"}>
            {xr ? "The spatial layout is on." : "On Google Play, open the device list next to Install and select your XR glasses or headset."}
          </DeviceCard>
          {!xr && canSeeDevices() && <button className="lensButton main" onClick={() => openStore().catch(() => setMessage("Couldn’t open Google Play."))}>Open Google Play</button>}
          <label>Window
            <Wheel value={settings.window} onChange={(e) => change({ window: e.target.value })}>
              <option value="glass">Clear glass</option><option value="solid">Solid, easier to read</option>
            </Wheel>
          </label>
          <small>{xr ? "Saved on these glasses." : "This is saved on this device. Set it again in IlmShelf on the glasses."} The glasses view is a beta.</small>
        </>
      )}
      <p role="status">{message}</p>
    </>
  );
}
