"""Fill missing page OCR locally. Requires Poppler, Pillow and tesserocr."""

import gzip
import io
import json
import subprocess
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import tesserocr
from PIL import Image

state = threading.local()


def recover(task):
    pdf, page, lang, path = task
    if path.exists():
        return
    path.parent.mkdir(exist_ok=True)
    if not hasattr(state, "ocr"):
        state.ocr = {}
    if lang not in state.ocr:
        state.ocr[lang] = tesserocr.PyTessBaseAPI(path=".tools", lang=lang)
    img = subprocess.check_output(
        [
            "pdftoppm",
            "-f",
            str(page),
            "-singlefile",
            "-scale-to",
            "1650",
            "-gray",
            str(pdf),
        ]
    )
    api = state.ocr[lang]
    api.SetImage(Image.open(io.BytesIO(img)))
    path.write_text(api.GetUTF8Text())


def jobs():
    root = Path("library/tafsir")
    pdf = next(root.glob("*.pdf"))
    for page in Path(".tools/missing").read_text().splitlines():
        yield pdf, page, "eng", root / "tesseract" / (page + ".txt")
    for pdf in Path("library/tafheem").glob("*.pdf"):
        prefix = str(pdf)[:-4] + "_hocr_"
        text = gzip.decompress(Path(prefix + "searchtext.txt.gz").read_bytes()).decode()
        offsets = json.loads(
            gzip.decompress(Path(prefix + "pageindex.json.gz").read_bytes())
        )
        for n, (a, b, *_) in enumerate(offsets, 1):
            if not text[a:b].strip():
                yield pdf, n, "urd", pdf.parent / "tesseract" / f"{pdf.stem}-{n}.txt"


if __name__ == "__main__":
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(recover, jobs()))
