"""Optional individual reading copies of the combined English source PDF."""

from pypdf import PdfReader, PdfWriter
from commentary import starts, en, source, count

folder = en.folder / "volumes"
folder.mkdir(exist_ok=True)
original = source(en, en.pdf)
book = PdfReader(original)
assert len(book.pages) == 6610
for i, first in enumerate(starts):
    last = starts[i + 1] - 1 if i + 1 < len(starts) else len(book.pages)
    dest = folder / f"Tafsir Ibn Kathir - Volume {i + 1:02}.pdf"
    writer = PdfWriter()
    for page in book.pages[first - 1 : last]:
        writer.add_page(page)
    writer.add_metadata(
        {
            "/Title": f"Tafsir Ibn Kathir (Abridged) · Volume {i + 1}",
            "/Subject": f"Original PDF pages {first}–{last}",
        }
    )
    writer.write(dest)
    writer.close()
    assert count(dest) == last - first + 1
    print(dest, first, last, flush=True)
