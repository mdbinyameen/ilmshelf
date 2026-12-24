import { Capacitor, registerPlugin } from "@capacitor/core";

const Native = registerPlugin("PrayerBridge");
const root = document.documentElement;

/** Colours Android's status and navigation bars like the page. `sky` is Today's dark picture at the top. */
export function paintSystemBars({ sky, home }) {
  if (Capacitor.getPlatform() !== "android" || root.dataset.xr === "true") return;
  const dark = root.dataset.theme === "Dark";
  const page = dark ? "#131629" : home ? "#f8f1e2" : "#fcf6e9";
  Native.systemBars({ top: sky ? "#12152d" : page, bottom: page, darkTop: dark || sky, darkBottom: dark }).catch(() => {});
}
