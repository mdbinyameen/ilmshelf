// Arabic OCR that runs on the device. The photo is never uploaded.
import { findWriting } from "./layout.js";
import { brightness, cleanPage, looks } from "./picture.js";

// Each reader needs about 60 MB and one fast core. Several read different lines at the same time.
const cores = globalThis.navigator?.hardwareConcurrency || 2;
const readers = (globalThis.navigator?.deviceMemory ?? 8) < 4 || cores < 4 ? 1 : cores < 8 ? 2 : 3;
let pool = [];
async function open() {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const worker = await createWorker("ara", OEM.LSTM_ONLY, {
    workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr",
    gzip: false, workerBlobURL: false, cacheMethod: "none",
  });
  // One block of lines. Automatic layout finds nothing in most close-ups of a page.
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
  return worker;
}

/** The text of one picture and the box of each line, from the reader with the shortest queue. */
function recognize(canvas) {
  while (pool.length < readers) pool.push({ worker: open(), waiting: 0, last: null });
  const mine = pool, reader = mine.reduce((a, b) => (b.waiting < a.waiting ? b : a));
  reader.waiting++;
  reader.last = reader.worker.then((worker) => {
    if (mine !== pool) throw new Error("Reading was stopped.");
    return worker.recognize(canvas, {}, { text: true, blocks: true });
  }).then(({ data }) => ({ text: data.text, boxes: (data.blocks || []).flatMap((block) => block.paragraphs.flatMap(({ lines }) => lines)).filter(({ text }) => text.trim()).map(({ bbox }) => bbox) })).catch((error) => {
    if (mine === pool) reader.worker.catch(() => { pool = []; }); // An engine that did not open is tried again.
    throw error;
  }).finally(() => { reader.waiting--; });
  return reader.last;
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
export const warmOcr = () => {
  const { canvas } = paper(40, 40);
  for (let i = 0; i < readers; i++) recognize(canvas).catch(() => {});
};

/** Cuts a page into parts of a few lines, between the lines, so the first answer comes soon. The middle comes first. */
function bands(canvas, letter) {
  const { width, height } = canvas, step = letter * 15;
  if (height < step * 1.6) return [{ part: canvas, row: 0, top: 0 }];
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
    return { part, row, top: cuts[row] - 20 };
  }).sort((a, b) => Math.abs(a.row - (count - 1) / 2) - Math.abs(b.row - (count - 1) / 2));
}

/**
 * Gives one text for each page or block in a picture. `turn` picks how it is cleaned. `onPart` gets the texts so far.
 * `spots` tells for each line of a text how far down the picture it is, how high it is, and how far along the line the middle of the picture is.
 */
export async function readArabic(source, turn = 0, onPart = null) {
  const image = await createImageBitmap(source);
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
        parts.push({ canvas: cleaned(image, part, scale, look.smooth, true), area: part, scale });
      }
    }
    if (!parts.length) {
      const scale = Math.min(1, 2200 / Math.max(image.width, image.height)) * look.scale;
      parts.push({ canvas: cleaned(image, whole, scale, look.smooth, false), area: whole, scale });
    }
    const texts = [], spots = [];
    await Promise.all(parts.map(async ({ canvas, area, scale }, at) => {
      const pieces = look.letter ? bands(canvas, look.letter) : [{ part: canvas, row: 0, top: 0 }], lines = [], places = [];
      // The cleaned picture has a border of 20.
      const middle = (image.width / 2 - area.x) * scale + 20;
      await Promise.all(pieces.map(async ({ part: piece, row, top }) => {
        const { text, boxes } = await recognize(piece);
        lines[row] = text.split("\n").filter((line) => line.trim()).join("\n");
        places[row] = lines[row] && lines[row].split("\n").map((_, i, all) => boxes.length === all.length ? {
          down: (((boxes[i].y0 + boxes[i].y1) / 2 + top - 20) / scale + area.y) / image.height,
          high: (boxes[i].y1 - boxes[i].y0) / scale / image.height,
          along: Math.min(1, Math.max(0, (boxes[i].x1 - middle) / (boxes[i].x1 - boxes[i].x0))),
        } : null);
        texts[at] = lines.filter(Boolean).join("\n");
        spots[at] = places.filter(Boolean).flat();
        const read = texts.map((text, i) => i).filter((i) => texts[i]);
        onPart?.(read.map((i) => texts[i]), read.map((i) => spots[i]));
      }));
    }));
    return { texts, spots, light };
  } finally {
    image.close();
  }
}

/** How sharp the middle of a camera picture is. A shaking hand smears it. */
function sharpness(video, area, small) {
  const size = 240;
  small.context.drawImage(video, area.x + area.width / 2 - size, area.y + area.height / 2 - size, size * 2, size * 2, 0, 0, size, size);
  const { data } = small.context.getImageData(0, 0, size, size);
  let sum = 0;
  for (let i = 0; i < data.length - size * 4 - 4; i += 8) sum += (data[i] - data[i + 4]) ** 2 + (data[i] - data[i + size * 4]) ** 2;
  return sum;
}

/** The sharpest of a few camera pictures, taken within a quarter of a second. */
export async function sharpest(video, area) {
  const small = paper(240, 240);
  let image = null, best = -1;
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise((resolve) => setTimeout(resolve, 70));
    const sharp = sharpness(video, area, small);
    if (sharp <= best) continue;
    best = sharp;
    image?.close();
    image = await createImageBitmap(video, area.x, area.y, area.width, area.height);
  }
  return image;
}

export async function closeOcr() {
  const old = pool;
  pool = [];
  // Closing the engine in the middle of a picture makes it fail outside our reach.
  await Promise.all(old.map(async ({ worker, last }) => {
    const engine = await worker.catch(() => null);
    await last?.catch(() => null);
    await engine?.terminate();
  }));
}
