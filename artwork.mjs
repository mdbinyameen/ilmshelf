import sharp from "sharp";
import fs from "node:fs";
let seed = 71;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const svg = (w, h, s) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${s}</svg>`,
  );
const path = (d, c) => `<path d="${d}" fill="${c}"/>`;
const rect = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const circle = (x, y, r, c) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const group = (x, y, s, art) =>
  `<g transform="translate(${x},${y}) scale(${s})">${art}</g>`;
const star = path(
  "M0 -12 Q1 -1 10 0 Q1 1 0 12 Q-1 1 -10 0 Q-1 -1 0 -12",
  "#ffe2a1",
);
const ink = "#082f38",
  gold = "#ffda92";
const arch = (x, y, w, h, c) =>
  group(
    x,
    y,
    1,
    path(`M0 0v-${h}q0 -5 ${w / 2} -9q${w / 2} 4 ${w / 2} 9v${h}Z`, c),
  );
function tower(x, y, s, c) {
  return group(
    x,
    y,
    s,
    path("M-9 0L-6 -170H6L9 0Z M-7 -169L0 -220L7 -169Z", c) +
      repeat(3, (i) =>
        group(
          0,
          -90 - i * 36,
          1,
          path("M-13 0H13L7 9H-7Z", c) +
            rect(-12, -5, 24, 4, c) +
            repeat(5, (j) => rect(j * 5 - 11, -6, 1, 7, c)) +
            rect(-2, -21, 3, 9, gold),
        ),
      ) +
      circle(0, -219, 2, gold) +
      rect(-0.8, -231, 1.6, 12, c),
  );
}
function dome(x, y, s, c) {
  return group(
    x,
    y,
    s,
    rect(-62, -40, 124, 42, c) +
      rect(-53, -58, 106, 23, c) +
      path("M-57 -57 C-59 -102 -12 -108 0 -122 C12 -108 59 -102 57 -57Z", c) +
      rect(-58, -59, 116, 4, c) +
      rect(-1, -137, 2, 19, c) +
      circle(0, -126, 3, c) +
      path("M-4 -143A6 6 0 1 0 5 -143A5 5 0 1 1 -4 -143", c) +
      repeat(9, (i) => arch(i * 11 - 46, -42, 4, 3, i % 3 ? gold : "#936e4b")) +
      repeat(7, (i) => arch(i * 17 - 56, -4, 9, 15, i % 3 ? "#725c45" : gold)),
  );
}
const mosque =
  tower(532, 551, 1.12, ink) +
  tower(864, 551, 1.38, ink) +
  tower(788, 551, 0.94, "#254851") +
  dome(690, 522, 1.43, ink) +
  dome(604, 538, 0.88, ink) +
  dome(758, 538, 0.88, ink) +
  dome(682, 540, 0.83, ink) +
  dome(818, 549, 0.49, ink) +
  dome(553, 549, 0.48, ink) +
  rect(488, 525, 425, 29, ink) +
  repeat(26, (i) =>
    arch(499 + i * 15.5, 546, 8, 8, i % 5 ? "#e9ad68" : "#865742"),
  );
const grad = (name, colors) =>
  `<linearGradient id="${name}" x2="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
let land = repeat(4, (j) => {
  let y = 392 + j * 44;
  return path(
    "M-5 560 " +
      repeat(
        202,
        (i) =>
          `L${i * 5 - 4} ${y + 45 * Math.sin(i / 48) + 14 * Math.sin(i / 8 + j) + 8 * Math.sin(i / 3) + rand() * 9}`,
      ) +
      "V560Z",
    ["#c48c79", "#997777", "#606473", "#365360"][j],
  );
});
land +=
  repeat(95, (i) => {
    let x = i * 11,
      y = 547 - rand() * 35,
      c = "#254851";
    return (
      rect(x, y, 16, 60, c) +
      rect(x + 6, y + 7, 3, 4, gold) +
      (i % 9 === 0 ? dome(x, y + 4, 0.22, c) : "")
    );
  }) +
  tower(163, 550, 0.56, "#254851") +
  tower(266, 551, 0.42, "#254851") +
  mosque +
  rect(0, 549, 1000, 12, ink);
const scene =
  `<defs>${grad("sky", ["#092e42", "#23536a", "#94818a", "#faab74", "#ffe196"])}${grad("lake", ["#cb9474", "#346072", "#0a3544"])}<radialGradient id="sun"><stop stop-color="#fff8ad"/><stop offset="1" stop-color="#ffbc69" stop-opacity="0"/></radialGradient></defs>` +
  rect(0, 0, 1000, 560, "url(#sky)") +
  circle(380, 409, 302, "url(#sun)") +
  circle(380, 409, 68, "#fff1ba") +
  repeat(145, () =>
    circle(rand() * 1000, rand() * 300, rand() * 1.65, "#ffffffaa"),
  ) +
  repeat(10, () => group(rand() * 1000, rand() * 290, rand() * 0.5, star)) +
  repeat(53, () => {
    let x = rand() * 1120 - 120,
      y = 220 + rand() * 209;
    return path(`M${x} ${y}q50 -2 75 -5t50 2l80 2Z`, "#ffd6ab30");
  }) +
  land +
  rect(0, 560, 1000, 200, "url(#lake)") +
  '<g opacity=".55" transform="translate(0 1008) scale(1 -.8)">' +
  land +
  "</g>" +
  repeat(1100, () => {
    let x = rand() * 1000,
      y = rand() * 200;
    return rect(
      x,
      560 + y,
      rand() * 48 + 2,
      rand() * 3,
      Math.abs(x - 375) < rand() * 110
        ? "#ffdf92aa"
        : rand() < 0.5
          ? "#ffffff18"
          : "#06334b55",
    );
  }) +
  repeat(9, (i) =>
    group(
      100 + i * 42,
      275 + Math.sin(i) * 30 + rand() * 32,
      0.55 + rand() * 0.7,
      path("M-20 -5Q-5 -5 0 1Q7 -9 20 -10Q6 -5 1 6Z", ink),
    ),
  ) +
  repeat(2, (j) =>
    repeat(32, () => {
      let x = rand() * 185,
        h = (185 - x) * rand() + 30;
      return group(
        j ? 1000 - x : x,
        586 + x * 0.72,
        h / 100,
        path(
          "M-25 225L-12 -35Q-11 -62 0 -100Q12 -48 12 -32L25 225Z",
          "#052933",
        ),
      );
    }),
  );
let { data, info } = await sharp(svg(1000, 760, scene))
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 3) {
  let v = rand() * 14 - 7;
  for (let k = i; k < i + 3; k++)
    data[k] = Math.max(0, Math.min(255, data[k] + v));
}
await sharp(data, { raw: info })
  .webp({ quality: 92 })
  .toFile("public/dusk.webp");
const emblem =
  path("M68 12A41 41 0 1 0 90 65A35 35 0 0 1 68 12", gold) +
  group(69, 36, 1.4, star);
fs.writeFileSync("public/mark.svg", svg(100, 100, emblem));
const make = (size, scale, file, bg = ink) =>
  sharp(
    svg(
      100,
      100,
      rect(0, 0, 100, 100, bg) +
        group(50 - 50 * scale, 50 - 50 * scale, scale, emblem),
    ),
    { density: 2000 },
  )
    .resize(size)
    .png()
    .toFile(file);
let ios = "ios/App/App/Assets.xcassets/",
  res = "android/app/src/main/res/";
await make(1024, 0.76, ios + "AppIcon.appiconset/AppIcon-512@2x.png");
for (let f of fs.readdirSync(ios + "Splash.imageset"))
  if (f.endsWith("png")) await make(2732, 0.11, ios + "Splash.imageset/" + f);
for (let d of fs.readdirSync(res)) {
  if (d.startsWith("mipmap-") && !d.includes("anydpi")) {
    let n = [48, 72, 96, 144, 192][
      ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"].indexOf(d.slice(7))
    ];
    for (let name of ["ic_launcher", "ic_launcher_round"])
      await make(n, 0.74, res + d + "/" + name + ".png");
    await make(n * 2.25, 0.5, res + d + "/ic_launcher_foreground.png", "none");
  }
  if (fs.existsSync(res + d + "/splash.png"))
    await make(1080, 0.18, res + d + "/splash.png");
}
