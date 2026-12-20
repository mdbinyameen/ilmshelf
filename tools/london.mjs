import { mkdirSync, existsSync } from "node:fs";
mkdirSync("library/research", { recursive: true });
if (existsSync("library/research/london.json")) process.exit(0);
import { chromium } from "playwright";
const b = await chromium.launch();
try {
  const p = await b.newPage();
  await p.goto("https://londonfatwacouncil.org/qa", {
    waitUntil: "domcontentloaded",
  });
  await p
    .getByText(/Read Full Answer/i)
    .first()
    .waitFor({ timeout: 18000 });
  const links = await p
    .getByText(/Read Full Answer/i)
    .evaluateAll((els) => els.map((e) => e.href));
  const rows = [];
  for (const url of links) {
    if (!url.startsWith("https://londonfatwacouncil.org/qa/")) continue;
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.locator("h1").first().waitFor({ timeout: 12000 });
    const body = await p.locator("body").innerText();
    const [title, bodyText] = body
      .split("Back to Q&A\n")[1]
      .split("The Answer\n");
    const [, question, author, date] = title.trim().split("\n");
    const answer = bodyText.split("Related Questions")[0].trim();
    if (!question || !author || !date || !answer)
      throw Error("Missing attribution");
    rows.push({ url, question, author, date, answer });
    console.log(url, body.length);
  }
  if (rows.length < 6) throw Error("Incomplete Q&A list");
  await (
    await import("node:fs/promises")
  ).writeFile("library/research/london.json", JSON.stringify(rows));
} finally {
  await b.close();
}
