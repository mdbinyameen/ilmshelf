// Finds the blocks of writing in a picture, so two facing pages, a frame or a desk are not read as one line.

/** Groups touching points. Returns the group of each point and the box of each group. */
function groups(mask, width, height) {
  const label = new Int32Array(mask.length), boxes = [null], stack = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    const id = boxes.length, box = { left: width, right: 0, top: height, bottom: 0, size: 0 };
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const at = stack.pop(), x = at % width, y = (at - x) / width;
      box.size++;
      if (x < box.left) box.left = x;
      if (x > box.right) box.right = x;
      if (y < box.top) box.top = y;
      if (y > box.bottom) box.bottom = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, next = ny * width + nx;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || !mask[next] || label[next]) continue;
        label[next] = id;
        stack.push(next);
      }
    }
    boxes.push(box);
  }
  return { label, boxes };
}

/** The slope of the lines of writing in degrees. Level lines leave the clearest gaps between them. */
function slope(ink, width, box) {
  const points = [];
  for (let y = box.y; y < box.y + box.height; y++) for (let x = box.x; x < box.x + box.width; x++) if (ink[y * width + x]) points.push(x - box.x, y - box.y);
  const step = Math.max(1, Math.floor(points.length / 2 / 6000)) * 2;
  let best = 0, most = 0;
  for (let degrees = -14; degrees <= 14; degrees += 0.5) {
    const tangent = Math.tan((degrees * Math.PI) / 180), rows = new Map();
    for (let i = 0; i < points.length; i += step) {
      const row = Math.round((points[i + 1] - points[i] * tangent) / 2);
      rows.set(row, (rows.get(row) || 0) + 1);
    }
    let sum = 0;
    for (const count of rows.values()) sum += count * count;
    if (sum > most * (degrees ? 1.0 : 0.97)) { most = sum; best = degrees; }
  }
  return best;
}

/**
 * Takes a cleaned page as RGBA data, erases frames and ruling lines in place, and
 * returns the blocks of writing, the one with the most writing first.
 */
export function findWriting(data, width, height) {
  const ink = new Uint8Array(width * height);
  for (let i = 0; i < ink.length; i++) ink[i] = data[i * 4] < 140 ? 1 : 0;
  const { label, boxes } = groups(ink, width, height);
  const keep = boxes.map((box) => {
    if (!box) return false;
    const w = box.right - box.left + 1, h = box.bottom - box.top + 1, filled = box.size / (w * h);
    const line = w > width * 0.08 && w > h * 12 || h > height * 0.08 && h > w * 12
      || w > width * 0.2 && box.size < w * 5 // a thin line that bends with the page
      || h > height * 0.5 && w < height * 0.15; // the ornament beside a few lines
    const frame = (w > width * 0.2 || h > height * 0.2) && filled < 0.16 || w > width * 0.6 && h > height * 0.6;
    const dark = w > width * 0.12 && h > height * 0.08 && filled > 0.5;
    return !line && !frame && !dark;
  });
  for (let i = 0; i < ink.length; i++) if (ink[i] && !keep[label[i]]) {
    ink[i] = 0;
    // The soft edge of a line goes with it.
    const x = i % width;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const at = i + dy * width + dx;
      if (x + dx < 0 || x + dx >= width || at < 0 || at >= ink.length || ink[at] && keep[label[at]]) continue;
      data[at * 4] = data[at * 4 + 1] = data[at * 4 + 2] = 255;
    }
  }
  // Letters set the distance that separates one block from the next.
  const letters = boxes.filter((box, id) => keep[id] && box.size > 40).map((box) => box.bottom - box.top + 1).sort((a, b) => a - b);
  if (letters.length < 6) return [];
  const letter = letters[Math.floor(letters.length * 0.8)], cell = Math.max(6, Math.round(letter * 0.6));
  const columns = Math.ceil(width / cell), rows = Math.ceil(height / cell);
  const near = new Uint8Array(columns * rows), filled = new Uint32Array(columns * rows);
  for (let i = 0; i < ink.length; i++) if (ink[i]) filled[Math.floor(Math.floor(i / width) / cell) * columns + Math.floor((i % width) / cell)]++;
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    if (filled[y * columns + x] < cell * cell * 0.04) continue;
for (let dy = -1; dy <= 1; dy++) if (y + dy >= 0 && y + dy < rows) near[(y + dy) * columns + x] = 1;
  }
  const blocks = groups(near, columns, rows);
  const found = blocks.boxes.map((box, id) => {
    if (!box) return null;
    let size = 0;
    for (let i = 0; i < near.length; i++) if (blocks.label[i] === id) size += filled[i];
    return { ...box, size };
  }).filter((box) => box && box.right - box.left > 1).sort((a, b) => a.top - b.top);
  // Widely spaced lines are apart at first. Those of one column stand below each other and are about as wide.
  const joined = [];
  for (const box of found) {
    const above = joined.find((other) => {
      const shared = Math.min(other.right, box.right) - Math.max(other.left, box.left) + 1;
      return box.top - other.bottom <= 5 && shared > 0.7 * (Math.max(other.right, box.right) - Math.min(other.left, box.left) + 1);
    });
    if (!above) joined.push(box);
    else Object.assign(above, { left: Math.min(above.left, box.left), right: Math.max(above.right, box.right), bottom: Math.max(above.bottom, box.bottom), size: above.size + box.size });
  }
  return joined.map((box) => {
    const left = Math.max(0, (box.left - 1) * cell), top = Math.max(0, box.top * cell);
    return { x: left, y: top, width: Math.min(width, (box.right + 2) * cell) - left, height: Math.min(height, (box.bottom + 1) * cell) - top, size: box.size, letter };
  }).filter((box) => box.width > cell * 4).sort((a, b) => b.size - a.size).slice(0, 8)
    .map((box) => ({ ...box, slope: slope(ink, width, box) }));
}
