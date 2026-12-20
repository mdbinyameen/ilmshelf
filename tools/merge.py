from pathlib import Path

from pypdf import PdfReader, PdfWriter

writer = PdfWriter()
total = 0
for n in range(1, 115):
    p = PdfReader(f".tools/print/{n}.pdf")
    writer.append(p, outline_item=f"Surah {n}")
    total += len(p.pages)
writer.add_metadata(
    {
        "/Title": "Tafsir Ibn Kathir (Abridged) — Digital reading edition",
        "/Subject": "English and Arabic commentary grouped by surah and ayah",
    }
)
target = Path("library/tafsir/reading/Ibn-Kathir.pdf")
writer.write(target)
assert len(PdfReader(target).pages) == total
print(total)
