import { Capacitor, registerPlugin } from "@capacitor/core";

const Native = registerPlugin("PrayerBridge");
const root = document.documentElement;
let covered = false, latest = {};

/** Colours Android's status and navigation bars like the page. `sky` is Today's dark picture at the top. */
export function paintSystemBars(place) {
  latest = place;
  if (Capacitor.getPlatform() !== "android" || root.dataset.xr === "true") return;
  const { home } = place, sky = place.sky && !covered;
  const dark = covered ? covered.dark : root.dataset.theme === "Dark";
  const page = covered ? covered.colour : dark ? "#131629" : home ? "#f8f1e2" : "#fcf6e9";
  Native.systemBars({ top: sky ? "#12152d" : page, bottom: page, darkTop: dark || sky, darkBottom: dark }).catch(() => {});
}

/** While something covers the page the bars match it. The camera and glasses view are black. */
export function coverSystemBars(on) {
  covered = on === true ? { colour: "#000000", dark: true } : on;
  paintSystemBars(latest);
}
