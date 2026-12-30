"""Hide or correct known mistakes in the source texts. Each one in text-corrections.json was read against the Arabic."""
import gzip
import json
import re
import sqlite3
from pathlib import Path

LIST = json.loads(Path(__file__).with_name("text-corrections.json").read_text())


# Tags such as <ہیڈنگ 2>, a link in the place of an ayah number, and a broken line break.
STRAY = re.compile(r"\s*(?:﴿\s*<[^<>]*>\s*﴾(?:\s*﴾)?|</?[^<>]*[\u0600-\u06ff][^<>]*>|>br>)")


def hide_wrong(language, book, hadiths):
    """Remove stray code, and blank a translation that belongs to another hadith or stops early, so the app says it is unavailable."""
    wrong = set(LIST["hide"][language].get(book, []))
    for hadith in hadiths:
        hadith["text"] = STRAY.sub("", hadith["text"] or "")
        if str(hadith["hadithnumber"]) in wrong:
            hadith["text"] = ""
            wrong.remove(str(hadith["hadithnumber"]))
    assert not wrong, f"{book} has no hadith {sorted(wrong)}"
    return hadiths


def hide_selected(language, rows):
    """Blank a title or text of the selected hadith that belongs to another hadith or stops early."""
    by_id = {row["id"]: row for row in rows}
    for number, fields in LIST["selected"].get(language, {}).items():
        for field in fields:
            assert by_id[number][field], (language, number, field)
            by_id[number][field] = ""
    return rows


def hide_ayahs(key, chapters, source="QuranEnc"):
    """Say so where a Quran translation has the words of another ayah, stops early or has a wrong word."""
    for place in LIST["ayahs"].get(key, []):
        surah, ayah = map(int, place.split(":"))
        chapters[surah - 1][ayah - 1] = f"We found a mistake in the published translation of this ayah and reported it to {source}. It is not shown while it is being reviewed."
    return chapters


def load(path):
    return json.loads(gzip.decompress(path.read_bytes()))


def save(path, data, **options):
    path.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, **options).encode(), mtime=0))


def words(study):
    """Correct single words, and the Tajweed colours of a damaged ayah. Safe to run again."""
    notes = load(study / "word-notes.bin")
    for place, fix in LIST["words"].items():
        surah, ayah, word = map(int, place.split(":"))
        path = study / f"{surah}.bin"
        rows = load(path)
        entry, note = rows[ayah - 1][1][word - 1], notes[surah - 1][ayah - 1][word - 1]
        if "arabic" in fix:
            entry[0], note[3] = fix["arabic"], fix["arabic"].split()[0]
        entry[1] = fix.get("english", entry[1])
        note[0] = fix.get("urdu", note[0])
        save(path, rows)
    save(study / "word-notes.bin", notes, separators=(",", ":"))
    # The source lost one tag in this ayah. The colour is the one it gives the same word in 10:38.
    for place, segments in LIST["tajweed"].items():
        surah, ayah = map(int, place.split(":"))
        path = study / f"{surah}.bin"
        rows = load(path)
        rows[ayah - 1][0] = segments
        save(path, rows)


def collections(classics):
    """Correct the small collections in place. Safe to run again."""
    fixes = LIST["collections"]
    for path in classics.glob("collection-*.bin"):
        slug = path.stem.removeprefix("collection-")
        wrong = set(LIST["hide"]["english"].get(slug, []))
        db = sqlite3.connect(":memory:")
        db.deserialize(gzip.decompress(path.read_bytes()))
        for page, text in db.execute("SELECT page, text FROM readings").fetchall():
            number = text.split("\n", 1)[0].removeprefix("Hadith ")
            new = text.replace("<br>", "\n").replace("<br/>", "\n").replace("<br />", "\n")
            for book, old, right in fixes:
                if book == path.stem:
                    new = new.replace(old, right)
            if number in wrong:
                new = "\n\n".join([*new.split("\n\n")[:2], "English text unavailable for this entry."])
            if new != text:
                db.execute("UPDATE readings SET text=? WHERE page=?", (new, page))
        db.commit()
        path.write_bytes(gzip.compress(db.serialize(), mtime=0))
        db.close()


# public/study and public/classics are kept in git. Run this again after replacing them.
if __name__ == "__main__":
    words(Path("public/study"))
    collections(Path("public/classics"))
