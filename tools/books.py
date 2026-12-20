"""Create an offline catalog. Keep each print edition's own pagination."""

import gzip
import html
import json
import re
import sqlite3
from pathlib import Path

import pymupdf as pdf


def read(f):
    return json.loads(Path(f).read_bytes())


def write(f, data):
    Path(f).write_text(json.dumps(data, ensure_ascii=False))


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
files = ["Holy-Quran-English.pdf", "quran-shareef-with-urdu-translation.pdf"]
d1, d2 = [pdf.open("library/quran/" + f) for f in files]
assert (len(d1), len(d2)) == (1028, 1048)
starts = [n for level, s, n in d1.get_toc() if level == 1 and re.match(r"^\d+\.", s)]
up = read("tools/urdu-pages.json")
assert len(starts) == len(up) == 114
for lang, d, ext in [("en", d1, "png"), ("ur", d2, "webp")]:
    assert all(
        Path(f"public/quran/{lang}/{n}.{ext}").is_file() for n in range(1, len(d) + 1)
    )
index = Path("public/books")
index.mkdir(exist_ok=True)


def pack(file, rows):
    (index / (file + ".bin")).write_bytes(
        gzip.compress(json.dumps(rows, ensure_ascii=False).encode(), mtime=0)
    )


pack("english", [p.get_text() for p in d1])


def datafile(s):
    return gzip.decompress(
        Path(
            "library/quran/quran-shareef-with-urdu-translation_hocr_" + s + ".gz"
        ).read_bytes()
    ).decode()


ocr = datafile("searchtext.txt")
offsets = json.loads(datafile("pageindex.json"))
assert len(offsets) == len(d2)
pack("urdu", [ocr[a:b] for a, b, *_ in offsets])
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
for id, title, length, chap in [
    ("english", "Maulawi Sher Ali", len(d1), starts),
    ("urdu", "Irfan-ul-Quran", len(d2), up),
]:
    add(
        id,
        title,
        "facsimile",
        [
            dict(
                id=id,
                name="Original English PDF" if id == "english" else "Original Urdu PDF",
                count=length,
                chapters=surahs(chap),
                juz=[[s, n] for _, s, n in d2.get_toc() if s.startswith("Juz")]
                if id == "urdu"
                else [],
            )
        ],
        ("English" if id == "english" else "Urdu") + f" translation · {length:,} pages",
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
tf = read("public/tafsir/catalog.json")
pages = [
    [41, 46, 227, 315, 433, 519],
    [5, 117, 165, 256, 318, 375, 437, 465, 493, 518, 581],
    [5, 51, 83, 141, 194, 256, 304, 428, 472, 550, 608, 670, 721],
    [5, 30, 51, 168, 212, 240, 271, 311, 348, 381, 426, 465, 511, 547, 567, 587],
    [
        4,
        32,
        65,
        102,
        126,
        155,
        182,
        220,
        238,
        268,
        292,
        330,
        363,
        412,
        444,
        474,
        499,
        515,
        540,
    ],
    [
        7,
        34,
        52,
        66,
        79,
        91,
        103,
        119,
        132,
        153,
        173,
        199,
        212,
        227,
        241,
        253,
        263,
        269,
        277,
        285,
        293,
        299,
        309,
        315,
        327,
        339,
        349,
        358,
        366,
        374,
        382,
        391,
        398,
        406,
        416,
        422,
        427,
        434,
        442,
        448,
        460,
        466,
        474,
        485,
        496,
        503,
        512,
        527,
        527,
    ],
]
pos = 1
for b, pp in zip(tf[10:], pages):
    b.update(
        name="Volume " + str(b["volume"]),
        count=b["last"],
        chapters=[[f"{i}. {names[i - 1]}", p] for i, p in enumerate(pp, pos)],
    )
    pos += len(pp)
assert pos == 115
add("tafheem", "Tafheem ul Quran", "tafsir", tf[10:], "Urdu · 6 volumes")


def ranges(b):
    return [
        [f"Pages {p}–{min(p + 24, b['count'])}", p]
        for p in range(1, b["count"] + 1, 25)
    ]


for b in tf[:10]:
    b.update(name="Volume " + str(b["volume"]), count=b["last"])
    b["chapters"] = [
        [f"PDF pages {p}–{min(p + 24, b['last'])}", p]
        for p in range(b["first"], b["last"] + 1, 25)
    ]
add(
    "printed",
    "Ibn Kathir · PDF index",
    "tafsir",
    tf[:10],
    "English scans · original pagination",
)
collections = {}
patterns = {
    "musnad": "Musnad Ahmad",
    "1 sahih": "Sahih al-Bukhari · Urdu",
    "al mustadrak": "Al-Mustadrak",
    "jamia": "Jami at-Tirmidhi · Urdu",
    "mishkaat": "Mishkat al-Masabih",
    "musannaf": "Musannaf Ibn Abi Shaybah",
    "sahi bukhari": "Sahih al-Bukhari · Darussalam",
    "sahi muslim": "Sahih Muslim · Darussalam",
    "sahih muslim": "Sahih Muslim · Urdu",
    "sunan abu": "Sunan Abi Dawud · Urdu",
    "sunan ibne": "Sunan Ibn Majah · Urdu",
    "sunan nisai": "Sunan an-Nasa’i · Urdu",
}
for b in read("public/hadith/catalog.json"):
    if b["kind"] == "numbered":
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
    else:
        title = next(t for k, t in patterns.items() if k in b["title"].lower())
        vols = collections.setdefault(title, [])
        b.update(name="Volume " + str(len(vols) + 1), chapters=ranges(b))
        vols.append(b)
for i, (title, vols) in enumerate(collections.items()):
    add(f"archive{i}", title, "scan", vols, f"Urdu scans · {len(vols)} volumes")
assert sum(map(len, collections.values())) == 75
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
