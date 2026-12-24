import { useEffect, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";

const Native = registerPlugin("LensDevices");
export const canSeeDevices = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("LensDevices");
export const openDeviceSettings = (screen) => Native.openSettings({ screen });

/** Keeps the screen on while something live is showing. */
export function useAwake(on) {
  useEffect(() => {
    if (!on) return;
    let lock, active = true;
    navigator.wakeLock?.request("screen").then((value) => { lock = value; if (!active) lock.release(); }).catch(() => {});
    return () => { active = false; lock?.release().catch(() => {}); };
  }, [on]);
}

/** Names of the connected earbuds and external display. Null where the system does not tell. */
export function useDevices() {
  const [devices, set] = useState(null);
  useEffect(() => {
    if (!canSeeDevices()) return;
    let active = true;
    const update = (value) => active && set(value);
    Native.status().then(update).catch(() => {});
    const listener = Native.addListener("changed", update);
    return () => { active = false; listener.then((handle) => handle.remove()); };
  }, []);
  return devices;
}
