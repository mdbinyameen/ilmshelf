/** Which drawing suits a connected device, from the name it gives itself. */
export function audioKind(name = "") {
  if (/\bWH-|\bmax\b|headphone|over.?ear|quietcomfort(?!.*(ear|bud))|\bQC ?\d\d|\bstudio\b|\bsolo\b|momentum \d wireless/i.test(name)) return "headphones";
  if (/\bWF-|pixel buds|buds ?(2|plus|live|\+)|jabra|earfun|powerbeats/i.test(name)) return "buds";
  return "stems";
}
export const watchKind = (name = "", apple = false) => (apple ? "apple" : /ultra/i.test(name) ? "cushion" : "round");
export const glassesKind = (name = "") => (/galaxy xr|headset|quest|vision/i.test(name) ? "headset" : "glasses");
