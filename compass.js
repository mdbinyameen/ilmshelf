const between = (angle, from) => ((angle - from + 540) % 360) - 180;

/** Turns jumpy compass readings into a needle that follows the phone and ignores single jumps. */
export function createNeedle() {
  let at, jump;
  return (angle) => {
    if (at === undefined) return (at = angle);
    const off = between(angle, at), size = Math.abs(off);
    // Metal nearby can throw one reading far away. A real turn is confirmed by the next reading.
    if (size > 45 && (jump === undefined || Math.abs(between(angle, jump)) > 30)) {
      jump = angle;
      return at;
    }
    jump = undefined;
    at = (at + off * (size < 3 ? 0.06 : size < 15 ? 0.15 : 0.35) + 360) % 360;
    return at;
  };
}

/** "facing", "right" or "left". The last answer is kept near a limit, so the words do not flicker. */
export function direction(turn, before) {
  const size = Math.abs(turn);
  if (size <= (before === "facing" ? 9 : 5)) return "facing";
  if (size > 160 && (before === "left" || before === "right")) return before;
  return turn > 0 ? "right" : "left";
}
