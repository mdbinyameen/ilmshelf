// Copies the offline Arabic OCR engine from node_modules into the web assets.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const out = (process.env.NIBRAS_PUBLIC_DIR || "public") + "/ocr";
mkdirSync(out, { recursive: true });
copyFileSync("node_modules/tesseract.js/dist/worker.min.js", out + "/worker.min.js");
for (const name of ["tesseract-core-lstm", "tesseract-core-simd-lstm", "tesseract-core-relaxedsimd-lstm"])
  copyFileSync(`node_modules/tesseract.js-core/${name}.wasm.js`, `${out}/${name}.wasm.js`);
// Android's packager unpacks .gz assets, so ship the model uncompressed.
writeFileSync(out + "/ara.traineddata",
  gunzipSync(readFileSync("node_modules/@tesseract.js-data/ara/4.0.0_best_int/ara.traineddata.gz")));
