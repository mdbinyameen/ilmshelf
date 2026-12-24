"""Build a first-install subset of the existing hybrid index, with unchanged model weights."""
from array import array
import gzip
import json
from pathlib import Path
import shutil
import sys

STARTER_BOOKS = frozenset((
    "quran", "urdu", "ibn", "tafheem", "printed",
    "bukhari", "muslim", "abudawud", "tirmidhi", "nasai", "ibnmajah",
))
MODEL_FILES = frozenset((
    "tokenizer.json", "refs.bin", "tokens.i8", "scales.f32", "MODEL-CARD.md", "MODEL2VEC-LICENSE.txt",
))
STARTER_PATH = "/hybrid-starter/"


def read_packet(directory, filename):
    with gzip.open(directory / filename, "rt", encoding="utf-8") as stream:
        return json.load(stream)


def write_packet(directory, filename, data):
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    (directory / filename).write_bytes(gzip.compress(payload, compresslevel=6, mtime=0))


def build(source: Path, starter: Path):
    meta = json.loads((source / "index.json").read_text())
    books = meta["books"]
    core = [book for book in books if book in STARTER_BOOKS]
    if not core or books[:len(core)] != core:
        raise ValueError("Starter search books must be a contiguous prefix of the full index")
    starter.mkdir(parents=True)
    for filename in MODEL_FILES:
        shutil.copyfile(source / filename, starter / filename)

    locations = read_packet(source, "locations.bin")
    count = next((i for i, row in enumerate(locations) if row[0] >= len(core)), len(locations))
    if not count or any(row[0] < len(core) for row in locations[count:]):
        raise ValueError("Starter search passages must be a contiguous prefix of the full index")

    for filename, size in (("passages.i8", count * meta["dim"]), ("lengths.u16", count * 2)):
        with (source / filename).open("rb") as stream:
            data = stream.read(size)
        if len(data) != size:
            raise ValueError(f"Truncated search index: {filename}")
        (starter / filename).write_bytes(data)
    lengths = array("H")
    lengths.frombytes((starter / "lengths.u16").read_bytes())
    if sys.byteorder != "little":
        lengths.byteswap()

    write_packet(starter, "locations.bin", locations[:count])
    for start in range(0, count, meta["block"]):
        filename = f"text-{start // meta['block']}.bin"
        if start + meta["block"] <= count:
            shutil.copyfile(source / filename, starter / filename)
        else:
            write_packet(starter, filename, read_packet(source, filename)[:count - start])

    for shard in range(meta["shards"]):
        filename = f"terms-{shard}.bin"
        terms = read_packet(source, filename)
        retained = {}
        for word, posting in terms.items():
            # The full index stores sorted pairs of passage ID and frequency.
            lo, hi = 0, len(posting) // 2
            while lo < hi:
                middle = (lo + hi) // 2
                if posting[2 * middle] < count:
                    lo = middle + 1
                else:
                    hi = middle
            if lo:
                retained[word] = posting[:2 * lo]
        write_packet(starter, filename, retained)

    meta.update(books=core, count=count, average=sum(lengths) / count)
    (starter / "index.json").write_text(json.dumps(meta))
    print(f"Starter enhanced search: {count:,} passages in {len(core)} editions")
