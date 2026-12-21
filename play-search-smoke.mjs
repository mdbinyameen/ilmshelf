import assert from "node:assert/strict";
import { createReadStream } from "node:fs";
import { preview } from "vite";
import { chromium } from "playwright";

let fullAvailable = false;
const base = "android/app/build/nibras-play/base-assets/public";
const packs = "android/assetpacks/hybrid_search/src/main/assets";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4199, strictPort: true },
  plugins: [{
    name: "staged-play-search",
    configurePreviewServer({ middlewares }) {
      middlewares.use((request, response, next) => {
        const path = request.url.split("?")[0];
        if (!/^\/hybrid(?:-starter)?\/[\w.-]+$/.test(path)) return next();
        const starter = path.startsWith("/hybrid-starter/");
        response.setHeader("Cache-Control", "no-store");
        if (!starter && !fullAvailable) {
          response.writeHead(503).end();
          return;
        }
        const file = createReadStream((starter ? base : packs) + path);
        file.on("error", () => response.writeHead(404).end());
        file.pipe(response);
      });
    },
  }],
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4199");
  await page.getByLabel("Open menu").click();
  await page.getByRole("dialog", { name: "IlmShelf menu" }).getByRole("button", { name: "Books" }).click();
  const input = page.getByPlaceholder("Search titles or text across books");
  async function search(query, starter) {
    await input.fill(query);
    const results = page.locator('.hybridResults[data-search-mode="hybrid"]');
    const status = results.getByRole("status");
    await status.waitFor({ timeout: 60000 });
    assert.equal(await status.evaluate((el) => getComputedStyle(el).position), "static");
    assert.ok(await results.locator(".match").count(), query);
    assert.equal((await status.innerText()).includes("Core titles"), starter);
  }

  await search("prayer during a journey", true);
  fullAvailable = true;
  await search("مسافر کی نماز", false);
  fullAvailable = false;
  await search("رزق اور شکر", true);
  console.log("Play search passed starter, full pack arrival and fallback after pack loss.");
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
