// The words of the reader's own PDFs, kept on this device. Search workers read them too.
let opening;
function database() {
  return (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("ilmshelf-pdfs", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("about", { keyPath: "id" });
      request.result.createObjectStore("text", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = undefined; reject(request.error); };
  }));
}
async function run(mode, work) {
  const change = (await database()).transaction(["about", "text"], mode);
  const result = work(change.objectStore("about"), change.objectStore("text"));
  return new Promise((resolve, reject) => {
    change.oncomplete = () => resolve(result?.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
}
/** What is known of each PDF: { id, size, pages, read, withText }. `read` counts pages read so far. */
export const readPdfs = () => run("readonly", (about) => about.getAll());
export const pdfText = (id) => run("readonly", (_, text) => text.get(id)).then((row) => row?.pages);
export const savePdfText = (about, pages) => run("readwrite", (abouts, text) => { abouts.put(about); text.put({ id: about.id, pages }); });
export const forgetPdfText = (id) => run("readwrite", (about, text) => { about.delete(id); text.delete(id); });
