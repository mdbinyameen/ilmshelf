import { chromium } from "playwright";
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
const root = "library/tafsir/reading/";
const font = (name, filename) =>
  "@font-face{font-family:" +
  name +
  ";src:url(data:font/woff2;base64," +
  fs.readFileSync("node_modules/" + filename).toString("base64") +
  ")}";
const css =
  font("Amiri", "@fontsource/amiri/files/amiri-arabic-400-normal.woff2") +
  font("Literata", "@fontsource-variable/literata/files/literata-latin-wght-normal.woff2") +
  `
@page{size:A4;margin:22mm 21mm 21mm}
body{margin:0;color:#143433;font:12pt/1.46 Literata,Amiri,serif}h1,h2,header{break-after:avoid}h1{font-size:24pt;font-weight:400;margin:0 0 15pt}h2,header{font:600 10pt Arial;color:#8b6128;letter-spacing:1px;margin:18pt 0 8pt}header{border-bottom:1px solid #a88659;padding:0 0 8pt;margin:0 0 12pt}
p{orphans:2;widows:2;margin:5pt 0}p[dir=rtl]{font:17pt/1.75 Amiri,Literata;text-align:right;color:#00594a;margin:9pt 0}
`;
const browser = await chromium.launch();
fs.mkdirSync(".tools/print", { recursive: true });
try {
  const page = await browser.newPage();
  for (let n = 0; n <= 114; n++) {
    const groups = n
      ? JSON.parse(
          gunzipSync(fs.readFileSync("public/tafsir/text/" + n + ".bin")),
        )
      : [{ text: fs.readFileSync("tools/6472.txt", "utf8") }];
    await page.setContent(
      '<meta charset="UTF-8"><style>' + css + "</style><body></body>",
    );
    await page.evaluate(
      async ({ n, groups }) => {
        function line(tag, s) {
          const e = document.createElement(tag);
          e.textContent = s;
          document.body.appendChild(e);
          return e;
        }
        line(
          "header",
          n
            ? "IBN KATHIR   /   ABRIDGED    ·    DIGITAL READING EDITION"
            : "IBN KATHIR   /   VOLUME 10    ·    PRINTED PAGE 526",
        );
        line("h1", n ? "Surah " + n : "Ash-Sharh · PDF page 6472");
        if (n === 1)
          line(
            "p",
            "English and Arabic commentary from spa5k/tafsir_api, en-tafisr-ibn-kathir. Verse groups follow the digital source. Wording, pagination and notes differ from the printed edition.",
          );
        for (const g of groups) {
          if (n)
            line(
              "h2",
              g.first === g.last
                ? "AYAH " + g.first
                : "AYAHS " + g.first + "–" + g.last,
            );
          for (const v of g.text.split(/\n+/)) {
            const s = v.trim();
            if (!s) continue;
            const ar = /^[^a-zA-Z\u0621-\u064a]*[\u0621-\u064a]/.test(s);
            const el = line(
              !n && /^(Ease after|The Command)/.test(s) ? "h2" : "p",
              s,
            );
            if (ar) {
              el.dir = "rtl";
              el.lang = "ar";
            }
          }
        }
        document.body.offsetHeight;
        await document.fonts.ready;
      },
      { n, groups },
    );
    await page.pdf({
      path: n ? ".tools/print/" + n + ".pdf" : root + "Page-6472.pdf",
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate:
        '<div style="width:100%;font:10px Arial;text-align:center;color:#47615a">' +
        (n ? "Surah " + n : "Page transcription") +
        ' &nbsp; · &nbsp; <span class="pageNumber"></span></div>',
    });
    if (n % 10 === 0) console.log(n);
  }
} finally {
  await browser.close();
}
