// Arabic OCR that runs on the device. The photo is never uploaded.
let ready;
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

/** Reads a photo file, or one `area` of a playing camera video. */
export async function readArabic(source, area) {
  const image = area
    ? await createImageBitmap(source, area.x, area.y, area.width, area.height)
    : await createImageBitmap(source);
  const scale = Math.min(1, 2200 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  context.filter = "grayscale(1) contrast(1.3)";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const worker = await engine();
  return (await worker.recognize(canvas)).data.text;
}

export async function closeOcr() {
  const worker = ready;
  ready = null;
  await (await worker?.catch(() => null))?.terminate();
}
