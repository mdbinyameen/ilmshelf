"""Compare every mobile row with the master and check full-text search."""

import gzip
import json
import sqlite3
from pathlib import Path

mobile = Path("public/hadith")
db = sqlite3.connect("file:library/nur.sqlite?mode=ro", uri=True)
catalog = json.loads((mobile / "catalog.json").read_text())
assert len(catalog) == db.execute("SELECT COUNT(*) FROM volumes").fetchone()[0] == 81
for v in catalog:
    pack = sqlite3.connect(":memory:")
    pack.deserialize(gzip.decompress((mobile / (v["id"] + ".bin")).read_bytes()))
    assert pack.execute("PRAGMA integrity_check").fetchone() == ("ok",)
    rows = pack.execute(
        "SELECT number,urdu,arabic FROM readings ORDER BY rowid"
    ).fetchall()
    assert len(rows) == v["count"]
    assert (
        rows
        == db.execute(
            "SELECT number,urdu,arabic FROM entries WHERE volume=? ORDER BY id",
            (v["id"],),
        ).fetchall()
    )
    pack.close()
assert (
    db.execute("SELECT count(*) FROM search WHERE search MATCH 'رسول'").fetchone()[0]
    > 100
)
print("All mobile rows and FTS test passed")
print(
    "Pages, empty OCR:",
    db.execute(
        "SELECT count(*),sum(length(trim(ocr,char(10)||' '))=0) FROM pages"
    ).fetchone(),
)
print(
    "Numbered, missing Urdu, missing Arabic:",
    db.execute("SELECT count(*),sum(urdu=''),sum(arabic='') FROM hadiths").fetchone(),
)
