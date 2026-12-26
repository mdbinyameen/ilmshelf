import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const url = "http://127.0.0.1:" + server.httpServer.address().port;
const browser = await chromium.launch();

/** A stand-in Android phone. Its PDF pages carry their number as the width of a black bar. */
function phone() {
  const files = JSON.parse(localStorage.getItem("test.files") || "[]");
  const keep = () => localStorage.setItem("test.files", JSON.stringify(files));
  const picture = (page) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 300, height: 420 }), pen = canvas.getContext("2d");
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, 300, 420);
    pen.fillStyle = "#000"; for (let y = 60; y < 360; y += 12) pen.fillRect(45, y, 210, 6);
    return canvas.toDataURL("image/jpeg").split(",")[1];
  };
  const answers = {
    get: ({ key }) => ({ value: localStorage.getItem(key) }), set: ({ key, value }) => { localStorage.setItem(key, value); return {}; },
    list: () => ({ files }), page: ({ page }) => { window.asked = Math.max(window.asked || 0, page); return { jpeg: picture(page) }; }, cancel: () => ({}),
    read: () => { throw new Error("The PDF could not be read"); }, // these stand-in files have no words
    add: () => {
      if (window.next.error) throw new Error(window.next.error);
      const { name, size, pages } = window.next, id = "my-" + String(size).padStart(12, "0");
      files.push({ id, size }); keep();
      return { id, name, size, pages };
    },
    remove: ({ id }) => { files.splice(files.findIndex((file) => file.id === id), 1); keep(); return {}; },
  };
  const plugin = (name, methods) => ({ name, methods: [...["addListener", "removeListener"].map((n) => ({ name: n, rtype: "callback" })), ...methods.map((n) => ({ name: n, rtype: "promise" }))] });
  window.androidBridge = { postMessage() {} };
    localStorage.setItem("nur.setup", "1"); // not a new install
  window.Capacitor = {
    PluginHeaders: [plugin("Preferences", ["get", "set"]), plugin("ScanReader", ["add", "cancel", "list", "remove", "page", "read"])],
    nativeCallback: () => Promise.resolve("1"),
    nativePromise: async (_, name, data) => answers[name](data),
  };
}
async function open(width, height, native = true) {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (error) => { throw error; });
  if (native) await p.addInitScript(phone);
  await p.goto(url);
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  if (width < 580) await button("Open menu").click();
  await button("Books").click();
  await p.locator(".myPdfs").waitFor();
  if (process.env.SHOTS) { await p.locator(".myPdfs").scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.SHOTS + "/books-" + p.viewportSize().width + ".png" }); }
  return { p, button };
}
try {
  for (const [width, height, native] of [[390, 844, true], [884, 800, true], [390, 844, false]]) {
    const { p, button } = await open(width, height, native), two = width > 640;
    if (native) {
      const add = (file) => p.evaluate((file) => { window.next = file; }, file).then(() => button("Add a PDF book").click());
      await add({ error: "This PDF needs a password. Add a copy without one" });
      await p.getByRole("alert").getByText("needs a password").waitFor();
      await button("Close").click();
      await add({ error: "Cancelled" });
      assert.equal(await p.locator(".pdfSheet").count(), 0);
      await add({ name: "Bukhari_urdu_2.pdf", size: 42952414, pages: 640 });
      await p.getByRole("heading", { name: "Added to your books" }).waitFor();
      await button("Read now").click();
      await p.locator(".paperSheets img").first().waitFor();
      assert.equal(await p.locator(".paperSheets img").count(), two ? 2 : 1);
      // The empty margins are gone.
      assert.ok(await p.locator(".paperSheets img").first().evaluate((img) => img.naturalWidth < 240 && img.naturalWidth > 200));
      // Urdu: the next page is on the left.
      const where = p.locator(".paperBar.end span").first();
      await p.keyboard.press("ArrowLeft");
      await where.getByText(two ? "Pages 3–4" : "Page 2").waitFor();
      await p.locator(".paperPage").press("Enter");
      await button("Bookmark this page").click();
      await button("Contents").click();
      await button(two ? "Page 3" : "Page 2").waitFor();
      await p.getByLabel("Go to page").fill("50");
      await button("Go").click();
      await where.getByText(/50/).waitFor();
      await p.waitForFunction(() => window.asked >= 50);
      await button("Close book").click();
      await p.locator(".pdfRow em").getByText("Page 50 of 640").waitFor();
      // Any other PDF keeps its own name, which can be changed.
      await add({ name: "my_notes.pdf", size: 1234567, pages: 9 });
      await p.getByRole("heading", { name: "Added to your books" }).waitFor();
      await button("Later").click();
      await button("Options for my notes").click();
      await p.getByLabel("Name", { exact: true }).fill("Lesson notes");
      await button("Save name").click();
      await p.reload();
      if (!two) await button("Open menu").click();
      await button("Books").click();
      await p.locator(".pdfRow").getByText("Lesson notes").waitFor();
      p.once("dialog", (dialog) => dialog.accept());
      await button("Options for Lesson notes").click();
      await button("Delete from this device").click();
      await p.locator(".pdfRow").getByText("Lesson notes").waitFor({ state: "detached" });
      assert.equal(await p.locator(".myPdfs .pdfRow").count(), 1);
    } else {
      assert.equal(await button("Add a PDF book").count(), 0);
    }
    // Finding a book is a web search for its title, never for a file.
    await button("Find books").click();
    const links = await p.locator(".findBooks a").evaluateAll((all) => all.map(({ href }) => href));
    assert.equal(links.length, 2);
    for (const link of links) {
      assert.ok(link.startsWith("https://www.google.com/search?q="));
      assert.doesNotMatch(decodeURIComponent(link), /pdf|free|download|archive\.org/i);
    }
    assert.equal(links.filter((link) => link.includes("Tadabbur")).length, 2);
    await p.getByLabel("Book name").fill("Riyad as-Salihin");
    assert.match(await p.locator(".findBook.wide").getAttribute("href"), /Riyad/);
    await p.locator(".pdfBack").click();

    // A text book on paper.
    await p.locator(".shelfGrid .item").filter({ hasText: "Tafsir Ibn Kathir" }).first().click();
    await p.getByLabel("Volume", { exact: true }).selectOption({ index: 9 });
    await p.locator(".chapter").filter({ hasText: "Al-Ikhlas" }).first().click();
    await button("Book view").click();
    const flow = p.locator(".paperFlow"), head = p.locator(".paperHead span").nth(1), foot = p.locator(".paperFoot span").nth(1);
    await flow.locator("p").first().waitFor();
    await head.getByText("Al-Ikhlas").waitFor();
    const shift = () => flow.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    assert.equal(await shift(), 0);
    await p.keyboard.press("ArrowRight");
    await p.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector(".paperFlow")).transform).m41 < 0);
    // Every page starts exactly on a column, so no line is cut at the side.
    assert.ok(await p.evaluate(() => {
      const box = document.querySelector(".paperWindow").getBoundingClientRect();
      return [...document.querySelectorAll(".paperFlow > *")].flatMap((el) => [...el.getClientRects()])
        .filter(({ left, right }) => right > box.left + 1 && left < box.right - 1).every(({ left, right }) => left >= box.left - 1 && right <= box.right + 1);
    }));
    // The place is remembered for Books too.
    await p.waitForFunction(() => {
      const phone = JSON.parse(localStorage.getItem("ilmshelf.state.v1"));
      return JSON.parse((phone ? phone["nur.reading"] : localStorage.getItem("nur.reading")) || "{}").id === "ibn";
    });
    await p.locator(".paperPage").press("Enter");
    await button("Look and text").click();
    await p.locator(".paperSheet").getByRole("button", { name: "Night", exact: true }).click();
    await p.locator('.paperReader[data-look="Night"]').waitFor();
    await p.locator(".paperSheet").getByRole("button", { name: "Larger text" }).click();
    assert.equal(await flow.evaluate((el) => getComputedStyle(el).fontSize), "20px");
    // From the end of a chapter the next page is the next chapter, and back again.
    await p.getByLabel("Place in the book").fill("100");
    for (let i = 0; i < 12 && (await head.innerText()) === "Al-Ikhlas"; i++) { await p.locator(".paperPage").press("ArrowRight"); await p.waitForTimeout(80); }
    await head.getByText("Al-Falaq").waitFor();
    await p.locator(".paperPage").press("ArrowLeft");
    await head.getByText("Al-Ikhlas").waitFor();
    await foot.getByText("100%").waitFor();
    await p.locator(".paperPage").press("Enter");
    await button("Close book").click();
    await p.locator(".paperReader").waitFor({ state: "detached" });
    // The tafsir beside an ayah opens as a book, and closing it returns to that ayah.
    await button("Quran").click();
    await p.locator(".surahRow").first().click();
    await button("Tafsir").click();
    await button("Book view").click();
    await p.locator(".paperFlow p").first().waitFor();
    await button("Close book").click();
    await p.locator(".paperReader").waitFor({ state: "detached" });
    await p.locator(".ayahTafsir").first().waitFor();
    // The button keeps its place on every tab, and the book has the translations on Translate.
    const place = async () => JSON.stringify(await button("Book view").boundingBox());
    const first = await place();
    for (const tab of ["Words & grammar", "Read", "Translate"]) {
      await button(tab).click();
      assert.equal(await place(), first, tab);
    }
    await button("Book view").click();
    await p.locator('.paperFlow p[lang="en"]', { hasText: "Lord of" }).first().waitFor();
    await p.locator('.paperFlow p[lang="ur"]').first().waitFor();
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/translated" + width + ".png" });
    await button("Close book").click();
    await p.locator(".paperReader").waitFor({ state: "detached" });
    await button("Read").click();
    // A surah opens as a book in Arabic, and the reader returns to the ayah of the last page.
    await button("Back").click();
    await p.locator(".surahRow").nth(66).click();
    await button("Book view").click();
    await p.locator(".paperFlow > span").nth(29).waitFor();
    await p.keyboard.press("ArrowLeft");
    await p.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector(".paperFlow")).transform).m41 > 0);
    await p.locator(".paperPage").press("Enter");
    await button("Close book").click();
    await p.locator(".paperReader").waitFor({ state: "detached" });
    console.log("Paper reader and PDF checks passed", width, native ? "phone" : "web");
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
