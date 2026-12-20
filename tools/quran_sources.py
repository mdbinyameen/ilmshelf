"""Acquire the original editions and separately aligned verse data."""

import json
import subprocess
from pathlib import Path

from archive_files import fetch

root = Path("library/quran")
root.mkdir(exist_ok=True, parents=True)


def obtain(name, url):
    dest = root / name
    if not dest.exists():
        temp = dest.with_suffix(".tmp")
        subprocess.run(["curl", "--retry", "3", "-fsSL", url, "-o", temp], check=True)
        temp.replace(dest)


item = "quran-shareef-with-urdu-translation"
obtain("metadata.json", "https://archive.org/metadata/" + item)
data = json.loads((root / "metadata.json").read_text())
files = {f["name"]: f for f in data["files"]}
for suffix in (".pdf", "_hocr_pageindex.json.gz", "_hocr_searchtext.txt.gz"):
    if not fetch(item + suffix, root=root, item=item, data=data, files=files):
        raise SystemExit("Incomplete Quran download")
obtain(
    "Holy-Quran-English.pdf", "https://files.alislam.cloud/pdf/Holy-Quran-English.pdf"
)
api = "https://api.quran.com/api/v4/quran/"
obtain("uthmani.json", api + "verses/uthmani")
for code in ("20", "54"):
    obtain(code + ".json", api + "translations/" + code)
