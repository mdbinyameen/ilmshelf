"""Fetch original PDFs and their page OCR, verifying each file against the IA manifest."""

import concurrent.futures
import json
import pathlib
import subprocess
import sys

from archive_files import fetch as download_file
from archive_files import valid as valid

root = pathlib.Path("library")
root.mkdir(exist_ok=True)
item = "all-hadith-books-pdf"
manifest = root / "metadata.json"
if not manifest.exists():
    subprocess.run(
        ["curl", "-fsSL", "https://archive.org/metadata/" + item, "-o", manifest],
        check=True,
    )
data = json.loads(manifest.read_text())
files = {x["name"]: x for x in data["files"]}
books = [
    k for k, v in files.items() if k.endswith(".pdf") and v["source"] == "original"
]


def fetch(name):
    return download_file(name, root=root, files=files, item=item, data=data)


if __name__ == "__main__":
    names = [
        b[:-4] + suffix
        for suffix in (
            sys.argv[1:]
            or ["_hocr_searchtext.txt.gz", "_hocr_pageindex.json.gz", ".pdf"]
        )
        for b in books
    ]
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        sys.exit(not all(list(pool.map(fetch, names))))
