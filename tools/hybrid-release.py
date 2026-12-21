"""Prepare the public build with the pre-existing corpus, excluding local PDF imports."""
import gzip
import json
import os
from pathlib import Path
import shutil

source = Path("public")
target = Path(".tools/release-public")
target.mkdir(parents=True, exist_ok=True)

def copy(src, dest):
    if dest.exists():
        dest.unlink()
    os.link(src, dest)

for path in source.rglob("*"):
    relative = path.relative_to(source)
    if not path.is_file() or relative.parts[0] == "hybrid":
        continue
    if relative.parts[0] == "books" and (relative.parts[1].startswith(("kl-","islamic-bulletin-"))
                                         or relative.name == "kalamullah.json"):
        continue
    dest = target / relative
    dest.parent.mkdir(parents=True, exist_ok=True)
    copy(path, dest)

src = source / "hybrid"
out = target / "hybrid"
out.mkdir(exist_ok=True)
meta = json.loads((src / "index.json").read_text())
ids = [book for book in meta["books"] if not book.startswith("kl-")]
assert meta["books"][:len(ids)] == ids, "Optional books must follow the base catalog"
locations = json.loads(gzip.decompress((src / "locations.bin").read_bytes()))
count = next((i for i, row in enumerate(locations) if row[0] >= len(ids)), len(locations))

def pack(name, data):
    (out / name).write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(",",":")).encode(),
                                           compresslevel=3,mtime=0))

for filename in ("tokens.i8", "scales.f32", "tokenizer.json", "MODEL2VEC-LICENSE.txt", "MODEL-CARD.md"):
    if (src / filename).exists():
        copy(src / filename, out / filename)
for n in range((count + meta["block"] - 1)//meta["block"]):
    name = f"text-{n}.bin"
    retained = min(meta["block"], count - n*meta["block"])
    if retained == meta["block"]:
        copy(src / name,out / name)
    else:
        if (out / name).exists():
            (out / name).unlink()
        pack(name,json.loads(gzip.decompress((src/name).read_bytes()))[:retained])
for n in range(meta["shards"]):
    name = f"terms-{n}.bin"
    terms = json.loads(gzip.decompress((src / name).read_bytes()))
    kept = {}
    for term, entries in terms.items():
        lo, hi = 0, len(entries)//2
        while lo < hi:
            middle = (lo+hi)//2
            if entries[2*middle] < count:
                lo = middle+1
            else:
                hi = middle
        if lo:
            kept[term] = entries[:2*lo]
    pack(name,kept)
pack("locations.bin", locations[:count])
with (src / "passages.i8").open("rb") as file:
    (out / "passages.i8").write_bytes(file.read(count * meta["dim"]))
with (src / "lengths.u16").open("rb") as file:
    lengths = file.read(count*2)
(out / "lengths.u16").write_bytes(lengths)
import array
values = array.array("H")
values.frombytes(lengths)
meta.update(books=ids,count=count,average=sum(values)/count)
(out / "index.json").write_text(json.dumps(meta))
assert not (target / "books/kalamullah.json").exists()
print(f"Public corpus {count:,} passages across {len(ids)} catalog entries")
