// Arabic OCR that runs on the device. The photo is never uploaded.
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

/** Reads a photo file, or one `area` of a playing camera video. `turn` picks how the picture is cleaned. */
export async function readArabic(source, area, turn = 0) {
  const image = area
    ? await createImageBitmap(source, area.x, area.y, area.width, area.height)
    : await createImageBitmap(source);
  const look = looks[turn % looks.length];
  const scale = Math.min(1, 2200 / Math.max(image.width, image.height)) * look.scale;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.fillStyle = "#fff"; // Pictures of Quran pages are often transparent.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const picture = context.getImageData(0, 0, canvas.width, canvas.height), light = brightness(picture.data);
  cleanPage(picture.data, canvas.width, canvas.height, look.smooth);
  context.putImageData(picture, 0, 0);
  const opened = engine();
  const worker = await opened;
  if (opened !== ready) throw new Error("Reading was stopped.");
  reading = worker.recognize(canvas);
  return { text: (await reading).data.text, light };
}

export async function closeOcr() {
  const worker = ready;
  ready = null;
  const open = await worker?.catch(() => null);
  // Closing the engine in the middle of a picture makes it fail outside our reach.
  await reading?.catch(() => null);
  await open?.terminate();
}
