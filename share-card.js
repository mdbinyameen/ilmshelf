import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

// Chinese and Japanese have no spaces between words.
const unspaced = /[\u3040-\u30ff\u4e00-\u9fff]/;
const wordsOf = (text) => unspaced.test(text) ? Array.from(new Intl.Segmenter("ja", { granularity: "word" }).segment(text.trim()), ({ segment }) => segment)
  .reduce((list, word) => (list.length && /^[\p{P}\s]+$/u.test(word) ? list[list.length - 1] += word : list.push(word), list), []) : text.trim().split(/\s+/);
function wrap(ctx, text, width) {
  const lines = [];
  let line = "";
  const space = unspaced.test(text) ? "" : " ";
  for (const word of wordsOf(text)) {
    const candidate = line ? line + space + word : word;
    if (line && ctx.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

const literata = '"Literata Variable", serif', figtree = '"Figtree Variable", sans-serif';
const looks = {
  title: { size: 60, line: 1.3, weight: 600, family: literata },
  ar: { size: 86, line: 1.75, weight: 400, family: "Amiri, serif", rtl: true },
  ur: { size: 54, line: 1.95, weight: 400, family: "Amiri, serif", rtl: true },
  en: { size: 46, line: 1.45, weight: 400, family: literata },
};
// A translation in another language looks like English, with the letters of the device.
const lookOf = (lang) => looks[lang] ?? { ...looks.en, rtl: lang === "fa" };
const WIDTH = 1080, INNER = 860, GAP = 44;

/** Draws a card like the ones in the app. `parts` are { text, lang }, where lang is a key of `looks`. */
async function draw({ label, parts, source, credit, scene }) {
  const art = scene ? Object.assign(new Image(), { src: "/scenes/" + scene + ".webp" }) : null;
  await Promise.all([
    ...parts.map(({ text, lang }) => document.fonts.load(`${lookOf(lang).weight} 48px ${lookOf(lang).family}`, text)),
    document.fonts.load("600 32px " + figtree, "IlmShelf"),
    art?.decode(),
  ]);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image rendering unavailable.");
  const font = ({ weight, size, family }, scale = 1) => { ctx.font = `${weight} ${size * scale}px ${family}`; };
  const small = { weight: 600, size: 32, family: figtree }, tiny = { weight: 400, size: 25, family: figtree };
  font(small);
  const sources = wrap(ctx, source || "", INNER);
  font(tiny);
  const credits = wrap(ctx, credit || "", INNER);
  const top = art ? 420 : 0, foot = sources.length * 44 + credits.length * 36 + 150;

  // Smaller letters first, then a taller picture, so that a long ayah stays readable.
  let blocks, height;
  for (let scale = 1; ; scale -= 0.05) {
    blocks = parts.map(({ text, lang }) => {
      const look = lookOf(lang);
      font(look, scale);
      const lines = wrap(ctx, text, INNER);
      return { look, scale, lines, step: look.size * scale * look.line };
    });
    height = top + 190 + blocks.reduce((sum, { lines, step }) => sum + lines.length * step + GAP, 0) + foot;
    if (height <= 1620 || scale < 0.55) break;
  }
  if (height > 5000) throw new Error("This is too long for a picture.");
  canvas.width = WIDTH;
  canvas.height = Math.max(1080, Math.ceil(height));
  const center = WIDTH / 2;
  ctx.fillStyle = "#fcf6e9";
  ctx.fillRect(0, 0, WIDTH, canvas.height);
  if (art) {
    const zoom = Math.max(WIDTH / art.naturalWidth, top / art.naturalHeight), w = WIDTH / zoom, h = top / zoom;
    ctx.drawImage(art, (art.naturalWidth - w) / 2, (art.naturalHeight - h) / 2, w, h, 0, 0, WIDTH, top);
  } else {
    ctx.strokeStyle = "#c9d8ce";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(36, 36, WIDTH - 72, canvas.height - 72, 44);
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const write = (text, y, colour) => { ctx.fillStyle = colour; ctx.fillText(text, center, y); };
  font(small);
  write(label, top + 108, "#966624");
  let y = top + 180 + (canvas.height - height) / 2;
  for (const { look, scale, lines, step } of blocks) {
    font(look, scale);
    ctx.direction = look.rtl ? "rtl" : "ltr";
    for (const line of lines) { write(line, y + step / 2, "#123d3d"); y += step; }
    y += GAP;
  }
  ctx.direction = "ltr";
  y = canvas.height - foot + 24;
  font(small);
  for (const line of sources) { write(line, y, "#116655"); y += 44; }
  font(tiny);
  for (const line of credits) { write(line, y, "#546965"); y += 36; }
  font(small);
  write("IlmShelf", canvas.height - 82, "#966624");
  return canvas;
}

/** Sends a card as a picture. `id` names the file. */
export async function shareCard(card) {
  const canvas = await draw(card);
  // Not toBlob: browsers hold it back for seconds while the page is animating.
  const png = canvas.toDataURL("image/png").split(",")[1];
  const filename = "ilmshelf-" + card.id.replace(/[^\w-]+/g, "-") + ".png";
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      path: "ayah-cards/" + filename,
      directory: Directory.Cache,
      data: png,
      recursive: true,
    });
    await Share.share({ title: card.label, files: [uri] });
    return "shared";
  }

  const file = new File([Uint8Array.from(atob(png), (char) => char.charCodeAt(0))], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: card.label });
      return "shared";
    } catch (error) {
      if (error.name === "AbortError") throw error;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
