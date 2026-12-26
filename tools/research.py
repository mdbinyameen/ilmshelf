"""Build a local SQLite reference library and a compact offline mobile index."""

import gzip, json, sqlite3, subprocess
from corrections import hide_wrong
from research_packets import pack, write_packets
from pathlib import Path

root = Path("library/research")
out = Path("public/research")
for directory in [root, out]:
    directory.mkdir(parents=True, exist_ok=True)


def fetch(url):
    path = root / url.split("/")[-1]
    if not path.exists():
        tmp = path.with_suffix(".part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", url, "-o", tmp], check=True)
        tmp.replace(path)
    return path


catalog = json.loads(Path("public/books/catalog.json").read_bytes())
db = sqlite3.connect(root / "records.sqlite")
db.executescript("""
DROP TABLE IF EXISTS records;
CREATE TABLE records(id INTEGER PRIMARY KEY, category TEXT, source TEXT, title TEXT, body TEXT, info TEXT, url TEXT);
DROP TABLE IF EXISTS lookup;
CREATE VIRTUAL TABLE lookup USING fts5(title,body,content='records',content_rowid='id');
""")


def add(category, source, title, body, info="", url=""):
    db.execute(
        "INSERT INTO records(category,source,title,body,info,url) VALUES(?,?,?,?,?,?)",
        (category, source, title, body, info, url),
    )


# Fatwa pages are external references only. The offline corpus contains no copied
# provider answers. Quran, Tafsir and Hadith entries remain available offline.
for i, chapter in enumerate(json.load(open("public/quran/verses.json")), 1):
    for j, (ar, en, ur) in enumerate(chapter, 1):
        add(
            "Quran",
            f"Quran · {i}:{j}",
            catalog[0]["vols"][0]["chapters"][i - 1][0],
            en + "\n\n" + ar + "\n\n" + ur,
            "QuranEnc.com · English Rowwad and Urdu Junagarhi editions",
        )
for i in range(1, 115):
    for g in json.load(gzip.open(f"public/tafsir/text/{i}.bin")):
        add(
            "Tafsir",
            f"Ibn Kathir · {i}:{g['first']}–{g['last']}",
            catalog[0]["vols"][0]["chapters"][i - 1][0],
            g["text"],
        )
for b in json.load(open("public/books/editions.json")):
    category = "Tafsir" if b["original"] == "tafheem" else "Hadith"
    for v in b["vols"]:
        source = sqlite3.connect(":memory:")
        source.deserialize(gzip.open(f"public/hadith/{v['id']}.bin").read())
        for n, ur, ar in source.execute("SELECT number,urdu,arabic FROM readings"):
            title = next(
                title for title, start in reversed(v["chapters"]) if start <= int(n)
            )
            ref = ur.split()[0] if ur else "§" + n
            add(
                category,
                b["title"] + " · " + ref,
                title,
                "\n\n".join(filter(None, [ar, ur])),
                "Maududi · Some digital footnotes are incomplete."
                if ur
                else "OpenITI · Digital section",
                b["credit"],
            )
        source.close()
for b in (book for book in catalog if book["kind"] == "numbered"):
    code = b["id"]
    en = json.load(
        fetch(
            f"https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/eng-{code}.json"
        ).open()
    )
    translations = {str(h["hadithnumber"]): h for h in hide_wrong("english", code, en["hadiths"])}
    source = sqlite3.connect(":memory:")
    source.deserialize(gzip.open(f"public/hadith/{code}.bin").read())
    for n, ur, ar in source.execute("SELECT number,urdu,arabic FROM readings"):
        h = translations.get(str(n), {})
        title = (
            en["metadata"]["sections"].get(str(h.get("reference", {}).get("book")), "")
            or b["title"]
        )
        grades = " · ".join(f"{x['name']} — {x['grade']}" for x in h.get("grades", []))
        add(
            "Hadith",
            b["title"] + " · " + str(n),
            title,
            "\n\n".join(filter(None, [h.get("text"), ar, ur])),
            grades,
        )
    source.close()
db.execute("INSERT INTO lookup(lookup) VALUES('rebuild')")
db.commit()
print(
    db.execute("SELECT category,count(*) FROM records GROUP BY category").fetchall(),
    flush=True,
)


# Postings point into small gzip packets, so the phone never opens the full database.
daily, removed = write_packets(
    out, db.execute("SELECT category,source,title,body,info,url FROM records ORDER BY id")
)
assert not removed, "Unexpected excluded records in generated SQLite database"
pack(out, "daily-sources.bin", daily)
