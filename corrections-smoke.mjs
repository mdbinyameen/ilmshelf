import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { newKey, sign } from "./tools/sign-corrections.mjs";
const { privateKey, publicKey } = await newKey(), port = 4217;
const server = await createServer({
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false, watch: null }, logLevel: "error",
  plugins: [{ name: "test-key", enforce: "pre", load: (id) => id.endsWith("/corrections-key.js") ? `export const key = ${JSON.stringify(publicKey)};` : null }],
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), url = `http://127.0.0.1:${port}`;
  page.setDefaultTimeout(20000);
  const list = (version, fixes) => sign({ version, fixes }, privateKey);
  let reply, asked = 0, send;
  // The first answer waits until the uncorrected page is read. On a busy computer it could arrive before the book.
  const held = new Promise((resolve) => { send = resolve; });
  await page.route("https://mdbinyameen.github.io/**", async (route) => { asked++; await held; return route.fulfill({ body: reply, headers: { "access-control-allow-origin": "*" } }); });
  const hadith = async (number) => {
    await page.getByRole("navigation").getByRole("button", { name: "Hadith", exact: true }).first().click();
    await page.getByPlaceholder("Number, Urdu or Arabic").fill(number);
    await page.getByText("Hadith " + number, { exact: true }).waitFor();
    return page.locator(".hadithPageSurface").innerText();
  };
  const profiles = async () => { await page.goto(url); await page.getByRole("button", { name: "Open menu" }).click(); await page.getByRole("button", { name: /^Profiles/ }).first().click(); await page.locator("#corrections").waitFor(); };
  const first = "The reward of deeds depends upon the intentions", urdu = "تمام اعمال کا دارومدار نیت پر ہے";
  reply = await list(2, [{ was: first, now: "CORRECTED ENGLISH" }, { was: urdu, now: "CORRECTED URDU" }]);
  await page.goto(url);
  const before = await hadith("1");
  assert.ok(before.includes(first) && before.includes(urdu), before.slice(0, 900));
  send();
  await page.waitForFunction(() => new Promise((done) => { const open = indexedDB.open("ilmshelf-corrections", 1); open.onsuccess = () => { const get = open.result.transaction("state").objectStore("state").get("now"); get.onsuccess = () => { open.result.close(); done(get.result?.list?.version === 2); }; }; }));
  await page.goto(url);
  const after = await hadith("1");
  assert.ok(after.includes("CORRECTED ENGLISH") && after.includes("CORRECTED URDU") && !after.includes(first), after.slice(0, 900));
  assert.equal(asked, 1, "once a day");
  // An old list, a wrong signature and no answer leave the good list in place.
  await profiles();
  await page.getByText(/Last checked on/).waitFor();
  const button = page.getByRole("button", { name: "Check now" });
  for (reply of [await list(1, []), (await list(3, [])).replace("3", "4"), "gone"]) {
    await button.click();
    await page.getByText(/The check did not work/).waitFor();
  }
  reply = await list(3, []);
  await button.click();
  await page.getByText(/New corrections show/).waitFor();
  await page.screenshot({ path: ".tools/corrections.png" });
  await page.getByRole("group", { name: "Text corrections" }).getByRole("button", { name: "Off", pressed: false }).click();
  await page.getByRole("group", { name: "Text corrections" }).getByRole("button", { name: "Off", pressed: true }).waitFor();
  await profiles();
  assert.equal(await page.getByRole("group", { name: "Text corrections" }).getByRole("button", { name: "Off" }).getAttribute("aria-pressed"), "true");
  assert.ok((await hadith("1")).includes(first), "version 3 has no corrections");
  console.log("PASS", asked);
} finally { await browser.close(); await server.close(); }
