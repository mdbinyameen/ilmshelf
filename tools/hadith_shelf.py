"""Add parallel Arabic and English editions to the searchable offline shelf."""
import gzip
import json
from pathlib import Path
import sqlite3
import subprocess

dest = Path("public/classics")
catalog = dest / "catalog.json"
books = [b for b in json.loads(catalog.read_text()) if not b["id"].startswith("collection-")]
base = "https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/"


def edition(name):
    path = Path("library", name + ".json")
    if not path.exists():
        subprocess.run(["curl", "-fsSL", "--retry", "2", base + path.name,
                        "-o", str(path) + ".part"], check=True)
        Path(str(path) + ".part").replace(path)
    return json.loads(path.read_bytes())


for slug in ("nawawi", "qudsi", "dehlawi", "malik"):
    english = edition("eng-" + slug)
    arabic = edition("ara-" + slug)
    title = english["metadata"]["name"]
    key = "collection-" + slug
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE readings(page INTEGER PRIMARY KEY, text TEXT, method TEXT)")
    chapters = []
    last = None
    page = 0
    for en, ar in zip(english["hadiths"], arabic["hadiths"], strict=True):
        number = en["hadithnumber"]
        assert number == ar["hadithnumber"]
        if not en["text"].strip() and not ar["text"].strip():
            continue
        page += 1
        section = str(en["reference"]["book"])
        if section != last:
            chapters.append([english["metadata"]["sections"][section] or title, page])
            last = section
        source = ar["text"].strip() or "Arabic text unavailable for this entry."
        translation = en["text"].strip() or "English text unavailable for this entry."
        text = f"Hadith {number}\n\n{source}\n\n{translation}"
        db.execute("INSERT INTO readings VALUES (?, ?, 'digital')", (page, text))
    db.commit()
    (dest / (key + ".bin")).write_bytes(gzip.compress(db.serialize(), mtime=0))
    books.append(dict(id=key, title=title, kind="imported", collection="Hadith studies",
                      desc=f"Arabic and English · {page} entries",
                      vols=[dict(id=key, name=title, first=1, count=page, chapters=chapters,
                                 classic=True, url=base + "eng-" + slug + ".json")]))
    print(title, page)
catalog.write_text(json.dumps(books, ensure_ascii=False, indent=2) + "\n")
