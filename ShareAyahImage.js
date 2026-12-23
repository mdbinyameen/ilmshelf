import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

function wrap(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const candidate = line ? line + " " + word : word;
    if (line && ctx.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

export async function ayahImage({ arabic, meaning, reference }) {
  if (!arabic || !meaning || !reference) throw new Error("Ayah not available.");
  await Promise.all([
    document.fonts.load('80px Amiri', arabic),
    document.fonts.load('48px "Source Serif 4"', meaning),
    document.fonts.load('32px "DM Sans"', "IlmShelf"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image rendering unavailable.");
  const center = canvas.width / 2;
  const paper = ctx.createLinearGradient(0, 0, 1080, 1920);
  paper.addColorStop(0, "#102d32");
  paper.addColorStop(1, "#254741");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#d4a777";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(44, 44, 992, 1832, 40);
  ctx.stroke();
  ctx.strokeStyle = "#d4a77757";
  ctx.beginPath();
  ctx.roundRect(61, 61, 958, 1798, 28);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e6b584";
  ctx.font = '36px "DM Sans", sans-serif';
  ctx.fillText("IlmShelf", center, 172);
  ctx.fillStyle = "#f6e8d4";
  ctx.fillText(reference, center, 239, 830);

  let arabicSize = 104;
  let meaningSize = 55;
  let arLines;
  let enLines;
  let height;
  for (;;) {
    ctx.direction = "rtl";
    ctx.font = arabicSize + "px Amiri, serif";
    arLines = wrap(ctx, arabic, 824);
    ctx.direction = "ltr";
    ctx.font = meaningSize + 'px "Source Serif 4", serif';
    enLines = wrap(ctx, meaning, 824);
    height = arLines.length * arabicSize * 1.45 + enLines.length * meaningSize * 1.42 + 94;
    if (height <= 1280) break;
    if (arabicSize <= 26 || meaningSize <= 22) throw new Error("This ayah could not fit on the image.");
    arabicSize -= 4;
    meaningSize -= 2;
  }

  let y = 316 + (1280 - height) / 2;
  ctx.direction = "rtl";
  ctx.fillStyle = "#fff5e2";
  ctx.font = arabicSize + "px Amiri, serif";
  const arabicLineHeight = arabicSize * 1.45;
  for (const line of arLines) {
    ctx.fillText(line, center, y + arabicLineHeight / 2);
    y += arabicLineHeight;
  }
  ctx.fillStyle = "#e6b584";
  ctx.fillRect(center - 38, y + 45, 76, 2);
  y += 94;

  ctx.direction = "ltr";
  ctx.fillStyle = "#fff5e2";
  ctx.font = meaningSize + 'px "Source Serif 4", serif';
  const meaningLineHeight = meaningSize * 1.42;
  for (const line of enLines) {
    ctx.fillText(line, center, y + meaningLineHeight / 2);
    y += meaningLineHeight;
  }
  ctx.fillStyle = "#e6b584";
  ctx.font = '30px "DM Sans", sans-serif';
  ctx.fillText("English meaning · QuranEnc Rowwad v1.0.22", center, 1739);

  return canvas;
}

export async function shareAyahImage(verse) {
  const canvas = await ayahImage(verse);
  const filename = "ilmshelf-ayah-" + verse.id.replace(":", "-") + ".png";
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({
      path: "ayah-cards/" + filename,
      directory: Directory.Cache,
      data: canvas.toDataURL("image/png").split(",")[1],
      recursive: true,
    });
    await Share.share({ title: verse.reference, files: [uri] });
    return "shared";
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create the image.");
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: verse.reference });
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
