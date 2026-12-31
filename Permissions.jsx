import React, { useEffect, useState } from "react";
import { Bell, Camera, Check, MapPin, Mic } from "lucide-react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { LocalNotifications } from "@capacitor/local-notifications";
import "./permissions.css";

const Devices = registerPlugin("LensDevices"), Voice = registerPlugin("QuranVoice");
const android = () => Capacitor.getPlatform() === "android";
// [name, icon, what it is for, plugin, the plugin's word for it]. iPhone asks for the camera when it opens.
const all = [
  ["Location", MapPin, "Prayer times and Qibla", Geolocation, "location"],
  ["Notifications", Bell, "Prayer reminders", LocalNotifications, "display"],
  ["Camera", Camera, "Reading an ayah in Quran Lens", Devices, "camera"],
  ["Microphone", Mic, "Following a reciter in Quran Lens", Voice, "microphone"],
];
const list = () => all.filter(([name]) => android() || (Capacitor.isNativePlatform() && ["Location", "Notifications"].includes(name)));
const stateOf = (answer, key) =>
  answer?.[key] === "granted" || (key === "location" && answer?.coarseLocation === "granted") ? "granted" : answer?.[key];

/** What the app may use, each with its reason. Nothing is asked for until the reader taps Allow. */
export default function Permissions({ without = [], onAllow }) {
  const [states, setStates] = useState({});
  const [note, setNote] = useState("");
  const rows = list().filter(([name]) => !without.includes(name));
  const put = (name, state) => setStates((old) => ({ ...old, [name]: state }));
  useEffect(() => {
    const check = () => {
      // Location answers with an error while it is turned off for the whole phone.
      if (!document.hidden) rows.forEach(([name, , , plugin, key]) => plugin.checkPermissions()
        .then((answer) => stateOf(answer, key), () => name === "Location" ? "off" : undefined)
        .then((state) => put(name, state)));
    };
    check();
    document.addEventListener("visibilitychange", check); // back from the phone's settings
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  if (!rows.length) return null;
  async function allow([name, , , plugin, key]) {
    setNote("");
    try {
      if (states[name] === "denied" && android()) return await Devices.openSettings({ screen: "app" });
      if (states[name] === "off" && android()) return await Devices.openSettings({ screen: "location" });
      const state = stateOf(await plugin.requestPermissions(), key);
      put(name, state);
      if (state === "granted") onAllow?.(name);
      if (state === "denied") setNote(name + " is not allowed. You can change this in your phone’s settings.");
    } catch {
      setNote(name === "Location" ? "Location is turned off on this phone. Turn it on, then try again." : "Open your phone’s settings to change this.");
    }
  }
  return (
    <section className="permissions">
      <h2>Permissions</h2>
      <ul>
        {rows.map((row) => {
          const [name, Icon, reason] = row, state = states[name];
          return (
            <li key={name}>
              <Icon size={20} aria-hidden="true" />
              <span><b>{name}</b><small>{reason}</small></span>
              {state === "granted"
                ? <em><Check size={17} aria-hidden="true" /> Allowed</em>
                : <button aria-label={name + ": " + (state === "denied" ? "open settings" : state === "off" ? "turn on" : "allow")} onClick={() => allow(row)}>
                    {state === "denied" ? "Settings" : state === "off" ? "Turn on" : "Allow"}
                  </button>}
            </li>
          );
        })}
      </ul>
      <p role="status">{note}</p>
      <p>All are optional. IlmShelf needs no storage permission: it opens only the PDFs and backup file you pick.</p>
    </section>
  );
}
