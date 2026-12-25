/**
 * The printed area of a page as fractions, from its brightness at a small size.
 * Null when the edges are dark, as in a photo or a page with a border to its rim.
 */
export function printedArea(light, width, height) {
  const sorted = Uint8Array.from(light).sort();
  const paper = sorted[Math.floor(sorted.length * 0.9)], ink = paper - Math.max(28, paper * 0.18);
  const line = (length, at) => { let dark = 0; for (let i = 0; i < length; i++) if (light[at(i)] < ink) dark++; return dark / length; };
  const busy = (part) => part > 0.012;
  const rows = Array.from({ length: height }, (_, y) => busy(line(width, (x) => y * width + x)));
  const columns = Array.from({ length: width }, (_, x) => busy(line(height, (y) => y * width + x)));
  const top = rows.indexOf(true), bottom = rows.lastIndexOf(true), left = columns.indexOf(true), right = columns.lastIndexOf(true);
  if (top < 0 || left < 0) return null;
  const room = 0.018;
  const area = {
    x: Math.max(0, left / width - room), y: Math.max(0, top / height - room),
    right: Math.min(1, (right + 1) / width + room), bottom: Math.min(1, (bottom + 1) / height + room),
  };
  // A nearly empty page, such as a title page, stays whole.
  return (area.right - area.x) * (area.bottom - area.y) < 0.3 ? null : area;
}

/** The same picture without its empty margins. */
export async function trimmed(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const { naturalWidth: w, naturalHeight: h } = image, width = 160, height = Math.round((160 * h) / w);
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  let pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.drawImage(image, 0, 0, width, height);
  const { data } = pen.getImageData(0, 0, width, height);
  const area = printedArea(Uint8Array.from({ length: width * height }, (_, i) => (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10), width, height);
  if (!area) return src;
  const cut = [area.x * w, area.y * h, (area.right - area.x) * w, (area.bottom - area.y) * h].map(Math.round);
  Object.assign(canvas, { width: cut[2], height: cut[3] });
  pen = canvas.getContext("2d");
  pen.drawImage(image, ...cut, 0, 0, cut[2], cut[3]);
  return canvas.toDataURL("image/jpeg", 0.9);
}
