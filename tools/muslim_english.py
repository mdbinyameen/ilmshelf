"""Keep the alternate Sahih Muslim edition in its own numbering system."""
import gzip
import json
from pathlib import Path
import sqlite3
import subprocess

source = Path("library/muslim2")
if not source.exists():
    subprocess.run(["curl", "-fsSL", "https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/the_9_books/muslim.json", "-o", source], check=True)
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE readings(number TEXT UNIQUE, english TEXT, arabic TEXT)")
for entry in json.loads(source.read_bytes())["hadiths"]:
    en = entry["english"]
    text = (en["narrator"] + " " + en["text"]).strip()
    if text:
        db.execute("INSERT INTO readings VALUES(?,?,?)", (str(entry["idInBook"]), text, entry["arabic"]))
db.commit()
assert db.execute("SELECT count(*) FROM readings").fetchone()[0] == 7458
Path("public/study/muslim-en.bin").write_bytes(gzip.compress(db.serialize(), mtime=0))
