from pathlib import Path

import pymupdf as fitz
from PIL import Image

root = Path("library/quran")


def page_images(lang, doc):
    dest = Path("public/quran") / lang
    dest.mkdir(exist_ok=True, parents=True)
    for i, p in enumerate(doc, 1):
        img = dest / f"{i}.webp"
        if not img.exists():
            scale = 760 / p.rect.width
            pix = p.get_pixmap(matrix=fitz.Matrix(scale, scale))
            image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            image.save(img, quality=90, method=3)
        if i % 100 == 0:
            print(i, flush=True)


if __name__ == "__main__":
    doc = fitz.open(root / "quran-shareef-with-urdu-translation.pdf")
    print(len(doc), len(doc.get_toc()), flush=True)
    page_images("ur", doc)
