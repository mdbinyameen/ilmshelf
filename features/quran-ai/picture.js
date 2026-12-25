// Makes a dark, grainy or shadowed picture of a page easier to read.

/** Average brightness from 0 to 255, from every 16th pixel of RGBA data. */
export function brightness(data) {
  let sum = 0, count = 0;
  for (let i = 0; i < data.length; i += 64) { sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11; count++; }
  return count ? sum / count : 0;
}

/** Average of the square around each pixel. The cost does not depend on the size of the square. */
function blurred(gray, width, height, radius) {
  const sums = new Float64Array((width + 1) * (height + 1)), out = new Float32Array(gray.length);
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x];
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
    }
  }
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius) * (width + 1), low = Math.min(height, y + radius + 1), bottom = low * (width + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius), right = Math.min(width, x + radius + 1);
      out[y * width + x] = (sums[bottom + right] - sums[bottom + left] - sums[top + right] + sums[top + left])
        / ((low - Math.max(0, y - radius)) * (right - left));
    }
  }
  return out;
}

/**
 * Ways to look at the same page. Each one reads some lines that the others miss, so the camera takes turns.
 * With `letter`, each block of writing is read by itself with letters of that height in pixels.
 */
export const looks = [
  { smooth: 1, scale: 0.75, letter: 28 }, { smooth: 0, scale: 1, letter: 42 },
  { smooth: 1, scale: 0.75 }, { smooth: 0, scale: 1 }, { smooth: 2, scale: 1 }, { smooth: 3, scale: 1 },
];

/** Changes RGBA data in place: even light, less grain, and dark ink on a white page. `smooth` is the grain filter in pixels. */
export function cleanPage(data, width, height, smooth = 1) {
  let gray = new Float32Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
  if (smooth) gray = blurred(blurred(gray, width, height, smooth), width, height, smooth);
  // Comparing each point with the paper around it removes shadows and darkness together.
  const paper = blurred(gray, width, height, Math.max(8, Math.round(Math.min(width, height) / 8)));
  const counts = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = Math.min(255, (gray[i] / Math.max(1, paper[i])) * 170);
    counts[gray[i] | 0]++;
  }
  const level = (part) => { let left = gray.length * part, at = 0; while (at < 255 && (left -= counts[at]) > 0) at++; return at; };
  // Light letters on a dark page, as on a screen at night, are turned into ink on paper.
  if (level(0.97) - level(0.5) > 2 * (level(0.5) - level(0.03)) + 12) {
    counts.fill(0);
    for (let i = 0; i < gray.length; i++) {
      gray[i] = Math.max(0, Math.min(255, 340 - gray[i]));
      counts[gray[i] | 0]++;
    }
  }
  // Ink only makes points darker, so the spread above the middle is grain. Everything within the grain is paper.
  const middle = level(0.5), grain = level(0.84) - middle;
  const page = Math.max(24, middle - 4 - grain * 2.2), ink = Math.min(page - 12, level(0.01));
  for (let i = 0; i < gray.length; i++) {
    const value = Math.max(0, Math.min(255, ((gray[i] - ink) / (page - ink)) * 255));
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = value;
  }
}
