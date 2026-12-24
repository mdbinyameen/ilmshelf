"""Download the six original Urdu Tafheem volumes and their OCR indexes."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from archive_files import fetch, metadata

folder = Path("library/tafheem")
item = "tafheem-urdu"
data = metadata(item, folder)
files = {x["name"]: x for x in data["files"]}
books = sorted(
    n for n, m in files.items() if n.endswith(".pdf") and m["source"] == "original"
)
assert len(books) == 6


def obtain(name):
    return fetch(name, root=folder, item=item, data=data, files=files)


if __name__ == "__main__":
    names = [
        b[:-4] + suffix
        for suffix in ("_hocr_pageindex.json.gz", "_hocr_searchtext.txt.gz", ".pdf")
        for b in books
    ]
    with ThreadPoolExecutor(5) as pool:
        if not all(list(pool.map(obtain, names))):
            raise SystemExit("Download incomplete")
