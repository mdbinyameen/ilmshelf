import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";

const server = await preview({ preview: { host: "127.0.0.1", port: 4190 } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 800 } });
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error")
      console.log(message.text());
  });
  await page.route("**/*", (route) =>
    route.request().url().startsWith("http://127.0.0.1:4190/")
      ? route.continue()
      : route.abort(),
  );
  await page.goto("http://127.0.0.1:4190");
  await page.getByLabel("Open menu").first().click();
  await page
    .getByRole("dialog", {name:"IlmShelf menu"})
    .getByText("Books", { exact: true })
    .click();
  const input = page.getByPlaceholder("Search titles or text across books");
  async function search(query) {
    await input.fill(query);
    await page
      .getByText("Search complete", { exact: true })
      .waitFor({ timeout: 60000 });
    const matches = page.locator(".hybridResults .match");
    assert.ok(await matches.count(), "No results for " + query);
    console.log(query, (await matches.first().innerText()).slice(0, 165));
    return matches;
  }
  let hits = await search("۲:۲۵۵");
  await hits.first().getByText("The Holy Quran", { exact: true }).waitFor();
  assert.match(await hits.first().innerText(), /2:255.*Reference/);
  await hits.first().click();
  await page.locator('[data-ayah="255"][aria-current]').waitFor();
  await page.getByRole("button", { name: "Exit full page" }).click();
  await page.getByLabel("Open menu").first().click();
  await page
    .getByRole("dialog", {name:"IlmShelf menu"})
    .getByText("Books", { exact: true })
    .click();

  for (const query of ["relative pronoun", "الصلاة", "مسافر کی نماز"]) {
    hits = await search(query);
    assert.ok(
      await hits.first().locator("small").innerText(),
      "Missing citation for " + query,
    );
  }
  hits = await search("teleological concept of human origin");
  await page.locator('.hybridResults[data-search-mode="hybrid"]').waitFor();
  assert.ok(
    await hits.filter({ hasText: /related/i }).count(),
    "No semantic candidates ranked",
  );
  await page.screenshot({ path: ".tools/hybrid-search.png" });
  console.log(
    "Arabic, Urdu, English, exact references, related results and reader navigation passed",
  );
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
