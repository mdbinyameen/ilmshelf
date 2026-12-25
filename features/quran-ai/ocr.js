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

/**
 * Reads a photo file, or one `area` of a playing camera video. `turn` picks how the picture is cleaned.
 * Facing pages and other blocks of writing are read one by one, and each gives one text.
 */
export async function readArabic(source, area, turn = 0) {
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
      if (opened !== ready) throw new Error("Reading was stopped.");
      reading = worker.recognize(part);
      texts.push((await reading).data.text);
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
