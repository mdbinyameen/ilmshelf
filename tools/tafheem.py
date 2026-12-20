"""Download the six original Urdu Tafheem volumes and their OCR indexes."""

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from archive_files import fetch

folder = Path("library/tafheem")
folder.mkdir(parents=True, exist_ok=True)
item = "tafheem-urdu"
manifest = folder / "metadata.json"
if not manifest.exists():
    subprocess.run(
        ["curl", "-fsSL", "https://archive.org/metadata/" + item, "-o", manifest],
        check=True,
    )
data = json.loads(manifest.read_text())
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
