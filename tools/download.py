"""Fetch original PDFs and their page OCR, verifying each file against the IA manifest."""

import concurrent.futures
import pathlib
import sys

from archive_files import fetch as download_file
from archive_files import metadata

root = pathlib.Path("library")
item = "all-hadith-books-pdf"
data = metadata(item, root)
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
