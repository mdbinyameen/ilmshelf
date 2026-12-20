import sys
from pathlib import Path

import pymupdf as fitz
from PIL import Image

root = Path("library/quran")


def page_images(lang, doc):
    dest = Path("public/quran") / lang
    dest.mkdir(exist_ok=True, parents=True)
    for i, p in enumerate(doc, 1):
        if lang == "ur":
            img = dest / f"{i}.webp"
            if img.exists():
                continue
            m = 760 / p.rect.width
            pix = p.get_pixmap(matrix=fitz.Matrix(m, m))
            image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            image.save(img, quality=90, method=3)
            continue
        img = dest / f"{i}.png"
        if img.exists():
            continue
        matrix = fitz.Matrix(1260 / p.rect.width, 1260 / p.rect.width)
        pix = p.get_pixmap(matrix=matrix, colorspace=fitz.csGRAY)
        g = Image.frombytes("L", (pix.width, pix.height), pix.samples)
        g.point(lambda x: 255 if x > 165 else 0, mode="1").save(img)
        if i % 100 == 0:
            print(i, flush=True)


if __name__ == "__main__":
    lang = sys.argv[1]
    file = (
        "Holy-Quran-English.pdf"
        if lang == "en"
        else "quran-shareef-with-urdu-translation.pdf"
    )
    doc = fitz.open(root / file)
    print(len(doc), len(doc.get_toc()), flush=True)
    page_images(lang, doc)
