"""Validate the two archives and build a searchable SQLite master and mobile volumes."""

import gzip
import json
import re
import sqlite3
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote
from xml.etree import ElementTree as ET

import tafheem as ur
import tafsir as en
from archive_files import valid

starts = [1, 697, 1321, 1871, 2539, 3165, 3869, 4589, 5283, 5945]


def source(work, name):
    path = work.folder / name
    if not valid(path, work.files[name]):
        raise ValueError("Missing or damaged " + name)
    return path


def count(path):
    info = subprocess.check_output(["pdfinfo", path], text=True)
    return int(re.search(r"^Pages:\s+(\d+)", info, re.M)[1])


def english():
    text = []
    for _, page in ET.iterparse(source(en, en.xml)):
        if page.tag != "OBJECT":
            continue
        assert page.get("usemap") == "English_%04d.djvu" % len(text)
        text.append(
            "\n\n".join(
                " ".join(w.text or "" for w in p.iter("WORD"))
                for p in page.iter("PARAGRAPH")
            ).strip()
        )
        page.clear()
    assert len(text) == count(source(en, en.pdf)) == 6610
    for first in starts:
        assert "ABRIDGED" in text[first + 3][:100]
    return text


def urdu(pdf):
    def read(suffix):
        return gzip.decompress(
            source(ur, pdf[:-4] + "_hocr_" + suffix).read_bytes()
        ).decode()

    text = read("searchtext.txt.gz")
    index = json.loads(read("pageindex.json.gz"))
    assert count(source(ur, pdf)) == len(index)
    last = 0
    for a, b, *_ in index:
        assert a == last and a <= b <= len(text)
        yield text[a:b].strip()
        last = b
    assert last == len(text)


def previews(scan_only):
    folder = Path("public/tafsir/scans")
    folder.mkdir(parents=True, exist_ok=True)
    linked = set(json.loads(Path("tafsir-links.json").read_text()).values())
    scans = [(en.folder / en.pdf, n, str(n)) for n in sorted(linked | set(starts))]
    scans.extend(
        (ur.folder / pdf, 1, "ur" + str(i)) for i, pdf in enumerate(ur.books, 1)
    )
    for code, page in scan_only:
        if code.startswith("ur") and page > 1:
            scans.append(
                (ur.folder / ur.books[int(code[2:]) - 1], page, f"{code}-{page}")
            )
        if code.startswith("en") and page not in linked and page not in starts:
            scans.append((en.folder / en.pdf, page, str(page)))
    for source_pdf, n, filename in scans:
        subprocess.run(
            [
                "pdftoppm",
                "-singlefile",
                "-f",
                str(n),
                "-scale-to",
                "1650",
                "-jpeg",
                "-jpegopt",
                "quality=88",
                source_pdf,
                folder / filename,
            ],
            check=True,
        )


def build(text):
    mobile = Path("public/tafsir")
    mobile.mkdir(exist_ok=True, parents=True)
    db = sqlite3.connect(en.folder / "building.sqlite")
    db.executescript("""
 DROP TABLE IF EXISTS search;
 DROP TABLE IF EXISTS pages;
 DROP TABLE IF EXISTS volumes;
 CREATE TABLE volumes(id TEXT PRIMARY KEY,volume INTEGER,language TEXT,title TEXT,url TEXT,first_page INTEGER,last_page INTEGER,sha1 TEXT);
 CREATE TABLE pages(id INTEGER PRIMARY KEY,volume TEXT REFERENCES volumes(id),page INTEGER,text TEXT,ocr TEXT,UNIQUE(volume,page));
 """)
    catalog = []

    def add(work, lang, no, pdf, first, records):
        code = lang + str(no)
        url = "https://archive.org/details/" + work.item
        if lang == "ur":
            url += "/" + quote(pdf[:-4])
        title = "Tafsir Ibn Kathir (Abridged)" if lang == "en" else "Tafheem ul Quran"
        last = first + len(records) - 1
        catalog.append(
            dict(
                id=code,
                lang=lang,
                volume=no,
                title=title,
                first=first,
                last=last,
                url=url,
            )
        )
        db.execute(
            "INSERT INTO volumes VALUES(?,?,?,?,?,?,?,?)",
            (code, no, lang, title, url, first, last, work.files[pdf]["sha1"]),
        )
        pack = sqlite3.connect(":memory:")
        pack.execute(
            "CREATE TABLE readings(page INTEGER PRIMARY KEY,text TEXT,ocr TEXT)"
        )
        for n, t in enumerate(records, first):
            method = "Archive OCR"
            alt = (
                work.folder
                / "tesseract"
                / (f"{n}.txt" if lang == "en" else f"{Path(pdf).stem}-{n}.txt")
            )
            if not t and alt.exists():
                t = alt.read_text().strip()
                method = "Local OCR"
            if not t:
                method = "Scan only"
            pack.execute("INSERT INTO readings VALUES(?,?,?)", (n, t, method))
            db.execute(
                "INSERT INTO pages(volume,page,text,ocr) VALUES(?,?,?,?)",
                (code, n, t, method),
            )
        pack.commit()
        data = gzip.compress(pack.serialize(), mtime=0, compresslevel=5)
        pack.close()
        check = sqlite3.connect(":memory:")
        check.deserialize(gzip.decompress(data))
        assert (
            check.execute("select * from readings order by page").fetchall()
            == db.execute(
                "select page,text,ocr from pages where volume=? order by page", (code,)
            ).fetchall()
        )
        check.close()
        (mobile / (code + ".bin")).write_bytes(data)

    for i, start in enumerate(starts):
        end = starts[i + 1] - 1 if i < 9 else len(text)
        add(en, "en", i + 1, en.pdf, start, text[start - 1 : end])
    for i, pdf in enumerate(ur.books, 1):
        add(ur, "ur", i, pdf, 1, list(urdu(pdf)))
    db.executescript("""
 CREATE TABLE IF NOT EXISTS ayah_links(reference TEXT PRIMARY KEY,page INTEGER);
 DELETE FROM ayah_links;
 CREATE VIRTUAL TABLE search USING fts5(text,content='pages',content_rowid='id');
 INSERT INTO search(search) VALUES('rebuild');
 INSERT INTO search(search,rank) VALUES('integrity-check',1);
 """)
    for ref, page in json.loads(Path("tafsir-links.json").read_text()).items():
        assert (
            db.execute(
                "SELECT count(*) FROM pages WHERE volume LIKE 'en%' AND page=?", (page,)
            ).fetchone()[0]
            == 1
        )
        db.execute("INSERT INTO ayah_links VALUES(?,?)", (ref, page))
    db.commit()
    assert db.execute("pragma integrity_check").fetchone() == ("ok",)
    assert not db.execute("pragma foreign_key_check").fetchall()
    print(
        db.execute(
            "SELECT language,ocr,count(*) FROM pages JOIN volumes v ON pages.volume=v.id GROUP BY language,ocr"
        ).fetchall()
    )
    previews(db.execute("SELECT volume,page FROM pages WHERE ocr='Scan only'"))
    db.close()
    (en.folder / "building.sqlite").replace(en.folder / "commentary.sqlite")
    (mobile / "catalog.json").write_text(json.dumps(catalog, indent=2))


if __name__ == "__main__":
    text = english()
    if "--missing" in sys.argv:
        Path(".tools").mkdir(exist_ok=True)
        Path(".tools/missing").write_text(
            "\n".join(str(n) for n, t in enumerate(text, 1) if not t)
        )
    else:
        build(text)
