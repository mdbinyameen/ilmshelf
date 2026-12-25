/** The words of one page in reading order. Old Arabic letter shapes become ordinary letters. */
export function pageWords(items) {
  const text = items.map(({ str = "", hasEOL }) => str + (hasEOL ? "\n" : "")).join("")
    .replace(/[\ufb50-\ufdcf\ufdf0-\ufdf9\ufe70-\ufefc]+/g, (shapes) => shapes.normalize("NFKC"))
    .replace(/([a-z])-\n(?=[a-z])/g, "$1")
    // A joined lam-alef often comes out back to front. After an alef the right order is certain.
    .replace(/ا([أإآ])ل/g, "ال$1")
    .replace(/\s+/g, " ").trim();
  return readable(text) ? text : "";
}

/** Many Urdu (Nastaliq) PDFs hold loose letters or empty codes in place of words. A page number alone is not text either. */
function readable(text) {
  const words = text.match(/\p{L}[\p{L}\p{M}]*/gu) || [];
  if (text.length < 21 || (text.match(/[\0\ufffd\ue000-\uf8ff]/g) || []).length > text.length / 50) return false;
  return words.filter((word) => word.replace(/\p{M}/gu, "").length > 1).length > words.length / 2;
}

/** Opens a PDF piece by piece, so a large file is never held in memory. `read(start, length)` gives bytes. */
export async function openPdf(size, read) {
  const start = await read(0, Math.min(size, 65536)); // fails here when the file is gone
  const [pdf, { default: worker }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.min.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdf.GlobalWorkerOptions.workerSrc = worker;
  let fail;
  const broken = new Promise((_, reject) => { fail = reject; });
  broken.catch(() => {});
  class Pieces extends pdf.PDFDataRangeTransport {
    requestDataRange(begin, end) {
      read(begin, end - begin).then((bytes) => this.onDataRange(begin, bytes), fail);
    }
  }
  const task = pdf.getDocument({
    range: new Pieces(size, start), rangeChunkSize: 262144, disableAutoFetch: true, disableStream: true,
    useWorkerFetch: false, useWasm: false, verbosity: 0,
  });
  const close = () => task.destroy().catch(() => {});
  const file = await Promise.race([task.promise, broken]).catch((error) => { close(); throw error; });
  return {
    pages: file.numPages,
    async words(number) {
      const page = await Promise.race([file.getPage(number), broken]);
      const { items } = await Promise.race([page.getTextContent(), broken]);
      page.cleanup();
      return pageWords(items);
    },
    close,
  };
}
