"""Fetch original PDFs and their page OCR, verifying each file against the IA manifest."""

import concurrent.futures
import hashlib
import json
import pathlib
import subprocess
import sys
import urllib.parse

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


def valid(p, meta):
    if not p.exists() or p.stat().st_size != int(meta["size"]):
        return False
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha1").hexdigest() == meta["sha1"]


def fetch(name):
    assert pathlib.Path(name).name == name
    p = root / name
    if valid(p, files[name]):
        return True
    tmp = p.with_suffix(p.suffix + ".part")
    for url in ["https://archive.org/download/" + item] + [
        "https://" + data[k] + data["dir"] for k in ("d1", "d2")
    ]:
        if tmp.exists() and tmp.stat().st_size >= int(files[name]["size"]):
            tmp.unlink()
        r = subprocess.run(
            [
                "curl",
                "-fsSL",
                "--connect-timeout",
                "20",
                "--speed-time",
                "45",
                "--speed-limit",
                "500",
                "--max-time",
                "360",
                "-C",
                "-",
                url + "/" + urllib.parse.quote(name),
                "-o",
                tmp,
            ]
        )
        if valid(tmp, files[name]):
            tmp.replace(p)
            print("Verified", name, flush=True)
            return True
        if r.returncode == 33:
            tmp.unlink(missing_ok=True)
    print("Failed", name, flush=True)
    return False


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
