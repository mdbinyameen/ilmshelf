import { applyLensWindow } from "./features/quran-ai/settings.js";
import { Capacitor, registerPlugin } from "@capacitor/core";

const XRBridge = registerPlugin("XRBridge");

/** Turns on the glass theme when the Android app runs on an XR device. */
export async function initializeXR() {
  let native = null;
  if (Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("XRBridge")) {
    try {
      native = await XRBridge.getEnvironment();
    } catch {
      native = null;
    }
  }

  // Phones and tablets are large displays too, so only the XR system features count.
  const xr = Boolean(native?.spatial || native?.openxr);
  document.documentElement.dataset.xr = xr ? "true" : "false";
  applyLensWindow();
}
