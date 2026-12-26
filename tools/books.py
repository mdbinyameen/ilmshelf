"""Create an offline catalog. Keep each print edition's own pagination."""

import gzip
import html
import json
import re
import sqlite3
from pathlib import Path


def read(f):
    return json.loads(Path(f).read_bytes())


def write(f, data):
    path = Path(f)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False))


names = read("tools/surah-names.json")
arabic = read("library/quran/uthmani.json")["verses"]


def translation(k):
    data = read(f"library/quran/{k}.json")["translations"]
    assert len(data) == 6236

    def clean(s):
        return html.unescape(
            re.sub("<[^>]+>", "", re.sub(r"<sup.*?</sup>", "", s, flags=re.S))
        ).strip()

    return [clean(r["text"]) for r in data]


en, ur = translation(20), translation(54)
counts = read("public/tafsir/text/counts.json")
assert (
    len(arabic) == len(en) == len(ur) == sum(counts) == 6236
    and len(counts) == len(names) == 114
)
q = []
i = 0
for n, c in enumerate(counts, 1):
    a = []
    for v in range(1, c + 1):
        assert arabic[i]["verse_key"] == f"{n}:{v}" and en[i] and ur[i]
        a.append([arabic[i]["text_uthmani"], en[i], ur[i]])
        i += 1
    q.append(a)
write("public/quran/verses.json", q)
index = Path("public/books")
index.mkdir(exist_ok=True)


books = []


def add(id, title, kind, vols, desc):
    books.append(dict(id=id, title=title, kind=kind, vols=vols, desc=desc))


def surahs(pages):
    return [[f"{n}. {names[n - 1]}", p] for n, p in enumerate(pages, 1)]


add(
    "quran",
    "The Holy Quran",
    "quran",
    [dict(id="quran", name="Arabic · English · Urdu", chapters=surahs(range(1, 115)))],
    "6,236 ayahs · 114 surahs",
)
breaks = [
    (1, 1),
    (2, 253),
    (4, 148),
    (7, 1),
    (11, 1),
    (17, 39),
    (24, 1),
    (33, 51),
    (45, 1),
    (64, 1),
    (115, 1),
]
iv = []
for i, ((s, v), (e, a)) in enumerate(zip(breaks, breaks[1:]), 1):
    iv.append(
        dict(
            name=f"Volume {i}",
            id="digital" + str(i),
            chapters=[
                [
                    f"{n}. {names[n - 1]}",
                    n,
                    v if n == s else 1,
                    a - 1 if n == e else counts[n - 1],
                ]
                for n in range(s, e + int(a > 1))
            ],
        )
    )
add("ibn", "Tafsir Ibn Kathir", "digital", iv, "English & Arabic · 10 volumes")
for b in read("public/hadith/catalog.json"):
    src = read("library/urd-" + b["id"] + ".json")
    chapters = src["metadata"]["sections"]
    refs = {
        str(x["hadithnumber"]): str(x["reference"]["book"]) for x in src["hadiths"]
    }
    packdb = sqlite3.connect(":memory:")
    packdb.deserialize(
        gzip.decompress(Path("public/hadith/" + b["id"] + ".bin").read_bytes())
    )
    by = {}
    for row, n in packdb.execute(
        "select rowid,number from readings order by rowid"
    ):
        k = refs[n]
        by.setdefault(k, [chapters.get(k) or "Section " + k, row])
    b.update(name="Arabic & Urdu", chapters=list(by.values()))
    add(
        b["id"],
        b["title"],
        "numbered",
        [b],
        f"{len(by)} sections · {b['count']:,} entries",
    )
write(index / "catalog.json", books)
Path("library/tafsir/reading/Index.json").write_bytes(
    (index / "catalog.json").read_bytes()
)
print(
    len(books),
    sum(
        len(v["chapters"]) for b in books if b["kind"] == "numbered" for v in b["vols"]
    ),
)
