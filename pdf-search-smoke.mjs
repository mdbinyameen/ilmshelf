import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const url = "http://127.0.0.1:" + server.httpServer.address().port;
const browser = await chromium.launch();
// The same font everywhere, because each system font stores Urdu letters in a PDF in its own way.
const font = readFileSync("node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2", "base64");

async function print(html) {
  const page = await browser.newPage();
  await page.setContent(`<style>@font-face{font-family:Amiri;src:url(data:font/woff2;base64,${font})}p{break-after:page;font:20px serif}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  const pdf = await page.pdf({ format: "A5" });
  await page.close();
  return pdf.toString("base64");
}

/** A stand-in Android phone that holds real PDFs. */
function phone(stored) {
  const files = JSON.parse(localStorage.getItem("test.files") || "null") || Object.keys(stored);
  const bytes = Object.fromEntries(Object.entries(stored).map(([id, data]) => [id, atob(data)]));
  const answers = {
    get: ({ key }) => ({ value: localStorage.getItem(key) }), set: ({ key, value }) => { localStorage.setItem(key, value); return {}; },
    list: () => ({ files: files.map((id) => ({ id, size: bytes[id].length })) }),
    read: ({ id, start, length }) => { window.reads = (window.reads || 0) + 1; return { data: btoa(bytes[id].slice(start, start + length)) }; },
    page: () => ({ jpeg: document.createElement("canvas").toDataURL("image/jpeg").split(",")[1] }), cancel: () => ({}),
    remove: ({ id }) => { files.splice(files.indexOf(id), 1); localStorage.setItem("test.files", JSON.stringify(files)); return {}; },
  };
  const plugin = (name, methods) => ({ name, methods: [...methods, "addListener", "removeListener"].map((method) => ({ name: method, rtype: "promise" })) });
  window.androidBridge = { postMessage() {} };
  localStorage.setItem("nur.setup", "1");
  if (!localStorage.getItem("ilmshelf.state.v1")) localStorage.setItem("ilmshelf.state.v1", JSON.stringify({
    "nur.setup": "1",
    "ilmshelf.pdfs": JSON.stringify({ "my-000000000001": { name: "Garden notes" }, "my-000000000002": { name: "سفرنامہ" }, "my-000000000003": { name: "Old scan" } }),
  }));
  window.Capacitor = {
    PluginHeaders: [plugin("Preferences", ["get", "set"]), plugin("ScanReader", ["add", "cancel", "list", "remove", "page", "read"])],
    nativeCallback: () => Promise.resolve("1"),
    nativePromise: async (_, name, data) => answers[name](data),
  };
}

try {
  const [english, urdu, scan] = await Promise.all([
    print("<p>Contents of this little book.</p>" + "<p>An ordinary page about pruning roses in the spring season.</p>".repeat(25) + "<p>The teacher Zubaydan advised: keep saffron bulbs dry through the summer months, and plant them in autumn.</p>"),
    print('<p dir="rtl" style="font-family:Amiri">زعفران کی کاشت کشمیر میں خزاں کے موسم میں کی جاتی ہے۔</p>'),
    print('<div style="width:200px;height:200px;background:#555"></div>'),
  ]);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (error) => { throw error; });
  await page.addInitScript(phone, { "my-000000000001": english, "my-000000000002": urdu, "my-000000000003": scan });
  const button = (name) => page.getByRole("button", { name, exact: true }).first();
  const shelf = async () => {
    await page.goto(url);
    await button("Open menu").click();
    await button("Books").click();
    await page.getByRole("heading", { name: "Bring your own books" }).scrollIntoViewIfNeeded();
  };
  const search = async (words) => {
    await page.goto(url);
    await page.getByLabel("Smart search query").first().fill(words);
    await page.getByLabel("Smart search query").first().press("Enter");
  };
  const mine = page.locator(".sources > div", { has: page.getByRole("heading", { name: "From your books" }) });

  await shelf();
  const row = (name) => page.locator(".pdfRow", { hasText: name });
  await row("Garden notes").getByText("In Smart search").waitFor();
  await row("سفرنامہ").getByText("In Smart search").waitFor();
  await row("Old scan").getByText("Pictures of pages, not in Smart search").waitFor();
  await page.screenshot({ path: ".tools/pdf-shelf.png" });

  await search("saffron bulbs in summer");
  await mine.getByText("Garden notes · page 27").waitFor();
  await page.waitForSelector('.answer[aria-busy="false"], .answer:not([aria-busy="true"])');
  await page.getByRole("heading", { name: "Found in your books" }).waitFor();
  await mine.locator("summary").first().click();
  await mine.getByText("The teacher Zubaydan advised").last().waitFor();
  await page.screenshot({ path: ".tools/pdf-answer.png" });
  await mine.getByRole("button", { name: "Open page 27" }).click();
  await page.getByText(/27/).first().waitFor();
  assert.equal(await page.evaluate(() => window.reads || 0), 0, "Words are read once, not at every start");

  await search("زعفران کی کاشت");
  await mine.locator("summary small").first().waitFor();
  assert.match(await mine.locator("summary small").first().innerText(), /سفرنامہ/);

  // The same question again comes from memory.
  await page.getByLabel("Search the library").fill("saffron bulbs in summer");
  await mine.getByText("Garden notes · page 27").waitFor();
  await page.waitForFunction(() => !document.querySelector('.answer[aria-busy="true"]'));
  await page.getByLabel("Search the library").fill("");
  const began = Date.now();
  await page.getByLabel("Search the library").fill("saffron bulbs in summer");
  await mine.getByText("Garden notes · page 27").waitFor();
  assert.ok(Date.now() - began < 1500, "A repeated question is immediate");

  // Another profile has its own PDFs, and deleting it leaves the others alone.
  const change = (values) => page.evaluate((values) => {
    localStorage.setItem("ilmshelf.state.v1", JSON.stringify({ ...JSON.parse(localStorage.getItem("ilmshelf.state.v1")), ...values }));
  }, values);
  await change({ profiles: JSON.stringify({ default: "Me", ali: "Ali" }), activeProfile: "ali", "ali.ilmshelf.pdfs": JSON.stringify({ "my-000000000003": { name: "Ali scan" } }) });
  await shelf();
  await row("Ali scan").waitFor();
  assert.equal(await page.locator(".pdfRow").count(), 1);
  await search("saffron bulbs in summer");
  await page.waitForFunction(() => document.querySelector(".sources") && !document.querySelector('.answer[aria-busy="true"]'));
  assert.equal(await page.getByText("Garden notes").count(), 0, "Smart search leaves out another profile's PDFs");
  await change({ activeProfile: "default" });
  await shelf();
  await row("Garden notes").waitFor();
  assert.equal(await page.locator(".pdfRow").count(), 2);
  await change({ activeProfile: "ali" });
  await page.goto(url);
  await button("Open menu").click();
  await button("Profiles").click();
  page.once("dialog", (dialog) => dialog.accept());
  await button("Delete this profile").click();
  await page.waitForFunction(() => !localStorage.getItem("ilmshelf.state.v1").includes("ali"));
  // Deleting a profile reloads the app, so wait for the files instead of reading them once.
  await page.waitForFunction(() => localStorage.getItem("test.files") === '["my-000000000001","my-000000000002"]');

  await shelf();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Options for Garden notes" }).click();
  await page.getByRole("button", { name: "Delete from this device" }).click();
  await row("Garden notes").waitFor({ state: "detached" });
  await search("saffron bulbs in summer");
  await page.waitForFunction(() => document.querySelector(".sources") && !document.querySelector('.answer[aria-busy="true"]'));
  assert.equal(await page.getByText("Garden notes").count(), 0, "A deleted PDF leaves Smart search");
  console.log("Reading PDFs, scanned pages, answers with page numbers, Urdu, remembered answers and deletion passed");
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
