import { readStorage } from "./app-storage.js";
import { readPreference } from "./preferences.js";

export const profiles = () => readPreference("profiles", { default: "Me" }, (value) =>
  value && typeof value === "object" && !Array.isArray(value) &&
  typeof value.default === "string" &&
  Object.values(value).every((name) => typeof name === "string" && name.trim()),
);
export let active = "default";
export function initializeActiveProfile() {
  try {
    const id = readStorage("activeProfile");
    active = id && Object.hasOwn(profiles(), id) ? id : "default";
  } catch {
    active = "default";
  }
}
export const scoped = (key) => active === "default" ? key : active + "." + key;
