import { applyLensWindow } from "./features/quran-ai/settings.js";
import { Capacitor, registerPlugin } from "@capacitor/core";

const XRBridge = registerPlugin("XRBridge");

/** "quest" or "vision" in those headsets, otherwise "". Known before the first page is drawn. */
export const headset = () => document.documentElement.dataset.headset ?? "";

/** Finds out whether the app runs in a headset, and turns on the glass theme where windows are see-through. */
export async function initializeXR() {
  let native = null;
  if (Capacitor.isPluginAvailable("XRBridge")) {
    try {
      native = await XRBridge.getEnvironment();
    } catch {
      native = null;
    }
  }

  // Phones and tablets are large displays too, so only the XR system features count.
  const kind = native?.quest ? "quest" : native?.vision ? "vision" : "";
  // Quest windows are solid, so they keep the wide layout of an unfolded phone.
  const xr = kind === "vision" || (!kind && Boolean(native?.spatial || native?.openxr));
  if (kind) document.documentElement.dataset.headset = kind;
  document.documentElement.dataset.xr = xr ? "true" : "false";
  applyLensWindow();
}
