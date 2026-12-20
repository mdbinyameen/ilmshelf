export const active = localStorage.getItem("activeProfile") || "default";
export const scoped = (k) => (active === "default" ? k : active + "." + k);
export const profiles = () =>
  JSON.parse(localStorage.getItem("profiles")) || { default: "Me" };
