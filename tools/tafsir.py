"""Import the ten-volume English Ibn Kathir scan from Internet Archive."""

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from archive_files import fetch

item = "TafsirIbnKathirVolume0110English_201702"
folder = Path("library/tafsir")
folder.mkdir(parents=True, exist_ok=True)
manifest = folder / "metadata.json"
if not manifest.exists():
    subprocess.run(
        ["curl", "-fsSL", "https://archive.org/metadata/" + item, "-o", manifest],
        check=True,
    )
data = json.loads(manifest.read_text())
files = {x["name"]: x for x in data["files"]}
pdf = next(
    n for n, f in files.items() if n.endswith(".pdf") and f["source"] == "original"
)
xml = pdf[:-4] + "_djvu.xml"


def obtain(name):
    return fetch(name, root=folder, item=item, data=data, files=files)


if __name__ == "__main__":
    with ThreadPoolExecutor(2) as pool:
        if not all(pool.map(obtain, [pdf, xml])):
            raise SystemExit("Download incomplete")
