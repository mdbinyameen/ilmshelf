import { Capacitor, registerPlugin } from "@capacitor/core";

const Native = registerPlugin("PrayerBridge");
const places = ["camera", "live", "glasses"];

/** Calls `open` when the phone's assistant or an icon shortcut asks for a part of the app. */
export function watchOpenRequests(open) {
  if (!Capacitor.isNativePlatform()) return;
  let active = true;
  const ask = () => Native.openRequest().then(({ place }) => {
    if (active && places.includes(place)) open(place);
  }).catch(() => {});
  const listener = Native.addListener("openRequest", ask).catch(() => null);
  ask();
  return () => { active = false; listener.then((handle) => handle?.remove()); };
}
