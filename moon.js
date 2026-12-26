const rad = Math.PI / 180;
const sin = (degrees) => Math.sin(degrees * rad), cos = (degrees) => Math.cos(degrees * rad);

/**
 * The moon over a place, worked out on the phone. Low-precision formulae of the Astronomical Almanac, good to about 0.3°.
 * `part` is the age: 0 new, 0.5 full. `across` runs from 0 at moonrise to 1 at moonset. Not for sighting the new moon.
 */
export function moonNow(date, coords) {
  const days = date / 86400000 - 10957.5, t = days / 36525;
  const long = 218.32 + 481267.881 * t + 6.29 * sin(135 + 477198.87 * t) - 1.27 * sin(259.3 - 413335.36 * t)
    + 0.66 * sin(235.7 + 890534.22 * t) + 0.21 * sin(269.9 + 954397.74 * t) - 0.19 * sin(357.5 + 35999.05 * t) - 0.11 * sin(186.5 + 966404.03 * t);
  const lat = 5.13 * sin(93.3 + 483202.02 * t) + 0.28 * sin(228.2 + 960400.89 * t) - 0.28 * sin(318.3 + 6003.15 * t) - 0.17 * sin(217.6 - 407332.21 * t);
  const near = 0.9508 + 0.0518 * cos(135 + 477198.87 * t) + 0.0095 * cos(259.3 - 413335.36 * t) + 0.0078 * cos(235.7 + 890534.22 * t);
  const sun = 280.46 + 36000.77 * t + 1.915 * sin(357.53 + 35999.05 * t) + 0.02 * sin(715.06 + 71998.1 * t);
  const part = (((long - sun) % 360) + 360) % 360 / 360;
  if (!coords) return { part };
  const tilt = 23.439 - 0.013 * t;
  const down = sin(lat) * cos(tilt) + cos(lat) * sin(tilt) * sin(long);
  const right = Math.atan2(cos(lat) * sin(long) * cos(tilt) - sin(lat) * sin(tilt), cos(lat) * cos(long)) / rad;
  const level = Math.sqrt(1 - down * down);
  const turn = (((280.46062 + 360.98564737 * days + coords[1] - right) % 360) + 540) % 360 - 180;
  const height = sin(coords[0]) * down + cos(coords[0]) * level * cos(turn);
  // The edge of the moon, bent by the air and lowered by its nearness.
  const horizon = sin(0.7275 * near - 0.567);
  const half = Math.acos(Math.min(1, Math.max(-1, (horizon - sin(coords[0]) * down) / (cos(coords[0]) * level)))) / rad;
  const up = height > horizon;
  return { part, up, across: up ? Math.min(1, Math.max(0, (turn / half + 1) / 2)) : null };
}

/** Each moonrise and moonset between two times. Some days have only one of them, and near the poles there may be none. */
export function moonTurns(from, to, coords) {
  const up = (time) => moonNow(new Date(time), coords).up, turns = [], step = 600000;
  for (let time = +from; time < +to; time += step) {
    let before = time, after = Math.min(time + step, +to);
    const rise = up(after);
    if (up(before) === rise) continue;
    while (after - before > 1000) {
      const middle = (before + after) / 2;
      if (up(middle) === rise) after = middle; else before = middle;
    }
    turns.push({ rise, time: new Date(after) });
  }
  return turns;
}

/** The lit part: thin beside the new moon, full in the middle. */
export function moonShape(part) {
  const width = Math.abs(cos(360 * part)) * 10;
  const crescent = part < 0.25 || part > 0.75;
  return { path: `M0-10A10 10 0 0 1 0 10A${width.toFixed(2)} 10 0 0 ${crescent ? 0 : 1} 0-10Z`, waning: part > 0.5 };
}
