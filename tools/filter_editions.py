"""Remove retired editions from built assets. The search index is built without them."""

import json
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parent.parent
EXCLUDED = set(json.loads((ROOT / "excluded-editions.json").read_text()))
CATALOGS = ("books/catalog.json", "books/editions.json", "classics/catalog.json")
# Software readings and page pictures of printed books. Only an old library folder can still hold them.
RETIRED_GLOBS = ("hadith/scan-*.bin", "tafsir/en*.bin", "tafsir/ur*.bin", "tafsir/catalog.json", "tafsir/scans")
RETIRED_FILES = ("books/english.bin", "classics/classic-74846.bin", "classics/classic-10163.bin")


def verify_filtered(directory):
    for name in ("quran/en", *RETIRED_FILES):
        if (directory / name).exists():
            raise ValueError(f"Retired edition in {name}. Rebuild and sync Android.")
    for pattern in RETIRED_GLOBS:
        if any(directory.glob(pattern)):
            raise ValueError(f"Retired edition in {pattern}. Rebuild and sync Android.")
    for name in CATALOGS:
        path = directory / name
        if path.exists() and any(row["id"] in EXCLUDED for row in json.loads(path.read_text())):
            raise ValueError(f"Retired edition in {name}. Rebuild and sync Android.")
    for name in ("hybrid", "hybrid-starter"):
        index = directory / name / "index.json"
        if index.exists() and EXCLUDED.intersection(json.loads(index.read_text())["books"]):
            raise ValueError(f"Retired edition in {index}. Run tools/hybrid-index.py, then build and sync Android.")


def filter_assets(directory):
    target = directory / "quran/en"
    if target.exists():
        shutil.rmtree(target)
    for name in RETIRED_FILES:
        (directory / name).unlink(missing_ok=True)
    for pattern in RETIRED_GLOBS:
        for path in directory.glob(pattern):
            shutil.rmtree(path) if path.is_dir() else path.unlink()
    for name in CATALOGS:
        path = directory / name
        if path.exists():
            rows = json.loads(path.read_text())
            remaining = [row for row in rows if row["id"] not in EXCLUDED]
            if len(remaining) != len(rows):
                path.write_text(json.dumps(remaining, ensure_ascii=False))
    (directory / "books/kalamullah.json").unlink(missing_ok=True)


if __name__ == "__main__":
    filter_assets(Path(sys.argv[1]))
