"""Build one archival SQLite database plus small mobile SQLite files."""

import gzip
import json
import pathlib
import re
import sqlite3
import subprocess
import tempfile
import urllib.parse

from archive_files import valid
from download import books, files, item, root

out = pathlib.Path("public/hadith")
out.mkdir(parents=True, exist_ok=True)
catalog = []
titles = {
    "bukhari": "Sahih al-Bukhari",
    "muslim": "Sahih Muslim",
    "abudawud": "Sunan Abi Dawud",
    "tirmidhi": "Jami at-Tirmidhi",
    "nasai": "Sunan an-Nasa’i",
    "ibnmajah": "Sunan Ibn Majah",
}
source = "https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/"


def edition(code):
    path = root / (code + ".json")
    if not path.exists():
        subprocess.run(
            ["curl", "--retry", "3", "-fsSL", source + path.name, "-o", path],
            check=True,
        )
    data = json.loads(path.read_bytes())
    return {str(x["hadithnumber"]): x for x in data["hadiths"]}


def natural(s):
    return [int(x) if x.isdigit() else x.lower() for x in re.split(r"(\d+)", s)]


def get_pages(name):
    pdf = root / name
    if not valid(pdf, files[name]):
        raise ValueError("Missing or damaged PDF " + name)
    info = subprocess.check_output(["pdfinfo", pdf], text=True)
    total = int(re.search(r"^Pages:\s+(\d+)", info, re.M)[1])

    def read(suffix):
        file = root / (pdf.stem + "_hocr_" + suffix)
        if not valid(file, files[file.name]):
            raise ValueError("Damaged OCR " + file.name)
        return gzip.decompress(file.read_bytes()).decode()

    text = read("searchtext.txt.gz")
    offsets = json.loads(read("pageindex.json.gz"))
    if len(offsets) != total:
        raise ValueError((name, total, len(offsets)))
    rows = []
    last = 0
    for i, (a, b, _, _) in enumerate(offsets, 1):
        assert a == last and a <= b <= len(text)
        rows.append((str(i), text[a:b], None))
        last = b
    assert last == len(text)
    return rows


def add(db, key, title, kind, url, rows, sha=None):
    db.execute(
        "INSERT INTO volumes VALUES(?,?,?,?,?,?)",
        (key, title, kind, url, len(rows), sha),
    )
    db.executemany(
        "INSERT INTO entries(volume,number,urdu,arabic) VALUES(?,?,?,?)",
        ((key, *r) for r in rows),
    )
    # Each pack opens independently. No need to load the entire archive into a phone's RAM.
    with sqlite3.connect(":memory:") as pack:
        pack.execute(
            "CREATE TABLE readings(number TEXT UNIQUE, urdu TEXT, arabic TEXT)"
        )
        pack.executemany("INSERT INTO readings VALUES(?,?,?)", rows)
        pack.commit()
        packed = gzip.compress(pack.serialize(), compresslevel=3, mtime=0)
        (out / (key + ".bin")).write_bytes(packed)
    pack.close()
    catalog.append(dict(id=key, title=title, kind=kind, url=url, count=len(rows)))
    print(key, len(rows), title, flush=True)


def build():
    target = root / "nur.sqlite"
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        temp = pathlib.Path(tmp) / "nur.sqlite"
        db = sqlite3.connect(temp)
        db.executescript("""
        PRAGMA foreign_keys=ON;
        CREATE TABLE volumes(id TEXT PRIMARY KEY,title TEXT,kind TEXT,source TEXT,count INTEGER,pdf_sha1 TEXT);
        CREATE TABLE entries(id INTEGER PRIMARY KEY,volume TEXT REFERENCES volumes(id),number TEXT,urdu TEXT,arabic TEXT,UNIQUE(volume,number));
        CREATE VIEW pages AS SELECT volume,CAST(number AS INTEGER) AS page,urdu AS ocr FROM entries WHERE arabic IS NULL;
        CREATE VIEW hadiths AS SELECT volume,number,urdu,arabic FROM entries WHERE arabic IS NOT NULL;
        """)
        for key, title in titles.items():
            ur, ar = edition("urd-" + key), edition("ara-" + key)
            rows = []
            for n in sorted(ur.keys() | ar.keys(), key=float):
                a, u = ar.get(n, {}), ur.get(n, {})
                if a and u:
                    assert a.get("reference") == u.get("reference")
                texts = [r.get("text", "").strip() for r in [u, a]]
                if any(texts) and n != "0":
                    rows.append((n, *texts))
            add(db, key, title, "numbered", source + "urd-" + key + ".json", rows)
        assert len(books) == 75
        for name in sorted(books, key=natural):
            stem = name[:-4]
            url = (
                "https://archive.org/details/"
                + item
                + "/"
                + urllib.parse.quote(stem, safe="")
            )
            add(
                db,
                "scan-" + files[name]["sha1"][:12],
                stem,
                "scan",
                url,
                get_pages(name),
                files[name]["sha1"],
            )
        db.executescript("""
        CREATE VIRTUAL TABLE search USING fts5(urdu,arabic,content='entries',content_rowid='id');
        INSERT INTO search(search) VALUES('rebuild');
        INSERT INTO search(search,rank) VALUES('integrity-check',1);
        """)
        db.commit()
        assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        db.close()
        temp.replace(target)
        (out / "catalog.json").write_text(
            json.dumps(catalog, ensure_ascii=False, indent=2)
        )


if __name__ == "__main__":
    build()
