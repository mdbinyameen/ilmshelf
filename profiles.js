import { readPreference } from "./preferences.js";

export const profiles = () => readPreference("profiles", { default: "Me" }, (value) =>
  value && typeof value === "object" && !Array.isArray(value) &&
  typeof value.default === "string" &&
  Object.values(value).every((name) => typeof name === "string" && name.trim()),
);
const activeId = (() => {
  try { return localStorage.getItem("activeProfile"); } catch { return null; }
})();
export const active = Object.hasOwn(profiles(), activeId) ? activeId : "default";
export const scoped = (key) => active === "default" ? key : active + "." + key;
