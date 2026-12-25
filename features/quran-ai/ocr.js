// Arabic OCR that runs on the device. The photo is never uploaded.
import { findWriting } from "./layout.js";
import { brightness, cleanPage, looks } from "./picture.js";

let ready, reading;
function engine() {
  ready ??= import("tesseract.js").then(async ({ createWorker, OEM, PSM }) => {
    const worker = await createWorker("ara", OEM.LSTM_ONLY, {
      workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr",
      gzip: false, workerBlobURL: false, cacheMethod: "none",
    });
    // One block of lines. Automatic layout finds nothing in most close-ups of a page.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    return worker;
  }).catch((error) => { ready = null; throw error; });
  return ready;
}

function paper(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#fff"; // Pictures of Quran pages are often transparent.
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context, all: () => context.getImageData(0, 0, canvas.width, canvas.height) };
}

/** One part of the picture, cleaned by itself, because a dark desk around a page would wash out its letters. */
function cleaned(image, { x, y, width, height, slope = 0 }, scale, smooth, erase) {
  const { canvas, context, all } = paper(width * scale, height * scale);
  // Lines of a page that is held at an angle are made level.
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((-slope * Math.PI) / 180);
  context.drawImage(image, x, y, width, height, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
  context.resetTransform();
  const picture = all();
  cleanPage(picture.data, canvas.width, canvas.height, smooth);
  if (erase) findWriting(picture.data, canvas.width, canvas.height);
  context.putImageData(picture, 0, 0);
  const framed = paper(canvas.width + 40, canvas.height + 40); // Letters at the very edge are missed.
  framed.context.drawImage(canvas, 20, 20);
  return framed.canvas;
}

/** Starts the engine before the first picture, which would otherwise wait for it. */
export const warmOcr = () => { engine().catch(() => {}); };

/** Cuts a page into parts of a few lines, between the lines, so the first answer comes soon. The middle comes first. */
function bands(canvas, letter) {
  const { width, height } = canvas, step = letter * 15;
  if (height < step * 1.6) return [{ part: canvas, row: 0 }];
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height), ink = new Uint32Array(height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x += 2) if (data[(y * width + x) * 4] < 128) ink[y]++;
  const count = Math.round(height / step), cuts = [0];
  for (let i = 1; i < count; i++) {
    const middle = Math.round((i * height) / count), reach = Math.round(letter * 1.6);
    let cut = middle;
    for (let y = middle - reach; y <= middle + reach; y++) if (ink[y] < ink[cut]) cut = y;
    cuts.push(cut);
  }
  cuts.push(height);
  return cuts.slice(1).map((end, row) => {
    const { canvas: part, context } = paper(width, end - cuts[row] + 40);
    context.drawImage(canvas, 0, cuts[row], width, end - cuts[row], 0, 20, width, end - cuts[row]);
    return { part, row };
  }).sort((a, b) => Math.abs(a.row - (count - 1) / 2) - Math.abs(b.row - (count - 1) / 2));
}

/**
 * Reads a photo file, or one `area` of a playing camera video. `turn` picks how the picture is cleaned.
 * Facing pages and other blocks of writing are read one by one, and each gives one text.
 * With `onPart`, each page is read a few lines at a time, and it gets the texts so far.
 */
export async function readArabic(source, area, turn = 0, onPart = null) {
  const image = area
    ? await createImageBitmap(source, area.x, area.y, area.width, area.height)
    : await createImageBitmap(source);
  try {
    const look = looks[turn % looks.length], whole = { x: 0, y: 0, width: image.width, height: image.height };
    const small = Math.min(1, 1200 / Math.max(image.width, image.height));
    const view = paper(image.width * small, image.height * small);
    view.context.drawImage(image, 0, 0, view.canvas.width, view.canvas.height);
    const picture = view.all(), { width, height } = view.canvas, light = brightness(picture.data);
    const parts = [];
    if (look.letter) {
      cleanPage(picture.data, width, height, 0);
      for (const block of findWriting(picture.data, width, height)) {
        if (block.width < width * 0.15 || block.height < height * 0.06 || parts.length === 3) continue;
        const part = { x: block.x / small, y: block.y / small, width: block.width / small, height: block.height / small, slope: block.slope };
        const scale = Math.min(2, look.letter / (block.letter / small), 2200 / Math.max(part.width, part.height));
        parts.push(cleaned(image, part, scale, look.smooth, true));
      }
    }
    if (!parts.length) parts.push(cleaned(image, whole, Math.min(1, 2200 / Math.max(image.width, image.height)) * look.scale, look.smooth, false));
    const opened = engine(), worker = await opened, texts = [];
    for (const part of parts) {
      const pieces = onPart && look.letter ? bands(part, look.letter) : [{ part, row: 0 }], lines = [];
      for (const { part: piece, row } of pieces) {
        if (opened !== ready) throw new Error("Reading was stopped.");
        reading = worker.recognize(piece);
        lines[row] = (await reading).data.text;
        if (pieces.length > 1 || parts.length > 1) onPart?.([...texts, lines.filter(Boolean).join("\n")]);
      }
      texts.push(lines.join("\n"));
    }
    return { texts, light };
  } finally {
    image.close();
  }
}

export async function closeOcr() {
  const worker = ready;
  ready = null;
  const open = await worker?.catch(() => null);
  // Closing the engine in the middle of a picture makes it fail outside our reach.
  await reading?.catch(() => null);
  await open?.terminate();
}
