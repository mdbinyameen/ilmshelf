// Arabic OCR that runs on the device. The photo is never uploaded.
let ready;
function engine() {
  ready ??= import("tesseract.js").then(({ createWorker, OEM }) =>
    createWorker("ara", OEM.LSTM_ONLY, {
      workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr",
      gzip: false, workerBlobURL: false, cacheMethod: "none",
    })).catch((error) => { ready = null; throw error; });
  return ready;
}

export async function readArabic(file) {
  const image = await createImageBitmap(file);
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
