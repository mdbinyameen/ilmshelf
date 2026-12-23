"""Write and verify the offline research corpus, excluding IslamQA.info copies."""
import collections
import gzip
import json
import os
import re
import unicodedata
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

PACKET_SIZE = 64
SCHEMA = {"version": 2, "islamqaInfo": "external-link-only"}
DERIVED = re.compile(r"(?:\d+|i\d+|bounds|institutions|headings|source-policy)\.bin")
INSTITUTIONS = ()
# Provider pages are links only until a written redistribution licence is recorded.
EXTERNAL_ONLY_PROVIDERS = ("London Fatwa Council", "British Fatwa Council", "Dar al-Ifta Egypt")


def is_excluded(source, url):
    host = (urlsplit(url).hostname or "").lower().rstrip(".")
    return (
        any(source.startswith(provider) for provider in EXTERNAL_ONLY_PROVIDERS)
        or source.lower().startswith("islamqa.info")
        or any(host == domain or host.endswith("." + domain) for domain in
               ("britishfatwacouncil.org", "londonfatwacouncil.org", "dar-alifta.org"))
        or host == "islamqa.info"
        or host.endswith(".islamqa.info")
    )


def terms(text):
    s = unicodedata.normalize("NFKD", text).lower()
    s = re.sub("[\u0640\u064b-\u065f\u0670\u200b-\u200f]", "", s)
    return set(
        re.findall(
            "[a-z0-9\u0621-\u06ff]+", s.translate(str.maketrans("ٱيىكه", "اییکہ"))
        )
    )


def read(out, name):
    return json.loads(gzip.decompress((out / name).read_bytes()))


def pack(out, name, data):
    (out / name).write_bytes(
        gzip.compress(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode(),
            compresslevel=4,
            mtime=0,
        )
    )


def numeric_packets(out):
    return sorted(out.glob("[0-9]*.bin"), key=lambda p: int(p.stem))


def write_packets(out, rows):
    # Invalidate old data up front: previous longer corpora leave unreferenced
    # packets behind unless they are explicitly removed before packaging.
    for path in out.iterdir():
        if DERIVED.fullmatch(path.name):
            path.unlink()
    index = collections.defaultdict(list)
    chunk, headings, daily = [], [], []
    bounds, institutions = {}, {}
    removed = 0
    kept = 0
    for row in rows:
        category, source, title, body, info, url = row
        if is_excluded(source, url):
            removed += 1
            continue
        key = kept
        kept += 1
        bounds.setdefault(category, [key, key])[1] = key
        if category == "Fatwa":
            headings.append([key, title])
            if len(daily) < 500 and url and 28 < len(title) < 130:
                daily.append([key, source, title, url])
            for institution in INSTITUTIONS:
                if source.startswith(institution):
                    institutions.setdefault(institution, [key, key])[1] = key
                    break
        for word in terms(source + " " + title + " " + body + " " + info):
            if len(word) > 1 or word.isdigit():
                index[word].append(key)
        chunk.append(row)
        if len(chunk) == PACKET_SIZE:
            pack(out, f"{key // PACKET_SIZE}.bin", chunk)
            chunk = []
    if chunk:
        pack(out, f"{(kept - 1) // PACKET_SIZE}.bin", chunk)
    buckets = [{} for _ in range(128)]
    for word, ids in index.items():
        for i in range(len(ids) - 1, 0, -1):
            ids[i] -= ids[i - 1]
        n = 0
        for c in word:
            n = (n * 31 + ord(c)) % 128
        buckets[n][word] = ids
    for i, bucket in enumerate(buckets):
        pack(out, f"i{i}.bin", bucket)
    pack(out, "bounds.bin", bounds)
    pack(out, "institutions.bin", institutions)
    pack(out, "headings.bin", headings)
    return daily, removed


def migrate(out):
    """Migrate an already-built corpus locally, without refetching any source."""
    packets = numeric_packets(out)
    if not packets:
        raise ValueError("No source research packets found")
    cards, _ = read(out, "daily.bin")
    rows = (row for path in packets for row in read(out, path.name))
    # Keep in-progress packets out of the Vite public directory.
    parent = out.resolve().parent
    public_dir = Path(os.environ.get("NIBRAS_PUBLIC_DIR", "public")).resolve()
    staging_parent = parent.parent if parent == public_dir or parent.name == "public" else parent
    with TemporaryDirectory(prefix=".research-migrate-", dir=staging_parent) as tmp:
        staged = Path(tmp)
        daily, removed = write_packets(staged, rows)
        pack(staged, "daily.bin", [cards, daily])
        pack(staged, "source-policy.bin", SCHEMA)
        verify(staged)
        (out / "source-policy.bin").unlink(missing_ok=True)
        for path in out.iterdir():
            if DERIVED.fullmatch(path.name) or path.name == "daily-sources.bin":
                path.unlink()
        for path in staged.iterdir():
            if path.name != "source-policy.bin":
                path.replace(out / path.name)
        (staged / "source-policy.bin").replace(out / "source-policy.bin")
    return removed


def verify(out):
    if read(out, "source-policy.bin") != SCHEMA:
        raise ValueError("Stale research corpus; regenerate or migrate before building")
    bounds = read(out, "bounds.bin")
    packets = numeric_packets(out)
    count = max(end for _, end in bounds.values()) + 1
    if len(packets) != (count + PACKET_SIZE - 1) // PACKET_SIZE:
        raise ValueError("Stale or missing research packet")
    for i, path in enumerate(packets):
        rows = read(out, path.name)
        if path.stem != str(i) or len(rows) != min(PACKET_SIZE, count - PACKET_SIZE * i):
            raise ValueError(f"Invalid research packet: {path.name}")
        for category, source, title, body, info, url in rows:
            if is_excluded(source, url):
                raise ValueError(f"Excluded provider in research packet: {path.name}")
    _, daily = read(out, "daily.bin")
    if any(is_excluded(source, url) for _, source, _, url in daily):
        raise ValueError("Excluded provider in daily research cards")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["migrate", "verify"])
    parser.add_argument("directory", type=Path, nargs="?", default=Path("public/research"))
    args = parser.parse_args()
    if args.action == "migrate":
        print(f"Removed {migrate(args.directory):,} IslamQA.info research records")
    else:
        verify(args.directory)
        print("Verified research corpus excludes IslamQA.info copies")
