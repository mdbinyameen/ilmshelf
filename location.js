import { Geolocation } from "@capacitor/geolocation";

const problems = {
  "OS-PLUG-GLOC-0003": "Location is not allowed for IlmShelf. Allow it in your phone’s settings, then try again.",
  "OS-PLUG-GLOC-0007": "Location is turned off on this phone. Turn it on, then try again.",
  "OS-PLUG-GLOC-0009": "Location is turned off on this phone. Turn it on, then try again.",
  "OS-PLUG-GLOC-0017": "Location is turned off on this phone. Turn it on, then try again.",
};
export const placeProblem = (error) =>
  problems[error?.code] || "Your location was not found. Try again near a window or outdoors.";

/** Where the phone is, as [latitude, longitude]. Rough mode never uses GPS, so it finds nothing where there is no known Wi-Fi. */
export async function currentPlace() {
  const { coords } = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, maximumAge: 300000, timeout: 30000 });
  return [coords.latitude, coords.longitude].map((x) => +x.toFixed(4));
}
