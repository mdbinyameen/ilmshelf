import { Capacitor, registerPlugin } from "@capacitor/core";

const XRBridge = registerPlugin("XRBridge");

/**
 * Detects Android XR when the app is running in its native shell. The browser
 * fallbacks keep the layout useful in XR emulators and large external displays.
 */
export async function initializeXR() {
  let native = null;
  if (Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("XRBridge")) {
    try {
      native = await XRBridge.getEnvironment();
    } catch {
      native = null;
    }
  }

  const browserLargeDisplay =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(min-width: 900px)").matches ||
      window.matchMedia?.("(min-height: 700px)").matches);
  const spatial = Boolean(native?.spatial || native?.openxr);
  const xr = spatial || (Capacitor.getPlatform() === "android" && browserLargeDisplay && native);
  const root = document.documentElement;
  root.dataset.xr = xr ? "true" : "false";
  root.dataset.xrSpatial = spatial ? "true" : "false";
  if (native?.model) root.dataset.xrModel = native.model;
  return { xr, spatial, native };
}
