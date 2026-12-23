"""Remove retired editions from built assets, including older hybrid indexes."""

import json
from pathlib import Path
import shutil
import sys

from play_search import read_packet, write_packet

ROOT = Path(__file__).resolve().parent.parent
EXCLUDED = set(json.loads((ROOT / "excluded-editions.json").read_text()))
CATALOGS = ("books/catalog.json", "books/editions.json", "classics/catalog.json")


def prune_hybrid(directory):
    index = directory / "index.json"
    if not index.exists():
        return
    meta = json.loads(index.read_text())
    if not EXCLUDED.intersection(meta["books"]):
        return

    old_books = meta["books"]
    books = [name for name in old_books if name not in EXCLUDED]
    book_ids = {name: i for i, name in enumerate(books)}
    old_locations = read_packet(directory, "locations.bin")
    if len(old_locations) != meta["count"]:
        raise ValueError("Hybrid index locations do not match metadata.")

    remap = [-1] * len(old_locations)
    locations = []
    for old_id, (book, *details) in enumerate(old_locations):
        name = old_books[book]
        if name in book_ids:
            remap[old_id] = len(locations)
            locations.append([book_ids[name], *details])
    if not locations:
        raise ValueError("No searchable passages remain after edition filtering.")

    count = len(locations)
    for filename, stride in (("passages.i8", meta["dim"]), ("lengths.u16", 2)):
        path = directory / filename
        data = path.read_bytes()
        if len(data) != len(remap) * stride:
            raise ValueError(f"Invalid hybrid index file: {filename}")
        with path.open("wb") as out:
            start = 0
            while start < len(remap):
                keep = remap[start] >= 0
                end = start + 1
                while end < len(remap) and (remap[end] >= 0) == keep:
                    end += 1
                if keep:
                    out.write(data[start * stride:end * stride])
                start = end

    block = meta["block"]
    pending = []
    output_block = 0
    for start in range(0, len(remap), block):
        texts = read_packet(directory, f"text-{start // block}.bin")
        if len(texts) != min(block, len(remap) - start):
            raise ValueError("Hybrid index text does not match metadata.")
        pending.extend(text for offset, text in enumerate(texts) if remap[start + offset] >= 0)
        if len(pending) >= block:
            write_packet(directory, f"text-{output_block}.bin", pending[:block])
            pending = pending[block:]
            output_block += 1
    if pending:
        write_packet(directory, f"text-{output_block}.bin", pending)
    for stale in range((count + block - 1) // block, (len(remap) + block - 1) // block):
        (directory / f"text-{stale}.bin").unlink()

    for shard in range(meta["shards"]):
        filename = f"terms-{shard}.bin"
        retained = {}
        for word, posting in read_packet(directory, filename).items():
            pairs = []
            for old_id, frequency in zip(posting[::2], posting[1::2]):
                new_id = remap[old_id]
                if new_id >= 0:
                    pairs.extend((new_id, frequency))
            if pairs:
                retained[word] = pairs
        write_packet(directory, filename, retained)

    write_packet(directory, "locations.bin", locations)
    lengths = (directory / "lengths.u16").read_bytes()
    total = sum(int.from_bytes(lengths[i:i + 2], "little") for i in range(0, len(lengths), 2))
    meta.update(books=books, count=count, average=total / count)
    index.write_text(json.dumps(meta))
    print(f"Removed {len(remap) - count:,} retired-edition passages from {directory.name}.")


RETIRED_FILES = ("books/english.bin", "classics/classic-74846.bin", "classics/classic-10163.bin")


def verify_filtered(directory):
    for name in ("quran/en", *RETIRED_FILES):
        if (directory / name).exists():
            raise ValueError(f"Retired edition in {name}. Rebuild and sync Android.")
    for name in CATALOGS:
        path = directory / name
        if path.exists() and any(row["id"] in EXCLUDED for row in json.loads(path.read_text())):
            raise ValueError(f"Retired edition in {name}. Rebuild and sync Android.")
    for name in ("hybrid", "hybrid-starter"):
        index = directory / name / "index.json"
        if index.exists() and EXCLUDED.intersection(json.loads(index.read_text())["books"]):
            raise ValueError(f"Retired edition in {index}. Rebuild and sync Android.")


def filter_assets(directory):
    target = directory / "quran/en"
    if target.exists():
        shutil.rmtree(target)
    for name in RETIRED_FILES:
        (directory / name).unlink(missing_ok=True)
    for name in CATALOGS:
        path = directory / name
        if path.exists():
            rows = json.loads(path.read_text())
            remaining = [row for row in rows if row["id"] not in EXCLUDED]
            if len(remaining) != len(rows):
                path.write_text(json.dumps(remaining, ensure_ascii=False))
    (directory / "books/kalamullah.json").unlink(missing_ok=True)
    for name in ("hybrid", "hybrid-starter"):
        prune_hybrid(directory / name)


if __name__ == "__main__":
    filter_assets(Path(sys.argv[1]))
